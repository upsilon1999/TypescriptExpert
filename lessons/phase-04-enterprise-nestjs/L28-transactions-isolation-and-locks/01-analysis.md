# Step 1 单课深度分析文档：`L28` - 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 4 - 中大型企业级后端架构实战——NestJS 深度` |
| **课号与目录** | `L28` / `lessons/phase-04-enterprise-nestjs/L28-transactions-isolation-and-locks/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p4-order-workflow-backend` |
| **前序依赖课程** | `L10`（Promise 与事件循环并发交错直觉）、`L21`（关系型数据库主键/外键与 Prisma 6 基本 CRUD）、`L23`（原子条件更新防 Refresh Token 并发竞态初探）、`L25`–`L27`（P4 NestJS DI、全局管道、RBAC/ABAC 与 `Order`/`AuditLog` 架构） |
| **本课明确不讲（Scope Out）** | 1. 跨多库/微服务的分布式事务（2PC/TCC/Saga/Outbox 模式，属于进阶分布式系统范畴，不在单库阶段展开）；<br>2. Redis 分布式锁（Redlock）与异步队列削峰（留待 `L29` 结合 Redis + BullMQ 专门讲解）；<br>3. B-Tree 索引底层结构与 `EXPLAIN ANALYZE` 慢查询调优（留待 `L30`）；<br>4. HTTP 层 `Idempotency-Key` 幂等表设计与前端重试（留待 `L36`）。 |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用自己的话向别人讲清 ACID 四大特性，以及为什么“单线程的 Node.js 遇到 `await` 查库后再改库”依然会发生严重的并发超卖（TOCTOU 竞态条件与丢失更新）。
2. 能在本地运行 `L28-D01` 独立实验，对比非事务崩溃撕裂与事务原子回滚，识别“交互式事务里误用外部 `prisma` 句柄导致回滚失效”的典型 Bug，并区分脏读、不可重复读与幻读。
3. 能在本地运行 `L28-D02` 独立实验，在 20 个并发抢购 5 件库存的压测中复现超卖，并分别用**乐观锁（`version` CAS + 有限重试）**与**悲观锁（行级互斥 + 按键排序防死锁）**将其彻底修复。
4. 能在实战项目 `projects/p4-order-workflow-backend` 中落地库存预占/核销/驳回回滚的交互式事务与订单并发审批乐观锁，并跑通 20 并发抢购与双经理并发审批冲突的 Vitest 自动化测试。
5. 能对照专门的并发审查清单，揪出 AI 生成的事务代码中的 4 类高危竞态与长事务隐患。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：ACID 与交互式事务边界"] --> K2["核心点 2：隔离级别与三大并发读异常"]
  K1 --> K3["核心点 3：并发超卖真相（TOCTOU 与丢失更新）"]
  K3 --> K4["核心点 4：乐观锁（version CAS） vs 悲观锁（FOR UPDATE）"]
  K4 --> K5["核心点 5：P4 订单扣库存、审批核销与驳回回滚落地"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | ACID 直觉、事务原子回滚与 Prisma 交互式事务 `$transaction(async (tx) => ...)` 句柄纪律 | `L2 抽象模型` | 银行转账双记账类比 + Mermaid 事务时序图 + 改错实验 | 是（`L28-D01`） |
| 2 | 数据库隔离级别（`READ COMMITTED` / `REPEATABLE READ` / `SERIALIZABLE`）与脏读/不可重复读/幻读 | `L2 抽象模型` | 会计对账快照类比 + 对照表格 + 改错实验 | 是（`L28-D01`） |
| 3 | Node.js 单线程为何仍会并发超卖（`await` 交错窗口下的 TOCTOU 与丢失更新） | `L3 反直觉陷阱` | 两人同时看白板库存类比 + Mermaid 交错时序图 + 20 并发复现实验 | 是（`L28-D02`） |
| 4 | 乐观锁（版本号 `version` CAS + 有限重试）vs 悲观锁（`SELECT ... FOR UPDATE` 行锁 + 排序防死锁）选型边界 | `L3 反直觉陷阱` | Git 冲突重试 vs 试衣间锁门类比 + 选型矩阵 + 2 组改错实验 | 是（`L28-D02`） |
| 5 | P4 订单下单预占库存、审批通过核销与审批驳回释放库存的强一致事务改造 | `L2 抽象模型` | P4 实战增量代码 + 5 条高并发/回滚自动化集成测试 | 否（直接落地 P4 项目） |

---

## 4. 弱基础学员认知盲区与卡点剖析（至少 3 条）

### 盲区 1：“Node.js 不是单线程吗？怎么可能有两个请求同时改一条数据？”
- **错误直觉**：学过 `L10` 的学员容易把“JavaScript 主线程是单线程”误解为“请求 A 没全部执行完，请求 B 根本不会开始”，因此以为 `if (stock >= qty)` 绝对安全。
- **高频卡壳场景**：写完 `const item = await repo.find(sku); if (item.stock >= 1) await repo.update(...)` 后，自己用 Postman 点一次完全正常，一上并发测试库存就变成 `-15`，百思不得其解。
- **生活化类比**：像一位厨师（单线程主循环）同时接了 20 桌的点菜单。他把第 1 桌的“查一下冰柜还剩几块牛排”交代给学徒（数据库异步 I/O）后，不会干等学徒跑回来，而是立刻去接第 2 桌、第 3 桌的同样查询。等学徒先后回报“都剩 5 块”，厨师就给 20 桌全下了单。
- **类比边界提醒**：单个同步语句块（不含 `await`）在 JS 里确实不会被中途打断，真正把“查”和“改”劈成两半、让其他请求插队的是 **`await` 挂起等待数据库网络往返的空隙**。

### 盲区 2：“只要包在 `prisma.$transaction(async (tx) => { ... })` 里，里面随便怎么写都能一起回滚，也不会超卖”
- **错误直觉**：把数据库事务当成万能“防并发保险箱”，以为只要套上一层 `$transaction`，里面既能随便调用别的 `this.prisma.xxx` 方法，又能自动阻止两个并发请求读到相同的旧库存。
- **高频卡壳场景**：
  1. 在事务回调中调用了子 Service，但子 Service 内部用的是外部 `this.prisma` 而不是传入的 `tx`，结果后半段报错回滚时，前半段早已提交落盘；
  2. 在 PostgreSQL 默认的 `READ COMMITTED` 隔离级别下，两个并发事务同时 `SELECT stock` 依然都会读到 `5`，各自 `UPDATE stock = 4` 后双双提交，发生丢失更新。
- **生活化类比**：事务像把多张草稿纸装进同一个“密封提交袋（`tx`）”，最后要么整袋盖章生效，要么整袋撕毁。如果你中途把其中一张单据直接投进了外面的大厅信箱（外部 `prisma`），撕毁袋子时大厅信箱里那张早就寄出去了；而且普通提交袋默认**不锁仓库门**，两个人可以同时看同一份库存抄回各自的袋子。
- **类比边界提醒**：事务默认保证的是**原子性（All-or-Nothing）**，并不自动等于“写前加排他锁”；防超卖必须在事务内叠加**条件更新/乐观锁版本号**或**悲观行锁（`FOR UPDATE`）**。

### 盲区 3：“乐观锁性能比悲观锁好，所以所有并发场景无脑上乐观锁就对了”
- **错误直觉**：看到“乐观锁不阻塞数据库行锁”就以为它永远更优，于是在秒杀/热点 SKU 扣库存也无脑用 `version` 乐观锁，甚至不设重试或无限 `while (true)` 重试。
- **高频卡壳场景**：20 个并发同时抢同一个热门 SKU，用 `version` 乐观锁不重试时只有 1 个人成功、19 个人报错；加了无限重试又把数据库连接池打爆形成**活锁（Livelock）**；反之，在审批这种低冲突场景如果滥用长事务 `FOR UPDATE`，又会把整个页面拖死。
- **生活化类比**：
  - **乐观锁**像“多人协作编辑同一个 Git 文件”：大家平时各改各的互不耽误，提交时如果版本号变了就冲突重试——适合**冲突少**的场景（如订单审批、修改个人资料）。
  - **悲观锁**像“商场试衣间插上门闩”：同一时间只准 1 个人进去试穿，外面的人排队等——适合**冲突极高**的热点资源（如秒杀抢最后一个 SKU 库存）。
- **类比边界提醒**：真实数据库里还有一种更轻量的折中方案——**原子条件更新**（`UPDATE inventory SET available = available - $1 WHERE sku = $2 AND available >= $1`），它在单条 SQL 内由数据库隐式加行锁并直接判断余额，既不需要应用层重试，又比长事务 `SELECT ... FOR UPDATE` 持锁时间更短。

### 盲区 4：“把调用第三方支付/发邮件的 `fetch` 放进事务里，发失败就顺便回滚数据库”
- **错误直觉**：以为把外部 HTTP 接口调用放进 `$transaction` 最安全，出异常就能回滚。
- **高频卡壳场景**：第三方接口偶尔慢 5 秒，导致数据库事务整整占住连接和行锁 5 秒；高并发一来，20 个数据库连接瞬间被占满，整个系统雪崩报错 `P2028 Transaction already closed` 或连接池超时。
- **生活化类比**：就像在银行柜台办完取款后，不让下一位客户办理，非要占着窗口等快递员从城东把发票送过来再签字——很快整个银行大厅全排死。
- **类比边界提醒**：事务里**只放纯数据库读写**，严禁放外部网络 I/O（HTTP、发邮件、上传对象存储）；外部通知应在事务提交成功后异步发出（详见 `L29` BullMQ 队列）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用零外部数据库依赖的纯 TypeScript 确定性设计，确保 `pnpm run verify:lesson -- L28` 在任何机器离线秒过，同时精准复现真实 PostgreSQL + Prisma 的底层机制。

### Demo 1：`demos/L28-D01-acid-transaction-and-isolation/`
- **包名**：`@ts-expert/demo-l28-d01-acid-transaction-and-isolation`
- **单一教学目标**：用透明的迷你事务引擎对比“非事务中途崩溃账目撕裂” vs “事务原子回滚（All-or-Nothing）”，直观暴露“事务内错用外部连接句柄导致回滚失效”陷阱，并对比 `READ COMMITTED` 与 `REPEATABLE READ` 隔离级别下的不可重复读现象。
- **剥离的噪音与预计规模**：剥离 NestJS、HTTP 路由与外部 Docker 连接，只保留 `MiniTxDb`（账户余额表 + `begin`/`commit`/`rollback` 快照 + 隔离级别切换），核心代码 `src/index.ts` 预计 `105–118` 行，配套 `src/index.test.ts` 3 条 Vitest 单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L28`
- **预期输出结构**：
  - `[实验 1] 无事务中途崩溃`：A 账户扣款 300 后崩溃，总额从 2000 撕裂为 1700；
  - `[实验 2] 交互式事务原子回滚`：事务内扣款后抛出故障，A/B 余额与总额 2000 完好无损；
  - `[实验 3] 隔离级别对比`：`READ_COMMITTED` 下同一事务前后两次读到 `1000 -> 700`（不可重复读），`REPEATABLE_READ` 下始终稳定读到快照 `1000 -> 1000`。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1A（错用外部句柄导致局部未回滚）**：
    - **实验动作**：在 `src/index.ts` 实验 2 的 `db.transaction(async (tx) => { ... })` 中，把 `tx.debit("alice", 300)` 故意改成绕过 `tx`、直接调用外部 `db.debitDirect("alice", 300)`。
    - **预期触发**：运行 `pnpm start` 后，虽然事务捕获故障并回滚，但 Alice 余额依然变成了 `700`，总账从 `2000` 凭空蒸发为 `1700`（对应单测也会直接红灯报错）。
    - **教学领悟**：彻底刻进肌肉记忆——Prisma `$transaction(async (tx) => ...)` 里每一步都必须传递并使用 `tx`，绝不能混用外部 `prisma`。
  - **实验 1B（切换隔离级别触发不可重复读）**：
    - **实验动作**：在 `src/index.ts` 实验 3 的对账事务调用中，把 `isolation: "REPEATABLE_READ"` 改成 `isolation: "READ_COMMITTED"`。
    - **预期触发**：运行 `pnpm start` 后，同一事务内第一次读到 `1000`、并发提交扣款后第二次读到 `700`，触发“不可重复读（Non-Repeatable Read）”。
    - **教学领悟**：理解 PostgreSQL 默认 `READ COMMITTED` 的真实语义，明白为什么财务对账/报表需要 `REPEATABLE READ` 快照。

### Demo 2：`demos/L28-D02-overselling-optimistic-vs-pessimistic-lock/`
- **包名**：`@ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock`
- **单一教学目标**：用 20 个并发请求抢购 5 件库存复现“先查后改”导致的严重超卖，并分别用**乐观锁（`version` CAS + 有限重试）**与**悲观锁（行级排他队列 `FOR UPDATE` + 按 SKU 字典序加锁防死锁）**修复，量化对比成功率与冲突重试次数。
- **剥离的噪音与预计规模**：剥离 NestJS/HTTP/SQL 解析，使用异步延迟窗口（`await yieldIo()`）模拟真实数据库往返，核心代码 `src/index.ts` 预计 `108–118` 行，配套 `src/index.test.ts` 3 条 Vitest 单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L28`
- **预期输出结构**：
  - `[实验 1] 无锁先查后改（20 并发抢 5 件）`：成功 `20` 单，库存变成 `-15`（严重超卖！）；
  - `[实验 2] 乐观锁 version CAS + 最多重试 10 次`：成功 `5` 单、合理拒绝 `15` 单、最终库存 `0`，并打印真实冲突重试次数；
  - `[实验 3] 悲观锁行级排队（FOR UPDATE）`：成功 `5` 单、合理拒绝 `15` 单、最终库存 `0`，重试次数 `0`（全程排队零冲突），并演示多 SKU 排序加锁顺序。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 2A（删除乐观锁 `version` 比对条件）**：
    - **实验动作**：在 `src/index.ts` 的 `tryDeductWithOptimisticLock` 中，注释掉 `if (row.version !== expectedVersion) return false;` 这一行 CAS 版本号校验。
    - **预期触发**：运行 `pnpm start` 后，实验 2 立刻退化回超卖灾难（卖出超过 5 件或库存变负），`pnpm test` 断言失败。
    - **教学领悟**：明白乐观锁的核心不是“有个 `version` 字段”，而是更新时的**原子条件校验（CAS：`WHERE version = expectedVersion`）**。
  - **实验 2B（将乐观锁重试次数降为 `0`）**：
    - **实验动作**：将实验 2 调用处的 `maxRetries: 10` 改为 `maxRetries: 0`。
    - **预期触发**：运行 `pnpm start` 后，虽然没有超卖，但 20 个并发请求中只有 `1` 人抢到、其余 `19` 人全部因版本冲突失败，仓库里还剩 `4` 件库存没卖出去（高冲突下“少卖/误杀”）。
    - **教学领悟**：切身看懂乐观锁在热点高冲突场景的局限，建立“低冲突用乐观锁、高冲突用悲观锁或原子条件扣减”的工程直觉。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p4-order-workflow-backend/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p4-order-workflow-backend/prisma/schema.prisma` — 新增 `InventoryItem` 模型（含 `sku @unique`、`availableStock`、`reservedStock`、`version @default(1)`），保留已有 `Order.version` 与 `OrderItem`，通过 `prisma validate`。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.types.ts` — `OrderEntity` 增加 `version: number` 与可选 `items?: readonly OrderLineItem[]`；新增 `InventoryItemEntity` 与 `OrderLineItem` 类型。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` — `CreateOrderSchema` 支持可选 `items`（数组含 `sku`、`quantity` 正整数，严格校验防批量赋值）；`OrderDecisionSchema` 支持可选 `expectedVersion`（正整数乐观锁版本号）。
  - `[新增]` `projects/p4-order-workflow-backend/src/orders/inventory.repository.ts` — 定义 `INVENTORY_REPOSITORY` Token、库存仓储接口与支持按 SKU 排序加行锁（模拟 `SELECT ... FOR UPDATE`）及事务快照回滚的内存实现（含可注入测试延迟钩子以复现并发竞态）。
  - `[新增]` `projects/p4-order-workflow-backend/src/orders/prisma-order-transaction.ts` — 封装真实 PostgreSQL + Prisma 交互式事务模板（`$transaction(async (tx) => ...)` + `$queryRaw` `FOR UPDATE` 按 SKU 排序防死锁 + `updateMany` `WHERE id = ? AND status = 'PENDING_APPROVAL' AND version = ?` 乐观锁校验），供连接真实 Docker Compose PG 时直接切换。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.repository.ts` — 增加基于版本号的乐观锁原子更新方法 `compareAndSwapStatus(...)` 及事务回滚支持。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.service.ts` — 将 `createOrder`/`approveOrder`/`rejectOrder` 升级为 `async` 事务操作：下单扣减 `availableStock`→`reservedStock`（任一 SKU 不足则整单原子回滚）；审批通过乐观锁推进状态并核销 `reservedStock`；审批驳回乐观锁推进状态并释放 `reservedStock` 回 `availableStock`；并发双审批必拦截其一为 `409 Conflict`。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` & `src/orders/orders.module.ts` — Controller 适配 `async` Service，新增 `GET /api/orders/inventory`（需 `order:read` 权限）查看当前实时库存；Module 注册 `INVENTORY_REPOSITORY`。
  - `[新增]` `projects/p4-order-workflow-backend/src/concurrency-transaction.test.ts` — 5 条高并发与事务一致性集成测试（20 并发抢 5 件零超卖、多 SKU 中途缺货原子回滚、审批通过核销库存、审批驳回释放库存、双经理并发审批乐观锁拦截与过期版本号拦截）。
  - `[修改]` `projects/p4-order-workflow-backend/src/app.module.test.ts` & `src/rbac-audit.test.ts` — 适配 `version` 字段与异步方法，确保既有 13 条测试 100% 全绿。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate`（Schema 合法）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck`（0 错）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run test`（4 套共 18+ 条测试全绿）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 数据库事务与 ACID（Database Transaction / `ACID`） | 第 2.1 节 | 把多条数据库操作打包成一个“要么全成功、要么全回滚”的原子工作单元，具备原子性、一致性、隔离性、持久性四大保障 |
| 交互式事务（Interactive Transaction / `prisma.$transaction`） | 第 2.2 节 | Prisma 中允许在回调函数内通过专属 `tx` 客户端混合执行查询、业务判断与多表写入的事务模式，遇异常自动全量回滚 |
| 隔离级别（Isolation Level / `READ COMMITTED` / `REPEATABLE READ` / `SERIALIZABLE`） | 第 2.3 节 | 数据库控制并发事务之间“能互相看见多少中间结果”的严格程度档位，PostgreSQL 默认使用 `READ COMMITTED` |
| 脏读、不可重复读与幻读（Dirty Read / Non-Repeatable Read / Phantom Read） | 第 2.3 节 | 并发事务下由低到高三类经典读异常：读到未提交的草稿（脏读）、同一事务两次读同一行值变了（不可重复读）、同一条件两次查出行数变了（幻读） |
| 竞态条件与丢失更新（Race Condition / Lost Update） | 第 3.1 节 | 多个并发请求交错执行“先查后改”时，后提交的写入盲目覆盖了先提交的修改，导致库存超卖或余额凭空丢失 |
| 乐观锁与比较并交换（Optimistic Locking / `CAS` / `version`） | 第 3.2 节 | 读数据时不加锁，更新时在 `WHERE` 条件中比对版本号（`version = expected`）并递增，若影响行数为 0 则判定冲突并拒绝或有限重试 |
| 悲观锁与行级排他锁（Pessimistic Locking / `SELECT ... FOR UPDATE`） | 第 3.3 节 | 读取数据时立刻对目标行加排他锁，强制其他并发事务排队等待当前事务提交后再读，适合热点高冲突扣库存 |
| 死锁与加锁排序（Deadlock / Lock Ordering） | 第 3.3 节 | 事务 A 锁住行 1 等行 2、事务 B 锁住行 2 等行 1 造成的永久互相卡死；约定所有事务按主键/SKU 字典序加锁可从根源消除环路等待 |
| 长事务与连接池耗尽（Long-Running Transaction / Connection Pool Exhaustion） | 第 4.2 节 | 在数据库事务内夹带外部 HTTP 请求或耗时计算导致事务久不提交，持续霸占行锁与数据库连接，最终拖垮整个后端服务 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `sequenceDiagram`（并发超卖时序图）：展示请求 A 与请求 B 如何在 `await` 查询间隙同时读到 `stock = 5`，各自扣减为 `4` 并双双覆盖写入的“丢失更新”全过程。
  2. `flowchart LR`（高并发锁机制选型与 P4 库存状态流转图）：对比“低冲突审批 → 乐观锁 `version` CAS”与“高冲突扣库存 → 悲观锁 `FOR UPDATE` / 原子条件更新”，并标明 `availableStock ↔ reservedStock → 已核销` 的事务边界。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 为什么在 `prisma.$transaction(async (tx) => ...)` 里调用了另一个方法，报错后前半段数据没有回滚？（混用了外部 `this.prisma` 而不是透传 `tx`）
  2. 为什么单线程 Node.js 跑 `Promise.all([buy(), buy()])` 依然会发生超卖？（`await` 交错窗口导致 TOCTOU）
  3. Prisma 报 `P2028: Transaction API error: Unable to start a transaction in the given time` 或 `Transaction already closed` 怎么排查？（长事务超时默认 5s 或外部 HTTP 塞进了事务）
  4. 多商品批量下单时偶发 PostgreSQL 报 `40P01 deadlock detected` 怎么办？（两个请求分别按 `[A, B]` 和 `[B, A]` 顺序加锁，必须先 `sort()` 统一按 SKU 字典序加锁）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① ACID 中哪个特性由回滚保证，哪个由隔离级别保证；② 为什么在 PostgreSQL 默认 `READ COMMITTED` 下单纯套一层 `$transaction` 仍然防不住并发超卖。
  - 排错/读代码题（2 题）：① 给一段在 `$transaction(async (tx) => ...)` 内混用 `this.prisma` 且夹带 `await sendEmail()` 的代码，找出 2 处致命缺陷；② 给一段只写 `prisma.order.update({ where: { id }, data: { version: { increment: 1 } } })` 却漏写 `where: { version: expectedVersion }` 的“假乐观锁”代码，指出为何失效。
  - 动手拓展题（1 题）：在 P4 中新增“员工取消自己的待审批订单（`POST /api/orders/:id/cancel`）”接口，要求在事务内使用乐观锁将状态改为 `CANCELLED` 并原子释放 `reservedStock` 回 `availableStock`。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 成长期“练审查”阶段）：
  - 专门训练学员审查 AI 编写并发/事务代码时的 4 大高频盲区：① 写出无锁“先查后改”却声称线程安全；② `$transaction` 内漏传 `tx` 退化为非事务；③ 乐观锁漏写 `where: { version }` 条件或漏判 `count === 0`；④ 把 `fetch`/发邮件塞进事务块或批量加锁未排序导致死锁。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
