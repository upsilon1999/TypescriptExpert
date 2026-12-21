import {
  buildTeamflowOpenApiDocument,
  formatSseHeartbeat,
  formatTaskEtag,
  parseIfMatchVersion,
  ProblemDetailsSchema,
  TaskListResponseSchema,
  TEAMFLOW_API_CONTRACT_VERSION,
  TEAMFLOW_ERROR_CODES,
  TransitionTaskResponseSchema,
  WorkspaceListResponseSchema,
} from "@ts-expert/p5-shared-contracts";
import { IdempotencyStore } from "../concurrency/idempotency-store.js";
import type { TaskSseBroker } from "../realtime/task-sse-broker.js";
import { TaskCatalogService } from "../task-catalog.service.js";
import { runWithTenantContext } from "../tenant/tenant-context.js";
import { WorkspaceMembershipService } from "../tenant/workspace-membership.service.js";

export interface HttpRouterRequest {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  /** 经 JWT 认证中间件解析后的用户标识（公开接口可省略） */
  readonly actorUserId?: string;
  /** 请求头或路由前缀传入的目标工作区标识（服务端必须查成员表核验） */
  readonly workspaceSlug?: string;
  readonly nowIso?: string;
  readonly nowMs?: number;
}

export interface HttpRouterResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

const TRANSITION_PATH_RE = /^\/api\/v1\/tasks\/([^/]+)\/transitions$/;

/**
 * TeamFlow 契约化 HTTP 路由分发层（零网络端口依赖，便于单元/契约测试与后续接入 Fastify/NestJS）：
 * - 暴露 /api/v1/openapi.json 作为机器可读单一真相源
 * - 自动附加 X-API-Contract-Version 与弃用接口 Deprecation/Sunset 响应头
 * - 所有多租户业务端点均经 WorkspaceMembershipService 核验成员资格后在 AsyncLocalStorage 内执行
 */
export class TeamflowHttpRouter {
  private readonly openApiDoc = buildTeamflowOpenApiDocument();

  public constructor(
    private readonly taskService: TaskCatalogService,
    private readonly membershipService: WorkspaceMembershipService,
    private readonly idempotencyStore: IdempotencyStore = new IdempotencyStore(),
    private readonly realtimeBroker?: TaskSseBroker,
  ) {}

  public handle(req: HttpRouterRequest): HttpRouterResponse {
    const baseHeaders: Record<string, string> = {
      "content-type": "application/json; charset=utf-8",
      "x-api-contract-version": TEAMFLOW_API_CONTRACT_VERSION,
    };

    if (req.method === "GET" && req.path === "/api/v1/openapi.json") {
      return { status: 200, headers: baseHeaders, body: this.openApiDoc };
    }

    if (req.method === "GET" && req.path === "/api/v1/health") {
      return { status: 200, headers: baseHeaders, body: this.taskService.getHealthSummary() };
    }

    if (req.method === "GET" && req.path === "/api/v1/workspaces") {
      if (req.actorUserId === undefined || req.actorUserId.trim().length === 0) {
        return this.problemResponse(baseHeaders, 401, {
          type: "https://teamflow.example.com/errors/tenant-context-missing",
          title: "缺少认证身份",
          status: 401,
          detail: "请先完成登录后再查询工作区列表",
          code: TEAMFLOW_ERROR_CODES.TENANT_CONTEXT_MISSING,
        });
      }
      const items = this.membershipService.listUserWorkspaces(req.actorUserId);
      return {
        status: 200,
        headers: baseHeaders,
        body: WorkspaceListResponseSchema.parse({ items }),
      };
    }

    // 其余工单端点均需核验多租户成员资格并建立 AsyncLocalStorage 上下文
    if (
      req.actorUserId === undefined ||
      req.workspaceSlug === undefined ||
      req.actorUserId.trim().length === 0 ||
      req.workspaceSlug.trim().length === 0
    ) {
      return this.problemResponse(baseHeaders, 403, {
        type: "https://teamflow.example.com/errors/tenant-context-missing",
        title: "缺少工作区会话上下文",
        status: 403,
        detail: "调用工单接口必须提供有效的登录身份与目标工作区标识",
        code: TEAMFLOW_ERROR_CODES.TENANT_CONTEXT_MISSING,
      });
    }

    const resolved = this.membershipService.resolveTenantContext(
      req.actorUserId,
      req.workspaceSlug,
    );
    if (!resolved.ok) {
      return this.problemResponse(baseHeaders, resolved.problem.status, resolved.problem);
    }

    return runWithTenantContext(resolved.data, () => {
      if (req.method === "GET" && req.path === "/api/v1/tasks") {
        const items = this.taskService.listCurrentWorkspaceTasks();
        return {
          status: 200,
          headers: baseHeaders,
          body: TaskListResponseSchema.parse({ items }),
        };
      }

      if (req.method === "GET" && req.path === "/api/v1/legacy/tasks") {
        const legacyOp = this.openApiDoc.paths["/api/v1/legacy/tasks"]?.get;
        const items = this.taskService.listCurrentWorkspaceTasks();
        return {
          status: 200,
          headers: {
            ...baseHeaders,
            deprecation: "true",
            sunset: legacyOp?.["x-sunset"] ?? "Wed, 31 Dec 2027 23:59:59 GMT",
            link: '</api/v1/tasks>; rel="successor-version"',
          },
          body: TaskListResponseSchema.parse({ items }),
        };
      }

      if (req.method === "GET" && req.path === "/api/v1/events/tasks") {
        const lastEventId = this.getHeader(req.headers, "last-event-id");
        const stream =
          this.realtimeBroker !== undefined
            ? this.realtimeBroker.buildReconnectStream(resolved.data.workspaceSlug, lastEventId)
            : formatSseHeartbeat();
        return {
          status: 200,
          headers: {
            ...baseHeaders,
            "content-type": "text/event-stream; charset=utf-8",
            "cache-control": "no-cache",
            connection: "keep-alive",
            "x-accel-buffering": "no",
          },
          body: stream,
        };
      }

      if (req.method === "POST" && req.path === "/api/v1/tasks") {
        return this.runIdempotent(
          resolved.data.workspaceSlug,
          req,
          baseHeaders,
          () => {
            const created = this.taskService.createTask(req.body, req.nowIso);
            if (!created.ok) {
              return this.problemResponse(baseHeaders, created.problem.status, created.problem);
            }
            return {
              status: 201,
              headers: {
                ...baseHeaders,
                etag: formatTaskEtag(created.data.version),
              },
              body: created.data,
            };
          },
        );
      }

      const transitionMatch = TRANSITION_PATH_RE.exec(req.path);
      if (req.method === "POST" && transitionMatch?.[1] !== undefined) {
        const taskId = decodeURIComponent(transitionMatch[1]);
        const ifMatchRaw = this.getHeader(req.headers, "if-match");
        let effectiveBody: unknown = req.body;

        if (ifMatchRaw !== undefined) {
          const parsedVersion = parseIfMatchVersion(ifMatchRaw);
          if (parsedVersion === undefined) {
            return this.problemResponse(baseHeaders, 400, {
              type: "https://teamflow.example.com/errors/validation",
              title: "If-Match 请求头格式非法",
              status: 400,
              detail: `If-Match 必须符合 "v<正整数>" 格式，收到: ${ifMatchRaw}`,
              code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
            });
          }
          if (typeof req.body === "object" && req.body !== null && !Array.isArray(req.body)) {
            const bodyObj = req.body as Record<string, unknown>;
            if (
              bodyObj["expectedVersion"] !== undefined &&
              bodyObj["expectedVersion"] !== parsedVersion
            ) {
              return this.problemResponse(baseHeaders, 400, {
                type: "https://teamflow.example.com/errors/validation",
                title: "乐观锁版本声明冲突",
                status: 400,
                detail: `请求头 If-Match (${ifMatchRaw}) 与请求体 expectedVersion (${String(bodyObj["expectedVersion"])}) 不一致`,
                code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
              });
            }
            effectiveBody = { ...bodyObj, expectedVersion: parsedVersion };
          }
        }

        return this.runIdempotent(
          resolved.data.workspaceSlug,
          { ...req, body: effectiveBody },
          baseHeaders,
          () => {
            const transitioned = this.taskService.transitionTask(taskId, effectiveBody, req.nowIso);
            if (!transitioned.ok) {
              return this.problemResponse(
                baseHeaders,
                transitioned.problem.status,
                transitioned.problem,
              );
            }
            return {
              status: 200,
              headers: {
                ...baseHeaders,
                etag: formatTaskEtag(transitioned.data.task.version),
              },
              body: TransitionTaskResponseSchema.parse({
                task: transitioned.data.task,
                eventCount: transitioned.data.events.length,
              }),
            };
          },
        );
      }

      return this.problemResponse(baseHeaders, 404, {
        type: "https://teamflow.example.com/errors/not-found",
        title: "接口路径不存在",
        status: 404,
        detail: `未匹配到接口：${req.method} ${req.path}`,
        code: TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND,
      });
    });
  }

  private getHeader(
    headers: Readonly<Record<string, string>> | undefined,
    name: string,
  ): string | undefined {
    if (headers === undefined) return undefined;
    const target = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === target) return value;
    }
    return undefined;
  }

  private runIdempotent(
    workspaceSlug: string,
    req: HttpRouterRequest,
    baseHeaders: Record<string, string>,
    execute: () => HttpRouterResponse,
  ): HttpRouterResponse {
    const idempotencyKey = this.getHeader(req.headers, "idempotency-key")?.trim();
    if (idempotencyKey === undefined || idempotencyKey.length === 0) {
      return execute();
    }

    const begin = this.idempotencyStore.begin(
      { workspaceSlug, method: req.method, path: req.path, key: idempotencyKey },
      req.body,
      req.nowMs,
    );

    if (begin.outcome === "replay") {
      return {
        status: begin.response.status,
        headers: {
          ...begin.response.headers,
          "x-idempotent-replayed": "true",
        },
        body: begin.response.body,
      };
    }

    if (begin.outcome === "conflict_payload") {
      return this.problemResponse(baseHeaders, 422, {
        type: "https://teamflow.example.com/errors/idempotency-conflict",
        title: "幂等键载荷冲突",
        status: 422,
        detail: begin.message,
        code: TEAMFLOW_ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT,
      });
    }

    if (begin.outcome === "in_progress") {
      return this.problemResponse(baseHeaders, 409, {
        type: "https://teamflow.example.com/errors/idempotency-in-progress",
        title: "相同请求正在处理中",
        status: 409,
        detail: begin.message,
        code: TEAMFLOW_ERROR_CODES.IDEMPOTENCY_IN_PROGRESS,
      });
    }

    try {
      const response = execute();
      this.idempotencyStore.complete(begin.scopedKey, begin.payloadHash, begin.expiresAtMs, response);
      return response;
    } catch (err) {
      this.idempotencyStore.release(begin.scopedKey);
      throw err;
    }
  }

  private problemResponse(
    baseHeaders: Record<string, string>,
    status: number,
    problem: unknown,
  ): HttpRouterResponse {
    return {
      status,
      headers: {
        ...baseHeaders,
        "content-type": "application/problem+json; charset=utf-8",
      },
      body: ProblemDetailsSchema.parse(problem),
    };
  }
}
