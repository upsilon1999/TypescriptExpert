# 最小化独立 Demo：`L26-D02` — 自定义 `ZodValidationPipe` 与 RFC 7807 异常过滤器

- **关联课程**：[L26 - NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter](../../lessons/phase-04-enterprise-nestjs/L26-nestjs-request-lifecycle-pipeline/02-lesson.md)
- **包名**：`@ts-expert/demo-l26-d02-zod-pipe-and-exception-filter`
- **单一教学目标**：手写通用 `ZodValidationPipe`（支持 `.strict()` 拒绝多余字段并映射字段级错误）与全局 `ProblemDetailsFilter`（`APP_FILTER` DI 注册 + `application/problem+json` + `500` 脱敏），在真实 NestJS + Fastify 中验证合法入参、脏数据校验与内部崩溃隔离。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run typecheck

# 2. 运行自动化安全与契约测试
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== L26-D02：ZodValidationPipe 与 RFC 7807 异常过滤器 ===
[场景 1 合法入参] HTTP 201 => {"accepted":{"title":"采购机械键盘","amountCents":49900}}
[场景 2 非法+多余字段] HTTP 400 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-400","title":"BAD_REQUEST","status":400,"detail":"请求参数校验失败","instance":"/tickets","errors":[{"path":"title","message":"标题至少 2 个字符"},{"path":"amountCents","message":"金额必须大于 0"},{"path":"$","message":"Unrecognized key(s) in object: 'role'"}]}
[场景 3 500 内部崩溃脱敏] HTTP 500 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-500","title":"Internal Server Error","status":500,"detail":"服务器内部错误，请稍后重试","instance":"/tickets/boom"}
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `CreateTicketSchema`（`.strict()`）、`ZodValidationPipe`、`ProblemDetailsFilter`（通过 `APP_FILTER` 注册）、`TicketController` 与 3 组对照实验。
- `src/index.test.ts`：验证合法 `201`、非法与多余字段 `400` RFC 7807 字段明细、以及 `500` 严格脱敏不泄露密码与内网 IP。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手关掉 `.strict()` 和 500 脱敏护栏，直观体会服务端安全防线的真实作用。

### 实验 1：删掉 `.strict()`，观察未授权字段 `role: "admin"` 不再触发报警
1. **改动位置**：打开 `src/index.ts` 第 `10–15` 行（`CreateTicketSchema` 定义）
2. **临时修改**：删除末尾的 `.strict()`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run start`
4. **预期观察到的输出变化**：
   ```text
   [场景 2 非法+多余字段] HTTP 400 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-400","title":"BAD_REQUEST","status":400,"detail":"请求参数校验失败","instance":"/tickets","errors":[{"path":"title","message":"标题至少 2 个字符"},{"path":"amountCents","message":"金额必须大于 0"}]}
   ```
5. **背后原理**：去掉 `.strict()` 后，Zod 默认采取静默丢弃（strip）策略，不再对恶意多传的 `role: "admin"` 发出明确 400 拒绝告警（若连校验管道也省略，该字段甚至会直接触发批量赋值 Mass Assignment 越权漏洞）。加上 `.strict()` 可在入口第一时间显式拒绝契约外的多余字段。
6. **还原代码**：补回 `.strict()`，运行 `test` 确认恢复通过。

### 实验 2：把 500 固定文案改成透出 `exception.message`，亲眼目睹密码泄露事故
1. **改动位置**：打开 `src/index.ts` 第 `47` 行（`ProblemDetailsFilter.catch` 内）
2. **临时修改**：将 `let detail = "服务器内部错误，请稍后重试";` 改为 `let detail = exception instanceof Error ? exception.message : "服务器内部错误，请稍后重试";`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l26-d02-zod-pipe-and-exception-filter run start`
4. **预期观察到的高危泄露输出**：
   ```text
   [场景 3 500 内部崩溃脱敏] HTTP 500 (application/problem+json; charset=utf-8) => {"type":"https://errors.ts-expert.dev/http-500","title":"Internal Server Error","status":500,"detail":"DB_FATAL: postgres://admin:S3cr3t!@10.0.0.8:5432/prod connection refused","instance":"/tickets/boom"}
   ```
5. **背后原理**：数据库驱动或第三方 SDK 抛出的原始异常消息里经常携带内网 IP、端口、表名甚至连接串凭据；全局 `ExceptionFilter` 必须对非 `HttpException` 的未知 `500` 异常统一返回固定安全文案，原始错误仅记录到服务端日志。
6. **还原代码**：改回固定安全文案，运行 `test` 确认脱敏断言重新变绿。
