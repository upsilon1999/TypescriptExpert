import { describe, expect, it } from "vitest";
import {
  buildTeamflowOpenApiDocument,
  computeOpenApiFingerprint,
  HealthSummarySchema,
  TaskDtoSchema,
  TaskListResponseSchema,
  TEAMFLOW_API_CONTRACT_VERSION,
  TEAMFLOW_ERROR_CODES,
  TransitionTaskResponseSchema,
} from "@ts-expert/p5-shared-contracts";
import { TaskCatalogService } from "../task-catalog.service.js";
import { WorkspaceMembershipService } from "../tenant/workspace-membership.service.js";
import { TeamflowHttpRouter } from "./teamflow-http-router.js";

function createTestRouter() {
  const membership = new WorkspaceMembershipService();
  membership.registerWorkspace("acme-eng", "Acme Engineering", {
    userId: "u-alice",
    email: "alice@acme.com",
    displayName: "Alice",
  });
  const tasks = new TaskCatalogService();
  return new TeamflowHttpRouter(tasks, membership);
}

describe("TeamflowHttpRouter OpenAPI 3.1 契约端点与版本兼容头", () => {
  it("GET /api/v1/openapi.json 应输出与共享契约指纹完全一致的 OpenAPI 3.1 文档", () => {
    const router = createTestRouter();
    const res = router.handle({ method: "GET", path: "/api/v1/openapi.json" });
    expect(res.status).toBe(200);
    expect(res.headers["x-api-contract-version"]).toBe(TEAMFLOW_API_CONTRACT_VERSION);

    const expectedDoc = buildTeamflowOpenApiDocument();
    expect(res.body).toEqual(expectedDoc);
    expect(computeOpenApiFingerprint(expectedDoc)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("全链路创建、查询与流转工单均严格满足共享 Zod 响应契约", () => {
    const router = createTestRouter();
    const health = router.handle({ method: "GET", path: "/api/v1/health" });
    expect(health.status).toBe(200);
    expect(HealthSummarySchema.parse(health.body).contractVersion).toBe("1.1.0");

    const created = router.handle({
      method: "POST",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      body: {
        workspaceSlug: "acme-eng",
        title: "打通 OpenAPI 端到端类型",
        priority: "high",
        assigneeName: "Alice",
      },
    });
    expect(created.status).toBe(201);
    const task = TaskDtoSchema.parse(created.body);

    const listed = router.handle({
      method: "GET",
      path: "/api/v1/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
    });
    expect(listed.status).toBe(200);
    expect(TaskListResponseSchema.parse(listed.body).items).toHaveLength(1);

    const transitioned = router.handle({
      method: "POST",
      path: `/api/v1/tasks/${task.id}/transitions`,
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
      body: { action: "START_WORK" },
    });
    expect(transitioned.status).toBe(200);
    expect(TransitionTaskResponseSchema.parse(transitioned.body).task.status).toBe("in_progress");
  });

  it("弃用兼容接口 /api/v1/legacy/tasks 应返回标准 Deprecation/Sunset/Link 响应头，且未授权访问返回 RFC 7807", () => {
    const router = createTestRouter();
    const legacy = router.handle({
      method: "GET",
      path: "/api/v1/legacy/tasks",
      actorUserId: "u-alice",
      workspaceSlug: "acme-eng",
    });
    expect(legacy.status).toBe(200);
    expect(legacy.headers.deprecation).toBe("true");
    expect(legacy.headers.sunset).toContain("2027");
    expect(legacy.headers.link).toContain("/api/v1/tasks");

    const unauthorized = router.handle({
      method: "GET",
      path: "/api/v1/tasks",
      actorUserId: "u-outsider",
      workspaceSlug: "acme-eng",
    });
    expect(unauthorized.status).toBe(403);
    expect(unauthorized.headers["content-type"]).toContain("application/problem+json");
    expect((unauthorized.body as { code: string }).code).toBe(
      TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
    );
  });
});
