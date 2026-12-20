# Step 1 单课深度分析文档：`L30` - 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 4 - 中大型企业级后端架构实战——NestJS 深度` |
| **课号与目录** | `L30` / `lessons/phase-04-enterprise-nestjs/L30-sql-explain-indexes-and-prisma-vs-drizzle/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p4-order-workflow-backend` |
| **前序依赖课程** | `L21`（关系型数据库心智与 Prisma 建模/迁移、N+1 问题）、`L22`（游标分页 vs 偏移分页）、`L27`（P4 RBAC/ABAC 金额分层审批规则与 BOLA 归属隔离）、`L28`（数据库事务与防超卖锁机制）、`L29`（Cache-Aside 缓存与异步解耦） |
| **本课明确不讲（Scope Out）** | 1. PostgreSQL 底层 WAL 日志归档、VACUUM 垃圾回收调优与分库分表（属于 DBA 运维与 L39 性能压测延伸范畴）；<br/>2. 全文检索引擎（GIN 倒排索引 / Elasticsearch）与向量检索（pgvector）深度实现（本课仅点出 B-Tree 无法加速 `%关键词%` 左模糊，不展开分词引擎）；<br/>3. Pino 结构化日志、健康探针与 P4 完整架构验收（留待下一课 `L31`）；<br/>4. 多租户共享表隔离与 Prisma Client Extension 拦截（留待 Phase 5 `L34`）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能用通俗语言讲清 B-Tree 索引、最左前缀原则、回表与覆盖索引的底层机制**，并能准确判断一条 `WHERE + ORDER BY` 查询是否会让索引失效。
2. **能独立读懂 PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` 的核心输出字段**（`Seq Scan`、`Index Scan`、`Index Only Scan`、`Sort`、`cost`、`actual time`、`rows`、`Buffers`），一眼定位慢查询瓶颈。
3. **能从底层机制与工程场景出发，客观对比 Prisma 与 Drizzle ORM 的优劣**，并说出中大型企业“Prisma 主攻标准 CRUD + 原生参数化 SQL / Drizzle 负责复杂热点检索”的务实选型边界。
4. **能在 `projects/p4-order-workflow-backend` 中完成订单多条件检索与审批待办列表的索引与查询优化**（含复合索引 DDL、键集游标分页、BOLA 安全下推与参数化原生 SQL 生成器），并通过 `db:validate`、`typecheck` 与全套 Vitest 自动化测试。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：B-Tree 索引直觉与写放大代价"] --> K2["核心点 2：联合索引最左前缀、回表与覆盖索引"]
  K2 --> K3["核心点 3：读懂 PostgreSQL EXPLAIN ANALYZE 执行计划"]
  K3 --> K4["核心点 4：Prisma vs Drizzle 底层机制与选型边界"]
  K4 --> K5["核心点 5：P4 订单多条件检索与审批列表慢查询治理"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | B-Tree 索引直觉、页读取（Page I/O）与写放大成本 | `L1 基础事实` | 生活类比（新华字典部首目录）+ Mermaid 树形结构图 | 否（融入 D01 对照背景） |
| 2 | 联合索引最左前缀原则、索引失效陷阱、回表与覆盖索引（`INCLUDE`） | `L3 反直觉陷阱` | 生活类比（电话簿按“省→市→姓名”排序）+ 10 万行量化实验 + Break-It Lab | **是（`L30-D01`）** |
| 3 | 读懂 PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)`（`Seq Scan` / `Index Scan` / `Index Only Scan`） | `L2 抽象模型` | 图解 + 执行计划逐字段对照表 + 模拟器实时输出 | **是（`L30-D01`）** |
| 4 | Prisma vs Drizzle 底层机制对比、SQL 透明度与参数化防注入 | `L2 抽象模型` | 架构对比 Mermaid 图 + 双 ORM 等价查询对照实验 + Break-It Lab | **是（`L30-D02`）** |
| 5 | P4 订单多条件检索、键集游标分页与审批待办下推优化 | `L3 反直觉陷阱` | P4 Schema 复合索引升级 + 参数化 SQL 构造器 + Vitest 集成测试 | 否（直接落地 P4 项目） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“索引越多查询越快，把表里每个字段都建个单列索引就万事大吉”
- **错误直觉**：觉得索引就像免费加速外挂，给 `status`、`requester_id`、`created_at` 各自建一个单列索引，就能加速所有组合查询，没有任何副作用。
- **高频卡壳场景**：在多条件检索 `WHERE status = 'PENDING_APPROVAL' AND requester_id = 'emp-1' ORDER BY created_at DESC` 中，虽然三个列都有单列索引，但数据库依然只能挑一个区分度很低（如只有 4 种状态）的索引扫几万行，甚至直接放弃索引退化为全表扫描；而且每次下单 `INSERT` 还要同步维护 5~6 棵索引树，写入变慢、磁盘暴涨。
- **生活化类比**：像在图书馆给同一批书分别按“颜色”“页数”“出版年份”印了 10 本完全独立的厚目录册。每次进 1 本新书，图书管理员都得同时在 10 本目录里手工插页（**写放大**）；而你要找“2026 年出版的红色 300 页书”，单翻颜色目录还是得把上万本红书一本本搬下来核对。
- **类比边界提醒**：PostgreSQL 偶尔能用 `BitmapAnd` 合并两个单列索引，但在需要同时满足“过滤 + 排序分页”的高频核心查询上，一个精准设计的**联合索引**仍然远胜多个单列索引的临时合并。

### 盲区 2：以为联合索引 `(a, b, c)` 只要查询里用到了 `b` 或 `c` 就能直接命中
- **错误直觉**：觉得联合索引是把三个列各自独立建索引打包在一起，所以 `WHERE b = ?` 也能像查字典一样一步定位。
- **高频卡壳场景**：在 `prisma/schema.prisma` 里写了 `@@index([status, requesterId, createdAt])`，结果写查询时只传了 `requesterId` 或在索引列上套了函数（如 `LOWER(title) LIKE '%电脑%'`），上线后接口依然慢到超时，却百思不得其解“我明明建索引了啊”。
- **生活化类比**：联合索引就像按 **“省份 → 城市 → 姓名”** 排序的全国电话簿。你只知道“城市 = 杭州市”却不知道省份，或者你只知道“姓名里带一个‘明’字”，电话簿里各个省都有“明”字，你只能从第一页翻到最后一页（**全表扫描**）。只有从最左边的“省份”开始查，或者“省份 + 城市”连续匹配，才能直接翻到对应页码（**最左前缀原则**）。
- **类比边界提醒**：PostgreSQL 遇到区分度极高且表很小时，或较新版本在极少数场景下可能使用其他扫描路径，但作为企业 SQL 设计的铁律，**绝不能指望跳过最左列还能稳定命中 B-Tree 联合索引**；同时一旦某一列用了范围条件（`>` / `<` / `BETWEEN`），它右边的索引列就无法继续用于有序精确匹配（因此通常遵循等值列在前、排序/范围列在后的排列直觉）。

### 盲区 3：以为“只要 `EXPLAIN` 里出现 `Index Scan`，查询就已经优化到头了”
- **错误直觉**：看到执行计划里不是 `Seq Scan` 就松了一口气，忽略了回表次数、实际扫描行数和额外 `Sort` 节点。
- **高频卡壳场景**：查询返回了 20 条审批列表，执行计划确实走了 `Index Scan`，但 `rows removed by filter` 高达 4 万行，或者需要回主表随机读 2 万次磁盘页（**回表**），耗时依然几百毫秒；或者明明只需要 `id, status, total_cents` 三列，却习惯性 `SELECT *`，白白放弃了 0 回表的**覆盖索引（`Index Only Scan`）**。
- **生活化类比**：你去仓库找货，先查清单（索引）拿到 500 个货架编号，然后推着推车跑去主仓库逐个货架把 500 个箱子全搬出来拆开看里面是不是红颜色（**回表**）。如果清单上本来就顺手印着“货号 + 颜色 + 价格”（**覆盖索引**），你站在门口看一眼清单就全搞定了，一步都不用进主仓库。
- **类比边界提醒**：PostgreSQL 的 `Index Only Scan` 依赖**可见性映射（Visibility Map）**确认数据页已全部提交可见；如果刚发生大量写入且尚未完成 `VACUUM`，即使列都在索引里，仍可能出现少量 `Heap Fetches`（回表核对事务可见性）。

### 盲区 4：把 Prisma 与 Drizzle 的选择当成“新旧替代”或“站队之争”
- **错误直觉**：看网上文章说“Prisma 慢、Drizzle 快”，于是想一把梭全盘抛弃 Prisma，或者反过来觉得“有了 ORM 就永远不用写原生 SQL”。
- **高频卡壳场景**：团队本来用 Prisma 开发普通 CRUD 效率极高，盲目全量切 Drizzle 后发现复杂嵌套写入与初学者上手成本变高；或者在 Prisma 里硬用十几层嵌套 `include` 拼复杂报表，生成晦涩慢 SQL 却不敢写一条清晰的参数化原生 SQL。
- **生活化类比**：Prisma 像“带自动挡和导航仪的家用 SUV”，日常 80% 的城市通勤（标准 CRUD、迁移、嵌套关联）极其省心；Drizzle 像“底盘透明的手动挡性能车”，离原生 SQL 极近、换挡精准、零额外引擎包袱，适合对每一条 SQL 与包体积高度敏感的场景。资深工程师不是天天在网上争谁更好，而是清楚**哪段路该开哪辆车**。
- **类比边界提醒**：Prisma 近年也在持续演进（如 `TypedSQL`、`relationJoins`、`driverAdapters` 与去 Rust 引擎方向），而 Drizzle 也提供了 Relational Queries API，二者边界在动态收敛；本课聚焦它们最本质的设计哲学差异：**Schema-First 高抽象对象映射 vs SQL-First 透明构造器**。

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。本课规划 2 个零外部数据库依赖、100% 确定性运行的独立 Demo（均配套 Vitest 单测与 Break-It Lab）。

### Demo 1：`demos/L30-D01-btree-index-and-explain-simulator/`
- **包名**：`@ts-expert/demo-l30-d01-btree-index-and-explain-simulator`
- **单一教学目标**：在 100,000 条确定性模拟订单数据上，量化对比 **全表扫描（`Seq Scan`）**、**破坏最左前缀 / 列上套函数导致索引失效**、**复合索引回表（`Index Scan`）** 与 **覆盖索引免回表（`Index Only Scan`）** 的扫描行数、模拟读页数（`Buffers`）与执行计划差异。
- **剥离的噪音与预计规模**：剥离 Docker、PostgreSQL 安装、NestJS 与 HTTP 路由；核心引擎与实验脚本拆分控制在合理范围内（主入口 `src/index.ts` 约 95–115 行，纯 TS 迷你索引执行器 `src/mini-query-engine.ts` 约 110 行），另配 `src/index.test.ts`（3 条 Vitest 单测）确保结果集 100% 等价且性能指标确定性可断言。
- **核心验证脚本**：`pnpm run verify:lesson -- L30`
- **预期输出结构**：
  - `=== 实验 1：无索引全表扫描 (Seq Scan) ===`（扫描 100,000 行，高页读取）
  - `=== 实验 2：跳过最左列 / 列上套函数导致索引失效 (Fallback to Seq Scan) ===`（依然扫描 100,000 行，打印失效原因）
  - `=== 实验 3：命中复合索引 (status, requesterId, createdAt) + 回表 (Index Scan) ===`（扫描数十行，但需回主表取 `title`）
  - `=== 实验 4：覆盖索引 (INCLUDE totalCents) 零回表 (Index Only Scan) ===`（扫描数十行，0 次 Heap Fetch）
  - 汇总对照表：4 种方案的计划节点、扫描行数、回表次数与结果条数完全一致。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（破坏最左前缀）**：在 `src/index.ts` 中把实验 3 的查询条件删掉最左列 `status`（只保留 `requesterId`）或把索引定义改为 `["createdAt", "status", "requesterId"]`，重新运行 `pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start`，亲眼看到执行计划从 `Index Scan` 瞬间退化回 `Seq Scan`，扫描行数从几十行暴涨至 `100,000` 行。
  - **实验 2（破坏覆盖索引触发回表）**：在实验 4 的 `select` 字段数组中加入未包含在覆盖索引里的 `"title"`，重新运行，观察计划节点从 `Index Only Scan` 降级为 `Index Scan`，`heapFetches`（回表次数）从 `0` 瞬间变为实际返回行数。

### Demo 2：`demos/L30-D02-prisma-vs-drizzle-query-compare/`
- **包名**：`@ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare`
- **单一教学目标**：针对同一个“多条件订单审批检索”需求，并排对比 **Prisma 风格对象查询** 与 **Drizzle 风格 SQL-First 类型安全查询构造器** 的类型推导、参数化 SQL 透明度（`$1, $2` 防 SQL 注入）及静态慢查询/反模式诊断（如左模糊 `LIKE '%...'`、深分页 `OFFSET` 告警）。
- **剥离的噪音与预计规模**：不依赖真实数据库或重型外部 ORM 运行时，主入口 `src/index.ts` 约 100–115 行，精简构造器与诊断器 `src/query-builders.ts` 约 110 行，另配 `src/index.test.ts`（3 条 Vitest 单测）验证两种风格产出语义等价的 SQL 与参数绑定、类型安全列引用、以及慢查询/注入告警拦截。
- **核心验证脚本**：`pnpm run verify:lesson -- L30`
- **预期输出结构**：
  - `=== 实验 1：Prisma 风格对象查询编译结果（高抽象，自动处理嵌套与字段映射）===`
  - `=== 实验 2：Drizzle 风格 SQL-First 链式查询编译结果（所见即所得，精准控制 JOIN / Keyset 分页）===`
  - `=== 实验 3：慢查询与安全反模式审计（检测左模糊 LIKE '%...'、OFFSET 深分页与拼接注入）===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期列名防拼错）**：在 `src/index.ts` 中把 Drizzle 风格查询里的 `ordersTable.totalCents` 故意错拼为 `ordersTable.totalAmount`，运行 `typecheck`，亲眼看到 TypeScript 立刻抛出 `TS2339: Property 'totalAmount' does not exist on type ...`，理解强类型 Schema 如何在编译期消灭 SQL 拼写错误。
  - **实验 2（触发慢查询与注入审计拦截）**：把查询里的安全键集游标改成 `offset: 50000` 或把关键词搜索改成左模糊 `titleContains: "显示器"`，运行 `start`，亲眼看到诊断器立即标红 `OFFSET_DEEP_PAGINATION` / `LEADING_WILDCARD_LIKE` 风险提示及修复建议。

---

## 6. 实战项目增量规划（`projects/p4-order-workflow-backend`）

- **目标项目**：`projects/p4-order-workflow-backend/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p4-order-workflow-backend/prisma/schema.prisma` — 在 `Order` 模型中将原有粗粒度索引升级为贴合真实多条件检索与键集排序的复合索引（`idx_orders_status_requester_created_desc`、`idx_orders_status_amount_created_desc`、`idx_orders_requester_created_desc`），并运行 `db:validate` 校验通过。
  - `[新增]` `projects/p4-order-workflow-backend/src/orders/order-query-sql.ts` — 编写生产级 PostgreSQL 参数化原生 SQL 构造器（支持多条件筛选 + `(created_at DESC, id DESC)` 键集游标分页，零字符串拼接防注入），以及复合索引命中分析器与 `EXPLAIN (ANALYZE, BUFFERS)` 诊断语句生成器。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.schemas.ts` — 新增 `ListOrdersQuerySchema`（校验 `status`、`requesterId`、`minCents`、`maxCents`、`limit`、`cursor` 并通过 `.superRefine` 校验 `minCents <= maxCents`）与 `ApprovalQueueQuerySchema`。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.types.ts` — 新增 `OrderSearchFilters`、`OrderCursorPayload`、`OrderPageMeta`、`OrderPageResult`、`OrderQueryPlanHint` 强类型契约。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.repository.ts` — 扩展 `OrderRepository` 接口新增 `search(filters: OrderSearchFilters): OrderPageResult`，在 `InMemoryOrderRepository` 中维护有序索引视图并实现键集游标分页、扫描行数统计与命中索引提示（保持 `findAll()` 完全向后兼容）。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.service.ts` — 升级 `listOrders` 支持多条件检索与游标分页（同时强力守住 BOLA 底线：若 `EMPLOYEE` 传入非本人 `requesterId` 立即抛 `403` 并写入 `DENIED` 审计日志，未传则自动绑定 `actor.id`）；新增 `listApprovalQueue`（根据角色自动将 ABAC 金额边界与排除自审条件**下推到索引查询层**：经理 `<= 1_000_000`、财务 `> 1_000_000`）。
  - `[修改]` `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` — `GET /api/orders` 接入 `@Query(new ZodValidationPipe(ListOrdersQuerySchema))` 返回 `{ items, pageInfo, queryPlan }`；在 `:id` 路由前新增静态路由 `GET /api/orders/approval-queue`（`@RequirePermissions("order:approve")`）。
  - `[新增]` `projects/p4-order-workflow-backend/src/order-query-optimization.test.ts` — 覆盖多条件组合筛选、键集游标连续翻页零漏零重、`EMPLOYEE` 越权筛选拦截、`approval-queue` 经理/财务金额下推与排除自审、参数化原生 SQL 防注入与索引计划分析器断言。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run test`（全部既有 5 套 23 条测试 + 新增测试套件全绿）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **B-Tree 索引（B-Tree Index）** | 第 3.1 节 | 像多层平衡目录树一样的数据库数据结构，默认用于等值查找、范围查找与有序排序，把百万级全表翻找压缩成 3~4 次树高跳转 |
| **写放大（Write Amplification）** | 第 3.1 节 | 每插入或更新一条业务记录时，数据库必须同步更新表上所有相关索引树，导致索引建得越多写入开销成倍放大的现象 |
| **联合索引 / 复合索引（Composite Index）** | 第 3.2 节 | 把多个列按指定先后顺序共同编进同一棵 B-Tree 目录树中的索引，专门用于加速多条件组合过滤与排序 |
| **最左前缀原则（Leftmost Prefix Rule）** | 第 3.2 节 | 使用联合索引 `(a, b, c)` 时，查询条件必须从最左列 `a` 开始连续匹配，跳过 `a` 直接查 `b` 或 `c` 通常无法直接命中该索引 |
| **回表（Table Lookup / Heap Fetch）** | 第 3.2 节 | 先在索引树里找到符合条件的行物理位置，再根据位置指针跳回主表（Heap）读取索引里没有的其他字段的二次寻址操作 |
| **覆盖索引（Covering Index / `INCLUDE`）** | 第 3.2 节 | 查询所需的所有列全部包含在索引（或其 `INCLUDE` 附加列）中，数据库只查索引树即可返回结果、彻底免去回表的高效索引 |
| **执行计划（Execution Plan / `EXPLAIN ANALYZE`）** | 第 3.3 节 | 数据库查询优化器为一条 SQL 制定的具体执行路线图；加上 `ANALYZE, BUFFERS` 会真实执行并回报每步耗时、行数与内存/磁盘读页数 |
| **全表扫描 vs 索引扫描（`Seq Scan` / `Index Scan` / `Index Only Scan`）** | 第 3.3 节 | `Seq Scan` 是从头到尾逐页翻整张主表；`Index Scan` 是先查索引再回表；`Index Only Scan` 是仅靠覆盖索引直接出结果（0 回表） |
| **键集分页（Keyset Pagination）** | 第 3.3 节 | 用上一页最后一条记录的排序键组合（如 `(created_at, id)`）作为下一页起点条件的分页法，彻底消灭深分页 `OFFSET` 丢弃前 N 万行的性能退化 |
| **查询下推（Predicate Pushdown）** | 第 6.2 节 | 把原本在应用内存里用 `Array.filter` 做的过滤条件（如金额区间、归属用户）直接推到数据库 `WHERE` 与索引层执行，减少无效数据拉取 |
| **Drizzle ORM（SQL-First TypeScript ORM）** | 第 3.4 节 | 以原生 SQL 为核心、直接用 TypeScript 代码声明表结构且零 Rust 查询引擎的轻量级 ORM，强调 SQL 透明度与极低运行开销 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart TD`（第 3.2 节）：联合索引 B-Tree 查找路径与“回表（`Index Scan`）” vs “覆盖索引免回表（`Index Only Scan`）”双路径对比图。
  2. `flowchart LR`（第 3.4 节）：Prisma（Schema-First + 查询引擎层）vs Drizzle（TS Schema + SQL-First 直连）分层架构与选型决策树图。
- **高频报错 FAQ 预判（3 条）**：
  1. **建了索引但 `EXPLAIN` 依然走 `Seq Scan`**：可能原因包括表数据量太小（优化器认为全表扫几页更快）、违反最左前缀、在索引列上套了函数/隐式类型转换、或 `LIKE '%关键词%'` 左模糊。
  2. **在 Prisma `schema.prisma` 中写了 `@@index([createdAt(sort: Desc)])` 却被旧环境报错或忽略**：解析 PostgreSQL 索引排序方向声明语法、Prisma 6 支持与迁移同步注意事项。
  3. **把用户输入的筛选条件直接用模板字符串拼进 `$queryRawUnsafe` 导致 SQL 注入或语法崩溃**：解释 `$1, $2` 参数化占位符与 `Prisma.sql` 模板标签的安全机制。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 联合索引 `(status, requester_id, created_at)` 下 4 条不同 `WHERE` 语句的命中与失效判断；② Prisma 与 Drizzle 在团队场景下的合理选型判断。
  - 排错/读代码题（2 题）：① 读一段真实的 `EXPLAIN (ANALYZE, BUFFERS)` 输出（含 `Seq Scan` + `Sort` + `Buffers`），定位瓶颈并写出优化复合索引；② 找出一处 `$queryRawUnsafe` 字符串拼接 SQL 注入 + `OFFSET 100000` 深分页的双重缺陷并修复。
  - 动手拓展题（1 题）：为 P4 `AuditLog` 表设计一条加速“按 `actor_id` + `outcome = 'DENIED'` 倒序查最近 20 条违规审计”的复合索引与键集分页参数化 SQL。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 成长期 Stage 2）：
  - **绿灯**：把真实的 `EXPLAIN (ANALYZE, BUFFERS)` 输出和表结构（DDL）一起发给 AI，让 AI 逐行解读哪个节点最慢、并给出 2 个候选索引方案；再由自己结合数据量、写放大和真实 `EXPLAIN ANALYZE` 实测验证。
  - **红灯**：严禁在没给表数据分布、没跑真实 `EXPLAIN ANALYZE` 的情况下，盲目照搬 AI 建议给每张表加一堆单列索引，更严禁直接上线 AI 拼出来的 `$queryRawUnsafe` 字符串拼接 SQL。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo 与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
