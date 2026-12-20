# `L30`：数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L21 关系型数据库与 Prisma](../../phase-03-backend-foundations/L21-relational-db-and-prisma/02-lesson.md)、[L22 游标分页](../../phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)、[L27 RBAC/ABAC 与审计](../L27-rbac-abac-and-audit-logging/02-lesson.md)、[L28 事务与锁](../L28-transactions-isolation-and-locks/02-lesson.md)、[L29 缓存与队列](../L29-redis-cache-and-bullmq-queues/02-lesson.md) | **关联 Demo**：`demos/L30-D01-btree-index-and-explain-simulator`、`demos/L30-D02-prisma-vs-drizzle-query-compare` | **关联项目**：`projects/p4-order-workflow-backend`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话讲清 **B-Tree 索引**、**写放大**、**联合索引最左前缀原则**、**回表**与**覆盖索引**的底层机制，并能一眼判断某条 SQL 为什么会让索引失效。
- [ ] 独立读懂 PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` 的核心字段（`Seq Scan`、`Index Scan`、`Index Only Scan`、`Sort`、`rows`、`Buffers`），准确定位慢查询瓶颈。
- [ ] 从底层机制与工程场景出发，客观对比 **Prisma** 与 **Drizzle ORM** 的优劣，并掌握“标准业务用 ORM 提效 + 复杂热点检索用参数化原生 SQL / SQL-First 强控”的企业级选型策略。
- [ ] 在 `projects/p4-order-workflow-backend` 中完成订单多条件检索、键集游标分页与审批待办查询下推优化，通过 `db:validate`、`typecheck` 与全套自动化测试。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认基础环境与前序 `P4` 工程健康：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课我们给 `P4` 订单系统装上了缓存和异步队列，开发和测试环境跑得飞快。系统上线半年后，订单表里攒了 **10 万条** 历史记录。某天财务总监点开“待我审批的大额订单列表”，页面转圈整整 **3.2 秒**，数据库 CPU 瞬间飙到 95%！

你急忙打开代码一看：
1. 列表接口把数据库里的订单拉出来，再在 Node.js 内存里用 `Array.filter()` 按角色过滤金额和状态——数据越多内存越爆；
2. 同事好心给 `status`、`requester_id`、`total_cents`、`created_at` 各自建了 4 个单列索引，以为“索引越多越快”，结果数据库执行计划依然走了全表扫描，还把下单写入拖慢了一倍；
3. 还有人抱怨：“是不是 Prisma 太慢了？要不要全公司连夜重写换成 Drizzle？”

**盲目猜原因和盲目换框架，都是工程大忌。** 今天这节课，我们直接掀开数据库查询优化器和 ORM 的引擎盖：学会看懂 PostgreSQL 的“体检报告” `EXPLAIN ANALYZE`，掌握设计复合索引的铁律，并把 Prisma 与 Drizzle 的真实差异彻底讲透。

---

## 3. 核心概念精讲

### 3.1 B-Tree 索引直觉与“写放大”代价

> **新术语解释**：**B-Tree 索引（B-Tree Index）** —— PostgreSQL 默认的索引数据结构，像一本按拼音或部首排好序的多层平衡目录树；无论表里有 1 万行还是 1,000 万行，沿着目录树从根跳到叶子通常只需要 **3~4 次** 查找，就能精准定位目标数据。

> **新术语解释**：**写放大（Write Amplification）** —— 每往主表插入、修改或删除 1 条记录时，数据库都必须同步维护这张表上的**每一棵索引树**。表上建了 8 个索引，1 次业务写入背后就要额外改写 8 棵树，磁盘 I/O 与锁竞争成倍放大。

- **生活化类比**：把数据表想象成一本 10 万页、没有目录的流水账本。你要找“2026 年 12 月员工 `emp-001` 的待审批订单”，没有索引就只能从第 1 页翻到第 100,000 页。而 **B-Tree 索引** 就像书前面按规则排好序的厚目录册：先看大纲（根节点）跳到对应卷，再看子目录（中间节点），3 步直达目标页码。
- **为什么不能把每个字段都建索引？** 想象你给图书馆的书按“颜色、页数、作者、出版年、重量……”印了 10 本独立目录册。每新进 1 本书，管理员就得把 10 本目录全部拆开插页一次（**写放大**）。在订单这种高频写入的核心表上，**索引不是越多越好，而是“少而精、刚好覆盖高频核心查询”**。

> **类比边界提醒**：现实中的纸质目录页写满后需要手动重印整页，而数据库的 B-Tree 页（PostgreSQL 默认每页 `8KB`）在写满时会自动执行**页分裂（Page Split）**来维持树的平衡；并且索引不仅占硬盘，还占宝贵的内存缓冲池（`shared_buffers`），无用索引会把热数据挤出内存。

---

### 3.2 联合索引、最左前缀原则、回表与覆盖索引

> **新术语解释**：**联合索引 / 复合索引（Composite Index）** —— 把多个字段按固定先后顺序（例如 `(status, requester_id, created_at)`）共同编进**同一棵** B-Tree 目录树中的索引，专门用于加速多条件组合过滤与排序。

> **新术语解释**：**最左前缀原则（Leftmost Prefix Rule）** —— 查询条件必须从联合索引的**最左边第一列**开始连续匹配，才能顺着 B-Tree 的有序结构快速二分定位；如果跳过了最左列，通常无法直接命中该联合索引。

> **新术语解释**：**回表（Table Lookup / Heap Fetch）** —— 数据库先在索引树里找到符合条件的“主表物理行号”，但因为 `SELECT` 里要查的某些字段（例如 `title`）不在索引树里，被迫再按行号跳回主表（Heap）把整行数据读出来的二次寻址操作。

> **新术语解释**：**覆盖索引（Covering Index / `INCLUDE`）** —— 查询 `SELECT` 和 `WHERE` 用到的**所有列**全部都包含在索引树里（包括 PostgreSQL 特有的 `INCLUDE (...)` 附加列），数据库只读索引树就能直接交卷，实现 **0 次回表**。

#### 生活化类比：按“省份 → 城市 → 姓名”排序的全国电话簿
假设我们建了一条联合索引 `(status, requester_id, created_at)`，它就像一本严格先按 **省份**、同省再按 **城市**、同城再按 **姓名** 排好序的全国电话簿：
1. 查 `省份 = 浙江` → **命中**（直接翻到浙江那一章）。
2. 查 `省份 = 浙江 AND 城市 = 杭州` → **命中**（直接翻到浙江·杭州）。
3. 只查 `城市 = 杭州`（跳过了最左列“省份”）→ **失效**！因为每个省里都有按城市排序的片段，你根本不知道杭州在全书哪一页，只能从头翻到尾。
4. 查 `省份 = 浙江 AND 姓名 = 张三`（跳过中间列“城市”）→ 只能用上 `省份 = 浙江` 缩小范围，浙江里面仍要逐个城市扫。

```mermaid
flowchart TD
  Q["SQL 查询：WHERE status='PENDING_APPROVAL' AND requester_id='emp-001'"] --> BTree["B-Tree 联合索引<br/>(status, requester_id, created_at)<br/>INCLUDE (id, total_cents)"]
  BTree --> Check{"SELECT 所需字段<br/>是否全部在索引内？"}
  Check -->|"是：只查 id, status, total_cents"| Covering["Index Only Scan（覆盖索引）<br/>0 次回表，直接返回结果"]
  Check -->|"否：还查了 title 字段"| Lookup["Index Scan（触发回表）<br/>按行指针跳回主表 Heap 读 title"]
  Lookup --> Heap["主表数据页 (Heap Pages)"]
```

#### 联合索引列顺序的实用口诀：**等值列在前，排序/范围列在后**
- 等值条件（`status = ?`、`requester_id = ?`）放前面，且**区分度高（不同值多）的列通常更靠前**（但如果几乎所有业务查询都会带 `status`，也要兼顾最左前缀复用）。
- 范围条件（`total_cents > ?`、`created_at >= ?`）或排序列（`ORDER BY created_at DESC`）放后面，因为**一旦某一列做了范围查找，它右边列的全局有序性就断了**。

> **类比边界提醒**：在 PostgreSQL 中，即使所有查询列都在覆盖索引里，如果这张表刚刚经历大量写入且后台垃圾回收清理进程 **`VACUUM`**（负责清理已删/旧版本死行并维护数据页状态）还没来得及更新**可见性映射（Visibility Map）**，执行计划里仍可能看到少量 `Heap Fetches`（回主表确认事务是否已提交）。此外，在表数据量极小（例如只有几十行）时，优化器可能主动选择全表扫描而非索引，因为直接读 1 页比“先读索引再回表”更快。

---

### 3.3 读懂 PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` 执行计划

> **新术语解释**：**执行计划（Execution Plan / `EXPLAIN ANALYZE`）** —— 数据库查询优化器在执行 SQL 前制定的“路线图”。单独写 `EXPLAIN` 只做纸面估算；加上 `(ANALYZE, BUFFERS)` 会真实执行 SQL，并汇报每一步的**真实耗时、真实行数以及内存/磁盘读页数**。

> **新术语解释**：**全表扫描 vs 索引扫描（`Seq Scan` / `Index Scan` / `Index Only Scan`）** —— 执行计划里最核心的三种取数节点：`Seq Scan` 是把主表从头到尾全扫一遍；`Index Scan` 是走索引定位后再回主表取字段；`Index Only Scan` 是走覆盖索引直接出结果（0 回表）。

> **新术语解释**：**键集分页（Keyset Pagination）** —— 用上一页最后一条记录的排序键元组（例如 `(created_at, id) < ($1, $2)`）作为下一页起点条件的分页方式。相比传统 `OFFSET 50000`（数据库必须先把前 50,000 行全部扫描出来再扔掉），键集分页在索引树上一步跳过前序页，翻到第 1,000 页依然毫秒级响应。

> **注意**：因为 `EXPLAIN ANALYZE` 会**真实执行语句**，对 `UPDATE`/`DELETE` 做分析时务必包在 `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;` 事务里，防止误改生产数据！

下面是一组真实的 PostgreSQL 调优前后执行计划对照（针对 10 万条订单查询纯等值前缀条件 `WHERE status = 'PENDING_APPROVAL' AND requester_id = 'emp-001' ORDER BY created_at DESC, id DESC LIMIT 20`）：

#### 调优前（无复合索引 + 内存排序）：
```text
Limit  (cost=4821.30..4821.35 rows=20 width=96) (actual time=68.420..68.431 rows=20 loops=1)
  Buffers: shared hit=2000
  ->  Sort  (cost=4771.30..4821.30 rows=200 width=96) (actual time=65.110..67.890 rows=200 loops=1)
        Sort Key: created_at DESC, id DESC
        Sort Method: top-N heapsort  Memory: 48kB
        ->  Seq Scan on orders  (cost=0.00..3150.00 rows=200 width=96) (actual time=0.032..49.210 rows=200 loops=1)
              Filter: ((status = 'PENDING_APPROVAL'::"OrderStatus") AND (requester_id = 'emp-001'::text))
              Rows Removed by Filter: 99800
              Buffers: shared hit=2000
Planning Time: 0.210 ms
Execution Time: 68.550 ms
```
**一眼看穿 3 个病灶**：
1. `Seq Scan on orders` + `Rows Removed by Filter: 99800`：为了拿 20 条数据，整张表 10 万行全扫了一遍，白白过滤扔掉 99,800 行；
2. `Buffers: shared hit=2000`：光读数据页就读了 2,000 个 `8KB` 页（约 `16MB`）；
3. `Sort` 节点：无序数据被迫在内存里额外排序。

#### 调优后（命中等值前缀复合索引 `idx_orders_status_requester_created_desc` + 键集游标）：
```text
Limit  (cost=0.42..18.65 rows=20 width=96) (actual time=0.045..0.112 rows=20 loops=1)
  Buffers: shared hit=24
  ->  Index Scan using idx_orders_status_requester_created_desc on orders  (cost=0.42..182.40 rows=200 width=96) (actual time=0.042..0.105 rows=20 loops=1)
        Index Cond: ((status = 'PENDING_APPROVAL'::"OrderStatus") AND (requester_id = 'emp-001'::text))
        Buffers: shared hit=24
Planning Time: 0.195 ms
Execution Time: 0.140 ms
```
**对比立判高下**：因为 `status` 和 `requester_id` 都是等值条件，右侧的 `(created_at DESC, id DESC)` 保持了**严格的全局有序性**，PostgreSQL 直接顺着索引顺序吐出前 20 条——**`Sort` 节点彻底消失**，读页数从 `2000` 骤降到 `24`（下降 **83 倍**），执行耗时从 `68.55 ms` 降至 `0.14 ms`！如果把查询列全部放进 `INCLUDE` 覆盖索引，更是连回表都省掉，读页数能压到 **4 页**。

---

### 3.4 ORM 选型专题：Prisma vs Drizzle 深度对比

> **新术语解释**：**Drizzle ORM（SQL-First TypeScript ORM）** —— 近年来在 TypeScript 生态迅速崛起的轻量级 ORM。它的核心理念是“**如果你懂 SQL，你就懂 Drizzle**”：直接用 TypeScript 代码定义表结构（`pgTable`），不打包独立的 Rust 查询引擎，直接把链式调用直译为所见即所得的参数化 SQL。

先看两者的底层架构差异：

```mermaid
flowchart LR
  subgraph PrismaFlow["Prisma（Schema-First 高抽象）"]
    PS["schema.prisma 声明模型"] --> PG["prisma generate<br/>生成强类型 Client"]
    PG --> PE["查询引擎 / Driver Adapter<br/>自动拼装对象关系与迁移"]
    PE --> DB1["PostgreSQL"]
  end

  subgraph DrizzleFlow["Drizzle（SQL-First 轻透明）"]
    DS["schema.ts 代码即表结构"] --> DQ["db.select().from().where()<br/>零额外二进制引擎直译 SQL"]
    DQ --> DB2["PostgreSQL"]
  end
```

下面按中大型企业真实评估的 6 个维度客观对比：

| 对比维度 | Prisma（本课程 Phase 3–4 主力） | Drizzle ORM（SQL-First 新锐） |
| :--- | :--- | :--- |
| **设计哲学** | **Schema-First**：维护独立的 `schema.prisma`，通过代码生成产出面向对象风格 API | **SQL-First**：直接用 TypeScript 写表定义（`pgTable`），API 与原生 SQL 一一对应 |
| **SQL 透明度** | 高度封装，嵌套 `include` 在部分版本/配置下可能拆成多条查询，需开启查询日志或 `EXPLAIN` 确认 | **所见即所得**：写下 `leftJoin` / `where` / `orderBy` 就几乎知道最终发出去的唯一一条 SQL |
| **运行体积与冷启动** | 传统架构附带 Rust Query Engine（数十 MB；新版通过直连驱动适配器 `driverAdapters` 与引擎精简持续改善） | 纯 TypeScript 零二进制依赖（几十 KB），在无服务器按需函数 / 边缘节点（`Serverless / Edge`，即按单次请求临时冷启动运行的云函数环境）冷启动极快 |
| **迁移与上手体验** | `prisma migrate dev` 与嵌套关系写入（如一次创建订单+明细）对弱基础和中型团队非常友好 | `drizzle-kit` 轻量灵活，但要求开发者对 `JOIN`、外键、索引等原生 SQL 有扎实基础 |
| **复杂检索与报表** | 复杂窗口函数、动态多条件键集分页需借助 **`TypedSQL`**（把原生 `.sql` 文件编译成强类型 TS 函数的 Prisma 工具）或 `$queryRaw` 补位 | 天然支持子查询、公用表表达式 **`CTE`**（即 `WITH ... AS (...)` 临时命名子查询）、窗口函数、表达式索引与部分索引，表达力极强 |
| **典型企业选型建议** | 中大型业务后台、团队成员 SQL 水平参差不齐、80% 为标准 CRUD 与关联建模 | 高并发网关、无服务器边缘节点（`Serverless / Edge`）、复杂数据分析检索、团队全员熟悉原生 SQL |

> **资深工程师的务实结论**：**不要在团队里搞 ORM 宗教战争！** 在 `P4` 这类企业级订单审批系统中，最稳妥的架构往往是 **“主业务建模、事务与迁移用 Prisma 提效 + 极少数高频复杂检索用严格参数化的原生 SQL（Prisma `$queryRaw` / `TypedSQL`）或按服务边界引入 Drizzle”**。真正决定查询快不快的，90% 取决于**索引设计与执行计划**，而不是 ORM 品牌名。

---

## 4. 最小化独立 Demo 演练

> 为了避免被 Docker 配置和复杂业务代码干扰，我们把本课最核心的两大机制拆成了 2 个零外部依赖、100% 确定性的最小化独立 Demo，你可以一键运行并亲手改错。

### 4.1 Demo 1：B-Tree 联合索引、最左前缀与覆盖索引执行计划模拟器

- **所在目录**：`demos/L30-D01-btree-index-and-explain-simulator/`
- **本 Demo 只讲透一件事**：在 100,000 条模拟订单数据上，用量化数字亲眼看见 `Seq Scan`、函数包裹索引列失效、`Index Scan`（回表）与 `Index Only Scan`（覆盖索引免回表）的悬殊差距。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run typecheck
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run test
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：无索引全表扫描 (Seq Scan) ===
Plan Node        : Seq Scan
Fallback Reason  : 未建立任何索引，被迫执行全表扫描
Rows Scanned     : 100000
Rows Returned    : 20
Heap Fetches     : 100000 (回表次数)
Shared Buffers   : 2000 pages (8KB/页)

=== 实验 2：索引列套 LOWER() 函数导致索引失效 ===
Plan Node        : Seq Scan
Fallback Reason  : 索引列 status 被 LOWER(status) 函数包裹，B-Tree 索引失效
Rows Scanned     : 100000
Rows Returned    : 20
Heap Fetches     : 100000 (回表次数)
Shared Buffers   : 2000 pages (8KB/页)

=== 实验 3：命中复合索引 + 查 title 触发回表 (Index Scan) ===
Plan Node        : Index Scan using idx_orders_status_requester_day_inc_id_amount
Rows Scanned     : 20
Rows Returned    : 20
Heap Fetches     : 20 (回表次数)
Shared Buffers   : 24 pages (8KB/页)

=== 实验 4：覆盖索引免回表 (Index Only Scan) ===
Plan Node        : Index Only Scan using idx_orders_status_requester_day_inc_id_amount
Rows Scanned     : 20
Rows Returned    : 20
Heap Fetches     : 0 (回表次数)
Shared Buffers   : 4 pages (8KB/页)

=== 4 种方案核心指标对比 ===
全表扫描 vs 覆盖索引扫描行数下降倍数 : 5000x
全表扫描 vs 覆盖索引读页数下降倍数   : 500x
Index Scan 回表次数 vs 覆盖索引回表 : 20 -> 0
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L30-D01-btree-index-and-explain-simulator/src/index.ts`（完整可对照源码）：

```ts
import {
  buildCompositeIndex,
  executeWithExplain,
  generateOrderDataset,
  type ExplainResult,
} from "./mini-query-engine.js";

function printPlan(label: string, result: ExplainResult): void {
  console.log(`=== ${label} ===`);
  console.log(`Plan Node        : ${result.planNode}${result.indexUsed ? ` using ${result.indexUsed}` : ""}`);
  if (result.fallbackReason) {
    console.log(`Fallback Reason  : ${result.fallbackReason}`);
  }
  console.log(`Rows Scanned     : ${result.rowsScanned}`);
  console.log(`Rows Returned    : ${result.rowsReturned}`);
  console.log(`Heap Fetches     : ${result.heapFetches} (回表次数)`);
  console.log(`Shared Buffers   : ${result.sharedHitBuffers} pages (8KB/页)`);
  console.log("");
}

export function runIndexExplainExperiments(): {
  readonly seqScan: ExplainResult;
  readonly fnFallback: ExplainResult;
  readonly indexScan: ExplainResult;
  readonly coveringScan: ExplainResult;
} {
  const dataset = generateOrderDataset(100_000);

  // 联合索引：等值列 (status, requesterId) 在前，范围列 (createdAtDay) 在后，INCLUDE 附加列实现覆盖索引
  const compositeIndex = buildCompositeIndex(dataset, {
    name: "idx_orders_status_requester_day_inc_id_amount",
    keyColumns: ["status", "requesterId", "createdAtDay"],
    includeColumns: ["id", "totalCents"],
  });

  // 实验 1：无索引全表扫描
  const seqScan = executeWithExplain(dataset, null, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 2：对最左索引列 status 套用 LOWER(status) 函数导致索引失效
  const fnFallback = executeWithExplain(dataset, compositeIndex, {
    where: {
      status: "PENDING_APPROVAL",
      requesterId: "emp-001",
      minCreatedAtDay: 300,
      wrapStatusWithLowerFn: true,
    },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 3：命中复合索引，但查询了不在索引里的 title 字段，需要回表（Index Scan）
  const indexScan = executeWithExplain(dataset, compositeIndex, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 4：只查索引键与 INCLUDE 附加列，彻底免回表（Index Only Scan）
  const coveringScan = executeWithExplain(dataset, compositeIndex, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents"],
    limit: 20,
  });

  return { seqScan, fnFallback, indexScan, coveringScan };
}

// 仅在直接运行时打印，避免 Vitest 导入时刷屏
if (process.argv[1]?.endsWith("index.ts")) {
  const { seqScan, fnFallback, indexScan, coveringScan } = runIndexExplainExperiments();
  printPlan("实验 1：无索引全表扫描 (Seq Scan)", seqScan);
  printPlan("实验 2：索引列套 LOWER() 函数导致索引失效", fnFallback);
  printPlan("实验 3：命中复合索引 + 查 title 触发回表 (Index Scan)", indexScan);
  printPlan("实验 4：覆盖索引免回表 (Index Only Scan)", coveringScan);

  console.log("=== 4 种方案核心指标对比 ===");
  console.log(`全表扫描 vs 覆盖索引扫描行数下降倍数 : ${Math.round(seqScan.rowsScanned / coveringScan.rowsScanned)}x`);
  console.log(`全表扫描 vs 覆盖索引读页数下降倍数   : ${Math.round(seqScan.sharedHitBuffers / coveringScan.sharedHitBuffers)}x`);
  console.log(`Index Scan 回表次数 vs 覆盖索引回表 : ${indexScan.heapFetches} -> ${coveringScan.heapFetches}`);
}
```

- **第 29–34 行在做什么**：按“等值列在前、范围列在后”建了一棵联合索引 `(status, requesterId, createdAtDay)`，并通过 `includeColumns: ["id", "totalCents"]` 模拟 PostgreSQL 的 `INCLUDE (id, total_cents)` 覆盖列语法。
- **第 43–53 行在做什么**：哪怕联合索引已经建好了，只要在索引列上套了 `LOWER(status)` 函数，索引树里存的是原始大写值，无法按转换后的值二分查找，只能退化回 100,000 行全表扫描。
- **第 55–67 行对比**：实验 3 多查了一个不在索引里的 `title`，导致 20 次回表（共读 24 页）；实验 4 精准只查覆盖列，0 次回表（仅读 4 页）。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看正确结果容易产生错觉，现在亲手破坏一次“最左前缀”和一次“覆盖索引”！

1. 打开 `demos/L30-D01-btree-index-and-explain-simulator/src/index.ts`：
   - **改动 A（破坏最左前缀）**：找到第 `57` 行实验 3 的 `where`，删掉 `status: "PENDING_APPROVAL",`，改为：`where: { requesterId: "emp-001", minCreatedAtDay: 300 },`
   - **改动 B（破坏覆盖索引）**：找到第 `65` 行实验 4 的 `select`，把 `"title"` 加进去：`select: ["id", "status", "totalCents", "title"],`
2. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start
   ```
3. **你会看到的真实输出变化**：
   ```text
   === 实验 3：命中复合索引 + 查 title 触发回表 (Index Scan) ===
   Plan Node        : Seq Scan
   Fallback Reason  : 违反最左前缀原则：索引首列为 status，但查询条件缺少 status
   Rows Scanned     : 100000
   ...
   === 实验 4：覆盖索引免回表 (Index Only Scan) ===
   Plan Node        : Index Scan using idx_orders_status_requester_day_inc_id_amount
   Heap Fetches     : 20 (回表次数)
   Shared Buffers   : 24 pages (8KB/页)
   ```
4. **底层启示**：跳过最左列瞬间把扫描量放大 5,000 倍；随手多查一个大文本列（甚至 `SELECT *`）会直接摧毁覆盖索引的零回表优势。
5. **实验收尾**：把两处改动还原，运行 `pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run test` 确认 3 条单测恢复全绿。

---

### 4.2 Demo 2：Prisma vs Drizzle 风格查询编译与慢查询审计

- **所在目录**：`demos/L30-D02-prisma-vs-drizzle-query-compare/`
- **本 Demo 只讲透一件事**：对比 Prisma 风格对象查询与 Drizzle 风格 SQL-First 链式查询在类型安全、参数化 SQL 透明度与键集分页上的差异，并演示如何静态拦截左模糊与深分页 `OFFSET` 反模式。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run typecheck
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run test
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：Prisma 风格对象查询（标准 CRUD 开发效率高） ===
SQL    : SELECT "orders"."id", "orders"."order_no", "orders"."status", "orders"."total_cents", "orders"."created_at" FROM "orders" WHERE "orders"."status" = $1 AND "orders"."requester_id" = $2 AND "orders"."total_cents" >= $3 AND "orders"."total_cents" <= $4 ORDER BY "orders"."created_at" DESC, "orders"."id" DESC LIMIT $5
Params : ["PENDING_APPROVAL","emp-001",100000,1000000,20]
Audit  : PASS (0 条慢查询告警，全部值走参数化占位符)

=== 实验 2：Drizzle 风格 SQL-First 查询（精准掌控键集游标与单条 SQL） ===
SQL    : SELECT id, order_no, status, total_cents, created_at FROM orders WHERE status = $1 AND requester_id = $2 AND total_cents >= $3 AND total_cents <= $4 AND (created_at, id) < ($5, $6) ORDER BY created_at DESC, id DESC LIMIT $7
Params : ["PENDING_APPROVAL","emp-001",100000,1000000,"2026-12-20T10:00:00.000Z","ord_100",20]
Audit  : PASS (0 条慢查询告警，全部值走参数化占位符)

=== 实验 3：慢查询反模式审计（左模糊 + 深分页 OFFSET） ===
SQL    : SELECT "orders"."id", "orders"."title", "orders"."total_cents" FROM "orders" WHERE "orders"."status" = $1 AND "orders"."title" ILIKE $2 ORDER BY "orders"."created_at" DESC, "orders"."id" DESC LIMIT $3 OFFSET $4
Params : ["PENDING_APPROVAL","%显示器%",20,50000]
Audit  : [WARN LEADING_WILDCARD_LIKE] 检测到左模糊匹配 (ILIKE '%...')：B-Tree 索引无法命中，大数据量将退化为全表扫描
Audit  : [WARN OFFSET_DEEP_PAGINATION] 检测到深分页 OFFSET 50000：数据库仍需扫描并丢弃前 50000 行，请改用键集游标分页
```

#### 第 2 步：关键代码拆解
打开 `demos/L30-D02-prisma-vs-drizzle-query-compare/src/index.ts`（第 36–66 行核心对照片段）：

```ts
  // 实验 1：Prisma 风格高抽象对象查询（语义等价于 prisma.order.findMany）
  const prismaQuery = compilePrismaStyleOrderQuery({
    select: ["id", "orderNo", "status", "totalCents", "createdAt"],
    where: {
      status: "PENDING_APPROVAL",
      requesterId: "emp-001",
      totalCents: { gte: 100_000, lte: 1_000_000 },
    },
    take: 20,
  });
  const prismaWarnings = auditSqlQuery(prismaQuery);

  // 实验 2：Drizzle 风格 SQL-First 链式查询（显式使用键集游标 (created_at, id) < ($5, $6) 翻页）
  const drizzleQuery = compileDrizzleStyleOrderQuery({
    columns: [
      ordersTable.id,
      ordersTable.orderNo,
      ordersTable.status,
      ordersTable.totalCents,
      ordersTable.createdAt,
    ],
    conditions: [
      eq(ordersTable.status, "PENDING_APPROVAL"),
      eq(ordersTable.requesterId, "emp-001"),
      gte(ordersTable.totalCents, 100_000),
      lte(ordersTable.totalCents, 1_000_000),
      keysetBefore(ordersTable.createdAt, ordersTable.id, "2026-12-20T10:00:00.000Z", "ord_100"),
    ],
    limit: 20,
  });
  const drizzleWarnings = auditSqlQuery(drizzleQuery);
```

- **核心观察**：两种风格都把所有变量放进了 `$1..$n` 参数化占位符（彻底防 SQL 注入）；不同之处在于，Drizzle 风格的 `keysetBefore(...)` 可以极其自然地表达 PostgreSQL 原生元组比较 `(created_at, id) < ($5, $6)`，而高抽象 ORM 在表达复杂元组条件时往往需要回退到原生参数化 SQL。

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L30-D02-prisma-vs-drizzle-query-compare/src/index.ts`，找到第 `54` 行：`ordersTable.totalCents,`
2. 故意拼错成：`ordersTable.totalAmount,`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(54,19): error TS2339: Property 'totalAmount' does not exist on type '{ readonly id: ColumnRef<"id", string>; readonly orderNo: ColumnRef<"order_no", string>; readonly requesterId: ColumnRef<"requester_id", string>; readonly status: ColumnRef<...>; readonly totalCents: ColumnRef<...>; readonly title: ColumnRef<...>; readonly createdAt: ColumnRef<...>; }'.
   ```
5. **人话翻译与底层启示**：如果直接手拼字符串 SQL（`"SELECT total_amount FROM orders"`），TypeScript 毫无察觉，直到线上发请求才会崩 `500`；强类型表定义让你既享受原生 SQL 的精准掌控，又保留了编译期 `TS2339` 防拼错护栏。
6. **实验收尾**：改回 `ordersTable.totalCents,`，再运行 `typecheck` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **为什么 10 万行数据的 B-Tree 只要 3~4 次读页？**
   PostgreSQL 默认每个数据页（Page）大小是 `8KB`。一个普通 B-Tree 索引内部节点可以存放约 200~400 个“键值 + 子页指针”。按每层分叉 300 算：
   - 树高 1 层（根节点）：覆盖 300 条；
   - 树高 2 层：覆盖 `300 × 300 = 90,000` 条；
   - 树高 3 层：覆盖 `2,700 万` 条！
   这就是为什么在 `L30-D01` 里，10 万行数据全表扫描要读 `2,000` 页，而覆盖索引只要读 `3（树高）+ 1（叶子页）= 4` 页——**算法复杂度从 $O(N)$ 降维成了 $O(\log N)$**。
2. **为什么排序方向 `createdAt(sort: Desc)` 和 `id(sort: Desc)` 很重要？**
   虽然单列 B-Tree 索引既能正向扫也能反向扫（`Index Scan Backward`），但当混合排序（例如 `ORDER BY status ASC, created_at DESC`）或键集分页元组比较 `(created_at, id) < ($1, $2)` 时，让索引定义与查询的 `ORDER BY created_at DESC, id DESC` 方向完全一致，可以让 PostgreSQL 直接顺着叶子链表顺序吐出前 `20` 条，**彻底消灭昂贵的 `Sort` 内存排序节点**。
3. **为什么键集分页（Keyset）完胜 `OFFSET`？**
   执行 `OFFSET 50000 LIMIT 20` 时，数据库并不能瞬间“瞬移”到第 50,001 行——它必须老老实实把前 50,020 条记录全部扫出来（如果没覆盖索引还要回表 50,020 次），再把前 50,000 条扔掉！而键集分页直接把上一页最后一条的 `(created_at, id)` 放进 B-Tree 查找起点，无论翻到第 1 页还是第 5,000 页，永远只扫 **20 行**。

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

本课我们将 `P4` 的订单列表与审批列表从“全量拉出内存过滤”全面升级为**复合索引驱动 + 键集游标分页 + ABAC/BOLA 查询下推**架构。

> **新术语解释**：**查询下推（Predicate Pushdown）** —— 把原本拉到 Node.js 应用内存里用 `Array.filter()` 做的过滤条件（比如“员工只能看自己”、“经理只审 1 万元以内”、“排除自己提交的订单”），直接下推到数据库的 `WHERE` 与复合索引层执行，只把真正命中的那 20 条记录搬出数据库。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p4-order-workflow-backend/prisma/schema.prisma` | 将 `Order` 索引升级为 4 条贴合多条件检索与降序键集分页的复合索引 |
| `新增` | `projects/p4-order-workflow-backend/src/orders/order-query-sql.ts` | Base64URL 键集游标编解码、100% 参数化原生 SQL 构造器（含 `EXPLAIN (ANALYZE, BUFFERS)`）与复合索引命中推导 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` | 新增 `ListOrdersQuerySchema`（含 `minCents <= maxCents` 跨字段校验）与 `ApprovalQueueQuerySchema` |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.types.ts` | 新增 `OrderSearchFilters`、`OrderPageMeta`、`OrderQueryPlanHint`、`OrderPageResult` 强类型契约 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.repository.ts` | 扩展 `search(filters)` 与内存二级索引桶，汇报真实扫描行数与命中索引 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.service.ts` | 升级 `listOrders`（强化 BOLA 越权拦截与查询下推）并新增 `listApprovalQueue` 审批待办金额下推 |
| `修改` | `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` | `GET /api/orders` 接入查询管道，新增静态路由 `GET /api/orders/approval-queue` |
| `新增` | `projects/p4-order-workflow-backend/src/order-query-optimization.test.ts` | 5 条集成与单元测试，验证游标翻页、BOLA 隔离、审批待办下推与参数化 SQL 防注入 |

### 关键实现步骤与代码解析

#### 1. 在 `prisma/schema.prisma` 声明生产级复合索引
打开 `projects/p4-order-workflow-backend/prisma/schema.prisma`（`Order` 模型索引段）：

```prisma
  @@index([status, requesterId, createdAt(sort: Desc), id(sort: Desc)], map: "idx_orders_status_requester_created_desc")
  @@index([status, totalCents, createdAt(sort: Desc)], map: "idx_orders_status_amount_created_desc")
  @@index([requesterId, createdAt(sort: Desc), id(sort: Desc)], map: "idx_orders_requester_created_desc")
  @@index([createdAt(sort: Desc), id(sort: Desc)], map: "idx_orders_created_desc")
  @@map("orders")
```

- **设计理由与真实工程权衡**：
  - `idx_orders_status_requester_created_desc`：精准覆盖“按状态 + 申请人查订单并按创建时间倒序翻页”（等值列在前，排序列在后，0 `Sort`；同时也顺带覆盖仅按 `status` 查的最左前缀场景）；
  - `idx_orders_status_amount_created_desc`：用于 `GET /api/orders/approval-queue`（`status = 'PENDING_APPROVAL'` + 经理 `<= 1_000_000` 或财务 `> 1_000_000`），通过索引直接收窄“待审批 + 金额区间”的扫描行。**注意回扣第 3.2 节原理**：因为 `totalCents` 是范围条件，其右侧的 `createdAt DESC` 全局有序性会断裂，PostgreSQL 拿到匹配行后仍需做一次小范围 `Sort`；如果未来单日待审批积压超过数万条、希望连这步 `Sort` 也彻底消灭，PostgreSQL 企业实战会使用**部分索引（Partial Index，即只针对满足特定 `WHERE` 条件的一小部分热数据建索引）**：
    `CREATE INDEX idx_orders_mgr_queue ON orders (created_at DESC, id DESC) WHERE status = 'PENDING_APPROVAL' AND total_cents <= 1000000;`
  - `idx_orders_requester_created_desc`：精准覆盖普通员工进系统默认查看“我的全部订单”（0 `Sort`）。

#### 2. 100% 参数化原生 SQL 构造器（`src/orders/order-query-sql.ts` 第 68–102 行）
```ts
  if (filters.status !== undefined) {
    params.push(filters.status);
    clauses.push(`status = $${params.length}::"OrderStatus"`);
  }
  if (filters.requesterId !== undefined) {
    params.push(filters.requesterId);
    clauses.push(`requester_id = $${params.length}`);
  }
  if (filters.excludeRequesterId !== undefined) {
    params.push(filters.excludeRequesterId);
    clauses.push(`requester_id <> $${params.length}`);
  }
  if (filters.minCents !== undefined) {
    params.push(filters.minCents);
    clauses.push(`total_cents >= $${params.length}`);
  }
  if (filters.maxCents !== undefined) {
    params.push(filters.maxCents);
    clauses.push(`total_cents <= $${params.length}`);
  }
  if (filters.cursor !== undefined) {
    params.push(filters.cursor.createdAt, filters.cursor.id);
    clauses.push(`(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length})`);
  }

  // 多取 1 条用于准确判断 hasNextPage，避免额外执行一次昂贵的 COUNT(*)
  params.push(filters.limit + 1);
  const limitPlaceholder = `$${params.length}`;
  const whereSql = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";

  const sql =
    `SELECT id, order_no, requester_id, title, total_cents, status, version, created_at ` +
    `FROM orders${whereSql} ` +
    `ORDER BY created_at DESC, id DESC ` +
    `LIMIT ${limitPlaceholder}`;
```

- **安全与性能双保险**：即使恶意用户传入 `requesterId = "emp-1' OR '1'='1"`，它也只会被放进 `params` 数组作为普通字符串值传给 `$2`，绝不可能改变 SQL 语法树；同时通过 `LIMIT (limit + 1)` 探测 `hasNextPage`，彻底省掉一次全表 `SELECT COUNT(*)`。

#### 3. 审批待办查询下推（`src/orders/orders.service.ts`）
```ts
  listApprovalQueue(actor: AuthActor, query: ApprovalQueueQueryInput): OrderPageResult {
    const decodedCursor = query.cursor !== undefined ? decodeOrderCursor(query.cursor) : undefined;
    if (actor.role === "MANAGER") {
      return this.repo.search({
        status: "PENDING_APPROVAL",
        excludeRequesterId: actor.id,
        maxCents: MANAGER_APPROVAL_LIMIT_CENTS,
        ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
        limit: query.limit,
      });
    }
    if (actor.role === "FINANCE") {
      return this.repo.search({
        status: "PENDING_APPROVAL",
        excludeRequesterId: actor.id,
        minCents: MANAGER_APPROVAL_LIMIT_CENTS + 1,
        ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
        limit: query.limit,
      });
    }
    throw new ForbiddenException(`角色 ${actor.role} 无权拉取审批待办队列`);
  }
```

### 项目级验收命令
在仓库根目录运行以下命令，验证 Prisma Schema、TypeScript 严格类型与全部 6 套共 28 条测试通过：

```powershell
# 1. 校验 Prisma Schema 复合索引定义合法（传入示例 DATABASE_URL）
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/order_workflow"; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 2. 执行严格类型检查与全套单元测试
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：我明明建了联合索引，为什么 PostgreSQL `EXPLAIN ANALYZE` 依然显示 `Seq Scan`？
- **根因解析**：常见有 4 个原因：① 表里测试数据太少（比如只有 50 行，优化器算出来直接读 1 个数据页比查索引更快）；② 违反了最左前缀原则；③ 在索引列上套了函数或隐式类型转换（如 `LOWER(email) = ...` 或给 `varchar` 列传了数字）；④ 筛选条件区分度太低（比如查出占全表 60% 的行，大量随机回表反而比顺序全表扫更慢）。
- **一步步修复法**：
  1. 在压测库灌入与线上接近的数据量（至少数万行），并运行 `ANALYZE orders;` 刷新统计信息；
  2. 检查 `WHERE` 是否包含索引最左列，且没有对索引列套函数；
  3. 重新运行 `EXPLAIN (ANALYZE, BUFFERS)` 核对 `Index Cond` 与 `Buffers`。

### Q2：运行 `prisma validate` 时报错 `Error code: P1012 - Environment variable not found: DATABASE_URL`？
- **根因解析**：`prisma/schema.prisma` 中写了 `url = env("DATABASE_URL")`，Prisma 校验配置时会要求环境变量存在（哪怕它并不会真的去连数据库）。
- **一步步修复法**：
  1. 确认项目根目录是否有 `.env` 文件，或在 PowerShell 临时传入占位连接串：
     `$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/order_workflow"`；
  2. 再次执行 `pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate`，看到 `The schema at prisma\schema.prisma is valid` 即通过。

### Q3：写原生 SQL 时，图省事用模板字符串 `SELECT * FROM orders WHERE requester_id = '${req.query.requesterId}'` 有什么后果？
- **根因解析**：这是经典的 **SQL 注入（SQL Injection）** 高危漏洞。只要攻击者传入 `' OR '1'='1`，就能绕过一切权限限制拖出整张订单表，甚至配合分号执行恶意破坏语句。
- **一步步修复法**：
  1. **零容忍禁止**用 `+` 或 `${...}` 拼接任何外部变量进 SQL 文本；
  2. 在 Prisma 中优先使用 `Prisma.sql` 标签模板，或像 `order-query-sql.ts` 一样严格把动态值全部放进 `$1, $2...` 参数数组传给 `$queryRawUnsafe(sql, ...params)`。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：假设 `orders` 表建有联合索引 `idx_a (status, requester_id, created_at)`，以下 4 条查询中，哪几条能命中该联合索引的最左前缀？
- A. `WHERE status = 'PENDING_APPROVAL'`
- B. `WHERE requester_id = 'emp-001' AND created_at >= '2026-12-01'`
- C. `WHERE status = 'PENDING_APPROVAL' AND requester_id = 'emp-001' ORDER BY created_at DESC`
- D. `WHERE LOWER(status::text) = 'pending_approval'`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**A 和 C** 可以命中；**B 和 D** 失效。
- **原理解析**：
  - A 匹配了最左第 1 列 `status`；
  - C 连续匹配了 `status`、`requester_id` 并沿 `created_at` 有序扫描；
  - B 跳过了最左列 `status`，违反最左前缀原则；
  - D 对索引列套用了 `LOWER(...)` 函数，破坏了 B-Tree 原值的有序比较。

</details>

**题 2**：某团队正在开发一个包含 40 张业务表的企业 ERP 后台，团队里有 3 名刚转型的初级全栈，80% 接口是标准 CRUD 与多表关联写入，只有 2 个财务月报接口涉及复杂多维汇总。此时应该选择：
- A. 全盘放弃 Prisma，全量迁移到 Drizzle
- B. 主业务继续使用 Prisma 保证建模与迁移效率，2 个复杂财务月报使用参数化原生 SQL（或 `TypedSQL`）并配 `EXPLAIN ANALYZE` 调优
- C. 把 40 张表的每个字段都建上单列索引，彻底不用写原生 SQL

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**B**。
- **原理解析**：选型必须结合团队能力分布与业务占比。Prisma 在标准 CRUD 与迁移上提效显著，局部热点复杂 SQL 用参数化原生 SQL 精准控制成本最低；选项 A 会给团队带来不必要的迁移与学习成本，选项 C 会引发严重的写放大且无法解决多条件组合查询。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 `EXPLAIN (ANALYZE, BUFFERS)` 输出，请指出最核心的 2 个性能瓶颈，并写出对应的 PostgreSQL 复合索引 DDL：

```text
Limit  (actual time=142.30..142.32 rows=20 loops=1)
  ->  Sort  (actual time=142.28..142.30 rows=20 loops=1)
        Sort Key: created_at DESC
        ->  Seq Scan on audit_logs  (actual time=0.04..131.50 rows=45000 loops=1)
              Filter: ((actor_id = 'emp-001') AND (outcome = 'DENIED'))
              Rows Removed by Filter: 255000
              Buffers: shared hit=6200
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. `Seq Scan on audit_logs` + `Rows Removed by Filter: 255000`：扫描了全部 30 万行（读了 6,200 页）却扔掉了 25.5 万行；
  2. `Sort` 节点：为了取最近 20 条，被迫对 4.5 万条匹配记录额外排序。
- **推荐修复写法**：
```sql
CREATE INDEX idx_audit_logs_actor_outcome_created_desc
  ON audit_logs (actor_id, outcome, created_at DESC);
```
  把等值条件 `(actor_id, outcome)` 放前面（高区分度的 `actor_id` 在最左），排序列 `created_at DESC` 放最后，一次同时消灭 `Seq Scan` 与 `Sort`。

</details>

**题 4**：下面这段 TypeScript 代码藏着 **2 处严重缺陷**（1 处安全漏洞 + 1 处深分页性能陷阱），请指出并修复：

```ts
async function findOrdersBad(prisma: PrismaTx, status: string, page: number) {
  const offset = (page - 1) * 20;
  return prisma.$queryRawUnsafe(
    `SELECT * FROM orders WHERE status = '${status}' ORDER BY created_at DESC LIMIT 20 OFFSET ${offset}`,
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **SQL 注入漏洞**：`${status}` 直接拼接进 SQL 字符串；
  2. **深分页性能断崖 + `SELECT *`**：`OFFSET ${offset}` 在翻到几千页时会扫描并丢弃数万行，且 `SELECT *` 会拉取无用大字段并放弃覆盖索引机会。
- **推荐修复写法**：
```ts
async function findOrdersSafe(
  prisma: PrismaTx,
  status: string,
  cursor?: { createdAt: string; id: string },
) {
  const params: (string | number)[] = [status];
  let cursorClause = "";
  if (cursor) {
    params.push(cursor.createdAt, cursor.id);
    cursorClause = ` AND (created_at, id) < ($2::timestamptz, $3)`;
  }
  params.push(21);
  const limitPlaceholder = `$${params.length}`;
  return prisma.$queryRawUnsafe(
    `SELECT id, order_no, status, total_cents, created_at FROM orders WHERE status = $1::"OrderStatus"${cursorClause} ORDER BY created_at DESC, id DESC LIMIT ${limitPlaceholder}`,
    ...params,
  );
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p4-order-workflow-backend/src/orders/order-query-sql.ts` 的思路基础上，为 `AuditLog` 表设计一个纯函数 `buildAuditSearchSql`，支持按 `actorId`（可选）+ `outcome`（可选）+ `(seq DESC)` 键集游标分页（每次取 `limit + 1` 条），要求 100% 走 `$1, $2...` 参数化占位符，并写明它对应的最优复合索引。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 审计日志有全局严格递增且唯一的 `seq` 列，直接用 `seq < $n` 即可做零歧义键集分页，连双列元组都不需要；
  2. 动态收集 `clauses` 和 `params`，绝不拼值；
  3. 对应复合索引为 `@@index([actorId, outcome, seq(sort: Desc)])`。
- **参考实现**：
```ts
export interface AuditSearchFilters {
  readonly actorId?: string;
  readonly outcome?: "SUCCESS" | "DENIED";
  readonly beforeSeq?: number;
  readonly limit: number;
}

export function buildAuditSearchSql(filters: AuditSearchFilters): {
  readonly sql: string;
  readonly params: readonly (string | number)[];
} {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters.actorId !== undefined) {
    params.push(filters.actorId);
    clauses.push(`actor_id = $${params.length}`);
  }
  if (filters.outcome !== undefined) {
    params.push(filters.outcome);
    clauses.push(`outcome = $${params.length}::"AuditOutcome"`);
  }
  if (filters.beforeSeq !== undefined) {
    params.push(filters.beforeSeq);
    clauses.push(`seq < $${params.length}`);
  }

  params.push(filters.limit + 1);
  const whereSql = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
  const sql =
    `SELECT id, seq, request_id, actor_id, action, resource_id, outcome, created_at ` +
    `FROM audit_logs${whereSql} ORDER BY seq DESC LIMIT $${params.length}`;

  return { sql, params };
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **索引不是越多越好**：每多建 1 个索引，每次写入都要多维护 1 棵树（写放大）；索引要围绕高频核心查询“少而精”。
2. **联合索引死守最左前缀**：等值列在前、排序/范围列在后，绝不对索引列套函数或写 `%关键词%` 左模糊。
3. **优化看 `EXPLAIN (ANALYZE, BUFFERS)`**：盯紧 `Seq Scan`、`Sort`、`Rows Removed by Filter` 和 `Buffers` 读页数，高频列表尽量靠覆盖索引消灭回表。
4. **深分页一律用键集游标**：`(created_at, id) < ($1, $2)` + `LIMIT (limit + 1)` 恒定只扫一页，彻底告别 `OFFSET` 性能断崖。
5. **Prisma 与 Drizzle 各有所长**：主业务 CRUD 用 Prisma 提效，复杂热点查询用参数化原生 SQL 或 Drizzle 精准控场，绝不盲目站队。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **B-Tree 索引（B-Tree Index）** | 多层平衡目录树，百万行数据通常 3~4 次读页即可定位 |
| **写放大（Write Amplification）** | 索引建太多导致每次写主表都要同步改写多棵索引树，拖慢写入 |
| **联合索引（Composite Index）** | 把多列按顺序编进同一棵目录树，专门加速多条件组合查询 |
| **最左前缀原则（Leftmost Prefix Rule）** | 联合索引必须从最左列连续匹配，跳过首列通常无法命中 |
| **回表（Table Lookup / Heap Fetch）** | 查完索引后再按行指针跳回主表取索引里没有的字段 |
| **覆盖索引（Covering Index / `INCLUDE`）** | 查询所需列全部在索引内，0 次回表直接出结果 |
| **执行计划（`EXPLAIN ANALYZE`）** | 数据库执行 SQL 的真实路线图与耗时/读页体检报告 |
| **全表/索引/仅索引扫描（`Seq/Index/Index Only Scan`）** | 从慢到快的三档取数方式：全表翻 → 索引+回表 → 覆盖免回表 |
| **键集分页（Keyset Pagination）** | 用上一页末尾排序键作下一页起点，彻底消灭 `OFFSET` 深分页卡顿 |
| **查询下推（Predicate Pushdown）** | 把过滤条件从应用内存推到数据库 `WHERE` 与索引层执行 |
| **Drizzle ORM** | SQL-First、代码即 Schema、零 Rust 查询引擎的轻量级 TS ORM |

### 本课 AI 辅助学习/开发守则（成长期 Stage 2）
- **推荐这样用 AI（绿灯）**：把真实的表 DDL、索引列表和 `EXPLAIN (ANALYZE, BUFFERS)` 输出一起贴给 AI，让它充当“SQL 调优结对搭档”：
  > “这是我的 PostgreSQL `orders` 表索引定义和一条真实 `EXPLAIN (ANALYZE, BUFFERS)` 输出：`[粘贴计划]`。请逐节点解释最耗时的瓶颈在哪里，明确指出哪些条件属于范围查询以及是否仍会触发 `Sort` 节点，再给出 2 套复合索引/部分索引候选方案并分析各自的写放大代价；我会在本地实测对比。”
- **本课严禁这样用 AI（红灯）**：
  - ❌ 不提供表数据分布、不跑真实 `EXPLAIN ANALYZE`，盲目照搬 AI 建议给表堆砌一堆无用单列索引；
  - ❌ 未经审查直接上线 AI 生成的 `$queryRawUnsafe` 字符串拼接 SQL（必须逐行核对 100% 走 `$1, $2...` 参数化占位符）。

### 下节预告
现在 `P4` 订单审批系统已经拥有了 NestJS 模块化 DI、全链路管道、RBAC/ABAC 与防篡改审计、事务与防超卖锁、缓存与异步队列、以及索引与键集游标查询优化。但一旦部署到生产服务器，运维怎么知道服务是不是“假死”了？排查故障时怎么把一条请求跨 5 个服务的日志串联成结构化 JSON 并且自动脱敏密码与 Token？下一课 **`L31`：企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收（P4 正式验收）**，我们将为 Phase 4 画上圆满句号！
