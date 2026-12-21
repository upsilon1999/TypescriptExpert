# `L35`：全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` | **预计耗时**：`65–85 分钟` | **难度**：`★★★★☆`
> **前置课程**：[`L22` RFC 7807 错误模型](../../phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)、[`L24` OpenAPI 契约文档](../../phase-03-backend-foundations/L24-openapi-and-integration-testing/02-lesson.md)、[`L32` Monorepo 与共享契约](../L32-pnpm-monorepo-and-shared-contracts/02-lesson.md)、[`L34` 多租户 SaaS 数据隔离](../L34-multi-tenant-saas-isolation/02-lesson.md) | **关联 Demo**：`demos/L35-D01-openapi-sdk-codegen-pipeline`、`demos/L35-D02-api-compat-and-i18n-errors` | **关联项目**：`projects/p5-teamflow-saas`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清楚“已有 Monorepo 共享 DTO (`shared-contracts`) 之后，为什么企业仍需 OpenAPI 3.1 + 自动生成强类型 SDK 客户端”，并精准识别手写 `fetch(...) as TaskDto` 的致命盲区；
- [ ] 跑通并读懂“OpenAPI 3.1 规范 → 强类型 TypeScript SDK 生成 → CI 契约指纹漂移门禁（Drift Check）”全链路闭环；
- [ ] 面对任意接口变更提案，准确判定它是 **向后兼容（Non-Breaking）** 还是 **破坏性变更（Breaking Change）**，并用 **Expand-Contract 三步法** 与 `Deprecation`/`Sunset` 响应头零宕机演进线上 API；
- [ ] 在 `projects/p5-teamflow-saas` 中打通后端 OpenAPI 3.1 契约路由与前端零手写路径强类型 SDK，并落地中英文多语言错误提示与未知错误码向前兼容兜底。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认前序 `P5` 工程处于全绿状态：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上两节课里，我们给 `TeamFlow` 建好了 pnpm Monorepo 共享契约包 `shared-contracts`，还落地了 6 态状态机与多租户隔离。此时一位初级同学很自信地写下了前端调用代码：

```ts
const res = await fetch("/api/v1/taks", {
  method: "POST",
  body: JSON.stringify({ title: "修复上线卡顿", priority: "high" }),
});
const task = (await res.json()) as TaskDto;
console.log(task.title.toUpperCase());
```

按下 `tsc --noEmit` —— **编译全绿，0 个报错！** 可一上线点击按钮，页面瞬间白屏崩溃：
1. **路径拼错了（`/api/v1/taks` 少写了个 `s`）**：共享的 `TaskDto` 只管“数据结构长什么样”，根本不管“URL 路径、HTTP 方法、路径参数对不对”。
2. **`as TaskDto` 是自欺欺人的“蒙眼签收”**：服务端返回的是 `404` 错误对象 `{ error: "ROUTE_NOT_FOUND" }`，但 `as TaskDto` 强行堵住了 TypeScript 编译器的嘴，运行时读取 `task.title` 拿到 `undefined`，接着 `.toUpperCase()` 直接炸掉整个组件树。
3. **更隐蔽的线上灾难发生在半年后**：后端同事觉得 `assigneeName` 不够优雅，在 PR 里顺手改成 `ownerName`，还给创建接口加了个必填参数 `departmentId`。滚动发布期间，正在使用旧版网页的几千名用户瞬间全线报错 `400` 与白屏！

今天这节课，我们就用 **OpenAPI 3.1 强类型 SDK 生成流水线** + **API 契约兼容性演进门禁** + **多语言统一错误码目录**，彻底终结“编译全绿、上线白屏”与“一发版就炸旧客户端”的两大顽疾。

---

## 3. 核心概念精讲

### 3.1 为什么共享 `shared-contracts` 还不够？端到端类型安全的最后一公里

> **新术语解释**：**端到端类型安全（End-to-End Type Safety）** —— 从后端路由与数据模型出发，一路贯通 HTTP 路径、方法、路径参数、请求体、状态码直到前端调用处，全程由 TypeScript 编译器自动校验一致性的工程能力。

很多初学者在学完 `L32` 的 Monorepo 共享包后会产生一个常见误解：“前后端都导入了同一个 `TaskDto`，不就已经端到端类型安全了吗？”

我们来用**快递包裹**做个生活类比：
- `packages/shared-contracts` 里的 `TaskDto` 只是**包裹里面的物品清单**；
- 如果你寄快递时，**手抄错了收件地址**（把 `/api/v1/tasks` 拼成 `/api/v1/taks`）、**选错了寄送方式**（该用 `POST` 写成了 `PUT`），或者收件时**闭眼在签收单上打钩不拆箱验货**（`res.json() as TaskDto`），包裹照样会寄丢或装错货；
- **OpenAPI 3.1 + 自动生成强类型 SDK** 则是把“收件地址、寄送方式、必填参数、响应物品清单”一起印成**机打条形码**——前端调用时根本不用手抄 URL，编辑器直接自动补全合法路径与参数；收到响应时再扫码（Zod 校验）拆箱验货。

而且，一旦你的 SaaS 未来要对接 **移动端 App（Swift/Kotlin）、客户自己的 Python/Go 脚本或第三方 Webhook 平台**，他们不可能引入你的 TypeScript Monorepo 包，但所有语言都能读懂标准化的 **OpenAPI 3.1 JSON 规范**。

> **类比边界提醒**：机打条形码（TypeScript 类型）只存在于**编译期**，打包成浏览器 JavaScript 后会被彻底擦除。因此生产级 SDK 在接收服务端响应时，不能只靠类型推导，还必须对响应数据做运行期校验（例如 Zod `parse`/`safeParse`）才能真正防住网关错误页或旧服务脏数据。

---

### 3.2 OpenAPI 3.1 → 强类型 SDK 生成流水线与契约漂移门禁

> **新术语解释**：
> - **契约代码生成（OpenAPI Codegen / SDK Generation）** —— 以机器可读的 OpenAPI 规范为唯一源头，自动产出前端路径/入参/响应类型定义与强类型 HTTP 客户端代码（工业界代表工具：`openapi-typescript` + `openapi-fetch`、`orval`）。
> - **契约漂移与漂移门禁（Contract Drift & Drift Check）** —— 后端改了接口契约却忘了重新生成前端 SDK 导致的脱节现象；CI 流水线通过比对 OpenAPI 规范指纹与生成产物固化的指纹，在合并代码前自动红灯拦截。

```mermaid
flowchart LR
  S["1. 单一真相源<br/>Zod + OpenAPI 3.1 规范"] --> G["2. 兼容性门禁<br/>diffOpenApiCompatibility"]
  G -->|"0 处 Breaking"| C["3. Codegen 代码生成<br/>TeamflowApiPaths + 契约指纹"]
  C --> W["4. 前端强类型 SDK<br/>编译期锁死路径/参数 + 运行期 Zod 校验"]
  S -. "CI 契约漂移门禁<br/>(Fingerprint 比对)" .-> C
```

**一条铁律：把生成文件当作“只读打印图纸”，绝不手工修改！**
想象建筑工地上的 CAD 施工蓝图：生成出来的 `generated-api-types.ts` 就像从 CAD 原图打印出来的纸质副本。如果你发现少了一个字段，图省事拿圆珠笔在纸质副本上补了一笔，等下周同事从 CAD 原图重新打印新版蓝图时，你的手改会**瞬间被覆盖清零**。正确姿势永远是：
1. 修改唯一真相源（后端契约 / OpenAPI Spec）；
2. 重新执行生成命令同步产物与指纹；
3. 如果需要给客户端加业务辅助逻辑（鉴权头注入、多语言错误横幅），写在旁边的手写包装层（如 `teamflow-api-client.ts`）中组合调用，绝不碰生成文件本身。

---

### 3.3 API 契约演进与向后兼容铁律：Expand-Contract 三步法

> **新术语解释**：
> - **向后兼容变更（Backward-Compatible / Non-Breaking Change）** —— 服务端升级后，尚未更新的旧版前端或第三方客户端依然能正常调用而不报错的接口演进方式。
> - **破坏性变更（Breaking Change）** —— 会导致旧版客户端解析失败、校验被拒或页面崩溃的接口改动。
> - **扩展-迁移-收缩模式（Expand-Contract Pattern）** —— 把高危字段改名或结构重构拆成“先新增并存 → 再迁移全部调用方 → 最后安全拆除旧字段”三步的零宕机演进法。
> - **接口版本策略（API Versioning）** —— 当业务演进实在无法向后兼容时，通过路径前缀（如 `/api/v1` → `/api/v2`）或请求头让新旧两套协议长期并行的治理方案。
> - **弃用与日落响应头（`Deprecation` & `Sunset` HTTP Headers）** —— RFC 标准化响应头（如 `Deprecation: true`、`Sunset: Wed, 31 Dec 2027 23:59:59 GMT`），用于在 HTTP 响应中机器可读地通知调用方“该接口已弃用及计划下线日期”。

很多同学以为“前后端代码在同一个 Monorepo，一起发布就不存在兼容问题”。**这是危险的错觉！** 在真实线上滚动发布（Rolling Deployment）期间，新旧后端容器会并存数分钟，用户浏览器里还开着 2 小时前加载的旧版页面，移动端 App 甚至有用户半年不更新。

#### API 变更兼容性速查矩阵

| 接口变更操作 | 兼容性判定 | 真实后果与工程对策 |
| :--- | :---: | :--- |
| 响应体新增一个**可选/附加字段** | ✅ 向后兼容 | 旧客户端直接忽略不认识的新字段，零影响 |
| 请求体新增一个**可选入参**（后端给默认值） | ✅ 向后兼容 | 旧客户端不传该字段，服务端用默认值正常处理 |
| 新增一个全新的 URL 端点 | ✅ 向后兼容 | 不触碰任何旧路径，零影响 |
| 请求体新增一个**必填入参** | ❌ **破坏性变更** | 所有旧客户端提交立刻 `400 Bad Request`；必须改为可选或新开 `/v2` |
| 一步**删除或重命名**响应字段 | ❌ **破坏性变更** | 未刷新的旧前端读到 `undefined` 直接崩溃；必须走 **Expand-Contract** |
| 修改已有字段的**数据类型**（如 `string` → `number`） | ❌ **破坏性变更** | 旧前端类型解析与展示全部错乱；必须新增新字段名并存过渡 |
| 直接删除旧端点或修改已有 URL 路径 | ❌ **破坏性变更** | 旧客户端全线 `404`；必须先保留旧路径并挂 `Deprecation` + `Sunset` 头 |

#### Expand-Contract 三步安全改名时序图（把 `assigneeName` 演进为 `ownerName`）

```mermaid
sequenceDiagram
  participant OldWeb as 旧版前端（未刷新）
  participant NewWeb as 新版前端
  participant API as TeamFlow 后端 (/api/v1)

  Note over API: 第 1 步 Expand（扩展并存期）
  OldWeb->>API: GET /api/v1/tasks
  API-->>OldWeb: { assigneeName: "Alice", ownerName: "Alice" } + Deprecation/Sunset 头
  Note right of OldWeb: 旧前端继续读 assigneeName，零报错！

  Note over NewWeb,API: 第 2 步 Migrate（迁移切换期）
  NewWeb->>API: GET /api/v1/tasks
  API-->>NewWeb: { assigneeName: "Alice", ownerName: "Alice" }
  Note right of NewWeb: 新前端全部切到 ownerName，监控确认旧字段调用归零

  Note over API: 第 3 步 Contract（收缩清理期，Sunset 到期后或 /v2）
  NewWeb->>API: GET /api/v1/tasks
  API-->>NewWeb: { ownerName: "Alice" }
```

> **类比边界提醒**：高架桥换车道不能“先炸旧桥再修新桥”，Expand-Contract 就像“先在旁边搭新桥并双桥同时通车，等旧桥彻底没车了再拆”。但要注意：临时双桥会带来代码与响应体冗余，因此必须通过 `Sunset` 截止日期和监控看板按期拆除，绝不能把临时兼容变成永久垃圾债。

---

### 3.4 统一错误码驱动的多语言（i18n）提示与向前兼容兜底

> **新术语解释**：
> - **国际化与多语言错误目录（i18n Error Catalog）** —— 后端在 RFC 7807 `ProblemDetails` 中只返回稳定不变的机器错误码（如 `TEAMFLOW_VERSION_CONFLICT`），前端按用户当前语言（`zh-CN` / `en-US`）查强类型字典展示友好提示。
> - **向前兼容（Forward Compatibility）** —— 旧版客户端遇到新版后端未来新增的未知字段或未知错误码时，能够优雅忽略或走安全默认兜底，而不是返回 `undefined` 导致页面崩溃的能力。

为什么不要把后端返回的 `detail` 字符串直接弹窗给用户？
1. **无法多语言切换**：后端写死中文报错，海外用户满屏乱码或看不懂；
2. **容易泄露内部实现**：后端调试细节里常带字段路径或表结构词汇，普通用户看不懂且有安全风险；
3. **编译期 + 运行期双保险**：
   - 在**编译期**，前端用 `Readonly<Record<SupportedLocale, Readonly<Record<TeamflowErrorCode, string>>>>` 锁死：只要共享契约新增 1 个错误码，中英文两个字典漏写任意一条都会立即 `TS2741` 编译报错；
   - 在**运行期**，旧版前端可能收到新版后端发来的全新错误码（如 `TEAMFLOW_RATE_LIMIT_EXCEEDED`），因此查表函数必须把入参接成 `string` 并提供 `?? FALLBACK_MESSAGES[locale]` 向前兼容兜底。

---

## 4. 最小化独立 Demo 演练

> 为了剥离复杂业务噪音，我们把本课最核心的两大机制拆成了 2 个零外部依赖的最小化独立 Demo，你可以一键运行并亲手把代码“改坏”来观察编译期与运行期门禁。

### 4.1 Demo 1：OpenAPI 3.1 到强类型 SDK 生成与漂移门禁实验室

- **所在目录**：`demos/L35-D01-openapi-sdk-codegen-pipeline/`
- **本 Demo 只讲透一件事**：亲眼对比“手写 `fetch` 路径 + `as` 断言的静默崩溃”与“OpenAPI 派生强类型 SDK 全链路锁定 + CI 契约指纹漂移门禁”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run test
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：反例 — 手写 fetch 路径拼错 + as 强行断言（编译全绿，上线崩溃） ===
手写调用 HTTP=404，读取 unsafeTask.title -> undefined（静默 undefined！）

=== 实验 2：正例 — OpenAPI 派生强类型 SDK 全链路锁定 ===
创建成功: TF-0001 | 打通 OpenAPI SDK (high/todo)
查询成功: TF-0001 | 修复多租户缓存隔离

=== 实验 3：CI 契约漂移门禁（Spec-SDK Drift Check） ===
当前规范同步状态: IN_SYNC (fingerprint=ee8f0b902c98eee7)
后端私改规范未重生成 SDK: DRIFT_DETECTED (live=c2b945b514440625 != sdk=ee8f0b902c98eee7)
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L35-D01-openapi-sdk-codegen-pipeline/src/index.ts`（完整 114 行源码）：

```ts
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

// 1. 后端单一真相源：精简版 OpenAPI 3.1 契约文档（零外部依赖，便于肉眼看懂原理）
export const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: { title: "TeamFlow Mini API", version: "1.0.0" },
  paths: {
    "/api/v1/tasks": { POST: { requestBody: ["title", "priority"] as const, responses: { 201: ["id", "title", "priority", "status"] as const } } },
    "/api/v1/tasks/{taskId}": { GET: { pathParams: ["taskId"] as const, responses: { 200: ["id", "title", "priority", "status"] as const } } },
  },
} as const;

// 2. 由 OpenAPI Codegen（如 openapi-typescript）自动生成的强类型路径映射表
export interface GeneratedApiPaths {
  readonly "/api/v1/tasks": {
    readonly POST: {
      readonly body: { readonly title: string; readonly priority: "low" | "high" | "urgent" };
      readonly response: { readonly id: string; readonly title: string; readonly priority: "low" | "high" | "urgent"; readonly status: "todo" | "done" };
    };
  };
  readonly "/api/v1/tasks/{taskId}": {
    readonly GET: {
      readonly params: { readonly taskId: string };
      readonly response: { readonly id: string; readonly title: string; readonly priority: "low" | "high" | "urgent"; readonly status: "todo" | "done" };
    };
  };
}

export function computeSpecFingerprint(spec: unknown): string {
  return createHash("sha256").update(JSON.stringify(spec)).digest("hex").slice(0, 16);
}

// 生成产物中固化的契约指纹（CI 门禁靠它抓出“改了后端契约却忘重生成 SDK”）
export const GENERATED_SPEC_FINGERPRINT = computeSpecFingerprint(OPENAPI_SPEC);

export function verifySdkSync(liveSpec: unknown, generatedFingerprint: string): { readonly inSync: boolean; readonly liveFingerprint: string } {
  const liveFingerprint = computeSpecFingerprint(liveSpec);
  return { inSync: liveFingerprint === generatedFingerprint, liveFingerprint };
}

export interface HttpResponse { readonly status: number; readonly body: unknown }
export type HttpTransport = (method: string, url: string, body?: unknown) => Promise<HttpResponse>;

// 3. 模拟内存后端服务：仅认可真实路径与字段
export const mockServerTransport: HttpTransport = async (method, url, body) => {
  if (method === "POST" && url === "/api/v1/tasks" && typeof body === "object" && body !== null) {
    const payload = body as Record<string, unknown>;
    return { status: 201, body: { id: "TF-0001", title: payload.title, priority: payload.priority, status: "todo" } };
  }
  if (method === "GET" && url === "/api/v1/tasks/TF-0001") {
    return { status: 200, body: { id: "TF-0001", title: "修复多租户缓存隔离", priority: "high", status: "todo" } };
  }
  return { status: 404, body: { error: "ROUTE_NOT_FOUND", path: url } };
};

// 4. 强类型 SDK 客户端：路径、方法、params、body、response 全部在编译期联动锁定
type OperationOptions<Op> = Op extends { readonly params: infer Pa }
  ? { readonly params: Pa }
  : Op extends { readonly body: infer B }
    ? { readonly body: B }
    : Record<string, never>;
type OperationResponse<Op> = Op extends { readonly response: infer R } ? R : never;

export function createTypedSdk(transport: HttpTransport) {
  return {
    async request<
      P extends keyof GeneratedApiPaths,
      M extends keyof GeneratedApiPaths[P] & ("GET" | "POST"),
    >(
      method: M,
      path: P,
      options: OperationOptions<GeneratedApiPaths[P][M]>,
    ): Promise<OperationResponse<GeneratedApiPaths[P][M]>> {
      let resolvedUrl: string = path;
      if ("params" in options && options.params !== undefined) {
        for (const [k, v] of Object.entries(options.params as Record<string, string>)) {
          resolvedUrl = resolvedUrl.replace(`{${k}}`, encodeURIComponent(v));
        }
      }
      const res = await transport(method, resolvedUrl, "body" in options ? options.body : undefined);
      if (res.status >= 400 || typeof res.body !== "object" || res.body === null || !("id" in res.body)) {
        throw new Error(`SDK 边界校验拦截：${method} ${resolvedUrl} 返回异常（HTTP ${res.status}）`);
      }
      return res.body as OperationResponse<GeneratedApiPaths[P][M]>;
    },
  };
}

async function main(): Promise<void> {
  console.log("=== 实验 1：反例 — 手写 fetch 路径拼错 + as 强行断言（编译全绿，上线崩溃） ===");
  // 手写 "/api/v1/taks"（拼错 tasks），TypeScript 完全不知情，还用 as 骗过编译器
  const raw = await mockServerTransport("POST", "/api/v1/taks", { title: "上线前检查", priority: "high" });
  const unsafeTask = raw.body as { readonly id: string; readonly title: string };
  console.log(`手写调用 HTTP=${raw.status}，读取 unsafeTask.title -> ${String(unsafeTask.title)}（静默 undefined！）`);

  console.log("\n=== 实验 2：正例 — OpenAPI 派生强类型 SDK 全链路锁定 ===");
  const sdk = createTypedSdk(mockServerTransport);
  const created = await sdk.request("POST", "/api/v1/tasks", { body: { title: "打通 OpenAPI SDK", priority: "high" } });
  const fetched = await sdk.request("GET", "/api/v1/tasks/{taskId}", { params: { taskId: created.id } });
  console.log(`创建成功: ${created.id} | ${created.title} (${created.priority}/${created.status})`);
  console.log(`查询成功: ${fetched.id} | ${fetched.title}`);

  console.log("\n=== 实验 3：CI 契约漂移门禁（Spec-SDK Drift Check） ===");
  const okCheck = verifySdkSync(OPENAPI_SPEC, GENERATED_SPEC_FINGERPRINT);
  const driftedSpec = { ...OPENAPI_SPEC, info: { ...OPENAPI_SPEC.info, version: "1.1.0" } };
  const driftCheck = verifySdkSync(driftedSpec, GENERATED_SPEC_FINGERPRINT);
  console.log(`当前规范同步状态: ${okCheck.inSync ? "IN_SYNC" : "DRIFT_DETECTED"} (fingerprint=${okCheck.liveFingerprint})`);
  console.log(`后端私改规范未重生成 SDK: ${driftCheck.inSync ? "IN_SYNC" : "DRIFT_DETECTED"} (live=${driftCheck.liveFingerprint} != sdk=${GENERATED_SPEC_FINGERPRINT})`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
```

- **第 15–28 行在做什么**：模拟 `openapi-typescript` 依据 OpenAPI 规范自动生成的路径契约表 `GeneratedApiPaths`，把 URL 模板、HTTP 方法、路径参数 `params`、请求体 `body` 与响应体 `response` 牢牢绑定在一张嵌套类型映射中。
- **第 58–74 行为什么这样写**：`P extends keyof GeneratedApiPaths` 锁死了只允许传入规范里真实存在的路径；`M extends keyof GeneratedApiPaths[P]` 锁死了该路径只允许使用已声明的 HTTP 方法；再借助 `L09` 学过的条件类型与 `infer`，自动从 `GeneratedApiPaths[P][M]` 抽出 `params`/`body` 与返回值 `response`——调用处全程零手写泛型、零 `as` 断言！
- **第 30–40 行与第 104–109 行在做什么**：计算 OpenAPI 规范的确定性 SHA-256 指纹。只要后端改了规范版本号、字段或路径却没重新生成 SDK，`verifySdkSync()` 立刻输出 `DRIFT_DETECTED` 阻断 CI。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看正确代码容易“以为自己懂了”。现在亲手制造两次编译报错，看看强类型 SDK 如何在敲完代码的 0.5 秒内消灭上线事故！

**改错实验 1（拼错 URL 路径）**：
1. 打开 `demos/L35-D01-openapi-sdk-codegen-pipeline/src/index.ts`，找到第 `99` 行：
   `const created = await sdk.request("POST", "/api/v1/tasks", { body: { title: "打通 OpenAPI SDK", priority: "high" } });`
2. 把 `"/api/v1/tasks"` 临时改错成 `"/api/v1/taks"`。
3. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(99,37): error TS2345: Argument of type '"POST"' is not assignable to parameter of type 'never'.
   src/index.ts(100,98): error TS2339: Property 'id' does not exist on type 'never'.
   ```
5. **人话翻译与底层启示**：因为 `"/api/v1/taks"` 不在 `keyof GeneratedApiPaths` 中，编译器立刻把该路径对应的合法方法集合与返回值推导为 `never`，当场拦下了实验 1 中“编译全绿、上线 404”的静默崩溃。
6. **还原代码**：改回 `"/api/v1/tasks"`，重新跑一次 `typecheck` 确认恢复全绿。

**改错实验 2（传入契约外枚举值）**：
1. 依然在 `src/index.ts` 第 `99` 行，把 `priority: "high"` 临时改成 `priority: "critical"`。
2. 重新运行 `typecheck`，你会看到精确的字段级报错：
   ```text
   src/index.ts(99,97): error TS2322: Type '"critical"' is not assignable to type '"low" | "high" | "urgent"'.
   ```
3. **实验收尾**：改回 `priority: "high"`，再运行 `pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck` 与 `test` 确认全绿。

---

### 4.2 Demo 2：API 向后兼容演进与多语言错误目录实验室

- **所在目录**：`demos/L35-D02-api-compat-and-i18n-errors/`
- **本 Demo 只讲透一件事**：亲手验证 API 兼容性静态比对器如何拦下“破坏性改名/新增必填入参”，放行 Expand-Contract 安全并存演进，以及多语言错误目录如何实现“编译期穷尽 + 运行期未知错误码安全兜底”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run typecheck
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run test
pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：API 契约演进门禁 — 破坏性变更（BREAKING）被瞬间拦截 ===
变更判定: BREAKING (2 处违例)
  - [REQUEST_REQUIRED_ADDED] 禁止新增必填入参 "departmentId"（应设为可选或提供默认值）
  - [RESPONSE_FIELD_REMOVED] 禁止一步删除响应字段 "assigneeName"（请走 Expand-Contract 并存迁移）

=== 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===
变更判定: COMPATIBLE
响应弃用通知头: Deprecation=true, Sunset=Wed, 31 Dec 2027 23:59:59 GMT

=== 实验 3：统一错误码多语言友好提示与未知错误码向前兼容兜底 ===
[zh-CN] 该工单已被同事修改，请刷新最新内容后重试。 (code=TEAMFLOW_VERSION_CONFLICT)
[en-US] This task was updated by a teammate. Refresh and try again. (code=TEAMFLOW_VERSION_CONFLICT)
[zh-CN] 服务暂时无法完成操作，请稍后重试或联系支持。 (code=TEAMFLOW_RATE_LIMIT_EXCEEDED)
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L35-D02-api-compat-and-i18n-errors/src/index.ts`（完整 120 行源码）：

```ts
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
```

- **第 24–45 行在做什么**：`checkBackwardCompatibility` 把“请求不能变严（不准新增必填入参）、响应不能变少（不准直接删字段）、双方类型不能突变”这三条黄金规则写成了可自动跑在 CI 里的确定性检查函数。
- **第 54–76 行为什么这样写**：`ERROR_I18N_CATALOG` 用双层 `Record` 锁死编译期全语种穷尽；而 `formatErrorForUser` 刻意把 `errorCode` 参数接为 `string`，配合 `?? FALLBACK_MESSAGES[locale]`，确保未来后端新增 `TEAMFLOW_RATE_LIMIT_EXCEEDED` 时旧版前端绝不崩溃。

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1（多语言字典漏翻一条错误码）**：
1. 打开 `demos/L35-D02-api-compat-and-i18n-errors/src/index.ts`，删除第 `63` 行：
   `TEAMFLOW_VERSION_CONFLICT: "This task was updated by a teammate. Refresh and try again.",`
2. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(60,3): error TS2741: Property 'TEAMFLOW_VERSION_CONFLICT' is missing in type '{ TEAMFLOW_VALIDATION_FAILED: string; TEAMFLOW_TASK_NOT_FOUND: string; }' but required in type 'Readonly<Record<KnownErrorCode, string>>'.
   ```
4. **人话翻译**：英文语言包漏翻了 `TEAMFLOW_VERSION_CONFLICT`，编译器立刻红灯阻止“中文有文案、英文出空白”的低级线上缺陷。
5. **还原代码**：恢复第 `63` 行，运行 `typecheck` 确认恢复全绿。

**改错实验 2（跳过 Expand-Contract 并存期）**：
1. 在 `src/index.ts` 中删除第 `94` 行：`assigneeName: { type: "string", required: true, deprecated: true },`。
2. 重新运行 `pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run start`，观察实验 2 的输出立刻从 `COMPATIBLE` 变成：
   ```text
   === 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===
   变更判定: BREAKING
   ```
3. **实验收尾**：恢复第 `94` 行，再运行一次 `pnpm run verify:lesson -- L35` 确认 2 个 Demo 全部通过。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 工业界 OpenAPI SDK 流水线的真实分工（`openapi-typescript` + `openapi-fetch` vs `orval`）
我们在 `L35-D01` 和 `P5` 中手写了零黑盒的迷你等价实现，让你看透它的本质只有三步：
1. **Spec 导出层**（如 `L24` 的 `@fastify/swagger`、NestJS `@nestjs/swagger` 或本课的 `buildTeamflowOpenApiDocument()`）：输出一份标准的 `openapi.json`；
2. **类型生成层**（如 `npx openapi-typescript openapi.json -o src/sdk/generated-api-types.ts`）：把 OpenAPI JSON 里的 `paths`、`parameters`、`requestBody`、`responses` 翻译成纯 TypeScript `interface`（零运行时体积开销）；
3. **薄客户端层**（如 `openapi-fetch` 或本课的 `createTeamflowApiClient`）：利用条件类型与映射类型，把路径模板字符串、方法、入参和返回值在编译期自动串联起来，并在运行期附加鉴权头、Zod 响应校验与 RFC 7807 错误归一化。

### 5.2 为什么输入用 `.strict()`，而面向未来演进的响应解析要警惕过度严格？
这是一个中大型团队极其容易踩坑的细微边界：
- **服务端接收客户端入参（`CreateTaskInputSchema`）**：必须开启 `.strict()`，防止恶意用户偷偷多塞 `status: "done"` 或 `role: "owner"` 发起批量赋值攻击（Mass Assignment）；
- **前端 SDK 解析服务端响应（`TaskListResponseSchema` / 未来演进字段）**：如果后端按照向后兼容原则给响应新增了一个可选字段 `region: "ap-east"`，而旧版前端的响应校验开启了 `.strict()`，旧前端反而会因为“不认识新字段”主动抛错！因此在跨版本演进时，**入参校验宜严（防越权注入），客户端对未知响应字段宜宽容（保向前兼容）**。

### 5.3 Monorepo 内 `tRPC` vs `OpenAPI SDK` 怎么选？
- **纯内部 TypeScript Monorepo、无任何非 TS 第三方调用方**：`tRPC` 能省去 OpenAPI 生成步骤，体验极丝滑；
- **面向多端（Web + iOS/Android + 客户开放平台 API）或强治理中大型企业**：**OpenAPI 3.1 + 生成式 SDK** 是行业通用黄金标准，既能给自家前端零成本生成强类型客户端，又能直接对外发布交互式文档与多语言 SDK，还能接入 `oasdiff` 等成熟兼容性门禁。

---

## 6. 实战项目集成（`projects/p5-teamflow-saas/`）

现在把本课的 OpenAPI 3.1 单一真相源、兼容性比对器、契约化 HTTP 路由分发、前端强类型 SDK 与多语言错误目录正式集成到 `P5` TeamFlow SaaS 平台中。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p5-teamflow-saas/packages/shared-contracts/src/api-contract.ts` | 定义 `v1` 响应 Schema、纯函数 `buildTeamflowOpenApiDocument()`、零 `node:*` 依赖的 FNV-1a 契约指纹 `computeOpenApiFingerprint()` 与 `diffOpenApiCompatibility()` |
| `新增` | `projects/p5-teamflow-saas/packages/shared-contracts/src/error-i18n.ts` | 定义 `SupportedLocale`、编译期穷尽的 `ERROR_I18N_CATALOG`（中英文）与向前兼容兜底函数 `formatLocalizedProblem()` |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/index.ts` & `index.test.ts` | 导出新契约与工具函数，并补充 3 条覆盖 OpenAPI 生成、兼容性比对与多语言兜底的单测 |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/openapi/teamflow-http-router.ts` & `.test.ts` | 实现契约化 HTTP 路由分发层（暴露 `/api/v1/openapi.json`、业务端点与 `/api/v1/legacy/tasks` 弃用头），补充 3 条测试 |
| `修改` | `projects/p5-teamflow-saas/apps/api/src/index.ts` | 导出 `TeamflowHttpRouter` 及 HTTP 请求/响应类型 |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/sdk/generated-api-types.ts` | OpenAPI 3.1 派生强类型路径映射表 `TeamflowApiPaths` 与固化契约指纹 `GENERATED_OPENAPI_FINGERPRINT` |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/sdk/teamflow-api-client.ts` & `.test.ts` | 零手写路径强类型客户端 `createTeamflowApiClient`、Zod 响应校验、多语言错误归一化与 `assertSdkInSyncWithOpenApi()` 漂移门禁（3 条测试） |
| `修改` | `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts`、`index.ts`、`task-view-model.test.ts` | 升级 `formatProblemBanner(problem, locale = "zh-CN")` 支持中英文切换（向后兼容原单参调用）并导出 SDK |
| `修改` | `projects/p5-teamflow-saas/AGENTS.md` | 新增第 4 节“API 契约演进与 OpenAPI SDK 同步红线” |

### 关键实现步骤与代码解析

**1. 共享契约包中的纯 TypeScript 契约指纹与兼容性比对（`packages/shared-contracts/src/api-contract.ts`）**
注意 `packages/shared-contracts` 会同时被浏览器前端 `apps/web` 与后端 `apps/api` 导入，不能使用 `node:crypto`。因此我们用纯 BigInt FNV-1a 64 位算法生成确定性指纹，既零环境污染又在浏览器/Node 输出完全一致：

```ts
export function computeOpenApiFingerprint(doc: OpenApiDocument): string {
  const input = JSON.stringify(doc);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, "0");
}
```

**2. 后端契约化路由自动附带版本头与弃用日落头（`apps/api/src/openapi/teamflow-http-router.ts`）**
旧版兼容别名 `/api/v1/legacy/tasks` 在保持原有业务功能的同时，自动向客户端返回标准的 `Deprecation`、`Sunset` 与 `Link` 迁移指引头：

```ts
if (req.method === "GET" && req.path === "/api/v1/legacy/tasks") {
  const legacyOp = this.openApiDoc.paths["/api/v1/legacy/tasks"]?.get;
  const items = this.taskService.listCurrentWorkspaceTasks();
  return {
    status: 200,
    headers: {
      ...baseHeaders,
      deprecation: "true",
      sunset: legacyOp?.["x-sunset"] ?? "Wed, 31 Dec 2027 23:59:59 GMT",
      link: '</api/v1/tasks>; rel="successor-version"',
    },
    body: TaskListResponseSchema.parse({ items }),
  };
}
```

**3. 前端零手写路径 SDK 与漂移自检（`apps/web/src/sdk/teamflow-api-client.ts`）**
调用 `client.request("POST", "/api/v1/tasks/{taskId}/transitions", { params: { taskId: "TF-0001" }, body: { action: "START_WORK" } })` 时，路径模板、方法、路径参数、请求体与响应体 100% 由 `TeamflowApiPaths` 联动推导；且 `assertSdkInSyncWithOpenApi()` 会在每次单测中核对固化指纹 `d1e76689ca3aeae5` 与最新 OpenAPI 文档是否一致。

### 项目级验收命令
在仓库根目录运行 `P5` 全套自动化验收门禁：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

预期结果：Monorepo 架构边界检查通过（3 个子包拓扑合法、零环境污染与平级直连），3 个子包 `tsc --noEmit` 零报错，7 套测试文件共 **30 条 Vitest 单元测试**全部通过（`shared-contracts` 9 条 + `apps/api` 14 条 + `apps/web` 7 条）。

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：修改了 `packages/shared-contracts/src/api-contract.ts` 后，运行 `verify:p5` 报 `expected false to be true`（`assertSdkInSyncWithOpenApi().inSync` 失败）？
- **根因解析**：这不是测试坏了，而是我们的 **CI 契约漂移门禁立功了**！你改了 OpenAPI 3.1 规范，但前端生成产物 `apps/web/src/sdk/generated-api-types.ts` 里的类型映射和 `GENERATED_OPENAPI_FINGERPRINT` 还是旧快照。
- **一步步修复法**：
  1. 先用 `diffOpenApiCompatibility` 确认本次改动没有引入破坏性变更；
  2. 同步更新 `apps/web/src/sdk/generated-api-types.ts` 中的 `TeamflowApiPaths` 与最新指纹（生产项目直接跑 `pnpm run generate:sdk`）；
  3. 重新执行 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` 验证全绿。

### Q2：为什么在 `apps/web` 的测试里不能直接 `import { TeamflowHttpRouter } from "@ts-expert/p5-api"` 来联调，一引入就被 `check-boundaries.mjs` 拦截？
- **根因解析**：按照 `L32` 立下的 Monorepo 架构宪法，`apps/web` 和 `apps/api` 是平级应用包，禁止互相依赖（否则前端打包会把后端 Node 业务代码和数据库依赖全卷进来）。
- **一步步修复法**：
  1. `apps/web` 的 SDK 单元测试只需通过 `SdkTransport` 注入轻量的模拟响应，并依赖 `@ts-expert/p5-shared-contracts` 里的共享 Schema 与 OpenAPI 指纹校验一致性；
  2. 真正跨进程的前后端联调验收，放在顶层独立 E2E 套件（如 `L38` 的 Playwright 全栈 E2E）里通过真实 HTTP 端口验证。

### Q3：后端响应里新增了一个向后兼容的可选字段，为什么旧版前端如果给响应 DTO 加了 Zod `.strict()` 反而会报错？
- **根因解析**：Zod 默认的 `z.object(...)` 会静默剥离（strip）未知多余字段，天然具备向前兼容能力；而 `.strict()` 一旦遇到任何契约外的未知键就会直接抛错。
- **一步步修复法**：
  1. 服务端校验**入参**（如 `CreateTaskInputSchema`）保持 `.strict()`，阻断客户端恶意多塞字段；
  2. 客户端校验**响应**（如 `TaskListResponseSchema` 或跨版本消费的 DTO）使用默认 `z.object(...)`（不加 `.strict()`），让旧版前端在后端新增字段时依然平稳运行。

### Q4：TypeScript 报错 `Type 'string' is not assignable to type 'TeamflowErrorCode'`，处理未来未知错误码时该怎么安全查字典？
- **根因解析**：用 `Record<TeamflowErrorCode, string>` 定义字典时，TS 默认只允许拿已知的联合类型作为索引键；直接用运行时收到的 `string` 去索引会报类型错误。
- **一步步修复法**：
  1. 保留 `ERROR_I18N_CATALOG` 的严格类型 `Readonly<Record<SupportedLocale, Readonly<Record<TeamflowErrorCode, string>>>>`，守住编译期穷尽检查；
  2. 在运行期查表函数内部（如 `resolveLocalizedErrorMessage`），将其拓宽为只读的 `Readonly<Record<string, string | undefined>>` 进行安全查找，并用 `?? UNKNOWN_ERROR_FALLBACK[locale]` 强制给出兜底文案。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：团队已经用 pnpm Monorepo 建好了 `packages/shared-contracts` 共享 `TaskDto`，有同事认为“没必要再维护 OpenAPI 3.1 和自动生成 SDK，前端手写 `fetch` 配上 `as TaskDto` 就够了”。请从**类型安全盲区**和**系统演进**两个角度给出有说服力的反驳理由。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **类型安全盲区**：共享 `TaskDto` 只描述数据结构，管不了 URL 路径拼写、HTTP 方法、路径参数 `{taskId}` 与状态码；手写 `fetch("/api/v1/taks")` 配 `as TaskDto` 在编译期完全不报错，上线后会静默把 `404` 错误体当成 `TaskDto` 消费导致崩溃。而 OpenAPI 派生的强类型 SDK 能把路径、方法、入参、响应与运行期 Zod 校验全部锁死。
  2. **系统演进与跨语言协作**：一旦业务需要支持 iOS/Android 客户端或对外开放企业 API，其他语言无法直接引用 TypeScript Monorepo 包，标准 OpenAPI 3.1 规范才是跨语言生成 SDK、发布文档与做 CI 兼容性比对的通用真相源。

</details>

**题 2**：某正在线上服务的 `/api/v1/tasks` 接口计划做以下 6 项改动，请逐一判断哪些属于 **向后兼容（Non-Breaking）**，哪些属于 **破坏性变更（Breaking Change）**：
① 响应体新增可选字段 `estimatedHours?: number`；
② 请求体新增必填字段 `sprintId: string`；
③ 请求体新增可选字段 `tags?: string[]`（未传时默认 `[]`）；
④ 把响应字段 `assigneeName` 直接改名为 `ownerName`；
⑤ 把响应字段 `priority` 的类型从 `"low" | "high"` 改为 `1 | 2`；
⑥ 新增一个全新接口 `GET /api/v1/tasks/stats`。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - **向后兼容（Non-Breaking）**：**①、③、⑥**（响应新增字段旧端可忽略、入参新增可选字段旧端不传走默认值、全新端点不影响旧路径）。
  - **破坏性变更（Breaking Change）**：**②、④、⑤**（新增必填入参会让旧端全线 `400`；直接改名响应字段会让未刷新旧前端读到 `undefined` 崩溃；更改字段类型会破坏旧端解析与渲染）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 助手帮前端写的“工单流转请求封装”，里面暗藏 **3 处严重隐患**，请先不运行，逐一指出它们在哪里及如何修复：

```ts
export async function moveTask(taskId: string, action: string) {
  const res = await fetch(`/api/v1/task/${taskId}/transitions`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
  if (!res.ok) {
    const err = (await res.json()) as { detail: string };
    alert(err.detail);
    return null;
  }
  return (await res.json()) as TaskDto;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处严重隐患**：
  1. **手写硬编码路径且拼错 + 裸 `string` 入参**：真实路径是 `/api/v1/tasks/{taskId}/transitions`，这里漏了 `s` 写成 `/task/`，且 `action: string` 丢失了 `TaskAction` 枚举约束；应改用 OpenAPI 派生的 `client.request("POST", "/api/v1/tasks/{taskId}/transitions", { params: { taskId }, body: { action } })`。
  2. **裸 `as TaskDto` 跳过运行时校验**：既没有校验返回体是 `{ task, eventCount }` 还是裸 `TaskDto`（这里甚至直接断言错了外层包装结构！），也没有 Zod 边界校验，运行期必出脏数据。
  3. **直接把后端 `err.detail` 弹给用户**：无法支持多语言（`zh-CN`/`en-US`），容易暴露内部调试信息，且遇到非 JSON 错误页时 `res.json()` 会直接抛未捕获异常；应归一化为 RFC 7807 `ProblemDetails` 并经 `formatLocalizedProblem(problem, locale)` 展示带兜底的友好文案。

</details>

**题 4**：后端把某个错误码从 `TEAMFLOW_VALIDATION_FAILED` 之外新增了一个 `TEAMFLOW_QUOTA_EXCEEDED` 并提前发布上线，而部分用户浏览器里还缓存着昨天的旧版前端代码。如果旧版前端写成 `return ERROR_I18N_CATALOG[locale][problem.code];`，用户屏幕上会发生什么？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案与原理解析**：
  - 用户屏幕上会渲染出空白横幅、`"undefined"` 文本，甚至在后续调用 `.trim()` / `.length` 时触发 `TypeError` 导致页面崩溃。
  - 原因是 TypeScript 的 `Record<TeamflowErrorCode, string>` 仅保证**同一版本编译期**不漏键，无法阻止**跨版本运行期**新版后端发来旧前端还不认识的新错误码。必须在运行期查表处增加向前兼容兜底（`catalog[errorCode] ?? UNKNOWN_ERROR_FALLBACK[locale]`）。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：现在产品团队决定把 `TaskDto` 中的 `assigneeName: string` 演进为更结构化的对象 `assignee: { displayName: string }`，且要求在 `/api/v1/tasks` 线上零宕机平滑过渡。请你写出完整的 **Expand-Contract 三步演进方案**，并写出一段调用 `diffOpenApiCompatibility(prevDoc, expandDoc)` 验证第 1 步完全向后兼容的测试代码。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **三步演进方案**：
  1. **Expand（扩展并存）**：在 `/api/v1/tasks` 的响应中新增 `assignee: { displayName: string }`，同时继续保留并双写 `assigneeName: string`（在 OpenAPI 规范中标记 `deprecated: true`），响应头附带 `Deprecation` 与 `Sunset` 截止日期；
  2. **Migrate（全端迁移）**：前端升级 SDK 并全部改读 `task.assignee.displayName`，通过后端日志/监控确认旧版前端与第三方对 `assigneeName` 的依赖归零；
  3. **Contract（收缩清理）**：在 `Sunset` 到期后（或切入 `/api/v2/tasks` 时）移除 `assigneeName`。
- **参考验证代码（验证第 1 步零 Breaking Change）**：
```ts
import {
  buildTeamflowOpenApiDocument,
  diffOpenApiCompatibility,
  type OpenApiDocument,
} from "@ts-expert/p5-shared-contracts";

const baseDoc = buildTeamflowOpenApiDocument();
const createOp = baseDoc.paths["/api/v1/tasks"]!.post!;
const base201 = createOp.responses["201"]!;

const expandDoc: OpenApiDocument = {
  ...baseDoc,
  paths: {
    ...baseDoc.paths,
    "/api/v1/tasks": {
      ...baseDoc.paths["/api/v1/tasks"]!,
      post: {
        ...createOp,
        responses: {
          ...createOp.responses,
          "201": {
            ...base201,
            properties: {
              ...base201.properties,
              assigneeName: { type: "string", deprecated: true },
              assignee: { type: "object" },
            },
          },
        },
      },
    },
  },
};

const issues = diffOpenApiCompatibility(baseDoc, expandDoc);
// 预期 issues.length === 0（完全向后兼容）
console.log("Expand 阶段兼容性违例数:", issues.length);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **共享 DTO ≠ 全链路类型安全**：必须用 OpenAPI 3.1 规范派生强类型 SDK 锁死路径、方法、参数与响应，并配运行期 Zod 校验，彻底消灭手写 URL 与 `as TaskDto`。
2. **生成产物只读 + CI 漂移门禁**：永远改唯一真相源再重生成 SDK，绝不手改 `generated-api-types.ts`，靠契约指纹门禁在 CI 拦下忘同步的 PR。
3. **线上演进严守向后兼容**：绝不一步改名/删字段或新增必填入参；用 **Expand-Contract 三步法** + `Deprecation`/`Sunset` 响应头零宕机演进。
4. **错误码稳、提示语活**：后端只返稳定机器错误码，前端靠编译期穷尽的多语言目录渲染友好文案，并为未来未知错误码保留运行期向前兼容兜底。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 端到端类型安全（End-to-End Type Safety） | 从后端路由到 HTTP 路径/参数再到前端调用处的全链路编译期类型一致性 |
| 契约代码生成（OpenAPI Codegen / SDK Generation） | 从机器可读的 OpenAPI 规范自动产出强类型客户端与类型定义，消灭手写胶水代码 |
| 契约漂移与漂移门禁（Contract Drift & Drift Check） | 后端改接口未重生成 SDK 导致的脱节；CI 比对契约指纹在合并前自动红灯拦截 |
| 向后兼容变更（Backward-Compatible / Non-Breaking Change） | 服务端升级后，未更新的旧版客户端依然可正常调用而不报错的演进 |
| 破坏性变更（Breaking Change） | 会立刻导致旧版客户端报错或崩溃的改动（如删改响应字段、新增必填入参） |
| 扩展-迁移-收缩模式（Expand-Contract Pattern） | 先新增并存、再迁移调用方、最后安全删除旧字段的零宕机三步演进法 |
| 接口版本策略（API Versioning: URI / Header） | 必须引入破坏性变更时，通过 `/api/v1`→`/api/v2` 或请求头让新旧协议并存 |
| 弃用与日落响应头（`Deprecation` & `Sunset` HTTP Headers） | RFC 标准响应头，机器可读地告知客户端接口已弃用及计划下线日期 |
| 国际化与多语言错误目录（i18n Error Catalog） | 后端返稳定错误码，前端按用户语言映射友好提示并内置编译期穷尽校验 |
| 向前兼容（Forward Compatibility） | 旧版客户端遇到新版后端新增的未知字段或未知错误码时优雅兜底而不崩溃的能力 |

### 本课 AI 辅助开发守则（阶段三：企业实战期 · API 契约演进专项 Review）
AI 非常喜欢帮开发“一口气把接口改干净”（比如直接把 `assigneeName` 改成 `ownerName`，或为了修编译错误顺手去改 `generated-api-types.ts`），这在真实线上极具杀伤力。使用 AI 修改接口时请遵守以下规范：

- **推荐这样用 AI（可直接复制的契约变更前置审查 Prompt）**：
  > “我计划修改 `projects/p5-teamflow-saas` 的 `/api/v1` 接口契约（变更需求见下文）。在写任何代码前，请先按 `AGENTS.md` 第 4 节逐项输出《API 兼容性评估表》：① 逐条判定本次改动是否包含 Breaking Change（新增必填入参/删除或改名响应字段/改类型/删路径）；② 若存在破坏性变更，给出 Expand-Contract 三步过渡方案及 `Deprecation`/`Sunset` 响应头计划；③ 严禁手工修改 `generated-api-types.ts` 或使用 `as TaskDto`，必须先更新 `packages/shared-contracts` 的 OpenAPI 规范、同步指纹并通过 `verify:p5`。”
- **本课严禁这样用 AI**：
  - ❌ 编译报错时让 AI 直接手改 `generated-api-types.ts` 或在前端用 `as unknown as TaskDto` 强行消红；
  - ❌ 在未做兼容性评估前直接让 AI 重命名或删除线上 `/api/v1` 已有响应字段。

### 下节预告
现在 `P5` 的前后端已经通过 OpenAPI 3.1 规范、强类型 SDK、兼容性门禁与多语言错误目录实现了端到端契约闭环。但真实的多人协作 SaaS 马上会面临更棘手的并发与实时挑战：用户手抖连点两次“创建工单”导致重复建单怎么办？两位同事同时编辑同一张工单互相覆盖怎么办？同事把工单拖到“已完成”后，其他人的看板怎么不用手动刷新就实时亮起？下一课 **`L36`：并发冲突、幂等性设计与实时协同（SSE）**，带你把这些高并发协作难题一网打尽！
