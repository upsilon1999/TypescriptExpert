# `L22`：请求校验、统一错误模型与 RESTful 分页检索

> **所属阶段**：`Phase 3 - Node.js 后端底层原理与轻量级 API 工程` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L10 异步与 Zod 运行时边界](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L20 Fastify 路由与生命周期](../L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)、[L21 关系型数据库与 Prisma 实战](../L21-relational-db-and-prisma/02-lesson.md)
> **关联 Demo**：[L22-D01 全局错误映射与出参脱敏](../../../demos/L22-D01-error-mapper-and-rfc7807/README.md)、[L22-D02 偏移分页 vs 游标分页](../../../demos/L22-D02-cursor-vs-offset-pagination/README.md)
> **关联项目**：[projects/p3-bookmark-api-service](../../../projects/p3-bookmark-api-service/README.md)

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用 Zod 守住后端 API 的**“进门 + 出门”双边界**：既能安全解析 `Params`、`Querystring`（字符串转正整数/标签数组）与 `Body`，又能用出参 DTO 契约自动剥离数据库敏感字段（如 `passwordHash`、`userId`）。
- [ ] 设计并落地符合 **RFC 7807 Problem Details**（`application/problem+json`）的全局错误映射器，将业务异常、Zod 校验失败、Prisma 数据库约束冲突与未知 `500` 崩溃精准分诊，并彻底阻断内部 SQL、账号与堆栈向客户端泄露。
- [ ] 说清 **Offset 偏移分页** 与 **Cursor 游标分页（Keyset Pagination）** 的底层差异，并用 `(createdAt, id)` 复合锚点 + `take: limit + 1` + Base64URL 不透明游标彻底消灭“翻页重复/漏行漂移”和“空尾页”。
- [ ] 为实战项目 `projects/p3-bookmark-api-service` 补齐 `PATCH /api/bookmarks/:id` 局部更新、多标签 `AND` 筛选、大小写不敏感关键词搜索与游标分页，并让内存仓储与 Prisma 仓储的 21 条自动化测试全部通过。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认前序环境与 P3 项目处于健康状态：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设你刚把上节课（`L21`）的书签 API 部署给前端同学联调，不到半天，测试群里连炸三条高危事故：

1. **事故一：前端报错解析崩溃 + 数据库密码裸奔**
   数据库偶发连接失败，后端没有做错误脱敏，直接把 `error.message` 丢进了 HTTP 响应体：前端页面弹窗上赫然印着 `FATAL: password authentication failed for user "prod_admin" at 10.0.4.12:5432`——内网 IP、端口、数据库用户名全部暴露在浏览器开发者工具里！更糟的是，有的接口报错返回 `{ error: "..." }`，有的返回 `{ message: "..." }`，前端根本没法写统一错误弹窗。
2. **事故二：数据库加了一个内部列，接口直接全网泄密**
   路由里习惯性地写 `return await prisma.user.findUnique(...)`，下个月给表新增了 `passwordHash` 和 `internalNote` 字段，TypeScript 编译一路绿灯，结果前端请求 `/users/u_1` 顺手把密码哈希全拉了出来！
3. **事故三：列表一翻页就重复，翻到第 500 页直接超时**
   列表接口一开始返回全表数据（`findAll()`），数据一多浏览器直接卡死；匆忙改成 `?page=2&pageSize=10`（`OFFSET 10 LIMIT 10`）后，用户在看第 1 页时顶部刚插入 1 条新书签，点“下一页”竟然再次看到了第 1 页最后一条书签！

这三个问题，正是从“能跑通的玩具接口”迈向“企业级生产 API”必须跨过的三道门槛：**双边界校验、统一错误模型、游标分页检索**。今天我们逐一彻底击穿。

---

## 3. 核心概念精讲

### 3.1 API 的“进门 + 出门”双边界：Zod 入参校验与出参 DTO 裁剪

> **新术语解释**：**数据传输对象（DTO, Data Transfer Object / Response Serialization）** —— 专门用来约定接口“进门入参”和“出门出参”数据结构的契约对象。它就像海关的**入境安检 + 出境保密审查**：入参 DTO 挡住畸形请求进门，出参 DTO 挡住数据库内部隐私字段出门。

在 `L20` 中，我们手写了 50 多行 `if (typeof rawTitle !== "string")` 的 `validateCreateBookmarkInput`。一旦接口多了 `Querystring`（查询参数）、`Params`（路径参数）和 `PATCH`（局部更新），手写 `if` 会迅速失控。用 Zod 接管后，有两个关键细节是弱基础学员最容易踩坑的：

1. **为什么 `Querystring` 里的 `?limit=10` 不能直接写 `z.number()`？**
   URL 查询字符串本质上永远是一段**纯文本纸条**——哪怕你写 `?limit=10`，Fastify 解析出来的 `request.query.limit` 也是字符串 `"10"`，不是数字 `10`。如果直接写 `z.number()`，永远报 `Expected number, received string`。
   但也要警惕另一个坑：**不要无脑用 `z.coerce.number()`**！因为 JavaScript 的 `Number("")` 会把空字符串 `?limit=` 偷偷转成 `0`，`Number(" ")` 也是 `0`。正确做法是显式校验“去掉首尾空格后必须完全匹配纯数字正则 `/^\d+$/`”，再 `Number.parseInt(trimmed, 10)` 并检查 `1..50` 范围。
2. **为什么出门还要过一遍出参 DTO（`publicUserSchema.parse(rawDbUser)`）？**
   Zod 的 `z.object({...})` 默认开启**自动剥离模式（strip）**：只保留 Schema 里白名单声明的公开字段，把 `passwordHash`、`userId`、`internalNote` 等未声明列全部干净地丢弃。哪怕未来数据库表新增 10 个内部列，接口也绝不会意外泄密。

> **类比边界提醒**：海关“出境审查”非常贴切，但要注意性能边界——对于单次返回几千条大对象的高吞吐接口，除了在出参层用 DTO 守底线外，更应该在数据库查询阶段就用 Prisma 的 `select` 只查必要列，避免把无用大字段从 PostgreSQL 通过网卡拉到 Node.js 内存后再丢弃。

---

### 3.2 统一错误模型：RFC 7807 Problem Details 与 `500` 安全脱敏

> **新术语解释**：
> - **RFC 7807 问题详情标准（RFC 7807 Problem Details / `application/problem+json`）** —— 由互联网工程任务组（IETF）制定的 HTTP API 统一错误响应规范。无论什么错，响应头统一标明 `Content-Type: application/problem+json; charset=utf-8`，响应体统一包含 `type`（错误类型标识链接）、`title`（简短标题）、`status`（HTTP 状态码）、`detail`（给人看的详细说明）、`instance`（出错的请求路径），企业实战常再扩展机器可读的业务码 `code` 与字段级校验数组 `errors`。
> - **HTTP 状态码 `409 Conflict` 与 `422 Unprocessable Content`** —— `409` 表示目标资源状态冲突（最常见于数据库唯一约束 `P2002` 冲突，如重复注册同一邮箱）；`422` 表示请求体 JSON 语法合法、但业务语义校验未通过（部分团队用 `400` 统管所有客户端入参错，也有团队用 `400` 表语法错、`422` 表字段校验错，关键是全团队统一即可，本项目统一采用 `400` + `VALIDATION_ERROR`）。
> - **错误脱敏与信息泄露防护（Error Sanitization / Information Disclosure）** —— 对未预期的 `500` 内部故障，只在服务端日志记下完整原始异常与堆栈，对外 HTTP 响应永远只返回固定安全文案（如“服务器内部开小差了，请稍后重试”），严禁泄露 SQL、密码、内网 IP 或代码路径。

你可以把后端的全局错误处理器想象成**银行大堂客服经理**：
- 客户填错转账单（`ZodError`）→ 经理当场指明哪一栏写错了（`400` + `errors` 列表）；
- 客户查不存在的账户（`BookmarkNotFoundError`）→ 经理礼貌告知查无此户（`404`）；
- 客户重复开同号账户（Prisma `P2002`）→ 经理告知资源冲突（`409`），但绝不念出底层数据库约束名；
- 后台金库电路跳闸（未知 `500` 崩溃）→ 经理立刻在**内部维修工单**（服务端 `request.log.error`）里记下详细电路编号通知工程师，但递给客户的回执单（HTTP 响应体）只写标准编号与“系统暂不可用，请稍后重试”。

```mermaid
flowchart LR
  Req["HTTP 请求"] --> InVal["Zod 入参校验<br/>Params / Query / Body"]
  InVal -- "校验通过" --> Svc["Service + Repository"]
  Svc -- "正常返回" --> OutVal["Zod 出参 DTO 裁剪<br/>剥离敏感列"] --> OkRes["200 / 201 / 204<br/>application/json"]

  InVal -- "ZodError" --> Mapper["全局错误映射器<br/>mapErrorToProblem"]
  Svc -- "AppError / Prisma / 未知崩溃" --> Mapper

  Mapper --> E400["400 VALIDATION_ERROR<br/>含字段级 errors 明细"]
  Mapper --> E404["404 BOOKMARK_NOT_FOUND<br/>明确业务提示"]
  Mapper --> E409["409 RESOURCE_CONFLICT<br/>翻译 P2002 不漏表名"]
  Mapper --> E500["500 INTERNAL_SERVER_ERROR<br/>固定脱敏文案 + 记内部日志"]

  E400 --> ProbRes["RFC 7807 响应<br/>application/problem+json"]
  E404 --> ProbRes
  E409 --> ProbRes
  E500 --> ProbRes
```

> **类比边界提醒**：客服经理的“隐私脱敏”**绝不是把错误藏起来不修**！服务端内部日志（如 `request.log.error({ err: error })`）必须完整记录原始报错和堆栈，否则线上真的出 `500` 时工程师会两眼一抹黑。脱敏的对象仅仅是“发回给公网客户端的 HTTP 响应体”。

---

### 3.3 偏移分页（Offset）的三大陷阱 vs 游标分页（Cursor / Keyset）

> **新术语解释**：
> - **偏移分页与深分页陷阱（Offset Pagination / `OFFSET` / `LIMIT` / Deep Pagination / Page Drift）** —— 传统按页码“跳过前 N 条、取 M 条”的分页方式（SQL 为 `OFFSET N LIMIT M`）。当页码很深（如跳过 10 万行）时数据库必须先把前 10 万行扫一遍再扔掉，速度越来越慢（**深分页陷阱**）；更致命的是，如果在你翻第 2 页前顶部新插入了数据，行号整体顺延，导致第 1 页最后一条重复出现在第 2 页开头（**页面漂移**）。
> - **游标分页 / 键集分页（Cursor Pagination / Keyset Pagination / Tie-Breaker / `limit + 1`）** —— 不数“跳过几行”，而是记住上一页最后一条记录的排序坐标（**游标**），下一页直接从这个坐标之后继续取。为了防止两条记录在同一毫秒创建导致漏行，必须用 `(createdAt, id)` 复合坐标，其中唯一主键 `id` 叫**平局打破键（Tie-Breaker）**；每次多查 1 条（**`take: limit + 1`**）再截断，即可零额外 `COUNT(*)` 精准判断还有没有下一页（`hasMore`）。
> - **不透明游标与 Base64URL 编码（Opaque Cursor / `base64url`）** —— 把内部游标 JSON `{ createdAt, id }` 编码成不含 `+`、`/`、`=` 的 URL 安全字符串（`Buffer.from(json, "utf8").toString("base64url")`）发给前端。前端只管原样传回，不关心也不应硬拼内部字段，未来后端升级游标结构时前端零改动。

```mermaid
flowchart TD
  subgraph OffsetMode["Offset 偏移分页（翻页中途顶部插入 bm_07）"]
    O1["第 1 页 OFFSET 0 LIMIT 2<br/>返回: bm_06, bm_05"] --> OInsert["此时顶部新插入 bm_07<br/>序列变为: bm_07, bm_06, bm_05, bm_04..."]
    OInsert --> O2["第 2 页 OFFSET 2 LIMIT 2<br/>跳过 bm_07, bm_06 -> 返回: bm_05, bm_04"]
    O2 --> OBug["结果：bm_05 重复出现！"]
  end

  subgraph CursorMode["Cursor 游标分页（记住锚点 bm_05）"]
    C1["第 1 页 limit=2<br/>返回: bm_06, bm_05<br/>nextCursor = 锚点(bm_05)"] --> CInsert["此时顶部新插入 bm_07<br/>序列变为: bm_07, bm_06, bm_05, bm_04..."]
    CInsert --> C2["第 2 页 cursor=锚点(bm_05), limit=2<br/>条件: 严格排在 bm_05 之后 -> 返回: bm_04, bm_03"]
    C2 --> COk["结果：0 重复、0 漏行，且恒定只扫 limit+1 行！"]
  end
```

用生活类比来记：
- **Offset 分页**就像让图书管理员“从书架第 1 本开始数过 1000 本，再拿后面的 10 本”——数得越深越累，前面刚塞进 1 本新书，你数到第 11 本就拿重了；
- **Cursor 分页**就像递给管理员一张书签条“从 `2026-12-19 10:05 / bm_05` 后面紧挨着拿 10 本”——借助有序索引直接定位，不管前面塞了多少新书，都不会错位；顺手多瞄一眼第 11 本在不在（`limit + 1`），就能精确告诉用户还有没有下一页！

> **类比边界提醒**：游标分页不是银弹！它天生适合信息流、书签列表、聊天记录这类“加载更多 / 下一页”场景，但**不支持直接从第 1 页跳到“第 57 页”**。如果是企业内部几千条数据的财务报表，产品经理硬性要求随机跳页，使用带总页数的 Offset 分页依然合理。

---

### 3.4 局部更新（`PATCH`）与多条件检索（多标签 `AND` + 大小写不敏感搜索）

> **新术语解释**：
> - **局部更新与 `PATCH` 语义（Partial Update / `PATCH` vs `PUT`）** —— `PUT` 表示拿一个完整的新对象**全量替换**原资源（没传的字段会被清空）；`PATCH` 表示**局部更新**，只传你想改的那一两个字段（例如只传 `{ "title": "新标题" }`，原来的 `url` 和 `tags` 保持不变）。如果客户端传空对象 `{}`，应校验拦截返回 `400`。
> - **大小写不敏感匹配（Case-Insensitive Search / `mode: "insensitive"` / `ILIKE`）** —— 搜索关键词时忽略英文字母大小写（例如搜 `?q=PRISMA` 也能命中 `"Prisma 6 迁移指南"`）。在 PostgreSQL 里对应 `ILIKE` 运算符，Prisma 中只需声明 `{ contains: query.q, mode: "insensitive" }` 即可自动生成安全参数化查询。

在多标签筛选设计上，当用户同时勾选 `ts` 和 `backend`（`?tags=ts,backend`），直觉上要找的是**同时拥有这两个标签的书签（`AND` 交集）**。在 Prisma 中，千万不要把两个标签塞进同一个 `some: { tag: { name: { in: [...] } } }`（那是 `OR` 并集，只要满足任意一个就会命中），而应该为每个标签在 `AND` 数组里生成一条独立的 `bookmarkTags: { some: { tag: { name: tagName } } }` 条件！

---

## 4. 最小化独立 Demo 演练

> 我们把本课最容易踩坑的两大机制拆成了两个零外部数据库依赖、100% 确定性的独立实验室。请务必按顺序“先运行 → 再看代码 → 再亲手改错”。

### 4.1 Demo 1：全局错误映射器（RFC 7807）与出参 DTO 脱敏实验室

- **所在目录**：`demos/L22-D01-error-mapper-and-rfc7807/`
- **本 Demo 只讲透一件事**：在 126 行内演示出参 DTO 如何自动剥离 `passwordHash`，以及 `mapErrorToProblem` 如何把 `ZodError`、`AppError`、`P2002` 与含密码的未知 `500` 统一收口为标准 RFC 7807 响应。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run typecheck
pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：出参 DTO 守卫（剥离 passwordHash 与 internalNote）===
status = 200 | body = {"id":"u_1","name":"林小北","email":"xiaobei@example.com"}

=== 实验 2：Zod 入参校验失败 -> 400 RFC 7807 ===
content-type = application/problem+json; charset=utf-8 | body = {"type":"https://api.bookmark.local/problems/validation-error","title":"Validation Failed","status":400,"detail":"请求参数校验未通过，请检查 errors 字段明细","instance":"/bookmarks","code":"VALIDATION_ERROR","errors":[{"field":"title","message":"标题不能为空"},{"field":"url","message":"必须是合法的网址"}]}

=== 实验 3：业务异常 AppError -> 404 RFC 7807 ===
status = 404 | body = {"type":"https://api.bookmark.local/problems/bookmark_not_found","title":"Not Found","status":404,"detail":"未找到书签 bm_999","instance":"/bookmarks/missing","code":"BOOKMARK_NOT_FOUND"}

=== 实验 4：数据库唯一冲突 P2002 -> 409 RFC 7807 ===
status = 409 | body = {"type":"https://api.bookmark.local/problems/resource-conflict","title":"Conflict","status":409,"detail":"目标资源已存在，请勿重复创建","instance":"/tags","code":"RESOURCE_CONFLICT"}

=== 实验 5：含密码的未知崩溃 -> 500 彻底脱敏 ===
status = 500 | body = {"type":"https://api.bookmark.local/problems/internal-error","title":"Internal Server Error","status":500,"detail":"服务器内部开小差了，请稍后重试","instance":"/crash","code":"INTERNAL_SERVER_ERROR"}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L22-D01-error-mapper-and-rfc7807/src/index.ts`：

```ts
// 出参 DTO 契约：只放行公开字段，自动剥离 passwordHash、internalNote 等数据库内部列
const publicUserSchema = z.object({ id: z.string(), name: z.string(), email: z.string().email() });

const isUniqueError = (err: unknown): boolean =>
  err instanceof Error && "code" in err && err.code === "P2002";

function mapErrorToProblem(error: unknown, instance: string): ProblemDetails {
  if (error instanceof ZodError) {
    return {
      type: "https://api.bookmark.local/problems/validation-error",
      title: "Validation Failed",
      status: 400,
      detail: "请求参数校验未通过，请检查 errors 字段明细",
      instance,
      code: "VALIDATION_ERROR",
      errors: error.issues.map((i) => ({ field: i.path.join(".") || "body", message: i.message })),
    };
  }
  if (error instanceof AppError) {
    return {
      type: `https://api.bookmark.local/problems/${error.code.toLowerCase()}`,
      title: error.title,
      status: error.status,
      detail: error.message,
      instance,
      code: error.code,
    };
  }
  if (isUniqueError(error)) {
    return {
      type: "https://api.bookmark.local/problems/resource-conflict",
      title: "Conflict",
      status: 409,
      detail: "目标资源已存在，请勿重复创建",
      instance,
      code: "RESOURCE_CONFLICT",
    };
  }
  // 未知 500 故障：仅在服务端内部日志记录详情，对外永远返回固定脱敏文案
  return {
    type: "https://api.bookmark.local/problems/internal-error",
    title: "Internal Server Error",
    status: 500,
    detail: "服务器内部开小差了，请稍后重试",
    instance,
    code: "INTERNAL_SERVER_ERROR",
  };
}
```

- **第 33 行**：`publicUserSchema` 是出参白名单，Zod 默认丢弃白名单外的多余属性，所以 `rawDbUser` 里的 `passwordHash` 和 `internalNote` 在出门前被彻底剥离。
- **第 38–79 行**：`mapErrorToProblem` 是纯函数——不依赖 `FastifyReply`，输入 `(error, instance)`，输出严格符合 RFC 7807 的 `ProblemDetails`，非常容易写单元测试。
- **第 82–85 行**：`app.setErrorHandler` 只需 3 行代码，统一设置 `problem.status` 和 `Content-Type: application/problem+json; charset=utf-8`。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1A：取消 `500` 脱敏，亲眼目睹数据库密码裸奔**
1. 打开 `demos/L22-D01-error-mapper-and-rfc7807/src/index.ts`，找到第 `75` 行：
   `detail: "服务器内部开小差了，请稍后重试",`
2. 把它临时改成：
   `detail: error instanceof Error ? error.message : String(error),`
3. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start
   ```
4. **你会看到的报错关键词**：
   ```text
   status = 500 | body = {"type":"https://api.bookmark.local/problems/internal-error","title":"Internal Server Error","status":500,"detail":"FATAL: password authentication failed for user \"prod_admin\" at 10.0.4.12:5432","instance":"/crash","code":"INTERNAL_SERVER_ERROR"}
   AssertionError [ERR_ASSERTION]: 严禁将数据库账号泄露给客户端
   ```
5. **人话翻译与底层启示**：一旦偷懒把 `error.message` 直接透传到 `500` 响应里，数据库的用户名、内网 IP 和端口就会被任何调用方一览无余。
6. **实验收尾**：改回第 `75` 行原样，重跑 `start` 确认恢复全绿。

**实验 1B：绕过出参 DTO 守卫，亲眼目睹 `passwordHash` 泄露**
1. 打开 `demos/L22-D01-error-mapper-and-rfc7807/src/index.ts`，找到第 `95` 行：
   `return publicUserSchema.parse(rawDbUser);`
2. 临时改成：`return rawDbUser;`
3. 重新运行 `pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start`。
4. **你会看到的报错关键词**：
   ```text
   status = 200 | body = {"id":"u_1","name":"林小北","email":"xiaobei@example.com","passwordHash":"$argon2id$v=19$m=65536$TOP_SECRET_HASH","internalNote":"VIP-风控白名单"}
   AssertionError [ERR_ASSERTION]: 严禁泄露 passwordHash
   ```
5. **人话翻译与底层启示**：TypeScript 不会阻止对象携带多余属性被 JSON 序列化，只有显式经过出参 DTO（或 Prisma `select`）才能锁死响应体边界。
6. **实验收尾**：改回第 `95` 行原样，重跑 `start` 确认恢复全绿。

---

### 4.2 Demo 2：偏移分页（Offset）vs 游标分页（Cursor）对比实验室

- **所在目录**：`demos/L22-D02-cursor-vs-offset-pagination/`
- **本 Demo 只讲透一件事**：零外部依赖，用 4 组实测证明 Offset 的插入漂移与深分页扫描暴涨，以及 Cursor 游标分页如何靠 `(createdAt, id)` 复合锚点与 `limit + 1` 做到零重复、零漏行、无幽灵空尾页。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run typecheck
pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start
```

**预期输出：**

```text
=== 实验 1：翻页中途顶部插入新数据（Offset 重复漂移 vs Cursor 零重复）===
Offset 第 1 页: [ 'bm_06', 'bm_05' ] -> 第 2 页: [ 'bm_05', 'bm_04' ] （bm_05 重复！）
Cursor 第 1 页: [ 'bm_06', 'bm_05' ] -> 第 2 页: [ 'bm_04', 'bm_03' ] （0 重复 0 漏行）

=== 实验 2：同毫秒并列时间戳测试（(createdAt, id) 复合锚点 0 漏行）===
第 1 页: [ 'bm_06', 'bm_05', 'bm_04' ] | 第 2 页: [ 'bm_03', 'bm_02', 'bm_01' ]

=== 实验 3：整除边界测试（6 条数据每页 3 条，limit + 1 精准输出 hasMore: false）===
第 2 页 hasMore = false | nextCursor = null

=== 实验 4：深分页扫描行数对照（模拟 10,000 条数据取最后 10 条）===
Offset(9990, 10) 扫描行数 = 10000 | Cursor(limit=10) 扫描行数 = 10
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L22-D02-cursor-vs-offset-pagination/src/index.ts` 核心片段（第 48–73 行）：

```ts
function isStrictlyAfterCursor(item: BookmarkRow, cursor: CursorPayload): boolean {
  return (
    item.createdAt < cursor.createdAt ||
    (item.createdAt === cursor.createdAt && item.id < cursor.id)
  );
}

function fetchCursorPage(
  rows: readonly BookmarkRow[],
  limit: number,
  cursorToken?: string,
) {
  const sorted = sortDesc(rows);
  const cursor = cursorToken === undefined ? undefined : decodeCursor(cursorToken);
  const afterCursor =
    cursor === undefined ? sorted : sorted.filter((item) => isStrictlyAfterCursor(item, cursor));
  // 经典技巧：多查 1 条（limit + 1）精准判断是否有下一页，避免整数倍时出现空尾页
  const fetched = afterCursor.slice(0, limit + 1);
  const hasMore = fetched.length > limit;
  const items = hasMore ? fetched.slice(0, limit) : fetched;
  const last = items.at(-1);
  const nextCursor =
    hasMore && last !== undefined ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null;
  // 在数据库有 (created_at, id) 复合索引时，B-Tree 直接跳到游标位置，只读 fetched.length 行
  return { items, hasMore, nextCursor, scannedRows: fetched.length };
}
```

- **第 48–53 行**：倒序分页中，“严格排在游标之后”有两种合法情况：① 时间比游标更早（`item.createdAt < cursor.createdAt`）；② 时间和游标完全处于同一毫秒，但 `id` 严格更小（`item.createdAt === cursor.createdAt && item.id < cursor.id`）。
- **第 65–70 行**：故意多取 1 条（`limit + 1`）。只要 `fetched.length > limit`，就 100% 确定后面还有数据（`hasMore = true`），然后切回前 `limit` 条并把最后一条编成 `nextCursor`；否则 `hasMore = false` 且 `nextCursor = null`。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 2A：删掉 `id` 平局打破键，复现“同毫秒书签永久蒸发”Bug**
1. 打开 `demos/L22-D02-cursor-vs-offset-pagination/src/index.ts`，找到第 `48–53` 行，把 `isStrictlyAfterCursor` 临时改成只比较时间：
   ```ts
   function isStrictlyAfterCursor(item: BookmarkRow, cursor: CursorPayload): boolean {
     return item.createdAt < cursor.createdAt;
   }
   ```
2. 执行 `pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start`。
3. **你会看到的报错关键词**：
   ```text
   第 1 页: [ 'bm_06', 'bm_05', 'bm_04' ] | 第 2 页: [ 'bm_02', 'bm_01' ]
   AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
   -   'bm_03',
   ```
4. **人话翻译与底层启示**：因为 `bm_04` 和 `bm_03` 在同一毫秒写入，只按 `createdAt < cursor.createdAt` 过滤时把 `bm_03` 直接吞掉了！企业级游标必须绑定唯一主键 `id` 做 Tie-Breaker。
5. **实验收尾**：还原第 `48–53` 行，重跑 `start` 确认恢复。

**实验 2B：把 `limit + 1` 改成 `limit`，复现“整除时出现幽灵空尾页”Bug**
1. 打开 `demos/L22-D02-cursor-vs-offset-pagination/src/index.ts`，把第 `65–66` 行临时改为：
   ```ts
   const fetched = afterCursor.slice(0, limit);
   const hasMore = fetched.length === limit;
   ```
2. 执行 `pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start`。
3. **你会看到的报错关键词**：
   ```text
   第 2 页 hasMore = true | nextCursor = eyJjcmVhdGVkQXQiOiIyMDI2LTEyLTE5VDEwOjAxOjAwLjAwMFoiLCJpZCI6ImJtXzAxIn0
   AssertionError [ERR_ASSERTION]: 恰好整除时不应误判还有下一页
   true !== false
   ```
4. **人话翻译与底层启示**：6 条数据每页 3 条，第 2 页刚好拿完，但拿 `fetched.length === limit` 猜测会导致误判还有第 3 页，用户点击“加载更多”后尴尬地什么也刷不出来。`take: limit + 1` 彻底根治该边界。
5. **实验收尾**：还原第 `65–66` 行，重跑 `start` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么 Prisma 游标分页的 `where` 条件能直接吃上 PostgreSQL 索引？
在 `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` 中，我们的游标条件翻译给 PostgreSQL 后的核心逻辑等价于：

```sql
WHERE (created_at < $1) OR (created_at = $1 AND id < $2)
ORDER BY created_at DESC, id DESC
LIMIT 21;
```

- 在 PostgreSQL 底层，如果表上建有 `(created_at DESC, id DESC)` 联合 B-Tree 索引，数据库引擎可以顺着有序树**直接二分定位**到 `($1, $2)` 的位置，然后顺着链表往后只读 21 行（`limit + 1`）就立刻停止，时间复杂度是 $O(\log N + \text{limit})$（对数级定位：哪怕表里有 1,000 万行数据，二分查找也最多只需约二十几次比较），翻第 50,000 页依然毫秒级响应！（关于 PostgreSQL `EXPLAIN ANALYZE` 与联合索引实测调优，我们会在 `L30` 深度展开。）
- 相比之下，`OFFSET 1000000 LIMIT 20` 迫使数据库老老实实扫描并丢弃前 1,000,000 行，时间复杂度是 $O(\text{offset} + \text{limit})$，越翻越慢。

### 5.2 为什么 `base64url` 不能当成加密手段？
一定要分清**编码（Encoding）**与**加密（Encryption）**的区别：
- `Base64URL` 只是**编码**——任何人把 `nextCursor` 扔进 `Buffer.from(token, "base64url").toString("utf8")` 都能看见里面的 `createdAt` 和 `id`。
- 它适合放**本就对用户可见的公开排序字段**（如 `createdAt`、`id`），目的在于让前端把它当成黑盒令牌（Opaque Cursor）原样透传、且保证 URL 安全无特殊符号。
- **绝对不要把用户密码、内部权限、敏感 SQL 条件塞进 Base64 游标里**，并且服务端每次解码后都必须像我们 `src/utils/cursor.ts` 那样用 Zod 严格校验格式（遇到被篡改的非法游标直接抛 `400 INVALID_CURSOR`）。

---

## 6. 实战项目集成（`projects/p3-bookmark-api-service/`）

本课我们把 `L21` 的书签服务全面升级为**生产级 RESTful 检索与错误治理架构**。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p3-bookmark-api-service/src/errors/problem-details.ts` | RFC 7807 `ProblemDetails`、`AppError` 子类（`BookmarkNotFoundError`/`InvalidCursorError`/`ConflictError`）与 `mapErrorToProblem` 全局错误映射器 |
| `新增` | `projects/p3-bookmark-api-service/src/errors/problem-details.test.ts` | 4 条单元测试：覆盖业务异常、Zod 明细、Prisma `P2002`/`P2003` 与 `500` 脱敏 |
| `新增` | `projects/p3-bookmark-api-service/src/utils/cursor.ts` | Base64URL 复合游标 `(createdAt, id)` 编解码与严格校验 |
| `新增` | `projects/p3-bookmark-api-service/src/utils/cursor.test.ts` | 2 条单元测试：验证无损往返与 5 类损坏/篡改游标拦截 |
| `新增` | `projects/p3-bookmark-api-service/src/schemas/bookmark-schemas.ts` | 统一 Zod 入参（`Params`/`Query`/`Body`）与出参 DTO 裁剪 Schema |
| `修改` | `projects/p3-bookmark-api-service/src/types/bookmark.ts` | 扩充 `UpdateBookmarkInput`、`ListBookmarksQuery`、`PaginatedBookmarksResult`，移除旧手写校验函数 |
| `修改` | `projects/p3-bookmark-api-service/src/repositories/bookmark-repository.ts` | 升级 `BookmarkRepository` 契约与 `InMemoryBookmarkRepository`（多标签 `AND`、关键词、游标分页、`updateById`） |
| `修改` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` | 实现 Prisma 版 `findPage`（`AND`/`OR`/`mode: "insensitive"`/`take: limit + 1`）与 `updateById`（精准捕获 `P2025`） |
| `修改` | `projects/p3-bookmark-api-service/src/services/bookmark-service.ts` | 对接 `listBookmarks(query)` 与新增 `updateBookmark(id, input)` |
| `修改` | `projects/p3-bookmark-api-service/src/routes/bookmarks.ts` | 路由全面切至 Zod 入参 + 出参 DTO 裁剪，新增 `PATCH /:id` 局部更新端点 |
| `修改` | `projects/p3-bookmark-api-service/src/app.ts` | 用 `mapErrorToProblem` 接管 `setErrorHandler` 与 `setNotFoundHandler`，输出 `application/problem+json` |
| `修改` | `src/app.test.ts`、`prisma-bookmark-repository.test.ts`、`prisma-bookmark-repository.pg.test.ts`、`package.json`、`README.md` | 更新并扩充至 21 条离线自动化测试（含 1 条可选真库 PG 测试） |

### 关键实现步骤与代码解析

#### 1. `PATCH` 局部更新 Schema 与精确区分“不改标签” vs “清空标签”（`src/schemas/bookmark-schemas.ts`）

```ts
export const updateBookmarkBodySchema = z
  .object({
    title: titleSchema.optional(),
    url: urlSchema.optional(),
    tags: dedupedTagsSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.title !== undefined ||
      data.url !== undefined ||
      data.tags !== undefined,
    { message: "至少需要提供一个要更新的字段（title、url 或 tags）" },
  );
```

- **`.strict()`**：禁止客户端传入 Schema 未定义的神秘字段（如企图偷改 `id` 或 `createdAt`），直接报 `400 VALIDATION_ERROR`；
- **`.refine(...)`**：拦截毫无意义的空更新 `{}`；
- **`tags: []` vs 省略 `tags`**：传 `{ "tags": [] }` 时 `input.tags` 是空数组 `[]`，仓储会清空该书签的全部标签关联；而传 `{ "title": "新标题" }` 时 `input.tags` 为 `undefined`，仓储原样保留旧标签不动。

#### 2. Prisma 多标签 `AND` + 关键词 + 游标分页（`src/repositories/prisma-bookmark-repository.ts`）

```ts
  async findPage(query: ListBookmarksQuery): Promise<PaginatedBookmarksResult> {
    const andConditions: Prisma.BookmarkWhereInput[] = [];

    for (const tagName of query.tags) {
      andConditions.push({
        bookmarkTags: { some: { tag: { name: tagName } } },
      });
    }

    if (query.q !== undefined && query.q.length > 0) {
      andConditions.push({
        OR: [
          { title: { contains: query.q, mode: "insensitive" } },
          { url: { contains: query.q, mode: "insensitive" } },
        ],
      });
    }

    if (query.cursor !== undefined) {
      const cursorDate = new Date(query.cursor.createdAt);
      andConditions.push({
        OR: [
          { createdAt: { lt: cursorDate } },
          {
            AND: [
              { createdAt: { equals: cursorDate } },
              { id: { lt: query.cursor.id } },
            ],
          },
        ],
      });
    }

    const where: Prisma.BookmarkWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const rows = await this.prisma.bookmark.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      include: BOOKMARK_INCLUDE,
    });

    const hasMore = rows.length > query.limit;
    const sliced = hasMore ? rows.slice(0, query.limit) : rows;
    const items = sliced.map(toBookmarkRecord);
    const lastItem = items.at(-1);
    const nextCursor =
      hasMore && lastItem !== undefined
        ? encodeBookmarkCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
        : null;

    return {
      items,
      pageInfo: {
        limit: query.limit,
        hasMore,
        nextCursor,
      },
    };
  }
```

### 项目级验收命令

在仓库根目录执行以下命令验证 P3 的类型检查与全部 21 条离线自动化测试：

```powershell
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

验收成功后，你可以启动服务（`pnpm --filter @ts-expert/p3-bookmark-api-service run start`）并在新终端用 `Invoke-RestMethod` 亲手试调 `POST` → `PATCH` → `GET /api/bookmarks?tags=ts,backend&limit=2` 体验游标翻页与 RFC 7807 报错！

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：为什么 `GET /api/bookmarks?limit=10` 用 `z.number()` 永远报 `400`，而用 `z.coerce.number()` 也有坑？
- **根因解析**：HTTP URL 的 `Querystring` 解析结果永远是字符串（`"10"`），所以 `z.number()` 会直接拒收；而 `z.coerce.number()` 底层直接调用 `Number(val)`，会把 `?limit=`（空字符串）或 `?limit=   ` 悄悄转成 `0`，甚至把 `true` 转成 `1`。
- **一步步修复法**：
  1. 对查询字符串里的整数参数，统一使用自定义 `.transform`：先用 `/^\d+$/` 正则验证非空纯数字，再 `Number.parseInt(trimmed, 10)`；
  2. 在同一个 `.transform` 内直接校验范围（如 `1 <= parsed <= 50`）并在失败时 `return z.NEVER`（`z.NEVER` 是 Zod 专用的中止返回值，配合 `ctx.addIssue` 告诉 Zod 校验已失败并立即停下，避免继续执行后续规则导致重复报错），完整写法可对照 `projects/p3-bookmark-api-service/src/schemas/bookmark-schemas.ts` 第 73–100 行。

### Q2：把错误响应头改成 `application/problem+json` 后，前端 `fetch` 的 `res.json()` 还能正常解析吗？
- **根因解析**：可以！`application/problem+json` 本质上依然是标准 UTF-8 JSON 文本（遵循 `+json` 结构化语法后缀约定），浏览器 `res.json()` 和 Fastify `app.inject()` 的 `res.json()` 都能直接解析。
- **一步步修复法**：
  1. 在自动化测试里，对成功接口断言 `application/json; charset=utf-8`，对所有错误接口断言 `application/problem+json; charset=utf-8`；
  2. 前端请求封装（如 `fetch` 拦截器）只需判断 `!res.ok`，解析 JSON 后统一读取 `problem.code`、`problem.detail` 和可选的 `problem.errors` 展示提示即可。

### Q3：为什么 `PATCH /api/bookmarks/:id` 传 `{}` 会被拦截，以及 `tags: []` 和不传 `tags` 有何区别？
- **根因解析**：`PATCH` 代表“提交局部修改”，传空对象 `{}` 属于无效写操作，直接放行会白白打一次数据库写请求；而 `tags` 字段省略时值为 `undefined`（表示“别动原标签”），传 `tags: []` 时值为空数组（表示“把原标签全部清空”）。
- **一步步修复法**：
  1. 在 `updateBookmarkBodySchema` 上加 `.refine` 要求至少提供一个字段；
  2. 在仓储层用 `if (input.tags !== undefined)` 精确区分两者，切忌写成 `if (input.tags && input.tags.length > 0)`（那样会把用户主动清空标签的意图吞掉！）。

### Q4：遇到前端传来的坏 `cursor`（比如被用户手动改坏了 URL），为什么应该返回 `400 INVALID_CURSOR` 而不是默默当成第 1 页返回？
- **根因解析**：如果静默忽略坏游标并回退到第 1 页，前端无限滚动列表会在列表底部突然重复拼上一整页第 1 页的数据，导致界面诡异死循环，且研发排查数小时都看不到任何报错。
- **一步步修复法**：
  1. 在 `decodeBookmarkCursor` 中同时校验 Base64URL 字符集、JSON 合法性与 Zod ISO 时间戳格式；
  2. 任何一步失败立刻抛出 `InvalidCursorError`（映射为 `400 INVALID_CURSOR`），让调用方明确感知游标已失效并提示“请刷新列表重试”。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开 `<details>` 核对答案！

### 第一关：基础概念辨析（2 题）

**题 1**：RFC 7807 Problem Details 响应通常包含哪些核心字段？为什么在捕获未知异常返回 `500` 时，服务端日志与 HTTP 响应体的处理原则截然相反？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：核心字段包括 `type`（错误类型 URI，即统一资源标识符/错误类型链接）、`title`（简短标题）、`status`（HTTP 状态码）、`detail`（详细说明）、`instance`（出错请求路径），常扩展 `code` 与 `errors`，配合响应头 `Content-Type: application/problem+json; charset=utf-8`。
- **原理解析**：服务端内部日志是给研发排障用的，必须保留完整原始异常与堆栈；而 HTTP 响应体面向公网调用方，必须严格脱敏只返回固定安全文案，防止泄露 SQL、表名、内网 IP 或数据库凭据。

</details>

**题 2**：假设数据库里有 6 条书签，每页显示 3 条。请解释为什么游标分页在查数据库时要写 `take: limit + 1`（即取 4 条），而不是 `take: limit`（取 3 条）？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：用 `take: limit + 1` 可以在不额外执行一次慢速 `SELECT COUNT(*)` 的前提下，100% 精准判断后面是否还有数据。
- **原理解析**：当总条数恰好是 `limit` 的整数倍（6 ÷ 3 = 2）时，第 2 页查 `limit + 1`（4 条）实际只返回 3 条（`3 <= 3`），立刻得知 `hasMore = false` 且 `nextCursor = null`；如果只查 3 条并拿 `rows.length === 3` 猜，就会误判 `hasMore = true`，导致用户多点出一条空白第 3 页。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 Fastify 错误处理器和用户详情路由藏着 **2 处严重安全泄露隐患**，请指出并给出修复方案：

```ts
app.setErrorHandler((error, _request, reply) => {
  return reply.code(500).send({
    message: error.message,
    stack: error.stack,
  });
});

app.get("/api/users/:id", async (request) => {
  const user = await prisma.user.findUnique({ where: { id: request.params.id } });
  return user;
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. 第 1–6 行把所有错误一刀切当 `500` 且直接返回 `error.message` 和 `error.stack`，会把数据库密码、SQL 与服务器目录结构泄露给攻击者；
  2. 第 8–11 行未经过出参 DTO 裁剪（也未在 Prisma 写 `select`），直接返回整行 `user`，会把 `passwordHash` 等敏感字段暴露给前端。
- **推荐修复写法**：
```ts
app.setErrorHandler((error, request, reply) => {
  const problem = mapErrorToProblem(error, request.url);
  if (problem.status >= 500) {
    request.log.error({ err: error }, "Unhandled server error");
  }
  return reply.code(problem.status).type("application/problem+json; charset=utf-8").send(problem);
});

app.get("/api/users/:id", async (request) => {
  const { id } = userParamsSchema.parse(request.params);
  const user = await userService.getUserById(id);
  return publicUserResponseSchema.parse(user);
});
```

</details>

**题 4**：下面这段 Prisma 游标分页查询在高并发写入场景下会随机漏掉部分书签，请找出原因并修复：

```ts
const rows = await prisma.bookmark.findMany({
  where: cursor ? { createdAt: { lt: new Date(cursor.createdAt) } } : {},
  orderBy: { createdAt: "desc" },
  take: limit + 1,
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：只按 `createdAt` 单列排序与过滤。当同一毫秒创建了两条书签（`bm_04` 与 `bm_03`），第 1 页停在 `bm_04` 时，第 2 页的 `createdAt < cursor.createdAt` 会把同毫秒的 `bm_03` 直接过滤丢弃！
- **推荐修复写法**：引入唯一主键 `id` 作为复合排序与平局打破键（Tie-Breaker）：
```ts
const rows = await prisma.bookmark.findMany({
  where: cursor
    ? {
        OR: [
          { createdAt: { lt: new Date(cursor.createdAt) } },
          {
            AND: [
              { createdAt: { equals: new Date(cursor.createdAt) } },
              { id: { lt: cursor.id } },
            ],
          },
        ],
      }
    : {},
  orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  take: limit + 1,
});
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：如果产品经理希望 `GET /api/bookmarks` 支持可选参数 `?sort=asc`（按创建时间正序）和 `?sort=desc`（默认倒序），请推演需要在 `bookmark-schemas.ts`、`prisma-bookmark-repository.ts` 和 `bookmark-repository.ts` 中联动调整哪 3 个地方，才能保证游标分页在正序下依然零重复、零漏行？

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. **入参 Schema（`bookmark-schemas.ts`）**：在 `rawListBookmarksQuerySchema` 增加 `sort: z.enum(["asc", "desc"]).optional().default("desc")`；
  2. **排序方向（`orderBy`）**：`orderBy` 从固定 `desc` 改为 `[{ createdAt: query.sort }, { id: query.sort }]`；
  3. **游标比较符号反转**：`desc` 模式下“下一条”用 `lt`（`<`），而 `asc` 模式下“下一条”必须同步改为 `gt`（`>`）！同时建议把 `sort` 一起编码进游标载荷并在解码时核对与当前查询的 `sort` 一致，防止客户端拿倒序游标去查正序列表。

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **双边界守门**：Zod 不只校验进门的 `Params`/`Query`/`Body`（注意 `Query` 永远是字符串），还要用出参 DTO 契约守住出门防线，杜绝敏感列泄露。
2. **错误统一走 RFC 7807**：对外 `application/problem+json` 统一分诊 `400`/`404`/`409`/`500`，对内日志保留堆栈，对外 `500` 永远固定脱敏文案。
3. **游标分页三件套**：`(createdAt, id)` 复合锚点打破同毫秒平局 + `take: limit + 1` 零 `COUNT(*)` 判尾页 + `Base64URL` 不透明编码 + 解码严格校验。
4. **检索与局部更新讲究精确语义**：多标签筛选用 `AND` 交集，关键词用 `mode: "insensitive"` 忽略大小写，`PATCH` 显式区分 `undefined`（不动）与 `[]`（清空）。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 数据传输对象（DTO / Response Serialization） | 约定接口进门入参和出门出参的白名单契约，隔离数据库内部结构与敏感列 |
| RFC 7807 问题详情标准（`application/problem+json`） | HTTP API 统一错误响应 JSON 规范（`type`/`title`/`status`/`detail`/`instance`） |
| `409 Conflict` 与 `422 Unprocessable Content` | `409` 表资源冲突（如 `P2002`），`422` 表 JSON 合法但业务语义校验失败 |
| 错误脱敏与信息泄露防护（Error Sanitization） | `500` 内部记日志、对外返固定安全提示，绝不暴露 SQL/密码/堆栈 |
| 偏移分页与页面漂移（Offset Pagination / Page Drift） | `OFFSET N LIMIT M` 翻页越深越慢，顶部插入新数据会导致翻页重复 |
| 游标分页、平局打破键与 `limit + 1`（Cursor / Keyset / Tie-Breaker） | 按 `(排序列, 唯一ID)` 锚点续读，多查 1 条精准判断 `hasMore` |
| 不透明游标与 Base64URL（Opaque Cursor / `base64url`） | 把游标编成 URL 安全黑盒字符串，前端原样透传；注意编码不是加密 |
| 局部更新与 `PATCH` 语义（Partial Update / `PATCH` vs `PUT`） | `PATCH` 只改传入字段、`PUT` 全量替换；`undefined` 不改、`[]` 清空 |
| 大小写不敏感匹配（`mode: "insensitive"` / `ILIKE`） | 搜索忽略字母大小写，PostgreSQL 底层为 `ILIKE` |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：先定 API 契约，再审查 AI 生成的校验与分页）

AI 在生成后端接口代码时，最容易犯四个隐蔽错误：**对 `Querystring` 滥用 `z.coerce.number()` 放行空串、直接返回 `prisma` 原始对象漏掉出参裁剪、在 `setErrorHandler` 里把 `error.message` 原样发给前端、以及写游标分页忘记加 `id` 平局打破键**。

- **推荐这样用 AI（绿灯行为 · API 边界与分页审查 Prompt 模板）**：
  > “我正在开发 Fastify 5 + Zod + Prisma 6 REST API。请按以下 5 条安全与正确性清单审查这段路由与仓储代码：
  > 1. 所有 `Querystring` 整数参数是否拒绝了空字符串与小数，避免 `z.coerce.number()` 静默转成 `0`；
  > 2. 所有响应是否经过出参 DTO 裁剪或 Prisma `select`，确保不会意外返回 `userId`/`passwordHash` 等内部列；
  > 3. 全局错误处理器是否严格输出 RFC 7807（`application/problem+json`），且未知 `500` 绝不透传 `error.message` 或 `error.stack`；
  > 4. 游标分页是否包含 `(排序列, id)` 复合锚点、`take: limit + 1` 判 `hasMore`，以及对非法游标返回 `400`；
  > 5. 配套单元测试中，每个宣称覆盖的错误分支（如非 `P2025` 数据库异常透传、500 脱敏）是否真的写有对应断言，且零非空断言 `!`。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接让 AI “帮我写一套错误中间件”，却不检查 `500` 分支是否把数据库报错原样吐给了前端；
  - ❌ 看到游标报错就让 AI 改成“游标无效时自动忽略返回第 1 页”，掩盖真实翻页 Bug。

### 下节预告
现在 `projects/p3-bookmark-api-service` 已经具备了工业级的入参/出参校验、RFC 7807 统一错误体系和多条件游标分页检索，但目前所有书签都还挂在同一个默认用户 `demo@bookmark.local` 名下——谁都能删别人的书签！下一课 **`L23`：认证与安全基线：密码哈希、JWT 与 Refresh Token 机制**，我们将亲手拆解为什么明文和 MD5 绝对禁止、如何用现代加盐哈希保护密码、Access Token 与 Refresh Token 如何安全轮换，并为 P3 加上真正的用户注册、登录与私有书签归属隔离。下节课见！
