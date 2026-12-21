import { describe, expect, it } from "vitest";
import {
  formatTaskEtag,
  parseSseTaskEvents,
  TaskDtoSchema,
  TEAMFLOW_ERROR_CODES,
} from "@ts-expert/p5-shared-contracts";
import { TeamflowHttpRouter } from "../openapi/teamflow-http-router.js";
import { TaskSseBroker } from "../realtime/task-sse-broker.js";
import { TaskCatalogService } from "../task-catalog.service.js";
import { runWithTenantContext } from "../tenant/tenant-context.js";
import { TenantScopedTaskRepository } from "../tenant/tenant-scoped-task-repository.js";
import { WorkspaceMembershipService } from "../tenant/workspace-membership.service.js";
import { IdempotencyStore } from "./idempotency-store.js";

function createTestEnv() {
  const membership = new WorkspaceMembershipService();
  membership.registerWorkspace("acme-eng", "Acme Engineering", {
    userId: "u-alice",
    email: "alice@acme.com",
    displayName: "Alice",
  });
  const aliceCtx = membership.resolveTenantContext("u-alice", "acme-eng");
  if (!aliceCtx.ok) throw new Error("failed to resolve alice context");
  const invite = runWithTenantContext(aliceCtx.data, () =>
    membership.inviteMember(
      { email: "bob@acme.com", role: "member" },
      "2026-12-21T10:00:00.000Z",
    ),
  );
  if (!invite.ok) throw new Error("failed to seed invite");
  membership.acceptInvite(
    invite.data.token,
    { userId: "u-bob", email: "bob@acme.com", displayName: "Bob" },
    "2026-12-21T10:01:00.000Z",
  );
  membership.registerWorkspace("beta-labs", "Beta Labs", {
    userId: "u-carol",
    email: "carol@beta.com",
    displayName: "Carol",
  });

  const broker = new TaskSseBroker();
  const idempotencyStore = new IdempotencyStore(60_000);
  const taskService = new TaskCatalogService(new TenantScopedTaskRepository(), broker);
  const router = new TeamflowHttpRouter(taskService, membership, idempotencyStore, broker);
  return { router, broker, idempotencyStore };
}

describe("P5 并发控制：Idempotency-Key 幂等、乐观锁与多租户 SSE 实时同步", () => {
  it("POST /api/v1/tasks 同键同参重放同一工单，同键异参返回 422，跨租户与 TTL 过期互不冲突", () => {
    const { router } = createTestEnv();
    const payload = {
      workspaceSlug: "acme-eng",
      title: "修复支付幂等回调",
      priority: "urgent",
      assigneeName: "Alice",
    };

    const first = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "Idempotency-Key": "idem-create-01" },
      body: payload,
      nowMs: 1_000,
    });
    expect(first.status).toBe(201);
    expect(first.headers.etag).toBe(formatTaskEtag(1));
    expect(first.headers["x-idempotent-replayed"]).toBeUndefined();

    // 弱网重试：键顺序不同但语义相同的 JSON 也应精准命中重放
    const retry = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "idempotency-key": "idem-create-01" },
      body: {
        assigneeName: "Alice",
        priority: "urgent",
        title: "修复支付幂等回调",
        workspaceSlug: "acme-eng",
      },
      nowMs: 5_000,
    });
    expect(retry.status).toBe(201);
    expect(retry.headers["x-idempotent-replayed"]).toBe("true");
    expect(TaskDtoSchema.parse(retry.body).id).toBe(TaskDtoSchema.parse(first.body).id);

    // 同键异参 -> 422
    const mismatch = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "Idempotency-Key": "idem-create-01" },
      body: { ...payload, title: "完全不同的工单" },
      nowMs: 6_000,
    });
    expect(mismatch.status).toBe(422);
    expect((mismatch.body as { code: string }).code).toBe(
      TEAMFLOW_ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT,
    );

    // 不同租户复用同一幂等键互不干扰
    const betaCreate = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-carol",
      workspaceSlug: "beta-labs",
      headers: { "Idempotency-Key": "idem-create-01" },
      body: { ...payload, workspaceSlug: "beta-labs", assigneeName: "Carol" },
      nowMs: 6_000,
    });
    expect(betaCreate.status).toBe(201);
    expect(betaCreate.headers["x-idempotent-replayed"]).toBeUndefined();

    // TTL 过期后同键可作为全新请求执行
    const afterTtl = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "Idempotency-Key": "idem-create-01" },
      body: payload,
      nowMs: 70_000,
    });
    expect(afterTtl.status).toBe(201);
    expect(afterTtl.headers["x-idempotent-replayed"]).toBeUndefined();
    expect(TaskDtoSchema.parse(afterTtl.body).id).not.toBe(TaskDtoSchema.parse(first.body).id);
  });

  it("在途并发同键返回 409 TEAMFLOW_IDEMPOTENCY_IN_PROGRESS", () => {
    const { router, idempotencyStore } = createTestEnv();
    const payload = {
      workspaceSlug: "acme-eng",
      title: "并发导入工单",
      priority: "medium",
      assigneeName: "Alice",
    };

    // 模拟请求 A 已占坑但尚未完成
    idempotencyStore.begin(
      {
        workspaceSlug: "acme-eng",
        method: "POST",
        path: "/api/v1/tasks",
        key: "idem-inflight-99",
      },
      payload,
      10_000,
    );

    const concurrent = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "Idempotency-Key": "idem-inflight-99" },
      body: payload,
      nowMs: 10_500,
    });
    expect(concurrent.status).toBe(409);
    expect((concurrent.body as { code: string }).code).toBe(
      TEAMFLOW_ERROR_CODES.IDEMPOTENCY_IN_PROGRESS,
    );
  });

  it("乐观锁 If-Match 拦截过期版本并发流转并返回 409 VERSION_CONFLICT", () => {
    const { router } = createTestEnv();
    const created = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      body: {
        workspaceSlug: "acme-eng",
        title: "设计并发冲突弹窗",
        priority: "high",
        assigneeName: "Alice",
      },
    });
    const task = TaskDtoSchema.parse(created.body);

    // Alice 携带 If-Match: "v1" 成功流转到 in_progress (v2)
    const aliceMove = router.handle({
      method: "POST",
      path: `/api/v1/tasks/${task.id}/transitions`,
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "If-Match": '"v1"' },
      body: { action: "START_WORK" },
    });
    expect(aliceMove.status).toBe(200);
    expect(aliceMove.headers.etag).toBe('"v2"');

    // Bob 仍拿着过期版本 If-Match: "v1" 尝试操作 -> 触发 409 VERSION_CONFLICT
    const bobStale = router.handle({
      method: "POST",
      path: `/api/v1/tasks/${task.id}/transitions`,
      actorUserId: "u-bob",
      workspaceSlug: "acme-eng",
      headers: { "If-Match": '"v1"' },
      body: { action: "START_WORK" },
    });
    expect(bobStale.status).toBe(409);
    expect((bobStale.body as { code: string }).code).toBe(TEAMFLOW_ERROR_CODES.VERSION_CONFLICT);
  });

  it("GET /api/v1/events/tasks 严格按租户隔离并支持 Last-Event-ID 断线补发", () => {
    const { router } = createTestEnv();
    const created = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      body: {
        workspaceSlug: "acme-eng",
        title: "实时看板测试工单",
        priority: "medium",
        assigneeName: "Alice",
      },
      nowIso: "2026-12-21T10:00:00.000Z",
    });
    const task = TaskDtoSchema.parse(created.body);

    router.handle({
      method: "POST",
      path: `/api/v1/tasks/${task.id}/transitions`,
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      body: { action: "START_WORK", expectedVersion: 1 },
      nowIso: "2026-12-21T10:01:00.000Z",
    });

    // Acme 首次拉取应拿到事件 1 (task.created) 和 2 (task.transitioned)
    const acmeFull = router.handle({
      method: "GET",
      path: "/api/v1/events/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
    });
    expect(acmeFull.status).toBe(200);
    expect(acmeFull.headers["content-type"]).toContain("text/event-stream");
    const fullEvents = parseSseTaskEvents(String(acmeFull.body));
    expect(fullEvents.map((e) => `${e.id}:${e.event}`)).toEqual([
      "1:task.created",
      "2:task.transitioned",
    ]);

    // Acme 携带 Last-Event-ID: 1 重连 -> 仅补发事件 2
    const acmeReplay = router.handle({
      method: "GET",
      path: "/api/v1/events/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      headers: { "Last-Event-ID": "1" },
    });
    const replayEvents = parseSseTaskEvents(String(acmeReplay.body));
    expect(replayEvents.map((e) => e.id)).toEqual(["2"]);
    expect(replayEvents[0]?.data.task.status).toBe("in_progress");

    // Beta 租户订阅同一端点 -> 0 条事件（绝对不跨租户泄露）
    const betaStream = router.handle({
      method: "GET",
      path: "/api/v1/events/tasks",
      actorUserId: "u-carol",
      workspaceSlug: "beta-labs",
    });
    expect(betaStream.status).toBe(200);
    expect(parseSseTaskEvents(String(betaStream.body))).toHaveLength(0);
  });
});
