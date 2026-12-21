import { describe, expect, it } from "vitest";
import {
  canRoleExecuteTaskAction,
  CreateTaskInputSchema,
  getAllowedTaskActions,
  hasWorkspacePermission,
  InviteMemberInputSchema,
  ProblemDetailsSchema,
  resolveNextTaskStatus,
  TASK_TRANSITION_TABLE,
  TaskDtoSchema,
  TaskStatusSchema,
  TEAMFLOW_ERROR_CODES,
  TransitionTaskInputSchema,
  WORKSPACE_ROLE_PERMISSIONS,
  WorkspaceRoleSchema,
} from "./index.js";

describe("@ts-expert/p5-shared-contracts", () => {
  it("应放行合法的 CreateTaskInput 并自动裁剪首尾空白", () => {
    const parsed = CreateTaskInputSchema.parse({
      workspaceSlug: "acme-core",
      title: "  补全多租户审计索引  ",
      priority: "high",
      assigneeName: "  lin-wei  ",
    });

    expect(parsed.title).toBe("补全多租户审计索引");
    expect(parsed.assigneeName).toBe("lin-wei");
  });

  it("CreateTaskInputSchema(.strict) 应拒绝契约外多余字段防批量赋值", () => {
    const result = CreateTaskInputSchema.safeParse({
      workspaceSlug: "acme-core",
      title: "越权注入状态",
      priority: "urgent",
      assigneeName: "lin-wei",
      status: "done",
    });
    expect(result.success).toBe(false);
  });

  it("TaskDtoSchema 应拒绝非法状态枚举与非法时间格式", () => {
    const result = TaskDtoSchema.safeParse({
      id: "TASK-001",
      workspaceSlug: "acme-core",
      title: "非法状态测试",
      status: "unknown_status",
      priority: "medium",
      assigneeName: "lin-wei",
      blockedReason: null,
      completedAt: null,
      version: 1,
      createdAt: "not-a-date",
      updatedAt: "not-a-date",
    });
    expect(result.success).toBe(false);
  });

  it("ProblemDetailsSchema 应校验统一错误码与 4xx/5xx 状态码范围", () => {
    const valid = ProblemDetailsSchema.safeParse({
      type: "https://teamflow.example.com/errors/transition",
      title: "非法状态流转",
      status: 409,
      detail: "todo 不允许直接 COMPLETE",
      code: TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
    });
    expect(valid.success).toBe(true);

    const invalidStatus = ProblemDetailsSchema.safeParse({
      type: "https://teamflow.example.com/errors/validation",
      title: "错误状态码",
      status: 200,
      detail: "不合法的成功态错误体",
      code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
    });
    expect(invalidStatus.success).toBe(false);
  });

  it("TASK_TRANSITION_TABLE 应穷尽覆盖 6 个状态并锁定 archived 终态", () => {
    expect(Object.keys(TASK_TRANSITION_TABLE).sort()).toEqual([...TaskStatusSchema.options].sort());
    expect(resolveNextTaskStatus("todo", "START_WORK")).toBe("in_progress");
    expect(resolveNextTaskStatus("todo", "COMPLETE")).toBeUndefined();
    expect(getAllowedTaskActions("in_review")).toEqual(["REQUEST_CHANGES", "BLOCK", "COMPLETE"]);
    expect(getAllowedTaskActions("archived")).toEqual([]);
    expect(TransitionTaskInputSchema.safeParse({ action: "BLOCK", reason: "等待评审" }).success).toBe(true);
  });

  it("WORKSPACE_ROLE_PERMISSIONS 应穷尽覆盖 4 种工作区角色并收紧权限边界", () => {
    expect(Object.keys(WORKSPACE_ROLE_PERMISSIONS).sort()).toEqual([...WorkspaceRoleSchema.options].sort());
    expect(hasWorkspacePermission("owner", "member:manage_role")).toBe(true);
    expect(hasWorkspacePermission("admin", "member:manage_role")).toBe(false);
    expect(canRoleExecuteTaskAction("member", "START_WORK")).toBe(true);
    expect(canRoleExecuteTaskAction("member", "ARCHIVE")).toBe(false);
    expect(canRoleExecuteTaskAction("viewer", "START_WORK")).toBe(false);
    expect(InviteMemberInputSchema.safeParse({ email: "dev@acme.com", role: "owner" }).success).toBe(false);
    expect(InviteMemberInputSchema.safeParse({ email: "dev@acme.com", role: "member" }).success).toBe(true);
  });
});
