// =============================================================================
// L09-D01：条件类型、映射类型修饰符与 infer 拆箱实验室
// 单一目标：剥离业务噪音，用 3 组递进实验拆穿 MyExclude / DeepReadonly / MyAwaited 原理
// =============================================================================

// -----------------------------------------------------------------------------
// 实验 1：条件类型与分布式分发（手写 MyExclude / MyExtract 与 [T] 关闭分发）
// -----------------------------------------------------------------------------
type AlertLevel = "debug" | "info" | "warn" | "error";

// 裸类型参数 T 放在 extends 左侧时，会自动拆开联合类型的每个成员逐个检测
type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;

type UrgentLevel = MyExclude<AlertLevel, "debug" | "info">; // "warn" | "error"
type InfoLevel = MyExtract<AlertLevel, "info" | "fatal">; // "info"

// 对比：裸类型参数（自动分发） vs 元组包裹 [T]（关闭分发，整体判断）
type IsStringDistributed<T> = T extends string ? "yes" : "no";
type IsStrictString<T> = [T] extends [string] ? "yes" : "no";

// 专门用于验证：关闭分发时参数类型严格为单一字面量 "no"，可直接返回给 ": 'no'"
function confirmStrictNo(flag: IsStrictString<string | number>): "no" {
  return flag;
}

const distributedCheck: IsStringDistributed<string | number> = "yes";
const assertStrictNo = confirmStrictNo("no");

const urgentSamples: readonly UrgentLevel[] = ["warn", "error"];
const infoSample: InfoLevel = "info";

console.log("=== 实验 1：条件类型与分布式分发（MyExclude 与 [T] 关分发） ===");
console.log("MyExclude 保留紧急级别:", urgentSamples.join(" | "));
console.log("MyExtract 提取交集级别:", infoSample);
console.log("裸类型参数分发结果示例:", distributedCheck, "| 元组封箱整体判断:", assertStrictNo);

// -----------------------------------------------------------------------------
// 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly
// -----------------------------------------------------------------------------
interface AppConfig {
  readonly serviceName: string;
  readonly retry: {
    maxAttempts: number;
    delayMs: number;
  };
  readonly endpoints: string[];
  readonly onAlert?: (message: string) => string;
}

// -readonly 批量撕掉第一层只读标签；-? 批量去掉可选问号变成全部必填
type MutableTopLevel<T> = { -readonly [K in keyof T]: T[K] };
type RequiredAll<T> = { [K in keyof T]-?: T[K] };

// 递归深层只读：先放行函数（函数也属于 object），再递归锁定对象与数组，原始值自然终止
type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

// 用 MutableTopLevel 构建局部草稿（演示 -readonly 允许修改第一层）
const draftHeader: MutableTopLevel<Pick<AppConfig, "serviceName">> = {
  serviceName: "ledger-draft",
};
draftHeader.serviceName = "ledger-worker";

// 用 RequiredAll 强制补齐可选回调（演示 -? 把可选字段变必填）
const requiredHook: RequiredAll<Pick<AppConfig, "onAlert">> = {
  onAlert: (message) => `[告警] ${message}`,
};

// 用 DeepReadonly 锁死整棵嵌套配置树（连内层 retry 与 endpoints 都不可篡改）
const lockedConfig: DeepReadonly<AppConfig> = {
  serviceName: draftHeader.serviceName,
  retry: { maxAttempts: 3, delayMs: 500 },
  endpoints: ["https://api.example.local/v1", "https://backup.example.local/v1"],
  onAlert: requiredHook.onAlert,
};

console.log("\n=== 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly ===");
console.log("服务名:", lockedConfig.serviceName, "| 最大重试:", lockedConfig.retry.maxAttempts);
console.log("主节点地址:", lockedConfig.endpoints[0] ?? "无");
if (lockedConfig.onAlert !== undefined) {
  console.log("放行函数正常调用:", lockedConfig.onAlert("磁盘使用率达到 90%"));
}

// -----------------------------------------------------------------------------
// 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited）
// -----------------------------------------------------------------------------
type MyReturnType<T> = T extends (...args: never[]) => infer R ? R : never;
type ElementOf<T> = T extends readonly (infer U)[] ? U : never;

// Promise<T> 是异步结果包装盒（运行时机制将于 L10 详解），此处递归剥掉任意层外包装
type MyAwaited<T> = T extends Promise<infer Inner> ? MyAwaited<Inner> : T;

function createSession() {
  return { token: "sess_9f2a", expiresInSeconds: 3600 };
}

type SessionSnapshot = MyReturnType<typeof createSession>;
type EndpointUrl = ElementOf<AppConfig["endpoints"]>;
type SingleUnwrapped = MyAwaited<Promise<string>>;
type DeepUnwrapped = MyAwaited<Promise<Promise<number>>>;

const currentSession: SessionSnapshot = createSession();
const firstEndpoint: EndpointUrl = lockedConfig.endpoints[0] ?? "https://fallback.local";
const noticeText: SingleUnwrapped = "单层 Promise 已拆箱为 string";
const retryTimeoutMs: DeepUnwrapped = 3000;

console.log("\n=== 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited） ===");
console.log(
  "MyReturnType 提取会话:",
  `${currentSession.token} (${currentSession.expiresInSeconds}s)`,
);
console.log("ElementOf 提取数组元素类型:", firstEndpoint);
console.log("MyAwaited 单层/双层拆箱:", noticeText, "| 超时毫秒:", retryTimeoutMs);
