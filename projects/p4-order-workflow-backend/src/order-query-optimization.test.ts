import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterEach, describe, expect, it } from "vitest";
import { AppModule } from "./app.module.js";
import { buildOrderSearchSql, decodeOrderCursor, encodeOrderCursor } from "./orders/order-query-sql.js";
import type { OrderEntity, OrderPageResult } from "./orders/orders.types.js";

interface Envelope<T> {
  readonly data: T;
  readonly meta: { readonly requestId: string };
}

function actorHeaders(actorId: string, role: "EMPLOYEE" | "MANAGER" | "FINANCE" | "ADMIN") {
  return {
    "x-actor-id": actorId,
    "x-actor-role": role,
  };
}

describe("L30: P4 订单多条件索引检索、键集游标分页与审批待办查询下推", () => {
  const apps: NestFastifyApplication[] = [];

  async function createTestApp(): Promise<NestFastifyApplication> {
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {
      logger: false,
      abortOnError: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    apps.push(app);
    return app;
  }

  afterEach(async () => {
    while (apps.length > 0) {
      const app = apps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  it("支持多条件组合筛选与键集游标连续翻页（零重复零遗漏）并命中复合索引", async () => {
    const app = await createTestApp();

    // 制造跨申请人、跨金额、跨状态的 5 笔订单
    const payloads = [
      { actor: actorHeaders("emp-a", "EMPLOYEE"), title: "键盘采购", totalCents: 200_000 },
      { actor: actorHeaders("emp-a", "EMPLOYEE"), title: "显示器采购", totalCents: 500_000 },
      { actor: actorHeaders("emp-a", "EMPLOYEE"), title: "主机采购", totalCents: 900_000 },
      { actor: actorHeaders("emp-b", "EMPLOYEE"), title: "服务器采购", totalCents: 2_500_000 },
      { actor: actorHeaders("mgr-1", "MANAGER"), title: "经理自提会议室电视", totalCents: 400_000 },
    ] as const;

    const createdIds: string[] = [];
    for (const item of payloads) {
      const res = await app.inject({
        method: "POST",
        url: "/api/orders",
        headers: item.actor,
        payload: { title: item.title, totalCents: item.totalCents },
      });
      expect(res.statusCode).toBe(201);
      const body = res.json<Envelope<OrderEntity>>();
      createdIds.push(body.data.id);
    }

    // 把第 1 笔审批通过，使其状态变为 APPROVED
    const approveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${createdIds[0]}/approve`,
      headers: actorHeaders("mgr-1", "MANAGER"),
      payload: { comment: "同意采购" },
    });
    expect(approveRes.statusCode).toBe(200);

    // 管理员按 status=PENDING_APPROVAL + requesterId=emp-a + limit=1 连续游标翻页
    const page1Res = await app.inject({
      method: "GET",
      url: "/api/orders?status=PENDING_APPROVAL&requesterId=emp-a&limit=1",
      headers: actorHeaders("admin-1", "ADMIN"),
    });
    expect(page1Res.statusCode).toBe(200);
    const page1 = page1Res.json<Envelope<OrderPageResult>>().data;
    expect(page1.items).toHaveLength(1);
    expect(page1.pageInfo.hasNextPage).toBe(true);
    expect(page1.pageInfo.nextCursor).not.toBeNull();
    expect(page1.queryPlan.strategy).toBe("INDEX_SCAN");
    expect(page1.queryPlan.indexName).toBe("idx_orders_status_requester_created_desc");
    expect(page1.queryPlan.scannedRows).toBeLessThan(page1.queryPlan.totalRows);

    const page2Res = await app.inject({
      method: "GET",
      url: `/api/orders?status=PENDING_APPROVAL&requesterId=emp-a&limit=1&cursor=${page1.pageInfo.nextCursor}`,
      headers: actorHeaders("admin-1", "ADMIN"),
    });
    expect(page2Res.statusCode).toBe(200);
    const page2 = page2Res.json<Envelope<OrderPageResult>>().data;
    expect(page2.items).toHaveLength(1);
    expect(page2.pageInfo.hasNextPage).toBe(false);
    expect(page2.pageInfo.nextCursor).toBeNull();

    const collected = new Set([page1.items[0]?.id, page2.items[0]?.id]);
    expect(collected).toEqual(new Set([createdIds[1], createdIds[2]]));
  });

  it("普通员工查询列表时强制下推本人 requesterId，试图筛选他人订单被 403 拦截", async () => {
    const app = await createTestApp();

    await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp-a", "EMPLOYEE"),
      payload: { title: "员工A采购单", totalCents: 100_000 },
    });
    await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp-b", "EMPLOYEE"),
      payload: { title: "员工B采购单", totalCents: 200_000 },
    });

    const ownRes = await app.inject({
      method: "GET",
      url: "/api/orders",
      headers: actorHeaders("emp-a", "EMPLOYEE"),
    });
    expect(ownRes.statusCode).toBe(200);
    const ownPage = ownRes.json<Envelope<OrderPageResult>>().data;
    expect(ownPage.items).toHaveLength(1);
    expect(ownPage.items[0]?.requesterId).toBe("emp-a");
    expect(ownPage.queryPlan.indexName).toBe("idx_orders_requester_created_desc");

    const crossRes = await app.inject({
      method: "GET",
      url: "/api/orders?requesterId=emp-b",
      headers: actorHeaders("emp-a", "EMPLOYEE"),
    });
    expect(crossRes.statusCode).toBe(403);
  });

  it("GET /api/orders/approval-queue 将 ABAC 金额分层与禁止自审直接下推至索引层", async () => {
    const app = await createTestApp();

    // 1. 经理可审的小额订单（<= 1,000,000 分）
    await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp-a", "EMPLOYEE"),
      payload: { title: "常规小额采购", totalCents: 800_000 },
    });
    // 2. 财务可审的大额订单（> 1,000,000 分）
    await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp-a", "EMPLOYEE"),
      payload: { title: "大额服务器采购", totalCents: 2_500_000 },
    });
    // 3. 经理自己提交的小额订单（受 SoD 约束，不得出现在该经理的待办队列中）
    await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("mgr-1", "MANAGER"),
      payload: { title: "经理自提小额单", totalCents: 300_000 },
    });

    const mgrQueueRes = await app.inject({
      method: "GET",
      url: "/api/orders/approval-queue",
      headers: actorHeaders("mgr-1", "MANAGER"),
    });
    expect(mgrQueueRes.statusCode).toBe(200);
    const mgrQueue = mgrQueueRes.json<Envelope<OrderPageResult>>().data;
    expect(mgrQueue.items).toHaveLength(1);
    expect(mgrQueue.items[0]?.title).toBe("常规小额采购");
    expect(mgrQueue.queryPlan.indexName).toBe("idx_orders_status_amount_created_desc");

    const finQueueRes = await app.inject({
      method: "GET",
      url: "/api/orders/approval-queue",
      headers: actorHeaders("fin-1", "FINANCE"),
    });
    expect(finQueueRes.statusCode).toBe(200);
    const finQueue = finQueueRes.json<Envelope<OrderPageResult>>().data;
    expect(finQueue.items).toHaveLength(1);
    expect(finQueue.items[0]?.title).toBe("大额服务器采购");
    expect(finQueue.queryPlan.indexName).toBe("idx_orders_status_amount_created_desc");
  });

  it("校验 minCents > maxCents 与非法 cursor 返回 400", async () => {
    const app = await createTestApp();

    const invalidRange = await app.inject({
      method: "GET",
      url: "/api/orders?minCents=500000&maxCents=100000",
      headers: actorHeaders("admin-1", "ADMIN"),
    });
    expect(invalidRange.statusCode).toBe(400);

    const invalidCursor = await app.inject({
      method: "GET",
      url: "/api/orders?cursor=not_valid_base64_json",
      headers: actorHeaders("admin-1", "ADMIN"),
    });
    expect(invalidCursor.statusCode).toBe(400);
  });

  it("原生 SQL 构造器强制走 $1..$n 参数化防注入并生成 EXPLAIN ANALYZE 诊断语句", () => {
    const cursor = encodeOrderCursor({ createdAt: "2026-12-20T10:00:00.000Z", id: "ord_10" });
    const decoded = decodeOrderCursor(cursor);

    const maliciousRequesterId = "emp-1' OR '1'='1";
    const built = buildOrderSearchSql({
      status: "PENDING_APPROVAL",
      requesterId: maliciousRequesterId,
      minCents: 100_000,
      maxCents: 1_000_000,
      cursor: decoded,
      limit: 20,
    });

    expect(built.sql).not.toContain("OR '1'='1");
    expect(built.sql).toContain("status = $1::\"OrderStatus\"");
    expect(built.sql).toContain("requester_id = $2");
    expect(built.sql).toContain("(created_at, id) < ($5::timestamptz, $6)");
    expect(built.sql).toContain("LIMIT $7");
    expect(built.params).toEqual([
      "PENDING_APPROVAL",
      maliciousRequesterId,
      100_000,
      1_000_000,
      "2026-12-20T10:00:00.000Z",
      "ord_10",
      21,
    ]);
    expect(built.explainSql.startsWith("EXPLAIN (ANALYZE, BUFFERS) SELECT")).toBe(true);
    expect(built.recommendedIndex).toBe("idx_orders_status_requester_created_desc");
  });
});
