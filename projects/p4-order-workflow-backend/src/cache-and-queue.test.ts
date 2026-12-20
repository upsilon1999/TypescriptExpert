import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "./app.module.js";
import { ACTOR_ID_HEADER, ACTOR_ROLE_HEADER, type Role } from "./auth/auth.types.js";
import { InMemoryCacheStore } from "./cache/in-memory-cache.store.js";
import { INVENTORY_REPOSITORY, type InMemoryInventoryRepository } from "./orders/inventory.repository.js";
import { OrderWorkflowJobsService } from "./queue/order-workflow-jobs.service.js";

function actorHeaders(id: string, role: Role): Record<string, string> {
  return {
    [ACTOR_ID_HEADER]: id,
    [ACTOR_ROLE_HEADER]: role,
  };
}

interface Envelope<T> {
  readonly data: T;
}

interface InventoryItem {
  readonly sku: string;
  readonly availableStock: number;
  readonly reservedStock: number;
}

interface OrderDto {
  readonly id: string;
  readonly status: string;
  readonly version: number;
}

describe("P4 缓存策略（Cache-Aside）与 BullMQ 风格异步任务队列", () => {
  let app: NestFastifyApplication;
  let cacheStore: InMemoryCacheStore;
  let jobsService: OrderWorkflowJobsService;
  let inventoryRepo: InMemoryInventoryRepository;

  beforeEach(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter(),
      { logger: false },
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    cacheStore = app.get(InMemoryCacheStore);
    jobsService = app.get(OrderWorkflowJobsService);
    inventoryRepo = app.get<InMemoryInventoryRepository>(INVENTORY_REPOSITORY);
    inventoryRepo.setStockForTesting("SKU-MONITOR-4K", 5, 0);
  });

  afterEach(async () => {
    await app.close();
  });

  it("应对热点库存与订单详情启用 Cache-Aside，写后失效并防穿透（空值缓存）与防击穿（Singleflight）", async () => {
    cacheStore.resetStatsForTesting();

    // 1. 连续两次读库存：首次 Miss 回填，二次 Hit
    const inv1 = await app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
    });
    const inv2 = await app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
    });
    expect(inv1.statusCode).toBe(200);
    expect(inv2.statusCode).toBe(200);
    expect(cacheStore.getStats().misses).toBe(1);
    expect(cacheStore.getStats().hits).toBe(1);

    // 2. 下单预占库存后应失效库存缓存，再次查询拿到最新可用库存 4
    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
      payload: {
        title: "显示器采购",
        totalCents: 300_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 1 }],
      },
    });
    expect(createRes.statusCode).toBe(201);

    const invAfter = await app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
    });
    const items = (invAfter.json() as Envelope<{ readonly items: readonly InventoryItem[] }>).data.items;
    const monitor = items.find((item) => item.sku === "SKU-MONITOR-4K");
    expect(monitor?.availableStock).toBe(4);
    expect(monitor?.reservedStock).toBe(1);

    // 3. 防缓存穿透：连续 5 次查不存在的订单 ID，后续请求直接命中空值缓存
    cacheStore.resetStatsForTesting();
    for (let i = 0; i < 5; i += 1) {
      const res = await app.inject({
        method: "GET",
        url: "/api/orders/ord_9999",
        headers: actorHeaders("emp_1", "EMPLOYEE"),
      });
      expect(res.statusCode).toBe(404);
    }
    expect(cacheStore.getStats().misses).toBe(1);
    expect(cacheStore.getStats().hits).toBe(4);

    // 4. 防缓存击穿：10 并发冷查同一键时 Singleflight 只触发 1 次回源加载
    let loadCalls = 0;
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        cacheStore.getOrLoad(
          "hot:sku-test",
          async () => {
            loadCalls += 1;
            await new Promise((resolve) => setTimeout(resolve, 10));
            return { ok: true };
          },
          { ttlMs: 10_000, useSingleflight: true },
        ),
      ),
    );
    expect(results.every((r) => r?.ok === true)).toBe(true);
    expect(loadCalls).toBe(1);

    // 5. 防脏回填：Singleflight 回源期间触发 del(key)，旧快照不得晚到回填覆盖缓存
    let resolveStale!: (value: { readonly version: number }) => void;
    const staleLoad = cacheStore.getOrLoad<{ readonly version: number }>(
      "race:order",
      () =>
        new Promise((resolve) => {
          resolveStale = resolve;
        }),
      { ttlMs: 10_000, useSingleflight: true },
    );
    cacheStore.del("race:order");
    resolveStale({ version: 1 });
    await staleLoad;

    const fresh = await cacheStore.getOrLoad(
      "race:order",
      async () => ({ version: 2 }),
      { ttlMs: 10_000, useSingleflight: true },
    );
    expect(fresh?.version).toBe(2);
  });

  it("下单投递的延迟超时取消任务应自动取消未审批订单并归还预占库存；已审批订单应幂等跳过", async () => {
    // 订单 A：保持 PENDING_APPROVAL，超时后自动取消并释放库存
    const resA = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_a", "EMPLOYEE"),
      payload: {
        title: "超时订单 A",
        totalCents: 200_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 2 }],
      },
    });
    const orderA = (resA.json() as Envelope<OrderDto>).data;

    // 订单 B：经理提前审批通过，超时任务到达时应幂等跳过
    const resB = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_b", "EMPLOYEE"),
      payload: {
        title: "已批订单 B",
        totalCents: 150_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 1 }],
      },
    });
    const orderB = (resB.json() as Envelope<OrderDto>).data;

    const approveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${orderB.id}/approve`,
      headers: actorHeaders("mgr_1", "MANAGER"),
      payload: { comment: "同意采购", expectedVersion: orderB.version },
    });
    expect(approveRes.statusCode).toBe(200);

    // 推进队列时钟超过 30 分钟，触发延迟任务与通知任务消费
    jobsService.advanceClockForTesting(31 * 60_000);
    await jobsService.processReady();

    const getA = await app.inject({
      method: "GET",
      url: `/api/orders/${orderA.id}`,
      headers: actorHeaders("emp_a", "EMPLOYEE"),
    });
    const getB = await app.inject({
      method: "GET",
      url: `/api/orders/${orderB.id}`,
      headers: actorHeaders("emp_b", "EMPLOYEE"),
    });
    expect((getA.json() as Envelope<OrderDto>).data.status).toBe("CANCELLED");
    expect((getB.json() as Envelope<OrderDto>).data.status).toBe("APPROVED");

    // 库存核对：初始 5 -> A 预占 2、B 预占 1（剩 2） -> B 核销 1 -> A 超时释放 2 -> 最终可用 4、预占 0
    const monitor = inventoryRepo.findBySku("SKU-MONITOR-4K");
    expect(monitor?.availableStock).toBe(4);
    expect(monitor?.reservedStock).toBe(0);
  });

  it("审批通知应异步指数退避重试并在第 3 次成功；永久失败进入 DLQ 且运维端点受 RBAC 保护", async () => {
    let attempts = 0;
    jobsService.setNotificationSenderForTesting(async () => {
      attempts += 1;
      if (attempts <= 2) {
        throw new Error("邮件网关临时超时");
      }
    });

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
      payload: { title: "重试测试单", totalCents: 100_000 },
    });
    const order = (createRes.json() as Envelope<OrderDto>).data;

    // 主审批接口不受慢/失败通知影响，立刻返回 200
    const approveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${order.id}/approve`,
      headers: actorHeaders("mgr_1", "MANAGER"),
      payload: { expectedVersion: order.version },
    });
    expect(approveRes.statusCode).toBe(200);

    // 模拟 3 次尝试（退避 1s -> 2s）
    await jobsService.processReady();
    expect(jobsService.getMetrics().retriedCount).toBe(1);
    jobsService.advanceClockForTesting(1_000);
    await jobsService.processReady();
    expect(jobsService.getMetrics().retriedCount).toBe(2);
    jobsService.advanceClockForTesting(2_000);
    await jobsService.processReady();
    expect(attempts).toBe(3);
    expect(jobsService.getDeadLetters()).toHaveLength(0);

    // 再模拟一笔永久失败通知，耗尽 3 次重试进入 DLQ
    jobsService.setNotificationSenderForTesting(async () => {
      throw new Error("400 收件人地址永久非法");
    });
    jobsService.enqueueApprovalNotification({
      orderId: "ord_bad",
      orderNo: "PO-2026-9999",
      decision: "REJECTED",
      decidedBy: "mgr_1",
      requesterId: "emp_1",
      requestId: "req_bad",
    });
    await jobsService.processReady();
    jobsService.advanceClockForTesting(1_000);
    await jobsService.processReady();
    jobsService.advanceClockForTesting(2_000);
    await jobsService.processReady();
    expect(jobsService.getDeadLetters()).toHaveLength(1);

    // 权限校验：EMPLOYEE 不可看 DLQ（403），ADMIN 可看（200）
    const denied = await app.inject({
      method: "GET",
      url: "/api/jobs/dlq",
      headers: actorHeaders("emp_1", "EMPLOYEE"),
    });
    expect(denied.statusCode).toBe(403);

    const allowed = await app.inject({
      method: "GET",
      url: "/api/jobs/dlq",
      headers: actorHeaders("admin_1", "ADMIN"),
    });
    expect(allowed.statusCode).toBe(200);
    const dlqItems = (allowed.json() as Envelope<{ readonly items: readonly { readonly failedReason: string }[] }>).data.items;
    expect(dlqItems).toHaveLength(1);
    expect(dlqItems[0]?.failedReason).toContain("400 收件人地址永久非法");
  });
});
