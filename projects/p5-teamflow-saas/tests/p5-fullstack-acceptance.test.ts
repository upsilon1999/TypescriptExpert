import { describe, expect, it } from "vitest";
import {
  TaskStatusSchema,
  TEAMFLOW_ERROR_CODES,
  type TaskDto,
} from "../packages/shared-contracts/src/index.js";
import {
  runWithTenantContext,
  TaskCatalogService,
  TaskSseBroker,
  TeamflowHttpRouter,
  TenantScopedTaskRepository,
  WorkspaceMembershipService,
} from "../apps/api/src/index.js";
import {
  assertSdkInSyncWithOpenApi,
  buildKanbanBoardView,
  buildPermissionsSettingsView,
  buildTaskDetailDrawerView,
  buildVirtualListView,
  createTeamflowApiClient,
  evaluateWorkbenchBundleBudget,
  evaluateWorkbenchRoute,
  parseWorkbenchSearchParams,
  TaskBoardRealtimeSync,
  type SdkHttpRequest,
  type SdkHttpResponse,
} from "../apps/web/src/index.js";

/**
 * P5 旗舰全栈项目（TeamFlow SaaS）正式结项端到端验收套件
 * 串联 L32–L37 全部核心能力：Monorepo 三包契约、6 态 FSM、多租户隔离、
 * OpenAPI 强类型 SDK、Idempotency-Key 幂等、If-Match 乐观锁、SSE 断线补发，
 * 以及 L37 前端工作台权限路由、URL 筛选真相源、万级虚拟列表与四大视图。
 */
describe("P5 TeamFlow SaaS 全栈结项验收（L32–L37 端到端闭环）", () => {
  it("端到端跑通多租户协同、幂等/乐观锁/SSE 同步与四大前端工作台视图", async () => {
    // 1. 契约防漂移门禁（L35）与首屏分包预算（L37）
    expect(assertSdkInSyncWithOpenApi().inSync).toBe(true);
    expect(evaluateWorkbenchBundleBudget(250).withinBudget).toBe(true);

    // 2. 初始化多租户后端（L33 + L34 + L36）
    const membership = new WorkspaceMembershipService();
    membership.registerWorkspace("acme-eng", "Acme Engineering", {
      userId: "u-alice",
      email: "alice@acme.com",
      displayName: "Alice",
    });

    const aliceCtx = membership.resolveTenantContext("u-alice", "acme-eng");
    expect(aliceCtx.ok).toBe(true);
    if (!aliceCtx.ok) return;

    const inviteRes = runWithTenantContext(aliceCtx.data, () =>
      membership.inviteMember({ email: "bob@acme.com", role: "member" }),
    );
    expect(inviteRes.ok).toBe(true);
    if (!inviteRes.ok) return;

    const acceptRes = membership.acceptInvite(inviteRes.data.token, {
      userId: "u-bob",
      email: "bob@acme.com",
      displayName: "Bob",
    });
    expect(acceptRes.ok).toBe(true);

    membership.registerWorkspace("beta-labs", "Beta Labs", {
      userId: "u-carol",
      email: "carol@beta.com",
      displayName: "Carol",
    });

    const sseBroker = new TaskSseBroker();
    const router = new TeamflowHttpRouter(
      new TaskCatalogService(new TenantScopedTaskRepository(), sseBroker),
      membership,
      undefined,
      sseBroker,
    );

    // 桥接前端强类型 SDK 与后端路由器（零端口确定性全栈通道）
    const makeClient = (actorUserId: string, workspaceSlug: string) =>
      createTeamflowApiClient(async (req: SdkHttpRequest): Promise<SdkHttpResponse> => {
        const res = router.handle({
          method: req.method,
          path: req.path,
          actorUserId,
          workspaceSlug,
          ...(req.body !== undefined ? { body: req.body } : {}),
          ...(req.headers !== undefined ? { headers: req.headers } : {}),
        });
        return { status: res.status, body: res.body, headers: res.headers };
      });

    const aliceClient = makeClient("u-alice", "acme-eng");
    const carolClient = makeClient("u-carol", "beta-labs");

    // 3. 验证幂等创建（弱网重发返回同一工单，同键异参返回 422）
    const firstCreate = await aliceClient.request("POST", "/api/v1/tasks", {
      body: {
        workspaceSlug: "acme-eng",
        title: "排查支付网关超时",
        priority: "urgent",
        assigneeName: "Bob",
      },
      headers: { "Idempotency-Key": "idem-create-001" },
    });
    expect(firstCreate.ok).toBe(true);
    if (!firstCreate.ok) return;
    const taskV1 = firstCreate.data;
    expect(taskV1.version).toBe(1);

    const retryCreate = await aliceClient.request("POST", "/api/v1/tasks", {
      body: {
        workspaceSlug: "acme-eng",
        title: "排查支付网关超时",
        priority: "urgent",
        assigneeName: "Bob",
      },
      headers: { "Idempotency-Key": "idem-create-001" },
    });
    expect(retryCreate.ok).toBe(true);
    if (retryCreate.ok) {
      expect(retryCreate.data.id).toBe(taskV1.id);
    }

    const tamperedCreate = await aliceClient.request("POST", "/api/v1/tasks", {
      body: {
        workspaceSlug: "acme-eng",
        title: "篡改后的标题",
        priority: "low",
        assigneeName: "Bob",
      },
      headers: { "Idempotency-Key": "idem-create-001" },
    });
    expect(tamperedCreate.ok).toBe(false);
    if (!tamperedCreate.ok) {
      expect(tamperedCreate.status).toBe(422);
      expect(tamperedCreate.problem.code).toBe(TEAMFLOW_ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT);
    }

    // 4. 跨租户隐蔽式 404 隔离（Beta Labs 无法对 Acme 工单发起流转，且列表不可见）
    const betaList = await carolClient.request("GET", "/api/v1/tasks");
    expect(betaList.ok).toBe(true);
    if (betaList.ok) {
      expect(betaList.data.items).toHaveLength(0);
    }
    const crossTenantMove = await carolClient.request("POST", "/api/v1/tasks/{taskId}/transitions", {
      params: { taskId: taskV1.id },
      body: { action: "START_WORK" },
    });
    expect(crossTenantMove.ok).toBe(false);
    if (!crossTenantMove.ok) {
      expect(crossTenantMove.status).toBe(404);
    }

    // 5. FSM 流转 + If-Match 乐观锁冲突（409 VERSION_CONFLICT）
    const moved = await aliceClient.request("POST", "/api/v1/tasks/{taskId}/transitions", {
      params: { taskId: taskV1.id },
      body: { action: "START_WORK" },
      headers: { "If-Match": '"v1"' },
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.data.task.status).toBe("in_progress");
    expect(moved.data.task.version).toBe(2);

    const staleUpdate = await aliceClient.request("POST", "/api/v1/tasks/{taskId}/transitions", {
      params: { taskId: taskV1.id },
      body: { action: "SUBMIT_REVIEW" },
      headers: { "If-Match": '"v1"' },
    });
    expect(staleUpdate.ok).toBe(false);
    if (staleUpdate.ok) return;
    expect(staleUpdate.status).toBe(409);
    expect(staleUpdate.problem.code).toBe(TEAMFLOW_ERROR_CODES.VERSION_CONFLICT);

    // 6. 多租户 SSE 断线补发（Last-Event-ID）同步至前端看板
    const sseReplay = router.handle({
      method: "GET",
      path: "/api/v1/events/tasks",
      actorUserId: "u-bob",
      workspaceSlug: "acme-eng",
      headers: { "Last-Event-ID": "1" },
    });
    expect(sseReplay.status).toBe(200);

    const boardSync = new TaskBoardRealtimeSync([taskV1]);
    expect(boardSync.ingestSseChunk(String(sseReplay.body))).toBe(1);
    const syncedTasks = boardSync.getTasks();
    expect(syncedTasks[0]?.version).toBe(2);
    expect(syncedTasks[0]?.status).toBe("in_progress");

    // Beta Labs 订阅 SSE 收不到 Acme 的任何事件
    const betaSse = router.handle({
      method: "GET",
      path: "/api/v1/events/tasks",
      actorUserId: "u-carol",
      workspaceSlug: "beta-labs",
    });
    expect(String(betaSse.body)).not.toContain(taskV1.id);

    // 7. L37 前端工作台四大视图验收
    // 7a) 权限路由守卫：member 被拦在权限配置页（403），owner 放行
    expect(evaluateWorkbenchRoute("/w/acme-eng/settings/permissions", "member")).toMatchObject({
      allowed: false,
      statusCode: 403,
    });
    expect(evaluateWorkbenchRoute("/w/acme-eng/settings/permissions", "owner")).toMatchObject({
      allowed: true,
      routeId: "permissions",
      lazy: true,
    });

    // 7b) URL 筛选真相源 + 看板视图 + 详情抽屉深链接（含 409 冲突横幅）
    const urlFilter = parseWorkbenchSearchParams(`?status=in_progress&q=支付&taskId=${taskV1.id}`);
    const kanban = buildKanbanBoardView(syncedTasks, urlFilter, "member");
    expect(kanban.totalMatched).toBe(1);
    expect(kanban.columns).toHaveLength(TaskStatusSchema.options.length);

    const drawer = buildTaskDetailDrawerView(
      syncedTasks,
      urlFilter,
      "member",
      staleUpdate.problem,
    );
    expect(drawer.isOpen).toBe(true);
    if (drawer.isOpen && drawer.found) {
      expect(drawer.etag).toBe('"v2"');
      expect(drawer.conflictBanner?.recommendedAction).toBe("REFRESH_AND_RETRY");
    }

    // 7c) 虚拟列表视图：10,000 条工单仅挂载 O(1) 行
    const massiveTasks: TaskDto[] = Array.from({ length: 10_000 }, (_, i) => ({
      ...syncedTasks[0]!,
      id: `TF-${String(i + 1).padStart(4, "0")}`,
      title: `批量工单 #${i + 1}`,
    }));
    const virtualList = buildVirtualListView(
      massiveTasks,
      parseWorkbenchSearchParams(""),
      "member",
      { itemHeightPx: 56, viewportHeightPx: 560, scrollTopPx: 112_000, overscan: 3 },
    );
    expect(virtualList.totalMatched).toBe(10_000);
    expect(virtualList.visibleRows).toHaveLength(16);

    // 7d) 权限配置工作台：唯一 owner 锁定防降级，member 可调角色
    const members = runWithTenantContext(aliceCtx.data, () =>
      membership.listCurrentWorkspaceMembers(),
    );
    const permView = buildPermissionsSettingsView("acme-eng", "owner", members);
    expect(permView.allowed).toBe(true);
    if (permView.allowed) {
      const aliceRow = permView.members.find((m) => m.userId === "u-alice");
      const bobRow = permView.members.find((m) => m.userId === "u-bob");
      expect(aliceRow?.canChangeRole).toBe(false);
      expect(bobRow?.canChangeRole).toBe(true);
    }
  });
});
