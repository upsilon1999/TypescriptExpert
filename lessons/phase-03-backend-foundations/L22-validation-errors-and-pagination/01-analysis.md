# Step 1 单课深度分析文档：`L22` - 请求校验、统一错误模型与 RESTful 分页检索

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程` |
| **课号与目录** | `L22` / `lessons/phase-03-backend-foundations/L22-validation-errors-and-pagination/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service` |
| **前序依赖课程** | `L10`（Zod `safeParse` 与 `z.infer` 运行时边界）、`L11`（自定义业务错误类）、`L19`（HTTP 状态码语义与幂等性）、`L20`（Fastify 5 路由插件、`setErrorHandler`、`Route/Service/Repository` 三层架构）、`L21`（Prisma 6 关系模型、`include`、`PrismaClientKnownRequestError` 与 `P2002`/`P2003`/`P2025`） |
| **本课明确不讲（Scope Out）** | ① 密码哈希、JWT、Refresh Token 与 `401`/`403` 用户归属隔离（留给 `L23`）；② 从 Zod 自动生成 OpenAPI 3.1 文档与 Swagger UI（留给 `L24`）；③ PostgreSQL `EXPLAIN ANALYZE`、B-Tree 联合索引底层页结构与全文检索 `tsvector`/GIN 索引调优（留给 `L30`）；④ 分布式追踪 `traceId` 与 Pino 脱敏日志流水线（留给 `L31`） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能用 Zod 守住 API 的“进门 + 出门”双边界**：不仅用 Zod 统一校验 HTTP 的 `Params`、`Querystring`（含字符串到数字/数组的安全转换）与 `Body`，还能用出参 DTO Schema 裁剪掉数据库内部字段（如 `userId`、`passwordHash`），防止敏感数据意外泄露。
2. **能设计并落地 RFC 7807（`application/problem+json`）统一错误映射器**：能把业务异常、Zod 校验失败、Fastify 协议错误、Prisma `P2002`/`P2003` 数据库约束错误与未知 `500` 崩溃分类翻译为稳定统一的错误信封，并彻底阻断内部 SQL、密码、堆栈向客户端泄露。
3. **能说清偏移分页（Offset）与游标分页（Cursor / Keyset）的本质差异**：能用实测数据解释为什么 `OFFSET` 在新数据插入时会产生“翻页重复”漂移、在深分页时扫描行数线性暴涨，以及为什么游标分页必须采用 `(createdAt, id)` 复合锚点 + `take: limit + 1` + Base64URL 不透明游标。
4. **能在 `projects/p3-bookmark-api-service` 中完成生产级 RESTful 检索升级**：补齐 `PATCH /api/bookmarks/:id` 局部更新、实现多标签筛选（`?tags=ts,backend`）、关键词搜索（`?q=...`）与游标分页（`?limit=10&cursor=...`），并让内存仓储与 Prisma 仓储的单元测试与 HTTP 集成测试全部通过。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：API 双边界校验<br/>入参 Zod 解析 + 出参 DTO 裁剪"] --> K2["核心点 2：统一错误模型<br/>RFC 7807 Problem Details 与 500 脱敏隔离"]
  K2 --> K3["核心点 3：分页陷阱与游标分页<br/>Offset 漂移/深分页 vs (createdAt, id) + limit+1"]
  K3 --> K4["核心点 4：RESTful 检索与局部更新<br/>PATCH + 多标签 AND + 关键词 + 双仓储落地"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 入参 Zod 强校验（`Body`/`Query`/`Params`）与出参 DTO 脱敏裁剪 | `L2 抽象模型` | 机场“入关安检 + 出关防泄密检查”双关类比 + Demo 改错实验 | `是`（并入 `L22-D01`） |
| 2 | 全局统一错误映射器与 RFC 7807 Problem Details（含 `500` 安全脱敏） | `L3 反直觉陷阱` | 医院“分诊台 + 隐私病历脱敏单”类比 + Mermaid 错误收口流程图 + `L22-D01` 独立 Demo + 改错实验 | `是`（`L22-D01`） |
| 3 | 偏移分页（Offset）漂移/性能陷阱 vs 游标分页（复合锚点 + `limit + 1` + Base64URL） | `L3 反直觉陷阱` | “排队数人头” vs “记住上一位编号”类比 + Mermaid 翻页漂移对比图 + `L22-D02` 独立 Demo + 2 组改错实验 | `是`（`L22-D02`） |
| 4 | RESTful `PATCH` 局部更新、多标签 `AND` 筛选与关键词检索在 P3 双仓储的同步落地 | `L2 抽象模型` | 真实 P3 代码增量演练 + 内存/Prisma 双仓储契约一致性测试 | `否`（直入 P3 实战） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“查询参数 `?limit=10` 传的是数字，直接用 `z.number()` 就行”
- **错误直觉**：看到 URL 里写着 `?limit=10`，以为 `request.query.limit` 在 JavaScript 里就是数字 `10`，写上 `z.number()` 后结果请求一直报 `400 Expected number, received string`。
- **高频卡壳场景**：在 Fastify 路由中对 `request.query` 跑 Zod 校验时频繁失败；或者偷懒用 `z.coerce.number()` 却没意识到 `?limit=`（空字符串）会被 `Number("")` 偷偷转成 `0`！
- **生活化类比**：URL 查询字符串就像**手写在纸条上的数字**——不管你写的是 `10` 还是 `abc`，快递员递到后台手里的永远是一张“文字纸条”（`string`），必须由安检员先检查“纸条不为空且全是整数字符”，再换算成真正的数字筹码。
- **类比边界提醒**：纸条换算只针对 `Querystring` 和 `Params`（因为 HTTP URL 本身是纯文本）；而 `JSON` 请求体（`request.body`）经过 JSON 解析器后本身就保留了数字、布尔和数组类型，所以 `Body` 里不应该滥用字符串强转。

### 盲区 2：为了调试方便，直接把 `catch (err)` 的 `err.message` 和 `err.stack` 返回给前端
- **错误直觉**：觉得“把数据库报错原样返回给前端，自己联调看报错多方便啊”，甚至直接 `reply.code(500).send(error)`。
- **高频卡壳场景**：上线后数据库偶发超时或约束报错，HTTP 响应里直接吐出了内网 IP、数据库用户名、表名、列名甚至完整 SQL，沦为黑客踩点的“免费侦察报告”；同时前端代码因为每个接口错误格式五花八门（有的 `{ msg }`、有的 `{ error: "..." }`、有的直接 HTML），完全没法写统一弹窗提示。
- **生活化类比**：后端错误映射器就像**银行大堂客服经理**：后台金库保险箱故障（数据库密码错误/断网）时，经理在内部工单日志里记录全部技术细节通知维修队，但递给客户的回执单（RFC 7807）只写标准化编号、状态码和一句礼貌说明“系统暂不可用，请稍后重试”，绝不会把金库密码和布线图印在客户回执上。
- **类比边界提醒**：脱敏不是“吞掉错误不记录”——服务端内部日志（`request.log.error(error)`）必须保留完整原始异常和堆栈以便排查，只是**对外 HTTP 响应体**必须严格脱敏。

### 盲区 3：以为“接口只用校验入参，数据库查出来的对象直接 `return` 就绝对安全”
- **错误直觉**：觉得数据库是自己家里的，查出来的数据肯定干净，于是路由里直接 `return await prisma.user.findUnique(...)`。
- **高频卡壳场景**：今天 `Bookmark` 表只有 `title`/`url`，下个月产品经理或 `L23` 给表加了 `userId`、`internalFlags` 或给 `User` 加了 `passwordHash`，只要忘了写 `select` 或出参 DTO 校验，敏感列就会在毫无编译报错的情况下自动暴露给全网接口调用方。
- **生活化类比**：海关不仅有**入境安检**（入参校验，防危险品进屋），还有**出境保密审查**（出参 DTO 校验，防机密文件被顺手带出门）。
- **类比边界提醒**：Zod 出参 `.parse()` 默认会**剥离（strip）**未在 Schema 中声明的多余字段，适合中小型负载做安全兜底；超高吞吐接口在生产中还可配合 Prisma `select` 从数据库源头少查列以节省网络带宽。

### 盲区 4：以为分页只有 `page=2&pageSize=10`（`OFFSET`）一种写法，且觉得“只按 `createdAt` 做游标就够了”
- **错误直觉**：受传统网页“第 1/2/3/…/99 页”思维影响，以为数据库 `OFFSET 100000 LIMIT 10` 是直接瞬移到第 100001 行；或者刚学会游标分页时只拿 `createdAt` 当游标，忽略了同一毫秒可能有多条记录。
- **高频卡壳场景**：① 信息流翻到第 2 页前顶部插入了 1 条新数据，用 `OFFSET` 翻页发现第 1 页最后一条竟然又出现在第 2 页第一条；② 两本书签在同一毫秒写入，只按 `createdAt < cursor` 过滤导致第二条永久“人间蒸发”漏行；③ 不知道什么时候该设 `hasMore: false`，当总条数恰好等于 `limit` 倍数时多出一条尴尬的空白尾页。
- **生活化类比**：`OFFSET` 像让图书管理员“**从书架第 1 本开始一本本数过 1000 本，再拿后 10 本**”——前面刚塞进 1 本新书，你数到第 11 本时就拿重了；而游标分页像递给管理员一张书签条“**从编号 `2026-12-19 / bm_004` 后面紧挨着拿 10 本**”——既不用从头数，前面塞多少新书也不会错位。多拿第 11 本瞄一眼有没有货再放回去，就是 `take: limit + 1` 判断 `hasMore` 的绝招。
- **类比边界提醒**：游标分页非常适合“加载更多 / 无限滚动 / 上一页下一页”，但它**不支持直接跳到“第 57 页”**；如果是后台财务报表强需求随机跳页且数据量可控（几千条以内），`OFFSET` 依然有合理使用场景。

---

## 5. 最小化独立 Demo 详细规划

> 两个独立 Demo 均零外部数据库/网络依赖、100% 确定性运行，单文件核心代码严格控制在 95–120 行。

### Demo 1：`demos/L22-D01-error-mapper-and-rfc7807/`
- **包名**：`@ts-expert/demo-l22-d01-error-mapper-and-rfc7807`
- **单一教学目标**：用最小化 Fastify 5 + Zod 应用证明“全局错误映射器（RFC 7807 `application/problem+json`）”如何分诊 4 类异常并阻断敏感数据库信息泄露，同时演示出参 DTO Schema 如何剥离数据库敏感字段。
- **剥离的噪音与预计规模**：剥离真实 PostgreSQL、分页、书签业务逻辑；只用 1 个 `src/index.ts`（预计 ~112 行）和 `app.inject()` 依次发出 5 个内存请求（正常出参裁剪、Zod 入参失败 `400`、业务 `AppError` `404`、模拟数据库 `P2002` `409`、含密码的未知 `500` 崩溃），打印清晰对照表格与断言。
- **核心验证脚本**：`pnpm run verify:lesson -- L22`
- **预期输出结构**：
  - `=== 实验 1：出参 DTO 守卫（自动剥离 passwordHash / internalNote）===`
  - `=== 实验 2：Zod 入参校验失败 -> 400 RFC 7807（含字段级 errors 明细）===`
  - `=== 实验 3：业务异常 BookmarkNotFoundError -> 404 RFC 7807 ===`
  - `=== 实验 4：数据库唯一冲突 P2002 -> 409 RFC 7807（不暴露表名/约束原话）===`
  - `=== 实验 5：含连接密码的未知崩溃 -> 500 RFC 7807 彻底脱敏 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1A（500 敏感信息泄露）**：
    - **实验动作**：在 `mapErrorToProblem` 的 `500` 兜底分支把 `detail: "服务器内部开小差了，请稍后重试"` 临时改为 `detail: error instanceof Error ? error.message : String(error)`。
    - **预期触发**：运行 `start` 后，实验 5 的断言失败（或打印出 `FATAL: password authentication failed for user "prod_admin" at 10.0.4.12:5432`），亲眼目睹内网 IP 与账号密码被裸抛给客户端。
    - **教学领悟**：彻底刻下铁律——未知 `500` 只能记内部日志，对外永远返回固定脱敏文案。
  - **实验 1B（漏掉出参 DTO 裁剪）**：
    - **实验动作**：在 `GET /users/:id` 路由中把 `return publicUserSchema.parse(rawDbUser)` 改为 `return rawDbUser`。
    - **预期触发**：运行 `start` 后，实验 1 断言失败并打印出响应体包含 `passwordHash: "$argon2id$secret..."`。
    - **教学领悟**：理解“入参防脏数据进库，出参防敏感字段出库”的双边界防护意义。

### Demo 2：`demos/L22-D02-cursor-vs-offset-pagination/`
- **包名**：`@ts-expert/demo-l22-d02-cursor-vs-offset-pagination`
- **单一教学目标**：用带精确行扫描计数器的有序内存数据集，直观对比 Offset 偏移分页与 Cursor 游标分页（`(createdAt, id)` 复合锚点 + `take: limit + 1` + Base64URL 不透明游标）在并发插入漂移、深分页扫描成本与整数倍尾页判定上的差异。
- **剥离的噪音与预计规模**：零外部依赖纯 TypeScript，单文件 `src/index.ts`（预计 ~115 行），内置 6 条含“同毫秒并列时间戳”的测试记录。
- **核心验证脚本**：`pnpm run verify:lesson -- L22`
- **预期输出结构**：
  - `=== 实验 1：翻页中途顶部插入 1 条新记录（Offset 重复漂移 vs Cursor 零重复）===`
  - `=== 实验 2：同毫秒并列时间戳测试（(createdAt, id) 复合锚点 0 漏行）===`
  - `=== 实验 3：整除边界测试（6 条数据每页 3 条，limit + 1 精准输出 hasMore: false）===`
  - `=== 实验 4：深分页扫描行数对照（模拟 10,000 条数据翻到末尾：Offset 扫描 10,000 行 vs Cursor 仅扫描 11 行）===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 2A（去掉 `id` 复合锚点触发同毫秒漏行）**：
    - **实验动作**：在 `isStrictlyAfterCursor` 中删掉 `item.createdAt === cursor.createdAt && item.id < cursor.id` 这一段，只保留 `item.createdAt < cursor.createdAt`。
    - **预期触发**：运行 `start` 后，实验 2 中同毫秒创建的相邻书签直接消失，总遍历条数少于预期并触发断言失败。
    - **教学领悟**：明白时间戳不是绝对唯一的，企业级游标分页必须用 `(排序列, 唯一主键)` 组成全序复合锚点。
  - **实验 2B（把 `limit + 1` 改成 `limit` 触发幽灵空尾页）**：
    - **实验动作**：把切片数量 `limit + 1` 改为 `limit`，并用 `items.length === limit` 猜测 `hasMore`。
    - **预期触发**：运行 `start` 后，实验 3（6 条数据、每页 3 条）在第 2 页错误返回 `hasMore: true`，前端被迫多发一次返回空数组的第 3 页请求。
    - **教学领悟**：彻底记住 `take: limit + 1` 多查 1 条再截断的标准工业写法。

---

## 6. 实战项目增量规划（`projects/p3-bookmark-api-service/`）

- **目标项目**：`projects/p3-bookmark-api-service/`
- **拟新增/修改文件清单**：
  - `[新增]` `src/errors/problem-details.ts` — RFC 7807 `ProblemDetails`、`ValidationIssue`、`AppError` 基类与子类（`BookmarkNotFoundError`、`InvalidCursorError`、`ConflictError`）、`mapErrorToProblem()` 全局错误映射器（统一收口 `AppError`、`ZodError`、`FastifyError`、Prisma `P2002`/`P2003` 与 `500` 脱敏）。
  - `[新增]` `src/errors/problem-details.test.ts` — 错误映射器单元测试（覆盖 5 类错误、RFC 7807 必填字段、`500` 不泄露敏感信息）。
  - `[新增]` `src/utils/cursor.ts` — Base64URL 复合游标编码/解码器（`encodeBookmarkCursor` / `decodeBookmarkCursor`），损坏/篡改游标抛出 `InvalidCursorError`（`400`）。
  - `[新增]` `src/utils/cursor.test.ts` — 游标编解码与畸形游标拦截单元测试。
  - `[新增]` `src/schemas/bookmark-schemas.ts` — 统一 Zod Schema：`createBookmarkBodySchema`、`updateBookmarkBodySchema`（至少 1 个字段）、`bookmarkParamsSchema`、`listBookmarksQuerySchema`（支持 `q`、`tags` 逗号多标签 + 兼容 `tag`、`limit` `1..50` 默认 `20`、`cursor`）、以及出参 DTO `bookmarkResponseSchema` / `paginatedBookmarksResponseSchema`。
  - `[修改]` `src/types/bookmark.ts` — 升级领域类型（新增 `UpdateBookmarkInput`、`ListBookmarksQuery`、`BookmarkCursor`、`PaginatedBookmarksResult`），移除手写 `validateCreateBookmarkInput`。
  - `[修改]` `src/repositories/bookmark-repository.ts` — 接口新增 `findPage(query)` 与 `updateById(id, input)`；`InMemoryBookmarkRepository` 完整实现多标签 `AND` 筛选、大小写不敏感关键词检索、`(createdAt DESC, id DESC)` 排序与 `limit + 1` 游标分页。
  - `[修改]` `src/repositories/prisma-bookmark-repository.ts` — 实现 `findPage(query)`（Prisma `AND`/`OR`/`mode: "insensitive"`/`orderBy: [{ createdAt: "desc" }, { id: "desc" }]`/`take: limit + 1`）与 `updateById(id, input)`（先清旧关联再 `connectOrCreate` 新标签，精准捕获 `P2025` 返回 `null`）。
  - `[修改]` `src/services/bookmark-service.ts` — 升级 `listBookmarks(query)` 与新增 `updateBookmark(id, input)`，统一复用 `src/errors/problem-details.ts` 的 `BookmarkNotFoundError`。
  - `[修改]` `src/routes/bookmarks.ts` — 全面接入 Zod 校验 `Params`/`Query`/`Body`，新增 `PATCH /:id` 局部更新路由，并对出参应用响应 DTO Schema 裁剪。
  - `[修改]` `src/app.ts` — 用 `mapErrorToProblem` 统一接管 `setErrorHandler` 与 `setNotFoundHandler`，设置 `Content-Type: application/problem+json; charset=utf-8`。
  - `[修改]` `src/app.test.ts`、`src/repositories/prisma-bookmark-repository.test.ts`、`src/repositories/prisma-bookmark-repository.pg.test.ts`、`package.json`、`README.md` — 更新并扩充自动化测试覆盖 CRUD 全链路、`PATCH`、多标签、关键词、游标翻页、非法游标与 RFC 7807 错误信封。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` → 0 错误退出码 `0`
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test` → 全部离线单元测试与 Fastify `inject()` 集成测试全绿（PG 真库测试在未设 `RUN_PG_TESTS=1` 时自动跳过）
  - `pnpm run verify:lesson -- L22` 与 `pnpm run verify:all` → 全仓 0 错误全绿

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 数据传输对象（DTO / Data Transfer Object / Response Serialization） | 第 3.1 节 | 专门用来定义接口“进门入参”和“出门出参”结构的契约对象，用来隔离数据库内部表结构、裁剪敏感字段 |
| RFC 7807 问题详情标准（RFC 7807 Problem Details / `application/problem+json`） | 第 3.2 节 | 国际互联网工程任务组制定的 HTTP API 统一错误响应 JSON 格式规范（含 `type`/`title`/`status`/`detail`/`instance`），专用媒体类型为 `application/problem+json` |
| HTTP 状态码 `409 Conflict` 与 `422 Unprocessable Content` | 第 3.2 节 | `409` 表示资源状态冲突（如唯一键重复 `P2002`）；`422` 表示 JSON 语法合法但业务语义校验未通过（部分团队用于区分 `400` 语法错与校验错） |
| 错误脱敏与信息泄露防护（Error Sanitization / Information Disclosure） | 第 3.2 节 | 对未知 `500` 故障只在服务端内部日志记详情，对外 HTTP 响应只返回固定安全提示，防止暴露 SQL、堆栈、内网 IP 或密码 |
| 偏移分页与深分页陷阱（Offset Pagination / `OFFSET` / `LIMIT` / Deep Pagination / Page Drift） | 第 3.3 节 | 用“跳过前 N 条取 M 条”实现的传统页码分页；数据插入时易发生翻页重复/漏行（页面漂移），且页码越深数据库丢弃扫描行数越多导致性能退化 |
| 游标分页 / 键集分页（Cursor Pagination / Keyset Pagination / Tie-Breaker / `limit + 1`） | 第 3.3 节 | 记住上一页最后一条记录的排序锚点继续向后检索的分页方式；用 `(排序列, 唯一ID)` 打破同值平局（Tie-Breaker），配合 `take: limit + 1` 精准判断 `hasMore` |
| 不透明游标与 Base64URL 编码（Opaque Cursor / `base64url`） | 第 3.3 节 | 把内部排序锚点编码成前端无需关心内部结构的 URL 安全字符串（`base64url` 不含 `+`/`/`/`=`），后端可自由升级游标格式且防止前端硬拼内部字段 |
| 局部更新与 `PATCH` 语义（Partial Update / `PATCH` vs `PUT`） | 第 3.4 节 | `PUT` 语义是整条资源全量替换，`PATCH` 语义是只传需要修改的部分字段进行局部更新（如只改书签标题而不动标签） |
| 大小写不敏感匹配（Case-Insensitive Search / `mode: "insensitive"` / `ILIKE`） | 第 3.4 节 | 搜索关键词时忽略字母大小写（如搜 `"prisma"` 能命中 `"Prisma 6 指南"`），PostgreSQL 底层对应 `ILIKE`，Prisma 用 `mode: "insensitive"` 声明 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：**API 双边界与 RFC 7807 全局错误收口图**（展示请求经 Zod 入参校验 → Service/Repository → 正常走 Zod 出参 DTO 裁剪，异常统一汇聚到 `mapErrorToProblem` 分流 `400`/`404`/`409`/`500` 脱敏输出 `application/problem+json`）。
  2. `flowchart TD`：**Offset 偏移分页“顶部插入导致重复漂移” vs Cursor 游标分页“锚点精准续读”对比图**。
- **高频报错 FAQ 预判（4 条）**：
  1. 为什么在 `GET /api/bookmarks?limit=10` 里写 `z.number()` 永远报 `400 Expected number, received string`？以及为什么不建议无脑用 `z.coerce.number()`？
  2. 为什么全局错误处理器加了 `application/problem+json` 后，前端或测试 `res.json()` 依然能解析，而 `content-type` 断言需要注意什么？
  3. 为什么 `PATCH /api/bookmarks/:id` 传入空对象 `{}` 被拦截报 `400`，以及 `tags: []`（清空标签）和省略 `tags`（不改标签）有什么区别？
  4. 为什么传入被前端截断或篡改的 `cursor` 时应该返回 `400 INVALID_CURSOR`，而不是吞掉报错默默退回第 1 页？
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① RFC 7807 的核心字段与 `500` 脱敏边界；② Offset 分页在顶部新增数据时的重复漂移与 `limit + 1` 的作用。
  - 排错/读代码题（2 题）：① 抓出直接返回 `error.message` + 漏掉出参裁剪的敏感泄露 Bug；② 抓出只按 `createdAt` 单列做游标导致同毫秒漏行的 Bug。
  - 动手拓展题（1 题）：为 P3 的 `GET /api/bookmarks` 增加可选排序参数 `sort=createdAt_desc|createdAt_asc`，推演 Zod 校验、游标比较方向与 Prisma `orderBy` 的联动改造。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - 教给学员一份**“API 边界安全与分页逻辑 AI Code Review 清单 Prompt”**：让 AI 帮写 Zod Schema 或分页查询后，人工必查 4 点（Querystring 字符串转换边界、是否泄露 `500` 原始 `error.message`、出参是否可能带出 `passwordHash`/`userId`、游标是否漏了 `id` 平局打破键）。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L22-D01`、`L22-D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
