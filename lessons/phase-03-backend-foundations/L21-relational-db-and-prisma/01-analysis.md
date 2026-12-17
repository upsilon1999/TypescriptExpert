# Step 1 单课深度分析文档：`L21` - 关系型数据库心智与 Prisma 实战：建表、关联与迁移

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程` |
| **课号与目录** | `L21` / `lessons/phase-03-backend-foundations/L21-relational-db-and-prisma/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service` |
| **前序依赖课程** | `L10`（异步 `async/await` 与 Zod 边界校验）、`L19`（Docker Compose 与 PostgreSQL 16 基础容器编排）、`L20`（Fastify 5 三层架构 `Route/Service/Repository`、Zod Fail-Fast 环境变量校验与优雅停机） |
| **本课明确不讲（Scope Out）** | ① 游标分页、关键词全文检索与 RFC 7807 统一错误码映射（留给 `L22`）；② 用户密码哈希、注册登录与 JWT 鉴权（留给 `L23`，本课 `User` 表仅建基础字段并预留外键关联）；③ 事务隔离级别、乐观锁/悲观锁防超卖（留给 `L28`）；④ `EXPLAIN ANALYZE` 执行计划深度调优与 Prisma vs Drizzle 底层对比（留给 `L30`） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用“Excel 分表 + 身份证号索引”的心智模型讲清**为什么不能把所有数据塞进一张大表**，并能画出包含 `User`、`Bookmark`、`Tag`、`BookmarkTag` 四张表的 `1:N` 与 `N:M` 实体关系（ER）图。
2. 能读懂并编写包含主键（`@id`）、外键（`@relation`）、唯一约束（`@unique`）、复合主键（`@@id`）与级联删除（`onDelete: Cascade`）的 `schema.prisma` 文件，并解释 `prisma generate` 与 `prisma migrate` 各自做了什么。
3. 能通过最小化独立 Demo 亲手复现唯一冲突（`P2002`）、外键拦截（`P2003`）、级联删除行为以及 **N+1 查询爆炸**，并用 `include` 将 SQL 次数从 `1 + N` 压降至常量级。
4. 能在 `projects/p3-bookmark-api-service` 中在不修改 `Route` 与 `Service` 业务代码的前提下，落地 `PrismaBookmarkRepository`、PostgreSQL 迁移文件与连接池优雅释放，并通过全部自动化验证。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：关系型数据库与范式直觉<br/>为什么拆表 + 主键/外键/唯一约束"]
  K2["核心点 2：1:N 与 N:M 关联建模<br/>显式中间表 BookmarkTag 与 onDelete: Cascade"]
  K3["核心点 3：Prisma 6 工作流与迁移纪律<br/>schema.prisma → generate → migrate dev/deploy"]
  K4["核心点 4：N+1 查询陷阱与 include 预加载<br/>循环查库性能雪崩 vs 批量关联查询"]
  K5["核心点 5：Repository 模式无缝切换落库<br/>PrismaBookmarkRepository + P2025 映射 + 连接释放"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 关系型数据库、范式直觉与主键/外键/唯一约束 | `L2 抽象模型` | 生活类比（Excel 重复录入翻车 vs 身份证号关联表）+ `erDiagram` + 实测报错 | 是（`L21-D01`） |
| 2 | `1:N` 与 `N:M` 显式中间表设计及级联删除（`onDelete: Cascade`） | `L3 反直觉陷阱` | 图书借阅登记本类比 + `erDiagram` + 实测删书签留标签 + 改错实验 | 是（`L21-D01`） |
| 3 | Prisma 6 Schema、`prisma generate` 类型生成与 `migrate` 演进纪律 | `L2 抽象模型` | 建筑蓝图→施工图纸→施工日记类比 + `flowchart LR` 工作流图 + P3 真实迁移 SQL | 否（直接落地 `P3`） |
| 4 | N+1 查询性能陷阱与 `include` 预加载优化 | `L3 反直觉陷阱` | 跑腿买菜一趟 vs 跑 N 趟类比 + `sequenceDiagram` + SQL 计数器实测 + 改错实验 | 是（`L21-D02`） |
| 5 | `PrismaBookmarkRepository` 替换内存仓储与 `P2025`/连接池治理 | `L2 抽象模型` | 复用 L20 冷库替换心智 + 真实代码拆解 + 单元测试与 PG 集成验收 | 否（直接落地 `P3`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：为什么不能在 `Bookmark` 表里直接存一个 `tags: "ts,backend,prisma"` 逗号字符串？
- **错误直觉**：弱基础学员习惯了 JS 数组或 Excel 单表思维，觉得把多个标签用逗号拼成一列存进去最省事，何必拆成 `Bookmark`、`Tag`、`BookmarkTag` 三张表这么麻烦？
- **高频卡壳场景**：当需要“查所有带 `ts` 标签的书签”（`LIKE '%ts%'` 会误把 `typescript`、`assets` 也搜出来）、或者“把标签 `ts` 全局重命名为 `typescript`”（必须全表扫几百万行字符串做替换）时彻底崩溃。
- **生活化类比**：就像学校的社团名单——如果在“学生花名册”每人后面拿铅笔写一串“篮球社,编程社,摄影社”，一旦“编程社”改名叫“AI 编程社”，教务处得翻遍全校 5000 个人的档案逐行擦改；而拆出一张“社团表”和一张“报名登记表（学号 + 社团编号）”后，改社团名只需要改 1 行。
- **类比边界提醒**：关系型数据库拆表遵循的是**范式（减少更新异常和查询歧义）**，但并非拆得越碎越好；在极少数只读展示、永不按元素反查的扩展配置场景下，PostgreSQL 也允许使用 `JSONB` 列，本课先打牢标准关联表基本功。

### 盲区 2：以为删掉一条 `Bookmark`，对应的 `Tag` 也会被删掉（或反过来以为不设级联就能随便删父记录）
- **错误直觉**：对 `onDelete: Cascade` 的方向感到晕头转向，搞不清“删书签时到底会删 `BookmarkTag` 还是把 `Tag` 也删了”，甚至在 `BookmarkTag` 指向 `Tag` 时误删公共标签，或因忘记加 `onDelete: Cascade` 导致删书签报外键约束错误 `P2003`。
- **高频卡壳场景**：写 `schema.prisma` 时直接复制外键字段，删父记录时突然炸出 `Foreign key constraint failed`，不知谁指向谁。
- **生活化类比**：把 `BookmarkTag` 想成一张“书签贴纸的粘贴记录”。撕掉一本书（删除 `Bookmark`）时，贴在这本书上的粘贴记录（`BookmarkTag`）自然跟着销毁，但抽屉里那卷“TypeScript”标签贴纸（`Tag`）本身还在，其他书依然贴着它。
- **类比边界提醒**：数据库里的 `onDelete: Cascade` 是**沿着外键指向的反向自动执行的硬动作**——只有当子表外键指向父表时，删除父表记录才会级联删除子表记录；而且级联删除不会触发应用层代码里的 `if` 钩子，涉及财务订单/审计数据时企业通常使用 `Restrict`（禁止删除）或软删除，而不会无脑用 `Cascade`。

### 盲区 3：分不清 `prisma generate`、`prisma db push` 和 `prisma migrate dev` 的区别
- **错误直觉**：改完 `schema.prisma` 后发现 TypeScript 依然报“属性不存在”，或者改完数据库后代码直接炸了，以为“改了 `schema.prisma` 就自动同步了数据库和类型”。
- **高频卡壳场景**：把 `prisma db push` 当成生产部署命令（不产生迁移 SQL 历史、容易在生产误删列丢数据），或者修改完 `schema.prisma` 忘了跑 `prisma generate` 导致 IDE 类型提示滞后。
- **生活化类比**：`schema.prisma` 是**建筑设计蓝图**；`prisma migrate dev` 是**生成一份带编号的施工变更单（`migration.sql`）并按单施工**，以后去其他城市建分店（生产环境 `prisma migrate deploy`）按施工单一步步盖绝对不会盖错；`prisma generate` 则是**根据新蓝图重新印制大楼房间号索引手册（TypeScript 类型定义）**，不重印手册前台（编译器）就不知道新加了 305 室。
- **类比边界提醒**：`prisma db push` 类似于原型期“不留图纸直接敲墙改格局”，只适合个人一次性实验，**严禁用于团队协作分支或生产数据库**。

### 盲区 4：觉得在 `for` 循环里 `await prisma.xxx.findMany()` 写起来很直观，看不到背后的 N+1 性能灾难
- **错误直觉**：在内存数组里写 `for` 循环遍历几乎零耗时，学员自然以为在 `for` 循环里查数据库也一样快，本地只有 3 条测试数据时完全感觉不到卡顿。
- **高频卡壳场景**：接口上线后，一页返回 50 条书签竟然向 PostgreSQL 发出 `1 + 50 = 51` 次网络往返查询，导致数据库连接池迅速打满、响应时间从 10ms 飙升到数秒。
- **生活化类比**：你要买 10 样菜，**N+1 查询**相当于先出门看一眼菜谱（1 趟），然后出门买 1 根葱回家、再出门买 1 颗蒜回家……来回跑 11 趟；而 **`include` 预加载**则是拿着清单一次去超市把 10 样菜装一篮子拎回来，往返次数固定，不随菜品数量线性暴涨。
- **类比边界提醒**：Prisma 的 `include` 底层既可能生成 `JOIN` 也可能生成 `WHERE id IN (...)` 的批量查询（固定 2–3 条 SQL），核心收益是**消除与数据条数 `N` 成正比的数据库网络往返次数**，而不是“永远只生成 1 条 SQL”。

---

## 5. 最小化独立 Demo 详细规划

> 为严格遵守 `project-spec.md` 第 6.4 条“最小化 Demo 离线确定性、不依赖外部容器即可一键通过 `verify:lesson` 与 `verify:all`”原则，同时确保学员操作的是 **100% 真实的 Prisma 6 Client + 真实关系型数据库引擎**，本课两个独立 Demo 使用 **Prisma 6 + 本地临时 SQLite 文件数据库**（每次运行自动清理重建并用 Prisma 生成的标准 DDL 建表，且开启 `PRAGMA foreign_keys = ON` 强制执行真实外键约束），并将 Prisma 生成目录隔离在各包 `generated/prisma` 下防止 Monorepo 多 Schema 冲突；实战项目 `P3` 则严格使用 **Prisma 6 + PostgreSQL 16**。

### Demo 1：`demos/L21-D01-relational-schema-and-constraints/`
- **包名**：`@ts-expert/demo-l21-d01-relational-schema-and-constraints`
- **单一教学目标**：用真实 Prisma 6 Client 亲眼验证 `1:N` / `N:M` 关联建模、唯一约束（`P2002`）、外键约束（`P2003`）以及 `onDelete: Cascade` 级联删除“删书签自动清理中间表、但保留公共标签”的真实行为。
- **剥离的噪音与预计规模**：不含 Fastify 路由、不含 HTTP 请求、不含 Docker 容器；包含 `prisma/schema.prisma`（约 40 行）+ `src/index.ts`（约 110 行，含确定性初始化与 4 个清晰实验区）。
- **核心验证脚本**：`pnpm run verify:lesson -- L21`
- **预期输出结构**：
  - `=== 实验 1：创建用户、书签与多对多标签（1:N + N:M connectOrCreate） ===`
  - `=== 实验 2：唯一约束拦截重复邮箱（触发真实 Prisma P2002） ===`
  - `=== 实验 3：外键约束拦截幽灵 userId（触发真实 Prisma P2003） ===`
  - `=== 实验 4：级联删除验证（删书签自动清中间表，但公共 Tag 完好保留） ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 1**：在 `src/index.ts` 创建书签时，把 `userId: alice.id` 临时改为错误的属性名或漏传必填字段 `url`（或改为 `userId: 123` 数字类型），运行 `pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run typecheck`。
  - **预期触发**：TypeScript 编译期立刻报错（`TS2322` / `TS2353`），证明 `prisma generate` 生成的强类型客户端把数据库列类型死死锁在了编译期。
  - **实验动作 2**：在 `src/index.ts` 中注释掉 `PRAGMA foreign_keys = ON` 或把实验 3 中 `try/catch` 里的错误放行，观察未加保护或触发 `P2003` 时的真实报错信息。
  - **教学领悟**：明白“数据库约束（最后防线）+ Prisma 强类型（编译期防线）”的双重安全网，并分清 `BookmarkTag` 级联删除与 `Tag` 独立留存的区别。

### Demo 2：`demos/L21-D02-n-plus-one-and-include/`
- **包名**：`@ts-expert/demo-l21-d02-n-plus-one-and-include`
- **单一教学目标**：通过 Prisma 6 `query` 事件实时计数，量化复现循环查库的 **N+1 查询爆炸（`1 + 4 = 5` 条 SQL）** 与 **`include` 预加载优化（固定 3 条批量 SQL）** 的鲜明对比。
- **剥离的噪音与预计规模**：不含 HTTP/业务路由，仅建最小化 `Bookmark` + `Tag` + `BookmarkTag` 3 表并灌入 4 条固定种子书签；核心代码 `src/index.ts` 约 100 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L21`
- **预期输出结构**：
  - `=== 准备测试数据：4 条书签 + 关联标签 ===`
  - `=== 实验 1（反例）：for 循环逐条查标签 → 复现 N+1 爆炸（实测 SQL 次数: 5 次 = 1 + 4） ===`
  - `=== 实验 2（正解）：使用 include 一次性预加载 → 常量级 SQL（实测 SQL 次数: 3 次，与 N 无关） ===`
  - `=== 对照结论：两套方案返回业务数据完全一致，但 SQL 往返次数从 O(N) 降为 O(1) ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：将种子书签数量从 `4` 条临时扩充到 `8` 条并运行 `start`。
  - **预期触发**：实验 1（N+1 反例）的实测 SQL 次数立刻从 `5` 次涨到 `9` 次（`1 + 8`），而实验 2（`include` 正解）的 SQL 次数**依然纹丝不动保持为 `3` 次**。
  - **教学领悟**：直观建立 `O(N)` 线性爆炸 vs `O(1)` 常量查询的性能直觉，从此一眼识别并拒绝循环 `await prisma...`。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p3-bookmark-api-service/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p3-bookmark-api-service/package.json` — 新增 `prisma`（devDependencies）与 `@prisma/client`（dependencies）锁定 `^6`；新增 `db:generate`、`db:validate`、`db:migrate`、`db:migrate:deploy`、`test:pg` 脚本。
  - `[新增]` `projects/p3-bookmark-api-service/prisma/schema.prisma` — 正式 PostgreSQL 16 数据模型：`User`、`Bookmark`、`Tag`、`BookmarkTag`（含 `1:N`、`N:M` 显式中间表、`@@id`、`@unique`、`@@index`、`onDelete: Cascade`、`output = "../generated/prisma"`）。
  - `[新增]` `projects/p3-bookmark-api-service/prisma/migrations/migration_lock.toml` 与 `20261217000000_init_bookmark_schema/migration.sql` — 由 Prisma 6 引擎真实生成的 PostgreSQL 初始迁移 SQL。
  - `[新增]` `projects/p3-bookmark-api-service/src/db/prisma.ts` — `createPrismaClient(databaseUrl)` 工厂与连接释放封装。
  - `[新增]` `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` — 实现 `BookmarkRepository` 接口（零修改 `Route`/`Service`！）：封装默认系统演示用户自动 `upsert`（为 L23 多用户认证前平滑过渡）、`connectOrCreate` 标签关联、`include` 防 N+1、`P2025` 删除不存在返回 `false`。
  - `[新增]` `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.test.ts` — 覆盖 `PrismaBookmarkRepository` 查询映射、`?tag` 过滤、`connectOrCreate`、`P2025` 映射与非 `P2025` 异常透传的强类型自动化单测（零 `any`，支持离线运行）。
  - `[新增]` `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.pg.test.ts` — 可选真实 PostgreSQL 16 集成测试（通过 `RUN_PG_TESTS=1` / `pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg` 触发，启动 Docker Compose 后一键跑通真库 CRUD + 级联删除验证）。
  - `[修改]` `projects/p3-bookmark-api-service/src/config/env.ts` & `env.test.ts` — 新增 `STORAGE_DRIVER`（`"memory" | "prisma"`，默认 `"memory"`）与 `DATABASE_URL`（仅允许 `postgresql://` / `postgres://`），并在 `STORAGE_DRIVER=prisma` 时强制要求 `DATABASE_URL` 非空（Fail-Fast 跨字段 `.superRefine` 校验）。
  - `[修改]` `projects/p3-bookmark-api-service/src/index.ts` — 支持按 `STORAGE_DRIVER` 切换 `PrismaBookmarkRepository`，并在 `shutdown` 优雅停机中调用 `prisma.$disconnect()` 释放数据库连接池。
  - `[修改]` `projects/p3-bookmark-api-service/.env.example` & `README.md` — 补充 `STORAGE_DRIVER` 配置与 Docker PostgreSQL 迁移启动步骤。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate`（Schema 语法与关系合法性校验通过）
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate`（生成强类型 Prisma 6 Client）
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck`（0 报错）
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test`（全部单元测试通过）
  - 启动本地 Docker PostgreSQL 16 后可选执行：`docker compose up -d` → `pnpm --filter @ts-expert/p3-bookmark-api-service run db:migrate:deploy` → `pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg`

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 关系型数据库与 SQL（Relational Database / Table / Row / Column / SQL） | 第 3.1 节 | 用多张带严格列结构的二维表存储数据并通过关联键互相连线的数据库，用标准化语言 SQL（Structured Query Language）读写 |
| 数据库范式与数据冗余（Normalization / Data Redundancy） | 第 3.1 节 | 通过合理拆表消灭同一份信息的重复拷贝，避免改一处漏十处的更新异常 |
| 主键、外键与引用完整性（Primary Key / Foreign Key / Referential Integrity） | 第 3.2 节 | 主键是每行数据的唯一身份证号，外键是子表指向父表身份证号的引线，引用完整性保证绝不出现指向空号的“幽灵数据” |
| 唯一约束与复合主键（Unique Constraint / `@unique` / Composite Primary Key / `@@id`） | 第 3.2 节 | 唯一约束禁止某列出现重复值（如邮箱）；复合主键把多列捆在一起作为联合唯一身份（如 `bookmarkId + tagId`） |
| 一对多、多对多与中间表（`1:N` / `N:M` / Join Table） | 第 3.2 节 | 一位用户有多条书签叫 `1:N`；书签和标签互相可以有多个叫 `N:M`，必须借助专门存配对关系的中间表拆解 |
| 级联删除（`onDelete: Cascade` / `Restrict`） | 第 3.2 节 | 删除父记录时数据库的联动策略：`Cascade` 自动连带清掉子表关联行，`Restrict` 直接拒绝删除保护关联数据 |
| ORM 与 Prisma（ORM / Prisma 6 / `schema.prisma` / `PrismaClient` / `prisma generate`） | 第 3.3 节 | 把数据库表自动映射为强类型 TypeScript 对象和查询方法的桥梁工具；Prisma 通过声明式蓝图生成强类型 `PrismaClient` |
| 数据库迁移（Database Migration / `prisma migrate dev` / `prisma migrate deploy` / `prisma db push`） | 第 3.3 节 | 给数据库表结构变更保留带时间戳的 SQL 演进剧本，确保开发与生产环境按同一顺序安全升级结构 |
| 嵌套写入与连接或创建（Nested Write / `connectOrCreate` / `upsert`） | 第 3.3 节 | 在一次 Prisma 操作中同时处理主表与关联表；`connectOrCreate` 存在则直接挂接、不存在则新建再挂接，`upsert` 存在则更新、不存在则新建 |
| N+1 查询与预加载（N+1 Query Problem / Eager Loading / `include` / `select`） | 第 3.4 节 | 先查 1 次列表再在循环里逐条查 N 次关联数据的性能陷阱；用 `include` 批量预加载或 `select` 按需挑字段可消除线性往返爆炸 |
| Prisma 已知请求错误码（`PrismaClientKnownRequestError` / `P2002` / `P2003` / `P2025`） | 第 4.1 节 | Prisma 将数据库底层报错规整后的标准错误类：`P2002` 唯一冲突、`P2003` 外键约束失败、`P2025` 目标记录不存在 |
| 数据库连接池与优雅断开（Connection Pool / `DATABASE_URL` / `$disconnect()` / `SQLite`） | 第 5 节 | 预先维持一组可复用数据库长连接的“车队”，停机须调用 `$disconnect()` 归还连接；`SQLite` 是单文件免服务端轻量关系型数据库 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `erDiagram`：完整展示 `User`、`Bookmark`、`Tag`、`BookmarkTag` 四张表的主键、外键、唯一约束、`1:N` 与 `N:M` 关系及级联删除方向。
  2. `flowchart LR`：展示 Prisma 6 工程闭环（`schema.prisma` → `prisma migrate dev` 生成 SQL 迁移并同步 DB + `prisma generate` 生成强类型 Client → `tsc` 静态检查 → 运行时查询）。
  3. `sequenceDiagram`：对比 N+1 查询（1 次查书签 + N 次循环查标签）与 `include` 预加载（固定批量查询）在应用进程与数据库之间的往返次数差异。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 改完 `schema.prisma` 后 TypeScript 报错“属性不存在”或找不到新模型（忘记运行 `prisma generate`）。
  2. 执行 `prisma migrate dev` 或连接本地 PostgreSQL 时报 `P1001: Can't reach database server at 127.0.0.1:5432`（Docker Desktop 未启动或未执行 `docker compose up -d` / `.env` 端口密码不匹配）。
  3. 删除父记录或插入关联记录时报 `P2003: Foreign key constraint failed` 或 `P2002: Unique constraint failed`（外键方向配错、漏配 `onDelete: Cascade` 或重复插入唯一字段）。
  4. 在生产或团队协作分支误用 `prisma db push` 导致迁移历史漂移（Drift）或清空数据。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① `N:M` 为什么需要中间表及 `@@id([bookmarkId, tagId])` 作用；② `prisma migrate dev`、`prisma migrate deploy` 与 `prisma db push` 的适用边界。
  - 排错/读代码题（2 题）：① 一段 `for` 循环中 `await prisma.bookmarkTag.findMany(...)` 的 N+1 隐患代码重构为 `include`；② 一段删除书签未捕获 `P2025` 导致直接抛出 500 的仓储代码修复。
  - 动手拓展题（1 题）：在 `projects/p3-bookmark-api-service` 的 `Bookmark` 模型中构思新增 `notes String?` 字段的完整迁移演进步骤与 `PrismaBookmarkRepository` 映射更新。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - **绿灯**：自己先手画 ER 草图与约束清单，再让 AI 生成初始 `schema.prisma`，然后按“外键完整性 + 级联删除方向 + 复合主键/索引 + 无 N+1 循环查询”清单逐行 Code Review AI 输出。
  - **红灯**：严禁把业务描述直接丢给 AI 一把梭生成 Schema 后不看外键/级联策略就直接跑迁移；严禁让 AI 用 `db push --force-reset` 掩盖迁移冲突。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L21-D01` 与 `L21-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
