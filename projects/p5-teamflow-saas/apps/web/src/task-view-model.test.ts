import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES, type ProblemDetails, type TaskDto } from "@ts-expert/p5-shared-contracts";
import { formatProblemBanner, toTaskCardViewModel } from "./task-view-model.js";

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

    expect(toTaskCardViewModel(dto)).toEqual({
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

  it("应根据共享错误码（含状态机非法流转与不变量违例）输出前端友好提示文案", () => {
    const conflictProblem: ProblemDetails = {
      type: "https://teamflow.example.com/errors/illegal-transition",
      title: "非法工单状态流转",
      status: 409,
      detail: "todo 不允许直接 COMPLETE",
      code: TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
    };

    expect(formatProblemBanner(conflictProblem)).toContain("不允许执行此操作");
    expect(formatProblemBanner(conflictProblem)).toContain(TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION);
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

    const blockedVm = toTaskCardViewModel(blockedDto);
    expect(blockedVm.statusLabel).toBe("已阻塞");
    expect(blockedVm.blockedNotice).toBe("阻塞原因：等待网关放行");
    expect(blockedVm.availableActions.map((item) => item.action)).toEqual(["UNBLOCK", "ARCHIVE"]);

    const archivedVm = toTaskCardViewModel({ ...blockedDto, status: "archived", blockedReason: null });
    expect(archivedVm.availableActions).toEqual([]);
  });
});
