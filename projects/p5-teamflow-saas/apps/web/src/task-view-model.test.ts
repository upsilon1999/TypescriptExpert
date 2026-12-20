import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES, type ProblemDetails, type TaskDto } from "@ts-expert/p5-shared-contracts";
import { formatProblemBanner, toTaskCardViewModel } from "./task-view-model.js";

describe("@ts-expert/p5-web task-view-model", () => {
  it("应将共享 TaskDto 准确映射为前端卡片视图模型", () => {
    const dto: TaskDto = {
      id: "TF-0001",
      workspaceSlug: "acme-eng",
      title: "打通共享契约包",
      status: "in_review",
      priority: "urgent",
      assigneeName: "lin-wei",
      version: 2,
      createdAt: "2026-12-20T12:00:00.000Z",
    };

    expect(toTaskCardViewModel(dto)).toEqual({
      id: "TF-0001",
      heading: "[TF-0001] 打通共享契约包",
      statusLabel: "评审中",
      priorityLabel: "紧急",
      assigneeDisplay: "@lin-wei",
      versionTag: "v2",
    });
  });

  it("应根据共享错误码输出前端友好提示文案", () => {
    const problem: ProblemDetails = {
      type: "https://teamflow.example.com/errors/conflict",
      title: "版本冲突",
      status: 409,
      detail: "expected version 2, got 3",
      code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
    };

    expect(formatProblemBanner(problem)).toContain("已被同事更新");
    expect(formatProblemBanner(problem)).toContain(TEAMFLOW_ERROR_CODES.VERSION_CONFLICT);
  });

  it("所有共享状态与优先级都应有非空中文映射", () => {
    const dto: TaskDto = {
      id: "TF-0002",
      workspaceSlug: "acme-eng",
      title: "检查阻塞态展示",
      status: "blocked",
      priority: "low",
      assigneeName: "chen-yu",
      version: 1,
      createdAt: "2026-12-20T12:10:00.000Z",
    };

    const vm = toTaskCardViewModel(dto);
    expect(vm.statusLabel).toBe("已阻塞");
    expect(vm.priorityLabel).toBe("低优先级");
  });
});
