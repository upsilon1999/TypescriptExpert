# Step 1 单课深度分析文档：`L31` - 企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收（P4 验收）

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 4 - 中大型企业级后端架构实战——NestJS 深度`（Phase 4 收官与 `P4` 正式验收课） |
| **课号与目录** | `L31` / `lessons/phase-04-enterprise-nestjs/L31-observability-health-probes-and-p4-acceptance/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p4-order-workflow-backend`（`P4` 企业级订单流转与多级审批后端系统 — **正式结项验收 `ACCEPTED`**） |
| **前序依赖课程** | `L25`（NestJS IoC/DI 容器、模块封装、`Symbol` Token 与 `enableShutdownHooks()` 优雅停机）、`L26`（NestJS 5 大切面管道、`RequestIdMiddleware`、`ResponseEnvelopeInterceptor` 与 RFC 7807 `ProblemDetailsFilter`）、`L27`（RBAC/ABAC 双 `APP_GUARD` 与不可篡改 SHA-256 审计日志）、`L28`（交互式事务与乐观/悲观锁）、`L29`（Cache-Aside 缓存与延迟/DLQ 任务队列）、`L30`（复合索引、键集游标分页与审批待办查询下推） |
| **本课明确不讲（Scope Out）** | 1. 不搭建 ELK / Grafana Loki / Prometheus / OpenTelemetry Collector 分布式追踪与监控集群（性能排查与云原生生产交付留到 Phase 6 `L39`/`L40`）；<br>2. 不使用 `AsyncLocalStorage` 实现多租户 SaaS 数据库行级隔离（留到 Phase 5 `L34`，本课先彻底打通 `AsyncLocalStorage` 上下文透传原理）；<br>3. 不涉及前端性能监控与 Playwright 全栈 E2E 浏览器自动化（留到 `L38`/`L39`）。 |

---

## 2. 学习目标（可验证动作，5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **结构化日志与级别治理**：能向同事说清为何生产后端严禁使用 `console.log` 拼接非结构化字符串，并能配置 `pino` 输出标准单行 JSON（NDJSON）日志与 `LOG_LEVEL` 分级开关；
2. **日志脱敏防线**：能为 `pino` 配置敏感字段脱敏清单（`redact`），确保 `password`、`authorization`、`token`、`cookie`、`phone` 等隐私与凭据在写入日志前自动替换为 `"[REDACTED]"`；
3. **跨异步链路的 `traceId` 自动透传**：能使用 Node.js 原生 `AsyncLocalStorage` 在请求入口绑定 `traceId`，让深层 Service / Repository / Filter 无需层层传参即可自动在每条日志里携带同一追踪号，且高并发下绝不串味；
4. **双健康探针与优雅停机排空**：能准确区分存活探针 `/health/live` 与就绪探针 `/health/ready` 的职责边界，并实现依赖故障或停机排空（`draining`）时 `/health/live` 仍返 `200`、`/health/ready` 返回 `503 Service Unavailable`；
5. **NestJS DI 替换测试与 P4 验收**：能熟练使用 `@nestjs/testing` 的 `Test.createTestingModule().overrideProvider(Token).useValue(...)` 精准替换边界依赖，完成 `P4` 订单审批系统全链路端到端 API 验收并全部通过自动化校验。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：结构化 JSON 日志 (NDJSON) 与 Pino 日志级别"] --> K2["核心点 2：敏感字段自动脱敏 (Redaction) 防凭据泄漏"]
  K2 --> K3["核心点 3：AsyncLocalStorage 跨异步自动透传 traceId"]
  K3 --> K4["核心点 4：双健康探针 /health/live vs /health/ready 与优雅排空"]
  K4 --> K5["核心点 5：NestJS TestingModule overrideProvider 与 P4 全链路验收"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 为什么生产禁用 `console.log`：结构化 JSON（NDJSON）、Pino 高性能序列化与日志级别 | `L1 基础事实` | 生活类比（流水账日记 vs 标准化快递面单）+ 真实 JSON 输出对照 | `是`（并入 `D01`） |
| 2 | 敏感字段自动脱敏（`pino` `redact` 路径与防泄漏红线） | `L3 反直觉陷阱` | 改错实验（删掉 `redact` 路径后明文 `Bearer` Token/密码直接裸奔） | `是`（`D01`） |
| 3 | `AsyncLocalStorage` 异步上下文自动透传 `traceId`（对比全局变量并发串味） | `L3 反直觉陷阱` | 生活类比（服务员口袋小纸条 vs 餐桌专属点菜单夹）+ Mermaid 时序图 + 并发串味改错实验 | `是`（`D01`） |
| 4 | 云原生双探针：`/health/live`（存活）vs `/health/ready`（就绪 `200`/`503`）与 `draining` 优雅排空 | `L2 抽象模型` | 生活类比（急诊室测心跳 vs 餐厅挂“暂停接客”牌）+ Mermaid 架构图 + 误把 DB 检查塞进 Liveness 的改错实验 | `是`（`D02`） |
| 5 | NestJS `Test.createTestingModule()` + `overrideProvider()` 精准依赖替换与 `P4` 验收闭环 | `L2 抽象模型` | 真实 NestJS + Fastify 集成测试对比 + `P4` 完整端到端验收套件 | `是`（`D02` + `P4`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：觉得 `console.log("订单失败:", orderId, err)` 人眼看着最顺眼，不理解为何生产环境必须打“一堆大括号”的 JSON 日志
- **错误直觉**：觉得日志就是给自己坐在电脑前肉眼看的，输出成 `{"level":30,"time":...,"traceId":"req-1","msg":"..."}` 反而密密麻麻难看懂。
- **高频卡壳场景**：上线后凌晨 3 点收到报警，面对 10 台服务器、每秒 500 条交错打印的自由文本，用 `Ctrl+F` 根本分不清哪几行属于同一个报错请求，也没法统计“过去 5 分钟 `statusCode >= 500` 的接口排名前三”。
- **生活化类比**：手写散文日记 vs **标准化快递面单**。你自己写日记写“今天给老张寄了两双鞋”很随意，但全国每天一亿个包裹，分拣机根本读不懂散文；只有贴上固定字段（寄件人、收件人、单号、重量）的标准化面单，机器才能 1 秒钟按单号串联全链路。
- **类比边界提醒**：开发期本地调试可以用 `pino-pretty` 把 JSON 渲染成彩色易读格式，但**生产环境绝对禁止启用 `pino-pretty`**（会消耗大量 CPU 并破坏日志采集器的单行 JSON 解析）。

### 盲区 2：以为在 Node.js 里定义一个模块全局变量 `let currentTraceId = ""` 就能在任意函数里拿到当前请求的 `traceId`
- **错误直觉**：心想“Node.js 不是单线程吗？我在中间件里把 `currentTraceId = req.id` 赋值好，后面 Service 读这个变量不就行了，干嘛还要学一个听起来很吓人的 `AsyncLocalStorage`？”
- **高频卡壳场景**：本地一个人点一次按钮测试完全正常；一旦上线有两个用户同时发起请求，请求 A 在 `await db.query()` 等待时，请求 B 进来把 `currentTraceId` 改成了 `req-B`，结果请求 A 醒来后把所有报错都记在了 `req-B` 头上，排查线上故障直接南辕北辙。
- **生活化类比**：服务员脑子里只记一个桌号（全局变量） vs **每张餐桌专属的磁性点菜单夹（`AsyncLocalStorage`）**。虽然厨房和传菜员是同一拨人（单线程事件循环），但只要每道菜的下单小票始终跟着那张餐桌的夹子走，哪怕同时炒 20 桌菜，传菜员也绝不会把 3 号桌的辣椒炒肉端到 8 号桌。
- **类比边界提醒**：`AsyncLocalStorage` 只会沿着 `als.run(store, fn)` 回调内部派生出的标准 Promise / `async/await` / `setTimeout` 异步链路自动传递；如果脱离了 `run()` 作用域（例如提前在应用启动时就建好的外部事件监听或队列回调），必须显式把 `traceId` 作为消息载荷字段透传进去。

### 盲区 3：把数据库、Redis 连通性检查塞进 `/health/live`（存活探针），引发容器“连环重启雪崩”
- **错误直觉**：以为“数据库连不上了，我的服务就不健康了，当然应该在 `/health/live` 返回 503 让平台重启一下试试！”
- **高频卡壳场景**：数据库只是短暂抖动 5 秒，结果 Kubernetes 发现所有 10 个后端实例的 `/health/live` 全返回 503，于是把 10 个本来活得好好的 Node.js 进程全部强杀重启；等数据库 5 秒后恢复时，10 个实例同时冷启动疯狂建连接，瞬间把数据库再次打挂。
- **生活化类比**：医院急诊室的 **“测心跳（Liveness）”** vs 餐厅门口的 **“暂停接客牌（Readiness）”**。厨师心跳正常（进程没死循环/没卡死），只是今天煤气管道临时停气 5 分钟（数据库抖动）；正确做法是先挂出“暂停接客”牌子（`/health/ready` 返回 `503`，让网关暂时别把新客人导进来），绝不能因为停气就把厨师拉去电击抢救（重启容器）。
- **类比边界提醒**：`/health/live` 也不是完全无用——当进程发生极端事件循环卡死或内部不可恢复的致命状态时，探针超时无响应才会触发重启；而在应用收到 `SIGTERM` 准备优雅停机时，应立即把就绪态切为 `draining`（`/health/ready` 返 `503`），让网关先摘除流量，再等待在途请求安全收尾。

### 盲区 4：写后端验收测试时，要么全靠手工点 Postman，要么把 `OrdersService` 全 Mock 掉假装测通了接口
- **错误直觉**：觉得集成测试太麻烦，或者为了测试写起来快，用 `overrideProvider(OrdersService).useValue({ createOrder: () => ... })` 把核心业务服务直接替身掉，看到 HTTP 200 就宣布验收通过。
- **高频卡壳场景**：真实业务里 Zod 校验、ABAC 策略、乐观锁、审计哈希链全都因为被 Mock 掉而根本没执行，上线第一天就曝出越权或超卖事故；反过来，如果想测“数据库挂了时 `/health/ready` 是否返回 503”，又不知道怎么在不改业务代码的前提下制造故障。
- **生活化类比**：飞机出厂前的 **“风洞整机联调”**。你不能把发动机拆了换个玩具风扇还宣称整机试飞合格（全 Mock 核心 Service）；正确做法是保留真实机身与核心引擎，只用外部风洞设备（`overrideProvider` 替换最外围的边界依赖，如数据库探针或时钟）来模拟极端雷暴天气（DB 宕机 / 停机排空）。
- **类比边界提醒**：`overrideProvider()` 应严格用于替换**最外围的基础设施边界**（如数据库连接探针、外部发邮件客户端、时钟）以制造确定性故障，而不要替换被测链路本身的核心领域逻辑（Guard、Pipe、Policy、Service）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均零外部数据库/Redis 依赖，100% 确定性输出，并通过 `pnpm run verify:lesson -- L31` 自动检验。

### Demo 1：`demos/L31-D01-pino-als-trace-and-redaction/`
- **包名**：`@ts-expert/demo-l31-d01-pino-als-trace-and-redaction`
- **单一教学目标**：用真实 `pino`（写入内存流实现 100% 确定性断言）与 `node:async_hooks` `AsyncLocalStorage`，直观对比全局变量并发 `traceId` 串味 vs `AsyncLocalStorage` 零穿参隔离透传，并实测 `redact` 敏感字段自动脱敏与日志级别过滤。
- **剥离的噪音与预计规模**：剥离 HTTP 框架、数据库与真实磁盘文件 I/O，核心 `src/index.ts` 约 115 行，配 `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L31`
- **预期输出结构**：
  - `实验 1`：2 个并发请求使用模块全局变量 `brokenTraceId` → 交叉污染，请求 A 的日志误打成了 `req-B`；
  - `实验 2`：同样 2 个并发请求改用 `AsyncLocalStorage` → 深层 `createOrderService()` / `writeAuditStep()` 无需传参，日志 100% 准确绑定各自 `traceId`；
  - `实验 3`：使用 `pino` `redact` 配置 + `level: "info"` 打印包含 `headers.authorization`、`payload.password`、`payload.phone` 的请求日志与一条 `debug` 日志 → 验证 `debug` 被过滤，3 个敏感字段全部变为 `"[REDACTED]"` 而普通业务字段 `orderId` 原样保留。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `src/index.ts` 中注释掉 `pino` 的 `redact` 配置项并运行 `pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run test`；
  - **预期触发**：单测立即失败，终端直接打印出明文 `Bearer secret-jwt-token` 与 `SuperSecret123!` 泄露进 JSON 日志；
  - **教学领悟**：深刻记住“脱敏配置必须内置在日志基础设施层并用自动化测试锁死”，绝不能指望业务开发每次打日志时手工记得删字段。
  - **实验 2 动作**：在 `src/index.ts` 的并发实验中，故意在 `traceStorage.run(...)` 外部直接调用 `getCurrentTraceId()`；
  - **预期触发**：返回 `"no-trace-context"` 兜底值而非抛出未捕获异常；
  - **教学领悟**：理解 `AsyncLocalStorage.getStore()` 在脱离异步上下文时返回 `undefined`，生产封装必须提供安全兜底值。

### Demo 2：`demos/L31-D02-health-probes-and-di-override/`
- **包名**：`@ts-expert/demo-l31-d02-health-probes-and-di-override`
- **单一教学目标**：用真实 `@nestjs/testing` + `@nestjs/platform-fastify` 演练 `/health/live` 与 `/health/ready` 的语义隔离，并用 `Test.createTestingModule().overrideProvider(DEPENDENCY_CHECKER).useValue(...)` 在零代码侵入下模拟依赖宕机与停机排空 `503`。
- **剥离的噪音与预计规模**：剥离认证、业务订单与 Prisma，仅保留最小 `HealthProbeModule` + `DEPENDENCY_CHECKER` Symbol Token，核心 `src/index.ts` 约 118 行，配 `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L31`
- **预期输出结构**：
  - `场景 1（正常就绪）`：`/health/live` → `200`，`/health/ready` → `200`（`database: "up"`, `cache: "up"`）；
  - `场景 2（通过 overrideProvider 注入数据库宕机替身）`：`/health/live` 仍为 `200`（绝不误杀重启），`/health/ready` 精准返回 `503`（`database: "down"`）；
  - `场景 3（优雅停机排空 draining）`：调用 `markDraining()` 后，`/health/live` 仍为 `200`，`/health/ready` 立刻返回 `503`（`status: "draining"`）。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：把 `getReadiness()` 的数据库检查误拷贝进 `getLiveness()` 中并运行测试；
  - **预期触发**：场景 2 的单测失败——数据库故障时 `/health/live` 错误返回了 `503`；
  - **教学领悟**：牢记存活探针绝不可依赖外部 DB/Redis，否则外部瞬时抖动会诱发全集群容器重启风暴。
  - **实验 2 动作**：在 `overrideProvider(DEPENDENCY_CHECKER).useValue(...)` 中故意漏写 `checkCache` 方法并执行 `pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run typecheck` 或运行 `test`；
  - **预期触发**：显式类型约束 `satisfies DependencyChecker` 立刻触发 TypeScript `TS2741` 编译报错（或在运行时暴露契约不完整）；
  - **教学领悟**：使用 `overrideProvider` 构造测试替身时必须用接口类型或 `satisfies` 锁死契约，避免写出“假替身”。

---

## 6. 实战项目增量规划（`P4` 正式结项验收）

- **目标项目**：`projects/p4-order-workflow-backend/`
- **依赖补充**：
  - `[修改]` `projects/p4-order-workflow-backend/package.json` — 在 `dependencies` 显式声明 `pino`，在 `devDependencies` 添加 `@nestjs/testing`（运行安装命令按 Windows 沙箱规则处理）。
- **拟新增/修改文件清单**：
  - `[修改]` `src/config/env.ts` & `src/config/env.test.ts` — 新增 `LOG_LEVEL`（默认 `"info"`，支持 `"fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent"`）Zod Fail-Fast 校验与单测；
  - `[新增]` `src/observability/request-context.ts` — 基于 `node:async_hooks` 的 `AsyncLocalStorage` 封装 `RequestContext`，提供 `runWithRequestContext()`、`getRequestContext()`、`getCurrentRequestId()`；
  - `[新增]` `src/observability/app-logger.service.ts` — 基于 `pino` 的企业级结构化日志服务：自动注入当前 `AsyncLocalStorage` 的 `traceId`/`requestId`、内置敏感字段 `redact` 脱敏清单（`password`、`token`、`authorization`、`cookie`、`secret`、`phone` 及其嵌套路径）、支持通过 `LOGGER_DESTINATION` Token 注入内存流供自动化测试断言；
  - `[新增]` `src/observability/observability.module.ts` — `@Global()` 模块，导出 `AppLoggerService` 与 `LOGGER_DESTINATION` Token；
  - `[修改]` `src/common/middleware/request-id.middleware.ts` — 在解析并设置 `x-request-id` 后，通过 `runWithRequestContext({ requestId, method, path }, () => next())` 启动整条异步请求上下文；
  - `[修改]` `src/common/interceptors/response-envelope.interceptor.ts` — 注入 `AppLoggerService`，每次成功响应自动记录单行结构化 `http.request.completed` JSON 日志（含 `traceId`/`method`/`path`/`statusCode`/`durationMs`）；
  - `[修改]` `src/common/filters/problem-details.filter.ts` — 注入 `AppLoggerService`，对 4xx 记 `warn`、对 5xx 记 `error` 结构化日志（内部保留脱敏后的故障诊断信息，对外 RFC 7807 响应继续严格脱敏）；
  - `[新增]` `src/health/health.service.ts` — 汇总进程存活态、优雅停机 `draining` 标志与外部依赖探针（数据库 `PrismaService`、缓存 `CacheStore`、任务队列 `JobQueue`），并开放 `HEALTH_DEPENDENCY_CHECKER` Token 供测试通过 `overrideProvider` 注入故障替身；
  - `[修改]` `src/health/health.controller.ts` & `src/health/health.module.ts` — 保留 `GET /health` 向后兼容，新增公开端点 `GET /health/live`（存活探针，恒返 `200`）与 `GET /health/ready`（就绪探针，全正常返 `200`，依赖故障或 `draining` 抛出 `503 Service Unavailable`）；
  - `[修改]` `src/app.module.ts` & `src/main.ts` — 注册 `ObservabilityModule`，在 `main.ts` 中移除裸 `console.log`，改用 `AppLoggerService` 打印结构化启动日志；
  - `[新增]` `src/p4-acceptance.e2e.test.ts` — **`P4` 正式结项端到端验收测试套件**：使用 `@nestjs/testing` + `FastifyAdapter` + 内存 Pino 日志流 + `overrideProvider`，一次性打通并验证：
    1. 完整订单多级审批闭环（下单预占库存 → 经理待办下推 & 审批通过核销 / 大额单交财务审批 → 审计哈希链 `verifyChain()` 为 `true` → 结构化 JSON 日志自动含 `traceId` 且敏感字段脱敏）；
    2. 双健康探针与 DI 替换验收（正常 `/health/live` & `/health/ready` 均 200 → `overrideProvider` 模拟 DB 宕机与 `markDraining()` 停机排空，验证 `/health/live` 仍为 200、`/health/ready` 返回 503 RFC 7807）；
    3. 企业级安全与并发红线回归（401/403/BOLA 404/SoD 禁自审/乐观锁 409/延迟超时关单释放库存）。
  - `[修改]` `projects/p4-order-workflow-backend/README.md` — 升级为 `P4` 验收总览文档，汇总 Phase 4（L25–L31）全套架构、接口清单、可观测规范与一键验收命令。
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L31`（退出码 `0`）
  - `$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/order_workflow"; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run test`（全部 7 套测试全绿，退出码 `0`）
  - `pnpm run verify:all`（全仓库所有 Demo 与 P1–P4 回归全绿，退出码 `0`）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已核对 `docs/glossary.md`（截至 L30 共 395 项），以下 10 组术语为本课首次正式系统引入：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **可观测性（Observability）** | 第 1.2 节 | 通过系统对外输出的日志（Logs）、指标（Metrics）和追踪（Traces）三大信号，无需登录服务器猜谜就能还原线上故障真相的能力 |
| **结构化日志与 NDJSON（Structured Logging / NDJSON）** | 第 3.1 节 | 每条日志都输出为一行固定字段的 JSON 对象（Newline-Delimited JSON），方便机器按 `traceId`、`statusCode` 等字段秒级检索与聚合告警 |
| **Pino 日志器（Pino Logger）** | 第 3.1 节 | Node.js 生态极低开销的 JSON 结构化日志库，也是 Fastify 默认内置的日志引擎，原生支持日志级别控制与高性能字段脱敏 |
| **日志级别（Log Level：`debug`/`info`/`warn`/`error`/`fatal`）** | 第 3.1 节 | 区分日志重要程度的严重性刻度，生产环境通常只开启 `info` 及以上级别，避免海量 `debug` 日志撑爆磁盘与 I/O |
| **日志脱敏（Log Redaction）** | 第 3.2 节 | 在日志序列化输出前，自动把密码、Token、Cookie、手机号等敏感字段值替换为 `"[REDACTED]"` 的安全机制 |
| **异步本地存储（`AsyncLocalStorage` / ALS）** | 第 3.3 节 | Node.js 原生 `node:async_hooks` 提供的异步请求上下文容器，能在整条 `async/await` 链路中自动隔离并传递 `traceId`，无需手工层层传参 |
| **追踪编号（`traceId` / Correlation ID）** | 第 3.3 节 | 串联单次用户请求经过网关、业务服务、数据库与异步队列全链路日志的唯一关联编号 |
| **存活探针（Liveness Probe / `/health/live`）** | 第 3.4 节 | 告诉容器编排平台“这个进程本身是不是已经卡死、需要重启”的轻量心跳检查，**严禁**依赖外部数据库或 Redis |
| **就绪探针（Readiness Probe / `/health/ready`）** | 第 3.4 节 | 告诉负载均衡“这个实例此刻能否安全接收新流量”的依赖检查，依赖异常或停机排空时返回 `503` 摘流而不重启容器 |
| **优雅排空（Graceful Draining）** | 第 3.4 节 | 服务收到停机信号（`SIGTERM`）时，先让就绪探针返回 `503` 停止接收新请求，再等待已在处理中的请求安全完成并关闭连接的过程 |
| **测试依赖覆写（`Test.createTestingModule()` / `overrideProvider`）** | 第 3.5 节 | NestJS 官方测试模块工具，允许在不修改生产代码的前提下，按 Token 精准替换某一个外围 Provider 为可控测试替身 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张 Mermaid）**：
  1. `sequenceDiagram`：**`AsyncLocalStorage` 并发 `traceId` 隔离与 Pino 自动附带全链路图**（展示请求 A 与请求 B 并发交错执行 `await` 时，各自通过专属 `ALS` Store 准确输出 `traceId`，并在写出前经过 `redact` 脱敏）；
  2. `flowchart LR`：**云原生双健康探针（`/health/live` vs `/health/ready`）与优雅停机 `draining` 流量摘除图**（清晰对照 Liveness 触发重启 vs Readiness `503` 仅摘除负载均衡流量）。
- **高频报错 FAQ 预判（3 条）**：
  1. 为什么在 `FastifyAdapter` 下中间件里用 `AsyncLocalStorage.run()` 后，某些异步回调或队列任务里 `getCurrentRequestId()` 变成了 `undefined`？
  2. 为什么我在生产环境装了 `pino-pretty` 想让日志好看点，结果接口 QPS 暴跌、日志采集平台解析报错？
  3. 用 `Test.createTestingModule()` 跑测试时，为什么 `overrideProvider(Token).useValue(...)` 没生效或报错 `Nest can't resolve dependencies`？
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① `/health/live` 与 `/health/ready` 在数据库短暂抖动 10 秒时的正确响应与原因；② 日志脱敏与结构化 JSON 日志级别选择；
  - 排错/读代码题（2 题）：① 找出一段用模块顶层 `let currentReqId` 记录日志导致并发串味的 Bug 并用 `AsyncLocalStorage` 修复；② 审查一段把 `OrdersService` 全 Mock 掉的伪集成测试，指出为何漏测了真实业务风险；
  - 动手拓展题（1 题）：为 `P4` 的 `AppLoggerService` 增加慢请求告警规则（当 `durationMs > 500` 时自动把 `http.request.completed` 日志从 `info` 升级为 `warn` 并附带 `slowRequest: true` 字段），写出完整实现与一条测试断言。
- **本课 AI 辅助开发规范切入点（成长期 Stage 2 收官）**：
  - **绿灯**：把 `P4` 的模块架构清单和 `L25–L31` 架构红线贴给 AI，让 AI 充当“上线前架构验收审查官（Pre-Launch Reviewer）”，协助查漏补缺边界测试用例（如 503 探针、脱敏漏网字段、停机排空）；
  - **红灯**：严禁为了图省事让 AI 把集成测试里的核心 Service/Guard 全部 Mock 掉来“刷绿测试”；严禁直接复制 AI 写的 `logger.info({ req })` 把整个原始请求对象（含 `Authorization` 请求头与 `Cookie`）原封不动打进生产日志。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且均说明了错误直觉、卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`D01`/`D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
