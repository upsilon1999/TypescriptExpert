import { describe, expect, it } from "vitest";
import {
  TEAMFLOW_ERROR_CODES,
  type ProblemDetails,
  type TaskDto,
  type WorkspaceSummary,
} from "@ts-expert/p5-shared-contracts";
import {
  formatProblemBanner,
  toTaskCardViewModel,
  toWorkspaceSwitcherViewModel,
} from "./task-view-model.js";

describe("@ts-expert/p5-web task-view-model", () => {
  it("应将共享 TaskDto 准确映射为前端卡片视图模型并自动派生合法操作按钮", () => {
    const dto: TaskDto = {
      id: "TF-0001",
      workspaceSlug: "acme-eng",
      title: "打通共享契约包",
      status: "in_review",
      priority: "urgent",
      assigneeName: "lin-wei",
      blockedReason: null,
      completedAt: null,
      version: 2,
      createdAt: "2026-12-20T12:00:00.000Z",
      updatedAt: "2026-12-20T12:30:00.000Z",
    };

    expect(toTaskCardViewModel(dto, "owner")).toEqual({
      id: "TF-0001",
      heading: "[TF-0001] 打通共享契约包",
      statusLabel: "评审中",
      priorityLabel: "紧急",
      assigneeDisplay: "@lin-wei",
      versionTag: "v2",
      blockedNotice: null,
      availableActions: [
        { action: "REQUEST_CHANGES", label: "打回修改" },
        { action: "BLOCK", label: "标记阻塞" },
        { action: "COMPLETE", label: "确认完成" },
      ],
    });
  });

  it("应根据共享错误码（含状态机与多租户权限错误）输出前端友好提示文案", () => {
    const conflictProblem: ProblemDetails = {
      type: "https://teamflow.example.com/errors/illegal-transition",
      title: "非法工单状态流转",
      status: 409,
      detail: "todo 不允许直接 COMPLETE",
      code: TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
    };
    const roleProblem: ProblemDetails = {
      type: "https://teamflow.example.com/errors/insufficient-role",
      title: "权限不足",
      status: 403,
      detail: "viewer 无法流转工单",
      code: TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
    };

    expect(formatProblemBanner(conflictProblem)).toContain("不允许执行此操作");
    expect(formatProblemBanner(conflictProblem)).toContain(TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION);
    expect(formatProblemBanner(conflictProblem, "en-US")).toContain("not allowed");
    expect(formatProblemBanner(roleProblem)).toContain("角色权限不足");
    expect(formatProblemBanner(roleProblem, "en-US")).toContain("does not permit");
  });

  it("阻塞态应展示阻塞原因横幅，归档终态应自动派生空操作按钮列表", () => {
    const blockedDto: TaskDto = {
      id: "TF-0002",
      workspaceSlug: "acme-eng",
      title: "检查阻塞态展示",
      status: "blocked",
      priority: "low",
      assigneeName: "chen-yu",
      blockedReason: "等待网关放行",
      completedAt: null,
      version: 3,
      createdAt: "2026-12-20T12:10:00.000Z",
      updatedAt: "2026-12-20T12:20:00.000Z",
    };

    const blockedVm = toTaskCardViewModel(blockedDto, "owner");
    expect(blockedVm.statusLabel).toBe("已阻塞");
    expect(blockedVm.blockedNotice).toBe("阻塞原因：等待网关放行");
    expect(blockedVm.availableActions.map((item) => item.action)).toEqual(["UNBLOCK", "ARCHIVE"]);

    const archivedVm = toTaskCardViewModel({ ...blockedDto, status: "archived", blockedReason: null }, "owner");
    expect(archivedVm.availableActions).toEqual([]);
  });

  it("应按当前工作区角色自动裁剪卡片操作按钮并生成工作区切换列表", () => {
    const blockedDto: TaskDto = {
      id: "TF-0003",
      workspaceSlug: "acme-eng",
      title: "验证多角色按钮裁剪",
      status: "blocked",
      priority: "medium",
      assigneeName: "alice",
      blockedReason: "等待依赖接口",
      completedAt: null,
      version: 1,
      createdAt: "2026-12-21T09:00:00.000Z",
      updatedAt: "2026-12-21T09:00:00.000Z",
    };

    // member 可解除阻塞，但无权归档；viewer（及省略 role 时的最小权限默认态）无权执行任何状态流转
    expect(toTaskCardViewModel(blockedDto, "member").availableActions.map((a) => a.action)).toEqual([
      "UNBLOCK",
    ]);
    expect(toTaskCardViewModel(blockedDto, "viewer").availableActions).toEqual([]);
    expect(toTaskCardViewModel(blockedDto).availableActions).toEqual([]);

    const workspaces: readonly WorkspaceSummary[] = [
      { slug: "acme-eng", name: "Acme 研发", role: "owner" },
      { slug: "beta-labs", name: "Beta 实验室", role: "viewer" },
    ];
    expect(toWorkspaceSwitcherViewModel(workspaces, "beta-labs")).toEqual([
      { slug: "acme-eng", label: "Acme 研发 (acme-eng)", roleLabel: "所有者", isActive: false },
      { slug: "beta-labs", label: "Beta 实验室 (beta-labs)", roleLabel: "只读访客", isActive: true },
    ]);
  });
});
