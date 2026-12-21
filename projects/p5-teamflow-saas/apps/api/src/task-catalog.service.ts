import {
  CreateTaskInputSchema,
  HealthSummarySchema,
  ProblemDetailsSchema,
  TEAMFLOW_ERROR_CODES,
  TransitionTaskInputSchema,
  type HealthSummary,
  type ProblemDetails,
  type TaskDto,
} from "@ts-expert/p5-shared-contracts";
import { TaskDomainError } from "./domain/task-domain-error.js";
import { TaskEntity, type TaskTransitionedEvent } from "./domain/task-entity.js";

export type ServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly problem: ProblemDetails };

export interface TransitionTaskOutcome {
  readonly task: TaskDto;
  readonly events: readonly TaskTransitionedEvent[];
}

/**
 * TeamFlow 后端轻量 DDD 应用服务（Application Service）：
 * - 负责入参契约校验、编排仓储中的 TaskEntity 充血实体、以及将领域错误翻译为 RFC 7807 ProblemDetails
 * - 绝不在 Service 里堆砌状态流转 if-else（状态规则全部内聚在 TaskEntity 与共享转移表中）
 */
export class TaskCatalogService {
  private readonly tasks = new Map<string, TaskEntity>();
  private sequence = 1;

  public createTask(rawInput: unknown, nowIso = new Date().toISOString()): ServiceResult<TaskDto> {
    const parsed = CreateTaskInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/validation",
          title: "工单入参校验失败",
          status: 400,
          detail,
          code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
        }),
      };
    }

    const id = `TF-${String(this.sequence).padStart(4, "0")}`;
    const entity = TaskEntity.create(id, parsed.data, nowIso);
    this.sequence += 1;
    this.tasks.set(id, entity);
    return { ok: true, data: entity.toDto() };
  }

  public transitionTask(
    taskId: string,
    rawInput: unknown,
    nowIso = new Date().toISOString(),
  ): ServiceResult<TransitionTaskOutcome> {
    const parsed = TransitionTaskInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/validation",
          title: "状态流转入参校验失败",
          status: 400,
          detail,
          code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
        }),
      };
    }

    const entity = this.tasks.get(taskId);
    if (entity === undefined) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/not-found",
          title: "工单不存在",
          status: 404,
          detail: `未找到编号为 "${taskId}" 的工单`,
          code: TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND,
        }),
      };
    }

    try {
      entity.transition(parsed.data, nowIso);
      return {
        ok: true,
        data: {
          task: entity.toDto(),
          events: entity.pullDomainEvents(),
        },
      };
    } catch (err) {
      if (err instanceof TaskDomainError) {
        return {
          ok: false,
          problem: ProblemDetailsSchema.parse({
            type:
              err.httpStatus === 409
                ? "https://teamflow.example.com/errors/illegal-transition"
                : "https://teamflow.example.com/errors/domain-invariant",
            title: err.title,
            status: err.httpStatus,
            detail: err.message,
            code: err.code,
          }),
        };
      }
      throw err;
    }
  }

  public getTaskById(taskId: string): TaskDto | undefined {
    return this.tasks.get(taskId)?.toDto();
  }

  public listTasksByWorkspace(workspaceSlug: string): readonly TaskDto[] {
    return [...this.tasks.values()]
      .filter((entity) => entity.workspaceSlug === workspaceSlug)
      .map((entity) => entity.toDto());
  }

  public getHealthSummary(): HealthSummary {
    return HealthSummarySchema.parse({
      service: "teamflow-api",
      status: "ok",
      contractVersion: "1.1.0",
      taskCount: this.tasks.size,
    });
  }
}
