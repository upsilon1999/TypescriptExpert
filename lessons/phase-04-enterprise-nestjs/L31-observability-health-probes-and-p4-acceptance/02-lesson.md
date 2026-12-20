# `L31`：企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收（`P4` 验收）

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度`（Phase 4 收官与 `P4` 正式验收） | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L25](../L25-nestjs-ioc-and-di-essence/02-lesson.md)、[L26](../L26-nestjs-request-lifecycle-pipeline/02-lesson.md)、[L27](../L27-rbac-abac-and-audit-logging/02-lesson.md)、[L28](../L28-transactions-isolation-and-locks/02-lesson.md)、[L29](../L29-redis-cache-and-bullmq-queues/02-lesson.md)、[L30](../L30-sql-explain-indexes-and-prisma-vs-drizzle/02-lesson.md) | **关联 Demo**：`demos/L31-D01-pino-als-trace-and-redaction`、`demos/L31-D02-health-probes-and-di-override` | **关联项目**：`projects/p4-order-workflow-backend`（正式结项验收）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 能用大白话说清生产后端为何严禁 `console.log` 拼接非结构化文本，并能配置 **Pino** 输出标准单行 JSON（NDJSON）日志与 `LOG_LEVEL` 级别开关；
- [ ] 能为 Pino 配置敏感字段自动脱敏清单（`redact`），从基础设施层杜绝密码、Bearer Token、Cookie 和手机号明文流入日志系统；
- [ ] 能使用 Node.js 原生 **`AsyncLocalStorage`** 在请求入口绑定 `traceId`，做到并发请求 100% 隔离、深层业务代码无需传参即可自动附带追踪号；
- [ ] 能严格区分云原生双探针 **`/health/live`（存活）** 与 **`/health/ready`（就绪 `200`/`503`）** 的职责边界，并实现收到停机信号时的优雅排空（`draining`）；
- [ ] 能熟练使用 `@nestjs/testing` 的 `Test.createTestingModule().overrideProvider(Token).useValue(...)` 精准替换边界依赖，跑通 **`P4` 订单审批系统端到端架构验收**。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认基础环境与前序 `L30` 状态正常：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设你历时 6 节课把 `P4` 订单审批后端写完了，所有功能在本地跑得飞快，周五晚上 8 点信心满满地上线。结果周六凌晨 2 点，值班电话炸响——连续 3 起线上事故同时找上门：

1. **事故一（查日志像大海捞针，还顺带泄露了客户密码）**：大客户投诉“点审批按钮报 500 了”。你连上服务器，看到 10 台机器里满屏都是 `console.log("审批失败:", err)`，每秒滚过几百行纯文本，既分不清哪几行属于这位客户的请求，更要命的是某段 `console.log("收到请求:", req.headers, req.body)` 把用户的 `Authorization: Bearer ...` 和明文密码原封不动写进了日志平台！
2. **事故二（一个健康检查写错，把全公司后端打成连环重启雪崩）**：清晨数据库只是短暂抖动了 5 秒，但你把“查一次数据库”写进了容器的存活探针（`/health/live`）。Kubernetes 发现 10 台后端实例全都返回 503，以为进程全死了，一口气把 10 台机器全部强杀重启；等数据库刚恢复，10 台机器同时冷启动狂建连接，瞬间又把数据库打趴下。
3. **事故三（上线前全靠手工点接口，改一行就怕线上炸）**：老板问“这系统上生产稳不稳？”你心里没底——因为你只测过单文件函数，从来没把权限守卫、库存事务、审计哈希链、日志脱敏和 503 探针串起来做过整机验收。

这就是资深后端工程师与初级开发之间最明显的分水岭：**功能写完只是完成了 70%，让系统上线后“看得见（可观测）、抗得住（健康探针与优雅停机）、验得过（自动化端到端验收）”，才是真正的企业级交付标准。**

> **新术语解释**：**可观测性（Observability）** —— 通过系统对外持续输出的三大信号——**日志（Logs）**、**指标（Metrics）** 和 **追踪（Traces）**，让工程师无需登录服务器猜谜、也不用临时加打印重启，就能快速还原线上任意一次请求的完整经过与故障根因的能力。

---

## 3. 核心概念精讲

### 3.1 为什么生产禁用 `console.log`：结构化 JSON 日志（NDJSON）与 Pino

> **新术语解释**：
> - **结构化日志与 NDJSON（Structured Logging / Newline-Delimited JSON）** —— 每一条日志都严格输出为**单行标准 JSON 对象**（行与行之间用换行符分隔），包含统一字段名（如 `level`、`time`、`service`、`traceId`、`statusCode`、`durationMs`、`msg`），专门供日志检索平台按字段秒级过滤和聚合告警。
> - **Pino 日志器（Pino Logger）** —— Node.js 生态中开销极低的高性能 JSON 日志库（也是 Fastify 默认内置的日志引擎），原生支持日志级别过滤、`mixin` 动态附加字段与路径级敏感信息脱敏。
> - **日志级别（Log Level）** —— 按重要程度划分的日志刻度，常见从低到高为 `trace < debug < info < warn < error < fatal`（另有 `silent` 完全静默）。生产环境通常将 `LOG_LEVEL` 设为 `info`，只保留正常关键事件与告警/错误，避免海量 `debug` 日志撑爆磁盘。

**生活化类比**：手写散文日记 vs **标准化快递面单**。
- `console.log("用户 emp_1 下单成功，金额 8000 元")` 就像在笔记本上随手写日记：你自己一个人看觉得挺顺眼，但如果每天有一亿条日志涌进来，机器根本没法从中自动统计“过去 5 分钟 `statusCode >= 500` 排名前三的接口”。
- Pino 输出的 NDJSON 就像贴在每个包裹上的**标准化电子面单**：寄件人、收件人、单号（`traceId`）、耗时（`durationMs`）永远在固定格子里，分拣机器 1 秒就能按 `traceId` 把跨 5 个服务的日志全部串联出来。

> **类比边界提醒**：开发阶段在自己电脑上调试时，确实可以用 `pino-pretty` 工具把 JSON 渲染成彩色排版；但**生产环境绝对禁止启用 `pino-pretty`**，因为格式化彩色排版会占用大量 CPU，而且多行折行输出会直接破坏日志采集器对单行 NDJSON 的解析。

### 3.2 敏感字段自动脱敏（Log Redaction）：把安全红线锁死在日志层

> **新术语解释**：**日志脱敏（Log Redaction）** —— 在日志序列化落盘前，由日志库按预设字段路径规则自动将密码、Token、Cookie、手机号等敏感值替换为 `"[REDACTED]"`，既保留“这里原本有字段”的排查线索，又杜绝任何凭据明文泄密。

千万不要指望业务同事“每次打日志时自己记得把 `password` 和 `authorization` 删掉”——只要团队超过 3 个人，迟早有人图省事写出一行 `logger.info({ headers: req.headers, payload: body }, "收到请求")`。
正确的企业级做法是把脱敏规则统一写进 Pino 的 `redact` 配置中：

```ts
const logger = pino({
  redact: {
    paths: [
      "headers.authorization",
      "headers.cookie",
      "payload.password",
      "payload.token",
      "payload.phone",
    ],
    censor: "[REDACTED]",
  },
});
```

哪怕业务代码不小心把包含密码和 JWT 的对象直接传给 `logger.info()`，Pino 也会在写出 JSON 的最后一微秒把敏感值全部打码成 `"[REDACTED]"`。

> **生产避坑提醒（`fast-redact` 大小写与嵌套层级）**：Pino 底层脱敏引擎 `fast-redact` **严格区分大小写**，且单个通配符 `*` **只匹配一层嵌套**。因此实战中（如 `P4` 的 `DEFAULT_REDACT_PATHS`）应同时覆盖小写与首字母大写 HTTP 头（如 `authorization`/`Authorization`、`cookie`/`Cookie`）、常见凭据键（`accessToken`/`refreshToken`/`apiKey`），并叠加 `*.*.<key>` 规则兜底更深一层嵌套对象（如 `body.user.password`）。

### 3.3 `AsyncLocalStorage`：并发请求下零传参透传 `traceId`

> **新术语解释**：
> - **追踪编号（`traceId` / Correlation ID）** —— 分配给每次 HTTP 请求的唯一身份证号（在 `P4` 中直接复用经白名单清洗的 `x-request-id`），用于把同一请求在中间件、拦截器、业务服务、异常过滤器中的多条日志串成一条线。
> - **异步本地存储（`AsyncLocalStorage` / ALS）** —— Node.js 原生 `node:async_hooks` 模块提供的异步上下文容器。调用 `storage.run(store, fn)` 后，在 `fn` 内部派生的所有 `async/await`、Promise 和定时器回调里，随时调用 `storage.getStore()` 都能精准取回**只属于当前这一次请求**的上下文对象。

很多刚学 Node.js 的同学容易掉进一个隐蔽陷阱：觉得“Node.js 是单线程的，我直接在文件顶部定义一个 `let currentTraceId = ""`，请求进来时赋值，后面所有函数直接读它，不就不用层层传参了吗？”

**大错特错！** 只要请求 A 在执行 `await db.query()` 等待数据库返回，事件循环就会立刻切换去处理请求 B，把 `currentTraceId` 覆盖成 `"trace-B"`；几毫秒后请求 A 醒来继续打日志，就会把自己的日志张冠李戴记到 `"trace-B"` 头上！

**生活化类比**：服务员脑子里只记一个桌号（模块全局变量） vs **每张餐桌专属的磁性点菜单夹（`AsyncLocalStorage`）**。虽然厨房和传菜员是同一拨人（单线程事件循环），但只要每道菜从下单到出锅都别在各自餐桌的专属夹子上，哪怕同时炒 20 桌菜，传菜员也绝不会把 3 号桌的菜端给 8 号桌。

```mermaid
sequenceDiagram
  autonumber
  participant ReqA as "请求 A (trace-A)"
  participant ReqB as "请求 B (trace-B)"
  participant ALS as "AsyncLocalStorage 容器"
  participant Pino as "Pino Logger (mixin + redact)"

  ReqA->>ALS: run({ traceId: "trace-A" }, handleA)
  Note over ReqA,ALS: A 进入 await 数据库 I/O（25ms）
  ReqB->>ALS: run({ traceId: "trace-B" }, handleB)
  Note over ReqB,ALS: B 进入 await 数据库 I/O（5ms）
  ReqB->>Pino: logger.info({ orderId: "ORD-B" })
  Pino->>ALS: mixin() 读取 getStore() -> "trace-B"
  Pino-->>ReqB: 输出 NDJSON (traceId="trace-B")
  ReqA->>Pino: logger.info({ orderId: "ORD-A" })
  Pino->>ALS: mixin() 读取 getStore() -> "trace-A"
  Pino-->>ReqA: 输出 NDJSON (traceId="trace-A")
```

> **类比边界提醒**：`AsyncLocalStorage` 只在 `run()` 回调内部派生的异步链路上自动透传。如果你把任务丢进了**外部消息队列（如 BullMQ / Redis）**，消费者 Worker 是在另一个进程或另一个独立回调里执行的，此时必须把 `traceId` 显式写进任务载荷（如 `P4` 在 `L29` 做的 `data.requestId`），消费时再重新调用 `runWithRequestContext()` 接上链路。

### 3.4 双健康探针分离（`/health/live` vs `/health/ready`）与优雅排空

> **新术语解释**：
> - **存活探针（Liveness Probe / `/health/live`）** —— 回答容器编排平台（如 Kubernetes）一个问题：“这个进程本身是不是已经死锁或卡死了？如果连它都答不上来，就强杀重启容器。”**严禁在存活探针里检查数据库或 Redis！**
> - **就绪探针（Readiness Probe / `/health/ready`）** —— 回答负载均衡器（如 Nginx / K8s Service）一个问题：“这个实例此刻的数据库、缓存、队列都正常吗？有没有准备停机？如果没准备好，返回 `503 Service Unavailable`，请先别把新用户流量导给它（但不要杀它）。”
> - **优雅排空（Graceful Draining）** —— 线上发版或缩容时，进程收到 `SIGTERM` 停机信号后，**第一步**立刻把自身标记为 `draining`，让 `/health/ready` 返回 `503` 通知网关摘除新流量；**第二步**等待手里正在处理的在途请求安全返回；**第三步**再断开数据库连接并退出进程，做到发版期间**零报错、零丢单**。

**生活化类比**：急诊室的 **“测心跳（Liveness）”** vs 餐厅门口的 **“暂停接客牌（Readiness）”**。
- 如果只是市政停气 5 分钟（数据库短暂抖动），厨师心跳完全正常（Node.js 进程活着），餐厅应该挂出“暂停接客”牌子（`/health/ready` 返 `503`），等来气了立刻恢复营业；
- 如果你把“有没有煤气”错写成“厨师心跳检测”（把 DB 检查塞进 `/health/live`），停气一瞬间就会把全店厨师拉去电击抢救（全集群强杀重启），引发灾难级雪崩！

```mermaid
flowchart LR
  LB["负载均衡 / K8s Service"] -->|"每 5 秒探测"| Ready["GET /health/ready<br/>就绪探针"]
  K8s["K8s 容器调度器"] -->|"每 10 秒探测"| Live["GET /health/live<br/>存活探针"]

  Live -->|"仅检进程存活 (不连外部依赖)"| LiveOK["恒返 200 alive<br/>仅进程卡死超时才重启容器"]

  Ready -->|"检查 draining 与 DB/Cache/Queue"| Decision{"全部正常且未排空?"}
  Decision -->|"是"| ReadyOK["返回 200 ready<br/>正常接收线上流量"]
  Decision -->|"否 (依赖故障或 SIGTERM 排空)"| ReadyFail["返回 503 Service Unavailable<br/>仅摘除流量，绝不重启容器"]
```

> **类比边界提醒**：`/health/live` 虽然不连外部依赖，但并非毫无意义——当线上出现同步死循环（`while (true)`）彻底阻塞事件循环时，`/health/live` 会因无法响应而超时，编排平台就会及时重启这个“真僵死”的实例。

### 3.5 NestJS 测试模块 DI 替换（`Test.createTestingModule` + `overrideProvider`）

> **新术语解释**：**测试依赖覆写（`Test.createTestingModule()` / `overrideProvider`）** —— `@nestjs/testing` 提供的官方测试组装器。它让你直接导入真实的生产 `AppModule`，再通过 `.overrideProvider(Token).useValue(fakeImpl)` 只替换某一个**最外围的基础设施边界**（如日志输出流、数据库健康探针），在零侵入业务代码的前提下演练各种极端故障。

**生活化类比**：飞机出厂前的 **“风洞整机联调”**。
- 你不能把真发动机拆下来换个玩具风扇，然后宣称整机试飞合格（把核心业务 Service 全 Mock 掉）；
- 正确做法是保留真实机身与核心引擎（真实 `AppModule`），只用外部风洞设备（`overrideProvider` 替换最外围的健康探针或日志流）制造极端雷暴天气（数据库宕机、连接异常 `reject`、停机排空），真实检验整机能否安全降级。

**切忌走极端**：
- ❌ **全 Mock 假验收**：把 `OrdersService` 或 `PermissionsGuard` 直接替换成 `() => ({ ok: true })`，测试虽然绿了，但真正的校验、鉴权、并发锁一行都没跑过；
- ✅ **边界精准替换**：保留真实的 `AppModule`（所有 Guard、Pipe、Interceptor、Filter、Service、Policy、Repository 全部真跑），只用 `overrideProvider(LOGGER_DESTINATION)` 捕获 Pino 日志流，用 `overrideProvider(HEALTH_DEPENDENCY_CHECKER)` 精准模拟数据库宕机 503。

> **类比边界提醒**：`overrideProvider()` 只应用于替换**最外围基础设施边界**（如探针、外部发邮件客户端、日志流、时钟），绝不要用它跳过被测链路本身的核心领域逻辑。

---

## 4. 最小化独立 Demo 演练

> 我们准备了 2 个零外部数据库/Redis 依赖、100% 确定性的独立 Demo，让你亲眼验证并发串味灾难、`AsyncLocalStorage` 隔离、Pino 脱敏、双健康探针与 `overrideProvider` 故障注入。

### 4.1 Demo 1：Pino 结构化日志、`AsyncLocalStorage` 并发隔离与敏感字段脱敏

- **所在目录**：`demos/L31-D01-pino-als-trace-and-redaction/`
- **本 Demo 只讲透一件事**：对比全局变量并发串味 vs `AsyncLocalStorage` 零传参隔离 `traceId`，并验证 Pino `level` 过滤与 `redact` 脱敏。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run typecheck
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run test
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1（反例）：模块全局变量在并发 await 下导致 traceId 串味 ===
  Request-A 实际记下的 traceId = trace-B
  Request-B 实际记下的 traceId = trace-B

=== 实验 2（正例）：AsyncLocalStorage 零传参隔离并发 traceId ===
  orderId=ORD-B | traceId=trace-B
  orderId=ORD-A | traceId=trace-A

=== 实验 3：Pino 日志级别过滤（info 过滤 debug）与敏感字段自动脱敏 ===
  实际输出条数: 1（debug 已被过滤）
  NDJSON 原始输出: {"level":30,"time":"2026-12-20T00:00:00.000Z","service":"demo-order-api","traceId":"trace-redact-01","event":"auth.login","orderId":"ORD-9001","headers":{"authorization":"[REDACTED]","cookie":"[REDACTED]"},"payload":{"password":"[REDACTED]","token":"[REDACTED]","phone":"[REDACTED]"},"msg":"收到登录/审批请求（敏感字段应已自动脱敏）"}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L31-D01-pino-als-trace-and-redaction/src/index.ts`：

```ts
import { AsyncLocalStorage } from "node:async_hooks";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import pino, { type LevelWithSilent, type Logger } from "pino";

export interface TraceContext {
  readonly traceId: string;
  readonly actorId: string;
}

export const traceStorage = new AsyncLocalStorage<TraceContext>();

export function getCurrentTraceId(): string {
  return traceStorage.getStore()?.traceId ?? "no-trace-context";
}
```

- **第 11–15 行在做什么**：创建全局唯一的 `traceStorage` 容器，并提供安全读取函数 `getCurrentTraceId()`——如果在异步请求上下文之外调用（如服务启动阶段），安全兜底返回 `"no-trace-context"` 而非抛异常。

再看 Pino 日志器的组装配置（第 23–61 行）：

```ts
export function createCapturedPinoLogger(level: LevelWithSilent = "info"): CapturedPinoLogger {
  const lines: string[] = [];
  const sink = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      for (const line of text.split("\n")) {
        if (line.trim().length > 0) lines.push(line);
      }
      callback();
    },
  });

  const logger = pino(
    {
      level,
      base: { service: "demo-order-api" },
      // 固定演示时间戳，确保本 Demo 每次运行输出 100% 确定性
      timestamp: () => ',"time":"2026-12-20T00:00:00.000Z"',
      mixin: () => ({ traceId: getCurrentTraceId() }),
      redact: {
        paths: [
          "headers.authorization",
          "headers.cookie",
          "payload.password",
          "payload.token",
          "payload.phone",
        ],
        censor: "[REDACTED]",
      },
    },
    sink,
  );

  return {
    logger,
    lines,
    getParsedEntries: () => lines.map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}
```

- **`mixin` 的妙用**：每当业务代码调用 `logger.info(...)` 时，Pino 会自动执行一次 `mixin()`，从 `AsyncLocalStorage` 抓取当前请求的 `traceId` 并合并进 JSON 对象——深层函数完全不用把 `traceId` 作为参数传来传去！
- **`sink` 内存流**：在自动化测试中把日志流导向内存 `Writable`，既跑了 100% 真实的 Pino 序列化与 `redact` 逻辑，又能逐字段精准断言输出。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看脱敏生效还不够震撼，现在亲手关掉 `redact`，看看明文密码和 JWT 是如何一瞬间泄露进日志的！

1. 打开 `demos/L31-D01-pino-als-trace-and-redaction/src/index.ts`，找到第 `42–51` 行的 `redact: { ... },` 配置块（注意保留第 `41` 行的 `mixin`）；
2. 临时注释掉整个 `redact` 配置；
3. 重新运行单元测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run test
   ```
4. **你会看到的真实报错输出**：
   ```text
   FAIL  src/index.test.ts > L31-D01 Pino 结构化日志、AsyncLocalStorage 与敏感字段脱敏 > 脱敏与日志级别：info 级别过滤 debug，且 5 个敏感字段全部被替换为 [REDACTED]
   AssertionError: expected '{"level":30,"time":"2026-12-20T00:00:…' not to contain 'secret-jwt-token'

   Expected: "secret-jwt-token"
   Received: "{"level":30,"time":"2026-12-20T00:00:00.000Z","service":"demo-order-api","traceId":"trace-redact-01","event":"auth.login","orderId":"ORD-9001","headers":{"authorization":"Bearer secret-jwt-token","cookie":"sid=xyz-999"},"payload":{"password":"SuperSecret123!","token":"refresh-abc","phone":"13800138000"},"msg":"收到登录/审批请求（敏感字段应已自动脱敏）"}"
   ```
5. **人话翻译与底层启示**：一旦缺少基础设施层的统一脱敏配置，`Bearer secret-jwt-token`、`SuperSecret123!` 和 `13800138000` 全部明文落盘。把脱敏断言写进自动化测试，能永久防止某次重构手滑删掉 `redact`。
6. **实验收尾**：取消注释恢复 `redact` 配置，再次运行 `test` 确认 3 条测试全部恢复通过。

---

### 4.2 Demo 2：双健康探针（`/health/live` vs `/health/ready`）与 NestJS `overrideProvider`

- **所在目录**：`demos/L31-D02-health-probes-and-di-override/`
- **本 Demo 只讲透一件事**：演练存活探针与就绪探针的严格语义分离，以及用 `Test.createTestingModule().overrideProvider()` 零侵入注入数据库宕机故障。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run typecheck
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run test
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 场景 1：正常就绪态（/health/live 与 /health/ready 均返回 200） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 200 {"status":"ready","checks":{"database":"up","cache":"up"}}

=== 场景 2：优雅停机排空（live 保持 200，ready 立即切为 503 摘流） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 503 {"status":"draining","detail":"实例正在优雅停机排空，暂不接收新流量"}

=== 场景 3：overrideProvider 注入数据库宕机替身（live 仍为 200，ready 返 503） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 503 {"status":"not_ready","checks":{"database":"down","cache":"up"}}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L31-D02-health-probes-and-di-override/src/index.ts`，先看双探针控制器（第 45–88 行）：

```ts
@Controller("health")
export class HealthProbeController {
  constructor(
    @Inject(DEPENDENCY_CHECKER) private readonly checker: DependencyChecker,
    @Inject(ProbeStateService) private readonly state: ProbeStateService,
  ) {}

  // 存活探针：只检进程是否活着，绝不连 DB/Redis，防止依赖抖动引发全集群重启雪崩
  @Get("live")
  getLiveness(): { readonly status: "alive" } {
    return { status: "alive" };
  }

  // 就绪探针：停机排空或任一核心依赖故障时返回 503，让负载均衡先摘除流量
  @Get("ready")
  async getReadiness(): Promise<{
    readonly status: "ready";
    readonly checks: { readonly database: "up"; readonly cache: "up" };
  }> {
    if (this.state.isDraining()) {
      throw new ServiceUnavailableException({
        status: "draining",
        detail: "实例正在优雅停机排空，暂不接收新流量",
      });
    }

    const [dbUp, cacheUp] = await Promise.all([
      this.checker.checkDatabase(),
      this.checker.checkCache(),
    ]);

    if (!dbUp || !cacheUp) {
      throw new ServiceUnavailableException({
        status: "not_ready",
        checks: {
          database: dbUp ? "up" : "down",
          cache: cacheUp ? "up" : "down",
        },
      });
    }

    return { status: "ready", checks: { database: "up", cache: "up" } };
  }
}
```

紧接着第 90–97 行用 `@Module` 把 `ProbeStateService` 与 `DEPENDENCY_CHECKER` 注册成 `HealthProbeModule`，随后第 99–111 行通过 `Test.createTestingModule()` 组装测试应用并支持按需覆写 `DEPENDENCY_CHECKER`：

```ts
export async function createProbeTestApp(
  overrideChecker?: DependencyChecker,
): Promise<NestFastifyApplication> {
  const builder = Test.createTestingModule({ imports: [HealthProbeModule] });
  if (overrideChecker !== undefined) {
    builder.overrideProvider(DEPENDENCY_CHECKER).useValue(overrideChecker);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
```

- **为什么 `Promise.all` 并行探测**：就绪探针同时检查数据库与缓存时并发执行，总耗时取决于最慢的那个而不是两者相加，避免探针本身超时。
- **为什么不需要改业务代码就能测 DB 宕机**：`Test.createTestingModule({ imports: [HealthProbeModule] }).overrideProvider(DEPENDENCY_CHECKER).useValue(brokenDbChecker)` 直接在 DI 容器层面把 `DEPENDENCY_CHECKER` 换成了可控替身，控制器代码一字未改！

#### 第 3 步：动手改错实验（Break-It Lab）
> NestJS 的 `.useValue(...)` 参数类型非常宽松，如果构造测试替身时漏写方法却没加类型约束，运行时才会炸。现在亲手验证 `satisfies DependencyChecker` 如何在编译期拦下这个隐患！

1. 打开 `demos/L31-D02-health-probes-and-di-override/src/index.ts`，找到第 `130–133` 行：
   ```ts
   const brokenDbChecker = {
     checkDatabase: async () => false,
     checkCache: async () => true,
   } satisfies DependencyChecker;
   ```
2. 临时删掉 `checkCache: async () => true,` 这一行；
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(132,5): error TS1360: Type '{ checkDatabase: () => Promise<false>; }' does not satisfy the expected type 'DependencyChecker'.
     Property 'checkCache' is missing in type '{ checkDatabase: () => Promise<false>; }' but required in type 'DependencyChecker'.
   src/index.ts(133,48): error TS2345: Argument of type '{ checkDatabase: () => Promise<false>; }' is not assignable to parameter of type 'DependencyChecker'.
     Property 'checkCache' is missing in type '{ checkDatabase: () => Promise<false>; }' but required in type 'DependencyChecker'.
   ```
5. **人话翻译与底层启示**：当未来我们在 `DependencyChecker` 接口里新增了 `checkQueue()` 方法时，所有带 `satisfies DependencyChecker` 的测试替身都会第一时间报 `TS1360`，强制我们同步更新测试替身，彻底杜绝“假替身漏字段”。
6. **实验收尾**：补回 `checkCache: async () => true,`，重新运行 `typecheck` 与 `test` 确认全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 `AsyncLocalStorage` 为什么能在单线程事件循环里互不串味？
Node.js 底层基于 V8 引擎的异步上下文追踪机制（`AsyncContextFrame` / `async_hooks`）：
1. 当你调用 `storage.run(ctxA, callback)` 时，Node.js 会把当前的“执行上下文指针”指向 `ctxA`；
2. 当 `callback` 内部创建任何 `Promise`、`setTimeout` 或数据库 I/O 回调时，Node.js 会自动把当前的 `ctxA` 引用**复制挂在**这个异步任务对象上；
3. 当 `await` 暂停把主线程让给请求 B 时，主线程上下文切换为 `ctxB`；
4. 几毫秒后请求 A 的数据库结果返回，事件循环准备恢复请求 A 的微任务之前，会自动把上下文指针切回 `ctxA`！

因此无论并发 10 个还是 10,000 个请求，`getStore()` 永远只看到属于当前请求的那份数据。

### 5.2 为什么 Pino 的吞吐量远高于 `console.log`？
- `console.log` 在写入控制台时往往是同步阻塞的，并且要对传入对象做深度排版（`util.inspect`），高并发下极易拖慢事件循环；
- Pino 底层通过预编译扁平序列化（`fast-redact` + 极简 JSON 字符串拼接）直接写入标准输出流（`stdout`），省去一切颜色与缩进计算，把日志格式化和检索的重活交给外部采集 Agent（如 Fluent Bit / Vector）异步处理——这正是云原生 **12-Factor App**（十二要素应用规范：主张把日志当作连续事件流直接写向标准输出，而不由应用自己管理日志文件）的标准日志架构。

---

## 6. 实战项目集成与正式结项验收（`projects/p4-order-workflow-backend/`）

本课我们将企业级可观测基线、双健康探针与端到端架构验收套件完整落地到 `P4` 订单审批系统中，正式完成 **Phase 4 结项验收**！

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p4-order-workflow-backend/package.json` | 显式声明 `pino`（生产依赖）与 `@nestjs/testing`（开发依赖） |
| `修改` | `projects/p4-order-workflow-backend/src/config/env.ts` & `env.test.ts` | 新增 `LOG_LEVEL`（默认 `"info"`）Zod Fail-Fast 校验与单测 |
| `新增` | `projects/p4-order-workflow-backend/src/observability/request-context.ts` | 封装基于 `AsyncLocalStorage` 的 `runWithRequestContext()` / `getRequestContext()` |
| `新增` | `projects/p4-order-workflow-backend/src/observability/app-logger.service.ts` | 基于 Pino 的结构化日志服务：自动附带 `traceId`、内置 33 条无冗余敏感路径 `redact` 脱敏（含大小写 HTTP 头与三层嵌套）、支持 `LOGGER_DESTINATION` 注入 |
| `新增` | `projects/p4-order-workflow-backend/src/observability/observability.module.ts` | `@Global()` 模块，导出 `AppLoggerService`、`LOGGER_DESTINATION`、`LOGGER_LEVEL` |
| `修改` | `projects/p4-order-workflow-backend/src/common/middleware/request-id.middleware.ts` | 在设置 `x-request-id` 后立即通过 `runWithRequestContext(...)` 绑定整条异步链路 |
| `修改` | `projects/p4-order-workflow-backend/src/common/interceptors/response-envelope.interceptor.ts` | 成功响应自动记录 Pino `http.request.completed` 结构化日志（含 `statusCode`/`durationMs`） |
| `修改` | `projects/p4-order-workflow-backend/src/common/filters/problem-details.filter.ts` | 补充 `503: "Service Unavailable"` 标题，4xx 记 `warn`、5xx 记 `error` 结构化日志 |
| `新增` | `projects/p4-order-workflow-backend/src/health/health.service.ts` | 实现存活探针、优雅停机 `BeforeApplicationShutdown` 排空与 `HEALTH_DEPENDENCY_CHECKER` 并发依赖探测 |
| `修改` | `projects/p4-order-workflow-backend/src/health/health.controller.ts` & `health.module.ts` | 保留 `GET /health`，新增 `GET /health/live`（恒 200）与 `GET /health/ready`（异常/排空抛 503） |
| `修改` | `projects/p4-order-workflow-backend/src/app.module.ts` & `src/main.ts` | 注册 `ObservabilityModule`，在 `main.ts` 用 `AppLoggerService` 替代裸 `console.log` |
| `新增` | `projects/p4-order-workflow-backend/src/p4-acceptance.e2e.test.ts` | **`P4` 正式结项端到端验收套件**（4 大全链路场景：完整审批+审计+日志、脱敏红线、双探针+`overrideProvider` 503、安全与并发回归） |
| `修改` | `projects/p4-order-workflow-backend/README.md` | 更新为 Phase 4（L25–L31）完整结项验收总览文档 |

### 关键实现代码解析

#### 1. 在请求入口一键打通 `AsyncLocalStorage`（`src/common/middleware/request-id.middleware.ts`）
```ts
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    const requestId = resolveOrCreateRequestId(req.headers[REQUEST_ID_HEADER]);
    attachRequestId(req, requestId);
    res.setHeader(REQUEST_ID_HEADER, requestId);

    runWithRequestContext(
      {
        requestId,
        method: req.method ?? "UNKNOWN",
        path: req.url ?? "/",
      },
      () => {
        next();
      },
    );
  }
}
```
只需在最外层中间件包裹 `next()`，整条请求经过的 Guard、Pipe、Controller、Service、Interceptor 与 ExceptionFilter 全部自动处在同一个 `AsyncLocalStorage` 上下文中，Pino `mixin` 自动注入 `traceId`、`method` 和 `path`。

#### 2. 优雅停机自动切 `draining` 且不伪造 `"up"`（`src/health/health.service.ts` 第 66–102 行）
```ts
@Injectable()
export class HealthService implements BeforeApplicationShutdown {
  private readonly startedAtMs = Date.now();
  private draining = false;

  constructor(
    @Inject(HEALTH_DEPENDENCY_CHECKER)
    private readonly checker: HealthDependencyChecker,
  ) {}

  // ...（中间省略 getLiveness / markDraining / isDraining 辅助方法，详见原文件第 76–89 行）

  beforeApplicationShutdown(): void {
    this.markDraining();
  }

  async checkReadiness(): Promise<ReadinessReport> {
    if (this.draining) {
      // 停机排空阶段直接拒收新流量，不伪造外部依赖为 "up"
      return {
        ready: false,
        status: "draining",
      };
    }
    // ...（其余并发探测与 safeRun 异常降级逻辑详见原文件第 104–138 行）
  }
}
```
配合 `main.ts` 的 `app.enableShutdownHooks()`，一旦容器编排平台下发 `SIGTERM`，NestJS 会先调用 `beforeApplicationShutdown()` 将 `draining` 置为 `true`，此时 `/health/ready` 立即返回 `503 Service Unavailable`（且通过可区分联合类型 `ReadinessReport` 仅返回 `status: "draining"`，绝不伪造外部依赖 `"up"`），让负载均衡停止派发新流量，保护在途订单审批安全收尾。

#### 3. 端到端验收夹具（`src/p4-acceptance.e2e.test.ts`）
```ts
const builder = Test.createTestingModule({
  imports: [AppModule],
})
  .overrideProvider(LOGGER_DESTINATION)
  .useValue(captureStream)
  .overrideProvider(LOGGER_LEVEL)
  .useValue("info");

if (options?.dependencyChecker !== undefined) {
  builder.overrideProvider(HEALTH_DEPENDENCY_CHECKER).useValue(options.dependencyChecker);
}
```
整套测试完整运行真实的 `AppModule`，仅替换日志落盘流与可选的健康探针边界，一次性验收 `L25–L31` 的全部 7 大架构支柱。

### `P4` 正式结项验收清单与命令
在仓库根目录依次执行以下验收命令，全部退出码为 `0` 即代表 **`P4` 正式验收通过（`ACCEPTED`）**：

```powershell
# 1. 校验本课两个独立 Demo（结构、any 红线、typecheck、test、start）
pnpm run verify:lesson -- L31

# 2. 校验 P4 Prisma Schema（全部表模型与 4 条复合索引）
$env:DATABASE_URL="postgresql://order_dev:order_dev_only@127.0.0.1:5433/order_workflow_db?schema=public"
pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 3. 执行 P4 严格类型检查与全部 7 套（共 32 条）自动化单元测试及端到端验收套件
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：在 `RequestIdMiddleware` 里用了 `AsyncLocalStorage.run()`，为什么后台异步队列（如 BullMQ Worker）里读 `getCurrentRequestId()` 却变成了 `"no-request-context"`？
- **根因解析**：`AsyncLocalStorage` 只能沿着当前请求进程内的 `Promise`/`async` 链路传递；而持久化消息队列的消费者是异步解耦执行的（甚至运行在另一台 Worker 机器上），早已脱离了原始 HTTP 请求的 `run()` 作用域。
- **一步步修复法**：
  1. 投递任务时把当前 `requestId` 显式写入任务载荷（如 `P4` 中 `OrderTimeoutJobData.requestId`）；
  2. 在 Worker 消费回调的最外层，用 `runWithRequestContext({ requestId: job.data.requestId, method: "JOB", path: job.name }, async () => { ... })` 重新包裹执行体，即可把 HTTP 与后台 Worker 的日志无缝串成同一条 `traceId`！

### Q2：为什么我给生产环境装了 `pino-pretty` 想让日志变彩色更好看，结果接口 QPS（Queries Per Second，每秒请求数）暴跌且日志平台检索失效？
- **根因解析**：`pino-pretty` 会把单行紧凑 JSON 格式化成带 ANSI 颜色控制符的多行文本，既消耗大量主线程/工作线程 CPU，又破坏了日志采集器（Filebeat/Fluent Bit）按行解析 JSON 字段的能力。
- **一步步修复法**：
  1. 生产环境永远直接让 Pino 输出原生单行 NDJSON 到 `stdout`；
  2. 只在本地开发终端通过管道临时美化查看：`pnpm run start | npx pino-pretty`。

### Q3：使用 `Test.createTestingModule().overrideProvider(MY_TOKEN).useValue(...)` 时，为什么发现覆写根本没生效，依然走了默认实现？
- **根因解析**：常见有两个原因：① `MY_TOKEN` 没有在对应 `@Module({ providers: [...] })` 中显式登记（比如只在构造函数里用 `@Optional() @Inject(MY_TOKEN)` 读过但没在模块注册过）；② 消费方写成了 `@Inject(SomeClass)` 而不是 `@Inject(MY_TOKEN)`，导致覆写的 Token 与实际注入的 Token 对不上。
- **一步步修复法**：
  1. 确保被覆写的 Token（例如 `P4` 中的 `LOGGER_DESTINATION`、`HEALTH_DEPENDENCY_CHECKER`）已经在对应 `@Module({ providers: [...] })` 中显式声明；
  2. 核对服务构造函数 `@Inject(...)` 与 `overrideProvider(...)` 传入的是**同一个 `Symbol` 引用**。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：线上生产环境的 PostgreSQL 数据库因为主从切换抖动了 8 秒，此时后端服务的 `/health/live` 和 `/health/ready` 分别应该返回什么状态码？如果把 `/health/live` 错写成返回 `503` 会造成什么后果？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`/health/live` 必须继续返回 **`200`**，`/health/ready` 返回 **`503 Service Unavailable`**。
- **原理解析**：数据库抖动期间 Node.js 进程本身依然存活健康，`/health/ready` 返回 `503` 会通知负载均衡暂时停止往该实例导流，等 8 秒后数据库恢复立刻自动恢复服务；若把 DB 检查错放进 `/health/live` 返回 `503`，容器调度器会误判所有后端实例假死并触发全集群强杀重启，冷启动瞬间大量重连会把刚恢复的数据库再次打垮。

</details>

**题 2**：以下关于生产环境日志规范的做法中，哪一项是**正确**的？
- A. 生产环境默认开启 `LOG_LEVEL=debug` 并启用 `pino-pretty`，方便随时肉眼翻看
- B. 在业务接口里手写 `console.log("login", req.body)` 排查登录问题
- C. 生产环境使用 Pino 输出单行 NDJSON，默认 `LOG_LEVEL=info`，在日志基础设施层统一配置 `redact` 脱敏 `password`/`authorization`/`cookie`/`token`/`phone`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**C**。
- **原理解析**：A 会造成严重 CPU/磁盘 I/O 开销并破坏日志平台解析；B 会直接把用户明文密码与非结构化文本打进日志；C 兼顾了高性能、可检索性与凭据防泄漏红线。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段追踪中间件代码在本地单人调试时完全正常，但上线高并发后出现大量日志 `traceId` 张冠李戴，请指出根因并写出修复代码：

```ts
let activeTraceId = "unknown";

export function setTraceId(id: string): void {
  activeTraceId = id;
}

export async function processOrder(orderId: string): Promise<void> {
  await fakeDbSave(orderId);
  logger.info({ traceId: activeTraceId, orderId }, "order saved");
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：`let activeTraceId` 是模块级共享变量。当请求 A 执行到 `await fakeDbSave()` 挂起等待 I/O 时，请求 B 进入并调用 `setTraceId("trace-B")` 覆盖了该变量；请求 A 恢复后打日志时，读到的就是被污染的 `"trace-B"`。
- **推荐修复写法**：使用 `node:async_hooks` 的 `AsyncLocalStorage` 隔离每次请求的异步上下文：
```ts
import { AsyncLocalStorage } from "node:async_hooks";

const traceAls = new AsyncLocalStorage<{ readonly traceId: string }>();

export function runWithTrace<T>(traceId: string, fn: () => T): T {
  return traceAls.run({ traceId }, fn);
}

export async function processOrder(orderId: string): Promise<void> {
  await fakeDbSave(orderId);
  const traceId = traceAls.getStore()?.traceId ?? "no-trace-context";
  logger.info({ traceId, orderId }, "order saved");
}
```

</details>

**题 4**：下面是一位同事为 `P4` 写的“订单审批端到端验收测试”，请指出其中最严重的测试架构缺陷：

```ts
const moduleRef = await Test.createTestingModule({
  imports: [AppModule],
})
  .overrideProvider(OrdersService)
  .useValue({
    approveOrder: async () => ({ id: "ord_1", status: "APPROVED" }),
  })
  .compile();
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：把核心领域服务 `OrdersService` 整个 Mock 掉了！这样测试虽然跑出了 HTTP 200，但真正最容易出事故的 ABAC 金额分层、SoD 禁止自审、乐观锁版本号 CAS、库存核销事务和审计哈希链**一行都没执行**，属于典型的“刷绿型伪集成测试”。
- **正确做法**：保留 `AppModule` 里的真实 `OrdersService`、Guard、Pipe、Repository 与 AuditService，只对最外围基础设施边界（如 `LOGGER_DESTINATION`、`HEALTH_DEPENDENCY_CHECKER`）使用 `overrideProvider`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请为 `P4` 的 `ResponseEnvelopeInterceptor`（`src/common/interceptors/response-envelope.interceptor.ts`）设计“慢请求自动升级告警”逻辑：
- **需求**：当某次 HTTP 请求的 `durationMs > 500` 时，不再打 `info` 日志，而是自动调用 `this.logger?.warn(...)`，在结构化字段中增加 `slowRequest: true`，并将日志消息改为 `"HTTP 慢请求告警"`；当 `durationMs <= 500` 时保持原有 `info` 日志不变。
- 请写出改造后的核心片段以及一条验收断言思路。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `ResponseEnvelopeInterceptor` 中抽取常量 `SLOW_REQUEST_THRESHOLD_MS = 500`；
  2. 计算完 `durationMs` 后判断 `durationMs > SLOW_REQUEST_THRESHOLD_MS`，分支调用 `warn` 或 `info`；
  3. 编写单元测试时，把阈值通过可选配置 Token 注入或在测试中模拟超过阈值的耗时，断言捕获的 Pino 日志中 `level === 40`（warn）且 `slowRequest === true`。
- **参考实现**：
```ts
const SLOW_REQUEST_THRESHOLD_MS = 500;

const logPayload = {
  event: "http.request.completed",
  statusCode: reply.statusCode ?? 200,
  durationMs,
  ...(durationMs > SLOW_REQUEST_THRESHOLD_MS ? { slowRequest: true } : {}),
};

if (durationMs > SLOW_REQUEST_THRESHOLD_MS) {
  this.logger?.warn(logPayload, "HTTP 慢请求告警");
} else {
  this.logger?.info(logPayload, "HTTP 请求处理完成");
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **生产日志必结构化**：告别裸 `console.log`，用 Pino 输出单行 NDJSON，配合 `LOG_LEVEL` 控制生产噪声。
2. **脱敏红线锁进基础设施**：在 Pino `redact` 中统一封杀 `password`/`authorization`/`cookie`/`token`/`phone`，并用自动化测试永久守卫。
3. **`AsyncLocalStorage` 取代全局变量**：并发异步链路绝不用模块变量存请求态，用 `ALS` + Pino `mixin` 零传参自动透传 `traceId`。
4. **双健康探针严守边界**：`/health/live` 只检进程存活（绝不连外部依赖防重启雪崩）；`/health/ready` 检测依赖与停机 `draining`（异常返 `503` 摘流）。
5. **验收测试只替边界不替核心**：用 `Test.createTestingModule().overrideProvider()` 替换最外围边界依赖，端到端真实跑通全套业务与安全链路。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **可观测性（Observability）** | 靠日志、指标、追踪三大信号，不用上机猜谜就能看透线上故障的能力 |
| **结构化日志与 NDJSON** | 每条日志一行标准 JSON，方便机器按字段秒级检索与告警 |
| **Pino 日志器** | Node.js/Fastify 生态超低开销的 JSON 结构化日志引擎 |
| **日志级别（Log Level）** | `debug`/`info`/`warn`/`error`/`fatal` 分级开关，生产默认 `info` |
| **日志脱敏（Log Redaction）** | 日志写出前自动把密码、Token、手机号替换为 `"[REDACTED]"` |
| **异步本地存储（`AsyncLocalStorage`）** | Node.js 原生异步上下文容器，并发下自动隔离并传递当前请求数据 |
| **追踪编号（`traceId`）** | 串联一次请求跨所有切面与服务日志的唯一关联编号 |
| **存活探针（`/health/live`）** | 只检进程是否卡死的心跳接口，严禁依赖外部数据库或 Redis |
| **就绪探针（`/health/ready`）** | 检测核心依赖与停机状态的接口，未就绪返 `503` 通知网关摘流 |
| **优雅排空（Graceful Draining）** | 收到 `SIGTERM` 先切就绪探针为 `503` 拒新流，等在途请求结束后再退出 |
| **测试依赖覆写（`overrideProvider`）** | NestJS 测试模块按 Token 精准替换外围依赖替身的机制 |

### 本课 AI 辅助学习/开发守则（成长期 Stage 2 收官）
- **推荐这样用 AI（绿灯）**：在每个大型模块或项目结项前，把你的架构清单和关键文件列表交给 AI，让它扮演“上线前架构验收审查官（Pre-Launch Reviewer）”帮你做查漏补缺：
  > “这是我完成的 NestJS 订单审批后端 `P4` 的模块结构与验收测试清单：`[粘贴清单]`。请按企业上线前红线检查：1) 是否存在日志明文打印敏感请求头/请求体的风险；2) `/health/live` 与 `/health/ready` 是否存在混淆；3) 集成测试是否漏掉了关键边界（如 503 降级、优雅停机、并发冲突）。请按严重级别列出改进建议，由我逐条核实。”
- **本课严禁这样用 AI（红灯）**：
  - ❌ 为了让测试快速变绿，让 AI 用 `overrideProvider` 把核心 Service 或 Guard 全部 Mock 掉制造“伪验收”；
  - ❌ 直接复制 AI 生成的 `logger.info({ req, res })` 序列化整个原始 HTTP 请求对象，导致 `Authorization` 与 `Cookie` 全量泄漏。

### Phase 4 收官寄语 & 下节预告
恭喜你！至此你已经完整通关了 **Phase 4（L25–L31）**，亲手交付了企业级 NestJS 后端项目 **`P4`（订单流转与多级审批系统）**，拿下了 IoC/DI、5 大请求切面、RBAC/ABAC 与防篡改审计、事务与防超卖锁、缓存与异步队列、SQL 索引与键集分页、以及可观测性与云原生健康探针的全部硬核功力！

从下一课开始，我们将正式迈入 **Phase 5：中大型复杂业务全栈架构与 Monorepo 工程化（L32–L37）**，开启旗舰全栈多租户 SaaS 项目 **`P5`（TeamFlow 研发协作与工单流转平台）**。当一个真实团队同时维护前端 React 工作台、后端 NestJS API 与共享类型契约时，为什么“前端手抄一份接口类型、后端改个字段上线就白屏”会成为日常噩梦？下一课 **`L32`：pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包**，带你从零搭起真正的前后端契约联动骨架！
