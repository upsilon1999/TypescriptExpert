# Step 1 单课深度分析文档：`L26` - NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 4 - 中大型企业级后端架构实战——NestJS 深度` |
| **课号与目录** | `L26` / `lessons/phase-04-enterprise-nestjs/L26-nestjs-request-lifecycle-pipeline/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p4-order-workflow-backend` |
| **前序依赖课程** | `L20`（Fastify 请求生命周期直觉）、`L22`（Zod 入参校验、RFC 7807 Problem Details 错误模型与 500 脱敏）、`L25`（NestJS IoC/DI 容器、Module 边界、Injection Token 与 `FastifyAdapter` 骨架） |
| **本课明确不讲（Scope Out）** | 1. 复杂 RBAC/ABAC 多角色权限矩阵与自定义 `@RequirePermissions()` 元数据反射（留待 `L27` 专项展开，本课 Guard 仅演示基础通行/拦截机制）；<br>2. RxJS 几十种复杂操作符与响应式编程范式（本课仅讲清 `Interceptor` 必需的 `next.handle().pipe(tap/map)` 最小心智模型，不展开 RxJS 全家桶）；<br>3. Pino 结构化日志框架与 `AsyncLocalStorage` 全链路透传（留待 `L31` 落地，本课先用轻量 `requestId` 管道打通请求头与响应头追踪）；<br>4. 数据库事务与并发锁（留待 `L28`）。 |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能准确画出并复述**一个 HTTP 请求穿透 NestJS 5 大切面组件（`Middleware` → `Guard` → `Interceptor(before)` → `Pipe` → `Controller` → `Interceptor(after)` → `ExceptionFilter`）的精确执行顺序，并说清每个组件各自的唯一职责边界。
2. **能亲手运行并验证**当 `Guard` 拒绝（`403`）或 `Pipe` 校验失败（`400`）时，后续组件为何被短路跳过、以及 `ExceptionFilter` 如何在最外层统一接盘。
3. **能说清 `Zod` 与 `class-validator` 的核心选型差异**，并独立编写可复用的自定义 `ZodValidationPipe`，在进入 Controller 之前拦截非法入参与多余字段（防止 Mass Assignment）。
4. **能区分 `app.useGlobalFilters()` 与模块级 `APP_FILTER`/`APP_INTERCEPTOR` Token 注册的本质差异**，并在 `projects/p4-order-workflow-backend` 中落地全局 `requestId` 追踪、响应信封拦截器、Zod 入参校验管道与 RFC 7807 统一异常过滤器，跑通全部 Vitest 自动化集成测试。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：横切关注点与 AOP 切面直觉"] --> K2["核心点 2：5 大管道组件的洋葱顺序与短路路径"]
  K2 --> K3["核心点 3：Zod vs class-validator 与自定义 ZodValidationPipe"]
  K3 --> K4["核心点 4：Interceptor 最小 RxJS 心智与 RFC 7807 ExceptionFilter"]
  K4 --> K5["核心点 5：全局 DI 注册 (APP_INTERCEPTOR / APP_FILTER) 与 P4 落地"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 横切关注点（为什么不能在每个 Controller 里手写日志/校验/try-catch） | `L1 基础事实` | 反面代码对比 + 机场安检流水线类比 | 否 |
| 2 | NestJS 5 大切面组件分工与精确洋葱执行顺序（含短路路径与 `FastifyAdapter` 下 Middleware 的 `IncomingMessage` 细节） | `L3 反直觉陷阱` | Mermaid 双向洋葱图 + 顺序可视化 Demo + 短路改错实验 | **是（`L26-D01`）** |
| 3 | `Zod` vs `class-validator` 选型对比与自定义 `ZodValidationPipe`（`PipeTransform` + `ArgumentMetadata`） | `L2 抽象模型` | 对比决策表 + 手写 `ZodValidationPipe` + 删 `.strict()` 脏字段改错实验 | **是（`L26-D02`）** |
| 4 | `Interceptor` 的最小 RxJS 心智（`CallHandler` / `next.handle().pipe(map)`）与 RFC 7807 `ExceptionFilter`（`ArgumentsHost` + `500` 脱敏） | `L3 反直觉陷阱` | 快递打包站类比 + 异常脱敏改错实验 | **是（`L26-D02`）** |
| 5 | 全局注册的两种方式：`app.useGlobal*()` 脱离 DI 容器 vs `APP_INTERCEPTOR`/`APP_FILTER` 纳入 DI 容器 | `L2 抽象模型` | 正反对比说明 + P4 实战落地与集成测试 | 否（直接落地 P4） |

---

## 4. 弱基础学员认知盲区与卡点剖析（至少 3 条）

### 盲区 1：把 5 大管道组件混为一谈，凭感觉把校验写进 Guard、把鉴权写进 Middleware
- **错误直觉**：“反正都是在 Controller 之前执行的函数，我在 Middleware 里查权限、在 Guard 里校验请求体 JSON、在 Controller 里 `try/catch` 格式化错误，不都一样能跑通吗？”
- **高频卡壳场景**：写完后发现 Middleware 根本拿不到目标 Controller 的方法元数据（无法知道某条路由是不是公开接口），或者在 Guard 里校验 Body 时还没经过 Pipe 转换，导致每个地方各写一套重复且互相打架的逻辑。
- **生活化类比**：**机场登机安检流水线**——
  - `Middleware` = **航站楼大门安保**：只看原始进门流量、贴上追踪条码（`requestId`），不知道你坐哪班飞机；
  - `Guard` = **登机口检票员**：手握航班名单（`ExecutionContext`），只回答“能不能放行（`true`/`false`）”，不管你行李里装了什么；
  - `Interceptor` = **登机口前后的计时与礼宾包装员**：放行前按下秒表，拿到结果后统一装进标准信封；
  - `Pipe` = **X 光行李安检与整理台**：专门检查和清洗你的随身参数（DTO 校验与类型转换），不合法当场扣留；
  - `ExceptionFilter` = **机场统一客服与事故兜底台**：前面任何一关拉响警报（抛出异常），都由它统一翻译成标准客诉单（RFC 7807）交还乘客，绝不把后台对讲机脏话外泄。
- **类比边界提醒**：机场安检是单向往前走，而 NestJS 的 `Interceptor` 是**双向环绕**的（进门前跑一次、Controller 返回后再跑一次）；另外 `Middleware` 位于路由匹配之前，若它直接抛非 `HttpException` 异常或未调用 `next()`，行为与 NestJS 内部路由管道略有不同，必须在 Demo 中亲眼观察。

### 盲区 2：看见 Interceptor 里的 `Observable` / `next.handle().pipe(map(...))` 就恐慌，以为必须先啃完几百页 RxJS
- **错误直觉**：“之前一直用 `async/await` 和 `Promise`，突然冒出 `Observable`、`CallHandler`、`.pipe(map(...))`，是不是以前学的全白费了？”
- **高频卡壳场景**：把 `Interceptor` 里的 `next.handle()` 当成普通函数直接 `await`，或者忘记 `return next.handle().pipe(...)` 导致请求永远挂起超时，或者在 `map` 里忘记 `return` 导致响应体变成空。
- **生活化类比**：**传送带加装后处理机械臂**——`next.handle()` 不是立刻给你最终成品，而是启动了一条“会产出响应结果的传送带”（`Observable`）；`.pipe(map(data => ...))` 就是在传送带出口装了一只机械臂，等 Controller 把包裹放上传送带并流出来时，顺手把包裹装进 `{ data, meta }` 标准盒子里再递给客户。
- **类比边界提醒**：`Observable` 理论上可以发射多次值（类似事件流），但在普通 HTTP 请求-响应场景里，它只会发射 **1 次** 响应结果然后结束；且如果下游抛出异常，`map()` 里的正常逻辑**不会被执行**，异常会直接跳过正常流被 `ExceptionFilter` 接住。

### 盲区 3：在 `FastifyAdapter` 下把 `Middleware` 当成 Fastify 路由钩子，导致 `req.id` / `reply.header` 报错 `is not a function`
- **错误直觉**：“既然 P4 用的是 `FastifyAdapter`，那 NestJS 的 `Middleware` 收到的 `req` 和 `res` 应该就是 Fastify 的 `FastifyRequest` 和 `FastifyReply`，可以直接调 `res.header(...)`。”
- **高频卡壳场景**：在 `NestMiddleware.use(req, res, next)` 里调用 `res.header("x-request-id", id)`，运行时直接炸出 `TypeError: res.header is not a function`，或者在 `Middleware` 里挂了字段却在 `ExceptionFilter` 的 `FastifyRequest` 上读不到（不知道它在 `request.raw` 上）。
- **生活化类比**：**国际电源转接头**——`FastifyAdapter` 底层为了兼容 Express 风格的 NestJS Middleware，挂了一层原生 Node.js `IncomingMessage`/`ServerResponse` 适配层（`@fastify/middie`）。你在 Middleware 里摸到的是墙上的**原生三孔插座（`req.raw` / `res.raw`）**，只有标准 Node 方法 `res.setHeader()`；等进了 Guard/Interceptor/Controller/Filter，才切换回带 USB 快充的 **Fastify 转换插排（`FastifyRequest` / `FastifyReply`）**，通过 `request.raw` 才能摸到底层挂上去的标签。
- **类比边界提醒**：如果使用 `res.setHeader("x-request-id", id)` 写入原生响应头，它会在最终发送 HTTP 响应时保留；但为了代码统一且可测试，最佳实践是在 `Middleware` 给原生 `req` 写入 `x-request-id` 请求头（或附着属性），并在 `Interceptor` 和 `ExceptionFilter` 中统一从 `request.raw` / `request.headers` 读取并通过 Fastify `reply.header(...)` 显式回写，确保正常响应和错误响应都不丢追踪 ID。

### 盲区 4：在 `main.ts` 里用 `app.useGlobalFilters(new MyFilter())`，导致无法注入 DI 服务，且 `app.module.test.ts` 测试时全部失效
- **错误直觉**：“官方文档入门例子在 `main.ts` 里写了 `app.useGlobalFilters(...)`，我照抄进去就行，写测试时 `NestFactory.create(AppModule)` 应该会自动带上吧？”
- **高频卡壳场景**：测试 `AppModule` 时发现全局 Filter 和 Interceptor 压根没生效！因为它们写在 `main.ts` 的 `bootstrap()` 里，没有写进 `AppModule` 的 `providers`；而且 `new MyFilter()` 脱离了 NestJS DI 容器，无法 `@Inject()` 配置或日志服务。
- **生活化类比**：**出厂预装安全气囊 vs 提车后自己贴膜**——`app.useGlobalFilters(new ...)` 就像提车后在 4S 店门口自己手动加装，换一辆测试车（`createTestApp(AppModule)`）就没了；而通过 `APP_FILTER` / `APP_INTERCEPTOR` Token 注册进 `AppModule` 的 `providers`，相当于写进总装图纸的**出厂标配**，无论生产启动还是测试启动都会自动装配，还能无缝享受 DI 注入。
- **类比边界提醒**：`APP_FILTER` / `APP_INTERCEPTOR` / `APP_PIPE` / `APP_GUARD` 虽然写在某个子模块里，但它们的生效范围依然是**全局（整个应用）**，因此建议集中放在 `CommonModule`（或 `AppModule`）中统一管理，避免散落在各个业务模块造成隐形全局副作用。

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。

### Demo 1：`demos/L26-D01-request-pipeline-onion/`
- **包名**：`@ts-expert/demo-l26-d01-request-pipeline-onion`
- **单一教学目标**：用真实 `@nestjs/core` + `@nestjs/platform-fastify` 可视化单个 HTTP 请求穿透 `Middleware → Guard → Interceptor(before) → Pipe → Controller → Interceptor(after)` 的精确洋葱顺序，以及 `Guard` 拒放（`403`）和 `Pipe` 拦错（`400`）时的短路跳转路径。
- **剥离的噪音与预计规模**：零数据库、零真实业务表、零 JWT 密码学；仅保留 1 个极简 `TraceModule` 与 1 条 `/trace` 路由 + `app.inject()` 驱动 3 组对照请求，核心 `src/index.ts` 控制在 `~115` 行内，另配 `src/index.test.ts` 验证 3 条顺序断言。
- **核心验证脚本**：`pnpm run verify:lesson -- L26`
- **预期输出结构**：
  - `场景 1（正常通关）`：打印完整 6 步洋葱轨迹 `["1.Middleware", "2.Guard(pass)", "3.Interceptor(before)", "4.Pipe(transform)", "5.Controller(handler)", "6.Interceptor(after)"]` 与 HTTP `200`；
  - `场景 2（Guard 短路拦截 403）`：打印轨迹 `["1.Middleware", "2.Guard(block)", "7.Filter(catch:403)"]`，直观证明 `Interceptor`/`Pipe`/`Controller` 全部被跳过；
  - `场景 3（Pipe 校验失败 400）`：打印轨迹 `["1.Middleware", "2.Guard(pass)", "3.Interceptor(before)", "4.Pipe(reject)", "7.Filter(catch:400)"]`，直观证明 `Interceptor(before)` 已跑但 `Controller` 与 `Interceptor(after)` 均未执行。
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 1**：在 `TraceMiddleware.use()` 中故意注释掉 `next()` 调用（或观察 `Guard` 返回 `false` 后的轨迹）。为了避免命令永久挂起超时，实验 1 指导学员把 `TraceGuard.canActivate` 里的判断条件故意改成恒返回 `false`，运行 `pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start`；
  - **预期触发**：原本正常的场景 1 立即从 `200` 变为 `403`，且轨迹中 `Interceptor`、`Pipe`、`Controller` 彻底消失，直接跳到 `7.Filter(catch:403)`；
  - **实验动作 2**：把 `TracePipe.transform` 中的非数字拦截条件删除，运行后观察场景 3 原本该在 Pipe 被拦截的脏参数 `"abc"` 竟然直接穿透进了 Controller（`NaN`），领悟 Pipe 作为“Controller 门前最后一道参数安检门”的价值。

### Demo 2：`demos/L26-D02-zod-pipe-and-exception-filter/`
- **包名**：`@ts-expert/demo-l26-d02-zod-pipe-and-exception-filter`
- **单一教学目标**：手写自定义 `ZodValidationPipe`（支持 `.strict()` 拒绝未知字段并输出字段级明细）与 RFC 7807 `ProblemDetailsFilter`（`application/problem+json` + `500` 脱敏），在真实 NestJS + Fastify 中实测正常响应、400 校验错误与 500 内部崩溃隔离。
- **剥离的噪音与预计规模**：零数据库、零认证，仅包含 1 个 `CreateTicketSchema`、1 个 `ZodValidationPipe`、1 个 `ProblemDetailsFilter`、1 个 `DemoController`（正常创建接口 + 故意抛敏感数据库错误的崩溃接口），核心 `src/index.ts` 控制在 `~115` 行内，另配 `src/index.test.ts` 验证 3 条安全断言。
- **核心验证脚本**：`pnpm run verify:lesson -- L26`
- **预期输出结构**：
  - `场景 1（合法入参）`：`201`，返回校验清洗后的强类型对象；
  - `场景 2（非法金额 + 多余字段 role:"admin"）`：`400` + `Content-Type: application/problem+json`，精准列出 `errors` 字段级报错；
  - `场景 3（模拟数据库崩溃含密码字符串）`：`500` + `application/problem+json`，`detail` 为固定脱敏文案，响应中绝对不含敏感密码与堆栈。
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 1**：删除 `CreateTicketSchema` 末尾的 `.strict()`，再次运行 `start` 并发送包含 `{ role: "admin" }` 的恶意额外字段，观察 Zod 默认行为（strip 静默丢弃 vs `.strict()` 显式报错拦截）的区别，并对比如果连 `ZodValidationPipe` 也去掉时，恶意字段直接原样透传进 Controller 的高危风险；
  - **实验动作 2**：在 `ProblemDetailsFilter` 的未知异常分支中，故意把 `detail: "服务器内部错误，请稍后重试"` 改为 `detail: exception instanceof Error ? exception.message : "unknown"`，运行 `start` 后亲眼看到 `postgres://admin:S3cr3t!@10.0.0.8:5432/prod` 被直接暴露在 HTTP 响应体中，刻骨铭心记住 500 脱敏红线。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p4-order-workflow-backend/`
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p4-order-workflow-backend/src/common/request-id.ts` — 统一封装 `REQUEST_ID_HEADER`（`x-request-id`）、合法性清洗（防日志注入/超长头）与从 `IncomingMessage` / `FastifyRequest` 安全读取 `requestId` 的工具函数
  - `[新增]` `projects/p4-order-workflow-backend/src/common/middleware/request-id.middleware.ts` — 全局 `RequestIdMiddleware`，为每个进入应用的请求生成或复用安全 `requestId`，挂入原生请求对象并写入响应头
  - `[新增]` `projects/p4-order-workflow-backend/src/common/pipes/zod-validation.pipe.ts` — 通用 `ZodValidationPipe`，将 `ZodError` 转换为携带字段级 `ValidationIssue[]` 的 `BadRequestException`（支持 `.strict()` 拒绝多余字段，杜绝 `any`）
  - `[新增]` `projects/p4-order-workflow-backend/src/common/interceptors/response-envelope.interceptor.ts` — 全局 `ResponseEnvelopeInterceptor`，统一为成功响应写入 `x-request-id` 响应头并包装为 `{ data, meta: { requestId, durationMs } }` 信封（支持后续按元数据跳过，如健康探针或流式下载）
  - `[新增]` `projects/p4-order-workflow-backend/src/common/filters/problem-details.filter.ts` — 全局 `@Catch()` RFC 7807 `ProblemDetailsFilter`，统一输出 `application/problem+json`（含 `type`、`title`、`status`、`detail`、`instance`、`requestId` 及可选 `errors`），对未知 `500` 严格脱敏且绝不泄露内部堆栈或凭据
  - `[新增]` `projects/p4-order-workflow-backend/src/common/common.module.ts` — 汇总通过 `APP_INTERCEPTOR` 与 `APP_FILTER` 注册的全局切面提供者，确保测试环境与生产环境 100% 一致
  - `[新增]` `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` — 使用 Zod 定义 `CreateOrderSchema`（`.strict()` 严格校验 `requesterId`、`title`、`totalCents`）与 `OrderIdParamSchema`，通过 `z.infer` 导出单一真相源类型
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.types.ts` — 与 `orders.schemas.ts` 保持单一真相源对齐
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` — 删除手工 `typeof` 判空样板，接入 `@Body(new ZodValidationPipe(CreateOrderSchema))` 与新增 `GET /api/orders/:id`（接入 `@Param("id", new ZodValidationPipe(OrderIdParamSchema))`）
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.service.ts` & `orders.repository.ts` — 新增 `getOrderById(id)`（查无此单时抛 `NotFoundException`）与 `findById(id)`
  - `[修改]` `projects/p4-order-workflow-backend/src/app.module.ts` — 实现 `NestModule.configure(consumer)` 对全局路由注册 `RequestIdMiddleware`，并引入 `CommonModule`
  - `[修改]` `projects/p4-order-workflow-backend/src/app.module.test.ts` — 升级并扩充全链路集成测试，验证 `x-request-id` 自动生成与透传、响应信封 `{ data, meta }`、Zod 400 字段级 RFC 7807 明细、多余字段拦截、`404 NotFound` RFC 7807、以及未知 `500` 脱敏隔离
  - `[修改]` `projects/p4-order-workflow-backend/README.md` — 更新请求管道架构说明与接口响应契约
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L26`：两个独立 Demo 结构、无 `any`、`typecheck`、`test`、`start` 全部退出码 0；
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck`：0 错误；
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run test`：全部自动化测试套件（含新增管道、Zod 校验、RFC 7807 与 500 脱敏用例）100% 通过。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 横切关注点与面向切面编程（Cross-Cutting Concerns / `AOP`） | 第 2 节 | 日志、鉴权、参数校验、异常兜底这类贯穿所有业务接口的公共需求，将其从业务代码抽离成外围切面组件的设计思想 |
| NestJS 中间件（`NestMiddleware` / `MiddlewareConsumer`） | 第 3.1 节 | 处于请求最外层、路由匹配之前的预处理函数，常用于注入 `requestId` 或记录原始访问信息 |
| 守卫与执行上下文（`CanActivate` / `Guard` / `ExecutionContext`） | 第 3.2 节 | 决定当前请求是否有权继续访问目标路由的安检闸机，通过 `ExecutionContext` 读取目标 Controller 和方法信息 |
| 拦截器与调用处理器（`NestInterceptor` / `CallHandler` / `Observable`） | 第 3.3 节 | 像双向洋葱壳一样环绕在 Controller 前后的切面，通过 `next.handle().pipe(...)` 统计耗时或统一包装响应信封 |
| 管道与参数元数据（`PipeTransform` / `Pipe` / `ArgumentMetadata`） | 第 3.4 节 | 在进入 Controller 方法前对 `@Body`/`@Query`/`@Param` 进行数据校验与类型转换的专用安检台 |
| 异常过滤器与参数宿主（`ExceptionFilter` / `@Catch()` / `ArgumentsHost`） | 第 3.5 节 | 捕获管道与业务层抛出的所有异常，并通过 `ArgumentsHost` 拿到 HTTP 请求/响应对象，统一转换为标准错误格式（如 RFC 7807）的兜底机制 |
| 全局切面提供者令牌（`APP_FILTER` / `APP_INTERCEPTOR` / `APP_PIPE` / `APP_GUARD`） | 第 5 节 | NestJS 内置的全局切面注册令牌，将全局过滤器或拦截器纳入 DI 容器管理，确保生产与测试装配一致且支持依赖注入 |
| 请求追踪编号（Request ID / `x-request-id`） | 第 5 节 | 为每个进入系统的 HTTP 请求分配的唯一编号，贯通日志与响应头，便于线上精准定位某一次失败请求 |
| 批量赋值漏洞（Mass Assignment） | 第 4 节 | 客户端在请求体中偷偷塞入未授权的额外字段（如 `role: "admin"`），若服务端不做白名单或 `.strict()` 拦截直接落库导致越权篡改的安全漏洞 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `sequenceDiagram`（第 3 节）：完整展示一次 HTTP 请求穿透 `Middleware → Guard → Interceptor(before) → Pipe → Controller → Interceptor(after)` 的双向洋葱时序，以及 `Guard`/`Pipe` 失败时直接跳转 `ExceptionFilter` 的红色短路分支。
  2. `flowchart LR`（第 4 节）：展示 `ZodValidationPipe` 如何作为单一真相源把原始 `unknown` 入参清洗为强类型 DTO，或将 `ZodError` 交给 `ProblemDetailsFilter` 输出 RFC 7807。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 在 `FastifyAdapter` 的 `Middleware` 中调用 `res.header(...)` 报 `TypeError: res.header is not a function`；
  2. 在 `Interceptor` 中忘记 `return next.handle()` 或忘记在 `map()` 里 `return`，导致请求挂起超时或响应体变成空；
  3. 在 `main.ts` 里写了 `app.useGlobalFilters()` / `app.useGlobalInterceptors()`，结果在 `Vitest` 测试 `AppModule` 时完全不生效；
  4. `ZodValidationPipe` 遇到非法请求体时如何既拒绝多余字段（`.strict()`）又把字段路径清晰映射给前端，而不是返回一坨原始 JSON 字符串。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 准确排序 5 大切面组件并指出 `Guard` 拦截时哪些组件不会运行；② 为什么在 P4 中选择 `APP_FILTER`/`APP_INTERCEPTOR` 而不是 `main.ts` 的 `app.useGlobal*()`？
  - 排错/读代码题（2 题）：① 找出一段在 `Interceptor` 中漏写 `return` 且在 `Filter` 中泄露 `exception.message` 的双重缺陷代码；② 排查 `FastifyAdapter` 下 `Middleware` 读取/写入响应头报错的原因。
  - 动手拓展题（1 题）：为 P4 新增自定义 `@SkipEnvelope()` 装饰器（提示：可结合 `Reflector` 或先思考为什么健康探针 `/health` 或文件下载流有时需要跳过 JSON 信封），为下节课 `L27` 的元数据反射埋下伏笔。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - **推荐（绿灯）**：让 AI 根据已有 Zod Schema 生成边界测试用例（缺字段、负金额、多余字段、超长 `x-request-id`），或把嵌套 `try/catch` 重构为标准 `ExceptionFilter`；
  - **禁止（红灯）**：严禁放任 AI 在全局 `ExceptionFilter` 里直接把 `error.message` / `error.stack` 返给前端（信息泄露高危），也严禁让 AI 在 `NestMiddleware` 里盲写 Express 专属 API（如 `res.json()`）导致 `FastifyAdapter` 崩溃。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L26-D01`、`L26-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
