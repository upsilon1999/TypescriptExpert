# `L21`：关系型数据库心智与 Prisma 实战：建表、关联与迁移

> **所属阶段**：`Phase 3 - Node.js 后端底层原理与轻量级 API 工程` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L10 异步与 Zod](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L19 HTTP 与 Docker PostgreSQL 基础](../L19-http-and-node-network-layer/02-lesson.md)、[L20 Fastify 分层与 Fail-Fast](../L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)
> **关联 Demo**：`demos/L21-D01-relational-schema-and-constraints/`、`demos/L21-D02-n-plus-one-and-include/` | **关联项目**：`projects/p3-bookmark-api-service/`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用“Excel 分表 + 身份证号索引”的心智模型讲清**为什么不能把所有数据塞进一张大表**，并能独立画出包含 `User`、`Bookmark`、`Tag`、`BookmarkTag` 的 `1:N` 与 `N:M` 实体关系（ER）图。
- [ ] 读懂并编写包含主键（`@id`）、外键（`@relation`）、唯一约束（`@unique`）、复合主键（`@@id`）与级联删除（`onDelete: Cascade`）的 Prisma 6 `schema.prisma`，说清 `prisma generate`、`prisma migrate dev`、`prisma migrate deploy` 与 `prisma db push` 的本质区别。
- [ ] 通过两个离线可跑的最小化 Demo，亲手复现唯一冲突（`P2002`）、外键拦截（`P2003`）、级联删除以及 **N+1 查询性能爆炸**，并用 `include` 将 SQL 次数从线性 `O(N)` 压降到恒定常量 `O(1)`。
- [ ] 在 `projects/p3-bookmark-api-service` 中**不改一行 `Route` 和 `Service` 代码**，实现 `PrismaBookmarkRepository` 替换内存仓储、落地 PostgreSQL 16 迁移 SQL，并在停机时优雅释放数据库连接池。

### 课前 1 分钟环境检查
在仓库根目录打开 PowerShell 终端，运行以下命令确认环境与上节课 `P3` 项目处于全绿状态：

```powershell
node -v
pnpm -v
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会在当段用大白话讲清楚，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课（`L20`）我们把 `projects/p3-bookmark-api-service` 升级成了干净利落的 Fastify 5 三层架构，但你有没有注意到一个致命问题？
现在的数据全存在 `InMemoryBookmarkRepository` 的内存 `Map` 里——**只要你按一下 `Ctrl+C` 重启服务器，或者生产环境发布新版本重启进程，用户辛辛苦苦收藏的 10,000 条书签瞬间清零！**

你可能会想：“那我像 Phase 1 的记账 CLI 一样，把整个数组存进一个本地 `bookmarks.json` 文件不就行了吗？”
在单机个人工具里可以，但在真实的多人并发 Web 后端里，JSON 文件会立刻引发三场灾难：
1. **并发写入互相覆盖**：用户 A 和用户 B 在同一毫秒添加书签，同时读写同一个 JSON 文件，后写入的人会直接把先写入的人的数据覆盖抹掉。
2. **检索慢到崩溃**：想要“找出所有带 `typescript` 标签的书签”，你必须把整个几百 MB 的 JSON 文件全读进内存再逐行遍历。
3. **修改一处漏改十处**：如果用户在每条书签里把标签存成 `"ts,prisma"` 字符串，某天产品经理说“把标签 `ts` 统一改名为 `typescript`”，你得扫遍所有历史数据做字符串替换，还极易误把 `"assets"` 里的 `"ts"` 替换坏！

为了彻底解决**持久化、并发安全、高效关联查询与数据一致性**，现代中大型企业后端几乎无一例外都站在**关系型数据库（PostgreSQL）**的肩膀上。今天我们就把关系型数据库的心智模型与 **Prisma 6** 工程化工作流彻底打通！

---

## 3. 核心概念精讲

### 3.1 关系型数据库与范式直觉：为什么要拆表？

> **新术语解释**：
> - **关系型数据库与 SQL（Relational Database / Table / Row / Column / SQL）** —— 把数据装进多张像 Excel 一样有固定表头（**列 Column**）和逐条记录（**行 Row**）的二维**表（Table）**里，并通过编号把不同表串联起来的数据库系统；用来指挥数据库建表、增删改查的标准语言叫 **SQL（Structured Query Language，结构化查询语言）**。
> - **数据库范式与数据冗余（Normalization / Data Redundancy）** —— **数据冗余**是指同一份信息（比如用户昵称或标签名）在很多行里重复抄写；**数据库范式**就是一套“合理拆表、消灭重复抄写”的设计规则，目的是避免“改一处、漏十处”的数据撕裂。

**生活化类比**：想象一所 5,000 人的大学教务处。如果他们只用一张大 Excel 表记录“学生姓名、学号、参加的社团（写成 `篮球社,编程社,摄影社`）”，一旦“编程社”改名为“AI 编程社”，教务员必须翻遍 5,000 行逐个修改，只要漏改 1 行，全校数据就自相矛盾了。
聪明的做法是拆成三张小表：
1. **学生表**：每名学生只登记 1 行（学号 + 姓名）；
2. **社团表**：每个社团只登记 1 行（社团编号 + 社团名称）；
3. **报名登记表**：只记录“哪个学号报名了哪个社团编号”。
这样“编程社”改名时，只需修改社团表里的 **1 行**，全校 5,000 名同学看到的名称立刻自动同步！

> **类比边界提醒**：范式并不是“拆得越碎越好”。过度拆表会让一次查询拼接七八张表导致性能下降。在极少数只读展示、不需要按内部元素反查或独立改名的扩展配置字段上，PostgreSQL 也允许使用 **`JSONB`**（PostgreSQL 内置的二进制 JSON 列类型，类似把一张结构灵活的小纸条原封不动塞进单个格子里）适度反范式化；但只要涉及**按条件筛选、去重统计、独立改名或归属隔离**，就必须老老实实拆成规范的关系表。

---

### 3.2 主键、外键、唯一约束与 `1:N` / `N:M` 关联建模

把数据拆成多张表后，数据库靠什么把它们严丝合缝地拼回来、又不至于出现“指向空气的幽灵记录”呢？答案是四把工程铁锁：

> **新术语解释**：
> - **主键、外键与引用完整性（Primary Key / Foreign Key / Referential Integrity）** —— **主键（PK）**是表里每一行独一无二、绝不为空的“身份证号”（如 `User.id`）；**外键（FK）**是子表里专门用来存放父表身份证号的列（如 `Bookmark.userId` 指向 `User.id`）；**引用完整性**是数据库的铁律——只要设了外键，数据库绝不允许你写入一个不存在的 `userId`。
> - **唯一约束与复合主键（Unique Constraint / `@unique` / Composite Primary Key / `@@id`）** —— **唯一约束（`@unique`）**规定某一列全表绝不能出现重复值（如两个用户不能共用同一个 `email`）；**复合主键（`@@id`）**则是把两列或多列捆成一对联合身份证号（例如 `[bookmarkId, tagId]`），确保同一条书签绝不会被重复贴上两个相同的标签。
> - **一对多、多对多与中间表（`1:N` / `N:M` / Join Table）** —— 一位用户拥有多条书签，而每条书签只属于一位用户，这叫 **一对多（`1:N`）**，只需在“多”的那张表放一个外键（`Bookmark.userId`）；一条书签可以有多个标签，一个标签也能贴在多条书签上，这叫 **多对多（`N:M`）**，必须引入一张专门存放配对关系的**中间表（Join Table，即 `BookmarkTag`）**，把 `N:M` 拆成两个 `1:N`。
> - **级联删除（`onDelete: Cascade` / `Restrict`）** —— 当你删除父表记录时，数据库对关联子表记录的自动处理规则：`Cascade`（级联删除）表示自动连带清理子表依赖行；`Restrict`（限制删除）表示只要还有子表引用就拒绝删除父记录。

下面这张 **实体关系图（ER Diagram）** 就是我们为实战项目 `P3` 设计的 4 张表完整结构：

```mermaid
erDiagram
  USER {
    string id PK "主键 (cuid)"
    string email UK "唯一邮箱 (@unique)"
    string name "用户名称"
    datetime created_at "创建时间"
    datetime updated_at "更新时间"
  }

  BOOKMARK {
    string id PK "主键 (cuid)"
    string user_id FK "外键 -> users.id (Cascade)"
    string title "书签标题"
    string url "书签网址"
    datetime created_at "创建时间"
    datetime updated_at "更新时间"
  }

  TAG {
    string id PK "主键 (cuid)"
    string name UK "全局唯一标签名 (@unique)"
    datetime created_at "创建时间"
  }

  BOOKMARK_TAG {
    string bookmark_id PK,FK "复合主键 + 外键 -> bookmarks.id (Cascade)"
    string tag_id PK,FK "复合主键 + 外键 -> tags.id (Cascade)"
    datetime created_at "贴标时间"
  }

  USER ||--o{ BOOKMARK : "1:N 拥有"
  BOOKMARK ||--o{ BOOKMARK_TAG : "1:N 贴标记录"
  TAG ||--o{ BOOKMARK_TAG : "1:N 被引用"
```

**特别留心 `onDelete: Cascade` 的方向（新手最容易搞反的地方）**：
把 `BookmarkTag` 想象成“一本书上的贴纸粘贴记录”：
- 当你撕掉一本书（删除 `Bookmark`）时，贴在这本书上的粘贴记录（`BookmarkTag`）会自动级联销毁，**但抽屉里那卷名为 `"typescript"` 的公共贴纸（`Tag` 表）完好无损**，因为其他书可能还在用它！
- 同样，如果未来注销一个用户（删除 `User`），他名下的所有 `Bookmark` 会级联删除，进而把对应的 `BookmarkTag` 也清理干净，绝不留下孤儿脏数据。

> **类比边界提醒**：`onDelete: Cascade` 是数据库内核直接执行的“硬删”，不会触发你 TypeScript 业务层里的任何 `if` 检查或审计日志。在书签/标签这类轻量关联上用 `Cascade` 非常干净；但到了企业级财务订单、支付流水（Phase 4 `P4`），绝对不能无脑给用户表配 `Cascade` 删订单，而应该用 `Restrict` 拦截或**软删除（Soft Delete，不真正抹掉数据行，而是写入 `deletedAt` 删除时间戳将其标记为已隐藏）**来保留账目。

---

### 3.3 Prisma 6 工作流与数据库迁移纪律

如果每次增删改查都要手拼 SQL 字符串，不仅容易漏写引号、引发 **SQL 注入（SQL Injection，即攻击者在输入框里偷偷塞入恶意 SQL 语法，被后端直接拼进查询语句后骗过数据库执行删表或越权查数据）** 风险，而且查出来的字段在 TypeScript 里全是没类型的 `unknown` 或宽泛对象。

> **新术语解释**：
> - **ORM 与 Prisma（ORM: Object-Relational Mapping / Prisma 6 / `schema.prisma` / `PrismaClient` / `prisma generate`）** —— **ORM（对象关系映射）**是横在 TypeScript 代码和数据库表之间的自动翻译官；**Prisma 6** 是当前 TS 生态最主流的现代 ORM，你只需在一份叫 `schema.prisma` 的声明式蓝图里写清模型和关系，运行 `prisma generate` 后，它就会自动生成带完整 TypeScript 类型提示的 **`PrismaClient`** 查询客户端。
> - **数据库迁移（Database Migration / `prisma migrate dev` / `prisma migrate deploy` / `prisma db push`）** —— **数据库迁移**是指把每一次表结构变更（加表、加列、加索引）固化为按时间戳排序的 SQL 脚本文件（`migration.sql`）并提交到 Git 仓库。`prisma migrate dev` 用于本地开发生成并执行迁移；`prisma migrate deploy` 用于测试/生产环境严格按既有迁移剧本升级；`prisma db push` 不生成历史脚本、直接强同步结构，**仅限个人一次性实验，严禁用于团队协作或生产环境**。
> - **嵌套写入与连接或创建（Nested Write / `connectOrCreate` / `upsert`）** —— Prisma 允许在一次 `create` 调用里同时写入主表和关联表（嵌套写入）；其中 `connectOrCreate` 表示“如果目标标签已存在就直接连上去，不存在就当场新建再连上去”；`upsert`（update + insert）表示“按唯一键查找，存在则更新、不存在则创建”。

来看 Prisma 6 的完整工程闭环流程图：

```mermaid
flowchart LR
  S["1. 编写 schema.prisma<br/>(建筑蓝图)"]
  M["2. prisma migrate dev<br/>(生成带编号 migration.sql 施工单)"]
  DB["3. PostgreSQL 16<br/>(按施工单建表/加约束)"]
  G["4. prisma generate<br/>(印制强类型 PrismaClient 手册)"]
  TS["5. TypeScript 严格编译<br/>(tsc --noEmit 提前拦错)"]
  P["6. 生产部署<br/>prisma migrate deploy"]

  S --> M --> DB
  S --> G --> TS
  M --> P
```

**生活化类比**：
- `schema.prisma` = **建筑设计蓝图**；
- `prisma migrate dev` = **开一张带编号的施工变更单（`migration.sql`）并在本地工地施工**；
- `prisma migrate deploy` = **拿同一批施工单去线上城市建分店，保证线上线下格局 100% 一致**；
- `prisma generate` = **根据最新蓝图重印大楼房间索引手册（TypeScript 类型）**。很多人改了 `schema.prisma` 却忘了跑 `prisma generate`，就像大楼新盖了 305 室却没更新前台通讯录，TypeScript 编译器当然会抱怨“找不到 305 室”！

> **Schema 小语法速览**：你在后面代码里还会看到几个极常用的 Prisma 注解：
> - `@default(cuid())`：让 Prisma 自动生成一种全球几乎不冲突、且按时间大致有序的短字符串 ID（Collision-Resistant Unique Identifier）。
> - `@map("user_id")` / `@@map("bookmarks")`：在 TypeScript 代码里继续写驼峰命名 `userId` / `Bookmark`，而在 PostgreSQL 底层自动映射为行业惯用的小写下划线表名和列名 `bookmarks` / `user_id`。
> - `@@index([userId, createdAt])`：为高频查询列建立数据库“书本目录索引”，避免数据量大了之后逐行翻表（索引底层 **`B-Tree`**——平衡多路搜索树，类似按字母顺序排好序的厚字典目录——我们会在 `L30` 深入拆解）。

---

### 3.4 N+1 查询性能陷阱与 `include` 预加载

> **新术语解释**：
> - **N+1 查询与预加载（N+1 Query Problem / Eager Loading / `include` / `select`）** —— 当你要查 `N` 条书签及其标签时，先发 **1** 条 SQL 查出 `N` 条书签，再在 `for` 循环里对每条书签各发一次 SQL 查标签，导致总查询数随数据条数 `N` 线性暴涨（即复杂度 `O(N)`），这叫 **N+1 查询问题**。用 Prisma 的 **`include`** 提前声明要一起带出的关联表（**预加载 / Eager Loading**），或者用 **`select`** 精确挑选只需要返回的列，可以把数据库往返压成与 `N` 无关的固定次数（复杂度 `O(1)`）。

**生活化类比**：周末你要买 10 样菜。N+1 查询相当于先出门看一眼菜谱回家（1 趟），再出门买 1 根葱回家、再出门买 1 颗蒜回家……总共跑 11 趟；而 `include` 预加载则是拿好清单一次去超市把全部食材打包拎回，不管清单上是 4 样菜还是 50 样菜，出门趟数都是固定的！

```mermaid
sequenceDiagram
  participant App as Node.js 后端
  participant DB as 数据库

  Note over App,DB: 反例：for 循环查库 (N+1 爆炸)
  App->>DB: 1. SELECT * FROM Bookmark (拿到 N 条)
  loop 对每条书签重复执行 N 次
    App->>DB: SELECT * FROM BookmarkTag WHERE bookmarkId = ?
    App->>DB: SELECT * FROM Tag WHERE id IN (...)
  end

  Note over App,DB: 正解：include 批量预加载 (恒定 3 次)
  App->>DB: 1. SELECT * FROM Bookmark
  App->>DB: 2. SELECT * FROM BookmarkTag WHERE bookmarkId IN (bm1..bmN)
  App->>DB: 3. SELECT * FROM Tag WHERE id IN (t1..tM)
```

> **类比边界提醒**：注意上面时序图里的一个小真相——Prisma 的 `include` 并不总是只发“1 条大 JOIN SQL”，在多层嵌套关联（`Bookmark → BookmarkTag → Tag`）下，Prisma 默认会发出 **3 条批量 `IN (...)` 查询**。它的真正威力在于：**不管书签条数 `N` 是 4、8 还是 500，SQL 次数永远恒定为 3 次（`O(1)`），彻底消除与 `N` 成正比的网络往返爆炸！**

---

## 4. 最小化独立 Demo 演练

> 为了让你在不启动 Docker 容器、零网络波动的前提下也能 100% 跑通真实 Prisma 6 引擎，下面两个最小化 Demo 使用 **Prisma 6 + 本地临时 SQLite（单文件免服务端轻量关系型数据库）**，每次运行自动建表、跑完自动删除临时 `.db` 文件；而在第 6 节的实战项目 `P3` 中，我们会完整使用 **Prisma 6 + PostgreSQL 16**。

### 4.1 Demo 1：关系型约束、多对多中间表与级联删除实验室

- **所在目录**：`demos/L21-D01-relational-schema-and-constraints/`
- **本 Demo 只讲透一件事**：亲眼验证 `connectOrCreate` 标签去重、唯一约束拦截（`P2002`）、外键约束拦截（`P2003`）以及 `onDelete: Cascade` 删书签清中间表但保留公共标签。

> **新术语解释**：
> - **Prisma 已知请求错误码（`PrismaClientKnownRequestError` / `P2002` / `P2003` / `P2025`）** —— 当数据库因为约束冲突或找不到记录拒绝执行时，Prisma 会把底层报错规整成标准错误类 `Prisma.PrismaClientKnownRequestError` 并附带统一错误码：`P2002` 表示唯一约束冲突、`P2003` 表示外键约束失败、`P2025` 表示更新或删除的目标记录不存在。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run db:generate
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run typecheck
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：创建用户、书签与多对多标签（1:N + N:M connectOrCreate） ===
书签 1 标签: typescript, prisma
全局 Tag 表去重后总数: 2 (prisma, typescript)

=== 实验 2：唯一约束拦截重复邮箱（触发真实 Prisma P2002） ===
成功拦截重复邮箱 -> 错误码: P2002 (Unique constraint failed)

=== 实验 3：外键约束拦截幽灵 userId（触发真实 Prisma P2003） ===
成功拦截非法外键 -> 错误码: P2003 (Foreign key constraint failed)

=== 实验 4：级联删除验证（删书签清中间表，但公共 Tag 完好保留） ===
删除 bm_1 前 BookmarkTag 行数: 3 -> 删除后: 1
删除书签后公共 Tag 仍保留: prisma, typescript
```

#### 第 2 步：逐段拆解代码（零跳步）
先看蓝图 `demos/L21-D01-relational-schema-and-constraints/prisma/schema.prisma`：

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}

datasource db {
  provider = "sqlite"
  url      = "file:./.demo-l21-d01.db"
}

model User {
  id        String     @id @default(cuid())
  email     String     @unique
  name      String
  createdAt DateTime   @default(now())
  bookmarks Bookmark[]
}

model Bookmark {
  id           String        @id @default(cuid())
  userId       String
  title        String
  url          String
  createdAt    DateTime      @default(now())
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  bookmarkTags BookmarkTag[]
}

model Tag {
  id           String        @id @default(cuid())
  name         String        @unique
  createdAt    DateTime      @default(now())
  bookmarkTags BookmarkTag[]
}

model BookmarkTag {
  bookmarkId String
  tagId      String
  createdAt  DateTime @default(now())
  bookmark   Bookmark @relation(fields: [bookmarkId], references: [id], onDelete: Cascade)
  tag        Tag      @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([bookmarkId, tagId])
}
```

- **第 3 行 `output = "../generated/prisma"` 为什么这么写？** 在 pnpm Monorepo 里多个包都有各自的 `schema.prisma`，把生成目录隔离在各自包下的 `generated/prisma`，就能 100% 防止不同包的 Prisma Client 互相覆盖。
- **第 43 行 `@@id([bookmarkId, tagId])`**：用复合主键从数据库底层锁死“同一条书签不能重复贴同一个标签”。

再看完整源码 `demos/L21-D01-relational-schema-and-constraints/src/index.ts`：

```ts
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma, PrismaClient } from "../generated/prisma/index.js";

const DB_FILE_PATH = resolve(import.meta.dirname, "../prisma/.demo-l21-d01.db");

function cleanupTempDb(): void {
  rmSync(DB_FILE_PATH, { force: true });
  rmSync(`${DB_FILE_PATH}-journal`, { force: true });
}

async function initSchema(prisma: PrismaClient): Promise<void> {
  // SQLite 默认关闭外键检查，开启后才会与 PostgreSQL 一样严格拦截 P2003
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "User" ("id" TEXT NOT NULL PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Bookmark" ("id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "title" TEXT NOT NULL, "url" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Tag" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL UNIQUE, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "BookmarkTag" ("bookmarkId" TEXT NOT NULL, "tagId" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY ("bookmarkId", "tagId"), CONSTRAINT "BookmarkTag_bookmarkId_fkey" FOREIGN KEY ("bookmarkId") REFERENCES "Bookmark" ("id") ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT "BookmarkTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
}

async function main(): Promise<void> {
  cleanupTempDb();
  const prisma = new PrismaClient();

  try {
    await initSchema(prisma);

    console.log("=== 实验 1：创建用户、书签与多对多标签（1:N + N:M connectOrCreate） ===");
    const alice = await prisma.user.create({
      data: { id: "u_alice", email: "alice@example.com", name: "Alice" },
    });

    const bm1 = await prisma.bookmark.create({
      data: {
        id: "bm_1",
        userId: alice.id,
        title: "Prisma 6 官方文档",
        url: "https://www.prisma.io/docs",
        bookmarkTags: {
          create: ["typescript", "prisma"].map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
      include: { bookmarkTags: { include: { tag: true } } },
    });

    await prisma.bookmark.create({
      data: {
        id: "bm_2",
        userId: alice.id,
        title: "TypeScript 手册",
        url: "https://www.typescriptlang.org/docs/",
        bookmarkTags: {
          create: [{ tag: { connectOrCreate: { where: { name: "typescript" }, create: { name: "typescript" } } } }],
        },
      },
    });

    const allTags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
    console.log(`书签 1 标签: ${bm1.bookmarkTags.map((bt) => bt.tag.name).join(", ")}`);
    console.log(`全局 Tag 表去重后总数: ${allTags.length} (${allTags.map((t) => t.name).join(", ")})`);

    console.log("\n=== 实验 2：唯一约束拦截重复邮箱（触发真实 Prisma P2002） ===");
    try {
      await prisma.user.create({
        data: { email: "alice@example.com", name: "冒牌 Alice" },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        console.log(`成功拦截重复邮箱 -> 错误码: ${error.code} (Unique constraint failed)`);
      }
    }

    console.log("\n=== 实验 3：外键约束拦截幽灵 userId（触发真实 Prisma P2003） ===");
    try {
      await prisma.bookmark.create({
        data: { userId: "user_ghost_999", title: "幽灵书签", url: "https://example.com/ghost" },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        console.log(`成功拦截非法外键 -> 错误码: ${error.code} (Foreign key constraint failed)`);
      }
    }

    console.log("\n=== 实验 4：级联删除验证（删书签清中间表，但公共 Tag 完好保留） ===");
    const beforeLinks = await prisma.bookmarkTag.count();
    await prisma.bookmark.delete({ where: { id: bm1.id } });
    const afterLinks = await prisma.bookmarkTag.count();
    const remainingTags = await prisma.tag.findMany({ orderBy: { name: "asc" } });

    console.log(`删除 bm_1 前 BookmarkTag 行数: ${beforeLinks} -> 删除后: ${afterLinks}`);
    console.log(`删除书签后公共 Tag 仍保留: ${remainingTags.map((t) => t.name).join(", ")}`);
  } finally {
    await prisma.$disconnect();
    cleanupTempDb();
  }
}

await main();
```

- **第 14 行 `PRAGMA foreign_keys = ON;`**: `PRAGMA` 是 SQLite 特有的引擎配置指令；SQLite 出于历史兼容默认不校验外键，显式开启后行为就会和 PostgreSQL 一致。
- **第 15–26 行 `CREATE TABLE ...`**：在数据库术语里，建表/改表结构的 SQL 叫 **DDL（Data Definition Language，数据定义语言）**；这里为了 Demo 免迁移命令一键秒跑而直接建表，真实项目中一律用 `prisma migrate` 管理。
- **第 102–105 行 `finally { await prisma.$disconnect(); ... }`**：无论中间是否抛错，结束前都释放数据库连接并清理临时文件。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看正确代码容易“以为自己懂了”。现在请亲手把外键字段类型改错，亲眼看看 Prisma 自动生成的强类型如何在编译期就拦下错误！

1. 打开 `demos/L21-D01-relational-schema-and-constraints/src/index.ts`，找到第 `44` 行：
   `userId: alice.id,`
2. 把它临时改成：
   `userId: 123,`
3. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run typecheck
   ```
4. **你会看到的报错关键词**：
   ```text
   src/index.ts(44,9): error TS2322: Type 'number' is not assignable to type 'string'.
   ```
5. **人话翻译与底层启示**：因为 `schema.prisma` 里写了 `userId String`，`prisma generate` 已经把这一约束刻进了 TypeScript 类型定义里。你还没运行代码、还没连数据库，`tsc` 就当场拦截了字段类型错配。
6. **实验收尾**：把第 `44` 行改回 `userId: alice.id,`，再次运行 `typecheck` 确认恢复 0 报错。

---

### 4.2 Demo 2：N+1 查询性能爆炸 vs `include` 预加载实验室

- **所在目录**：`demos/L21-D02-n-plus-one-and-include/`
- **本 Demo 只讲透一件事**：通过监听 `prisma.$on("query", ...)` 真实统计 SQL 次数，亲眼见证循环查库的 `O(N)` 爆炸与 `include` 的 `O(1)` 恒定查询。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run db:generate
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run typecheck
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 准备测试数据：4 条书签 + 关联标签 ===

=== 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===
书签数量 N = 4，实测发出 SQL 次数 = 9 次

=== 实验 2（正解）：使用 include 批量预加载 ===
书签数量 N = 4，实测发出 SQL 次数 = 3 次

=== 对照结论 ===
两种查询返回的业务数据是否 100% 一致: true
- 01. TypeScript 官网 -> [docs, ts]
- 02. Fastify 文档 -> [backend, http]
- 03. Prisma 指南 -> [database, ts]
- 04. PostgreSQL 手册 -> [database, sql]
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L21-D02-n-plus-one-and-include/src/index.ts`：

```ts
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "../generated/prisma/index.js";

const DB_FILE_PATH = resolve(import.meta.dirname, "../prisma/.demo-l21-d02.db");

interface SeedBookmark {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly tags: readonly string[];
}

// 动手改错实验：把这里从 4 条扩展到 8 条，观察实验 1 与实验 2 的 SQL 次数变化
const SEED_BOOKMARKS: readonly SeedBookmark[] = [
  { id: "bm_1", title: "01. TypeScript 官网", url: "https://www.typescriptlang.org", tags: ["ts", "docs"] },
  { id: "bm_2", title: "02. Fastify 文档", url: "https://fastify.dev", tags: ["backend", "http"] },
  { id: "bm_3", title: "03. Prisma 指南", url: "https://www.prisma.io", tags: ["ts", "database"] },
  { id: "bm_4", title: "04. PostgreSQL 手册", url: "https://www.postgresql.org", tags: ["database", "sql"] },
];

function cleanupTempDb(): void {
  rmSync(DB_FILE_PATH, { force: true });
  rmSync(`${DB_FILE_PATH}-journal`, { force: true });
}

async function initSchema(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Bookmark" ("id" TEXT NOT NULL PRIMARY KEY, "title" TEXT NOT NULL, "url" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Tag" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL UNIQUE);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "BookmarkTag" ("bookmarkId" TEXT NOT NULL, "tagId" TEXT NOT NULL, PRIMARY KEY ("bookmarkId", "tagId"), CONSTRAINT "BookmarkTag_bookmarkId_fkey" FOREIGN KEY ("bookmarkId") REFERENCES "Bookmark" ("id") ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT "BookmarkTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
}

async function main(): Promise<void> {
  cleanupTempDb();
  let sqlCount = 0;
  let countingEnabled = false;
  const prisma = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
  prisma.$on("query", () => {
    if (countingEnabled) sqlCount += 1;
  });

  try {
    await initSchema(prisma);
    for (const item of SEED_BOOKMARKS) {
      await prisma.bookmark.create({
        data: {
          id: item.id,
          title: item.title,
          url: item.url,
          bookmarkTags: {
            create: item.tags.map((name) => ({
              tag: { connectOrCreate: { where: { name }, create: { name } } },
            })),
          },
        },
      });
    }

    console.log(`=== 准备测试数据：${SEED_BOOKMARKS.length} 条书签 + 关联标签 ===`);

    // 实验 1（反例）：先查列表，再在 for 循环里逐条查标签 -> N+1 查询爆炸
    sqlCount = 0;
    countingEnabled = true;
    const rawList = await prisma.bookmark.findMany({ orderBy: { title: "asc" } });
    const badResult: { title: string; tags: string[] }[] = [];
    for (const bm of rawList) {
      const links = await prisma.bookmarkTag.findMany({
        where: { bookmarkId: bm.id },
        include: { tag: true },
        orderBy: { tag: { name: "asc" } },
      });
      badResult.push({ title: bm.title, tags: links.map((l) => l.tag.name) });
    }
    countingEnabled = false;
    const nPlusOneQueries = sqlCount;

    console.log("\n=== 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===");
    console.log(`书签数量 N = ${rawList.length}，实测发出 SQL 次数 = ${nPlusOneQueries} 次`);

    // 实验 2（正解）：使用 include 一次性预加载关联数据 -> 常量级 SQL
    sqlCount = 0;
    countingEnabled = true;
    const eagerList = await prisma.bookmark.findMany({
      orderBy: { title: "asc" },
      include: {
        bookmarkTags: { include: { tag: true }, orderBy: { tag: { name: "asc" } } },
      },
    });
    countingEnabled = false;
    const includeQueries = sqlCount;
    const goodResult = eagerList.map((bm) => ({
      title: bm.title,
      tags: bm.bookmarkTags.map((bt) => bt.tag.name),
    }));

    console.log("\n=== 实验 2（正解）：使用 include 批量预加载 ===");
    console.log(`书签数量 N = ${eagerList.length}，实测发出 SQL 次数 = ${includeQueries} 次`);

    const isIdentical = JSON.stringify(badResult) === JSON.stringify(goodResult);
    console.log("\n=== 对照结论 ===");
    console.log(`两种查询返回的业务数据是否 100% 一致: ${isIdentical}`);
    for (const row of goodResult) {
      console.log(`- ${row.title} -> [${row.tags.join(", ")}]`);
    }
  } finally {
    await prisma.$disconnect();
    cleanupTempDb();
  }
}

await main();
```

- **为什么实验 1 在 `N = 4` 时发出了 `9` 次而不是 `5` 次？** 因为 `1` 次查出 4 条 `Bookmark`，接着循环 4 次中每次调用 `bookmarkTag.findMany({ include: { tag: true } })` 都要发 2 条 SQL（1 条查 `BookmarkTag` + 1 条查 `Tag`），合计 `1 + 2 × 4 = 9` 次！真实业务里多层嵌套的 N+1 往往比教科书更凶猛。
- **第 90–95 行 `include`**：一次性告诉 Prisma “把书签、中间表和标签打包查回来”，它自动合并成 3 条批量查询。

#### 第 3 步：动手改错实验（Break-It Lab）
> 把数据量翻倍，亲眼看看线性增长 `O(N)` 和常量 `O(1)` 的残酷差距！

1. 打开 `demos/L21-D02-n-plus-one-and-include/src/index.ts`，找到第 `15–20` 行的 `SEED_BOOKMARKS` 数组。
2. 临时在数组末尾再追加 4 条记录（`bm_5` ~ `bm_8`），让总数从 `4` 变成 `8`：
   ```ts
   { id: "bm_5", title: "05. Node.js 文档", url: "https://nodejs.org", tags: ["backend", "runtime"] },
   { id: "bm_6", title: "06. Zod 文档", url: "https://zod.dev", tags: ["ts", "validation"] },
   { id: "bm_7", title: "07. Vitest 文档", url: "https://vitest.dev", tags: ["ts", "testing"] },
   { id: "bm_8", title: "08. Docker 文档", url: "https://docs.docker.com", tags: ["devops", "database"] },
   ```
3. 运行命令：
   ```powershell
   pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run start
   ```
4. **你会看到的输出变化**：
   ```text
   === 准备测试数据：8 条书签 + 关联标签 ===

   === 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===
   书签数量 N = 8，实测发出 SQL 次数 = 17 次

   === 实验 2（正解）：使用 include 批量预加载 ===
   书签数量 N = 8，实测发出 SQL 次数 = 3 次
   ```
5. **人话翻译与底层启示**：数据量仅仅翻倍到 8 条，反例的 SQL 就飙到了 `1 + 2 × 8 = 17` 次（如果一页 50 条书签，就是 101 次数据库往返！）；而 `include` 纹丝不动保持 `3` 次。以后只要在 Code Review 里看见 `for` 循环内部出现 `await prisma...`，脑中立刻拉响最高级警报！
6. **实验收尾**：删除临时追加的 4 条记录恢复为 4 条，再跑一次 `start` 确认恢复 `9 次 vs 3 次`。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 Prisma 6 底层到底是如何工作的？
很多初学者把 Prisma 当成魔法黑盒，其实它只做了三件非常朴实的事：
1. **代码生成期（`prisma generate`）**：读取 `schema.prisma`，在 `generated/prisma/` 下产出大量 `.d.ts` 类型定义和薄封装 JS 客户端。这就是为什么你一改表结构就必须重新运行 `prisma generate`。
2. **查询翻译期（Query Engine）**：当你调用 `prisma.bookmark.findMany({ where, include })` 时，Prisma 的 Rust 查询引擎把你的 JS 对象参数翻译成**参数化 SQL（Parameterized Query）**——用户输入的值永远作为独立占位参数（`$1`、`$2`）单独发送给 PostgreSQL（而不是直接拼成 `WHERE name = '${input}'`），即使输入包含 `' OR '1'='1` 也只会被当作普通纯文本，从根源阻断 **SQL 注入**。
3. **连接池管理（Connection Pool）**：

> **新术语解释**：
> - **数据库连接池与优雅断开（Connection Pool / `DATABASE_URL` / `$disconnect()` / `SQLite`）** —— 和 PostgreSQL 建立一次 TCP + 身份认证握手很耗时，因此 `PrismaClient` 会在后台预先维护一组可复用的长连接“车队”（**连接池**），连接地址由环境变量 **`DATABASE_URL`** 指定；进程退出时必须调用 **`await prisma.$disconnect()`** 把连接安全归还给数据库，否则可能造成数据库残留大量僵尸连接；而 **`SQLite`** 是直接读写本地单文件的轻量关系型数据库，适合教学实验与嵌入式场景，不适合高并发多人 Web 后端。

### 5.2 为什么一个后端进程只应该创建一个 `PrismaClient`？
如果你在每次 HTTP 请求的路由处理函数里都写 `const prisma = new PrismaClient()`，那每来一个请求就会新建一个全新的连接池！只要并发 30 个请求，PostgreSQL 默认 100 个最大连接数瞬间被耗光，全站报 `too many clients`。
正确做法是像我们在 `P3` 里做的那样：**在进程入口 `src/index.ts` 启动时只创建 1 个 `PrismaClient` 实例，注入给 `PrismaBookmarkRepository`，并在 `SIGINT`/`SIGTERM` 优雅停机时统一调用 `await prismaClient.$disconnect()`**。

---

## 6. 实战项目集成（`projects/p3-bookmark-api-service/`）

还记得上节课（`L20`）我们费尽心思把 P3 拆成 `Route → Service → Repository` 三层吗？今天就是检验分层架构红利的时刻：**我们给 P3 接上真正的 Prisma 6 + PostgreSQL 16 持久化能力，而 `src/routes/bookmarks.ts` 和 `src/services/bookmark-service.ts` 一行代码都不用改！**

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p3-bookmark-api-service/package.json` | 引入 `prisma`、`@prisma/client`（`^6.19.0`）并新增 `db:validate`、`db:generate`、`db:migrate`、`db:migrate:deploy`、`test:pg` 脚本 |
| `新增` | `projects/p3-bookmark-api-service/prisma/schema.prisma` | PostgreSQL 16 四表模型（`User`、`Bookmark`、`Tag`、`BookmarkTag`）及索引、唯一与级联外键约束 |
| `新增` | `projects/p3-bookmark-api-service/prisma/migrations/migration_lock.toml` 与 `20261217000000_init_bookmark_schema/migration.sql` | 由 Prisma 6 引擎生成的初始 PostgreSQL 建表、约束与索引迁移脚本 |
| `新增` | `projects/p3-bookmark-api-service/src/db/prisma.ts` | `createPrismaClient(databaseUrl)` 单例工厂函数 |
| `新增` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` | 实现 `BookmarkRepository` 接口：默认用户幂等 `upsert`、`include` 防 N+1、`connectOrCreate` 挂载标签、`P2025` 转 `false` |
| `新增` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.test.ts` | 5 条零 `any` 强类型单元测试，覆盖查询映射、`?tag` 过滤、`connectOrCreate`、`P2025` 与未知异常透传 |
| `新增` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.pg.test.ts` | 可选真实 PostgreSQL 16 集成测试（开启本地 Docker 后通过 `RUN_PG_TESTS=1` 运行） |
| `修改` | `projects/p3-bookmark-api-service/src/config/env.ts` 与 `env.test.ts` | 增加 `STORAGE_DRIVER`（`"memory" \| "prisma"`）与 `DATABASE_URL` 跨字段 `.superRefine` Fail-Fast 校验 |
| `修改` | `projects/p3-bookmark-api-service/src/index.ts` | 按 `config.storageDriver` 装配仓储实现，并在优雅停机时 `await prismaClient.$disconnect()` |
| `修改` | `projects/p3-bookmark-api-service/.env.example` 与 `README.md` | 补充 `STORAGE_DRIVER` 模板与 Docker PostgreSQL 16 迁移运行说明 |

### 关键实现步骤与代码解析

#### 1. PostgreSQL 16 生产级 Schema（`projects/p3-bookmark-api-service/prisma/schema.prisma`）

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

/// 书签所有者账户（L21 建基础字段与 1:N 外键关系；L23 再通过迁移追加 passwordHash 认证字段）
model User {
  id        String     @id @default(cuid())
  email     String     @unique
  name      String
  createdAt DateTime   @default(now()) @map("created_at")
  updatedAt DateTime   @updatedAt @map("updated_at")
  bookmarks Bookmark[]

  @@map("users")
}

/// 书签主表（N:1 归属 User，N:M 通过 BookmarkTag 关联 Tag）
model Bookmark {
  id           String        @id @default(cuid())
  userId       String        @map("user_id")
  title        String
  url          String
  createdAt    DateTime      @default(now()) @map("created_at")
  updatedAt    DateTime      @updatedAt @map("updated_at")
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  bookmarkTags BookmarkTag[]

  @@index([userId, createdAt])
  @@map("bookmarks")
}

/// 全局标签字典表（同一标签名全局唯一，删除书签不会误删标签本身）
model Tag {
  id           String        @id @default(cuid())
  name         String        @unique
  createdAt    DateTime      @default(now()) @map("created_at")
  bookmarkTags BookmarkTag[]

  @@map("tags")
}

/// 书签与标签的多对多显式中间表（复合主键防止同一书签重复挂接同名标签）
model BookmarkTag {
  bookmarkId String   @map("bookmark_id")
  tagId      String   @map("tag_id")
  createdAt  DateTime @default(now()) @map("created_at")
  bookmark   Bookmark @relation(fields: [bookmarkId], references: [id], onDelete: Cascade)
  tag        Tag      @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([bookmarkId, tagId])
  @@index([tagId])
  @@map("bookmark_tags")
}
```

#### 2. 仓储层实现与 `P2025` 契约对齐（`projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` 核心方法）

- **`ensureDefaultOwnerId()`**：本课尚未引入用户注册登录（留给 `L23`），为了满足 `Bookmark.userId → User.id` 真实外键约束，我们在创建书签前通过幂等 `prisma.user.upsert(...)` 确保默认归属用户存在。
- **`findAll(tagFilter)`**：统一使用 `include: { bookmarkTags: { include: { tag: true }, orderBy: { tag: { name: "asc" } } } }` 避免 N+1；当传入 `tagFilter` 时生成 `{ bookmarkTags: { some: { tag: { name: normalizedTag } } } }` 交由 PostgreSQL 高效筛选。
- **`deleteById(id)`**：Prisma 删除不存在的记录会抛出 `P2025` 异常，而我们 `L20` 定义的 `BookmarkRepository` 契约要求“不存在返回 `false`”，由上层 `BookmarkService` 统一转成 `BookmarkNotFoundError`（HTTP `404`）。因此这里只捕获 `P2025` 返回 `false`，**任何其他数据库故障（如断网）都必须 `throw error` 向上透传，绝不静默吞掉！**

```ts
  async deleteById(id: string): Promise<boolean> {
    try {
      await this.prisma.bookmark.delete({ where: { id } });
      return true;
    } catch (error: unknown) {
      if (isPrismaNotFoundError(error)) {
        return false;
      }
      throw error;
    }
  }
```

#### 3. 环境变量跨字段 Fail-Fast（`projects/p3-bookmark-api-service/src/config/env.ts`）

我们用 Zod 的 `.superRefine` 与可辨识联合 `AppConfig` 把配置合法性同时锁死在运行时与编译期：
- 当 `STORAGE_DRIVER=memory`（默认）时，无需配置 `DATABASE_URL`，方便零依赖快速体验；
- 当 `STORAGE_DRIVER=prisma` 时，**必须**提供以 `postgresql://` 或 `postgres://` 开头的 `DATABASE_URL`，否则启动第 1 秒立刻报错退出；通过后 TypeScript 自动收窄出 `config.databaseUrl: string`！

### 项目级验收命令

在仓库根目录执行以下命令验证 P3 的 Schema、生成、类型检查与全部离线测试：

```powershell
# 1. 生成 P3 强类型 Prisma 6 客户端
pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate

# 2. 校验 Schema 语法与约束（需传入 DATABASE_URL）
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate

# 3. 严格类型检查与 15 条自动化单元测试（1 条 PG 真库测试在未设 RUN_PG_TESTS=1 时自动跳过）
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

> **本地开启 Docker Desktop 后的真实 PostgreSQL 16 联调步骤**：
> 如果你本机已启动 Docker Desktop，可以进入 `projects/p3-bookmark-api-service` 目录执行以下步骤，亲眼验证真实 PostgreSQL 建表、测试与启动（注意：`tsx src/index.ts` 不会自动读取 `.env` 文件，启动服务时需在终端显式设置 `$env:STORAGE_DRIVER` 与 `$env:DATABASE_URL`）：
> ```powershell
> docker compose up -d
> Copy-Item .env.example .env
> pnpm --filter @ts-expert/p3-bookmark-api-service run db:migrate:deploy
> $env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
> $env:RUN_PG_TESTS="1"; pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg
> $env:STORAGE_DRIVER="prisma"; pnpm --filter @ts-expert/p3-bookmark-api-service run start
> ```

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：修改完 `schema.prisma` 后，VS Code 和 `tsc` 依然报错“属性不存在”或找不到新表？
- **根因解析**：`schema.prisma` 只是蓝图文本，TypeScript 编译器并不会直接读取 `.prisma` 文件，它读的是 `generated/prisma/` 里的生成代码。
- **一步步修复法**：
  1. 在对应包运行 `pnpm --filter <包名> run db:generate` 重新生成客户端；
  2. 如果 VS Code 红色波浪线有缓存延迟，按 `Ctrl+Shift+P` 执行 `TypeScript: Restart TS Server` 刷新语言服务。

### Q2：运行 `prisma validate` 报 `P1012: Environment variable not found: DATABASE_URL`，或运行 `migrate` 报 `P1001: Can't reach database server`？
- **根因解析**：`P1012` 说明当前终端或 `.env` 文件里缺少 `DATABASE_URL` 环境变量；`P1001` 说明网络连不上 `127.0.0.1:5432` 上的 PostgreSQL 容器（最常见原因是 Docker Desktop 没启动，或还没跑 `docker compose up -d`）。
- **一步步修复法**：
  1. 确认 `projects/p3-bookmark-api-service/.env` 已从 `.env.example` 复制生成；
  2. 启动本机 Docker Desktop，在 `projects/p3-bookmark-api-service` 目录下运行 `docker compose up -d` 和 `docker compose ps`，确认状态变为 `healthy` 后再重试迁移。

### Q3：使用 pnpm v10 首次安装 Prisma 6 时提示 `Ignored build scripts: @prisma/engines, prisma`，随后 `prisma generate` 报错？
- **根因解析**：pnpm v10 默认出于安全策略阻止第三方包自动运行安装后构建脚本，导致 Prisma 底层引擎二进制未在 `pnpm install` 阶段提前下载。
- **一步步修复法**：
  1. 检查仓库根目录 `pnpm-workspace.yaml` 是否已包含 `onlyBuiltDependencies: ["@prisma/client", "@prisma/engines", "prisma"]`（本仓库已为你配好）；
  2. 在有网络环境下运行一次 `pnpm --filter <包名> run db:generate` 完成引擎缓存后，后续即可纯离线秒级生成。

### Q4：为什么不能在团队协作或生产环境用 `prisma db push` 代替 `prisma migrate`？
- **根因解析**：`prisma db push` 不会在 `prisma/migrations/` 里生成任何 SQL 变更历史文件，遇到破坏性改动（如改列名、改类型）时还可能直接要求清空表数据，会导致开发、测试、生产三套环境表结构漂移（Drift）。
- **一步步修复法**：
  1. 本地开发改完 `schema.prisma` 后，统一用 `prisma migrate dev --name <描述>` 生成迁移 SQL 并提交 Git；
  2. 测试与生产环境部署时，只允许运行 `prisma migrate deploy` 按既定 SQL 剧本无交互升级。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开 `<details>` 核对答案！

### 第一关：基础概念辨析（2 题）

**题 1**：为什么 `Bookmark` 和 `Tag` 的多对多关系需要一张独立的 `BookmarkTag` 中间表，并且要在它上面声明 `@@id([bookmarkId, tagId])`？如果不在 `Bookmark` 表里直接存 `tags: "ts,prisma"` 字符串会带来什么问题？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. `Bookmark` 与 `Tag` 是 `N:M`（多对多）关系，关系型数据库无法用单列外键直接表达多对多，必须通过 `BookmarkTag` 中间表拆成两个 `1:N`；
  2. `@@id([bookmarkId, tagId])` 复合主键从数据库底层保证“同一条书签绝不会被重复贴上同一个标签”；
  3. 如果存逗号字符串，按标签精准筛选容易误匹配子串（如 `ts` 匹配到 `assets`），且全局重命名一个标签时需要全表扫描替换字符串，违背范式直觉。

</details>

**题 2**：请说出 `prisma generate`、`prisma migrate dev` 与 `prisma migrate deploy` 三条命令各自的核心职责，哪一条绝不应该在生产容器启动脚本里执行？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - `prisma generate`：只根据 `schema.prisma` 生成本地 TypeScript 强类型 `PrismaClient` 代码，不改动数据库；
  - `prisma migrate dev`：用于**本地开发**，对比差异生成新的 `migration.sql` 并在需要时可能重置开发库——**绝不能在生产环境运行**；
  - `prisma migrate deploy`：用于**测试/生产环境**，严格按 Git 里已提交的 `migrations/` 剧本顺序增量执行未跑过的 SQL，绝不交互、绝不重置数据。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段代码在本地 3 条测试数据时跑得飞快，但一上线就拖垮了 PostgreSQL 连接池。请指出问题所在并给出修复代码：

```ts
const bookmarks = await prisma.bookmark.findMany({ orderBy: { createdAt: "desc" } });
const result = [];
for (const bm of bookmarks) {
  const tagLinks = await prisma.bookmarkTag.findMany({
    where: { bookmarkId: bm.id },
    include: { tag: true },
  });
  result.push({ id: bm.id, title: bm.title, tags: tagLinks.map((t) => t.tag.name) });
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：第 3–9 行在 `for` 循环内部（第 4–7 行）反复执行 `await prisma.bookmarkTag.findMany(...)`，构成典型的 **N+1 查询爆炸**（实际是 `1 + 2N` 条 SQL）。当列表返回 100 条书签时，单次接口就会向数据库发送 201 条 SQL。
- **推荐修复写法**：使用 `include` 一次性批量预加载：
```ts
const bookmarks = await prisma.bookmark.findMany({
  orderBy: { createdAt: "desc" },
  include: {
    bookmarkTags: {
      include: { tag: true },
      orderBy: { tag: { name: "asc" } },
    },
  },
});

const result = bookmarks.map((bm) => ({
  id: bm.id,
  title: bm.title,
  tags: bm.bookmarkTags.map((bt) => bt.tag.name),
}));
```

</details>

**题 4**：下面这段 `deleteById` 仓储代码藏着一个会导致客户端收到错误 `500`（甚至吞掉真实数据库断网故障）的隐患，请指出如何修复：

```ts
async deleteById(id: string): Promise<boolean> {
  try {
    await this.prisma.bookmark.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：无条件 `catch { return false; }` 把**所有异常**（包括数据库连接断开、密码错误、网络超时）都伪装成了“记录不存在（404）”，属于严重的“静默吞异常”企业级反模式！
- **推荐修复写法**：只精准捕获 `Prisma.PrismaClientKnownRequestError` 且 `error.code === "P2025"` 返回 `false`，其余异常一律 `throw error` 向上透传：
```ts
async deleteById(id: string): Promise<boolean> {
  try {
    await this.prisma.bookmark.delete({ where: { id } });
    return true;
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return false;
    }
    throw error;
  }
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：假设产品经理要求给 `projects/p3-bookmark-api-service` 的每条书签增加一个可选的“备注说明”字段 `notes`（允许为空）。请写出完整的演进步骤：① `prisma/schema.prisma` 中 `Bookmark` 模型怎么改；② 依次需要跑哪两条 Prisma 命令；③ `PrismaBookmarkRepository` 映射函数要怎么兼容 `string | null`？

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `projects/p3-bookmark-api-service/prisma/schema.prisma` 的 `model Bookmark` 中新增一行可选列：`notes String?`（PostgreSQL 对应允许 `NULL` 的 `TEXT` 列，向后兼容历史数据）；
  2. 本地启动 Docker PostgreSQL 后依次执行：
     - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:migrate -- --name add_bookmark_notes`（生成新的增量 `migration.sql` 并同步本地表结构）
     - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate`（更新强类型 `PrismaClient`）；
  3. 在 `BookmarkRecord` 中声明 `readonly notes: string | null;`，并在 `toBookmarkRecord(row)` 中原样映射 `notes: row.notes`（注意配合 `exactOptionalPropertyTypes` 显式区分 `null` 与省略）。

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **拆表为一致性，约束做最后防线**：`1:N` 靠子表外键，`N:M` 靠显式中间表 + 复合主键 `@@id`，绝不把可检索标签硬塞成逗号字符串。
2. **`Cascade` 看清方向再下手**：删书签级联清 `BookmarkTag`、留公共 `Tag`；重要财务/审计表宁用 `Restrict` 或软删除，绝不盲目级联。
3. **蓝图、迁移与类型生成各司其职**：改完 `schema.prisma` → 开发用 `migrate dev` 留剧本 → 生产用 `migrate deploy` 升级 → 随时用 `generate` 同步 TS 类型。
4. **永远对循环 `await prisma` 保持零容忍**：用 `include` 把 `O(N)` 的 N+1 爆炸压成 `O(1)` 恒定批量查询；每个后端进程只维护 1 个共享 `PrismaClient` 并在停机时 `$disconnect()`。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 关系型数据库与 SQL（Relational Database / Table / Row / Column / SQL） | 多张带严格列结构的二维表互相连线存数据，用标准 SQL 语言读写 |
| 数据库范式与数据冗余（Normalization / Data Redundancy） | 通过拆表消灭同一份数据的重复拷贝，避免改一处漏十处 |
| 主键、外键与引用完整性（Primary Key / Foreign Key / Referential Integrity） | 主键是行身份证，外键是指向父表身份证的引线，禁止指向空号 |
| 唯一约束与复合主键（Unique Constraint / `@unique` / `@@id`） | `@unique` 防单列重复，`@@id` 把多列捆成联合唯一身份防重复贴标 |
| 一对多、多对多与中间表（`1:N` / `N:M` / Join Table） | `1:N` 在子表加外键，`N:M` 必用中间表拆成两个 `1:N` |
| 级联删除（`onDelete: Cascade` / `Restrict`） | 删父行时自动清理依赖子行（`Cascade`）或拒绝删除（`Restrict`） |
| ORM 与 Prisma（ORM / Prisma 6 / `schema.prisma` / `PrismaClient` / `prisma generate`） | 用声明式蓝图自动生成强类型数据库客户端，消除手拼 SQL |
| 数据库迁移（`prisma migrate dev` / `prisma migrate deploy` / `prisma db push`） | 给表结构变更留下带编号 SQL 剧本，开发用 `dev`、生产用 `deploy` |
| 嵌套写入与连接或创建（Nested Write / `connectOrCreate` / `upsert`） | 一次操作写主表+关联表，`connectOrCreate` 存在则连、不存在则建 |
| N+1 查询与预加载（N+1 Query Problem / Eager Loading / `include` / `select`） | 拒绝循环逐条查库，用 `include` 批量预加载把 SQL 压成常量级 |
| Prisma 已知请求错误码（`PrismaClientKnownRequestError` / `P2002` / `P2003` / `P2025`） | `P2002` 唯一冲突、`P2003` 外键失败、`P2025` 记录不存在 |
| 连接池与优雅断开（Connection Pool / `DATABASE_URL` / `$disconnect()` / `SQLite`） | 复用长连接车队提速，停机必调 `$disconnect()`；SQLite 为单文件轻量库 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：先画 ER 图，再审查 AI 生成的 Schema 与查询）

数据库 Schema 一旦上线后改造成本极高，而 AI 在写 Prisma 代码时最容易犯三个毛病：**漏写 `onDelete` 导致删记录报 `P2003`、忘记建复合主键允许重复贴标、以及随手写出 `for` 循环 N+1 查询**。

- **推荐这样用 AI（绿灯行为 · Prisma Schema 与查询审查 Prompt 模板）**：
  > “我正在设计 PostgreSQL 16 + Prisma 6 数据模型。我已自己确定了以下实体与关系：`[贴出你的 ER 关系与业务规则]`。请帮我审查下面这份 `schema.prisma` 与 `Repository` 查询代码，重点检查：
  > 1. 所有多对多中间表是否具备复合主键 `@@id` 防重复关联；
  > 2. 每个 `@relation` 的 `onDelete` 策略（`Cascade` vs `Restrict`）是否符合业务且不会误删公共字典数据；
  > 3. 是否存在高频过滤字段缺少 `@@index` 索引；
  > 4. 查询逻辑中是否存在 `for` 循环内 `await prisma...` 的 N+1 隐患，以及 `delete` 是否精准区分 `P2025` 而未静默吞掉其他数据库异常。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 不画 ER 图也不核对约束，直接把需求扔给 AI 生成 `schema.prisma` 就跑迁移；
  - ❌ 遇到迁移冲突时盲目照抄 AI 建议的 `prisma migrate reset` 或 `prisma db push --force-reset`（生产环境会直接清空整库数据！）。

### 下节预告
现在 `projects/p3-bookmark-api-service` 已经拥有了完整的 Fastify 5 分层架构和 PostgreSQL 16 + Prisma 6 持久化引擎，但目前的入参校验还停留在手写 `if` 判断、错误响应也还没标准化，更缺少真实企业 API 必备的**关键词检索与游标分页**！下一课 **`L22`：请求校验、统一错误模型与 RESTful 分页检索**，我们将用 Zod 接管全部入参/出参边界、把底层异常彻底隔离在 RFC 7807 统一错误信封后面，并手把手攻克“为什么千万级数据不能只用 `OFFSET` 偏移分页”。下节课见！
