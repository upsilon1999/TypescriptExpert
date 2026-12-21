import { z } from "zod";
import { TaskDtoSchema } from "./task-contract.js";
import { WorkspaceSummarySchema } from "./workspace-contract.js";

/**
 * TeamFlow API 契约版本号（语义化版本：破坏性变更升大版本 /v2，向后兼容新增升小版本）
 */
export const TEAMFLOW_API_CONTRACT_VERSION = "1.1.0" as const;

export const TaskListResponseSchema = z.object({
  items: z.array(TaskDtoSchema),
});

export const TransitionTaskResponseSchema = z.object({
  task: TaskDtoSchema,
  eventCount: z.number().int().nonnegative(),
});

export const WorkspaceListResponseSchema = z.object({
  items: z.array(WorkspaceSummarySchema),
});

export type TaskListResponse = z.infer<typeof TaskListResponseSchema>;
export type TransitionTaskResponse = z.infer<typeof TransitionTaskResponseSchema>;
export type WorkspaceListResponse = z.infer<typeof WorkspaceListResponseSchema>;

export interface OpenApiSchemaProperty {
  readonly type: "string" | "integer" | "boolean" | "array" | "object";
  readonly nullable?: boolean;
  readonly deprecated?: boolean;
  readonly enum?: readonly string[];
}

export interface OpenApiObjectSchema {
  readonly type: "object";
  readonly required: readonly string[];
  readonly properties: Readonly<Record<string, OpenApiSchemaProperty>>;
}

export interface OpenApiOperationSpec {
  readonly operationId: string;
  readonly summary: string;
  readonly deprecated?: boolean;
  readonly "x-sunset"?: string;
  readonly requestBody?: OpenApiObjectSchema;
  readonly responses: Readonly<Record<string, OpenApiObjectSchema>>;
}

export interface OpenApiDocument {
  readonly openapi: "3.1.0";
  readonly info: {
    readonly title: string;
    readonly version: string;
  };
  readonly paths: Readonly<Record<string, Readonly<Record<string, OpenApiOperationSpec>>>>;
}

const TASK_OBJECT_SCHEMA: OpenApiObjectSchema = {
  type: "object",
  required: [
    "id",
    "workspaceSlug",
    "title",
    "status",
    "priority",
    "assigneeName",
    "blockedReason",
    "completedAt",
    "version",
    "createdAt",
    "updatedAt",
  ],
  properties: {
    id: { type: "string" },
    workspaceSlug: { type: "string" },
    title: { type: "string" },
    status: { type: "string", enum: ["todo", "in_progress", "in_review", "blocked", "done", "archived"] },
    priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
    assigneeName: { type: "string" },
    blockedReason: { type: "string", nullable: true },
    completedAt: { type: "string", nullable: true },
    version: { type: "integer" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
};

const PROBLEM_DETAILS_OBJECT_SCHEMA: OpenApiObjectSchema = {
  type: "object",
  required: ["type", "title", "status", "detail", "code"],
  properties: {
    type: { type: "string" },
    title: { type: "string" },
    status: { type: "integer" },
    detail: { type: "string" },
    code: { type: "string" },
  },
};

/**
 * 构建 TeamFlow v1 单一真相源 OpenAPI 3.1 规范文档（纯函数，零框架/Node 依赖）
 */
export function buildTeamflowOpenApiDocument(): OpenApiDocument {
  return {
    openapi: "3.1.0",
    info: {
      title: "TeamFlow Multi-Tenant SaaS API",
      version: TEAMFLOW_API_CONTRACT_VERSION,
    },
    paths: {
      "/api/v1/health": {
        get: {
          operationId: "getHealth",
          summary: "服务健康摘要",
          responses: {
            "200": {
              type: "object",
              required: ["service", "status", "contractVersion", "taskCount"],
              properties: {
                service: { type: "string" },
                status: { type: "string" },
                contractVersion: { type: "string" },
                taskCount: { type: "integer" },
              },
            },
          },
        },
      },
      "/api/v1/tasks": {
        get: {
          operationId: "listTasks",
          summary: "查询当前工作区全部工单",
          responses: {
            "200": {
              type: "object",
              required: ["items"],
              properties: {
                items: { type: "array" },
              },
            },
          },
        },
        post: {
          operationId: "createTask",
          summary: "在当前工作区创建工单",
          requestBody: {
            type: "object",
            required: ["workspaceSlug", "title", "priority", "assigneeName"],
            properties: {
              workspaceSlug: { type: "string" },
              title: { type: "string" },
              priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
              assigneeName: { type: "string" },
            },
          },
          responses: {
            "201": TASK_OBJECT_SCHEMA,
            "400": PROBLEM_DETAILS_OBJECT_SCHEMA,
            "403": PROBLEM_DETAILS_OBJECT_SCHEMA,
            "409": PROBLEM_DETAILS_OBJECT_SCHEMA,
            "422": PROBLEM_DETAILS_OBJECT_SCHEMA,
          },
        },
      },
      "/api/v1/tasks/{taskId}/transitions": {
        post: {
          operationId: "transitionTask",
          summary: "按有限状态机流转指定工单",
          requestBody: {
            type: "object",
            required: ["action"],
            properties: {
              action: {
                type: "string",
                enum: [
                  "START_WORK",
                  "SUBMIT_REVIEW",
                  "REQUEST_CHANGES",
                  "BLOCK",
                  "UNBLOCK",
                  "COMPLETE",
                  "REOPEN",
                  "ARCHIVE",
                ],
              },
              reason: { type: "string" },
              actorName: { type: "string" },
              expectedVersion: { type: "integer" },
            },
          },
          responses: {
            "200": {
              type: "object",
              required: ["task", "eventCount"],
              properties: {
                task: { type: "object" },
                eventCount: { type: "integer" },
              },
            },
            "404": PROBLEM_DETAILS_OBJECT_SCHEMA,
            "409": PROBLEM_DETAILS_OBJECT_SCHEMA,
            "422": PROBLEM_DETAILS_OBJECT_SCHEMA,
          },
        },
      },
      "/api/v1/workspaces": {
        get: {
          operationId: "listWorkspaces",
          summary: "查询当前登录用户所属的工作区列表",
          responses: {
            "200": {
              type: "object",
              required: ["items"],
              properties: {
                items: { type: "array" },
              },
            },
          },
        },
      },
      "/api/v1/events/tasks": {
        get: {
          operationId: "streamTaskEvents",
          summary: "订阅当前工作区工单实时更新（SSE text/event-stream，支持 Last-Event-ID 断线补发）",
          responses: {
            "200": {
              type: "object",
              required: ["stream"],
              properties: {
                stream: { type: "string" },
              },
            },
            "403": PROBLEM_DETAILS_OBJECT_SCHEMA,
          },
        },
      },
      "/api/v1/legacy/tasks": {
        get: {
          operationId: "listTasksLegacy",
          summary: "旧版工单列表兼容别名（已弃用，请迁移至 /api/v1/tasks）",
          deprecated: true,
          "x-sunset": "Wed, 31 Dec 2027 23:59:59 GMT",
          responses: {
            "200": {
              type: "object",
              required: ["items"],
              properties: {
                items: { type: "array" },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 纯 TypeScript 确定性 64 位 FNV-1a 指纹（零 node:crypto 依赖，浏览器/Node 结果完全一致）
 * 供前端 SDK 漂移门禁与 CI 校验 OpenAPI 契约是否同步。
 */
export function computeOpenApiFingerprint(doc: OpenApiDocument): string {
  const input = JSON.stringify(doc);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, "0");
}

export interface ApiCompatibilityIssue {
  readonly kind:
    | "ENDPOINT_REMOVED"
    | "REQUIRED_REQUEST_FIELD_ADDED"
    | "RESPONSE_FIELD_REMOVED"
    | "FIELD_TYPE_CHANGED";
  readonly location: string;
  readonly message: string;
}

/**
 * OpenAPI 契约向后兼容比对器：检出破坏旧客户端的高危变更（Breaking Change）
 */
export function diffOpenApiCompatibility(
  previous: OpenApiDocument,
  next: OpenApiDocument,
): readonly ApiCompatibilityIssue[] {
  const issues: ApiCompatibilityIssue[] = [];

  for (const [pathKey, prevMethods] of Object.entries(previous.paths)) {
    const nextMethods = next.paths[pathKey];
    for (const [methodKey, prevOp] of Object.entries(prevMethods)) {
      const nextOp = nextMethods?.[methodKey];
      const endpointLabel = `${methodKey.toUpperCase()} ${pathKey}`;
      if (nextOp === undefined) {
        issues.push({
          kind: "ENDPOINT_REMOVED",
          location: endpointLabel,
          message: `端点 ${endpointLabel} 被直接移除，会破坏旧版客户端调用`,
        });
        continue;
      }

      // 1. 检查请求体：禁止新增必填字段或变更已有字段类型
      const prevReq = prevOp.requestBody;
      const nextReq = nextOp.requestBody;
      if (nextReq !== undefined) {
        const prevRequiredSet = new Set(prevReq?.required ?? []);
        for (const reqField of nextReq.required) {
          if (!prevRequiredSet.has(reqField)) {
            issues.push({
              kind: "REQUIRED_REQUEST_FIELD_ADDED",
              location: `${endpointLabel} requestBody.${reqField}`,
              message: `禁止给已有接口新增必填入参 "${reqField}"，请改为可选并提供默认值`,
            });
          }
        }
        if (prevReq !== undefined) {
          for (const [fieldName, prevProp] of Object.entries(prevReq.properties)) {
            const nextProp = nextReq.properties[fieldName];
            if (nextProp !== undefined && nextProp.type !== prevProp.type) {
              issues.push({
                kind: "FIELD_TYPE_CHANGED",
                location: `${endpointLabel} requestBody.${fieldName}`,
                message: `入参 "${fieldName}" 类型由 ${prevProp.type} 变为 ${nextProp.type}`,
              });
            }
          }
        }
      }

      // 2. 检查 2xx 成功响应：禁止删除已有字段或更改字段类型
      for (const [statusCode, prevResp] of Object.entries(prevOp.responses)) {
        if (!statusCode.startsWith("2")) continue;
        const nextResp = nextOp.responses[statusCode];
        if (nextResp === undefined) {
          issues.push({
            kind: "RESPONSE_FIELD_REMOVED",
            location: `${endpointLabel} responses.${statusCode}`,
            message: `成功状态码 ${statusCode} 响应定义被移除`,
          });
          continue;
        }
        for (const [fieldName, prevProp] of Object.entries(prevResp.properties)) {
          const nextProp = nextResp.properties[fieldName];
          if (nextProp === undefined) {
            issues.push({
              kind: "RESPONSE_FIELD_REMOVED",
              location: `${endpointLabel} responses.${statusCode}.${fieldName}`,
              message: `禁止一步删除响应字段 "${fieldName}"，请先走 Expand-Contract 并存期`,
            });
          } else if (nextProp.type !== prevProp.type) {
            issues.push({
              kind: "FIELD_TYPE_CHANGED",
              location: `${endpointLabel} responses.${statusCode}.${fieldName}`,
              message: `响应字段 "${fieldName}" 类型由 ${prevProp.type} 变为 ${nextProp.type}`,
            });
          }
        }
      }
    }
  }

  return issues;
}
