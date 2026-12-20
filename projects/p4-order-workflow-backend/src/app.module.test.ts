import "reflect-metadata";
import { afterEach, describe, expect, it } from "vitest";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { PrismaService } from "./prisma/prisma.service.js";

async function createTestApp(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
    { logger: false },
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

describe("P4 AppModule DI 装配、健康探针与订单骨架", () => {
  const activeApps: NestFastifyApplication[] = [];

  afterEach(async () => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  it("全局 PrismaModule 可跨模块注入 HealthController，停机时自动释放连接", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    let disconnected = false;
    const prisma = app.get(PrismaService);
    prisma.attachClient({
      async $disconnect() {
        disconnected = true;
      },
    });

    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "ok",
      service: "p4-order-workflow-backend",
      storageDriver: "memory",
      database: "memory-mode",
    });

    await app.close();
    activeApps.pop();
    expect(disconnected).toBe(true);
  });

  it("OrdersModule 通过 Symbol Token 注入仓储并跑通创建与查询闭环", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      payload: {
        requesterId: "emp_alice",
        title: "采购 5 台研发显示器",
        totalCents: 1250000,
      },
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<{ id: string; orderNo: string; status: string }>();
    expect(created.orderNo).toBe("PO-2026-0001");
    expect(created.status).toBe("PENDING_APPROVAL");

    const listRes = await app.inject({ method: "GET", url: "/api/orders" });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json<{ items: unknown[] }>().items).toHaveLength(1);
  });

  it("OrdersService 拦截非法金额并返回 400", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const badRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      payload: {
        requesterId: "emp_alice",
        title: "非法负数订单",
        totalCents: -100,
      },
    });

    expect(badRes.statusCode).toBe(400);
  });

  it("空请求体触发判空保护返回 400 而非 500", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const emptyRes = await app.inject({
      method: "POST",
      url: "/api/orders",
    });

    expect(emptyRes.statusCode).toBe(400);
  });
});
