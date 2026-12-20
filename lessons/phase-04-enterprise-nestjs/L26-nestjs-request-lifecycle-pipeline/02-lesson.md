# `L26`：NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L20](../../phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/02-lesson.md) · [L22](../../phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md) · [L25](../L25-nestjs-ioc-and-di-essence/02-lesson.md) | **关联 Demo**：`demos/L26-D01-request-pipeline-onion`、`demos/L26-D02-zod-pipe-and-exception-filter` | **关联项目**：`projects/p4-order-workflow-backend`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **说清并画出**一个 HTTP 请求穿透 NestJS 5 大切面组件（`Middleware` → `Guard` → `Interceptor(before)` → `Pipe` → `Controller` → `Interceptor(after)` → `ExceptionFilter`）的精确洋葱顺序与短路路径。
- [ ] **辨别职责边界**：不再把参数校验塞进 `Guard`，不再把权限判断塞进 `Middleware`，也不再在每个 `Controller` 里手写重复的 `try/catch` 和 `typeof` 判空。
- [ ] **掌握 Zod 校验管道选型与手写能力**：说清 `Zod` 与 `class-validator` 的核心差异，写出可复用的 `ZodValidationPipe`，用 `.strict()` 拦截未授权多余字段。
- [ ] **区分全局注册的两种方式**：理解为什么企业项目应通过 `APP_INTERCEPTOR` / `APP_FILTER` Token 纳入 DI 容器注册，并在 `projects/p4-order-workflow-backend` 中完整落地 `requestId` 追踪、统一响应信封、Zod 校验管道与 RFC 7807 异常过滤器。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认上一课的 P4 骨架和工具链正常：

```powershell
node -v
pnpm -v
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

还记得我们在 `L25` 刚搭好的 `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` 吗？当时为了先聚焦 DI 装配，我们只写了 1 个创建订单的接口，里面就已经出现了手工校验代码：

```ts
@Post()
createOrder(@Body() body?: Partial<CreateOrderInput>): OrderEntity {
  const payload = body ?? {};
  return this.ordersService.createOrder({
    requesterId: typeof payload.requesterId === "string" ? payload.requesterId : "",
    title: typeof payload.title === "string" ? payload.title : "",
    totalCents: typeof payload.totalCents === "number" ? payload.totalCents : Number.NaN,
  });
}
```

现在想象一下，当 P4 项目成长到 **40 个接口**（创建订单、审批通过、驳回、财务打款、导出报表……），如果每个接口都要求：
1. 生成或透传全链路 `x-request-id` 方便线上排查；
2. 校验用户是否登录、有没有权限；
3. 严格校验入参字段并拦截黑客多塞的 `{ status: "APPROVED" }`；
4. 统计接口耗时并把结果装进统一 `{ data, meta }` 响应信封；
5. 捕获一切异常，把 400/404 格式化成 RFC 7807，同时把 500 数据库密码严格脱敏……

如果你把这 5 件事全复制粘贴进 40 个 Controller 方法里，你的业务代码会瞬间被淹没在 2000 行重复的 `try/catch` 和 `if/else` 胶水里，改一处错误格式要改 40 个文件！

> **新术语解释**：**横切关注点与面向切面编程（Cross-Cutting Concerns / `AOP`）** —— 日志追踪、鉴权、参数校验、耗时统计、异常兜底这类**与具体业务无关、却贯穿几乎所有接口**的公共需求，称为横切关注点；把它们从业务代码里抽离出来，像外围关卡一样“切”进请求流水线统一处理的设计思想，就是面向切面编程（AOP）。

NestJS 之所以受中大型团队欢迎，正是因为它把后端最常见的 5 种横切关注点，标准化成了 **5 大请求管道组件**：`Middleware`、`Guard`、`Interceptor`、`Pipe`、`ExceptionFilter`。

---

## 3. 核心概念精讲

我们先用一张全家福类比建立直觉，再逐个拆解它们的精确职责与执行顺序。

### 3.1 生活化总类比：机场登机安检流水线

想象一名乘客（**HTTP 请求**）从进入机场到登机起飞（**Controller 业务处理**）再到收到登机回执（**HTTP 响应**）的全过程：

| NestJS 切面组件 | 机场流水线角色 | 唯一核心职责（只干这一件事） | 什么时候会提前拦下？ |
| :--- | :--- | :--- | :--- |
| **1. `Middleware`（中间件）** | 航站楼大门安保 | 贴追踪条码（`requestId`）、记原始流量，**不知道目标路由是谁** | 少用它做业务拦截，通常透传调用 `next()` |
| **2. `Guard`（守卫）** | 登机口检票员 | 手握航班名单（`ExecutionContext`），**只回答 `true` 放行还是 `false` 拒放** | 没登录（`401`）或没权限（`403`）时立刻短路 |
| **3. `Interceptor`（拦截器）** | 登机口前后计时与礼宾打包员 | **进门前**按秒表，**出门后**把结果装进 `{ data, meta }` 标准信封 | 正常负责前后增强（也可超时熔断/缓存短路） |
| **4. `Pipe`（管道）** | X 光行李安检与整理台 | 专门校验和清洗 `@Body`/`@Query`/`@Param` 入参 | 入参缺字段、类型错、含多余字段时抛 `400` |
| **5. `ExceptionFilter`（异常过滤器）** | 机场统一客服兜底台 | 只要前面任意一关抛出异常，统一翻译成 RFC 7807 标准错误单并隐藏内部堆栈 | 它是兜底终点，负责把所有崩溃变成合法 HTTP 响应 |

> **类比边界提醒**：真实机场安检是单向往前走，而 NestJS 的 `Interceptor` 是**双向环绕**的（像洋葱壳一样，去程包一层 `before`，回程再包一层 `after`）；而且如果 `Guard` 或 `Pipe` 抛出异常，`Interceptor` 的回程逻辑（`after`）会被跳过，请求直接跳转到 `ExceptionFilter`！

### 3.2 精确执行顺序与短路路径（核心时序图）

请牢牢记住下面这张图，它能帮你解决未来 90% 的 NestJS 管道排查难题：

```mermaid
sequenceDiagram
  autonumber
  participant C as 客户端 (HTTP)
  participant M as 1. Middleware
  participant G as 2. Guard
  participant IB as 3. Interceptor (before)
  participant P as 4. Pipe
  participant H as 5. Controller (Handler)
  participant IA as 6. Interceptor (after)
  participant F as 7. ExceptionFilter

  C->>M: 发送 HTTP 请求
  M->>G: 贴上 requestId 后调用 next()
  alt Guard 返回 false / 抛 401/403
    G--xF: 短路跳过 Interceptor/Pipe/Controller
    F-->>C: 返回 401/403 RFC 7807
  else Guard 放行 (true)
    G->>IB: 进入拦截器前段（开始计时）
    IB->>P: 交给管道校验与转换入参
    alt Pipe 校验失败抛 400
      P--xF: 跳过 Controller 与 Interceptor(after)
      F-->>C: 返回 400 RFC 7807（含字段明细）
    else Pipe 校验通过
      P->>H: 传入干净的强类型 DTO
      alt Controller/Service 抛异常或未知 500
        H--xF: 跳过 Interceptor(after)
        F-->>C: 返回 404/409 或 500 脱敏 RFC 7807
      else Controller 正常返回数据
        H->>IA: 响应流出 next.handle()
        IA-->>C: 包装 { data, meta } 并写回响应头
      end
    end
  end
```

### 3.3 逐个拆解 5 大组件的核心接口与新术语

#### ① 中间件：`NestMiddleware` 与 `MiddlewareConsumer`
> **新术语解释**：**NestJS 中间件（`NestMiddleware` / `MiddlewareConsumer`）** —— 处于请求最外层、路由尚未匹配之前的预处理组件。通过让模块实现 `NestModule` 接口的 `configure(consumer: MiddlewareConsumer)` 方法来绑定生效路由。

```ts
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    // 1. 生成或复用安全 requestId；2. 写入响应头；3. 必须调用 next() 否则请求会永远卡住！
    next();
  }
}
```

> **Fastify 适配器高危提醒（请务必记住）**：P4 使用的是 `FastifyAdapter`。为了兼容 Express 风格的 NestJS 中间件，底层接收到的 `req` 和 `res` 是 **原生 Node.js `IncomingMessage` / `ServerResponse`**（也就是 Fastify 里的 `request.raw` / `reply.raw`），**不是** `FastifyRequest` / `FastifyReply`！所以在 Middleware 里要调用原生 `res.setHeader(...)`，千万不要写 `res.header(...)`，否则会直接报 `TypeError: res.header is not a function`。

#### ② 守卫：`CanActivate` 与 `ExecutionContext`
> **新术语解释**：**守卫与执行上下文（`CanActivate` / `Guard` / `ExecutionContext`）** —— 实现 `canActivate(context: ExecutionContext): boolean | Promise<boolean>` 的权限闸机。`ExecutionContext` 就像“当前请求的档案袋”，通过它不仅能拿到 HTTP 请求对象，还能知道目标 Controller 类和方法名（下节课 `L27` 做 RBAC 权限装饰器全靠它）。

- 返回 `true`：放行进入下一步；
- 返回 `false`：NestJS 自动抛出 `ForbiddenException`（`403`）；
- 主动 `throw new UnauthorizedException()`：直接返回 `401`。

#### ③ 拦截器：`NestInterceptor`、`CallHandler` 与最小 RxJS 心智
> **新术语解释**：**拦截器与调用处理器（`NestInterceptor` / `CallHandler` / `RxJS` / `Observable`）** —— 像双向洋葱壳环绕在 Controller 前后的切面组件。`next: CallHandler` 代表“后续的 Pipe 和 Controller”；`RxJS`（Reactive Extensions for JavaScript）是 JavaScript 生态里专门处理异步数据流的库，NestJS 用它的核心对象 `Observable`（可观察对象，你可以把它想象成一条**传送带**）来承载 `next.handle()` 的返回值。

很多弱基础同学一看到 `RxJS` 和 `Observable` 就发怵，其实在 NestJS 拦截器里，你 **99% 的时间只需要记住这 6 行固定写法**：

```ts
intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
  const startedAt = performance.now();          // 进门前（before）：按下秒表
  return next.handle().pipe(                    // 启动传送带，并加装出口机械臂 .pipe(...)
    map((data: unknown) => ({                   // 出门后（after）：拿到 Controller 返回值 data
      data,
      durationMs: performance.now() - startedAt,
    })),
  );
}
```

**两个铁律（少写一个就会翻车）**：
1. 必须 **`return next.handle()...`**，漏了 `return` 请求会直接卡死；
2. 在 `map((data) => ...)` 里必须返回新对象，漏了 `return` 客户端会收到空响应体。

#### ④ 管道：`PipeTransform` 与 `ArgumentMetadata`
> **新术语解释**：**管道与参数元数据（`PipeTransform` / `Pipe` / `ArgumentMetadata`）** —— 实现 `transform(value: unknown, metadata: ArgumentMetadata)` 的专用参数安检台。`value` 是外部传进来的原始值，`metadata` 则是 NestJS 自动附带的一张“参数来源标签”，包含 3 个核心字段：
> - `type`：参数来自哪里（`"body"` 请求体 / `"query"` 查询串 / `"param"` 路径参数 / `"custom"` 自定义装饰器）；
> - `metatype`：参数在 TypeScript 声明时的类构造器（例如 `String`、`Number` 或自定义 DTO Class；如果参数类型是 `interface` 或联合类型，由于编译期擦除，`metatype` 会是 `undefined`）；
> - `data`：传给参数装饰器的字段名（例如 `@Param("id")` 时 `data` 就是 `"id"`，`@Body()` 没传字段名时为 `undefined`）。

> **工程边界提醒（局部 Pipe vs 全局 `APP_PIPE`）**：因为 `ZodValidationPipe(schema)` 每次都绑定了一份具体的业务 Schema（例如 `CreateOrderSchema` 只校验创建订单的 `@Body()`，`OrderIdParamSchema` 只校验路径上的 `@Param("id")`），所以**千万不要把带单一 Schema 的 `ZodValidationPipe` 注册成全局 `APP_PIPE`**——否则每条路由的 `@Param`、`@Query`、`@Body` 都会被强行拿去套同一份 Schema，导致全站报错！正确的做法是在对应参数装饰器上按需局部绑定（例如 `@Body(new ZodValidationPipe(CreateOrderSchema))`）。只有在编写会根据 `metadata.type` / `metadata.metatype` 动态分发校验规则的通用管道时，才考虑全局 `APP_PIPE`。

#### ⑤ 异常过滤器：`ExceptionFilter`、`@Catch()` 与 `ArgumentsHost`
> **新术语解释**：**异常过滤器与参数宿主（`ExceptionFilter` / `@Catch()` / `ArgumentsHost`）** —— 标上 `@Catch()`（括号留空表示捕获**一切**异常，包括 `HttpException` 和未知 `Error`）的全局兜底组件。通过 `host.switchToHttp()` 拿到当前 HTTP 的 `request` 和 `reply`，统一输出 RFC 7807 `application/problem+json` 格式。

### 3.4 选型专题：为什么在严格 TS 全栈项目里用 `Zod` 而不是 `class-validator`？

你翻阅 NestJS 官方文档时，会看到大量使用 `class-validator` + `class-transformer` 装饰器写 DTO 的例子。作为未来的中大型企业工程师，你需要清楚两者的核心差异：

| 对比维度 | `class-validator` + `class-transformer`（传统方案） | `Zod` + 自定义 `ZodValidationPipe`（本课程选型） |
| :--- | :--- | :--- |
| **类型与校验真相源** | 写一个 `class` + 一堆 `@IsString()` 装饰器，运行时靠反射校验，**类型与规则容易脱节** | 一份 Schema 同时驱动运行时校验与 `z.infer<typeof Schema>` 编译期类型（**单一真相源**） |
| **前端 / Monorepo 复用** | 强绑定装饰器与 `reflect-metadata`，前端 React 表单（如 `L16` 的 RHF）很难直接复用 | 纯函数零魔法，Phase 5 Monorepo 可前后端直接共享同一份 Zod Schema！ |
| **复杂联动与防多余字段** | 跨字段联动、可辨识联合写起来非常繁琐 | `.refine()` / `.superRefine()` / `.strict()` 极简直观 |
| **什么时候用它？** | 团队已有大量基于 `@nestjs/swagger` + `class-validator` 装饰器的存量老项目 | 新建严格 TypeScript 全栈项目、前后端契约共享、追求零运行时黑盒魔法 |

> **新术语解释**：**批量赋值漏洞（Mass Assignment）** —— 客户端在提交订单或修改资料时，偷偷在 JSON 里塞入接口文档未允许的敏感字段（如 `{ "status": "APPROVED" }` 或 `{ "role": "admin" }`）。如果服务端不校验直接把整个 `req.body` 丢进数据库更新，攻击者就能直接篡改审批状态或提权！用 Zod 的 `.strict()` 可以在 Pipe 入口第一时间显式拒收任何未声明字段。

```mermaid
flowchart LR
  Raw["原始 req.body (unknown)"] --> Pipe["ZodValidationPipe (safeParse + .strict())"]
  Pipe -- "校验通过" --> DTO["强类型 CreateOrderInput"] --> Ctrl["OrdersController"]
  Pipe -- "校验失败 (ZodError)" --> BadReq["抛 BadRequestException (含 errors 明细)"] --> Filter["ProblemDetailsFilter -> 400 RFC 7807"]
```

---

## 4. 最小化独立 Demo 演练

> 为了避免被业务表和配置代码干扰，我们把“5 大切面洋葱顺序”和“Zod 管道 + RFC 7807 过滤器”拆成 2 个独立 Demo，全部基于真实 `@nestjs/core` + `FastifyAdapter` 运行，零外部数据库依赖！

### 4.1 Demo 1：单请求穿透 5 大切面组件洋葱顺序可视化

- **所在目录**：`demos/L26-D01-request-pipeline-onion/`
- **本 Demo 只讲透一件事**：亲眼观察正常请求、Guard 拦截（403）、Pipe 拒收（400）三种情况下，5 大切面组件精确的执行顺序与短路轨迹。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run typecheck
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run test
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== L26-D01：NestJS 请求全管道洋葱顺序可视化 ===
[场景 1 正常通关] HTTP 200 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(transform) -> 5.Controller(handler) -> 6.Interceptor(after)
[场景 2 Guard拦截] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
[场景 3 Pipe 拒收] HTTP 400 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(reject) -> 7.Filter(catch:400)
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L26-D01-request-pipeline-onion/src/index.ts`：

```ts
// 1. 轨迹记录器：串联 L25 的 DI 机制，让 5 大组件共享同一个轨迹收集器
// （仅用于本单请求串行演示；生产并发请求严禁在单例上存请求级状态）
@Injectable()
export class TraceRecorder {
  private steps: string[] = [];
  reset(): void { this.steps = []; }
  push(step: string): void { this.steps.push(step); }
  snapshot(): readonly string[] { return [...this.steps]; }
}
```

```ts
// 2. 五大切面组件（按洋葱由外到内排列）
@Injectable()
class TraceMiddleware implements NestMiddleware {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  use(_req: IncomingMessage, _res: ServerResponse, next: () => void): void {
    this.recorder.reset();
    this.recorder.push("1.Middleware");
    next();
  }
}

@Injectable()
class TraceGuard implements CanActivate {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>();
    const passed = req.headers["x-demo-pass"] === "true";
    this.recorder.push(passed ? "2.Guard(pass)" : "2.Guard(block)");
    return passed;
  }
}

@Injectable()
class TraceInterceptor implements NestInterceptor {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.recorder.push("3.Interceptor(before)");
    return next.handle().pipe(
      map((data: unknown) => {
        this.recorder.push("6.Interceptor(after)");
        return { data, trace: this.recorder.snapshot() };
      }),
    );
  }
}

@Injectable()
class PositiveIntPipe implements PipeTransform<string | undefined, number> {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  transform(value: string | undefined): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      this.recorder.push("4.Pipe(reject)");
      throw new BadRequestException("amount 必须是正整数");
    }
    this.recorder.push("4.Pipe(transform)");
    return parsed;
  }
}

@Catch(HttpException)
class TraceExceptionFilter implements ExceptionFilter {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  catch(exception: HttpException, host: ArgumentsHost): void {
    const status = exception.getStatus();
    this.recorder.push(`7.Filter(catch:${status})`);
    const reply = host.switchToHttp().getResponse<{ status: (code: number) => { send: (body: unknown) => void } }>();
    reply.status(status).send({ statusCode: status, message: exception.message, trace: this.recorder.snapshot() });
  }
}
```

- **看懂场景 2 的震撼细节**：请求没带 `x-demo-pass: true`，`TraceGuard` 返回 `false` 后，NestJS 自动抛出 `403 ForbiddenException`，`3.Interceptor(before)`、`4.Pipe`、`5.Controller` **一个都没运行**，直接跳进了 `7.Filter(catch:403)`！
- **看懂场景 3 的关键细节**：请求带了通行头但传了 `amount=abc`，`3.Interceptor(before)` 已经执行了，随后在 `4.Pipe(reject)` 抛出 `400`，于是 `5.Controller` 和 `6.Interceptor(after)` 全被跳过，直接由 `7.Filter(catch:400)` 接盘。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：让 Guard 恒定拒绝，亲眼验证后续切面彻底短路**
1. 打开 `demos/L26-D01-request-pipeline-onion/src/index.ts` 第 `37–38` 行（`TraceGuard.canActivate`）。
2. 把 `const passed = req.headers["x-demo-pass"] === "true";` 临时改成 `void req; const passed = false;`。
3. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start
   ```
4. **你会看到的真实输出**：
   ```text
   [场景 1 正常通关] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   [场景 2 Guard拦截] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   [场景 3 Pipe 拒收] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   ```
5. **底层启示**：Guard 位于所有业务入参校验和业务逻辑之前，是拦截未授权流量的最优闸机，能避免无权请求消耗后续昂贵的校验和数据库资源。
6. **还原代码**后继续实验 2。

**实验 2：撤掉 Pipe 校验分支，观察脏参数 `"abc"` 穿透进 Controller**
1. 打开 `demos/L26-D01-request-pipeline-onion/src/index.ts` 第 `63–66` 行（`PositiveIntPipe.transform` 内的 `if` 校验块）。
2. 临时删除 `if (!Number.isInteger(parsed) || parsed <= 0) { ... }` 整个 `if` 块。
3. 重新运行 `start`，**你会看到的真实输出**：
   ```text
   [场景 3 Pipe 拒收] HTTP 200 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(transform) -> 5.Controller(handler) -> 6.Interceptor(after)
   ```
4. **底层启示**：即便 Controller 签名写了 `amount: number`，TypeScript 类型在运行时会被擦除！撤掉 Pipe 的运行时检查后，`"abc"` 转出的 `NaN` 直接穿透进了业务层并返回了 `200`。
5. **实验收尾**：还原代码，运行 `pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run test` 确认 3 条测试全部恢复绿色。

---

### 4.2 Demo 2：手写 `ZodValidationPipe` 与 RFC 7807 异常过滤器

- **所在目录**：`demos/L26-D02-zod-pipe-and-exception-filter/`
- **本 Demo 只讲透一件事**：如何用不到 50 行清晰代码，实现可复用的 `ZodValidationPipe`（`.strict()` 防 Mass Assignment）和全局 `ProblemDetailsFilter`（`APP_FILTER` 注册 + `500` 严格脱敏）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run typecheck
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run test
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== L26-D02：ZodValidationPipe 与 RFC 7807 异常过滤器 ===
[场景 1 合法入参] HTTP 201 => {"accepted":{"title":"采购机械键盘","amountCents":49900}}
[场景 2 非法+多余字段] HTTP 400 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-400","title":"BAD_REQUEST","status":400,"detail":"请求参数校验失败","instance":"/tickets","errors":[{"path":"title","message":"标题至少 2 个字符"},{"path":"amountCents","message":"金额必须大于 0"},{"path":"$","message":"Unrecognized key(s) in object: 'role'"}]}
[场景 3 500 内部崩溃脱敏] HTTP 500 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-500","title":"Internal Server Error","status":500,"detail":"服务器内部错误，请稍后重试","instance":"/tickets/boom"}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L26-D02-zod-pipe-and-exception-filter/src/index.ts`：

```ts
// 1. 定义带 .strict() 的单一真相源 Schema
const CreateTicketSchema = z
  .object({
    title: z.string().trim().min(2, "标题至少 2 个字符").max(60, "标题最多 60 个字符"),
    amountCents: z.number().int("金额必须是整数分").positive("金额必须大于 0"),
  })
  .strict();

type CreateTicketInput = z.infer<typeof CreateTicketSchema>;

// 2. 泛型 ZodValidationPipe：任何接口只要传入不同 Schema 就能复用
export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: z.ZodType<TOutput>) {}

  transform(value: unknown): TOutput {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        path: issue.path.length > 0 ? issue.path.join(".") : "$",
        message: issue.message,
      }));
      throw new BadRequestException({ detail: "请求参数校验失败", errors });
    }
    return parsed.data;
  }
}
```

再看全局异常过滤器与 `APP_FILTER` 注册：

```ts
@Catch()
class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<{ url: string }>();
    const reply = ctx.getResponse<{
      header: (name: string, value: string) => unknown;
      status: (code: number) => { send: (body: unknown) => void };
    }>();

    // 默认兜底为严格脱敏的 500，绝不把未知 exception.message 暴露给客户端
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = "Internal Server Error";
    let detail = "服务器内部错误，请稍后重试";
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      title = HttpStatus[status] ?? "Http Error";
      const response = exception.getResponse();
      if (typeof response === "string") {
        detail = response;
      } else if (typeof response === "object" && response !== null) {
        const record = response as Record<string, unknown>;
        detail = typeof record["detail"] === "string" ? record["detail"] : exception.message;
        errors = record["errors"];
      }
    }

    reply.header("content-type", "application/problem+json; charset=utf-8");
    reply.status(status).send({
      type: `https://errors.ts-expert.dev/http-${status}`,
      title,
      status,
      detail,
      instance: request.url,
      ...(errors !== undefined ? { errors } : {}),
    });
  }
}

@Module({
  controllers: [TicketController],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
})
class DemoModule {}
```

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：删掉 `.strict()`，观察多余字段 `role: "admin"` 告警消失**
1. 打开 `demos/L26-D02-zod-pipe-and-exception-filter/src/index.ts` 第 `10–15` 行，删除末尾的 `.strict()`。
2. 运行 `pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run start`。
3. **你会看到的真实输出变化**：
   ```text
   [场景 2 非法+多余字段] HTTP 400 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-400","title":"BAD_REQUEST","status":400,"detail":"请求参数校验失败","instance":"/tickets","errors":[{"path":"title","message":"标题至少 2 个字符"},{"path":"amountCents","message":"金额必须大于 0"}]}
   ```
4. **底层启示**：去掉 `.strict()` 后，原本那条 `Unrecognized key(s) in object: 'role'` 报警消失了。在企业 API 写接口上，显式拒绝契约外的多余字段（`.strict()`）比静默丢弃更能及早暴露前端拼错字段名或恶意 Mass Assignment 探测！
5. **还原代码**后继续实验 2。

**实验 2：在 500 分支透出 `exception.message`，亲眼目睹密码泄露事故**
1. 打开 `demos/L26-D02-zod-pipe-and-exception-filter/src/index.ts` 第 `47` 行。
2. 将 `let detail = "服务器内部错误，请稍后重试";` 临时改为 `let detail = exception instanceof Error ? exception.message : "服务器内部错误，请稍后重试";`。
3. 重新运行 `start`，**你会看到的真实高危泄露输出**：
   ```text
   [场景 3 500 内部崩溃脱敏] HTTP 500 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-500","title":"Internal Server Error","status":500,"detail":"DB_FATAL: postgres://admin:S3cr3t!@10.0.0.8:5432/prod connection refused","instance":"/tickets/boom"}
   ```
4. **底层启示**：数据库的连接密码和内网 IP 就这样赤裸裸地发到了用户的浏览器网络面板里！因此 `500` 脱敏是后端安全不可逾越的铁律。
5. **实验收尾**：改回固定安全文案，运行 `test` 确认 3 条测试全部恢复绿色。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么一定要用 `APP_FILTER` / `APP_INTERCEPTOR`，而不是 `main.ts` 里的 `app.useGlobal*()`？

> **新术语解释**：**全局切面提供者令牌（`APP_FILTER` / `APP_INTERCEPTOR` / `APP_PIPE` / `APP_GUARD`）** —— NestJS 内置在 `@nestjs/core` 中的特殊依赖令牌，用于在 `@Module({ providers: [...] })` 中以 DI 方式注册全局切面组件。

很多入门教程会教你在 `main.ts` 里这样写：
```ts
// ❌ 脱离 DI 容器的写法（测试时还会丢失！）
app.useGlobalFilters(new ProblemDetailsFilter());
app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
```
这在真实企业项目里会埋下**两个大坑**：
1. **无法使用依赖注入**：你自己 `new` 出来的对象不在 NestJS IoC 容器里，未来你想给 `ProblemDetailsFilter` 注入 `LoggerService`（`L31`）或配置服务时，根本注入不进去！
2. **集成测试环境直接失效**：我们在测试里执行 `NestFactory.create(AppModule, ...)` 时，根本不会运行 `main.ts` 的 `bootstrap()` 函数。写在 `main.ts` 里的全局过滤器在测试里压根不存在！

而把它写进 `CommonModule` 并由 `AppModule` 导入后：
```ts
@Module({
  providers: [
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class CommonModule {}
```
无论生产启动还是 Vitest 测试启动，只要加载了 `AppModule`，全局拦截器和全局异常过滤器就**100% 自动装配**，并且随时享受完整的 DI 注入能力！

### 5.2 请求追踪编号（`x-request-id`）为什么不能直接信任客户端传来的值？

> **新术语解释**：**请求追踪编号（Request ID / `x-request-id`）** —— 为每个进入系统的 HTTP 请求分配的唯一编号，贯通日志、响应体与响应头。用户截图报错时只要报出这个编号，工程师就能在百万条线上日志里 1 秒定位现场。

但这里藏着一个真实安全细节：如果网关或前端传了 `x-request-id`，我们通常希望透传它以串联上下游链路；但如果恶意用户故意传了 `x-request-id: bad id; DROP TABLE` 或超长 10KB 垃圾字符串呢？
因此，我们在 `src/common/request-id.ts` 里用严格白名单正则 `/^[a-zA-Z0-9._-]{1,64}$/` 检查：合法就复用，不合法立刻丢弃并调用 `randomUUID()` 生成全新安全 ID！

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

现在我们把今天学到的整条请求管道，正式装配进 P4 企业级订单审批后端！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p4-order-workflow-backend/src/common/request-id.ts` | 封装 `x-request-id` 白名单正则校验、挂载与跨 Fastify `request.raw` 读取工具 |
| `新增` | `projects/p4-order-workflow-backend/src/common/middleware/request-id.middleware.ts` | 全局请求追踪中间件（兼容 `FastifyAdapter` 原生 `IncomingMessage`/`ServerResponse`） |
| `新增` | `projects/p4-order-workflow-backend/src/common/pipes/zod-validation.pipe.ts` | 通用 `ZodValidationPipe`，将 `ZodError` 映射为带 `path`/`message`/`code` 明细的 400 |
| `新增` | `projects/p4-order-workflow-backend/src/common/interceptors/response-envelope.interceptor.ts` | 全局响应信封拦截器，统计耗时并统一返回 `{ data, meta: { requestId, durationMs } }` |
| `新增` | `projects/p4-order-workflow-backend/src/common/filters/problem-details.filter.ts` | 全局 `@Catch()` RFC 7807 异常过滤器（含 `x-request-id` 回写与 `500` 严格脱敏） |
| `新增` | `projects/p4-order-workflow-backend/src/common/common.module.ts` | 通过 `APP_INTERCEPTOR` / `APP_FILTER` 纳入 DI 容器注册全局切面 |
| `新增` | `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` | 使用 Zod 定义 `CreateOrderSchema`（`.strict()`）与 `OrderIdParamSchema`，导出单一真相源类型 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.types.ts` | 将 `CreateOrderInput` 复用自 `orders.schemas.ts`，彻底消除手工重复定义 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.service.ts` | 新增 `getOrderById(id)`，查无此单抛出 `NotFoundException`（404） |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` | 清除手工 `typeof` 判空样板，接入 `ZodValidationPipe` 并新增 `GET /api/orders/:id` |
| `修改` | `projects/p4-order-workflow-backend/src/app.module.ts` | 引入 `CommonModule` 并通过 `NestModule.configure()` 对全局路由挂载 `RequestIdMiddleware` |
| `修改` | `projects/p4-order-workflow-backend/src/app.module.test.ts` | 扩充至 6 组端到端管道与业务集成测试（覆盖信封、追踪 ID 清洗、Zod 400、404、非法 JSON 与 500 脱敏） |
| `修改` | `projects/p4-order-workflow-backend/README.md` | 更新 L26 请求管道架构与契约说明 |

### 关键实现步骤与代码解析

#### 1. `x-request-id` 安全清洗与跨 `raw` 透传（`src/common/request-id.ts`）
为了让 `RequestIdMiddleware`（面对原生 Node `IncomingMessage`）与后续的 `ResponseEnvelopeInterceptor` / `ProblemDetailsFilter`（面对 `FastifyRequest`）无缝共享同一个追踪编号，同时防止客户端塞入含换行符或超长垃圾字符的脏请求头，我们把读取与清洗逻辑收拢在一个纯工具模块里：

```ts
// projects/p4-order-workflow-backend/src/common/request-id.ts
const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export function resolveOrCreateRequestId(headerValue: string | string[] | undefined): string {
  const rawValue = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (SAFE_REQUEST_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export function attachRequestId(req: IncomingMessage, requestId: string): void {
  (req as RequestIdCarrier).requestId = requestId;
}

export function getRequestId(request: FastifyLikeRequest): string {
  if (typeof request.raw?.requestId === "string" && request.raw.requestId.length > 0) {
    return request.raw.requestId;
  }
  return resolveOrCreateRequestId(request.headers?.[REQUEST_ID_HEADER]);
}
```

#### 2. 全局响应信封拦截器与 RFC 7807 异常过滤器（`src/common/interceptors/` & `filters/`）
正常路径由 `ResponseEnvelopeInterceptor` 统一包上 `{ data, meta: { requestId, durationMs } }` 并回写响应头；异常路径由 `ProblemDetailsFilter` 统一翻译成 `application/problem+json` 并严格对未知 `500` 脱敏：

```ts
// projects/p4-order-workflow-backend/src/common/interceptors/response-envelope.interceptor.ts
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiEnvelope<unknown>> {
    const startedAt = performance.now();
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyLikeRequest>();
    const reply = http.getResponse<FastifyLikeReply>();
    const requestId = getRequestId(request);

    return next.handle().pipe(
      map((data: unknown) => {
        const durationMs = Number((performance.now() - startedAt).toFixed(2));
        reply.header(REQUEST_ID_HEADER, requestId);
        return {
          data,
          meta: { requestId, durationMs },
        };
      }),
    );
  }
}
```

```ts
// projects/p4-order-workflow-backend/src/common/filters/problem-details.filter.ts（核心 catch 方法）
@Injectable()
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyLikeRequest>();
    const reply = ctx.getResponse<FastifyLikeReply>();
    const requestId = getRequestId(request);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let detail = "服务器内部错误，请稍后重试";
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === "string") {
        detail = response;
      } else if (typeof response === "object" && response !== null) {
        const record = response as Record<string, unknown>;
        if (typeof record["detail"] === "string") {
          detail = record["detail"];
        } else if (typeof record["message"] === "string") {
          detail = record["message"];
        } else {
          detail = exception.message;
        }
        errors = record["errors"];
      }
    }

    const body: ProblemDetailsBody = {
      type: `https://errors.ts-expert.dev/http-${status}`,
      title: HTTP_TITLES[status] ?? (HttpStatus[status] ?? "Http Error"),
      status,
      detail,
      instance: request.url,
      requestId,
      ...(errors !== undefined ? { errors } : {}),
    };

    reply.header(REQUEST_ID_HEADER, requestId);
    reply.header("content-type", "application/problem+json; charset=utf-8");
    reply.status(status).send(body);
  }
}
```

#### 3. 彻底清爽的 `OrdersController` 与领域层防线（`src/orders/orders.controller.ts`）
接入 `ZodValidationPipe` 后，Controller 再也不需要写任何 `typeof` 判空或 `try/catch`：

```ts
// projects/p4-order-workflow-backend/src/orders/orders.controller.ts
@Controller("api/orders")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(): { readonly items: readonly OrderEntity[] } {
    return { items: this.ordersService.listOrders() };
  }

  @Get(":id")
  getOrderById(
    @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
  ): OrderEntity {
    return this.ordersService.getOrderById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createOrder(
    @Body(new ZodValidationPipe(CreateOrderSchema)) dto: CreateOrderInput,
  ): OrderEntity {
    return this.ordersService.createOrder(dto);
  }
}
```

> **分层防御小贴士（为什么 `OrdersService.createOrder` 仍保留了标题非空与正整数金额检查？）**：`ZodValidationPipe` 守护的是 **HTTP 入口边界**；但在中大型后端里，`OrdersService` 未来不仅会被 HTTP Controller 调用，还可能被异步队列消费者（`L29` BullMQ）、定时脚本或其他内部模块直接调用——那些调用路径不会经过 HTTP Pipe。在 Service 层保留核心业务不变量校验（Defense in Depth，纵深防御），能确保无论从哪条入口调用，非法金额的订单永远不会写入数据库！

#### 4. 全局中间件挂载（`src/app.module.ts`）
在 NestJS 11 + Fastify 适配器下，使用命名通配符 `path: "*path"` 为全部 HTTP 方法挂载 `RequestIdMiddleware`：

```ts
// projects/p4-order-workflow-backend/src/app.module.ts
@Module({
  imports: [CommonModule, PrismaModule, HealthModule, OrdersModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequestIdMiddleware)
      .forRoutes({ path: "*path", method: RequestMethod.ALL });
  }
}
```

### 项目级验收命令

在仓库根目录依次执行：

```powershell
# 1. 校验 L26 两个最小化独立 Demo
pnpm run verify:lesson -- L26

# 2. 校验 P4 严格类型检查与全套集成测试
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

预期输出：
- `verify:lesson -- L26`：2 个 Demo（共 6 条单测 + 2 次实跑输出）100% 通过；
- `p4-order-workflow-backend` `typecheck`：0 错误；
- `p4-order-workflow-backend` `test`：**2 套测试文件、9 条测试 100% 通过**（`env.test.ts` 3 tests + `app.module.test.ts` 6 tests）。

---

## 7. 高频报错与踩坑 FAQ

### Q1：在 `FastifyAdapter` 的 `NestMiddleware` 里调用 `res.header("x-request-id", id)`，运行时报 `TypeError: res.header is not a function`？
- **根因解析**：NestJS 的中间件在 `FastifyAdapter` 下挂载于原生 Node.js HTTP 层，收到的 `req`/`res` 是原生 `IncomingMessage` / `ServerResponse`，不是 Fastify 封装对象。
- **一步步修复法**：
  1. 在 Middleware 里改用标准 Node 方法 `res.setHeader("x-request-id", requestId)`；
  2. 如果需要把属性传给后续的 Interceptor 或 Filter，挂在原生 `req` 上，后续通过 Fastify 的 `request.raw` 读取（参考 `src/common/request-id.ts`）。

### Q2：写完 `ResponseEnvelopeInterceptor` 后，发请求一直转圈超时，或者收到空响应体？
- **根因解析**：99% 是两个低级疏忽之一：① 忘记在 `intercept()` 末尾写 `return next.handle()...`；② 在 `map((data) => { ... })` 回调函数里忘了写 `return`。
- **一步步修复法**：
  1. 确认 `intercept()` 明确 `return next.handle().pipe(...)`；
  2. 确认 `map` 回调有明确的 `return { data, meta: ... }`，并利用 TypeScript 返回类型注解 `Observable<ApiEnvelope<unknown>>` 让编译器提前抓出漏写 `return` 的 Bug。

### Q3：我在 `main.ts` 里写了 `app.useGlobalFilters(new ProblemDetailsFilter())`，为什么跑 `vitest` 测试 `AppModule` 时错误格式完全没变成 RFC 7807？
- **根因解析**：测试代码通过 `NestFactory.create(AppModule, ...)` 直接启动根模块，根本不会执行 `main.ts` 的启动脚本。
- **一步步修复法**：
  1. 删除 `main.ts` 里的 `app.useGlobalFilters(...)` 和 `app.useGlobalInterceptors(...)`；
  2. 改为在 `CommonModule` 的 `providers` 中通过 `{ provide: APP_FILTER, useClass: ProblemDetailsFilter }` 注册，并由 `AppModule` 导入 `CommonModule`。

### Q4：为什么在 `app.module.ts` 里写 `.forRoutes("*")` 会在新版路由匹配器里出现警告，而要写 `{ path: "*path", method: RequestMethod.ALL }`？
- **根因解析**：NestJS 11 底层升级了新版 `path-to-regexp`（专门把 `/api/orders/:id` 这类 URL 路径模板编译成正则表达式来做路由匹配的底层库），匿名通配符 `*` 已被标记为遗留语法，要求为通配符提供具名参数（如 `*path`）。
- **一步步修复法**：
  1. 在 `MiddlewareConsumer.forRoutes()` 中统一使用 `{ path: "*path", method: RequestMethod.ALL }`，清晰且无弃用警告。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：一个携带错误 `totalCents: -50` 但有合法登录权限的 `POST /api/orders` 请求进入 P4 后，请按精确顺序写出它会经过哪些切面组件，并指出哪些组件**不会**执行？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：依次经过 `RequestIdMiddleware` →（若有 Guard 则经过 `Guard` 并放行）→ `ResponseEnvelopeInterceptor(before)` → `ZodValidationPipe(校验失败抛出 BadRequestException)` → `ProblemDetailsFilter(输出 400 RFC 7807)`。**不会执行**的是：`OrdersController.createOrder`、`OrdersService.createOrder` 以及 `ResponseEnvelopeInterceptor(after)` 的 `map()` 包装逻辑。
- **原理解析**：`Pipe` 在 `Interceptor(before)` 之后、`Controller` 之前运行；一旦 `Pipe` 抛错，RxJS 正常流中断，`map()` 不会被调用，异常直接交由 `ExceptionFilter` 兜底。

</details>

**题 2**：为什么本课强烈建议用 `APP_FILTER` / `APP_INTERCEPTOR` 注册全局切面，而不是在 `main.ts` 调用 `app.useGlobalFilters(new ProblemDetailsFilter())`？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：两大核心原因：① `APP_FILTER`/`APP_INTERCEPTOR` 由 NestJS DI 容器实例化，未来可以直接 `@Inject()` 注入日志或配置服务；② 它们绑定在模块依赖树（`CommonModule` → `AppModule`）中，Vitest 集成测试加载 `AppModule` 时能 100% 复现生产环境行为，不会丢失全局过滤器。
- **原理解析**：生产代码与测试代码共享同一份模块装配真相源，是企业级后端可靠性的基础。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段代码是某位新手让 AI 生成的拦截器和异常过滤器，里面藏着 **2 处严重问题**（一处会导致正常响应丢失，一处会导致线上安全事故），请不运行代码直接找出来并修复：

```ts
@Injectable()
export class BrokenInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data: unknown) => {
        const wrapped = { data, ok: true };
      }),
    );
  }
}

@Catch()
export class LeakyFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const reply = host.switchToHttp().getResponse<{ status: (c: number) => { send: (b: unknown) => void } }>();
    const message = exception instanceof Error ? exception.message : "unknown";
    reply.status(500).send({ detail: message });
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题 1（响应体丢失）**：`BrokenInterceptor` 的 `map` 回调里只定义了 `const wrapped = ...` 却**漏写了 `return wrapped;`**，导致所有成功接口的响应体变成 `undefined`（空响应）。
- **问题 2（500 敏感信息泄露 + 吞掉 4xx 状态码）**：`LeakyFilter` 对所有异常一律返回 `500` 且直接把未知 `exception.message` 透传给前端，既把原本的 `400`/`404` `HttpException` 误报成了 `500`，又会把数据库连接串/内网地址直接泄露给客户端。
- **推荐修复写法**：
```ts
// 1. Interceptor 显式 return 包装结果
map((data: unknown) => ({ data, ok: true }))

// 2. Filter 区分 HttpException 与未知 500，未知 500 必须返回固定安全文案
const status = exception instanceof HttpException ? exception.getStatus() : 500;
const detail = exception instanceof HttpException ? exception.message : "服务器内部错误，请稍后重试";
```

</details>

**题 4**：同事在 P4 项目（使用 `FastifyAdapter`）的 `RequestIdMiddleware.use(req, res, next)` 里写了 `res.header("x-request-id", id)`，结果一发请求就报 `TypeError: res.header is not a function`，请解释原因并给出正确改法。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：在 `FastifyAdapter` 下，NestJS 的 `NestMiddleware` 运行在原生 Node.js HTTP 层，收到的 `res` 是 Node 原生 `ServerResponse`（即 `reply.raw`），只有 `res.setHeader(...)` 方法，没有 Fastify 封装对象的 `.header(...)` 方法。
- **推荐修复写法**：
```ts
use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const requestId = resolveOrCreateRequestId(req.headers["x-request-id"]);
  attachRequestId(req, requestId);
  res.setHeader("x-request-id", requestId);
  next();
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在真实生产环境里，某些特殊接口（比如返回纯文本的监控指标接口 `/metrics`，常用于被 Prometheus 这类开源监控采集系统定时拉取，或二进制文件下载流）不希望被 `ResponseEnvelopeInterceptor` 强行包成 `{ data, meta }` JSON 信封。请设计一个简单方案：给指定路由贴上一个自定义跳过标记，让 `/health` 或指定路由可以跳过信封包装，但**依然保留 `x-request-id` 响应头**。请写出你的思路和关键代码片段。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 无论是否跳过 JSON 信封，都要在 `reply.header(REQUEST_ID_HEADER, requestId)` 写入追踪头；
  2. 可以通过 NestJS 内置的 `SetMetadata(key, value)`（给某个路由方法贴上一张自定义标签）配合 `Reflector`（在 Guard/Interceptor 运行时读取这些标签的工具类）实现（这也是下节课 `L27` 讲 RBAC 权限装饰器的核心机制！）；
  3. 命中跳过标记时，在 `map` 中直接原样返回 `data` 即可。
- **参考实现**：
```ts
import { SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

export const SKIP_ENVELOPE_KEY = "skip_envelope";
export const SkipEnvelope = () => SetMetadata(SKIP_ENVELOPE_KEY, true);

// 在 ResponseEnvelopeInterceptor 中注入 Reflector（记得用 @Inject(Reflector)）
const shouldSkip = this.reflector.getAllAndOverride<boolean>(SKIP_ENVELOPE_KEY, [
  context.getHandler(),
  context.getClass(),
]);
return next.handle().pipe(
  map((data: unknown) => {
    reply.header(REQUEST_ID_HEADER, requestId);
    if (shouldSkip) {
      return data;
    }
    return { data, meta: { requestId, durationMs: Number((performance.now() - startedAt).toFixed(2)) } };
  }),
);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **牢记洋葱 7 步与两条短路线**：`Middleware` → `Guard` → `Interceptor(before)` → `Pipe` → `Controller` → `Interceptor(after)`，任何一步抛错都会跳出正常流直奔 `ExceptionFilter`。
2. **各司其职不串岗**：`Middleware` 贴原始追踪头，`Guard` 只管放行与否，`Interceptor` 管前后耗时与包装，`Pipe` 管参数清洗与 `.strict()` 校验，`Filter` 管全局异常翻译与 `500` 脱敏。
3. **全局切面一律走 DI Token**：用 `APP_INTERCEPTOR` / `APP_FILTER` 注册进 `CommonModule`，确保生产与测试 100% 同构且随时可注入服务。
4. **`FastifyAdapter` 下认清 `raw` 边界**：`Middleware` 面对的是原生 Node `IncomingMessage` / `ServerResponse`，写响应头用 `res.setHeader()`。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 横切关注点与面向切面编程（Cross-Cutting Concerns / `AOP`） | 日志、鉴权、参数校验、异常兜底等贯穿全接口的公共需求，抽离到业务外围按关卡统一处理 |
| NestJS 中间件（`NestMiddleware` / `MiddlewareConsumer`） | 请求最外层、路由匹配前的预处理组件，适合注入 `requestId`，在 `FastifyAdapter` 下操作原生 `req`/`res` |
| 守卫与执行上下文（`CanActivate` / `Guard` / `ExecutionContext`） | 回答“有没有权访问”的安检闸机，可通过 `ExecutionContext` 读取目标路由与控制器信息 |
| 拦截器与调用处理器（`NestInterceptor` / `CallHandler` / `RxJS` / `Observable`） | 双向环绕 Controller 前后的切面，借助 `RxJS` 的 `Observable` 传送带通过 `return next.handle().pipe(map(...))` 计时与包装响应 |
| 管道与参数元数据（`PipeTransform` / `Pipe` / `ArgumentMetadata`） | Controller 门前的入参校验与转换台，配合 Zod `.strict()` 拦截脏数据与多余字段 |
| 异常过滤器与参数宿主（`ExceptionFilter` / `@Catch()` / `ArgumentsHost`） | 捕获全管道异常并统一输出 RFC 7807 的终极兜底台，对未知 `500` 必须严格脱敏 |
| 全局切面提供者令牌（`APP_FILTER` / `APP_INTERCEPTOR` / `APP_PIPE` / `APP_GUARD`） | 将全局切面纳入 NestJS DI 容器的内置令牌，避免 `app.useGlobal*()` 脱离 DI 且测试失效 |
| 请求追踪编号（Request ID / `x-request-id`） | 贯通请求头、响应头与日志的唯一单次请求身份证，客户端传入值须经白名单正则清洗防注入 |
| 批量赋值漏洞（Mass Assignment） | 客户端偷塞未授权字段（如 `status: "APPROVED"`）被服务端直接落库的安全漏洞，须用 `.strict()`/白名单阻断 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期 · 管道安全审查）
- **推荐这样用 AI（绿灯行为）**：
  > “这是我的 `CreateOrderSchema`（粘贴 Zod 定义）和 `ZodValidationPipe`。请帮我生成 6 条边界测试用例（空请求体、负金额、小数金额、超长标题、包含多余字段 `status: 'APPROVED'`、非法 `x-request-id` 含空格分号），使用 `app.inject()` 断言 RFC 7807 响应。”
  > “帮我审查这个 `ProblemDetailsFilter`，重点检查：1) 是否把未知非 `HttpException` 的 `error.message` 或 `stack` 泄露给了客户端；2) 是否在错误响应里也回写了 `x-request-id` 响应头。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 放任 AI 在全局异常过滤器里直接 `return { message: exception.message, stack: exception.stack }` 造成线上严重信息泄露；
  - ❌ 让 AI 在 `FastifyAdapter` 项目的 `NestMiddleware` 里直接照搬 Express 专属 API（如 `res.status(401).json(...)`）而不做实测验证。

### 下节预告
今天我们在 P4 里已经把 `Middleware`、`Interceptor`、`Pipe`、`Filter` 全部打通，唯独还留了一个最关键的安检闸机 **`Guard`** 等着大显身手！在真实企业订单审批系统里，普通员工只能建单、部门经理能审批 1 万以下、财务能审批大额订单、管理员能看全局审计——下一课 **`L27`：企业级权限模型（RBAC/ABAC）与全链路审计日志**，我们将用自定义 `@RequirePermissions()` 装饰器 + `Reflector` 元数据反射打造企业级权限守卫，并落地不可篡改的业务操作审计日志！
