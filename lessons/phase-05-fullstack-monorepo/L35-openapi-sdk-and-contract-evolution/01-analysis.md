# Step 1 单课深度分析文档：`L35` - `全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` |
| **课号与目录** | `L35` / `lessons/phase-05-fullstack-monorepo/L35-openapi-sdk-and-contract-evolution/` |
| **建议学习时长** | `65–85 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p5-teamflow-saas` |
| **前序依赖课程** | `L08`（泛型与映射/工具类型）、`L10`（Promise 与 Zod 运行时边界）、`L22`（RFC 7807 `ProblemDetails` 统一错误模型）、`L24`（Zod 单一真相源编译 OpenAPI 3.1 规范）、`L32`（pnpm Monorepo 与 `shared-contracts` 架构边界）、`L33`（工单 6 态 FSM）、`L34`（多租户上下文与工作区权限） |
| **本课明确不讲（Scope Out）** | ① 写操作并发冲突（乐观锁 `ETag` / `version` 弹窗提示）、`Idempotency-Key` 幂等防重发与 SSE 实时推送（留待 **`L36`**）；② React 路由权限控制、URL SearchParams 状态同步与虚拟列表渲染性能优化（留待 **`L37`**）；③ Playwright 浏览器端到端自动化测试（留待 **`L38`**）；④ GraphQL / gRPC 二进制协议选型（仅在选型对比中一句点明边界，不展开实现） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能说清边界**：能向同事解释“已经有了 Monorepo 的 `shared-contracts` 包，为什么中大型团队依然需要 OpenAPI 3.1 规范 + 自动生成强类型 API Client SDK”，并能对比手写 `fetch(...) as TaskDto` 的致命盲区。
2. **能跑通流水线**：能在本地运行独立 Demo，亲手把一份 OpenAPI 3.1 契约生成强类型 TypeScript SDK，并用编译报错与 CI 契约漂移门禁（Spec-SDK Drift Check）拦截“改接口忘重生成”的事故。
3. **能判定演进兼容性**：面对任意接口变更提案（改字段名、删字段、新增必填入参、新增可选响应字段等），能准确判断它属于 **向后兼容（Non-Breaking）** 还是 **破坏性变更（Breaking Change）**，并用 **Expand-Contract（扩展-迁移-收缩）三步法** 配合 `Deprecation` / `Sunset` 响应头安全完成字段演进。
4. **能落地全栈项目**：能在 `projects/p5-teamflow-saas` 中打通 `packages/shared-contracts`（OpenAPI 3.1 生成器、兼容性比对器与多语言错误目录）→ `apps/api`（契约化 HTTP 路由分发层）→ `apps/web`（零手写路径的强类型 SDK 客户端与中英文错误横幅），并通过 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5`。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：为什么共享 DTO 还不够？<br/>手写 fetch 路径与 as 断言的盲区"] --> K2["核心点 2：OpenAPI 3.1 → 强类型 SDK 生成流水线<br/>路径/入参/响应全链路锁定 + 契约漂移门禁"]
  K2 --> K3["核心点 3：API 契约演进与向后兼容铁律<br/>Breaking vs Non-Breaking + Expand-Contract 三步法"]
  K3 --> K4["核心点 4：统一错误码与前端多语言友好提示<br/>穷尽覆盖映射 + 未知错误码向前兼容兜底"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 共享 DTO 与全链路 HTTP 契约的边界（为什么 `fetch("/api/v1/taks") as TaskDto` 很危险） | `L1 基础事实` | 生活类比 + 反例对照 | 融入 `D01` |
| 2 | OpenAPI 3.1 → 强类型 TypeScript SDK 代码生成原理与 CI 契约漂移门禁 | `L2 抽象模型` | 生活类比 + Mermaid 流水线图 + 改错实验 | **是（`L35-D01`）** |
| 3 | API 向后兼容判定准则、Expand-Contract 三步演进法与 `Deprecation`/`Sunset` 响应头 | `L3 反直觉陷阱` | 生活类比 + 变更判定矩阵 + Mermaid 时序图 + 改错实验 | **是（`L35-D02`）** |
| 4 | 统一错误码驱动的前端多语言（i18n）友好提示与未知错误码向前兼容兜底 | `L2 抽象模型` | 代码对照 + 穷尽类型改错实验 | 融入 `D02` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：“我们都在同一个 Monorepo 里共享了 `TaskDto`，前端直接 `fetch` 再 `as TaskDto` 不就已经全链路类型安全了吗？”
- **错误直觉**：觉得只要 TypeScript 里不标红线，前后端就已经 100% 类型安全；把 `res.json() as Promise<TaskDto>` 当成真正的安全校验。
- **高频卡壳场景**：后端把路由从 `/api/v1/tasks` 改成 `/api/v1/work-items`，或者把 `POST` 改成 `PUT`，前端手写的字符串路径和 `as TaskDto` 编译**全绿**，直到上线后用户点击按钮才直接 `404` 或 `Cannot read properties of undefined`。
- **生活化类比**：共享 `TaskDto` 就像前后端都拿着同一份“快递包裹内部物品清单”，但如果你寄快递时**把收件地址手抄错了**（手写 URL 字符串拼错），或者收件时**闭眼在签收单上打钩不拆箱验货**（`as TaskDto` 强行断言），包裹依然会寄丢或装错货。OpenAPI + 自动生成 SDK 则是“连收件地址、寄送方式、包裹清单一起机打条形码，收件时扫码核验”。
- **类比边界提醒**：条形码（TypeScript 类型）只存在于**编译期**，打包成 JavaScript 发到浏览器后会被擦除；因此生产级 SDK 在接收服务端响应时，仍需对关键边界辅以 Zod 运行时校验（防旧端/网关返回意外格式）。

### 盲区 2：“自动生成的 SDK 文件也是普通 `.ts` 代码，我发现少了个字段，直接手动改一下生成文件不就快多了？”
- **错误直觉**：把 `generated-api-types.ts` 当成普通手写源码去顺手修改，图省事不想去改后端契约或重跑生成器。
- **高频卡壳场景**：手工修改了生成文件，本地能跑通；两周后同事改了另一个接口并执行代码生成，**所有手工改动被一键覆盖清空**，线上功能离奇回退；或者后端改了契约忘了重新生成 SDK，导致前后端契约悄悄漂移。
- **生活化类比**：生成的 SDK 代码就像**建筑施工蓝图打印出来的纸质副本**——你拿圆珠笔在纸质副本上把门往左画了 2 米，工地确实临时按你画的装了；但下次设计师从 CAD 原图重新打印新版图纸时，你拿圆珠笔画的改动会彻底消失。正确做法永远是**改 CAD 原图（后端契约/OpenAPI Spec）再重新打印（Codegen），并让 CI 核对图纸指纹（Drift Check）**。
- **类比边界提醒**：生产中如果确实需要给自动生成的 SDK 增加业务辅助逻辑（如鉴权头注入、错误弹窗格式化），应把生成文件当作**只读底层零件**，在旁边的手写包装文件（如 `teamflow-api-client.ts`）中组合调用，绝不直接编辑生成产物。

### 盲区 3：“后端把响应字段 `assigneeName` 改名成 `ownerName` 很干净啊，只要前后端一起发版不就没问题了吗？”
- **错误直觉**：以为“我改完前端和后端，一起点发布按钮”，全世界的用户就会在同一毫秒切到新版本。
- **高频卡壳场景**：线上滚动发布（Rolling Deployment）期间，新旧后端与旧版浏览器缓存页面会**同时并存数分钟到数小时**（移动端 App 甚至并存数个月）。只要后端一步删掉或重命名旧字段，还没刷新网页的在线用户立刻报错白屏；或者反过来“旧接口加了一个必填入参”，所有旧客户端提交全部返回 `400`。
- **生活化类比**：高架桥换车道不能“先炸掉旧桥、再花三天建新桥”，否则桥上正在开的车全掉进河里。工程上必须用 **Expand-Contract（扩展-迁移-收缩）三步法**：先在旁边搭好新桥并和旧桥**同时通车**（Expand：同时返回新旧两个字段，旧字段标 `deprecated`），等所有车辆都改走新桥（Migrate：前端升级并观测旧字段调用归零），最后才安全拆除旧桥（Contract：下个大版本或 Sunset 到期后移除旧字段）。
- **类比边界提醒**：Expand-Contract 会带来短暂的“冗余字段并存期”，因此必须给旧字段附上明确的 `Deprecation` 与 `Sunset` 截止日期，并在观察期满后按期清理，避免把“临时兼容桥”变成永久技术债。

### 盲区 4：“后端报错时已经返回中文 `detail` 了，前端直接把后端的报错文字 `alert` 出来不就行了吗？”
- **错误直觉**：把后端 `ProblemDetails.detail` 当成最终展示给终端用户的界面文案。
- **高频卡壳场景**：① 面向海外客户要支持英文界面时，后端硬编码中文彻底抓瞎；② 后端日志级报错里可能包含字段名、内部表结构或生硬英文（如 `priority: Invalid enum value`），直接弹给普通用户既不友好又泄露实现细节；③ 如果前端把错误码写死且没有兜底分支，某天后端新增一个错误码 `RATE_LIMIT_EXCEEDED`，旧版前端查字典拿到 `undefined`，直接渲染空白提示条。
- **生活化类比**：后端错误码（如 `TEAMFLOW_VERSION_CONFLICT`）就像医院化验单上的**国际标准疾病编码（ICD）**，它稳定、精确、机器可读；前端多语言错误字典则是面向不同语种患者的**通俗就诊说明书**（中文/英文各有清晰指引）。即使某天遇到字典里还没收录的新编码，也要优雅展示一张通用的“请联系支持并附上错误码”兜底卡片，而不是白屏。
- **类比边界提醒**：前后端共享的错误码枚举在**编译期**能靠 `Record<TeamflowErrorCode, string>` 强制全量覆盖；但在**运行期**（新后端对旧前端），前端必须把入参视作可能包含未知字符串的 `string`，提供安全的 `fallback` 兜底。

---

## 5. 最小化独立 Demo 详细规划

### Demo 1：`demos/L35-D01-openapi-sdk-codegen-pipeline/`
- **包名**：`@ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline`
- **单一教学目标**：剥离 NestJS/Fastify 与外部 CLI 黑盒，用 ~115 行零外部依赖的纯 TypeScript 演示“手写 `fetch` + `as` 断言的静默崩溃” vs “由 OpenAPI 3.1 规范自动生成强类型 SDK 客户端 + 契约指纹漂移门禁”的完整闭环。
- **剥离的噪音与预计规模**：零数据库、零真实端口监听、零第三方 Codegen CLI；采用内存确定性 `Transport` 模拟 HTTP 请求，核心演示文件 `src/index.ts` 控制在 **110–120 行**，配套 `src/index.test.ts`（3 条 Vitest 自动化断言：合法强类型调用、契约漂移检测拦截、运行时响应字段缺失拦截）。
- **核心验证脚本**：`pnpm run verify:lesson -- L35`
- **预期输出结构**：
  - `=== 实验 1：反例 — 手写 fetch 路径拼错 + as 强行断言（编译全绿，上线崩溃） ===`
  - `=== 实验 2：正例 — 从 OpenAPI 3.1 生成强类型 SDK 与全链路类型安全调用 ===`
  - `=== 实验 3：CI 契约漂移门禁（Spec-SDK Drift Check） ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期锁死路径与请求体）**：
    - **实验动作**：在 `src/index.ts` 的实验 2 中，把强类型 SDK 调用 `sdk.request("POST", "/api/v1/tasks", { ... })` 的路径故意拼错成 `"/api/v1/taks"`（或把 `priority: "high"` 改成 `"critical"`）。
    - **预期触发**：运行 `pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck` 立即触发 TypeScript 编译报错（如 `TS2345` / `TS2322`，具体行号与精确报错文本在 Step 2 实测回填）。
    - **教学领悟**：由 OpenAPI 派生的路径联合类型与映射请求体把“运行时 404/400”提前到敲下键盘的 0.5 秒内消灭。
  - **实验 2（CI 契约漂移门禁拦下忘重生成）**：
    - **实验动作**：在 `src/index.ts` 中模拟后端给 OpenAPI Spec 新增一个字段但忘记更新 `GENERATED_SPEC_FINGERPRINT`（或在测试中篡改指纹），运行 `start`。
    - **预期触发**：漂移门禁明确打印 `DRIFT_DETECTED` 并列出差异摘要，阻断合并。
    - **教学领悟**：代码生成流水线必须配“漂移门禁”，才能防止生成产物与后端真相源脱节。

### Demo 2：`demos/L35-D02-api-compat-and-i18n-errors/`
- **包名**：`@ts-expert/demo-l35-d02-api-compat-and-i18n-errors`
- **单一教学目标**：用 ~115 行零外部依赖纯 TypeScript 实现 **OpenAPI 契约兼容性静态比对器（Breaking vs Non-Breaking）**、**Expand-Contract 三步安全字段改名**，以及 **多语言（`zh-CN` / `en-US`）统一错误码映射与未知错误码向前兼容兜底**。
- **剥离的噪音与预计规模**：零外部依赖，核心文件 `src/index.ts` 控制在 **110–120 行**，配套 `src/index.test.ts`（3 条 Vitest 自动化断言：破坏性变更精准检出、Expand-Contract 兼容演进放行并带 `Deprecation`/`Sunset` 头、多语言错误翻译与未来未知错误码兜底）。
- **核心验证脚本**：`pnpm run verify:lesson -- L35`
- **预期输出结构**：
  - `=== 实验 1：API 契约演进门禁 — 破坏性变更（BREAKING）被瞬间拦截 ===`
  - `=== 实验 2：Expand-Contract 三步安全演进（COMPATIBLE + Deprecation/Sunset 头） ===`
  - `=== 实验 3：统一错误码多语言友好提示与未知错误码向前兼容兜底 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（多语言字典穷尽检查）**：
    - **实验动作**：在 `src/index.ts` 的 `ERROR_I18N_CATALOG["en-US"]` 中故意删掉 `TEAMFLOW_VERSION_CONFLICT` 这一行。
    - **预期触发**：运行 `pnpm --filter @ts-expert/demo-l35-d02-api-compat-and-i18n-errors run typecheck` 立即触发 `TS2741` 缺失属性编译报错（具体行号与原文在 Step 2 实测回填）。
    - **教学领悟**：`Record<SupportedLocale, Readonly<Record<KnownErrorCode, string>>>` 能确保任何新错误码在所有语言包里“一个都不能少”。
  - **实验 2（将兼容演进退化为破坏性变更）**：
    - **实验动作**：在实验 2 的 `v1ExpandedSpec` 中把旧字段 `assigneeName` 直接删除（跳过并存期），运行 `start`。
    - **预期触发**：兼容性比对器立即由 `COMPATIBLE` 转为 `BREAKING` 并报告 `RESPONSE_FIELD_REMOVED: assigneeName`。
    - **教学领悟**：亲眼验证为什么线上字段改名必须经历“先加新字段并存，待旧端下线再删旧字段”的 Expand-Contract 周期。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p5-teamflow-saas/`
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p5-teamflow-saas/packages/shared-contracts/src/api-contract.ts` — 定义 TeamFlow `v1` 端点契约描述表、纯 TypeScript **OpenAPI 3.1 文档生成器** `buildTeamflowOpenApiDocument()`、确定性契约指纹 `computeOpenApiFingerprint()` 与 **OpenAPI 向后兼容演进比对器** `diffOpenApiCompatibility()`（零 `node:*`/框架依赖，完全符合契约包纯净红线）。
  - `[新增]` `projects/p5-teamflow-saas/packages/shared-contracts/src/error-i18n.ts` — 定义 `SupportedLocale`（`"zh-CN" | "en-US"`）、编译期穷尽覆盖的 `ERROR_I18N_CATALOG` 与面向未来未知错误码的向前兼容格式化函数 `formatLocalizedError()`。
  - `[修改]` `projects/p5-teamflow-saas/packages/shared-contracts/src/index.ts` & `index.test.ts` — 导出 OpenAPI 生成器、兼容性比对器与多语言错误目录，并补充单元测试。
  - `[新增]` `projects/p5-teamflow-saas/apps/api/src/openapi/teamflow-http-router.ts` — 面向 OpenAPI 3.1 契约的后端 HTTP 分发适配器，暴露 `GET /api/v1/health`、`GET /api/v1/openapi.json`、`GET /api/v1/tasks`、`POST /api/v1/tasks`、`POST /api/v1/tasks/:taskId/transitions`、`GET /api/v1/workspaces`，自动附加 `X-API-Contract-Version` 并在弃用接口上输出标准 `Deprecation` / `Sunset` 响应头。
  - `[新增]` `projects/p5-teamflow-saas/apps/api/src/openapi/teamflow-http-router.test.ts` — 验证 `/api/v1/openapi.json` 输出规范合法、所有契约端点返回体严格通过对应 Zod Schema 校验、多租户上下文隔离与弃用响应头正确输出。
  - `[修改]` `projects/p5-teamflow-saas/apps/api/src/index.ts` — 导出 `TeamflowHttpRouter` 及 HTTP 请求/响应接口类型。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/sdk/generated-api-types.ts` — 对标 OpenAPI Codegen 产物的强类型 `TeamflowApiPaths` 契约映射表与 `GENERATED_OPENAPI_FINGERPRINT` 指纹常量（顶部明确标注 `AUTO-GENERATED — DO NOT EDIT MANUALLY`）。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/sdk/teamflow-api-client.ts` — 零手写字符串路径的强类型全栈 API Client（`createTeamflowApiClient(transport)`），支持类型安全的路径模板参数替换（如 `{taskId}`）、请求/响应 Zod 运行时边界校验、自动归一化 RFC 7807 `ProblemDetails` 并附带多语言友好提示，以及 `assertSdkInSyncWithOpenApi()` 漂移自检函数。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/sdk/teamflow-api-client.test.ts` — 验证 SDK 强类型调用、路径参数插值、响应体畸形数据拦截、中英文错误横幅与 OpenAPI 契约指纹漂移门禁。
  - `[修改]` `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts`、`src/index.ts`、`src/task-view-model.test.ts` — 升级 `formatProblemBanner(problem, locale = "zh-CN")` 复用 `shared-contracts` 多语言目录（保持原单参调用 100% 向后兼容）并导出 SDK 模块。
  - `[修改]` `projects/p5-teamflow-saas/AGENTS.md` — 新增第 4 节“API 契约演进与 OpenAPI SDK 同步红线（L35 新增）”。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` — Monorepo 架构边界检查通过（3 个子包拓扑合法、零环境污染与反向依赖），3 个子包 `tsc --noEmit` 零报错，全部 Vitest 测试套件全绿。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 端到端类型安全（End-to-End Type Safety） | 第 2.1 节 | 从后端路由与数据库模型出发，一路贯通到 HTTP 协议层与前端调用处的全链路编译期类型一致性 |
| 契约代码生成（OpenAPI Codegen / SDK Generation） | 第 2.2 节 | 以机器可读的 OpenAPI 规范为源头，自动生成前端类型定义与强类型 HTTP 客户端代码，消除手写胶水代码 |
| 契约漂移与漂移门禁（Contract Drift & Drift Check） | 第 2.2 节 | 后端接口已改但前端生成 SDK 未同步导致的脱节现象；CI 通过比对规范指纹在合并前自动红灯拦截 |
| 向后兼容变更（Backward-Compatible / Non-Breaking Change） | 第 2.3 节 | 服务端升级后，尚未更新的旧版前端或第三方客户端依然能正常调用而不报错的演进方式 |
| 破坏性变更（Breaking Change） | 第 2.3 节 | 会导致旧版客户端立刻解析失败、报错或业务异常的接口改动（如删改字段名、新增必填入参） |
| 扩展-迁移-收缩模式（Expand-Contract Pattern） | 第 2.3 节 | 分三步安全演进接口/表结构的方法：先新增并存、再迁移全部调用方、最后安全删除旧字段 |
| 接口版本策略（API Versioning: URI / Header） | 第 2.3 节 | 当必须引入破坏性变更时，通过路径前缀（如 `/api/v1` → `/api/v2`）或请求头让新旧协议并行共存的治理机制 |
| 弃用与日落响应头（`Deprecation` & `Sunset` HTTP Headers） | 第 2.3 节 | RFC 标准化响应头，用于在响应中明确告知客户端某接口已弃用及计划下线日期 |
| 国际化与多语言错误目录（i18n Error Catalog） | 第 2.4 节 | 后端只返稳定机器错误码，前端按用户语言（如 `zh-CN`/`en-US`）映射为友好提示并内置未知码兜底的设计 |
| 向前兼容（Forward Compatibility） | 第 2.4 节 | 旧版客户端遇到新版后端新增的未知字段或未知错误码时，能够优雅忽略或走默认兜底而不崩溃的能力 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. **图解 1（`flowchart LR`）**：OpenAPI 3.1 单一真相源 → 契约指纹与兼容性门禁 → 前端强类型 SDK 生成 → 编译期路径/入参锁定 + 运行时 Zod 边界校验的全链路闭环图。
  2. **图解 2（`sequenceDiagram`）**：Expand-Contract 三步安全演进时序图（展示滚动发布期间旧前端与新后端共存时，为什么“直接改名”会炸掉线上，而“双字段并存 + `Deprecation`/`Sunset` → 迁完再删”零宕机）。
- **高频报错 FAQ 预判（4 条）**：
  1. 改了 `packages/shared-contracts` 里的 API 契约后，运行 `verify:p5` 报 `OpenAPI 契约指纹不一致（SDK Drift）` 怎么修？
  2. 为什么在 `apps/web` 的测试里直接 `import { TeamflowHttpRouter } from "@ts-expert/p5-api"` 会被 `check-boundaries.mjs` 拦截？前后端联调测试应该怎么解耦？
  3. 后端在响应 DTO 里新增了一个可选字段，为什么前端用 Zod `.strict()` 校验时反而报错了？什么时候该用 `.strict()`、什么时候该宽容未知响应字段？
  4. TypeScript 报错 `Type 'string' is not assignable to type 'TeamflowErrorCode'`，面对后端未来可能新增的错误码，前端错误映射函数该如何安全写类型？
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 共享 `shared-contracts` DTO 与 OpenAPI 生成 SDK 的互补关系；② 给定 6 种真实接口变更，逐一判定 `Non-Breaking` 还是 `Breaking` 并说明理由。
  - 排错/读代码题（2 题）：① 揪出一段 AI 生成前端 `fetch` 封装里的 3 处“伪类型安全”隐患（手写路径、`as TaskDto`、硬编码中文 `detail`）；② 诊断一段“后端一步改名 + 前端未设未知错误码兜底”引发的滚动发布线上事故。
  - 动手拓展题（1 题）：为 `Teamflow` 设计把 `assigneeName` 安全演进为 `assignee: { displayName: string }` 的 Expand-Contract 三步变更方案，并在 `diffOpenApiCompatibility` 规则下验证每一步是否兼容。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段三：企业实战期）：
  - **推荐用法**：在让 AI 修改后端接口前，先提供本课的 OpenAPI 兼容性检查清单与 `AGENTS.md` 第 4 节红线，要求 AI 先输出“变更兼容性评估表（Breaking vs Non-Breaking）”，再执行 Expand-Contract 实现与 SDK 同步；
  - **禁止用法**：严禁让 AI 直接手改 `generated-api-types.ts` 来凑编译通过，也严禁让 AI 在前端用 `as unknown as TaskDto` 绕过响应校验或跳过漂移门禁测试。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L35-D01` / `L35-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
