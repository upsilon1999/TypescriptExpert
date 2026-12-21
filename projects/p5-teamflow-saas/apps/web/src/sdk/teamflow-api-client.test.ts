import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES } from "@ts-expert/p5-shared-contracts";
import {
  assertSdkInSyncWithOpenApi,
  createTeamflowApiClient,
  type SdkTransport,
} from "./teamflow-api-client.js";

describe("@ts-expert/p5-web TeamflowApiClient (OpenAPI SDK)", () => {
  it("CI 契约漂移门禁：前端生成 SDK 指纹必须与共享 OpenAPI 3.1 规范严格一致", () => {
    const sync = assertSdkInSyncWithOpenApi();
    expect(sync.inSync).toBe(true);
    expect(sync.liveFingerprint).toBe(sync.expectedFingerprint);
  });

  it("支持零手写路径强类型调用、路径参数编码插值与 Zod 响应校验", async () => {
    const seenPaths: string[] = [];
    const transport: SdkTransport = async (req) => {
      seenPaths.push(`${req.method} ${req.path}`);
      if (req.method === "POST" && req.path === "/api/v1/tasks") {
        return {
          status: 201,
          body: {
            id: "TF-0001",
            workspaceSlug: "acme-eng",
            title: "验证 SDK 端到端类型",
            status: "todo",
            priority: "high",
            assigneeName: "Alice",
            blockedReason: null,
            completedAt: null,
            version: 1,
            createdAt: "2026-12-21T10:00:00.000Z",
            updatedAt: "2026-12-21T10:00:00.000Z",
          },
        };
      }
      if (req.method === "POST" && req.path === "/api/v1/tasks/TF-0001/transitions") {
        return {
          status: 200,
          body: {
            task: {
              id: "TF-0001",
              workspaceSlug: "acme-eng",
              title: "验证 SDK 端到端类型",
              status: "in_progress",
              priority: "high",
              assigneeName: "Alice",
              blockedReason: null,
              completedAt: null,
              version: 2,
              createdAt: "2026-12-21T10:00:00.000Z",
              updatedAt: "2026-12-21T10:05:00.000Z",
            },
            eventCount: 1,
          },
        };
      }
      return { status: 404, body: {} };
    };

    const client = createTeamflowApiClient(transport, "zh-CN");
    const created = await client.request("POST", "/api/v1/tasks", {
      body: {
        workspaceSlug: "acme-eng",
        title: "验证 SDK 端到端类型",
        priority: "high",
        assigneeName: "Alice",
      },
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.data.id).toBe("TF-0001");
    }

    const moved = await client.request("POST", "/api/v1/tasks/{taskId}/transitions", {
      params: { taskId: "TF-0001" },
      body: { action: "START_WORK" },
    });
    expect(moved.ok).toBe(true);
    if (moved.ok) {
      expect(moved.data.task.status).toBe("in_progress");
      expect(moved.data.eventCount).toBe(1);
    }
    expect(seenPaths).toEqual([
      "POST /api/v1/tasks",
      "POST /api/v1/tasks/TF-0001/transitions",
    ]);
  });

  it("服务端返回 RFC 7807 错误或未来未知错误码时，自动输出多语言友好横幅；畸形响应体被 Zod 拦截", async () => {
    const enClient = createTeamflowApiClient(async (req) => {
      if (req.path === "/api/v1/tasks") {
        return {
          status: 409,
          body: {
            type: "https://teamflow.example.com/errors/version-conflict",
            title: "版本冲突",
            status: 409,
            detail: "stale version",
            code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
          },
        };
      }
      if (req.path === "/api/v1/workspaces") {
        return {
          status: 429,
          body: { code: "TEAMFLOW_RATE_LIMIT_EXCEEDED" },
        };
      }
      return { status: 200, body: { broken: true } };
    }, "en-US");

    const conflict = await enClient.request("GET", "/api/v1/tasks");
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.userBanner).toContain("updated by a teammate");
    }

    const futureErr = await enClient.request("GET", "/api/v1/workspaces");
    expect(futureErr.ok).toBe(false);
    if (!futureErr.ok) {
      expect(futureErr.userBanner).toContain("Unable to complete this request");
      expect(futureErr.userBanner).toContain("TEAMFLOW_RATE_LIMIT_EXCEEDED");
    }

    await expect(enClient.request("GET", "/api/v1/health")).rejects.toThrow();
  });

  it("支持透传 Idempotency-Key 与 If-Match 请求头并解析响应 etag 与重放标记", async () => {
    let capturedHeaders: Readonly<Record<string, string>> | undefined;
    const client = createTeamflowApiClient(async (req) => {
      capturedHeaders = req.headers;
      return {
        status: 201,
        headers: {
          etag: '"v1"',
          "x-idempotent-replayed": "true",
        },
        body: {
          id: "TF-0001",
          workspaceSlug: "acme-eng",
          title: "透传幂等头测试",
          status: "todo",
          priority: "medium",
          assigneeName: "Alice",
          blockedReason: null,
          completedAt: null,
          version: 1,
          createdAt: "2026-12-21T10:00:00.000Z",
          updatedAt: "2026-12-21T10:00:00.000Z",
        },
      };
    });

    const res = await client.request("POST", "/api/v1/tasks", {
      headers: { "Idempotency-Key": "req-abc-123" },
      body: {
        workspaceSlug: "acme-eng",
        title: "透传幂等头测试",
        priority: "medium",
        assigneeName: "Alice",
      },
    });
    expect(capturedHeaders).toEqual({ "Idempotency-Key": "req-abc-123" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.etag).toBe('"v1"');
      expect(res.idempotentReplayed).toBe(true);
    }
  });
});
