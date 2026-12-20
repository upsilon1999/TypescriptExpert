# P4：企业级电商订单与多级审批后端 (`p4-order-workflow-backend`)

> Phase 4（L25–L31）实战项目，基于 **NestJS 11 + Fastify 适配器 + Prisma 6 + TypeScript 5.8 严格模式**。

## 当前演进进度（L25–L26）
- **IoC / DI 模块分层（L25）**：`AppModule` → `CommonModule` + `@Global() PrismaModule` + `HealthModule` + `OrdersModule`
- **面向接口的 Token 注入（L25）**：`ORDER_REPOSITORY` (`Symbol`) + `InMemoryOrderRepository`，未来 L28 可零修改 `OrdersService` 无缝切换为 PostgreSQL 事务仓储
- **配置防线（L25）**：`src/config/env.ts` Zod Fail-Fast 环境变量启动校验
- **请求全管道与可观测基线（L26）**：
  - `RequestIdMiddleware`：全局 `x-request-id` 安全透传或自动生成（防 CRLF/非法字符注入）
  - `ResponseEnvelopeInterceptor`（`APP_INTERCEPTOR` DI 注册）：统一成功响应信封 `{ data, meta: { requestId, durationMs } }`
  - `ZodValidationPipe`：基于 `CreateOrderSchema`（`.strict()` 防 Mass Assignment）与 `OrderIdParamSchema` 的强类型入参校验管道
  - `ProblemDetailsFilter`（`APP_FILTER` DI 注册）：RFC 7807 `application/problem+json` 全局异常兜底与 `500` 严格脱敏
- **基础设施编排**：`docker-compose.yml` 预置 PostgreSQL 16（`5433`）与 Redis 7（`6380`），`prisma/schema.prisma` 预置 `Order` / `OrderItem` / `ApprovalLog` 核心表结构

## 常用验收命令
```powershell
# 校验 Prisma Schema
$env:DATABASE_URL="postgresql://order_dev:order_dev_only@127.0.0.1:5433/order_workflow_db?schema=public"
pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 严格类型检查与自动化测试
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test

# 启动本地开发服务（默认 http://127.0.0.1:3001）
pnpm --filter @ts-expert/p4-order-workflow-backend run start
```
