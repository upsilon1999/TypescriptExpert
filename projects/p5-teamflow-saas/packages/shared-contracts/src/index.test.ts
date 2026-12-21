import { describe, expect, it } from "vitest";
import {
  buildTeamflowOpenApiDocument,
  canRoleExecuteTaskAction,
  computeOpenApiFingerprint,
  CreateTaskInputSchema,
  diffOpenApiCompatibility,
  ERROR_I18N_CATALOG,
  formatLocalizedProblem,
  formatSseEventFrame,
  formatSseHeartbeat,
  formatTaskEtag,
  getAllowedTaskActions,
  hasWorkspacePermission,
  InviteMemberInputSchema,
  parseIfMatchVersion,
  parseSseTaskEvents,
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

  it("buildTeamflowOpenApiDocument 应产出标准 OpenAPI 3.1 规范与确定性契约指纹", () => {
    const docA = buildTeamflowOpenApiDocument();
    const docB = buildTeamflowOpenApiDocument();
    expect(docA.openapi).toBe("3.1.0");
    expect(Object.keys(docA.paths)).toContain("/api/v1/tasks");
    expect(Object.keys(docA.paths)).toContain("/api/v1/tasks/{taskId}/transitions");
    expect(docA.paths["/api/v1/legacy/tasks"]?.get?.deprecated).toBe(true);
    expect(computeOpenApiFingerprint(docA)).toBe(computeOpenApiFingerprint(docB));
    expect(computeOpenApiFingerprint(docA)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("diffOpenApiCompatibility 应拦截破坏性变更并放行向后兼容扩展", () => {
    const base = buildTeamflowOpenApiDocument();
    // 1. 向后兼容：新增可选响应字段与全新端点
    const compatNext = {
      ...base,
      paths: {
        ...base.paths,
        "/api/v1/health": {
          get: {
            ...base.paths["/api/v1/health"]!.get!,
            responses: {
              "200": {
                ...base.paths["/api/v1/health"]!.get!.responses["200"]!,
                properties: {
                  ...base.paths["/api/v1/health"]!.get!.responses["200"]!.properties,
                  region: { type: "string" as const },
                },
              },
            },
          },
        },
      },
    };
    expect(diffOpenApiCompatibility(base, compatNext)).toEqual([]);

    // 2. 破坏性变更：直接删除 /api/v1/legacy/tasks 且给 POST /api/v1/tasks 新增必填入参
    const { "/api/v1/legacy/tasks": _removed, ...restPaths } = base.paths;
    const breakingNext = {
      ...base,
      paths: {
        ...restPaths,
        "/api/v1/tasks": {
          ...base.paths["/api/v1/tasks"]!,
          post: {
            ...base.paths["/api/v1/tasks"]!.post!,
            requestBody: {
              ...base.paths["/api/v1/tasks"]!.post!.requestBody!,
              required: [...base.paths["/api/v1/tasks"]!.post!.requestBody!.required, "departmentId"],
              properties: {
                ...base.paths["/api/v1/tasks"]!.post!.requestBody!.properties,
                departmentId: { type: "string" as const },
              },
            },
          },
        },
      },
    };
    const issues = diffOpenApiCompatibility(base, breakingNext);
    expect(issues.map((i) => i.kind).sort()).toEqual([
      "ENDPOINT_REMOVED",
      "REQUIRED_REQUEST_FIELD_ADDED",
    ]);
  });

  it("ERROR_I18N_CATALOG 应覆盖全部共享错误码且对未来未知错误码提供向前兼容兜底", () => {
    const allCodes = Object.values(TEAMFLOW_ERROR_CODES).sort();
    expect(Object.keys(ERROR_I18N_CATALOG["zh-CN"]).sort()).toEqual(allCodes);
    expect(Object.keys(ERROR_I18N_CATALOG["en-US"]).sort()).toEqual(allCodes);
    expect(formatLocalizedProblem({ code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT }, "en-US")).toContain(
      "updated by a teammate",
    );
    expect(formatLocalizedProblem({ code: "TEAMFLOW_FUTURE_RATE_LIMIT" }, "zh-CN")).toContain(
      "操作暂时无法完成",
    );
  });

  it("ETag/If-Match 解析与 SSE 协议帧编解码应保持纯 TS 零 Node 依赖且严格校验", () => {
    expect(formatTaskEtag(3)).toBe('"v3"');
    expect(parseIfMatchVersion('"v3"')).toBe(3);
    expect(parseIfMatchVersion('W/"v12"')).toBe(12);
    expect(parseIfMatchVersion("invalid")).toBeUndefined();

    const frame = formatSseEventFrame({
      eventId: "1",
      eventType: "task.created",
      workspaceSlug: "acme-eng",
      task: {
        id: "TF-0001",
        workspaceSlug: "acme-eng",
        title: "SSE 契约校验",
        status: "todo",
        priority: "high",
        assigneeName: "Alice",
        blockedReason: null,
        completedAt: null,
        version: 1,
        createdAt: "2026-12-21T10:00:00.000Z",
        updatedAt: "2026-12-21T10:00:00.000Z",
      },
      occurredAt: "2026-12-21T10:00:00.000Z",
    });
    const parsed = parseSseTaskEvents(`${formatSseHeartbeat()}${frame}`);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.event).toBe("task.created");
    expect(parsed[0]?.data.task.id).toBe("TF-0001");
  });
});
