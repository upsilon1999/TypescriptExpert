# `L28`：数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L10（异步与事件循环）](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L21（Prisma 与关系型数据库）](../../phase-03-backend-foundations/L21-relational-db-and-prisma/02-lesson.md)、[L27（RBAC/ABAC 与审计日志）](../L27-rbac-abac-and-audit-logging/02-lesson.md) | **关联 Demo**：`demos/L28-D01-acid-transaction-and-isolation`、`demos/L28-D02-overselling-optimistic-vs-pessimistic-lock` | **关联项目**：`projects/p4-order-workflow-backend`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话说清 **ACID** 四大特性，并解释为什么单线程的 Node.js 遇到 `await` 查库后再改库依然会发生严重超卖（**竞态条件与丢失更新**）。
- [ ] 独立运行 `L28-D01`，区分**非事务崩溃撕裂**与**交互式事务原子回滚**，避开“在 `prisma.$transaction` 里错用外部 `prisma` 句柄”的高频线上故障，并辨别脏读、不可重复读与幻读。
- [ ] 独立运行 `L28-D02`，在 20 并发抢购 5 件库存的压测中复现超卖，并分别用**乐观锁（`version` CAS + 有限重试）**与**悲观锁（`SELECT ... FOR UPDATE` 行锁 + 排序防死锁）**修复。
- [ ] 在实战项目 `projects/p4-order-workflow-backend` 中落地“下单预占库存 → 审批通过核销 / 审批驳回释放库存”的强一致事务边界与并发审批乐观锁，并跑通全部 19 条自动化测试。
- [ ] 掌握专门针对 AI 生成并发与事务代码的 4 条红线审查清单。

### 课前 1 分钟环境检查
在仓库根目录打开终端，确认 Node.js、pnpm 以及 P4 上一课基线测试正常：

```powershell
node -v
pnpm -v
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课我们给企业订单审批系统装上了铜墙铁壁的权限门禁与防篡改审计账本。你兴高采烈地上线了采购平台，第一天做了一次“部门福利采购”：仓库里只剩 **5 台 4K 显示器**，上午 10 点整，**20 名员工在同一毫秒点了“提交采购单”**。

你的代码看起来合情合理：
1. 查一下仓库里显示器还剩几台：`if (stock >= 1)`；
2. 扣掉 1 台库存，创建采购单。

可 1 秒后财务系统炸了锅——**20 个人全部下单成功，数据库里的库存变成了 `-15`！** 更糟的是，另一边有位员工采购了一套“笔记本 + 显示器”组合，笔记本刚扣完库存，轮到显示器时发现没货报错了，结果笔记本的库存却再也没还回来；两位部门经理手快在同一瞬间点了同一笔订单的“通过”，系统竟然扣了两遍预占库存！

**为什么自己拿 Postman 单步测试 100% 正常的代码，一上真实并发就会把库存扣成负数、把账本撕成两半？** 今天我们就用两场直观的本地实验和一套企业级事务架构，把数据库事务、隔离级别、乐观锁与悲观锁一次吃透。

---

## 3. 核心概念精讲

### 3.1 数据库事务与 ACID：把多步写入装进“密封提交袋”

> **新术语解释**：**数据库事务与 ACID（Database Transaction / `ACID`）** —— 把多条相关的数据库操作打包成一个“要么全部成功生效、要么全部撤销回滚”的原子工作单元。`ACID` 是它的四块基石：
> - **A（Atomicity 原子性）**：同生共死，中间任意一步失败就整包回滚；
> - **C（Consistency 一致性）**：事务前后业务总账和约束（如库存不能为负、借贷总额相等）保持合法；
> - **I（Isolation 隔离性）**：多个并发事务彼此隔离，不互相看到对方写到一半的半成品；
> - **D（Durability 持久性）**：一旦提交（Commit）成功，就算下一秒机房断电，数据也已经写盘不会丢失。

**生活化类比**：银行转账（Alice 给 Bob 转 300 元）就像把“Alice 账本减 300”和“Bob 账本加 300”两张凭条装进同一个**密封提交袋**。只有两张凭条都写好并盖下“提交（Commit）”钢印，改动才会同时生效；只要中途停电或 Bob 账户冻结，整只袋子直接撕毁（Rollback），Alice 的 300 元一分不少。

> **类比边界提醒**：事务默认保证的是**原子性（All-or-Nothing）**，**并不自动等于“写前锁住整个仓库”**。如果两个并发事务同时打开各自的提交袋去读库存，它们依然可能读到同一份旧库存——防超卖还需要下面要学的锁机制配合。

### 3.2 Prisma 交互式事务与 `tx` 句柄纪律

> **新术语解释**：**交互式事务（Interactive Transaction / `prisma.$transaction`）** —— Prisma 中允许你在异步回调函数里通过专属参数 `tx` 混合执行“查询 → 业务判断 → 多表写入”的事务写法。只要回调函数正常返回，Prisma 自动提交；只要内部 `throw` 任何异常，Prisma 自动回滚。

标准写法长这样：

```ts
await prisma.$transaction(async (tx) => {
  // 铁律：事务内的每一步读写，必须全部使用回调参数 tx，严禁混用外部 this.prisma！
  await tx.inventoryItem.updateMany({ ... });
  await tx.order.create({ ... });
});
```

新手最高频的翻车点是：在 `$transaction(async (tx) => ...)` 里调用了另一个子方法，而那个子方法内部用的是外部 `this.prisma` 而不是透传进去的 `tx`。这就像把第一张凭条直接投进了大厅邮筒而不是密封提交袋——后半段报错回滚时，前半段早已经寄出去了！

### 3.3 隔离级别与三大并发读异常

> **新术语解释**：**隔离级别（Isolation Level）** —— 数据库用来调节“并发事务之间能互相看到多少中间变化”的档位开关，从宽松到严格常见有 `READ UNCOMMITTED`、`READ COMMITTED`、`REPEATABLE READ`、`SERIALIZABLE`。**PostgreSQL 默认隔离级别是 `READ COMMITTED`**。

> **新术语解释**：**脏读、不可重复读与幻读（Dirty Read / Non-Repeatable Read / Phantom Read）** —— 并发事务下由低到高三类经典读异常：
> 1. **脏读（Dirty Read）**：读到了别人**还没提交**、稍后可能会回滚的草稿数据（PostgreSQL 从不发生脏读）；
> 2. **不可重复读（Non-Repeatable Read）**：同一个事务里，第 1 次读 Alice 余额是 `1000`，几毫秒后并发事务提交扣款 `300`，第 2 次再读同一行变成了 `700`；
> 3. **幻读（Phantom Read）**：同一个事务里，两次按相同条件查询“待审批订单列表”，第二次突然多出几行别人刚刚新插入并提交的记录。

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | 典型适用场景 |
| :--- | :---: | :---: | :---: | :--- |
| `READ COMMITTED`（PostgreSQL 默认） | 不会 | **可能发生** | **可能发生** | 90% 常规业务 CRUD（配合条件更新或行锁） |
| `REPEATABLE READ` | 不会 | 不会（快照一致） | PostgreSQL 多版本并发控制（`MVCC`，Multi-Version Concurrency Control，即通过保留旧版本快照让读写互不阻塞）下也基本避免 | 财务对账、月度汇总报表（同一事务多次查询口径一致） |
| `SERIALIZABLE` | 不会 | 不会 | 不会 | 极端强一致账务核心（冲突时会直接抛错要求应用层重试，吞吐最低） |

### 3.4 为什么单线程 Node.js 依然会并发超卖？

> **新术语解释**：**竞态条件、TOCTOU 与丢失更新（Race Condition / `TOCTOU` / Lost Update）** —— 当多个并发请求交错执行“先检查（Check）→ 再使用/修改（Use）”时，在这两步之间的时间差里数据已经被别人改掉了，这种经典漏洞叫 **TOCTOU（Time-Of-Check to Time-Of-Use，检查与使用时间差）**；由此导致程序的最终结果取决于偶然的时间先后顺序（竞态条件），且后提交的写入盲目覆盖先提交的修改（丢失更新）。

**生活化类比**：Node.js 单线程就像一位主厨同时接 20 桌点单。他让学徒（数据库异步 I/O）去冰柜查第 1 桌的牛排库存后，不会站着发呆，而是趁 `await` 等待的 2 毫秒立刻接了第 2 桌到第 20 桌的查询。结果 20 桌全部收到回报“冰柜还剩 5 块”，主厨一拍板，20 桌全下了单！

```mermaid
sequenceDiagram
  participant A as 请求 A
  participant B as 请求 B
  participant DB as 数据库 (stock=5)
  A->>DB: 1. SELECT stock (读到 5)
  Note over A: await 挂起等待 I/O，事件循环切给 B
  B->>DB: 2. SELECT stock (也读到 5!)
  A->>DB: 3. 判断 5>=1，UPDATE stock = 4
  B->>DB: 4. 判断 5>=1，UPDATE stock = 4 (丢失更新!)
  Note over DB: 卖出了 2 件，库存却只扣了 1 件!
```

> **类比边界提醒**：单个不含 `await` 的同步代码块在 JS 主线程里确实不会被中途打断；真正把“查”和“改”劈成两半的是 **`await` 挂起等待数据库网络往返的空隙**。

### 3.5 防超卖双剑客：乐观锁 vs 悲观锁

> **新术语解释**：**乐观锁与比较并交换（Optimistic Locking / `CAS` / `version`）** —— 假定平时冲突很少，读取时不加锁，而是在表里维护一个递增版本号 `version`；更新时在 `WHERE` 条件里写死 `WHERE id = ? AND version = expectedVersion` 并把 `version + 1`。如果数据库返回影响行数 `count === 0`，说明这期间被别人改过了，直接报 `409 Conflict` 或执行有限次重试。

> **新术语解释**：**悲观锁与行级排他锁（Pessimistic Locking / `SELECT ... FOR UPDATE`）** —— 假定冲突必然发生，在事务中读取目标行时直接加上排他锁（`FOR UPDATE`），强制其他并发事务排队等待当前事务提交或回滚后才能读到最新值并继续扣减。

> **新术语解释**：**死锁与加锁排序（Deadlock / Lock Ordering）** —— 事务 1 锁住了商品 A 等商品 B，同时事务 2 锁住了商品 B 等商品 A，双方永远互等卡死，这就是死锁。工程界最简单有效的治本铁律是**全局按主键/SKU 字典序排序后再加锁**：所有人都先锁 `SKU-A` 再锁 `SKU-B`，环路等待彻底消失！

```mermaid
flowchart LR
  Req["高并发写请求"] --> Judge{"写冲突频率高吗？"}
  Judge -->|"低冲突 (如订单审批/改资料)"| Opt["乐观锁 version CAS\nWHERE id=? AND version=?\ncount=0 返回 409"]
  Judge -->|"高冲突 (如秒杀/热点SKU扣库存)"| Pes["悲观锁 SELECT ... FOR UPDATE\n按 SKU 字典序加锁防死锁\n或单条 SQL 条件扣减"]
  Pes --> State["P4 库存事务状态机\navailableStock -> reservedStock"]
  Opt --> Approve{"审批结果"}
  Approve -->|"通过 APPROVED"| Commit["核销 reservedStock"]
  Approve -->|"驳回 REJECTED"| Release["释放回 availableStock"]
```

| 维度 | 乐观锁（`version` CAS） | 悲观锁（`SELECT ... FOR UPDATE`） | 单条原子条件更新（`WHERE stock >= qty`） |
| :--- | :--- | :--- | :--- |
| **生活类比** | 多人改同一个 Git 文件，提交冲突再重试 | 商场试衣间插门闩，外面排队等 | 自动售货机投币出货，一次机械动作完成判余+减库 |
| **加锁时机** | 读时不加锁，仅更新瞬间校验版本 | 读时立刻加行锁，直到事务结束释放 | 仅单条 `UPDATE` 语句执行瞬间隐式行锁 |
| **高冲突表现** | 大量冲突重试，不设上限易引发**活锁（Livelock）**——即大家都在拼命冲突重试、互相撞车，谁也推进不了（像两人在窄走廊迎面同时左右闪躲卡在原地） | 排队串行，零冲突重试，但长事务易阻塞 | 持锁极短、吞吐最高，适合简单数值扣减 |
| **P4 最佳落点** | **订单审批/驳回**（防止双经理并发重复审批） | **多 SKU 批量下单预占库存**（按 SKU 排序锁行） | 单行简单库存/额度扣减 |

> **类比边界提醒**：乐观锁并不是“永远不加锁”——数据库在执行 `UPDATE ... WHERE version = ?` 的那一瞬间依然会短暂锁住这一行以保证原子性，区别在于它不在“读→业务计算→写”的整个窗口里长期霸占行锁。

---

## 4. 最小化独立 Demo 演练

> 为了剥离外部数据库配置与框架噪音，我们准备了 2 个零外部依赖、100% 确定性的本地实验室，让你用肉眼亲历账目撕裂、隔离快照、并发超卖与锁机制修复。

### 4.1 Demo 1：ACID 事务原子回滚与隔离级别对照实验

- **所在目录**：`demos/L28-D01-acid-transaction-and-isolation/`
- **本 Demo 只讲透一件事**：对比无事务崩溃撕裂 vs 事务原子回滚，直观暴露“错用外部句柄”陷阱与 `READ_COMMITTED` vs `REPEATABLE_READ` 读快照差异。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run typecheck
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run test
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== L28-D01 实验 1：无事务中途崩溃（账目撕裂） ===
故障原因: 入账前网络闪断，进程崩溃
结果: alice=700, bob=1000, 总额=1700 (原总额 2000，凭空蒸发 300!)

=== L28-D01 实验 2：交互式事务原子回滚（All-or-Nothing） ===
故障原因: 入账前网络闪断，触发事务回滚
结果: alice=1000, bob=1000, 总额=2000 (资金零损失)

=== L28-D01 实验 3：隔离级别对比（并发扣款 300 期间两次读取） ===
READ_COMMITTED  : 第1次=1000, 第2次=700 (触发不可重复读)
REPEATABLE_READ : 第1次=1000, 第2次=1000 (事务内快照稳定)
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L28-D01-acid-transaction-and-isolation/src/index.ts`，重点看 `MiniTxDb.transaction()`（第 `34–70` 行）：

```ts
  async transaction<T>(
    work: (tx: TxHandle) => Promise<T>,
    isolation: IsolationLevel = "READ_COMMITTED",
  ): Promise<T> {
    // 事务开启时拍下快照；staging 保存本事务尚未提交的草稿写入
    const snapshot = new Map(this.committed);
    const staging = new Map<string, number>();

    const tx: TxHandle = {
      readBalance: (account) => {
        if (staging.has(account)) return staging.get(account) ?? 0;
        // REPEATABLE_READ 始终读开局快照；READ_COMMITTED 每次读最新已提交数据
        return (isolation === "REPEATABLE_READ" ? snapshot : this.committed).get(account) ?? 0;
      },
      debit: (account, amount) => {
        const current = tx.readBalance(account);
        if (current < amount) throw new Error(`余额不足：${account} 当前 ${current} < ${amount}`);
        staging.set(account, current - amount);
      },
      credit: (account, amount) => {
        staging.set(account, tx.readBalance(account) + amount);
      },
    };

    try {
      const result = await work(tx);
      // 全部成功才一次性原子提交（Commit）
      for (const [account, balance] of staging.entries()) {
        this.committed.set(account, balance);
      }
      return result;
    } catch (error) {
      // 任何异常自动丢弃 staging（Rollback），主表纹丝不动
      staging.clear();
      throw error;
    }
  }
```

- **第 `39–40` 行**：开启事务时建立两份结构——`snapshot`（事务开始那一刻的只读照片）和 `staging`（本事务专属的草稿纸）。
- **第 `43–47` 行**：如果本事务自己已经改过某个账户，优先读草稿纸；否则 `REPEATABLE_READ` 读开局照片 `snapshot`，而 `READ_COMMITTED` 读主表 `this.committed` 最新已提交值。
- **第 `58–69` 行**：只有 `work(tx)` 完整跑完才把草稿纸一次性刷回主表；任何 `throw` 都会直接清空草稿纸，实现原子回滚。

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1A（事务内错用外部连接句柄）：**
1. 打开 `demos/L28-D01-acid-transaction-and-isolation/src/index.ts`，找到第 `90–93` 行：
   ```ts
   await txDb.transaction(async (tx) => {
     tx.debit("alice", 300);
     throw new Error("入账前网络闪断，触发事务回滚");
   });
   ```
2. 把第 `91` 行 `tx.debit("alice", 300);` 临时改成绕过 `tx` 直接写主表：
   ```ts
   await txDb.transaction(async (tx) => {
     void tx;
     txDb.debitDirect("alice", 300);
     throw new Error("入账前网络闪断，触发事务回滚");
   });
   ```
3. 运行 `pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run start`，你会看到实验 2 惨遭破坏：
   ```text
   === L28-D01 实验 2：交互式事务原子回滚（All-or-Nothing） ===
   故障原因: 入账前网络闪断，触发事务回滚
   结果: alice=700, bob=1000, 总额=1700 (资金零损失)
   ```
4. **底层启示**：哪怕代码套在 `prisma.$transaction(async (tx) => ...)` 里，只要有一行误用了外部 `this.prisma`，这行就脱离了事务回滚保护！
5. **实验收尾**：把代码改回 `tx.debit("alice", 300);`。

**改错实验 1B（降级隔离级别触发不可重复读）：**
1. 打开同一文件第 `120` 行，将 `repeatableRead: await runAudit("REPEATABLE_READ")` 临时改成 `repeatableRead: await runAudit("READ_COMMITTED")`。
2. 重新运行 `start`，你会看到第 2 次读取立刻从 `1000` 变成了 `700`：
   ```text
   REPEATABLE_READ : 第1次=1000, 第2次=700 (事务内快照稳定)
   ```
3. **实验收尾**：改回 `"REPEATABLE_READ"`，运行 `test` 确认 3 条单测恢复全绿。

---

### 4.2 Demo 2：20 并发防超卖：无锁 vs 乐观锁 vs 悲观锁

- **所在目录**：`demos/L28-D02-overselling-optimistic-vs-pessimistic-lock/`
- **本 Demo 只讲透一件事**：亲眼复现 20 个并发请求抢购 5 件库存时的严重超卖，并量化对比乐观锁 CAS（含冲突重试）与悲观锁排他队列的真实表现。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run typecheck
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run test
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run start
```

**预期输出：**

```text
=== L28-D02 20 并发抢购 5 件库存对照实验 ===
[1] 无锁先查后改 : 成功=20, 拒绝=0, 剩余库存=-15, 是否超卖=true
[2] 乐观锁 CAS   : 成功=5, 拒绝=15, 冲突重试=85次, 剩余库存=0, 是否超卖=false
[3] 悲观锁排他队列: 成功=5, 拒绝=15, 冲突重试=0次, 剩余库存=0, 是否超卖=false
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L28-D02-overselling-optimistic-vs-pessimistic-lock/src/index.ts`：

1. **悲观锁核心 `RowMutex` 与 `lockMany`（第 `20–41` 行，其中 `lockMany` 为第 `23–40` 行）**：
   ```ts
   class RowMutex {
     private readonly tails = new Map<string, Promise<void>>();

     async lockMany<T>(keys: readonly string[], task: () => Promise<T>): Promise<T> {
       // 防死锁铁律：所有事务统一按主键/SKU 字典序加锁，彻底消灭环路等待
       const orderedKeys = [...new Set(keys)].sort();
       const releases: Array<() => void> = [];
       for (const key of orderedKeys) {
         const prev = this.tails.get(key) ?? Promise.resolve();
         let release!: () => void;
         const next = new Promise<void>((resolve) => { release = resolve; });
         this.tails.set(key, prev.then(() => next));
         await prev;
         releases.push(release);
       }
       try {
         return await task();
       } finally {
         for (const release of releases.reverse()) release();
       }
     }
   }
   ```
   - **第 `25` 行**：先去重并 `.sort()` 按字典序排列所有要锁的键，确保无论调用方传 `["B", "A"]` 还是 `["A", "B"]`，底层加锁顺序永远一致。
   - **第 `27–34` 行**：用 Promise 链表为每一行建立排他等待队列——后来者必须 `await prev` 等前一个事务在 `finally` 里释放锁后才能进入。

2. **乐观锁核心 `tryCasDeduct`（第 `66–72` 行）**：
   ```ts
   const tryCasDeduct = (expectedVersion: number, nextStock: number): boolean => {
     // 等价于 SQL: UPDATE stock SET stock = nextStock, version = version + 1 WHERE sku = ? AND version = expectedVersion
     if (row.version !== expectedVersion) return false;
     row.stock = nextStock;
     row.version += 1;
     return true;
   };
   ```
   - 注意看实测输出里一个惊人的数字：20 个并发同时抢 5 件货，乐观锁虽然保证了零超卖，但足足触发了 **85 次冲突重试**！而悲观锁排他队列重试次数是 **0 次**。

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 2A（拆掉乐观锁 `version` 比对，目击丢失更新）：**
1. 打开 `demos/L28-D02-overselling-optimistic-vs-pessimistic-lock/src/index.ts` 第 `66–68` 行，把第 `68` 行 `if (row.version !== expectedVersion) return false;` 注释掉（并将参数改为 `_expectedVersion`）。
2. 运行 `pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run start`，观察结果：
   ```text
   [2] 乐观锁 CAS   : 成功=20, 拒绝=0, 冲突重试=0次, 剩余库存=4, 是否超卖=true
   ```
3. **人话翻译**：20 个人全部卖出成功，但仓库里竟然还“剩 4 件”——因为所有人拿着旧快照 `5 - 1 = 4` 互相覆盖了！这就叫**丢失更新（Lost Update）**。
4. 立刻恢复版本号比对代码。

**改错实验 2B（把乐观锁重试次数降为 `0`，体验高冲突下的误杀少卖）：**
1. 打开同一文件第 `115` 行，将 `const optimistic = await runOptimisticLock(20, 5, 10);` 改为 `const optimistic = await runOptimisticLock(20, 5, 0);`。
2. 重新运行 `start`，你会看到：
   ```text
   [2] 乐观锁 CAS   : 成功=1, 拒绝=19, 冲突重试=0次, 剩余库存=4, 是否超卖=false
   ```
3. **底层启示**：20 个请求同时读到 `version = 1`，只有第 1 个人把版本升到 `2`，其余 19 人没有重试机会全部失败，明明还有 4 件货却卖不出去！因此热点秒杀高冲突场景优先选悲观锁或单条 SQL 条件扣减，低冲突场景（如审批）优先选乐观锁。
4. **实验收尾**：改回 `10`，运行 `pnpm run verify:lesson -- L28` 确认两个 Demo 全部全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 PostgreSQL MVCC 如何做到“读写不互相阻塞”？
在真实的 PostgreSQL 底层，事务隔离并不是靠“一读就锁整张表”实现的，而是靠 **多版本并发控制（MVCC）**：每次 `UPDATE` 并不是原地擦除旧数据，而是写出一行带新事务编号（`xmin`）的新版本数据，旧版本暂留给还在运行中的旧事务读取。
- 在 `READ COMMITTED` 下，每条 `SELECT` 语句开始时都会重新拍一张“当前已提交事务名单”的快照，所以同一事务内两次查询可能看到不同值；
- 在 `REPEATABLE READ` 下，整个事务只在第一条查询时拍一次快照，后续不管别的事务提交了多少次，本事务看到的始终是开局那一刻的稳定世界。

### 5.2 企业级红线：为什么绝不能把外部 HTTP/发邮件塞进事务？

> **新术语解释**：**长事务与连接池耗尽（Long-Running Transaction / Connection Pool Exhaustion）** —— 在数据库事务内夹带耗时外部网络调用（如调用微信支付接口、发送审批通知邮件、上传 OSS），导致事务长达数秒不提交，持续霸占数据库行锁与连接池连接，并发一来立刻把整个后端服务拖垮。

Prisma 交互式事务默认超时只有 **5 秒（`timeout: 5000`）**，一旦超时就会抛出经典报错 `P2028: Transaction already closed`。正确架构是：
1. **事务内只放纯数据库读写**（通常几毫秒内提交释放锁）；
2. **外部通知与异步任务放到事务提交成功之后执行**（下节课 `L29` 我们就会用 BullMQ 任务队列优雅承接）。

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

现在我们把本课的事务、悲观行锁防超卖与乐观锁防并发重复审批完整落地到企业级审批系统 P4 中！

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p4-order-workflow-backend/prisma/schema.prisma` | 新增 `InventoryItem` 模型（`sku @unique`、`availableStock`、`reservedStock`、`version`） |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.types.ts` | `OrderEntity` 增加 `version` 与可选 `items`；新增 `InventoryItemEntity` 与 `OrderLineItem` |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` | `CreateOrderSchema` 支持可选 `items`（严格校验）；`OrderDecisionSchema` 支持可选 `expectedVersion` |
| `新增` | `projects/p4-order-workflow-backend/src/orders/inventory.repository.ts` | 封装 `INVENTORY_REPOSITORY` Token、按 SKU 字典序加行锁（防死锁）与异常自动快照回滚的库存仓储 |
| `新增` | `projects/p4-order-workflow-backend/src/orders/prisma-order-transaction.ts` | 生产级 PostgreSQL + Prisma `$transaction(async (tx) => ...)` 交互式事务模板（`FOR UPDATE` 悲观锁 + `updateMany` 乐观锁） |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.repository.ts` | 新增 `compareAndSwap(id, expectedVersion, nextOrder)` 乐观锁原子更新方法 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.service.ts` | 升级下单预占库存（缺货原子回滚）、审批通过核销库存、审批驳回释放库存与双审批乐观锁拦截 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` & `orders.module.ts` | 适配异步 Service，新增 `GET /api/orders/inventory` 端点并注册 `INVENTORY_REPOSITORY` |
| `新增` | `projects/p4-order-workflow-backend/src/concurrency-transaction.test.ts` | 6 条高并发防超卖、多 SKU 回滚、核销/释放库存与并发审批乐观锁集成测试 |

### 关键实现解析

1. **生产级 Prisma 交互式事务模板（`src/orders/prisma-order-transaction.ts`）**：
   - **下单预占库存**：先把 `items` 按 `sku` 字典序排序，再在 `prisma.$transaction(async (tx) => ...)` 内逐个执行 `SELECT sku, available_stock FROM inventory_items WHERE sku = $1 FOR UPDATE`，最后通过 `tx.inventoryItem.updateMany` 原子把数量从 `availableStock` 转入 `reservedStock`。任一 SKU 库存不足直接抛出 `ConflictException`，数据库自动回滚前序所有 SKU 的扣减。
   - **审批通过/驳回**：通过 `tx.order.updateMany({ where: { id, status: "PENDING_APPROVAL", version: expectedVersion }, data: { status: targetStatus, version: { increment: 1 } } })` 实现数据库级乐观锁。只要 `result.count === 0`，说明订单已被其他审批人抢先处理，立刻抛 `409 Conflict` 并回滚整个事务。

2. **路由声明顺序细节（`src/orders/orders.controller.ts`）**：
   - 新增的静态路由 `@Get("inventory")` 必须写在动态参数路由 `@Get(":id")` 之前，否则 Fastify 路由匹配会把 `"inventory"` 当成 `:id` 参数并被 `OrderIdParamSchema` 拒之门外。

3. **多 SKU 合并去重与排序防死锁（`src/orders/orders.service.ts`）**：
   - 在加锁前先用 `normalizeOrderItems()` 合并同一订单里重复出现的 SKU 并按字典序排序，既防止重复加锁导致自身死锁，又确保所有并发订单的加锁顺序全局一致。

### 项目级验收命令

在仓库根目录依次执行（注意 `prisma validate` 需要读取 `DATABASE_URL` 环境变量）：

```powershell
# 1. 校验 Prisma Schema（含新增 InventoryItem 模型）
$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/order_workflow"; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 2. 运行严格类型检查
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck

# 3. 运行全量 4 套共 19 条测试（含 20 并发抢购与双经理并发审批测试）
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

预期结果：Prisma Schema 校验通过，`typecheck` 零报错，4 套测试文件共 `19 passed` 全部绿灯！

---

## 7. 高频报错与踩坑 FAQ

### Q1：我已经用了 `prisma.$transaction(async (tx) => ...)`，为什么后半段报错后，前半段扣掉的库存没有回滚？
- **根因解析**：99% 是因为在事务回调内部（或被它调用的子 Service 方法里）不小心用了外部的 `this.prisma` 而不是把 `tx` 传进去。用外部 `this.prisma` 发出的 SQL 走的是另一条独立连接，不受当前事务回滚管辖。
- **一步步修复法**：
  1. 全局检查事务回调及所有被调用的子方法签名，确保把 `tx` 作为参数显式透传下去；
  2. 永远只在事务回调内使用 `tx.xxx`，绝不混用 `this.prisma.xxx`。

### Q2：为什么 Prisma 线上偶发 `P2028: Transaction API error: Unable to start a transaction in the given time` 或 `Transaction already closed`？
- **根因解析**：通常是**长事务**导致的——把第三方 HTTP 调用、发送邮件或大文件导出塞进了 `$transaction` 里，超过了 Prisma 默认 5 秒超时阈值，或占满连接池让新事务排不上队。
- **一步步修复法**：
  1. 立刻把所有外部网络 I/O（`fetch`/邮件/短信）移出 `$transaction` 代码块，放到事务提交成功之后；
  2. 如确实有大批量合法纯 SQL 操作，才在 `$transaction(fn, { maxWait: 3000, timeout: 10000 })` 中谨慎微调超时，绝不靠无限调大超时掩盖长事务。

### Q3：批量下单多件商品时，PostgreSQL 偶发 `40P01: deadlock detected` 怎么办？
- **根因解析**：请求 1 先锁 `SKU-A` 再等 `SKU-B`，请求 2 先锁 `SKU-B` 再等 `SKU-A`，形成了环路等待，PostgreSQL 死锁检测器被迫杀掉其中一个事务。
- **一步步修复法**：
  1. 在进入 `FOR UPDATE` 加锁前，对所有商品行先合并相同 SKU 并按 `sku` 字典序 `.sort()`；
  2. 在最外层对偶发 `40P01`（Prisma 错误码 `P2034`）做好有限次数（如最多 3 次）**退避重试**（每次重试前逐步拉长等待时间，例如等 20ms → 40ms → 80ms，错开并发高峰再试，避免再次瞬间撞车）。

### Q4：我的乐观锁写了 `version: { increment: 1 }`，为什么并发测试还是被覆盖了？
- **根因解析**：只给 `data` 写了 `version: { increment: 1 }`，却**漏掉了 `where` 条件里的 `version: expectedVersion`**，或者没检查 `updateMany` 返回的 `count === 0`！
- **一步步修复法**：
  1. 确认 `where` 中同时包含主键与 `version: expectedVersion`；
  2. 紧接着判断 `if (result.count === 0) throw new ConflictException(...)`，绝不忽略返回值。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：在 PostgreSQL 默认隔离级别（`READ COMMITTED`）下，小王把“先 `SELECT stock`，判断 `stock >= 1` 后再 `UPDATE stock = stock - 1`”包进了 `prisma.$transaction(async (tx) => ...)`。请问这样能彻底防止 20 个并发请求超卖吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**不能！依然会严重超卖。**
- **原理解析**：`$transaction` 默认只保证**原子性（All-or-Nothing）**，并不会给普通 `SELECT` 加排他锁。在 `READ COMMITTED` 下，20 个并发事务可以同时读到 `stock = 5`，各自算完后双双把库存改错（丢失更新）。必须叠加悲观行锁（`SELECT ... FOR UPDATE`）、单条条件更新（`WHERE stock >= qty`）或乐观锁版本号校验（`WHERE version = expectedVersion`）才能防超卖。

</details>

**题 2**：同样是防并发冲突，为什么在 P4 中我们给“**下单扣库存**”用悲观行锁，而给“**经理审批订单**”用乐观锁（`version` CAS）？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为两者的**并发冲突概率**截然不同。
- **原理解析**：热门 SKU 下单可能出现几十人同时抢同一行库存的高冲突，用乐观锁会产生大量无效重试（如 Demo 2 里的 85 次重试）甚至活锁，悲观锁排队或原子条件扣减更稳；而同一笔订单被两位经理在同一毫秒点击审批属于极低概率冲突，用乐观锁 `version` CAS 零阻塞开销，万一撞车直接给慢半拍的经理返回 `409 Conflict` 提示刷新即可。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段订单审批事务代码里藏着 **2 处致命线上隐患**，请先不运行，凭直觉指出它们在哪里、会导致什么事故，以及如何修复：

```ts
async function approveOrderBad(orderId: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order || order.status !== "PENDING_APPROVAL") {
      throw new Error("状态非法");
    }
    await prisma.order.update({
      where: { id: orderId },
      data: { status: "APPROVED", version: { increment: 1 } },
    });
    await fetch("https://mail.internal.example/send", {
      method: "POST",
      body: JSON.stringify({ orderId, actorId }),
    });
  });
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **隐患 1（第 7 行：混用外部 `prisma` 且缺乐观锁条件）**：事务里错用了外部 `prisma.order.update`（绕过 `tx` 导致后续失败无法回滚），而且 `where` 只写了 `id` 没校验 `status` 与 `version`，并发双审批会直接覆盖通过两次。
- **隐患 2（第 11 行：外部 HTTP 塞进事务造成长事务）**：把 `fetch` 发邮件放进数据库事务，一旦邮件服务慢 5 秒就会霸占数据库连接并触发 `P2028` 超时雪崩。
- **推荐修复写法**：
```ts
async function approveOrderGood(orderId: string, actorId: string, expectedVersion: number) {
  await prisma.$transaction(async (tx) => {
    const res = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING_APPROVAL", version: expectedVersion },
      data: { status: "APPROVED", version: { increment: 1 } },
    });
    if (res.count === 0) {
      throw new ConflictException("订单已被并发处理，请刷新重试");
    }
  });
  // 事务提交成功后再异步发通知，绝不阻塞数据库锁与连接池
  await sendApprovalNotificationAsync({ orderId, actorId });
}
```

</details>

**题 4**：下面这段批量扣库存代码在真实高并发下偶尔会触发 PostgreSQL `40P01 deadlock detected` 死锁，请问为什么？怎么改只需一行代码就能根治？

```ts
async function reserveBatch(tx: PrismaOrderTxClient, items: readonly OrderLineItem[]) {
  for (const item of items) {
    await tx.$queryRawUnsafe(
      `SELECT sku, available_stock FROM inventory_items WHERE sku = $1 FOR UPDATE`,
      item.sku,
    );
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题原因**：`items` 直接按前端传入顺序加锁。如果用户 A 传 `["SKU-LAPTOP", "SKU-MONITOR"]` 而用户 B 传 `["SKU-MONITOR", "SKU-LAPTOP"]`，A 锁住笔记本等显示器、B 锁住显示器等笔记本，立刻陷入死锁。
- **一行根治法**：先按 SKU 字典序排序（并去重合并数量）再循环加锁：
```ts
const ordered = [...items].sort((a, b) => a.sku.localeCompare(b.sku));
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p4-order-workflow-backend` 中思考并设计“员工取消自己的待审批订单（`POST /api/orders/:id/cancel`）”接口：要求只有订单申请人本人可以取消，且仅在 `PENDING_APPROVAL` 状态下允许取消；必须在事务内用乐观锁把状态改为 `CANCELLED`、`version + 1`，并把已预占的 `reservedStock` 原子归还给 `availableStock`。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 权限与归属校验：仅 `order.requesterId === actor.id` 允许取消（否则记审计并返 `404`/`403`）；状态非 `PENDING_APPROVAL` 返 `409`；
  2. 并发保护：员工取消与经理审批可能在同一毫秒撞车，必须复用 `compareAndSwap(id, expectedVersion, updated)` 乐观锁；
  3. 库存回滚：在 `inventoryRepo.runWithRowLocks(skus, ...)` 内原子调用 `releaseReservedStock`，若中途异常同步恢复订单旧状态。
- **核心 Service 参考实现**：
```ts
async cancelOrder(actor: AuthActor, id: string, expectedVersion: number | undefined, requestId: string) {
  const existing = this.repo.findById(id);
  if (!existing || existing.requesterId !== actor.id) {
    throw new NotFoundException(`订单 ${id} 不存在`);
  }
  if (existing.status !== "PENDING_APPROVAL") {
    throw new ConflictException(`订单当前状态为 ${existing.status}，无法取消`);
  }
  const targetVersion = expectedVersion ?? existing.version;
  const updated: OrderEntity = {
    ...existing,
    status: "CANCELLED",
    version: existing.version + 1,
    decidedBy: actor.id,
    decidedAt: new Date().toISOString(),
  };
  const items = existing.items ?? [];
  const saved = items.length > 0
    ? await this.inventoryRepo.runWithRowLocks(
        items.map((i) => i.sku),
        async () => {
          const swapped = this.repo.compareAndSwap(existing.id, targetVersion, updated);
          if (!swapped) return null;
          try {
            for (const item of items) {
              await this.inventoryRepo.releaseReservedStock(item.sku, item.quantity);
            }
            return swapped;
          } catch (error) {
            this.repo.save(existing);
            throw error;
          }
        },
      )
    : this.repo.compareAndSwap(existing.id, targetVersion, updated);

  if (!saved) {
    this.auditService.record({
      requestId,
      actorId: actor.id,
      actorRole: actor.role,
      action: "ORDER_CANCEL_DENIED",
      resourceType: "ORDER",
      resourceId: existing.id,
      outcome: "DENIED",
      reason: "订单已被并发处理（乐观锁冲突），取消失败",
    });
    throw new ConflictException("订单已被并发处理（乐观锁冲突），取消失败");
  }
  this.auditService.record({
    requestId,
    actorId: actor.id,
    actorRole: actor.role,
    action: "ORDER_CANCELLED",
    resourceType: "ORDER",
    resourceId: saved.id,
    outcome: "SUCCESS",
    beforeSnapshot: toOrderSnapshot(existing),
    afterSnapshot: toOrderSnapshot(saved),
  });
  return saved;
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **单线程 ≠ 无并发**：Node.js 里只要有 `await` 查库后再改库，就必然存在 TOCTOU 竞态窗口，裸写 `if (stock >= qty)` 必超卖。
2. **事务保原子，锁机制保并发**：`$transaction(async (tx) => ...)` 里全程只准用 `tx` 且严禁夹带外部 HTTP；低冲突选乐观锁 `version` CAS，高冲突选悲观行锁 `FOR UPDATE`（批量先按 SKU 排序防死锁）或单条 SQL 条件扣减。
3. **测试必须带并发压测**：只用单请求测试永远测不出超卖与双审批冲突，必须用 `Promise.all` 并发集成测试把锁机制验真。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 数据库事务与 `ACID` | 多步数据库操作打包成密封提交袋：同生共死、账目守恒、彼此隔离、落盘不丢 |
| 交互式事务（`prisma.$transaction`） | 在回调里用专属 `tx` 混合查改写，遇异常自动全量回滚 |
| 隔离级别与多版本并发控制（`MVCC`） | 控制并发事务互相可见程度的档位（PG 默认 `READ COMMITTED`）；`MVCC` 通过保留旧版本快照让读写互不阻塞 |
| 脏读 / 不可重复读 / 幻读 | 读到未提交草稿 / 同事务两次读同行变了 / 同条件两次查出行数变了 |
| 竞态条件、`TOCTOU` 与丢失更新 | 并发先查后改的时间差（`TOCTOU`）导致后写入覆盖先写入，是库存超卖的直接元凶 |
| 乐观锁、`CAS`（`version`）与活锁 | 读时不锁，更新时 `WHERE version = expected` 并递增；高冲突下不停重试撞车谁也推进不了叫活锁 |
| 悲观锁与行级排他锁（`SELECT ... FOR UPDATE`） | 读时立刻锁行让他人排队，适合高冲突热点扣库存 |
| 死锁与加锁排序（Deadlock / Lock Ordering） | 互相持锁等对方导致永久卡死；所有人按 SKU 字典序加锁即可根治 |
| 长事务与连接池耗尽 | 事务内夹带外部 HTTP/发邮件导致持锁过久、拖垮整个连接池 |

### 本课 AI 辅助开发守则（成长期：专项审查并发与事务盲区）
- **推荐这样用 AI**：让 AI 帮我们起草 Prisma 交互式事务或并发测试用例后，把下面这条“并发审查清单”直接喂给自己和 AI 做二次审计：
  > Prompt 示例：`请按以下 4 条红线逐行审查我这段 NestJS + Prisma 下单/审批代码：① 是否存在未加锁的先查后改（TOCTOU）？② $transaction 回调里是否混用了外部 this.prisma？③ 乐观锁是否同时校验了 where.version 并检查了 count === 0？④ 事务内是否夹带了外部 HTTP/发邮件调用，批量加锁前是否按主键排序？请只输出发现的缺陷与修复补丁。`
- **本课严禁这样用 AI**：严禁直接复制 AI 给出的“先 `findUnique` 再 `update`”无锁代码上线，也不允许不跑 `Promise.all` 并发测试就相信 AI 口头宣称的“已保证线程安全”。

### 下节预告
今天我们强调了一条铁律：**绝不能把发审批通知邮件、生成耗时报表或订单超时自动取消塞进数据库事务里！** 那这些“必须做、但不能阻塞主请求和数据库锁”的异步工作该交给谁？以及高频查询的库存和热点订单怎么避免把 PostgreSQL 打满？下一课 **`L29`：性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列**，我们将把 Redis 与 BullMQ 接入 P4，彻底打通高并发系统的“缓存加速 + 异步削峰”双引擎！
