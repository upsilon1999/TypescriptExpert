import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES } from "@ts-expert/p5-shared-contracts";
import { TaskCatalogService } from "./task-catalog.service.js";

describe("@ts-expert/p5-api TaskCatalogService", () => {
  it("应使用共享契约校验入参并生成标准 TaskDto", () => {
    const service = new TaskCatalogService();
    const res = service.createTask(
      {
        workspaceSlug: "acme-eng",
        title: "搭建 pnpm Monorepo 共享契约包",
        priority: "high",
        assigneeName: "lin-wei",
      },
      "2026-12-20T12:00:00.000Z",
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.id).toBe("TF-0001");
      expect(res.data.status).toBe("todo");
      expect(res.data.version).toBe(1);
    }
    expect(service.listTasksByWorkspace("acme-eng")).toHaveLength(1);
    expect(service.getHealthSummary().taskCount).toBe(1);
  });

  it("应对非法入参或契约外字段返回统一 ProblemDetails 与错误码", () => {
    const service = new TaskCatalogService();
    const res = service.createTask({
      workspaceSlug: "INVALID SLUG!",
      title: "a",
      priority: "urgent",
      assigneeName: "lin-wei",
      status: "done",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.problem.status).toBe(400);
      expect(res.problem.code).toBe(TEAMFLOW_ERROR_CODES.VALIDATION_FAILED);
    }
  });

  it("按 workspaceSlug 筛选时不应混入其他工作区的工单", () => {
    const service = new TaskCatalogService();
    service.createTask(
      {
        workspaceSlug: "team-alpha",
        title: "Alpha 专属任务",
        priority: "medium",
        assigneeName: "alice",
      },
      "2026-12-20T12:00:00.000Z",
    );
    service.createTask(
      {
        workspaceSlug: "team-beta",
        title: "Beta 专属任务",
        priority: "low",
        assigneeName: "bob",
      },
      "2026-12-20T12:01:00.000Z",
    );

    expect(service.listTasksByWorkspace("team-alpha").map((t) => t.title)).toEqual(["Alpha 专属任务"]);
    expect(service.listTasksByWorkspace("team-beta").map((t) => t.title)).toEqual(["Beta 专属任务"]);
  });
});
