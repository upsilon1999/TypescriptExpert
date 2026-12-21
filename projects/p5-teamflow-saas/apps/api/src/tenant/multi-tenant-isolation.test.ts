import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES } from "@ts-expert/p5-shared-contracts";
import { TaskCatalogService } from "../task-catalog.service.js";
import {
  POSTGRES_RLS_POLICY_SQL,
  runPrismaTenantQueryHook,
} from "./prisma-tenant-extension.template.js";
import { runWithTenantContext, TenantContextError } from "./tenant-context.js";
import { WorkspaceMembershipService } from "./workspace-membership.service.js";

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("@ts-expert/p5-api 多租户数据隔离与工作区成员体系", () => {
  it("应通过 Fail-Closed 拦截无上下文裸调用，并在并发异步调用下零串味", async () => {
    const service = new TaskCatalogService();
    const membership = new WorkspaceMembershipService();
    membership.registerWorkspace(
      "acme-eng",
      "Acme 研发中心",
      { userId: "u-alice", email: "alice@acme.com", displayName: "Alice" },
      "2026-12-21T09:00:00.000Z",
    );
    membership.registerWorkspace(
      "beta-labs",
      "Beta 创新实验室",
      { userId: "u-bob", email: "bob@beta.com", displayName: "Bob" },
      "2026-12-21T09:00:00.000Z",
    );

    // 无上下文裸查必须立即抛错熔断
    expect(() => service.listCurrentWorkspaceTasks()).toThrow(TenantContextError);

    const acmeCtxRes = membership.resolveTenantContext("u-alice", "acme-eng");
    const betaCtxRes = membership.resolveTenantContext("u-bob", "beta-labs");
    expect(acmeCtxRes.ok && betaCtxRes.ok).toBe(true);
    if (!acmeCtxRes.ok || !betaCtxRes.ok) return;

    runWithTenantContext(acmeCtxRes.data, () =>
      service.createTask({
        workspaceSlug: "acme-eng",
        title: "Acme 机密架构升级",
        priority: "urgent",
        assigneeName: "Alice",
      }),
    );
    runWithTenantContext(betaCtxRes.data, () =>
      service.createTask({
        workspaceSlug: "beta-labs",
        title: "Beta 机密算法实验",
        priority: "high",
        assigneeName: "Bob",
      }),
    );

    // 模拟高并发异步 I/O 交错执行，确认 AsyncLocalStorage 零串味
    const [acmeList, betaList] = await Promise.all([
      runWithTenantContext(acmeCtxRes.data, async () => {
        await delay(25);
        return service.listCurrentWorkspaceTasks();
      }),
      runWithTenantContext(betaCtxRes.data, async () => {
        await delay(5);
        return service.listCurrentWorkspaceTasks();
      }),
    ]);

    expect(acmeList.map((t) => t.title)).toEqual(["Acme 机密架构升级"]);
    expect(betaList.map((t) => t.title)).toEqual(["Beta 机密算法实验"]);
  });

  it("应拦截跨公司伪造 workspaceSlug 写入，并对跨租户读取/流转返回隐蔽 404", () => {
    const service = new TaskCatalogService();
    const acmeCtx = {
      workspaceSlug: "acme-eng",
      userId: "u-alice",
      displayName: "Alice",
      role: "owner" as const,
    };
    const betaCtx = {
      workspaceSlug: "beta-labs",
      userId: "u-bob",
      displayName: "Bob",
      role: "owner" as const,
    };

    // 1. Beta 尝试在请求体里伪造 workspaceSlug = "acme-eng" 写脏数据 -> 403 拦截
    const spoofedWrite = runWithTenantContext(betaCtx, () =>
      service.createTask({
        workspaceSlug: "acme-eng",
        title: "恶意跨租户投毒工单",
        priority: "urgent",
        assigneeName: "Bob",
      }),
    );
    expect(spoofedWrite.ok).toBe(false);
    if (!spoofedWrite.ok) {
      expect(spoofedWrite.problem.status).toBe(403);
      expect(spoofedWrite.problem.code).toBe(TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED);
    }

    // 2. Acme 合法创建 TF-0001 后，Beta 尝试按 ID 读取或流转 -> 隐蔽 404（绝不暴露 403 存在性）
    const created = runWithTenantContext(acmeCtx, () =>
      service.createTask({
        workspaceSlug: "acme-eng",
        title: "Acme 核心数据表",
        priority: "high",
        assigneeName: "Alice",
      }),
    );
    expect(created.ok).toBe(true);

    const crossRead = runWithTenantContext(betaCtx, () => service.getTaskById("TF-0001"));
    expect(crossRead).toBeUndefined();

    const crossTransition = runWithTenantContext(betaCtx, () =>
      service.transitionTask("TF-0001", { action: "START_WORK" }),
    );
    expect(crossTransition.ok).toBe(false);
    if (!crossTransition.ok) {
      expect(crossTransition.problem.status).toBe(404);
      expect(crossTransition.problem.code).toBe(TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND);
    }
  });

  it("应完整支持邀请、跨工作区角色切换权限收紧与最后一位 owner 保护", () => {
    const membership = new WorkspaceMembershipService();
    const service = new TaskCatalogService();

    membership.registerWorkspace("acme-eng", "Acme 研发", {
      userId: "u-alice",
      email: "alice@acme.com",
      displayName: "Alice",
    });
    membership.registerWorkspace("beta-labs", "Beta 实验室", {
      userId: "u-bob",
      email: "bob@beta.com",
      displayName: "Bob",
    });

    const bobBeta = membership.resolveTenantContext("u-bob", "beta-labs");
    expect(bobBeta.ok).toBe(true);
    if (!bobBeta.ok) return;

    // Bob 邀请 Alice 以 viewer 身份加入 beta-labs
    const inviteRes = runWithTenantContext(bobBeta.data, () =>
      membership.inviteMember({ email: "alice@acme.com", role: "viewer" }),
    );
    expect(inviteRes.ok).toBe(true);
    if (!inviteRes.ok) return;

    const accepted = membership.acceptInvite(inviteRes.data.token, {
      userId: "u-alice",
      email: "alice@acme.com",
      displayName: "Alice",
    });
    expect(accepted.ok).toBe(true);

    // 同一用户 Alice 切换到 beta-labs 后角色变为 viewer，禁止创建工单（403）
    const aliceBeta = membership.resolveTenantContext("u-alice", "beta-labs");
    expect(aliceBeta.ok).toBe(true);
    if (!aliceBeta.ok) return;

    const viewerCreate = runWithTenantContext(aliceBeta.data, () =>
      service.createTask({
        workspaceSlug: "beta-labs",
        title: "只读成员尝试建单",
        priority: "low",
        assigneeName: "Alice",
      }),
    );
    expect(viewerCreate.ok).toBe(false);
    if (!viewerCreate.ok) {
      expect(viewerCreate.problem.status).toBe(403);
      expect(viewerCreate.problem.code).toBe(TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE);
    }

    // Bob 试图把自己（唯一 owner）降级为 member -> 422 拦截
    const demoteLastOwner = runWithTenantContext(bobBeta.data, () =>
      membership.updateMemberRole({ targetUserId: "u-bob", nextRole: "member" }),
    );
    expect(demoteLastOwner.ok).toBe(false);
    if (!demoteLastOwner.ok) {
      expect(demoteLastOwner.problem.status).toBe(422);
      expect(demoteLastOwner.problem.code).toBe(TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION);
    }

    // 边界回归：唯一 owner 接受一条低权限邀请也不得被静默降级（422 拦截）
    const selfInvite = runWithTenantContext(bobBeta.data, () =>
      membership.inviteMember({ email: "bob@beta.com", role: "member" }),
    );
    expect(selfInvite.ok).toBe(true);
    if (!selfInvite.ok) return;
    const demoteViaInvite = membership.acceptInvite(selfInvite.data.token, {
      userId: "u-bob",
      email: "bob@beta.com",
      displayName: "Bob",
    });
    expect(demoteViaInvite.ok).toBe(false);
    if (!demoteViaInvite.ok) {
      expect(demoteViaInvite.problem.status).toBe(422);
      expect(demoteViaInvite.problem.code).toBe(TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION);
    }
  });

  it("Prisma Tenant Extension 模板应自动注入 workspaceSlug 并阻断裸 findUnique", async () => {
    const acmeCtx = {
      workspaceSlug: "acme-eng",
      userId: "u-alice",
      displayName: "Alice",
      role: "owner" as const,
    };

    let capturedWhere: Readonly<Record<string, unknown>> | undefined;
    await runWithTenantContext(acmeCtx, () =>
      runPrismaTenantQueryHook({
        model: "Task",
        operation: "findFirst",
        args: { where: { id: "TF-0001", workspaceSlug: "beta-labs" } },
        query: async (nextArgs) => {
          capturedWhere = nextArgs.where;
          return null;
        },
      }),
    );
    expect(capturedWhere).toEqual({ id: "TF-0001", workspaceSlug: "acme-eng" });

    await expect(
      runWithTenantContext(acmeCtx, () =>
        runPrismaTenantQueryHook({
          model: "Task",
          operation: "findUnique",
          args: { where: { id: "TF-0001" } },
          query: async () => null,
        }),
      ),
    ).rejects.toThrow("findUnique");

    await expect(
      runWithTenantContext(acmeCtx, () =>
        runPrismaTenantQueryHook({
          model: "Task",
          operation: "delete",
          args: { where: { id: "TF-0001" } },
          query: async () => null,
        }),
      ),
    ).rejects.toThrow("delete");

    expect(POSTGRES_RLS_POLICY_SQL).toContain("ENABLE ROW LEVEL SECURITY");
  });
});
