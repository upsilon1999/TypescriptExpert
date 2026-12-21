import { pathToFileURL } from "node:url";

// 1. 精简版接口契约模型：描述请求字段与响应字段及其是否必填/弃用
export interface FieldContract {
  readonly type: "string" | "number" | "boolean";
  readonly required: boolean;
  readonly deprecated?: boolean;
}
export interface EndpointContract {
  readonly path: string;
  readonly requestFields: Readonly<Record<string, FieldContract>>;
  readonly responseFields: Readonly<Record<string, FieldContract>>;
  readonly deprecationHeader?: string;
  readonly sunsetHeader?: string;
}

export interface CompatViolation {
  readonly code: "REQUEST_REQUIRED_ADDED" | "RESPONSE_FIELD_REMOVED" | "FIELD_TYPE_CHANGED";
  readonly field: string;
  readonly message: string;
}

// 2. API 向后兼容静态比对器：判定 Breaking Change vs Non-Breaking Change
export function checkBackwardCompatibility(prev: EndpointContract, next: EndpointContract): readonly CompatViolation[] {
  const violations: CompatViolation[] = [];
  // 规则 A：不能给已有接口新增“必填入参”，否则旧客户端提交全部 400
  for (const [name, nextField] of Object.entries(next.requestFields)) {
    const prevField = prev.requestFields[name];
    if (prevField === undefined && nextField.required) {
      violations.push({ code: "REQUEST_REQUIRED_ADDED", field: name, message: `禁止新增必填入参 "${name}"（应设为可选或提供默认值）` });
    } else if (prevField !== undefined && prevField.type !== nextField.type) {
      violations.push({ code: "FIELD_TYPE_CHANGED", field: name, message: `入参 "${name}" 类型从 ${prevField.type} 变为 ${nextField.type}` });
    }
  }
  // 规则 B：不能直接删除或改类型已有响应字段，否则未刷新的旧前端会读到 undefined 崩溃
  for (const [name, prevField] of Object.entries(prev.responseFields)) {
    const nextField = next.responseFields[name];
    if (nextField === undefined) {
      violations.push({ code: "RESPONSE_FIELD_REMOVED", field: name, message: `禁止一步删除响应字段 "${name}"（请走 Expand-Contract 并存迁移）` });
    } else if (nextField.type !== prevField.type) {
      violations.push({ code: "FIELD_TYPE_CHANGED", field: name, message: `响应字段 "${name}" 类型从 ${prevField.type} 变为 ${nextField.type}` });
    }
  }
  return violations;
}

// 3. 统一错误码的多语言友好提示（编译期穷尽 + 运行期向前兼容兜底）
export type SupportedLocale = "zh-CN" | "en-US";
export type KnownErrorCode =
  | "TEAMFLOW_VALIDATION_FAILED"
  | "TEAMFLOW_TASK_NOT_FOUND"
  | "TEAMFLOW_VERSION_CONFLICT";

export const ERROR_I18N_CATALOG: Readonly<Record<SupportedLocale, Readonly<Record<KnownErrorCode, string>>>> = {
  "zh-CN": {
    TEAMFLOW_VALIDATION_FAILED: "提交内容格式不符合要求，请检查标红字段。",
    TEAMFLOW_TASK_NOT_FOUND: "目标工单不存在或无权查看。",
    TEAMFLOW_VERSION_CONFLICT: "该工单已被同事修改，请刷新最新内容后重试。",
  },
  "en-US": {
    TEAMFLOW_VALIDATION_FAILED: "Invalid request payload. Please check the highlighted fields.",
    TEAMFLOW_TASK_NOT_FOUND: "The requested task does not exist or is unavailable.",
    TEAMFLOW_VERSION_CONFLICT: "This task was updated by a teammate. Refresh and try again.",
  },
};

const FALLBACK_MESSAGES: Readonly<Record<SupportedLocale, string>> = {
  "zh-CN": "服务暂时无法完成操作，请稍后重试或联系支持。",
  "en-US": "Something went wrong. Please retry or contact support.",
};

export function formatErrorForUser(errorCode: string, locale: SupportedLocale): string {
  const dict = ERROR_I18N_CATALOG[locale] as Readonly<Record<string, string | undefined>>;
  const message = dict[errorCode] ?? FALLBACK_MESSAGES[locale];
  return `[${locale}] ${message} (code=${errorCode})`;
}

// 4. 演进实验数据：v1.0 基线 vs 破坏性改名 vs Expand-Contract 安全演进
export const V1_BASELINE: EndpointContract = {
  path: "POST /api/v1/tasks",
  requestFields: { title: { type: "string", required: true } },
  responseFields: { id: { type: "string", required: true }, assigneeName: { type: "string", required: true } },
};
export const V1_BREAKING_CHANGE: EndpointContract = {
  path: "POST /api/v1/tasks",
  requestFields: { title: { type: "string", required: true }, departmentId: { type: "string", required: true } },
  responseFields: { id: { type: "string", required: true }, ownerName: { type: "string", required: true } },
};
export const V1_EXPAND_COMPAT: EndpointContract = {
  path: "POST /api/v1/tasks",
  requestFields: { title: { type: "string", required: true }, departmentId: { type: "string", required: false } },
  responseFields: {
    id: { type: "string", required: true },
    assigneeName: { type: "string", required: true, deprecated: true },
    ownerName: { type: "string", required: true },
  },
  deprecationHeader: "true",
  sunsetHeader: "Wed, 31 Dec 2027 23:59:59 GMT",
};

function main(): void {
  console.log("=== 实验 1：API 契约演进门禁 — 破坏性变更（BREAKING）被瞬间拦截 ===");
  const breaking = checkBackwardCompatibility(V1_BASELINE, V1_BREAKING_CHANGE);
  console.log(`变更判定: ${breaking.length === 0 ? "COMPATIBLE" : `BREAKING (${breaking.length} 处违例)`}`);
  for (const v of breaking) console.log(`  - [${v.code}] ${v.message}`);

  console.log("\n=== 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===");
  const compat = checkBackwardCompatibility(V1_BASELINE, V1_EXPAND_COMPAT);
  console.log(`变更判定: ${compat.length === 0 ? "COMPATIBLE" : "BREAKING"}`);
  console.log(`响应弃用通知头: Deprecation=${V1_EXPAND_COMPAT.deprecationHeader}, Sunset=${V1_EXPAND_COMPAT.sunsetHeader}`);

  console.log("\n=== 实验 3：统一错误码多语言友好提示与未知错误码向前兼容兜底 ===");
  console.log(formatErrorForUser("TEAMFLOW_VERSION_CONFLICT", "zh-CN"));
  console.log(formatErrorForUser("TEAMFLOW_VERSION_CONFLICT", "en-US"));
  console.log(formatErrorForUser("TEAMFLOW_RATE_LIMIT_EXCEEDED", "zh-CN"));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
