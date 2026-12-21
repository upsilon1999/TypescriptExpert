# `L36`：并发冲突、幂等性设计与实时协同（SSE）

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L19](../../phase-03-backend-foundations/L19-http-and-node-network-layer/02-lesson.md)、[L28](../../phase-04-enterprise-nestjs/L28-transactions-isolation-and-locks/02-lesson.md)、[L33](../L33-lightweight-ddd-and-fsm/02-lesson.md)、[L34](../L34-multi-tenant-saas-isolation/02-lesson.md)、[L35](../L35-openapi-sdk-and-contract-evolution/02-lesson.md) | **关联 Demo**：`demos/L36-D01-idempotency-and-optimistic-lock`、`demos/L36-D02-sse-realtime-and-reconnect` | **关联项目**：`projects/p5-teamflow-saas`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清“前端按钮防抖”与“后端 `Idempotency-Key` 幂等防线”的本质区别，并能设计具备**租户作用域、载荷指纹、在途拦截与 TTL 过期**的完整幂等机制
- [ ] 能用 HTTP 标准头 `ETag` 与 `If-Match`（配合可选 `expectedVersion`）把数据库乐观锁延伸到全栈接口层，拦截并发覆盖并向前端返回 `409 VERSION_CONFLICT` 冲突引导
- [ ] 能手写与解析标准 `text/event-stream`（SSE）协议帧、心跳保活注释与 `Last-Event-ID` 断线补发，并保证多租户实时广播零串台
- [ ] 能在不破坏 `L35` OpenAPI 向后兼容门禁的前提下，将幂等防护、乐观锁与 SSE 看板实时同步完整落地到 `projects/p5-teamflow-saas` 并通过 `verify:p5`

### 课前 1 分钟环境检查
在项目根目录打开终端，确认前序 `P5` 工程基线健康：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设你把 `TeamFlow` 上线给 5 家企业客户试用了，第一周就连续爆出三起让客户抓狂的线上事故：

1. **幽灵双倍工单**：产品经理在地铁里点击“创建工单”，请求发到后端其实已经落库，但列车进隧道导致响应超时，客户端自动重试一次——看板上瞬间多出两张一模一样的工单（如果这是支付或审批系统，就是扣两遍钱！）。
2. **同事心血凭空消失**：上午 10:00，Alice 和 Bob 同时打开工单 `TF-0001`（此时版本 `v1`）。10:01 Alice 把它推到“进行中（`v2`）”；10:02 Bob 没刷新页面就点了保存，后端直接覆盖写入——Alice 刚才的进度悄无声息蒸发了，谁也没收到任何提示！
3. **不按 F5 就看不见变化**：团队开站会过看板，主讲人把 5 张工单拖到“已完成”，参会同事的屏幕纹丝不动，大家只能一边开会一边狂按浏览器刷新键；有同事随手加了个“全局广播推送”，结果 B 公司在 DevTools 里居然看到了 A 公司的机密工单标题！

今天这节课，我们就把这三大中大型多人协作 SaaS 的经典难题——**重复提交（幂等性）、并发覆盖（乐观锁）、实时同步（多租户 SSE）**——一次性从协议底层到 `P5` 全栈代码彻底打通。

---

## 3. 核心概念精讲

### 3.1 为什么“把按钮置灰”防不住重复建单？

很多同学第一反应是：“用户手抖连点两次？那我点击后把提交按钮设成 `disabled={isSubmitting}` 不就行了吗？”

**前端置灰只能防“同一个浏览器窗口里的手抖”，绝对防不住网络不可靠！** 在真实互联网里，HTTP 请求要穿越手机基站、运营商、负载均衡、Nginx 网关才到达你的后端：

1. 请求顺利到达后端并成功插入数据库；
2. 后端刚把 `201 Created` 响应发出去，用户在电梯里断网了（或 Nginx 报了 `504 Gateway Timeout`）；
3. 浏览器/App 根本不知道后端到底成没成功，于是用户重试（或 HTTP 客户端自动重试）——第二条一模一样的请求再次到达后端，结果数据库多出一笔重复记录。

### 3.2 `Idempotency-Key` 幂等防线：四重护栏缺一不可

> **新术语解释**：**幂等键（`Idempotency-Key`）** —— 客户端为“同一次业务提交意图”生成的唯一凭证号（如 UUID），放在 HTTP 请求头里随请求发送；无论同一意图因网络超时重试多少次，服务端看到相同的幂等键就直接重放首次结果，绝不重复落库。
> **新术语解释**：**请求载荷指纹（Payload Fingerprint）** —— 对请求体内容计算出的确定性哈希摘要（例如 SHA-256），用来检验“带着相同幂等键重试的请求，内容到底是不是同一份”。

**生活化类比**：就像点外卖付款时手机突然断网，你不知道饭店有没有接到单。如果每份下单意图都自带一张唯一的“取餐凭证号”，你拿着同一张凭证号再问一次，饭店查到这张凭证号已经炒好出餐了，就直接把原来那份单号递给你，绝不会重炒第二份；如果你拿着旧凭证号却想点另一道完全不同的菜，饭店核对菜名（载荷指纹）不一致，就会立刻拒绝（`422`）。

> **类比边界提醒**：现实中的纸质凭证可以放进抽屉留存好几个月，但服务端不能把幂等键永久存进内存或数据库——必须为每条幂等记录设置**有限 TTL（如 24 小时）**定期过期清理，并且只缓存确定性响应（**严禁缓存 5xx 临时故障**，否则短暂数据库抖动会让该幂等键在 24 小时内永远报错）。

一个生产可用的 `Idempotency-Key` 架构必须同时具备 **4 个关键设计**：
1. **租户+接口复合作用域键**：键名不能裸存 `idempotencyKey`，必须是 `(workspaceSlug, method, path, idempotencyKey)`。这样即使 A 公司和 B 公司碰巧撞了同一个键，也绝不会跨租户串味。
2. **请求载荷指纹比对**：首次请求存入 `sha256(stableSerialize(body))`。重试时如果键相同但内容变了，立刻返回 **`422 Unprocessable Entity`**（防止前端复用旧 UUID 提交新表单导致“张冠李戴”）。
3. **在途并发占位（`in_progress`）**：如果两次相同请求在 5 毫秒内同时撞到服务端，第一条刚落盘占位为 `in_progress` 还没执行完，第二条看到 `in_progress` 立刻返回 **`409 Conflict`**（提示“正在处理中，请稍候”），避免双穿透写两笔。
4. **重放标记与有限 TTL**：已完成请求缓存结果并返回 `x-idempotent-replayed: true` 告知调用方这是重放结果；超过 TTL 自动失效释放空间。

### 3.3 端到端乐观锁：`ETag` + `If-Match` 终结“丢失更新”

在 `L28` 我们学过数据库层的乐观锁 `version`（`UPDATE ... WHERE id = ? AND version = ?`），今天我们要把它真正打通到 **HTTP 协议层 + 前端 UI 层**！

> **新术语解释**：**丢失更新（Lost Update）** —— 两个用户同时读到同一旧版本数据并先后修改保存，后保存的人在不知情的情况下把先保存者的修改静默覆盖掉的并发事故。
> **新术语解释**：**实体标签与条件请求（`ETag` & `If-Match`）** —— HTTP 标准乐观锁头：服务端响应工单时附带 `ETag: "v1"` 标明当前版本号；前端发起变更时在请求头带上 `If-Match: "v1"`（或在请求体带可选 `expectedVersion: 1`），告诉服务端“只有当前还是 v1 时才帮我改，否则请拦住我”。

**生活化类比**：**幂等键**防的是“**同一个人**把同一封信寄了两次”（重放同一结果）；**乐观锁**防的是“**两个人**基于同一张旧图纸各自修改，后交卷的人把前一个人的心血悄悄覆盖掉”（后交卷者收到 `409` 警告，先看最新图纸再决定如何处理）。

```mermaid
sequenceDiagram
  autonumber
  participant Alice as Alice 浏览器 (v1)
  participant Bob as Bob 浏览器 (v1)
  participant API as TeamFlow API (幂等 + 乐观锁)

  Note over Alice,API: 场景 A：弱网重试 Idempotency-Key
  Alice->>API: POST /api/v1/tasks (Idempotency-Key: k1)
  API-->>Alice: 201 Created, ETag: "v1" (响应丢在隧道里)
  Alice->>API: 重试 POST /api/v1/tasks (Idempotency-Key: k1, 同载荷)
  API-->>Alice: 201 Created, x-idempotent-replayed: true (同一工单，零重复)

  Note over Alice,API: 场景 B：多人并发编辑 ETag / If-Match
  Alice->>API: POST /transitions (If-Match: "v1", START_WORK)
  API-->>Alice: 200 OK, ETag: "v2" (状态变为 in_progress)
  Bob->>API: POST /transitions (If-Match: "v1", START_WORK)
  API-->>Bob: 409 Conflict (TEAMFLOW_VERSION_CONFLICT)
  Note over Bob: 前端弹出“该工单已被同事更新，请刷新后重试”横幅
```

> **类比边界提醒**：当 `POST /api/v1/tasks/{taskId}/transitions` 同时面对网络重试和多人并发时，**幂等键与乐观锁应叠加使用**：外层 `Idempotency-Key` 保证 Alice 自己的网络重试拿回首次的 `200 OK`（不会误报 `409`），内层 `If-Match` 保证 Bob 拿着过期的 `"v1"` 一定被拦在 `409`。

### 3.4 实时协同选型与 SSE 协议剖析

> **新术语解释**：**服务端推送事件（Server-Sent Events, SSE）** —— 基于标准 HTTP 长连接的单向实时推流协议（响应头 `Content-Type: text/event-stream`），服务端可以源源不断向浏览器推送纯文本事件，浏览器原生 `EventSource` 自动解析与断线重连。
> **新术语解释**：**长轮询与 WebSocket（Long Polling / WebSocket）** —— 另外两种常见实时通信方案：长轮询靠客户端反复发 HTTP 请求并由服务端挂起等待新数据；WebSocket 是独立于 HTTP 的全双工双向二进制/文本通道。

很多新手一听“实时更新”就条件反射要上 WebSocket，其实中大型团队做技术选型看的是**通信方向与工程成本**：

| 维度 | 短轮询（定时 `setInterval`） | 长轮询（Long Polling） | **SSE（Server-Sent Events）** | WebSocket |
| :--- | :--- | :--- | :--- | :--- |
| **通信方向** | 客户端主动拉取 | 客户端挂起拉取 | **服务端 → 客户端单向推流** | 双向全双工 |
| **底层协议** | 普通 HTTP | 普通 HTTP | **标准 HTTP/1.1 或 HTTP/2** | 独立 `ws://` / `wss://` 协议升级 |
| **断线重连与续传** | 自己写 | 自己写 | **原生支持重连 + `Last-Event-ID`** | 需自己写心跳、重连、补发 |
| **典型适用场景** | 极低频状态检查 | 兼容极老旧代理 | **看板状态同步、系统通知、AI 流式打字机** | 多人实时对战游戏、音视频信令、高频协作白板 |

TeamFlow 的研发看板完美契合 **SSE**：写操作走标准 REST + `Idempotency-Key` + `If-Match`，状态变更广播走单向 SSE！

再来看 SSE 的协议帧长什么样——它极度简洁，就是纯文本，**每条事件由若干行 `字段: 值` 组成，并以一个空行（即双换行 `\n\n`）作为结束边界**：

```text
: keep-alive

id: 1
event: task.created
data: {"eventId":"1","eventType":"task.created","workspaceSlug":"acme-eng",...}
retry: 3000

```

这里面藏着 3 个生产必备机制：
- **心跳保活帧（SSE Heartbeat）**：以冒号 `:` 开头的注释行（`: keep-alive\n\n`）。浏览器原生忽略它，但每 15–30 秒发一次能防止 Nginx / 云负载均衡把“安静的长连接”当作空闲连接掐断。
- **断点续传事件编号（`Last-Event-ID`）**：每条事件带单调递增的 `id: 1`、`id: 2`。一旦用户断网重连，浏览器会自动在请求头带上 `Last-Event-ID: 1`。
- **环形事件缓冲区（Ring Buffer）**：服务端按 `workspaceSlug` 各自维护一个固定容量（例如最近 100 条）的历史事件队列。收到 `Last-Event-ID: 1` 时，只把**该租户内 `seq > 1`** 的遗漏帧按序补发出去，既不丢消息也不撑爆内存。

```mermaid
sequenceDiagram
  autonumber
  participant Web as Acme 前端看板
  participant SSE as GET /api/v1/events/tasks (租户隔离)
  participant Broker as TaskSseBroker (按租户环形缓冲)

  Web->>SSE: 建立订阅 (已鉴权 workspace=acme-eng)
  SSE-->>Web: : keep-alive\n\n (心跳保活)
  Broker-->>SSE: 发布 id=1 (task.created, v1)
  SSE-->>Web: id: 1 / event: task.created / data: ...
  Note over Web: 网络闪断！期间同事触发 id=2 (v2) 与 id=3 (v3)
  Web->>SSE: 指数退避重连，携带 Last-Event-ID: 1
  SSE->>Broker: 查询 acme-eng 历史缓冲 (seq > 1)
  Broker-->>SSE: 返回 id=2, id=3（绝不含 beta-labs 事件）
  SSE-->>Web: 补发 id=2 与 id=3，看板无感追平到 v3
```

### 3.5 前端看板自愈：版本幂等合并与指数退避重连

> **新术语解释**：**指数退避重连（Exponential Backoff Reconnect）** —— 连接意外断开后，客户端不立刻死循环狂连服务端，而是按 `1s → 2s → 4s → 8s...` 翻倍拉长等待间隔并封顶（如 30 秒），避免后端刚重启恢复就被成千上万个客户端同时涌入的“重连风暴”再次打垮。

同时，前端合并 SSE 事件时必须遵守一条铁律：**永远比较版本号（`incoming.task.version > local.version`）才覆盖本地状态**。这样就算网络重连导致某条旧事件重复到达或乱序到达，看板卡片也绝不会从 `v3` 倒退回 `v1`！

---

## 4. 最小化独立 Demo 演练

> 我们把本课最核心的两大机制拆成两个零外部依赖的最小化独立 Demo，你可以一键运行并亲手把保护代码“改坏”，直观看到它们挡住了什么线上灾难。

### 4.1 Demo 1：`Idempotency-Key` 幂等防重发与 `ETag`/`If-Match` 乐观锁实验室

- **所在目录**：`demos/L36-D01-idempotency-and-optimistic-lock/`
- **本 Demo 只讲透一件事**：同屏对比无幂等重发双倍建单 vs `Idempotency-Key`（重放 / 异参 `422` / 在途 `409`），以及无锁覆盖 vs `ETag`/`If-Match` 乐观锁 `409` 冲突提示。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run typecheck
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run test
pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：弱网重试 — 无幂等键 vs Idempotency-Key ===
[反例] 无幂等键重发 2 次 -> 创建了 2 张重复工单: TF-0001, TF-0002
[正解] 首次创建: TF-0003 (replayed=false)
[正解] 同键重放: TF-0003 (replayed=true, ID完全一致=true)
[防误用] 同键异参 -> HTTP 422 IDEMPOTENCY_PAYLOAD_MISMATCH

=== 实验 2：多人并发编辑 — 无锁覆盖 vs ETag/If-Match 乐观锁 ===
[Alice 提交] If-Match="v1" -> HTTP 200, 新状态=in_progress, 新 ETag="v2"
[Bob 并发提交] If-Match="v1" -> HTTP 409 VERSION_CONFLICT, 服务端最新状态=in_progress ("v2")
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L36-D01-idempotency-and-optimistic-lock/src/index.ts`：

```ts
  /** 正解：租户作用域 + 请求体指纹 + 状态机 + TTL 幂等创建 */
  public createTaskIdempotent(
    workspaceSlug: string,
    idempotencyKey: string,
    title: string,
    nowMs = Date.now(),
    ttlMs = 24 * 60 * 60 * 1000,
  ): CreateResult {
    const scopedKey = `${workspaceSlug}:POST:/api/v1/tasks:${idempotencyKey}`;
    const payloadHash = hashPayload({ title });
    const existing = this.idempotencyStore.get(scopedKey);

    if (existing !== undefined && existing.expiresAtMs > nowMs) {
      if (existing.payloadHash !== payloadHash) {
        return {
          status: 422,
          code: "IDEMPOTENCY_PAYLOAD_MISMATCH",
          message: `幂等键 "${idempotencyKey}" 已被用于不同请求体，拒绝复用`,
        };
      }
      if (existing.state === "in_progress") {
        return {
          status: 409,
          code: "IDEMPOTENCY_IN_PROGRESS",
          message: `幂等键 "${idempotencyKey}" 正在处理中，请稍后重试`,
        };
      }
      return { status: 201, replayed: true, task: existing.task };
    }

    this.idempotencyStore.set(scopedKey, { state: "in_progress", payloadHash, expiresAtMs: nowMs + ttlMs });
    const task = this.createTaskUnsafe(workspaceSlug, title);
    this.idempotencyStore.set(scopedKey, { state: "completed", payloadHash, expiresAtMs: nowMs + ttlMs, task });
    return { status: 201, replayed: false, task };
  }
```

- **第 52–54 行**：把 `workspaceSlug`、方法、路径与 `idempotencyKey` 拼成复合键，并计算请求体 SHA-256 指纹。
- **第 56–72 行**：命中未过期记录时，先拦异参（`422`），再拦在途并发（`409`），最后安全重放历史结果（`replayed: true`）。
- **第 101–108 行**的 `updateStatusWithIfMatch` 则比对 `current.etag !== ifMatch`，不匹配时立刻返回 `409 VERSION_CONFLICT` 并附带服务端最新快照 `latest`，让前端提示用户刷新。

#### 第 3 步：动手改错实验（Break-It Lab）
1. **实验 A（跳过载荷指纹校验）**：打开 `demos/L36-D01-idempotency-and-optimistic-lock/src/index.ts`，注释掉第 57–63 行的 `if (existing.payloadHash !== payloadHash) { ... }`，运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l36-d01-idempotency-and-optimistic-lock run test
   ```
   你会看到真实报错：
   ```text
   FAIL  src/index.test.ts > L36-D01 Idempotency-Key 与 ETag/If-Match 乐观锁实验 > 同键同参精准重放同一工单，同键异参返回 422 防止张冠李戴
   AssertionError: expected 201 to be 422 // Object.is equality
   ```
   **启示**：缺了指纹校验，拿旧键提交新标题居然静默返回 `201` 并把旧工单塞回给用户！还原代码继续实验 B。
2. **实验 B（关闭 `If-Match` 乐观锁）**：注释掉第 104–106 行的 `if (current.etag !== ifMatch) { ... }`（加一行 `void ifMatch;` 避免未用参数报错），再跑 `test`：
   ```text
   FAIL  src/index.test.ts > L36-D01 Idempotency-Key 与 ETag/If-Match 乐观锁实验 > 两人基于旧 ETag 并发修改时，后者触发 409 VERSION_CONFLICT 并获知最新快照
   AssertionError: expected 200 to be 409 // Object.is equality
   ```
   **启示**：Bob 的旧版本提交直接返回 `200` 静默覆盖了 Alice 的修改（Lost Update）。实验完毕请还原代码并重跑 `test` 确认全绿。

---

### 4.2 Demo 2：SSE 协议帧、多租户隔离与 `Last-Event-ID` 断线补发实验室

- **所在目录**：`demos/L36-D02-sse-realtime-and-reconnect/`
- **本 Demo 只讲透一件事**：手写并解析标准 `text/event-stream` 帧与心跳注释，验证多租户零串台广播以及携带 `Last-Event-ID` 断线补发 + 前端版本去重。

#### 第 1 步：先运行看效果
```powershell
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run typecheck
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run test
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run start
```

**预期输出：**

```text
=== 实验 1：标准 SSE 协议帧与多租户零串台广播 ===
[Acme 收到事件数] 1, 最新ID=1, 状态=todo
[Beta 收到事件数] 0（多租户严格隔离）

=== 实验 2：客户端断线 2 条事件后携带 Last-Event-ID 重连自动补发 ===
[携带 Last-Event-ID=1 重连] 补发事件数=2, 最终版本=v3
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L36-D02-sse-realtime-and-reconnect/src/index.ts` 第 17–26 行与第 69–98 行：

```ts
/** 将结构化业务事件编码为标准 HTTP text/event-stream 协议帧（必须以 \n\n 结尾） */
export function formatSseFrame(id: string, event: string, data: BoardEventPayload, retryMs?: number): string {
  const lines = [`id: ${id}`, `event: ${event}`, `data: ${JSON.stringify(data)}`];
  if (retryMs !== undefined) lines.push(`retry: ${retryMs}`);
  return `${lines.join("\n")}\n\n`;
}

/** 心跳保活注释帧：冒号开头，浏览器 EventSource 自动忽略但可防止代理网关断开空闲连接 */
export function formatSseHeartbeat(): string {
  return ": keep-alive\n\n";
}
```

- **第 20 行**：结尾的 `\n\n` 是 SSE 协议强制要求的消息分隔符。
- **第 76–79 行**：`publish` 广播前先判断 `if (sub.workspaceSlug !== payload.workspaceSlug) continue;`，确保跨租户绝对零泄露。
- **第 84–92 行**：`subscribe` 收到 `lastEventId` 后，从环形缓冲区中只过滤出“同一租户且 `item.seq > parsedLastSeq`”的遗漏帧先行补发。

#### 第 3 步：动手改错实验（Break-It Lab）
1. **实验 A（漏写帧尾双换行 `\n\n`）**：将 `demos/L36-D02-sse-realtime-and-reconnect/src/index.ts` 第 20 行的 ``\n\n`` 改成单换行 ``\n``，运行 `test`：
   ```text
   FAIL  src/index.test.ts > L36-D02 SSE 协议帧、多租户隔离与 Last-Event-ID 断线补发 > 断线重连携带 Last-Event-ID 按序补发遗漏事件，且前端版本合并免疫乱序回退
   SyntaxError: Unexpected non-whitespace character after JSON at position 83 (line 2 column 1)
   ```
   **启示**：缺少空行边界会让连续发出的两条 SSE 帧粘连成一块，两段 JSON 拼在一起直接引发解析崩溃！还原后继续实验 B。
2. **实验 B（删掉租户广播过滤）**：删掉第 77 行的 `if (sub.workspaceSlug !== payload.workspaceSlug) continue;`，再跑 `test`：
   ```text
   FAIL  src/index.test.ts > L36-D02 SSE 协议帧、多租户隔离与 Last-Event-ID 断线补发 > 多租户 SSE 广播严格隔离，beta-labs 绝不会收到 acme-eng 的事件
   AssertionError: expected [ { id: '1', …(2) } ] to have a length of +0 but got 1
   ```
   **启示**：`beta-labs` 瞬间收到了 `acme-eng` 的工单更新，坐实跨租户泄密。实验完毕请还原代码并重跑 `pnpm run verify:lesson -- L36` 确认 2 个 Demo 全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **生产环境里的幂等表该存在哪里？为什么内存 `Map` 只适合单机教学？**
   - 在多副本 Kubernetes/容器集群中，用户的重试请求很可能被负载均衡分发到另一台实例。因此生产环境必须把 `IdempotencyStore` 放在共享存储中：
     - **强一致金融/工单场景**：用 PostgreSQL 建一张 `idempotency_keys` 表，给 `(workspace_slug, method, path, key)` 加**联合唯一索引**，利用数据库事务原子 `INSERT ... ON CONFLICT DO NOTHING` 实现零竞态占坑；
     - **高吞吐场景**：用 Redis `SET scopedKey in_progress NX EX 86400` 原子占坑，执行完毕覆盖写入序列化响应。
   - **键序无关序列化（Canonical JSON）**：客户端不同库序列化 `{ a: 1, b: 2 }` 和 `{ b: 2, a: 1 }` 顺序可能不同，因此 `P5` 的 `computePayloadFingerprint` 先按 key 排序再算 SHA-256，防止误报 `422`。
2. **SSE 在生产反向代理（Nginx）与 HTTP/1.1 下的两大隐藏陷阱**：
   - **代理缓冲导致推流卡死**：Nginx 默认会先把上游响应攒够 4KB 再发给浏览器，导致 SSE 迟迟收不到消息。后端响应头必须显式带上 `X-Accel-Buffering: no` 与 `Cache-Control: no-cache`。
   - **HTTP/1.1 同域 6 连接上限**：浏览器在 HTTP/1.1 下对同一域名最多保持 6 个并发 TCP 连接，用户开 6 个标签页就会把连接池占满导致普通 API 卡死。生产环境应开启 **HTTP/2**（多路复用，单 TCP 连接轻松承载上百条流），或利用 `BroadcastChannel` 让同浏览器多个标签页共享一条 SSE 连接。
   - **多实例集群广播**：单机 `TaskSseBroker` 只覆盖当前进程内的连接；横向扩容到多台 API 实例后，只需把 `publish` 改为写入 **Redis Streams**（天然自带递增消息 ID 与历史回放），各台 API 实例订阅对应租户流即可无缝平滑演进。

---

## 6. 实战项目集成（`projects/p5-teamflow-saas/`）

本课严格遵守 `L35` 立下的 **API 向后兼容演进规则**：对既有 `/api/v1/tasks/{taskId}/transitions` 只新增**可选**入参 `expectedVersion`，并新增全新实时端点 `GET /api/v1/events/tasks`（经 `diffOpenApiCompatibility` 验证为 **0 条破坏性变更**），随后同步更新前端生成产物指纹至 `17e04a0e35300c5a`。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `packages/shared-contracts/src/error-codes.ts` & `error-i18n.ts` | 新增 `IDEMPOTENCY_KEY_CONFLICT` 与 `IDEMPOTENCY_IN_PROGRESS` 稳定错误码及中英文友好文案 |
| `修改` | `packages/shared-contracts/src/task-contract.ts` | 为 `TransitionTaskInputSchema` 向后兼容新增可选 `expectedVersion`，新增 `formatTaskEtag` / `parseIfMatchVersion` |
| `新增` | `packages/shared-contracts/src/realtime-contract.ts` | 纯 TS（零 `node:*`）定义 `TaskRealtimeEventSchema` 与 SSE 帧编解码/心跳工具 |
| `修改` | `packages/shared-contracts/src/api-contract.ts` & `index.ts` & `index.test.ts` | 向后兼容扩展 OpenAPI 3.1 规范（补充 `expectedVersion` 与 `GET /api/v1/events/tasks`）并补全契约单测 |
| `新增` | `apps/api/src/concurrency/idempotency-store.ts` | 多租户作用域 `IdempotencyStore`（稳定 JSON SHA-256 指纹、在途 `409`、异参 `422`、TTL 过期与 5xx 不缓存） |
| `新增` | `apps/api/src/realtime/task-sse-broker.ts` | 按 `workspaceSlug` 独立维护环形事件缓冲区的 `TaskSseBroker`，支持 `Last-Event-ID` 补发 |
| `修改` | `apps/api/src/task-catalog.service.ts` | 落地 `expectedVersion` 乐观锁 `409 VERSION_CONFLICT` 校验；创建/流转成功后自动向 `TaskSseBroker` 推送事件 |
| `修改` | `apps/api/src/openapi/teamflow-http-router.ts` & `index.ts` | 接入 `Idempotency-Key`、`If-Match`、`ETag`、`x-idempotent-replayed` 与 `GET /api/v1/events/tasks` SSE 端点 |
| `新增` | `apps/api/src/concurrency/concurrency-and-sse.test.ts` | 4 套端到端并发与实时测试（重放/异参/跨租户/TTL、在途 `409`、乐观锁 `409`、SSE 隔离与 `Last-Event-ID` 补发） |
| `修改` | `apps/web/src/sdk/generated-api-types.ts` & `teamflow-api-client.ts` & `.test.ts` | 同步最新 OpenAPI 指纹 `17e04a0e35300c5a`，支持透传 `Idempotency-Key`/`If-Match` 请求头并解析 `etag` 与重放标记 |
| `新增` | `apps/web/src/realtime/task-board-sync.ts` & `.test.ts` | 实现前端看板版本幂等合并、`TaskBoardRealtimeSync` 断线指数退避重连与 `409 VERSION_CONFLICT` 冲突横幅 |
| `修改` | `apps/web/src/index.ts` & `projects/p5-teamflow-saas/AGENTS.md` | 导出前端实时同步模块；追加第 5 节并发幂等与 SSE 实时协同架构红线 |

### 关键实现解析

**1. 乐观锁 + 实时事件发布闭环（`apps/api/src/task-catalog.service.ts`）**
在 `transitionTask` 中，领域实体变更前先核对 `expectedVersion`，冲突即刻返回标准 `409 VERSION_CONFLICT`；变更落库后拉取 `L33` 预留的领域事件并推送给 `TaskSseBroker`，彻底解耦领域层与网络推流：

```ts
    if (
      parsed.data.expectedVersion !== undefined &&
      entity.version !== parsed.data.expectedVersion
    ) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/version-conflict",
          title: "工单版本冲突（乐观锁拦截）",
          status: 409,
          detail: `期望版本 v${parsed.data.expectedVersion}，但工单 "${taskId}" 当前最新已为 v${entity.version}，请刷新后再试`,
          code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
        }),
      };
    }
```

**2. 前端看板版本幂等合并与断线重连（`apps/web/src/realtime/task-board-sync.ts`）**
每当收到一条 SSE 帧，`applyRealtimeTaskEvent` 严格比对 `event.task.version <= existing.version` 才决定是否忽略；连接意外中断时，`planNextReconnect()` 自动附带上次成功消费的 `Last-Event-ID` 并计算 `1s → 2s → 4s...` 封顶 30 秒的退避延迟。

### 项目级验收命令
在仓库根目录运行 `P5` 全套自动化验收门禁：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

预期结果：Monorepo 架构边界检查通过（`shared-contracts` 依然保持零 `node:*` 污染），3 个子包 `tsc --noEmit` 零报错，9 套测试文件共 **39 条 Vitest 单元测试**全部通过（`shared-contracts` 10 条 + `apps/api` 18 条 + `apps/web` 11 条）。

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：客户端重试 `POST /api/v1/tasks` 时，为什么后端报 `422 TEAMFLOW_IDEMPOTENCY_KEY_CONFLICT`？
- **根因解析**：服务端发现你发送的 `Idempotency-Key` 与上一次相同，但请求体内容（例如 `title` 或 `priority`）变了。常见原因是前端在表单组件挂载时只生成了一次 UUID，用户第一次提交后改了标题又点提交，却忘了重新生成新的幂等键。
- **一步步修复法**：
  1. 仅针对**同一次点击提交后的网络重试**复用同一个 `Idempotency-Key`；
  2. 一旦用户修改了表单字段或发起全新的创建动作，必须立刻重新生成新的 `crypto.randomUUID()`。

### Q2：前端带上 `If-Match: "v1"` 调用流转接口为什么报 `409 TEAMFLOW_VERSION_CONFLICT`？
- **根因解析**：说明在你打开工单之后，另一位同事（或你在另一个标签页）已经把工单推进到了 `v2`，你的本地画面已经过期。
- **一步步修复法**：
  1. 前端捕获 `problem.code === "TEAMFLOW_VERSION_CONFLICT"` 后，使用 `buildConflictResolutionBanner` 展示友好冲突提示；
  2. 引导用户点击“刷新最新工单”拉取最新 `v2` 数据（或由 SSE 自动同步到 `v2`），确认无误后再携带 `If-Match: "v2"` 重新提交。

### Q3：自己本地调试 SSE 接口时，用 `curl` 请求却一直空白卡住，直到按 `Ctrl+C` 断开才吐出一大堆事件？
- **根因解析**：通常由两个原因之一造成——① 服务端每条事件末尾漏写了双换行 `\n\n`；② 中间经过 Nginx 或代理缓冲层未关闭缓冲，导致数据被攒在缓冲区不立刻刷出。
- **一步步修复法**：
  1. 检查每条 SSE 帧结尾严格是 `\n\n`（并定时发 `: keep-alive\n\n`）；
  2. 服务端响应头加上 `Cache-Control: no-cache` 和 `X-Accel-Buffering: no`，调试命令用 `curl -N`（禁用 curl 本地缓冲）。

### Q4：为什么打开 7 个同域名的 TeamFlow 标签页后，页面发不出普通接口请求、一直在 Pending？
- **根因解析**：在 HTTP/1.1 下，浏览器对同一个域名限制最多同时维持 6 条 TCP 连接。每个标签页开一条 SSE 长连接就会把 6 个名额吃光，后续普通 API 请求只能排队干等。
- **一步步修复法**：
  1. 生产环境在网关/CDN 开启 **HTTP/2**（多路复用彻底解除 6 连接上限）；
  2. 前端可通过 `BroadcastChannel` 或 `SharedWorker` 让同浏览器多个标签页复用同一条 SSE 连接。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请用通俗语言分别说明以下 3 种手段各自能解决什么问题、不能解决什么问题：① 前端提交按钮 `disabled`；② 后端 `Idempotency-Key`；③ HTTP `ETag` / `If-Match` 乐观锁。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **前端按钮 `disabled`**：只能改善交互体验、防止同一窗口内用户手抖连点；**无法**阻止弱网超时重试、刷新重提或直接调 API 造成的重复建单。
  2. **后端 `Idempotency-Key`**：解决**同一操作意图**在网络不可靠重试时的重复落库问题（返回相同结果）；**无法**阻止两位不同同事基于旧版本同时编辑同一工单造成的互相覆盖。
  3. **`ETag` / `If-Match` 乐观锁**：解决**多人并发修改同一资源**时的丢失更新问题（后提交者收到 `409`）；**无法**替代 `POST` 新建资源时的幂等防重发（新建前还不存在版本号）。

</details>

**题 2**：以下 3 个真实需求分别最适合选 **短轮询**、**SSE** 还是 **WebSocket**？请说明理由：
① 研发协作看板实时同步同事拖动工单的状态变化；
② 多人在线协作画板（每秒同步 60 次鼠标坐标与双向绘图指令）；
③ 后台运营页面每 5 分钟刷新一次“今日累计注册人数”。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - **① 选 SSE**：写操作走普通 REST API，只需要服务端向客户端单向推送状态变更，SSE 原生支持 HTTP/2、自动重连与 `Last-Event-ID` 断线补发，研发与运维成本远低于 WebSocket。
  - **② 选 WebSocket**：极高频双向实时交互，需要全双工低延迟二进制/小包通道。
  - **③ 选短轮询**：5 分钟极低频更新，无需维持长连接占用服务端文件描述符。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 生成的幂等拦截器，里面藏着 **3 处生产级致命缺陷**，请逐一指出并说明修复方案：

```ts
const cache = new Map<string, unknown>();

export function handleCreate(key: string, body: unknown, createFn: () => unknown) {
  if (cache.has(key)) {
    return cache.get(key);
  }
  const result = createFn();
  cache.set(key, result);
  return result;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处致命缺陷**：
  1. **无租户/接口作用域隔离**：直接拿裸 `key` 当键，不同租户或不同接口碰巧传了同一个幂等键会直接返回别人公司的业务数据（P0 跨租户泄露）！修复：键必须包含 `(workspaceSlug, method, path, key)`。
  2. **无请求体指纹校验**：同键带不同 `body` 提交时直接错误重放旧结果。修复：计算规范化 SHA-256 指纹，不一致返回 `422`。
  3. **无 TTL 导致内存泄漏（且无在途状态防并发穿透）**：`Map` 只增不减终将 OOM；且未设 `in_progress` 占位，并发同时到达会双写。修复：增加 `expiresAtMs` TTL 过期清理与 `in_progress` 占坑（生产落地 PostgreSQL 唯一索引或 Redis `SET NX EX`）。

</details>

**题 4**：下面是一段 AI 写的 SSE 广播函数，找出其中的 **2 处严重问题**：

```ts
const allClients: Array<(chunk: string) => void> = [];

export function broadcastTask(task: { id: string; workspaceSlug: string; status: string }) {
  const frame = `event: task.updated\ndata: ${JSON.stringify(task)}\n`;
  for (const send of allClients) {
    send(frame);
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处严重问题**：
  1. **跨租户全局广播泄露**：`allClients` 没有绑定 `workspaceSlug`，任何公司的工单更新都会广播给全站所有在线租户！必须按服务端可信 `workspaceSlug` 严格过滤订阅者。
  2. **协议帧缺少 `id:` 与结尾双换行 `\n\n`**：结尾只有一个 `\n` 会导致多条事件粘包解析失败（或浏览器不触发事件）；缺少递增 `id:` 则让客户端断线重连无法通过 `Last-Event-ID` 补发遗漏事件。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p5-teamflow-saas` 的基础上，写出一段自动化测试代码，验证如下完整协同链路：
① Alice 创建工单 `TF-0001`（`v1`）并推进到 `in_progress`（`v2`）；
② 客户端先拿到事件 `1`，随后模拟断线重连携带 `Last-Event-ID: "1"` 调用 `GET /api/v1/events/tasks`；
③ 将返回的 SSE 文本流喂给 `TaskBoardRealtimeSync.ingestSseChunk()`，断言看板自动更新到 `v2`，且再次喂入一条旧版 `v1` 事件后版本号依然停留在 `v2`。

<details>
<summary>点击展开参考思路与实现示例</summary>

```ts
import {
  formatSseEventFrame,
  parseSseTaskEvents,
  TaskDtoSchema,
} from "@ts-expert/p5-shared-contracts";
import {
  TaskCatalogService,
  TaskSseBroker,
  TeamflowHttpRouter,
  TenantScopedTaskRepository,
  WorkspaceMembershipService,
} from "@ts-expert/p5-api";
import { TaskBoardRealtimeSync } from "@ts-expert/p5-web";

const membership = new WorkspaceMembershipService();
membership.registerWorkspace("acme-eng", "Acme", {
  userId: "u-alice",
  email: "alice@acme.com",
  displayName: "Alice",
});
const broker = new TaskSseBroker();
const router = new TeamflowHttpRouter(
  new TaskCatalogService(new TenantScopedTaskRepository(), broker),
  membership,
  undefined,
  broker,
);

const created = router.handle({
  method: "POST",
  path: "/api/v1/tasks",
  actorUserId: "u-alice",
  workspaceSlug: "acme-eng",
  body: { workspaceSlug: "acme-eng", title: "断线补发演练", priority: "high", assigneeName: "Alice" },
});
const taskV1 = TaskDtoSchema.parse(created.body);

router.handle({
  method: "POST",
  path: `/api/v1/tasks/${taskV1.id}/transitions`,
  actorUserId: "u-alice",
  workspaceSlug: "acme-eng",
  headers: { "If-Match": '"v1"' },
  body: { action: "START_WORK" },
});

const replayRes = router.handle({
  method: "GET",
  path: "/api/v1/events/tasks",
  actorUserId: "u-alice",
  workspaceSlug: "acme-eng",
  headers: { "Last-Event-ID": "1" },
});

const sync = new TaskBoardRealtimeSync([taskV1]);
sync.ingestSseChunk(String(replayRes.body));
// 此时 sync.getTasks()[0].version === 2，状态为 "in_progress"
// 即使误收到旧版 v1 帧也不会倒退：
sync.ingestSseChunk(
  formatSseEventFrame({
    eventId: "99",
    eventType: "task.created",
    workspaceSlug: "acme-eng",
    task: taskV1,
    occurredAt: taskV1.createdAt,
  }),
);
console.log("最终版本:", sync.getTasks()[0]?.version, "补发条数:", parseSseTaskEvents(String(replayRes.body)).length);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **防抖不等于幂等**：网络超时重试必然发生，关键写操作必须靠 `Idempotency-Key`（租户作用域 + 载荷指纹 + 在途 `409` + TTL）守住不重复落库底线。
2. **乐观锁防静默覆盖**：`ETag` + `If-Match`（或 `expectedVersion`）把数据库版本号延伸到前后端协同，遇到 `409` 引导用户刷新重试，绝不默默吞掉同事的修改。
3. **单向实时推流首选 SSE**：标准 HTTP `text/event-stream` 协议帧以 `\n\n` 分隔，配合心跳、租户隔离环形缓冲与 `Last-Event-ID` 轻松实现断线零漏消息补发。
4. **前端合并靠版本幂等**：消费 SSE 事件时只接受 `incoming.version > local.version`，并用指数退避重连保护后端不被风暴打垮。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 幂等键（`Idempotency-Key`） | 单次写意图的唯一请求凭证号，让服务端精准重放重试结果而不重复落库 |
| 请求载荷指纹（Payload Fingerprint） | 请求体规范化 SHA-256 摘要，用于拦截同键异参误用（`422`） |
| 丢失更新（Lost Update） | 两人基于旧版本并发保存，后交卷者静默覆盖前一人修改的并发事故 |
| 实体标签与条件请求（`ETag` & `If-Match`） | HTTP 标准乐观锁头，服务端返回版本标签，修改时校验未过期否则 `409` |
| 服务端推送事件（Server-Sent Events, SSE） | 基于标准 HTTP 的单向实时推流协议（`text/event-stream`），适合看板与通知 |
| 断点续传事件编号（`Last-Event-ID`） | 客户端重连时附带的已收最大事件号，供服务端补发断线期间遗漏事件 |
| 心跳保活帧（SSE Heartbeat） | `: keep-alive\n\n` 注释帧，防止代理或防火墙掐断空闲长连接 |
| 环形事件缓冲区（Ring Buffer） | 固定容量的最近事件队列，在有限内存内支撑按 `Last-Event-ID` 补发 |
| 指数退避重连（Exponential Backoff Reconnect） | 断线重连间隔按 `1s→2s→4s...` 翻倍封顶，避免重启瞬间重连风暴 |
| 长轮询与 WebSocket（Long Polling / WebSocket） | 另两种实时通信模式：长轮询靠挂起 HTTP 模拟推送，WebSocket 是全双工双向通道 |

### 本课 AI 辅助开发守则（阶段三：企业实战期 · 并发幂等与 SSE 安全专项 Review）
AI 写并发和实时代码时最容易犯三个经典错误：用裸 `Map` 存幂等键忘了 TTL 和载荷校验、忘记乐观锁直接覆盖更新、写全局数组广播 SSE 导致跨租户泄密。使用 AI 时请遵守以下规范：

- **推荐这样用 AI（可直接复制的并发与实时前置审查 Prompt）**：
  > “请在 `projects/p5-teamflow-saas` 中为以下写接口/实时推送功能先输出《并发与实时安全 Spec》，再动手写代码：① 列出 `Idempotency-Key` 的复合租户作用域键、载荷指纹校验（`422`）、在途拦截（`409`）与 TTL 清理策略；② 说明 `ETag`/`If-Match` 乐观锁如何返回 `409 VERSION_CONFLICT` 而不破坏 OpenAPI 向后兼容性；③ 证明 SSE 广播与 `Last-Event-ID` 补发严格按服务端 `AsyncLocalStorage` 租户隔离且不漏 `\n\n`；④ 必须通过 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5`。”
- **本课严禁这样用 AI**：
  - ❌ 让 AI 写无 TTL、无租户作用域、无请求体指纹校验的极简幂等缓存；
  - ❌ 让 AI 写“把事件推给全站所有连接，再由前端 `if (ev.workspaceSlug === current)` 过滤”的假隔离 SSE 代码。

### 下节预告
现在 `TeamFlow` 的后端与数据协同底座已经固若金汤：Monorepo 边界、6 态 FSM、多租户隔离、OpenAPI 强类型 SDK、幂等与乐观锁、SSE 实时推流全部就位！但中大型企业前端工作台还有一个终极考验：当页面膨胀到看板视图、列表视图、详情抽屉、权限配置页，而且一次加载 1 万条工单时，如何避免卡顿、怎么用 URL 管好筛选条件、怎么做好路由级与按钮级权限治理？下一课 **`L37`：中大型前端工作台架构：权限路由、状态切分与渲染性能治理（P5 验收）**，我们将为 `P5` 完成最后一公里冲刺与全栈正式结项验收！
