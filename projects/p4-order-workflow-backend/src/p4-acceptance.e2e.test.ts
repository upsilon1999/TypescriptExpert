import "reflect-metadata";
import { Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { AppModule } from "./app.module.js";
import { AuditService } from "./audit/audit.service.js";
import { ACTOR_ID_HEADER, ACTOR_ROLE_HEADER, type Role } from "./auth/auth.types.js";
import { REQUEST_ID_HEADER } from "./common/request-id.js";
import {
  HEALTH_DEPENDENCY_CHECKER,
  HealthService,
  type HealthDependencyChecker,
} from "./health/health.service.js";
import {
  AppLoggerService,
  LOGGER_DESTINATION,
  LOGGER_LEVEL,
} from "./observability/app-logger.service.js";
import { JOB_QUEUE, type JobQueue } from "./queue/queue.types.js";

function actorHeaders(id: string, role: Role, requestId: string): Record<string, string> {
  return {
    [ACTOR_ID_HEADER]: id,
    [ACTOR_ROLE_HEADER]: role,
    [REQUEST_ID_HEADER]: requestId,
  };
}

interface AcceptanceTestHarness {
  readonly app: NestFastifyApplication;
  readonly logLines: string[];
  getLogs(): ReadonlyArray<Record<string, unknown>>;
}

async function createAcceptanceHarness(options?: {
  readonly dependencyChecker?: HealthDependencyChecker;
}): Promise<AcceptanceTestHarness> {
  const logLines: string[] = [];
  const captureStream = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      for (const line of text.split("\n")) {
        if (line.trim().length > 0) logLines.push(line);
      }
      callback();
    },
  });

  const builder = Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(LOGGER_DESTINATION)
    .useValue(captureStream)
    .overrideProvider(LOGGER_LEVEL)
    .useValue("info");

  if (options?.dependencyChecker !== undefined) {
    builder.overrideProvider(HEALTH_DEPENDENCY_CHECKER).useValue(options.dependencyChecker);
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  return {
    app,
    logLines,
    getLogs: () => logLines.map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

describe("P4 企业级订单审批系统 — L31 正式结项端到端架构验收", () => {
  const activeApps: NestFastifyApplication[] = [];

  afterEach(async () => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app) await app.close();
    }
  });

  it("验收 1：完整订单审批闭环（下单预占 → 待办下推 → 经理审批核销 → 审计哈希链验真 → Pino ALS traceId 贯通）", async () => {
    const harness = await createAcceptanceHarness();
    activeApps.push(harness.app);

    // 1. 员工下单（预占 1 台 SKU-LAPTOP-PRO）
    const createRes = await harness.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_e2e", "EMPLOYEE", "trace-e2e-create-01"),
      payload: {
        title: "研发团队工作站采购",
        totalCents: 800_000,
        items: [{ sku: "SKU-LAPTOP-PRO", quantity: 1 }],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const createdOrder = createRes.json<{ data: { id: string; version: number; status: string } }>().data;
    expect(createdOrder.status).toBe("PENDING_APPROVAL");

    // 2. 经理拉取审批待办队列（查询下推）
    const queueRes = await harness.app.inject({
      method: "GET",
      url: "/api/orders/approval-queue?limit=10",
      headers: actorHeaders("mgr_e2e", "MANAGER", "trace-e2e-queue-01"),
    });
    expect(queueRes.statusCode).toBe(200);
    const queueItems = queueRes.json<{ data: { items: Array<{ id: string }> } }>().data.items;
    expect(queueItems.some((item) => item.id === createdOrder.id)).toBe(true);

    // 3. 经理携带版本号审批通过（乐观锁 CAS + 核销库存）
    const approveRes = await harness.app.inject({
      method: "POST",
      url: `/api/orders/${createdOrder.id}/approve`,
      headers: actorHeaders("mgr_e2e", "MANAGER", "trace-e2e-approve-01"),
      payload: { expectedVersion: createdOrder.version, comment: "预算合规，批准采购" },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json<{ data: { status: string; version: number } }>().data).toMatchObject({
      status: "APPROVED",
      version: createdOrder.version + 1,
    });

    // 4. 校验不可篡改 SHA-256 审计哈希链完整有效
    const auditService = harness.app.get(AuditService);
    const chainCheck = auditService.verifyChain();
    expect(chainCheck.valid).toBe(true);
    expect(chainCheck.totalEntries).toBeGreaterThanOrEqual(2);

    // 5. 校验 Pino 结构化 NDJSON 日志自动透传 AsyncLocalStorage traceId（info 级别 level === 30）
    const logs = harness.getLogs();
    expect(
      logs.some(
        (entry) =>
          entry["level"] === 30 &&
          entry["event"] === "http.request.completed" &&
          entry["traceId"] === "trace-e2e-create-01" &&
          entry["statusCode"] === 201,
      ),
    ).toBe(true);
    expect(
      logs.some(
        (entry) =>
          entry["level"] === 30 &&
          entry["event"] === "http.request.completed" &&
          entry["traceId"] === "trace-e2e-approve-01" &&
          entry["statusCode"] === 200,
      ),
    ).toBe(true);
  });

  it("验收 2：Pino 日志敏感字段自动脱敏（含大小写 HTTP 头、常见凭据与三层嵌套，零明文泄漏）", async () => {
    const harness = await createAcceptanceHarness();
    activeApps.push(harness.app);

    const logger = harness.app.get(AppLoggerService);
    logger.info(
      {
        event: "security.redaction.probe",
        orderId: "ord_safe_01",
        apiKey: "live-api-key-001",
        headers: {
          authorization: "Bearer top-secret-jwt-value",
          Authorization: "Bearer uppercase-header-jwt",
          cookie: "session=secret-cookie-value",
          Cookie: "sid=uppercase-cookie-value",
        },
        payload: {
          password: "PlainPassword999!",
          accessToken: "access-token-xyz",
          refreshToken: "refresh-secret-token",
          phone: "13900139000",
        },
        body: {
          user: {
            password: "DeepNestedPassword888!",
            phone: "13700137000",
          },
        },
      },
      "敏感字段脱敏自检",
    );

    const serialized = harness.logLines.join("\n");
    for (const secret of [
      "live-api-key-001",
      "top-secret-jwt-value",
      "uppercase-header-jwt",
      "secret-cookie-value",
      "uppercase-cookie-value",
      "PlainPassword999!",
      "access-token-xyz",
      "refresh-secret-token",
      "13900139000",
      "DeepNestedPassword888!",
      "13700137000",
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(serialized).toContain("[REDACTED]");
    expect(serialized).toContain("ord_safe_01");
  });

  it("验收 3：双健康探针语义隔离（正常 200 → draining 503 不伪造 up → overrideProvider 故障与异常 reject 优雅降级 503 + error 日志）", async () => {
    // 3A. 正常健康态 + 停机排空
    const healthyHarness = await createAcceptanceHarness();
    activeApps.push(healthyHarness.app);

    const liveOk = await healthyHarness.app.inject({ method: "GET", url: "/health/live" });
    const readyOk = await healthyHarness.app.inject({ method: "GET", url: "/health/ready" });
    expect(liveOk.statusCode).toBe(200);
    expect(readyOk.statusCode).toBe(200);
    expect(readyOk.json<{ data: { status: string; checks: Record<string, string> } }>().data).toMatchObject({
      status: "ready",
      checks: { database: "up", cache: "up", queue: "up" },
    });

    healthyHarness.app.get(HealthService).markDraining();
    const liveDraining = await healthyHarness.app.inject({ method: "GET", url: "/health/live" });
    const readyDraining = await healthyHarness.app.inject({
      method: "GET",
      url: "/health/ready",
      headers: { [REQUEST_ID_HEADER]: "trace-e2e-draining-503" },
    });
    expect(liveDraining.statusCode).toBe(200);
    expect(readyDraining.statusCode).toBe(503);
    const drainingBody = readyDraining.json<{
      title: string;
      errors: { status: string; checks?: unknown };
    }>();
    expect(drainingBody).toMatchObject({
      title: "Service Unavailable",
      errors: { status: "draining" },
    });
    expect(drainingBody.errors.checks).toBeUndefined();

    // 3B. 通过 overrideProvider 注入 DB 返回 false + Cache 抛出异常 reject，验证优雅降级 503（而非 500）
    const degradedChecker = {
      checkDatabase: async () => false,
      checkCache: async () => {
        throw new Error("redis connection reset");
      },
      checkQueue: async () => true,
    } satisfies HealthDependencyChecker;

    const degradedHarness = await createAcceptanceHarness({ dependencyChecker: degradedChecker });
    activeApps.push(degradedHarness.app);

    const liveDegraded = await degradedHarness.app.inject({ method: "GET", url: "/health/live" });
    const readyDegraded = await degradedHarness.app.inject({
      method: "GET",
      url: "/health/ready",
      headers: { [REQUEST_ID_HEADER]: "trace-e2e-ready-503" },
    });
    expect(liveDegraded.statusCode).toBe(200);
    expect(readyDegraded.statusCode).toBe(503);
    expect(
      readyDegraded.json<{ status: number; title: string; errors: { checks: Record<string, string> } }>(),
    ).toMatchObject({
      status: 503,
      title: "Service Unavailable",
      errors: { checks: { database: "down", cache: "down", queue: "up" } },
    });

    // 校验 503 服务端异常被 Pino 记录为 error 级别（level === 50）并准确透传 traceId
    expect(
      degradedHarness.getLogs().some(
        (entry) =>
          entry["level"] === 50 &&
          entry["event"] === "http.request.failed" &&
          entry["traceId"] === "trace-e2e-ready-503" &&
          entry["statusCode"] === 503,
      ),
    ).toBe(true);
  });

  it("验收 4：安全与并发红线回归（401 匿名拦截、大额财务审批、SoD 403、BOLA 404、乐观锁 409、超时关单释放库存与 4xx warn 日志）", async () => {
    const harness = await createAcceptanceHarness();
    activeApps.push(harness.app);

    // 0. 未携带身份头访问受保护接口 -> 401 RFC 7807
    const anonRes = await harness.app.inject({
      method: "GET",
      url: "/api/orders",
      headers: { [REQUEST_ID_HEADER]: "trace-e2e-anon-401" },
    });
    expect(anonRes.statusCode).toBe(401);
    expect(String(anonRes.headers["content-type"])).toContain("application/problem+json");

    // 经理自己提交大额单（150 万分 > 100 万分经理上限）
    const createBigRes = await harness.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("mgr_self", "MANAGER", "trace-e2e-big-01"),
      payload: {
        title: "机房服务器采购大额单",
        totalCents: 1_500_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 1 }],
      },
    });
    expect(createBigRes.statusCode).toBe(201);
    const bigOrder = createBigRes.json<{ data: { id: string; version: number } }>().data;

    // 1. 经理尝试自审（SoD 职责分离拦截 -> 403）
    const selfApproveRes = await harness.app.inject({
      method: "POST",
      url: `/api/orders/${bigOrder.id}/approve`,
      headers: actorHeaders("mgr_self", "MANAGER", "trace-e2e-sod-403"),
      payload: { expectedVersion: bigOrder.version },
    });
    expect(selfApproveRes.statusCode).toBe(403);

    // 2. 另一位普通员工尝试偷看该订单（BOLA 归属隔离 -> 404）
    const bolaRes = await harness.app.inject({
      method: "GET",
      url: `/api/orders/${bigOrder.id}`,
      headers: actorHeaders("emp_stranger", "EMPLOYEE", "trace-e2e-bola-404"),
    });
    expect(bolaRes.statusCode).toBe(404);

    // 3. 财务携带过期版本号审批 -> 乐观锁冲突 409
    const staleVersionRes = await harness.app.inject({
      method: "POST",
      url: `/api/orders/${bigOrder.id}/approve`,
      headers: actorHeaders("fin_e2e", "FINANCE", "trace-e2e-cas-409"),
      payload: { expectedVersion: bigOrder.version + 99, comment: "过期版本尝试审批" },
    });
    expect(staleVersionRes.statusCode).toBe(409);

    // 4. 财务携带正确版本号审批通过大额单（200）
    const financeRes = await harness.app.inject({
      method: "POST",
      url: `/api/orders/${bigOrder.id}/approve`,
      headers: actorHeaders("fin_e2e", "FINANCE", "trace-e2e-fin-200"),
      payload: { expectedVersion: bigOrder.version, comment: "财务复核通过" },
    });
    expect(financeRes.statusCode).toBe(200);

    // 5. 延迟超时自动关单释放库存回归
    const invBeforeRes = await harness.app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("emp_timeout", "EMPLOYEE", "trace-e2e-inv-before"),
    });
    const stockBefore =
      invBeforeRes
        .json<{ data: { items: Array<{ sku: string; available: number }> } }>()
        .data.items.find((item) => item.sku === "SKU-MONITOR-4K")?.available ?? -1;

    const timeoutOrderRes = await harness.app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_timeout", "EMPLOYEE", "trace-e2e-timeout-create"),
      payload: {
        title: "待超时自动关单测试单",
        totalCents: 200_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 2 }],
      },
    });
    expect(timeoutOrderRes.statusCode).toBe(201);
    const timeoutOrderId = timeoutOrderRes.json<{ data: { id: string } }>().data.id;

    // 推进测试时钟超过 30 分钟超时阈值并消费延迟关单任务
    const jobQueue = harness.app.get<JobQueue>(JOB_QUEUE);
    jobQueue.advanceClockForTesting(31 * 60 * 1000);
    await jobQueue.processReady();

    const afterCancelOrderRes = await harness.app.inject({
      method: "GET",
      url: `/api/orders/${timeoutOrderId}`,
      headers: actorHeaders("emp_timeout", "EMPLOYEE", "trace-e2e-timeout-check"),
    });
    expect(afterCancelOrderRes.statusCode).toBe(200);
    expect(afterCancelOrderRes.json<{ data: { status: string } }>().data.status).toBe("CANCELLED");

    const invAfterRes = await harness.app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("emp_timeout", "EMPLOYEE", "trace-e2e-inv-after"),
    });
    const stockAfter =
      invAfterRes
        .json<{ data: { items: Array<{ sku: string; available: number }> } }>()
        .data.items.find((item) => item.sku === "SKU-MONITOR-4K")?.available ?? -1;
    expect(stockAfter).toBe(stockBefore);

    // 6. 核对 Pino 日志已将 401/403/404/409 全部记录为 warn 级别（level === 40）并带正确 traceId
    const logs = harness.getLogs();
    for (const expected of [
      { traceId: "trace-e2e-anon-401", statusCode: 401 },
      { traceId: "trace-e2e-sod-403", statusCode: 403 },
      { traceId: "trace-e2e-bola-404", statusCode: 404 },
      { traceId: "trace-e2e-cas-409", statusCode: 409 },
    ]) {
      expect(
        logs.some(
          (entry) =>
            entry["level"] === 40 &&
            entry["event"] === "http.request.rejected" &&
            entry["traceId"] === expected.traceId &&
            entry["statusCode"] === expected.statusCode,
        ),
      ).toBe(true);
    }
  });
});
