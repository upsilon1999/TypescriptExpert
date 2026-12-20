# P4：企业级电商订单与多级审批后端 (`p4-order-workflow-backend`)

> Phase 4（L25–L31）实战项目，基于 **NestJS 11 + Fastify 适配器 + Prisma 6 + Pino 9 + TypeScript 5.8 严格模式**。
> **项目状态**：`ACCEPTED`（已于 `L31` 完成端到端架构结项验收）

---

## 架构总览（L25–L31 全能力清单）

1. **IoC / DI 模块分层与配置防线（L25）**
   - `AppModule` → `ObservabilityModule` + `CommonModule` + `AuthModule` + `AuditModule` + `CacheModule` + `QueueModule` + `@Global() PrismaModule` + `HealthModule` + `OrdersModule`
   - 面向接口的 `Symbol` Token 注入（`ORDER_REPOSITORY`、`INVENTORY_REPOSITORY`、`AUDIT_LOG_REPOSITORY`、`CACHE_STORE`、`JOB_QUEUE`、`HEALTH_DEPENDENCY_CHECKER`）
   - `src/config/env.ts` Zod Fail-Fast 环境变量启动校验（含 `LOG_LEVEL` 与跨字段 `DATABASE_URL`/`REDIS_URL` 约束）
2. **NestJS 请求全管道与 RFC 7807 异常治理（L26）**
   - `RequestIdMiddleware`：全局 `x-request-id` 白名单防注入清洗 + `AsyncLocalStorage` 请求上下文绑定
   - `ResponseEnvelopeInterceptor`（`APP_INTERCEPTOR`）：统一成功响应信封 `{ data, meta: { requestId, durationMs } }` + Pino `http.request.completed` 日志
   - `ZodValidationPipe`：入参/查询/路径参数强类型校验，写接口 `.strict()` 防 Mass Assignment
   - `ProblemDetailsFilter`（`APP_FILTER`）：统一 RFC 7807 `application/problem+json` 输出、`500` 严格脱敏与 4xx/5xx 分级结构化日志
3. **企业级权限模型（RBAC/ABAC）与不可篡改审计日志（L27）**
   - 双全局 `APP_GUARD` 按序执行：`AuthActorGuard`（401 身份识别）→ `PermissionsGuard`（403 基于 `Reflector.getAllAndOverride` 的默认拒绝）
   - 纯函数 ABAC 策略引擎（`src/orders/order-policy.ts`）：员工 BOLA 404 隔离、职责分离 SoD 禁自审、经理 ≤ 10,000 元 / 财务 > 10,000 元分级审批、状态冲突 409 拦截
   - `Append-Only` SHA-256 哈希链审计服务（`src/audit/`）：递归脱敏、深冻结快照与 `verifyIntegrity()` 防篡改验真
4. **事务一致性、防超卖悲观行锁与乐观锁 CAS（L28）**
   - 按 SKU 确定性码点序加行锁防死锁、下单预占库存/缺货回滚/审批通过核销/审批驳回释放
   - `OrderEntity.version` CAS 并发审批乐观锁拦截与 `src/orders/prisma-order-transaction.ts` 生产级 Prisma `$transaction` 模板
5. **缓存策略与异步任务队列（L29）**
   - `src/cache/`：Cache-Aside + TTL 随机抖动防雪崩 + 空值哨兵防穿透 + Singleflight 防击穿 + 版本令牌防脏回填
   - `src/queue/`：订单超时自动取消延迟队列、审批通知指数退避重试、DLQ 死信队列与 `bullmq-queue.template.ts` 生产模板
6. **复合索引、参数化原生 SQL 与键集游标分页（L30）**
   - `prisma/schema.prisma` 4 条降序复合索引 + `src/orders/order-query-sql.ts` 100% `$1, $2...` 参数化 SQL 与 Base64URL 键集游标分页
   - `GET /api/orders` 多条件键集分页（含 BOLA 越权筛选拦截）与 `GET /api/orders/approval-queue` 审批待办查询下推
7. **企业级可观测基线、双健康探针与端到端验收（L31）**
   - `src/observability/`：基于 `node:async_hooks` `AsyncLocalStorage` 的 `traceId` 全链路自动透传 + `pino` NDJSON 结构化日志 + `DEFAULT_REDACT_PATHS` 敏感字段自动脱敏
   - `src/health/`：云原生双探针 `GET /health/live`（仅检进程存活，绝不连外部依赖）与 `GET /health/ready`（依赖检测 + 优雅停机 `draining` 返回 `503 Service Unavailable`）
   - `src/p4-acceptance.e2e.test.ts`：基于 `@nestjs/testing` + `overrideProvider()` 的全链路结项验收测试套件

---

## 一键验收命令

```powershell
# 1. 校验 Prisma Schema（含全部模型与 4 条复合索引）
$env:DATABASE_URL="postgresql://order_dev:order_dev_only@127.0.0.1:5433/order_workflow_db?schema=public"
pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 2. 严格 TypeScript 类型检查（零 any、零告警）
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck

# 3. 运行全部 7 套自动化单元测试与端到端架构验收套件
pnpm --filter @ts-expert/p4-order-workflow-backend run test

# 4. 启动本地开发服务（默认 http://127.0.0.1:3001，结构化 Pino JSON 日志）
pnpm --filter @ts-expert/p4-order-workflow-backend run start
```
