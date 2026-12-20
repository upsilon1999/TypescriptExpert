import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterEach, describe, expect, it } from "vitest";
import { AppModule } from "./app.module.js";
import { INVENTORY_REPOSITORY, InMemoryInventoryRepository } from "./orders/inventory.repository.js";
import {
  decideOrderInPrismaTx,
  reserveInventoryInPrismaTx,
  type PrismaOrderTxClient,
  type PrismaTransactionHost,
} from "./orders/prisma-order-transaction.js";

function actorHeaders(id: string, role: "EMPLOYEE" | "MANAGER" | "FINANCE" | "ADMIN") {
  return {
    "x-actor-id": id,
    "x-actor-role": role,
  };
}

describe("L28 事务一致性、防超卖悲观锁与并发审批乐观锁集成测试", () => {
  const apps: NestFastifyApplication[] = [];

  async function createTestApp(): Promise<{
    app: NestFastifyApplication;
    inventoryRepo: InMemoryInventoryRepository;
  }> {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
      logger: false,
      abortOnError: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    apps.push(app);

    const inventoryRepo = app.get<InMemoryInventoryRepository>(INVENTORY_REPOSITORY);
    inventoryRepo.setIoDelayMsForTesting(2);
    return { app, inventoryRepo };
  }

  afterEach(async () => {
    while (apps.length > 0) {
      const app = apps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  it("20 个并发下单请求抢购 5 件 SKU-MONITOR-4K：严格 5 单成功、15 单 409、零超卖", async () => {
    const { app, inventoryRepo } = await createTestApp();
    inventoryRepo.setStockForTesting("SKU-MONITOR-4K", 5, 0);

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        app.inject({
          method: "POST",
          url: "/api/orders",
          headers: actorHeaders(`emp_${index + 1}`, "EMPLOYEE"),
          payload: {
            title: `抢购 4K 显示器 #${index + 1}`,
            totalCents: 299_900,
            items: [{ sku: "SKU-MONITOR-4K", quantity: 1 }],
          },
        }),
      ),
    );

    const createdCount = responses.filter((res) => res.statusCode === 201).length;
    const conflictCount = responses.filter((res) => res.statusCode === 409).length;
    expect(createdCount).toBe(5);
    expect(conflictCount).toBe(15);

    const inventoryRes = await app.inject({
      method: "GET",
      url: "/api/orders/inventory",
      headers: actorHeaders("mgr_bob", "MANAGER"),
    });
    expect(inventoryRes.statusCode).toBe(200);
    const body = inventoryRes.json<{
      data: { items: Array<{ sku: string; availableStock: number; reservedStock: number }> };
    }>();
    const monitor = body.data.items.find((item) => item.sku === "SKU-MONITOR-4K");
    expect(monitor).toMatchObject({ availableStock: 0, reservedStock: 5 });
  });

  it("多 SKU 联合下单时第 2 个 SKU 库存不足：事务原子回滚，第 1 个 SKU 库存纹丝不动", async () => {
    const { app, inventoryRepo } = await createTestApp();
    inventoryRepo.setStockForTesting("SKU-LAPTOP-PRO", 10, 0);
    inventoryRepo.setStockForTesting("SKU-MONITOR-4K", 1, 0);

    const res = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: {
        title: "研发新人套装采购",
        totalCents: 1_500_000,
        items: [
          { sku: "SKU-LAPTOP-PRO", quantity: 3 },
          { sku: "SKU-MONITOR-4K", quantity: 2 },
        ],
      },
    });

    expect(res.statusCode).toBe(409);
    // 验证第 1 个 SKU 已被原子回滚回 10 可用、0 预占
    expect(inventoryRepo.findBySku("SKU-LAPTOP-PRO")).toMatchObject({
      availableStock: 10,
      reservedStock: 0,
    });
    expect(inventoryRepo.findBySku("SKU-MONITOR-4K")).toMatchObject({
      availableStock: 1,
      reservedStock: 0,
    });
  });

  it("审批通过核销预占库存，审批驳回原子释放预占库存回可用库存", async () => {
    const { app, inventoryRepo } = await createTestApp();
    inventoryRepo.setStockForTesting("SKU-LAPTOP-PRO", 10, 0);

    // 订单 1：申请 2 台，随后由经理审批通过 -> 核销 reservedStock
    const order1Res = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: {
        title: "采购 2 台开发本",
        totalCents: 600_000,
        items: [{ sku: "SKU-LAPTOP-PRO", quantity: 2 }],
      },
    });
    expect(order1Res.statusCode).toBe(201);
    const order1 = order1Res.json<{ data: { id: string; version: number } }>().data;
    expect(order1.version).toBe(1);
    expect(inventoryRepo.findBySku("SKU-LAPTOP-PRO")).toMatchObject({
      availableStock: 8,
      reservedStock: 2,
    });

    const approveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${order1.id}/approve`,
      headers: actorHeaders("mgr_bob", "MANAGER"),
      payload: { comment: "预算合规，批准采购", expectedVersion: 1 },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json<{ data: { status: string; version: number } }>().data).toMatchObject({
      status: "APPROVED",
      version: 2,
    });
    expect(inventoryRepo.findBySku("SKU-LAPTOP-PRO")).toMatchObject({
      availableStock: 8,
      reservedStock: 0,
    });

    // 订单 2：申请 3 台，随后由经理驳回 -> 3 台从 reservedStock 完整释放回 availableStock
    const order2Res = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: {
        title: "临时加购 3 台开发本",
        totalCents: 900_000,
        items: [{ sku: "SKU-LAPTOP-PRO", quantity: 3 }],
      },
    });
    expect(order2Res.statusCode).toBe(201);
    const order2 = order2Res.json<{ data: { id: string } }>().data;
    expect(inventoryRepo.findBySku("SKU-LAPTOP-PRO")).toMatchObject({
      availableStock: 5,
      reservedStock: 3,
    });

    const rejectRes = await app.inject({
      method: "POST",
      url: `/api/orders/${order2.id}/reject`,
      headers: actorHeaders("mgr_bob", "MANAGER"),
      payload: { comment: "本季度预算已满", expectedVersion: 1 },
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json<{ data: { status: string; version: number } }>().data).toMatchObject({
      status: "REJECTED",
      version: 2,
    });
    expect(inventoryRepo.findBySku("SKU-LAPTOP-PRO")).toMatchObject({
      availableStock: 8,
      reservedStock: 0,
    });
  });

  it("两位经理并发审批同一笔待审订单：乐观锁仅放行 1 人，另一人必收 409 Conflict 且不重复扣/放库存", async () => {
    const { app, inventoryRepo } = await createTestApp();
    inventoryRepo.setStockForTesting("SKU-MONITOR-4K", 5, 0);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: {
        title: "部门采购 2 台显示器",
        totalCents: 500_000,
        items: [{ sku: "SKU-MONITOR-4K", quantity: 2 }],
      },
    });
    const orderId = createRes.json<{ data: { id: string } }>().data.id;

    // 两位经理同时携带 expectedVersion: 1 并发审批
    const [resA, resB] = await Promise.all([
      app.inject({
        method: "POST",
        url: `/api/orders/${orderId}/approve`,
        headers: actorHeaders("mgr_bob", "MANAGER"),
        payload: { comment: "Bob 批准", expectedVersion: 1 },
      }),
      app.inject({
        method: "POST",
        url: `/api/orders/${orderId}/approve`,
        headers: actorHeaders("mgr_dave", "MANAGER"),
        payload: { comment: "Dave 批准", expectedVersion: 1 },
      }),
    ]);

    const statuses = [resA.statusCode, resB.statusCode].sort();
    expect(statuses).toEqual([200, 409]);
    // 预占库存仅核销一次，绝不会出现负预占
    expect(inventoryRepo.findBySku("SKU-MONITOR-4K")).toMatchObject({
      availableStock: 3,
      reservedStock: 0,
    });
  });

  it("携带过期 expectedVersion 发起审批：直接被乐观锁以 409 拒绝", async () => {
    const { app } = await createTestApp();
    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: { title: "办公用品采买", totalCents: 80_000 },
    });
    const orderId = createRes.json<{ data: { id: string } }>().data.id;

    const staleRes = await app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/approve`,
      headers: actorHeaders("mgr_bob", "MANAGER"),
      payload: { comment: "旧版本审批", expectedVersion: 99 },
    });
    expect(staleRes.statusCode).toBe(409);
  });

  it("Prisma 交互式事务模板按 SKU 字典序执行 FOR UPDATE，并在乐观锁 count=0 时抛 409", async () => {
    const lockedOrder: string[] = [];
    const fakeTx: PrismaOrderTxClient = {
      async $queryRawUnsafe<T>(_query: string, ...values: readonly unknown[]): Promise<T> {
        const sku = String(values[0]);
        lockedOrder.push(sku);
        return [{ sku, available_stock: 10 }] as T;
      },
      inventoryItem: {
        async updateMany() {
          return { count: 1 };
        },
      },
      order: {
        async updateMany() {
          return { count: 0 };
        },
      },
    };
    const fakeHost: PrismaTransactionHost = {
      async $transaction<T>(fn: (tx: PrismaOrderTxClient) => Promise<T>): Promise<T> {
        return fn(fakeTx);
      },
    };

    // 传入乱序且含重复 SKU，模板必须自动去重合并并按确定性码点序先锁 A 再锁 B 防死锁
    await reserveInventoryInPrismaTx(fakeHost, [
      { sku: "SKU-MONITOR-4K", quantity: 1 },
      { sku: "SKU-LAPTOP-PRO", quantity: 2 },
      { sku: "SKU-MONITOR-4K", quantity: 1 },
    ]);
    expect(lockedOrder).toEqual(["SKU-LAPTOP-PRO", "SKU-MONITOR-4K"]);

    // 乐观锁 updateMany 返回 count=0 时必须抛 ConflictException
    await expect(
      decideOrderInPrismaTx(fakeHost, {
        orderId: "ord_1",
        expectedVersion: 1,
        targetStatus: "APPROVED",
        items: [{ sku: "SKU-LAPTOP-PRO", quantity: 2 }],
      }),
    ).rejects.toThrow("乐观锁冲突");
  });
});
