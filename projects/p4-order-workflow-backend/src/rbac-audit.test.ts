import "reflect-metadata";
import { afterEach, describe, expect, it } from "vitest";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { AuditService } from "./audit/audit.service.js";
import type { AuditLogEntry } from "./audit/audit.types.js";
import { ACTOR_ID_HEADER, ACTOR_ROLE_HEADER, type Role } from "./auth/auth.types.js";
import { REQUEST_ID_HEADER } from "./common/request-id.js";

function actorHeaders(id: string, role: Role, requestId?: string): Record<string, string> {
  return {
    [ACTOR_ID_HEADER]: id,
    [ACTOR_ROLE_HEADER]: role,
    ...(requestId ? { [REQUEST_ID_HEADER]: requestId } : {}),
  };
}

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

describe("P4 企业级权限模型（RBAC/ABAC）与全链路审计日志", () => {
  const activeApps: NestFastifyApplication[] = [];

  afterEach(async () => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app) {
        await app.close();
      }
    }
  });

  it("未携带合法身份头访问受保护接口返回 401 RFC 7807，携带低权限角色访问受限接口返回 403", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const anonRes = await app.inject({ method: "GET", url: "/api/orders" });
    expect(anonRes.statusCode).toBe(401);
    expect(String(anonRes.headers["content-type"])).toContain("application/problem+json");

    const invalidRoleRes = await app.inject({
      method: "GET",
      url: "/api/orders",
      headers: {
        [ACTOR_ID_HEADER]: "emp_alice",
        [ACTOR_ROLE_HEADER]: "SUPERADMIN",
      },
    });
    expect(invalidRoleRes.statusCode).toBe(401);

    const dangerousIdRes = await app.inject({
      method: "GET",
      url: "/api/orders",
      headers: {
        [ACTOR_ID_HEADER]: "emp_alice; DROP TABLE orders",
        [ACTOR_ROLE_HEADER]: "EMPLOYEE",
      },
    });
    expect(dangerousIdRes.statusCode).toBe(401);

    const empAuditRes = await app.inject({
      method: "GET",
      url: "/api/audit-logs",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
    });
    expect(empAuditRes.statusCode).toBe(403);
    expect(empAuditRes.json<{ detail: string }>().detail).toContain("audit:read");

    const empApproveRes = await app.inject({
      method: "POST",
      url: "/api/orders/ord_1/approve",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: { comment: "偷偷审批" },
    });
    expect(empApproveRes.statusCode).toBe(403);
    expect(empApproveRes.json<{ detail: string }>().detail).toContain("order:approve");

    const adminCreateRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("adm_root", "ADMIN"),
      payload: { title: "管理员越权代下单", totalCents: 10000 },
    });
    expect(adminCreateRes.statusCode).toBe(403);
  });

  it("ABAC 防 BOLA 归属隔离：员工只能列出并查看自己的订单，查看他人订单返回 404 并记录 DENIED 审计", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE", "req-create-alice-01"),
      payload: { title: "Alice 专属测试机", totalCents: 600000 },
    });
    expect(createRes.statusCode).toBe(201);
    const orderId = createRes.json<{ data: { id: string } }>().data.id;

    // 另一名员工 Bob 看不到 Alice 的订单
    const bobList = await app.inject({
      method: "GET",
      url: "/api/orders",
      headers: actorHeaders("emp_bob", "EMPLOYEE"),
    });
    expect(bobList.statusCode).toBe(200);
    expect(bobList.json<{ data: { items: unknown[] } }>().data.items).toHaveLength(0);

    const bobDetail = await app.inject({
      method: "GET",
      url: `/api/orders/${orderId}`,
      headers: actorHeaders("emp_bob", "EMPLOYEE", "req-bob-bola-02"),
    });
    expect(bobDetail.statusCode).toBe(404);

    // 管理员查看审计日志，可看到 Bob 越权尝试已被精确留痕
    const auditRes = await app.inject({
      method: "GET",
      url: "/api/audit-logs",
      headers: actorHeaders("adm_sec", "ADMIN"),
    });
    expect(auditRes.statusCode).toBe(200);
    const logs = auditRes.json<{ data: { items: AuditLogEntry[] } }>().data.items;
    expect(
      logs.some(
        (item) =>
          item.requestId === "req-bob-bola-02" &&
          item.actorId === "emp_bob" &&
          item.action === "ORDER_VIEW_DENIED" &&
          item.outcome === "DENIED",
      ),
    ).toBe(true);
  });

  it("ABAC 职责分离（SoD）禁止经理自审；经理可批 <= 1 万元，财务可批 > 1 万元，且禁止重复审批（409）", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    // 1. 经理自己建一笔 5000 元订单，尝试自己审批 -> 被 SoD 拦截（403）
    const selfOrderRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("mgr_bob", "MANAGER", "req-mgr-self-create"),
      payload: { title: "经理自购办公椅", totalCents: 500000 },
    });
    const selfOrderId = selfOrderRes.json<{ data: { id: string } }>().data.id;

    const selfApproveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${selfOrderId}/approve`,
      headers: actorHeaders("mgr_bob", "MANAGER", "req-mgr-self-approve"),
      payload: { comment: "自己批准自己" },
    });
    expect(selfApproveRes.statusCode).toBe(403);
    expect(selfApproveRes.json<{ detail: string }>().detail).toContain("职责分离");

    // 2. 精确临界值 1,000,000 分（10,000.00 元整）-> 财务不可批（403），经理可批（200），再次驳回返回 409 Conflict
    const boundarySmallRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: { title: "采购键盘套件（正好 1 万元）", totalCents: 1_000_000 },
    });
    const smallOrderId = boundarySmallRes.json<{ data: { id: string } }>().data.id;

    const finSmallDenied = await app.inject({
      method: "POST",
      url: `/api/orders/${smallOrderId}/approve`,
      headers: actorHeaders("fin_carol", "FINANCE", "req-fin-small-denied"),
      payload: {},
    });
    expect(finSmallDenied.statusCode).toBe(403);

    const mgrApproveRes = await app.inject({
      method: "POST",
      url: `/api/orders/${smallOrderId}/approve`,
      headers: actorHeaders("mgr_bob", "MANAGER", "req-mgr-approve-small"),
      payload: { comment: "预算内同意采购" },
    });
    expect(mgrApproveRes.statusCode).toBe(200);
    expect(mgrApproveRes.json<{ data: { status: string; decidedBy: string } }>().data).toMatchObject({
      status: "APPROVED",
      decidedBy: "mgr_bob",
    });

    const repeatRejectRes = await app.inject({
      method: "POST",
      url: `/api/orders/${smallOrderId}/reject`,
      headers: actorHeaders("mgr_bob", "MANAGER"),
      payload: { comment: "反悔了" },
    });
    expect(repeatRejectRes.statusCode).toBe(409);

    // 3. 精确临界值 1,000,001 分（10,000.01 元）-> 经理审批被拒（403），财务审批通过（200）
    const boundaryLargeRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE"),
      payload: { title: "采购 GPU 服务器（超 1 万元 1 分）", totalCents: 1_000_001 },
    });
    const largeOrderId = boundaryLargeRes.json<{ data: { id: string } }>().data.id;

    const mgrLargeDenied = await app.inject({
      method: "POST",
      url: `/api/orders/${largeOrderId}/approve`,
      headers: actorHeaders("mgr_bob", "MANAGER", "req-mgr-over-limit"),
      payload: {},
    });
    expect(mgrLargeDenied.statusCode).toBe(403);
    expect(mgrLargeDenied.json<{ detail: string }>().detail).toContain("10,000 元");

    const finLargeOk = await app.inject({
      method: "POST",
      url: `/api/orders/${largeOrderId}/approve`,
      headers: actorHeaders("fin_carol", "FINANCE", "req-fin-approve-large"),
      payload: { comment: "财务复核通过" },
    });
    expect(finLargeOk.statusCode).toBe(200);
    expect(finLargeOk.json<{ data: { status: string; decidedBy: string } }>().data).toMatchObject({
      status: "APPROVED",
      decidedBy: "fin_carol",
    });
  });

  it("全链路审计日志串联 x-request-id 与 before/after 快照，脱敏敏感字段，并能检测哈希链篡改", async () => {
    const app = await createTestApp();
    activeApps.push(app);

    const createRes = await app.inject({
      method: "POST",
      url: "/api/orders",
      headers: actorHeaders("emp_alice", "EMPLOYEE", "req-chain-01"),
      payload: { title: "采购企业软件授权", totalCents: 900000 },
    });
    const orderId = createRes.json<{ data: { id: string } }>().data.id;

    await app.inject({
      method: "POST",
      url: `/api/orders/${orderId}/reject`,
      headers: actorHeaders("mgr_bob", "MANAGER", "req-chain-02"),
      payload: { comment: "请补充三家报价单" },
    });

    const auditService = app.get(AuditService);
    // 验证顶层、嵌套对象与数组内的递归敏感字段脱敏，以及外部修改源对象不会破坏深冻结快照
    const mutableNestedMeta = { note: "ok", apiToken: "tok-nested-999" };
    const sanitizedEntry = auditService.record({
      requestId: "req-chain-03",
      actorId: "adm_sec",
      actorRole: "ADMIN",
      action: "ORDER_CREATED",
      resourceType: "ORDER",
      resourceId: orderId,
      outcome: "SUCCESS",
      afterSnapshot: {
        title: "脱敏测试",
        passwordHash: "secret-123",
        meta: mutableNestedMeta,
        headers: [{ authorization: "Bearer raw-jwt" }],
      },
    });
    mutableNestedMeta.note = "mutated-outside";
    expect(sanitizedEntry.afterSnapshot?.["passwordHash"]).toBe("[REDACTED]");
    expect((sanitizedEntry.afterSnapshot?.["meta"] as Record<string, unknown>)["apiToken"]).toBe("[REDACTED]");
    expect((sanitizedEntry.afterSnapshot?.["meta"] as Record<string, unknown>)["note"]).toBe("ok");
    expect(
      ((sanitizedEntry.afterSnapshot?.["headers"] as Array<Record<string, unknown>>)[0] ?? {})["authorization"],
    ).toBe("[REDACTED]");

    const auditRes = await app.inject({
      method: "GET",
      url: "/api/audit-logs",
      headers: actorHeaders("adm_sec", "ADMIN"),
    });
    expect(auditRes.statusCode).toBe(200);
    const { items, chainVerification } = auditRes.json<{
      data: {
        items: AuditLogEntry[];
        chainVerification: { valid: boolean; totalEntries: number };
      };
    }>().data;

    expect(items).toHaveLength(3);
    expect(chainVerification).toEqual({ valid: true, totalEntries: 3 });
    expect(items[1]?.requestId).toBe("req-chain-02");
    expect(items[1]?.beforeSnapshot?.["status"]).toBe("PENDING_APPROVAL");
    expect(items[1]?.afterSnapshot?.["status"]).toBe("REJECTED");

    // 模拟数据库历史审计快照被事后篡改，验证 verifyChain 能精确抓出第 2 条断裂
    const tampered = items.map((entry) =>
      entry.seq === 2
        ? { ...entry, afterSnapshot: { ...entry.afterSnapshot, status: "APPROVED" } }
        : entry,
    );
    expect(auditService.verifyChain(tampered)).toEqual({
      valid: false,
      totalEntries: 3,
      brokenAtSeq: 2,
    });
  });
});
