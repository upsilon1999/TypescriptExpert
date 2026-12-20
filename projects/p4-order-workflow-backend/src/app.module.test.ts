import "reflect-metadata";
import { afterEach, describe, expect, it } from "vitest";
import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { Public } from "./auth/auth.decorators.js";
import { ACTOR_ID_HEADER, ACTOR_ROLE_HEADER } from "./auth/auth.types.js";
import { CommonModule } from "./common/common.module.js";
import { REQUEST_ID_HEADER } from "./common/request-id.js";
import { PrismaService } from "./prisma/prisma.service.js";

const ALICE_HEADERS = {
  [ACTOR_ID_HEADER]: "emp_alice",
  [ACTOR_ROLE_HEADER]: "EMPLOYEE",
};

async function createTestApp(rootModule: new () => unknown = AppModule): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    rootModule,
    new FastifyAdapter(),
    { logger: false },
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

@Controller("internal-crash")
class CrashTestController {
  @Get()
  @Public()
  crash(): never {
    throw new Error("DB_FATAL: postgres://order_admin:TopSecret99@10.0.1.5:5433/prod refused");
  }
}

@Module({
  imports: [CommonModule],
  controllers: [CrashTestController],
})
class CrashTestModule {}

describe("P4 AppModule DI 装配、请求全管道与订单骨架", () => {
  const activeApps: NestFastifyApplication[] = [];

  afterEach(async () => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  it("全局 PrismaModule 可跨模块注入 HealthController，@Public() 探针免鉴权返回响应信封并在停机时释放连接", async () => {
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
    const headerRequestId = response.headers[REQUEST_ID_HEADER];
    expect(typeof headerRequestId).toBe("string");

    const body = response.json<{
      data: Record<string, unknown>;
      meta: { requestId: string; durationMs: number };
    }>();
    expect(body.data).toEqual({
      status: "ok",
      service: "p4-order-workflow-backend",
      storageDriver: "memory",
      database: "memory-mode",
    });
    expect(body.meta.requestId).toBe(headerRequestId);
    expect(body.meta.durationMs).toBeGreaterThanOrEqual(0);

    await app.close();
    activeApps.pop();
    expect(disconnected).toBe(true);
  });

  it("RequestIdMiddleware 透传合法 x-request-id，并自动替换含非法换行/字符的危险请求头", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const customId = "trace-order-2026-001";
    const validRes = await app.inject({
      method: "GET",
      url: "/health",
      headers: { [REQUEST_ID_HEADER]: customId },
    });
    expect(validRes.headers[REQUEST_ID_HEADER]).toBe(customId);
    expect(validRes.json<{ meta: { requestId: string } }>().meta.requestId).toBe(customId);

    const dirtyRes = await app.inject({
      method: "GET",
      url: "/health",
      headers: { [REQUEST_ID_HEADER]: "bad id with spaces; DROP TABLE" },
    });
    const regeneratedId = String(dirtyRes.headers[REQUEST_ID_HEADER]);
    expect(regeneratedId).not.toContain("DROP TABLE");
    expect(regeneratedId.length).toBeGreaterThan(10);
  });

  it("OrdersModule 通过 @CurrentActor() 绑定申请人并跑通创建、列表与按 ID 查询闭环", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: ALICE_HEADERS,
      payload: {
        title: "采购 5 台研发显示器",
        totalCents: 1250000,
      },
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<{
      data: { id: string; orderNo: string; requesterId: string; status: string };
      meta: { requestId: string };
    }>();
    expect(created.data.orderNo).toBe("PO-2026-0001");
    expect(created.data.requesterId).toBe("emp_alice");
    expect(created.data.status).toBe("PENDING_APPROVAL");
    expect(created.meta.requestId).toBe(createRes.headers[REQUEST_ID_HEADER]);

    const listRes = await app.inject({
      method: "GET",
      url: "/api/orders",
      headers: ALICE_HEADERS,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json<{ data: { items: unknown[] } }>().data.items).toHaveLength(1);

    const detailRes = await app.inject({
      method: "GET",
      url: `/api/orders/${created.data.id}`,
      headers: ALICE_HEADERS,
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json<{ data: { title: string } }>().data.title).toBe("采购 5 台研发显示器");
  });

  it("ZodValidationPipe 拦截非法金额与客户端试图伪造的 requesterId/status（.strict()），输出 RFC 7807", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const badRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { ...ALICE_HEADERS, [REQUEST_ID_HEADER]: "req-bad-order-01" },
      payload: {
        requesterId: "emp_victim",
        title: "非法负数订单",
        totalCents: -100,
        status: "APPROVED",
      },
    });

    expect(badRes.statusCode).toBe(400);
    expect(String(badRes.headers["content-type"])).toContain("application/problem+json");
    expect(badRes.headers[REQUEST_ID_HEADER]).toBe("req-bad-order-01");

    const problem = badRes.json<{
      status: number;
      detail: string;
      requestId: string;
      errors: Array<{ path: string; message: string }>;
    }>();
    expect(problem.status).toBe(400);
    expect(problem.detail).toBe("请求参数校验失败");
    expect(problem.requestId).toBe("req-bad-order-01");
    expect(problem.errors.some((e) => e.path === "totalCents")).toBe(true);
    expect(problem.errors.some((e) => e.message.includes("requesterId"))).toBe(true);
    expect(problem.errors.some((e) => e.message.includes("status"))).toBe(true);
  });

  it("空请求体与非法路径参数均返回 400 RFC 7807；不存在的合法订单 ID 返回 404 RFC 7807", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const emptyRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: ALICE_HEADERS,
    });
    expect(emptyRes.statusCode).toBe(400);
    expect(String(emptyRes.headers["content-type"])).toContain("application/problem+json");

    const badParamRes = await app.inject({
      method: "GET",
      url: "/api/orders/invalid-id",
      headers: ALICE_HEADERS,
    });
    expect(badParamRes.statusCode).toBe(400);
    expect(String(badParamRes.headers["content-type"])).toContain("application/problem+json");

    const notFoundRes = await app.inject({
      method: "GET",
      url: "/api/orders/ord_999",
      headers: ALICE_HEADERS,
    });
    expect(notFoundRes.statusCode).toBe(404);
    expect(String(notFoundRes.headers["content-type"])).toContain("application/problem+json");
    expect(notFoundRes.json<{ detail: string }>().detail).toContain("ord_999");

    const invalidJsonRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: { ...ALICE_HEADERS, "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    expect(invalidJsonRes.statusCode).toBe(400);
    expect(String(invalidJsonRes.headers["content-type"])).toContain("application/problem+json");
    expect(invalidJsonRes.json<{ detail: string }>().detail).toContain("not valid JSON");
  });

  it("未知 500 内部异常由 ProblemDetailsFilter 严格脱敏，绝不泄露数据库密码与内网地址", async () => {
    const app = await createTestApp(CrashTestModule);
    activeApps.push(app);

    const crashRes = await app.inject({ method: "GET", url: "/internal-crash" });
    expect(crashRes.statusCode).toBe(500);
    expect(String(crashRes.headers["content-type"])).toContain("application/problem+json");
    const headerRequestId = crashRes.headers[REQUEST_ID_HEADER];
    expect(typeof headerRequestId).toBe("string");
    expect(String(headerRequestId).length).toBeGreaterThan(0);
    expect(crashRes.body).not.toContain("TopSecret99");
    expect(crashRes.body).not.toContain("10.0.1.5");
    expect(crashRes.json<{ detail: string; status: number; requestId: string }>()).toMatchObject({
      status: 500,
      detail: "服务器内部错误，请稍后重试",
      requestId: headerRequestId,
    });
  });
});
