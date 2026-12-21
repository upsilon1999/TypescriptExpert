import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES } from "@ts-expert/p5-shared-contracts";
import { TaskCatalogService } from "./task-catalog.service.js";
import { runWithTenantContext, type TenantRequestContext } from "./tenant/tenant-context.js";

const ACME_OWNER: TenantRequestContext = {
  workspaceSlug: "acme-eng",
  userId: "u-lin",
  displayName: "lin-wei",
  role: "owner",
};

const ALPHA_MEMBER: TenantRequestContext = {
  workspaceSlug: "team-alpha",
  userId: "u-alice",
  displayName: "alice",
  role: "member",
};

const BETA_MEMBER: TenantRequestContext = {
  workspaceSlug: "team-beta",
  userId: "u-bob",
  displayName: "bob",
  role: "member",
};

describe("@ts-expert/p5-api TaskCatalogService", () => {
  it("应使用共享契约校验入参并在可信租户上下文中生成标准 TaskDto", () => {
    const service = new TaskCatalogService();
    const res = runWithTenantContext(ACME_OWNER, () =>
      service.createTask(
        {
          workspaceSlug: "acme-eng",
          title: "搭建 pnpm Monorepo 共享契约包",
          priority: "high",
          assigneeName: "lin-wei",
        },
        "2026-12-20T12:00:00.000Z",
      ),
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.id).toBe("TF-0001");
      expect(res.data.status).toBe("todo");
      expect(res.data.blockedReason).toBeNull();
      expect(res.data.completedAt).toBeNull();
      expect(res.data.version).toBe(1);
    }
    expect(runWithTenantContext(ACME_OWNER, () => service.listCurrentWorkspaceTasks())).toHaveLength(1);
    expect(service.getHealthSummary().taskCount).toBe(1);
  });

  it("应对非法入参或契约外字段返回统一 ProblemDetails 与错误码", () => {
    const service = new TaskCatalogService();
    const res = runWithTenantContext(ACME_OWNER, () =>
      service.createTask({
        workspaceSlug: "INVALID SLUG!",
        title: "a",
        priority: "urgent",
        assigneeName: "lin-wei",
        status: "done",
      }),
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.problem.status).toBe(400);
      expect(res.problem.code).toBe(TEAMFLOW_ERROR_CODES.VALIDATION_FAILED);
    }
  });

  it("不同工作区上下文列出工单时不应混入其他工作区数据", () => {
    const service = new TaskCatalogService();
    runWithTenantContext(ALPHA_MEMBER, () =>
      service.createTask(
        {
          workspaceSlug: "team-alpha",
          title: "Alpha 专属任务",
          priority: "medium",
          assigneeName: "alice",
        },
        "2026-12-20T12:00:00.000Z",
      ),
    );
    runWithTenantContext(BETA_MEMBER, () =>
      service.createTask(
        {
          workspaceSlug: "team-beta",
          title: "Beta 专属任务",
          priority: "low",
          assigneeName: "bob",
        },
        "2026-12-20T12:01:00.000Z",
      ),
    );

    expect(
      runWithTenantContext(ALPHA_MEMBER, () => service.listCurrentWorkspaceTasks().map((t) => t.title)),
    ).toEqual(["Alpha 专属任务"]);
    expect(
      runWithTenantContext(BETA_MEMBER, () => service.listCurrentWorkspaceTasks().map((t) => t.title)),
    ).toEqual(["Beta 专属任务"]);
  });

  it("应通过应用服务驱动领域实体流转并将 404/409/422 错误统一转为 ProblemDetails", () => {
    const service = new TaskCatalogService();
    runWithTenantContext(ACME_OWNER, () => {
      const created = service.createTask(
        {
          workspaceSlug: "acme-eng",
          title: "实现工单状态机",
          priority: "urgent",
          assigneeName: "lin-wei",
        },
        "2026-12-21T08:00:00.000Z",
      );
      expect(created.ok).toBe(true);

      // 1) 404 不存在
      const notFound = service.transitionTask("TF-9999", { action: "START_WORK" });
      expect(notFound.ok).toBe(false);
      if (!notFound.ok) {
        expect(notFound.problem.status).toBe(404);
        expect(notFound.problem.code).toBe(TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND);
      }

      // 2) 409 非法跳转（todo 直接 COMPLETE）
      const illegal = service.transitionTask("TF-0001", { action: "COMPLETE" }, "2026-12-21T08:10:00.000Z");
      expect(illegal.ok).toBe(false);
      if (!illegal.ok) {
        expect(illegal.problem.status).toBe(409);
        expect(illegal.problem.code).toBe(TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION);
      }

      // 3) 合法推进到 in_progress 后，422 拦截空白阻塞原因
      const started = service.transitionTask("TF-0001", { action: "START_WORK" }, "2026-12-21T08:20:00.000Z");
      expect(started.ok).toBe(true);
      if (started.ok) {
        expect(started.data.task.status).toBe("in_progress");
        expect(started.data.events).toHaveLength(1);
      }

      const badBlock = service.transitionTask(
        "TF-0001",
        { action: "BLOCK", reason: "  " },
        "2026-12-21T08:30:00.000Z",
      );
      expect(badBlock.ok).toBe(false);
      if (!badBlock.ok) {
        expect(badBlock.problem.status).toBe(422);
        expect(badBlock.problem.code).toBe(TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION);
      }
      expect(service.getTaskById("TF-0001")?.status).toBe("in_progress");
    });
  });
});
