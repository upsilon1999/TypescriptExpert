# 最小化独立 Demo：`L22-D01` — 全局错误映射器（RFC 7807）与出参 DTO 脱敏实验室

- **关联课程**：[L22 - 请求校验、统一错误模型与 RESTful 分页检索](../../lessons/phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)
- **包名**：`@ts-expert/demo-l22-d01-error-mapper-and-rfc7807`
- **单一教学目标**：剥离真实数据库与分页噪音，在 126 行内演示“入参 Zod 校验 + 出参 DTO 敏感字段裁剪 + 全局 RFC 7807（`application/problem+json`）错误映射与 `500` 脱敏隔离”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run typecheck

# 2. 运行本 Demo 查看 5 组边界对照输出
pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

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

---

## 3. 代码结构说明

- `src/index.ts`：
  - 第 5–36 行：定义 `ProblemDetails` 接口、`AppError` 基类、入参 `createBookmarkSchema` 与出参脱敏 `publicUserSchema`；
  - 第 38–79 行：`mapErrorToProblem` 全局错误映射器，将 `ZodError`、`AppError`、`P2002` 与未知 `500` 统一收口为 RFC 7807 格式；
  - 第 81–126 行：注册 Fastify `setErrorHandler` 与 5 个对照路由，通过 `app.inject()` 零端口占用完成 5 组实测断言。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解出参 DTO 守卫与 `500` 脱敏防线到底挡住了什么灾难。

### 实验 1：取消 `500` 脱敏，亲眼目睹数据库密码裸奔泄露
1. **改动位置**：打开 `src/index.ts` 第 `75` 行
2. **临时修改**：将 `detail: "服务器内部开小差了，请稍后重试",` 改为 `detail: error instanceof Error ? error.message : String(error),`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start`
4. **预期观察到的报错关键词**：
   ```text
   status = 500 | body = {"type":"https://api.bookmark.local/problems/internal-error","title":"Internal Server Error","status":500,"detail":"FATAL: password authentication failed for user \"prod_admin\" at 10.0.4.12:5432","instance":"/crash","code":"INTERNAL_SERVER_ERROR"}
   AssertionError [ERR_ASSERTION]: 严禁将数据库账号泄露给客户端
   ```
5. **背后原理**：未知异常往往携带数据库账号、内网 IP、SQL 语句甚至表结构；服务端只应把它写进内部日志，对外 HTTP 响应永远只能给固定安全文案。
6. **还原代码**：改回原样，再次运行 `start` 确认恢复正常。

### 实验 2：绕过出参 DTO 守卫，亲眼目睹 `passwordHash` 泄露
1. **改动位置**：打开 `src/index.ts` 第 `95` 行
2. **临时修改**：将 `return publicUserSchema.parse(rawDbUser);` 改为 `return rawDbUser;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l22-d01-error-mapper-and-rfc7807 run start`
4. **预期观察到的报错关键词**：
   ```text
   status = 200 | body = {"id":"u_1","name":"林小北","email":"xiaobei@example.com","passwordHash":"$argon2id$v=19$m=65536$TOP_SECRET_HASH","internalNote":"VIP-风控白名单"}
   AssertionError [ERR_ASSERTION]: 严禁泄露 passwordHash
   ```
5. **背后原理**：数据库表随时会新增敏感列，直接 `return` 原始查询对象会把敏感信息连带吐给前端；Zod 出参 DTO `.parse()` 默认剥离未声明字段，形成“出境安检”。
6. **还原代码**：改回原样，再次运行 `start` 确认恢复正常。
