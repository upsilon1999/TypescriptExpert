# 最小化独立 Demo：`L31-D01` — Pino 结构化日志、`AsyncLocalStorage` 并发 `traceId` 隔离与敏感字段脱敏

- **关联课程**：[L31 - 企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收](../../lessons/phase-04-enterprise-nestjs/L31-observability-health-probes-and-p4-acceptance/02-lesson.md)
- **包名**：`@ts-expert/demo-l31-d01-pino-als-trace-and-redaction`
- **单一教学目标**：在零外部基础设施下，对比“模块全局变量在并发 `await` 下的 `traceId` 串味灾难”与 `AsyncLocalStorage` 自动透传隔离，并实测真实 `pino` 的日志级别过滤与敏感字段自动脱敏。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run typecheck

# 2. 运行本 Demo 自动化单元测试（3 条）
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1（反例）：模块全局变量在并发 await 下导致 traceId 串味 ===
  Request-A 实际记下的 traceId = trace-B
  Request-B 实际记下的 traceId = trace-B

=== 实验 2（正例）：AsyncLocalStorage 零传参隔离并发 traceId ===
  orderId=ORD-B | traceId=trace-B
  orderId=ORD-A | traceId=trace-A

=== 实验 3：Pino 日志级别过滤（info 过滤 debug）与敏感字段自动脱敏 ===
  实际输出条数: 1（debug 已被过滤）
  NDJSON 原始输出: {"level":30,"time":"2026-12-20T00:00:00.000Z","service":"demo-order-api","traceId":"trace-redact-01","event":"auth.login","orderId":"ORD-9001","headers":{"authorization":"[REDACTED]","cookie":"[REDACTED]"},"payload":{"password":"[REDACTED]","token":"[REDACTED]","phone":"[REDACTED]"},"msg":"收到登录/审批请求（敏感字段应已自动脱敏）"}
```

---

## 3. 代码结构说明

- `src/index.ts`：
  - `traceStorage` & `getCurrentTraceId()`：基于 `node:async_hooks` 的 `AsyncLocalStorage` 封装；
  - `createCapturedPinoLogger()`：配置真实 `pino`（写入内存流实现确定性断言），通过 `mixin` 自动附带 `traceId`、通过 `redact` 自动脱敏 5 个敏感路径；
  - `runBrokenGlobalExperiment()` vs `runAlsIsolationExperiment()` vs `runRedactionAndLevelExperiment()`：3 组渐进对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化测试，分别验证全局变量串味反例、`AsyncLocalStorage` 并发隔离正例、以及日志级别过滤和敏感字段脱敏。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解日志脱敏与异步上下文隔离在生产环境究竟挡住了什么事故。

### 实验 1：故意去掉 Pino 的 `redact` 脱敏配置，亲眼看明文凭据泄露进 JSON 日志
1. **改动位置**：打开 `src/index.ts` 第 `42–51` 行（注意保留第 `41` 行的 `mixin`）
2. **临时修改**：注释掉整个 `redact: { ... },` 配置块
3. **执行命令**：
   ```powershell
   pnpm --filter @ts-expert/demo-l31-d01-pino-als-trace-and-redaction run test
   ```
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L31-D01 Pino 结构化日志、AsyncLocalStorage 与敏感字段脱敏 > 脱敏与日志级别：info 级别过滤 debug，且 5 个敏感字段全部被替换为 [REDACTED]
   AssertionError: expected '{"level":30,"time":"2026-12-20T00:00:…' not to contain 'secret-jwt-token'

   Expected: "secret-jwt-token"
   Received: "{"level":30,"time":"2026-12-20T00:00:00.000Z","service":"demo-order-api","traceId":"trace-redact-01","event":"auth.login","orderId":"ORD-9001","headers":{"authorization":"Bearer secret-jwt-token","cookie":"sid=xyz-999"},"payload":{"password":"SuperSecret123!","token":"refresh-abc","phone":"13800138000"},"msg":"收到登录/审批请求（敏感字段应已自动脱敏）"}"
   ```
5. **背后原理**：没有在日志基础设施层统一配置 `redact`，只要某处业务代码把请求头或入参对象传进 `logger.info()`，用户的 Bearer Token、明文密码和手机号就会原样落盘并被采集进日志中心，造成严重凭据泄漏事故。
6. **还原代码**：取消注释恢复 `redact` 配置，再次运行 `test` 确认 3 条测试全部恢复通过。
