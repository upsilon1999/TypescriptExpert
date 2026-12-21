/**
 * AUTO-GENERATED FROM TeamFlow OpenAPI 3.1 CONTRACT — DO NOT EDIT MANUALLY.
 *
 * 对标工业界 `openapi-typescript` 生成产物：
 * - 所有路径、HTTP 方法、路径参数、请求体与响应体类型均源自 OpenAPI 3.1 单一真相源
 * - GENERATED_OPENAPI_FINGERPRINT 供 CI 与单测做契约漂移门禁（Drift Check）
 */
import type {
  CreateTaskInput,
  HealthSummary,
  TaskDto,
  TaskListResponse,
  TransitionTaskInput,
  TransitionTaskResponse,
  WorkspaceListResponse,
} from "@ts-expert/p5-shared-contracts";

export const GENERATED_OPENAPI_VERSION = "1.1.0" as const;
export const GENERATED_OPENAPI_FINGERPRINT = "d1e76689ca3aeae5" as const;

export interface TeamflowApiPaths {
  readonly "/api/v1/health": {
    readonly GET: {
      readonly response: HealthSummary;
    };
  };
  readonly "/api/v1/tasks": {
    readonly GET: {
      readonly response: TaskListResponse;
    };
    readonly POST: {
      readonly body: CreateTaskInput;
      readonly response: TaskDto;
    };
  };
  readonly "/api/v1/tasks/{taskId}/transitions": {
    readonly POST: {
      readonly params: { readonly taskId: string };
      readonly body: TransitionTaskInput;
      readonly response: TransitionTaskResponse;
    };
  };
  readonly "/api/v1/workspaces": {
    readonly GET: {
      readonly response: WorkspaceListResponse;
    };
  };
}
