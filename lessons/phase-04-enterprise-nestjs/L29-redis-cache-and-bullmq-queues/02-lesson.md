# `L29`：性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L28（数据库事务、隔离级别与防超卖锁机制）](../L28-transactions-isolation-and-locks/02-lesson.md) | **关联 Demo**：`demos/L29-D01-cache-aside-and-disasters/`、`demos/L29-D02-bullmq-retry-and-dlq/` | **关联项目**：`projects/p4-order-workflow-backend/`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话说清 **Cache-Aside（旁路缓存）** 的读写流程，并解释为什么修改数据库后应该“**删除缓存**”而不是覆盖缓存。
- [ ] 准确区分 **缓存穿透、缓存击穿、缓存雪崩** 三种线上故障，并写出各自对应的防护代码（空值短 TTL、Singleflight 互斥合并、TTL 随机抖动）。
- [ ] 跑通异步队列实验，亲眼观察下游连续超时 2 次后第 3 次通过**指数退避重试**自动成功，以及永久失败任务进入**死信队列（DLQ）**的全过程。
- [ ] 理解并验收 `projects/p4-order-workflow-backend` 的热点库存/订单缓存、**订单超时自动取消延迟队列**（配合乐观锁防误取消）与**审批通知异步队列**。

### 课前 1 分钟环境检查
在项目根目录打开终端，确认前序课的 P4 测试和工具链一切正常：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课我们立下一条铁律：**绝不能把发审批邮件、生成报表或等待超时自动关单塞进数据库事务里！**

但现实中的企业系统很快又会撞上两堵墙：
1. **读流量把数据库打满**：促销或早高峰时，几千人同时刷新“显示器剩余库存”和“热门订单详情”，每次都查 PostgreSQL 磁盘，数据库 CPU 飙到 100%，正常下单都被卡死。
2. **慢副作用拖垮主请求**：经理点击“审批通过”后，接口顺手同步调用公司的邮件/钉钉网关发通知。如果邮件网关抽风慢了 5 秒，经理的网页就会一直转圈圈，甚至触发网关 `504` 超时；更惨的是，如果用进程内的 `setTimeout` 做“30 分钟未审批自动取消”，服务一发版重启，内存里的定时器全没了，库存被永久锁死！

今天的解法就是中大型后端最经典的双引擎：**Redis 缓存加速热点读 + BullMQ 任务队列异步解耦慢任务与延迟任务**。

---

## 3. 核心概念精讲

### 3.1 Cache-Aside 旁路缓存模式：先查缓存，写后删缓存

> **新术语解释**：**旁路缓存模式（Cache-Aside Pattern）** —— 应用程序自己同时管着数据库和缓存：读数据时先查缓存、未命中再查数据库并回填缓存；写数据时先改数据库、再把旧缓存删掉。

把它想象成教室里的**白板与总值日表**：
- 同学想看今天谁值日（**读**）：先扫一眼门口白板（缓存），有就直接看；白板是空的（**Miss**），才去翻档案柜里的总表（数据库），顺手抄一份到白板上（**回填**），方便后面来的同学秒看。
- 老师调整了值日安排（**写**）：先把总表改好，然后**直接把白板擦干净**（删除缓存），而不是一边改表一边让两个助教同时往白板上互相覆盖写。

为什么“先改库再删缓存”比“改库后顺手更新缓存”更稳？因为并发场景下，请求 A 和 B 同时修改订单：A 先改库却慢半拍写入缓存，B 后改库却先写完缓存，结果 A 的旧数据把 B 的新数据盖掉了，制造出长期**脏缓存**。直接删除缓存让下次读取重新拉最新值，简单又安全。

> **类比边界提醒**：白板擦掉后瞬间会有短暂空窗期，在极高并发的写多读少场景里，若仍担心极小概率读写交错，还可配合短暂延迟双删或订阅数据库 **Binlog**（MySQL/PG 记录每一次数据变更的操作流水日志，常用于异步感知变更并清理缓存）；但在 90% 的企业业务中，**先更新 DB → 再删除缓存 + 合理 TTL** 已足够可靠。

```mermaid
flowchart LR
  Req["用户查询请求"] --> Check{"查缓存<br/>(Redis)"}
  Check -->|"命中 (Hit)"| Return["秒级返回"]
  Check -->|"未命中 (Miss)"| SF["Singleflight<br/>互斥合并"]
  SF --> DB["查数据库<br/>(PostgreSQL)"]
  DB -->|"存在"| Fill["回填缓存 +<br/>TTL 随机抖动"] --> Return
  DB -->|"不存在"| Null["写空值短 TTL<br/>(防穿透)"] --> Return
```

### 3.2 缓存三大灾难：穿透、击穿、雪崩（一图彻底分清）

把缓存想象成书店门口的“畅销书展台”，数据库是“楼上总仓库”：

| 灾难名称 | 通俗比喻（书店展台） | 真实触发原因 | 工程标准防护 |
| :--- | :--- | :--- | :--- |
| **缓存穿透**<br/>(`Cache Penetration`) | 顾客反复来问一本**根本不存在的书**，展台没有、仓库也没有，每次都跑上楼白跑一趟 | 恶意请求或 Bug 疯狂查不存在的 ID（如 `ord_9999`） | **空值短 TTL 缓存**（贴一张“无此书”便签）或 **布隆过滤器（Bloom Filter）** 提前拦截 |
| **缓存击穿**<br/>(`Cache Breakdown`) | **唯一一本超级爆款**刚好撤柜的瞬间，1000 人同时冲上楼抢着问仓库 | 某个超级热点键刚好过期的那一毫秒，高并发流量同时击中 DB | **Singleflight 单飞请求合并**（单机 `inFlight` Map）或分布式互斥锁，只放 1 个人回源 |
| **缓存雪崩**<br/>(`Cache Avalanche`) | 店里**所有书**定在每天 12:00 整点同时撤柜，12:00:01 全场顾客集体冲上楼 | 大批缓存键在同一时刻集中到期（或 Redis 宕机） | 给 TTL 加上**随机抖动（Jitter）**分散到期时间 + 多副本高可用 |

> **新术语解释**：**布隆过滤器（Bloom Filter）** —— 占用极小内存的概率型名册，它能 100% 断定“某个键绝不存在”，专门挡在缓存前面拦截穿透请求。
> **新术语解释**：**生存时间与随机抖动（TTL & Jitter）** —— `TTL`（Time To Live）是缓存键的自动过期倒计时；在其上叠加随机偏移量（`Jitter`），就能避免大批缓存同时失效引发雪崩。
> **类比边界提醒**：单机进程内存里的 `inFlight` Map（Singleflight）在只有 1 台 Node.js 服务时非常有效；如果生产环境水平扩容到 5 台服务器，5 台进程互不共享内存，极端热点下需配合 Redis `SET key value NX PX` 分布式互斥锁（其中 `NX` 表示“仅当键不存在时才写入成功”，`PX` 表示“毫秒级自动过期”，防止加锁进程崩溃后锁永远不释放），或在更新时主动异步预热。另外，若恶意攻击生成海量随机不存在键，短 TTL 空值缓存也会占用 Redis 内存，生产环境需配合 Redis `maxmemory` 与 LRU（最近最少使用）淘汰策略防 OOM。

### 3.3 异步解耦与 BullMQ 任务队列：别让主请求等后厨炒菜

> **新术语解释**：**消息/任务队列（Message / Job Queue）** —— 把耗时或非核心操作（发邮件、导报表、超时关单）打包成任务丢进持久化排队管道，由独立后台进程异步消费的架构组件。
> **新术语解释**：**生产者与消费者（Producer / Worker / Consumer）** —— 业务接口是往队列塞任务的**生产者**；后台按并发度取出任务真正干活的进程叫**消费者（Worker）**。
> **新术语解释**：**延迟任务（Delayed Job）** —— 投递时不立刻执行，而是预约在指定延迟时间后才交给 Worker 执行的任务（如“订单 30 分钟未审批自动取消”）。

想象你去快餐店点餐：收银员（主接口）不会亲自跑进后厨把汉堡煎完才递给你小票，而是把单据贴到出餐架（Redis/BullMQ 队列），**10 毫秒内**把取餐号（`jobId`）交给你；后厨厨师（Worker）按节奏慢慢做餐。哪怕后厨某个烤箱临时跳闸，单据依然安全躺在架子上不会丢。

```mermaid
sequenceDiagram
  participant C as 客户端/经理
  participant API as NestJS 主接口 (Producer)
  participant DB as PostgreSQL (事务)
  participant Q as BullMQ / Redis 队列
  participant W as 后台 Worker (Consumer)

  C->>API: POST /api/orders/:id/approve
  API->>DB: 开启事务 + 乐观锁更新状态与核销库存
  DB-->>API: 提交成功 (已释放数据库锁!)
  API->>Q: 异步入队 APPROVAL_NOTIFICATION (attempts=3)
  Q-->>API: 秒回 jobId
  API-->>C: 200 OK（不等待发邮件）
  W->>Q: 拉取就绪任务
  W-->>Q: 第 1 次超时 -> 退避 1s 重试
  W-->>Q: 第 2 次超时 -> 退避 2s 重试
  W-->>Q: 第 3 次成功 -> 完成 (若耗尽则入 DLQ)
```

### 3.4 指数退避重试、死信队列（DLQ）与消费端幂等

> **新术语解释**：**指数退避重试（Exponential Backoff）** —— 任务失败后的等待间隔按 2 的幂次拉长（如 `1s → 2s → 4s`），避免狂轰滥炸把正在恢复的下游接口彻底打死。
> **新术语解释**：**死信队列（Dead Letter Queue, DLQ）** —— 专门收容“重试次数全部耗尽仍失败”任务的隔离区，保留载荷与报错现场供监控告警和人工重放。

牢记队列编程的**“安全三件套”**：
1. **有限重试 + 指数退避**：既能扛住偶发网络抖动，又不会无限重试把 Worker 拖死；
2. **死信队列（DLQ）兜底**：永久错误（如 `400 收件人地址非法`）绝不能静默吞掉，必须落入 DLQ 等待排查；
3. **消费端幂等守卫**：队列投递通常是“至少一次（At-Least-Once）”——例如 Worker 已经干完活，但在向队列发回“已完成（ACK）”确认前突然断网或重启，队列会以为任务失败而再次重投。Worker 执行超时关单前，必须先检查订单当前是不是仍然为 `PENDING_APPROVAL`，否则就会把已经审批通过的订单误取消！

---

## 4. 最小化独立 Demo 演练

> 两个 Demo 均剥离了真实外部 Redis 网络依赖，零容器即可在本地 100% 确定性跑通并完成自动化测试。

### 4.1 Demo 1：`L29-D01` — Cache-Aside 与缓存三大灾难防护

- **所在目录**：`demos/L29-D01-cache-aside-and-disasters/`
- **本 Demo 只讲透一件事**：用带查询计数的 `MockDatabase`，量化对比有无空值缓存、Singleflight 与 TTL 抖动时数据库承受的真实查询压力。

#### 第 1 步：先运行看效果

```powershell
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run typecheck
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run test
pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== [实验 1] Cache-Aside 读回填与写后删缓存 ===
第 1 次冷查库存: 10 | 第 2 次命中库存: 10 | 更新删缓存后库存: 8
统计 -> dbQueries=2, cacheHits=1, cacheMisses=2

=== [实验 2] 缓存穿透：无防护 vs 空值短 TTL 缓存 ===
无防护（穿透漏洞）: 查询不存在 SKU 10 次 -> dbQueries=10, cacheHits=0
已开启空值短 TTL 缓存: 查询不存在 SKU 10 次 -> dbQueries=1, cacheHits=9

=== [实验 3] 缓存击穿：10 并发查同一过期热点 SKU ===
无互斥合并（击穿踩踏）: 10 并发冷启动 -> dbQueries=10
已开启 Singleflight 合并: 10 并发冷启动 -> dbQueries=1

=== [实验 4] 缓存雪崩：固定 TTL vs TTL 随机抖动 ===
固定 TTL 到期时间戳: [70000, 70000, 70000, 70000, 70000]（全部挤在同一毫秒！）
随机抖动到期时间戳: [71800, 76750, 81700, 74650, 84100]（已分散在 15 秒窗口内）
```

#### 第 2 步：拆解核心代码（`demos/L29-D01-cache-aside-and-disasters/src/cache-lab.ts`）

核心在于 `MiniRedisCache.getOrLoad` 的三道防线：
- **防穿透**：使用 `const NULL_SENTINEL = Symbol("CACHE_NULL_SENTINEL")` 哨兵标记把“查库确认不存在”也存入缓存（短 TTL 5 秒），与 `undefined`（未命中）严格区分。
- **防击穿**：用 `private readonly inFlight = new Map<string, Promise<unknown>>()` 保存正在进行的回源 Promise，后来的并发请求直接 `await existing`，等首个请求查完大家共享结果；最后在 `finally` 中删除 `inFlight` 条目避免内存泄漏。此外，在 P4 的 `InMemoryCacheStore` 中我们还额外维护了每键版本号 `versions`，若回源期间恰好触发了 `del(key)`，旧快照晚到时会被直接丢弃，杜绝脏数据回填。
- **防雪崩**：在 `computeTtl` 里给基础 `ttlMs` 叠加随机偏移 `Math.floor(randomFn() * jitterMs)`，打散到期时间点。

> **对照实验提示**：上面正常输出中的「实验 2」和「实验 3」已经并排打印了关闭开关后的反例数据——关闭空值缓存后，10 次不存在键查询的 `dbQueries` 从 `1` 暴涨到 `10`（穿透）；关闭 Singleflight 后，10 并发冷查同一热点键的 `dbQueries` 从 `1` 暴涨到 `10`（击穿）。

#### 第 3 步：动手改错实验（Break-It Lab）

1. 打开 `demos/L29-D01-cache-aside-and-disasters/src/index.ts`，找到第 19 行：
   `cache.del(key);`
2. 把它临时注释掉：`// cache.del(key);`
3. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l29-d01-cache-aside-and-disasters run start
   ```
4. **你会看到的真实输出变化**：
   ```text
   === [实验 1] Cache-Aside 读回填与写后删缓存 ===
   第 1 次冷查库存: 10 | 第 2 次命中库存: 10 | 更新删缓存后库存: 10
   统计 -> dbQueries=1, cacheHits=2, cacheMisses=1
   ```
5. **人话翻译与底层启示**：数据库里的库存明明已经被改成了 `8`，但因为更新数据库后忘了删除旧缓存，应用一直读到旧值 `10`！这就是线上最常见的“改了数据页面却没变”。
6. **实验收尾**：取消注释还原 `cache.del(key);`，重新运行确认恢复为 `8`。

---

### 4.2 Demo 2：`L29-D02` — BullMQ 异步队列、指数退避重试与死信队列（DLQ）

- **所在目录**：`demos/L29-D02-bullmq-retry-and-dlq/`
- **本 Demo 只讲透一件事**：完整复刻 BullMQ 的核心参数契约（`attempts`、`backoff`、`delayMs` 与 DLQ），演示任务如何从瞬时抖动中自愈、如何兜底永久失败，以及延迟任务如何做消费端幂等。

#### 第 1 步：先运行看效果

```powershell
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run typecheck
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run test
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== [实验 1] 异步解耦：主请求秒回 Job ID ===
主请求立即返回: jobId=notify-job-1, 待消费数量=1（未等待发邮件！）

=== [实验 2] 指数退避重试：下游超时 2 次，第 3 次自动成功 ===
[t=0ms] email-job-1 第 1 次失败(SMTP 下游网关超时) -> 退避 1000ms 后重试
[t=1000ms] email-job-1 第 2 次失败(SMTP 下游网关超时) -> 退避 2000ms 后重试
[t=3000ms] 完成 email-job-1 (send-approval-email)，共尝试 3 次
结果 -> completed=1, dlq=0

=== [实验 3] 死信队列（DLQ）：永久失败耗尽 3 次后落入 DLQ ===
[t=0ms] webhook-job-1 第 1 次失败(目标接口返回 400 参数永久非法) -> 退避 500ms 后重试
[t=500ms] webhook-job-1 第 2 次失败(目标接口返回 400 参数永久非法) -> 退避 1000ms 后重试
[t=1500ms] webhook-job-1 耗尽 3 次重试(目标接口返回 400 参数永久非法) -> 移入 DLQ 死信队列
DLQ 保留现场 -> {"jobId":"webhook-job-1","name":"push-erp-webhook","data":{"orderId":"ord_103","recipient":"invalid-url"},"attemptsMade":3,"failedReason":"目标接口返回 400 参数永久非法"}

=== [实验 4] 延迟任务 + 消费端幂等：已审批订单自动跳过超时取消 ===
超时关单: ord_201 -> CANCELLED
幂等跳过: ord_202 当前已是 APPROVED，不会误取消
最终状态 -> ord_201=CANCELLED, ord_202=APPROVED
```

> 输出中出现的 **SMTP** 是发送电子邮件的标准网络协议；**Webhook** 是“事件发生后由系统主动向外部指定 HTTP 地址发请求推送通知”的机制。

#### 第 2 步：动手改错实验（Break-It Lab）

1. 打开 `demos/L29-D02-bullmq-retry-and-dlq/src/index.ts`，找到第 25 行：
   `{ attempts: 3, backoff: { type: "exponential", delayMs: 1_000 } },`
2. 把 `attempts: 3` 临时改成 `attempts: 1`。
3. 重新运行 `pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run start`。
4. **你会看到的真实输出变化**：
   ```text
   === [实验 2] 指数退避重试：下游超时 2 次，第 3 次自动成功 ===
   [t=0ms] email-job-1 耗尽 1 次重试(SMTP 下游网关超时) -> 移入 DLQ 死信队列
   结果 -> completed=0, dlq=1
   ```
5. **人话翻译与底层启示**：哪怕只是 1 秒钟的网络抖动，只要没有合理重试预算，关键审批通知也会直接失败跌入死信队列；而通过设置 `attempts: 3` + 指数退避，既能扛住短暂抖动，又能让真正的永久错误（实验 3 的 `400`）有序落入 DLQ。
6. **实验收尾**：改回 `attempts: 3`，确认恢复 `completed=1, dlq=0`。
7. **延伸思考（实验 2：去掉幂等守卫）**：打开 `demos/L29-D02-bullmq-retry-and-dlq/src/index.ts` 第 93 行，若删除 `if (status !== "PENDING_APPROVAL")` 守卫，明明在 `t=10s` 已被审批通过的 `ord_202`，会在 `t=30s` 被延迟超时任务错误改写为 `CANCELLED`。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么“进程内 `setTimeout`”绝对不能用于生产订单超时关单？

- `setTimeout` 只是把回调指针挂在当前 Node.js 进程的堆内存里；
- 一旦容器滚动发版、服务器重启或内存溢出（OOM）崩溃，所有尚未触发的定时器**全部永久蒸发**；
- 在多实例部署下，A 机器上的定时器也无法被 B 机器接管。
- **BullMQ 的解法**：把延迟任务放进 Redis 的有序集合（**Sorted Set / ZSET**，一种会自动按数字从小到大排队的集合），用“预计触发时间戳”作为每个成员的排序分数（**`score`**）。即使 Node.js 服务重启十次，新起来的 Worker 依然能按时间顺序把到期任务捞出来可靠执行！

### 5.2 缓存与权限校验的先后顺序铁律（防 BOLA 越权泄密）

在 P4 的 `OrdersService.getOrderById(actor, id, requestId)` 中，我们**刻意把缓存键设计为 `order:${id}`**，并在**拿到缓存结果之后**依然执行 `canViewOrder(actor, found)`：
- 绝不能因为“缓存命中了”就跳过权限校验！
- 如果某位员工 `emp_2` 猜到了同事 `emp_1` 的订单号 `ord_1`（它已经在缓存里），系统从缓存读出 `ord_1` 后立刻被 `canViewOrder` 拦截，记录 `ORDER_VIEW_DENIED` 审计日志并返回 `404`。

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

延续 `L25–L28` 的 **Symbol Token 依赖反转架构**：默认使用零外部依赖的 `InMemoryCacheStore` 和 `InMemoryJobQueue`，确保本机和 CI 无需拉起 Docker 也能一键跑通全量测试；同时在 `src/queue/bullmq-queue.template.ts` 提供可直接复制切换的真实 Redis + BullMQ 生产模板。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `src/config/env.ts` & `env.test.ts` | 新增 `CACHE_DRIVER`/`QUEUE_DRIVER`/`CACHE_TTL_MS`/`ORDER_TIMEOUT_MS` 及缺少 `REDIS_URL` 的跨字段 Fail-Fast 校验 |
| `新增` | `src/cache/cache.types.ts` | 定义 `CACHE_STORE` Symbol Token、`CacheStore` 接口与统计契约 |
| `新增` | `src/cache/in-memory-cache.store.ts` | 支持 TTL、随机抖动、空值哨兵缓存与 Singleflight 互斥合并 |
| `新增` | `src/cache/cache.module.ts` | `@Global()` 基础设施模块，导出 `CACHE_STORE` |
| `新增` | `src/queue/queue.types.ts` | 定义 `JOB_QUEUE` Symbol Token、强类型任务载荷与 DLQ 契约 |
| `新增` | `src/queue/in-memory-job-queue.ts` | 支持延迟投递、指数退避重试与死信队列收集的确定性队列 |
| `新增` | `src/queue/order-workflow-jobs.service.ts` | 封装下单超时取消延迟任务与审批通知异步任务 |
| `新增` | `src/queue/jobs.controller.ts` | 新增受 `audit:read` 保护的 `GET /api/jobs/metrics` 与 `GET /api/jobs/dlq` |
| `新增` | `src/queue/bullmq-queue.template.ts` | 生产级 `ioredis` + `bullmq` 对照接入模板 |
| `新增` | `src/queue/queue.module.ts` | `@Global()` 队列模块并注册 `JobsController` |
| `修改` | `src/audit/audit.types.ts` | 在 `AuditAction` 联合类型中新增 `"ORDER_AUTO_CANCELLED"` |
| `修改` | `src/orders/orders.service.ts` | 读取 `parseEnv().CACHE_TTL_MS` 接入 Cache-Aside 读写失效、锁外异步入队与 `cancelExpiredOrder(orderId, reason, requestId)` 幂等处理器（通过 `OnModuleInit` 注册处理器，零循环依赖） |
| `修改` | `src/orders/orders.controller.ts` | 将 `listInventory()` 与 `getOrderById()` 升级为 `async Promise` 返回，适配异步 Cache-Aside 缓存查询 |
| `修改` | `src/app.module.ts` | 注册 `CacheModule` 与 `QueueModule` |
| `新增` | `src/cache-and-queue.test.ts` | 全面覆盖缓存命中/失效/穿透/击穿、超时关单释放库存、已批订单幂等跳过、指数退避第 3 次成功与 DLQ 权限拦截 |

### 项目级验收命令

```powershell
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

本课实测结果：**`5` 套测试文件、共 `23` 条测试全部通过（100% 全绿）**。

---

## 7. 高频报错与踩坑 FAQ

### Q1：为什么更新数据库后用 `cache.set()` 覆盖缓存，高并发下偶尔会出现旧数据把新数据盖掉？
- **根因解析**：两个写请求 A 和 B 交错执行时，A 可能先改完数据库但在网络抖动下后写缓存，导致 A 的旧值把 B 的新值覆盖掉（脏缓存）。
- **一步步修复法**：
  1. 写操作统一遵循 **先更新数据库 → 提交成功后再 `cache.del(key)` 删除缓存**；
  2. 把重新填充缓存的工作交给下一次读请求（Cache-Aside）；
  3. 务必给缓存键设置合理的 TTL 作为最后一道自愈兜底。

### Q2：为什么把 `CACHE_DRIVER=redis` 或 `QUEUE_DRIVER=bullmq` 写进环境变量后，服务启动立刻报 `[Fail-Fast] P4 环境变量校验失败：REDIS_URL`？
- **根因解析**：这是我们在 `src/config/env.ts` 的 `.superRefine(...)` 里刻意设计的防呆护栏——避免服务带着残缺配置上线，直到第一笔用户请求进来才炸雷。
- **一步步修复法**：
  1. 本地零容器练习时保持默认 `CACHE_DRIVER=memory` 与 `QUEUE_DRIVER=memory`；
  2. 连接本地 Docker Compose Redis 时，补充合法的 `REDIS_URL=redis://127.0.0.1:6380`。

### Q3：为什么延迟队列里的“超时取消订单”任务，在订单已经被经理审批通过后还把订单改成了 `CANCELLED`？
- **根因解析**：投递延迟任务时订单确实是待审批状态，但 30 分钟后任务触发时，业务状态早已变化。如果 Worker 不再核对最新状态直接硬写，就会酿成线上状态错乱事故。
- **一步步修复法**：
  1. Worker 动手前必须先检查 `if (!existing || existing.status !== "PENDING_APPROVAL") return "SKIPPED"`；
  2. 叠加 L28 的**乐观锁 `compareAndSwap(id, expectedVersion, updated)`**，彻底防住“超时关单”与“经理审批”在同一毫秒撞车。

### Q4：任务报错重试几次后突然从待处理队列里消失了，该去哪里查？
- **根因解析**：任务在耗尽 `attempts` 重试上限后，会被队列自动移出等待队列并送入 **死信队列（DLQ）**，以免阻塞其他正常任务。
- **一步步修复法**：
  1. 在 P4 中用具备 `audit:read` 权限的 `ADMIN` 身份请求 `GET /api/jobs/dlq` 查看完整载荷与 `failedReason`；
  2. 生产 BullMQ 中配置 `removeOnFail: false`，并给 `failed` 队列长度接上监控告警。

---

## 8. 阶梯式自测练习

### 第一关：基础概念辨析（2 题）

**题 1**：线上监控发现某个接口在 1 分钟内收到 5 万次 `GET /api/orders/ord_not_exist_12345` 请求，数据库 CPU 瞬间打满。请问这属于哪种缓存灾难？最轻量且直接的防护方案是什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：属于**缓存穿透（Cache Penetration）**。
- **原理解析**：请求的 ID 在缓存和数据库里都根本不存在，导致每次请求都穿透缓存直击数据库。最轻量的方案是把“不存在”也用哨兵标记写入缓存，并设置较短的过期时间（例如 5–30 秒 TTL）；若恶意随机 ID 量级极大，应在缓存前再叠加**布隆过滤器（Bloom Filter）**。

</details>

**题 2**：为什么我们在 `OrdersService.approveOrder` 里把“发审批通知”放进异步队列前，必须等数据库事务/锁**释放之后**再入队？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：两个核心原因：① 防止外部队列网络抖动拖长数据库事务与行锁持有时间（长事务雪崩）；② 防止事务后来回滚了，但通知已经发出去了（脏通知，用户收到“已审批通过”点进去却发现状态还是待审批）。
- **原理解析**：永远遵守“**事务只做纯数据库读写 → 提交成功后再删缓存、再入队异步任务**”的黄金顺序。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：请找出下面这段 Cache-Aside 查询函数里的 **2 处明显隐患** 并说明如何修复：

```ts
async function getOrderBad(id: string) {
  const cached = await redis.get(`order:${id}`);
  if (cached) return JSON.parse(cached);
  const order = await prisma.order.findUnique({ where: { id } });
  if (order) {
    await redis.set(`order:${id}`, JSON.stringify(order), "EX", 3600);
  }
  return order;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **隐患 1（防穿透缺失）**：当 `order === null` 时没有写空值短 TTL 缓存，攻击者反复查不存在 ID 会次次打穿 PostgreSQL。
- **隐患 2（固定 TTL 雪崩 + 无击穿合并）**：全部订单都用固定 `3600` 秒过期，批量写入时会在同一秒集体失效引发雪崩；同时高并发冷查同一热点订单时会全部穿透查库。
- **修复建议**：给 TTL 增加随机抖动（如 `3600 + randomInt(0, 300)`），查无此单时写短 TTL 哨兵（如 `EX 10`），热点键叠加 Singleflight / 互斥锁。

</details>

**题 4**：下面这段 BullMQ Worker 处理函数有什么严重风险？

```ts
const worker = new Worker("order-timeout", async (job) => {
  await prisma.order.update({
    where: { id: job.data.orderId },
    data: { status: "CANCELLED" },
  });
}, { connection, defaultJobOptions: { attempts: 9999 } });
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题 1（无幂等守卫）**：直接把订单改写为 `CANCELLED`，没有检查当前状态是否仍为 `PENDING_APPROVAL`，会把经理已审批通过的订单误取消。
- **问题 2（无限级重试 + 没配指数退避）**：`attempts: 9999` 会让一条永久报错的毒丸任务无休止重试拖死 Worker。
- **正确做法**：先用 `updateMany({ where: { id, status: "PENDING_APPROVAL" }, data: { status: "CANCELLED", version: { increment: 1 } } })` 做条件幂等更新；把 `attempts` 设为 `3–5` 次并配置 `backoff: { type: "exponential", delay: 1_000 }`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p4-order-workflow-backend` 的 `JobsController` 中思考并设计“管理员手动重放死信任务”接口 `POST /api/jobs/dlq/:jobId/replay`：要求仅 `ADMIN`（`audit:read`）可调用，将该任务从 DLQ 移出并重新按原始载荷投递回队列，若找不到对应 `jobId` 返回 `404`。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `JobQueue` 接口中新增 `replayDeadLetter(jobId: string): EnqueuedJob | null`；
  2. 在 `InMemoryJobQueue` 中用 `findIndex` 查找并 `splice` 移出对应 DLQ 条目，再调用 `this.add(entry.name, entry.data)` 重新入队；
  3. 在 `JobsController` 新增 `@Post("dlq/:jobId/replay")`，找不到时抛 `NotFoundException`。
- **核心队列实现示例**：
```ts
replayDeadLetter(jobId: string): EnqueuedJob | null {
  const index = this.deadLetters.findIndex((item) => item.jobId === jobId);
  if (index === -1) {
    return null;
  }
  const [entry] = this.deadLetters.splice(index, 1);
  if (!entry) {
    return null;
  }
  return this.add(entry.name, entry.data);
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **Cache-Aside 铁律**：读先查缓存再回填，写先改数据库再删缓存；权限校验永远在拿到缓存结果之后照常执行。
2. **三大灾难对策**：穿透靠空值短 TTL / 布隆过滤器，击穿靠 Singleflight 互斥合并，雪崩靠 TTL 随机抖动。
3. **队列安全三件套**：慢副作用和延迟任务必须在数据库锁释放后入队；Worker 必须具备 **有限指数退避重试 + DLQ 死信兜底 + 消费端幂等守卫**。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 旁路缓存模式（Cache-Aside） | 读先查缓存未命中再回填；写先改数据库再删缓存 |
| 缓存穿透 / 击穿 / 雪崩 | 查不存在键 / 单热点过期踩踏 / 大批键同时过期 |
| 布隆过滤器（Bloom Filter） | 省内存的概率名册，专门拦截绝对不存在的穿透键 |
| Singleflight（单飞请求合并） | 并发冷查同一键时合并成 1 次回源，其余共享结果 |
| TTL 与随机抖动（Jitter） | 自动过期倒计时加上随机偏移，打散批量到期时间 |
| 生产者 / 消费者（Worker）与延迟任务 | 主接口快速投递任务，独立 Worker 后台按时间消费 |
| 指数退避重试与死信队列（DLQ） | 失败按 `1s→2s→4s` 重试；耗尽后进隔离区留存现场 |

### 本课 AI 辅助开发守则（成长期：专项审查缓存与异步盲区）
- **推荐这样用 AI**：让 AI 起草 Redis 缓存或 BullMQ 队列代码后，用下面这条 5 项清单逐行审查：
  > Prompt 示例：`请按以下 5 条红线审查我这段 NestJS + Redis/BullMQ 代码：① 写操作是否先更新 DB 再删缓存？② 读缓存是否防了穿透（空值短 TTL）、击穿（Singleflight/锁）与雪崩（TTL 随机抖动），且保留了权限校验与 del 失效版本号保护？③ 外部通知/延迟任务是否在 DB 事务提交之后才入队？④ Worker 是否限制了 attempts + 指数退避并做了消费端幂等检查？⑤ 新增的环境变量（如 CACHE_TTL_MS、ORDER_TIMEOUT_MS）是否真正被业务代码读取，而不是只写了 Zod 校验却硬编码？请只输出发现的缺陷与修复代码。`
- **本课严禁这样用 AI**：严禁把 AI 生成的“无上限 `attempts`”“用 `setTimeout` 替代持久化延迟队列”或“缓存命中后跳过归属校验”的代码直接合入生产分支。

### 下节预告
现在 P4 已经拥有了事务锁、缓存和异步队列三驾马车——但如果老板要求在 10 万条订单里按“状态 + 部门 + 时间范围”多条件翻页搜索，查询突然慢到 3 秒怎么办？**为什么 `prisma` 有时候生成了看不懂的 SQL？它和新兴的 `Drizzle ORM` 到底有什么区别？** 下一课 **`L30`：数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比**，我们一起揭开数据库查询优化的底层真相！
