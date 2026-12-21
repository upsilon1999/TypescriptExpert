import {
  canRoleExecuteTaskAction,
  CreateTaskInputSchema,
  hasWorkspacePermission,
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
import { requireTenantContext } from "./tenant/tenant-context.js";
import { TenantScopedTaskRepository } from "./tenant/tenant-scoped-task-repository.js";
import type { TaskSseBroker } from "./realtime/task-sse-broker.js";

export type ServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly problem: ProblemDetails };

export interface TransitionTaskOutcome {
  readonly task: TaskDto;
  readonly events: readonly TaskTransitionedEvent[];
}

/**
 * TeamFlow 后端轻量 DDD 应用服务（Application Service）：
 * - L33：编排充血领域实体 TaskEntity 与共享 6 态 FSM，将领域错误映射为 RFC 7807 ProblemDetails
 * - L34：全面接入 AsyncLocalStorage 租户上下文 + TenantScopedTaskRepository 强制数据隔离 + 租户内 RBAC
 */
export class TaskCatalogService {
  private sequence = 1;

  public constructor(
    private readonly repository: TenantScopedTaskRepository = new TenantScopedTaskRepository(),
    private readonly realtimeBroker?: TaskSseBroker,
  ) {}

  public createTask(rawInput: unknown, nowIso = new Date().toISOString()): ServiceResult<TaskDto> {
    const tenant = requireTenantContext("TaskCatalogService.createTask");

    if (!hasWorkspacePermission(tenant.role, "task:create")) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/insufficient-role",
          title: "当前工作区角色无权创建工单",
          status: 403,
          detail: `角色 "${tenant.role}" 缺少 "task:create" 权限`,
          code: TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
        }),
      };
    }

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

    // 安全红线：严禁信任客户端 Body 传入的 workspaceSlug，必须与可信上下文完全一致
    if (parsed.data.workspaceSlug !== tenant.workspaceSlug) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/workspace-access-denied",
          title: "拒绝跨工作区写入",
          status: 403,
          detail: `当前会话属于工作区 "${tenant.workspaceSlug}"，禁止向 "${parsed.data.workspaceSlug}" 写入工单`,
          code: TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
        }),
      };
    }

    const id = `TF-${String(this.sequence).padStart(4, "0")}`;
    const entity = TaskEntity.create(id, parsed.data, nowIso);
    this.sequence += 1;
    this.repository.save(entity);
    const dto = entity.toDto();
    this.realtimeBroker?.publish("task.created", dto, nowIso);
    return { ok: true, data: dto };
  }

  public transitionTask(
    taskId: string,
    rawInput: unknown,
    nowIso = new Date().toISOString(),
  ): ServiceResult<TransitionTaskOutcome> {
    const tenant = requireTenantContext("TaskCatalogService.transitionTask");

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

    if (!canRoleExecuteTaskAction(tenant.role, parsed.data.action)) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/insufficient-role",
          title: "当前工作区角色无权执行该状态动作",
          status: 403,
          detail: `角色 "${tenant.role}" 无权执行工单动作 "${parsed.data.action}"`,
          code: TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
        }),
      };
    }

    // 隐蔽式 404 隔离：仓储自动按当前上下文过滤，跨租户工单与不存在工单均返回 undefined
    const entity = this.repository.findById(taskId);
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

    // 乐观锁校验（L36）：若调用方提供了 expectedVersion 且与当前版本不一致，返回 409 防止静默丢失更新
    if (
      parsed.data.expectedVersion !== undefined &&
      entity.version !== parsed.data.expectedVersion
    ) {
      return {
        ok: false,
        problem: ProblemDetailsSchema.parse({
          type: "https://teamflow.example.com/errors/version-conflict",
          title: "工单版本冲突（乐观锁拦截）",
          status: 409,
          detail: `期望版本 v${parsed.data.expectedVersion}，但工单 "${taskId}" 当前最新已为 v${entity.version}，请刷新后再试`,
          code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
        }),
      };
    }

    try {
      entity.transition(
        {
          ...parsed.data,
          actorName: parsed.data.actorName ?? tenant.displayName,
        },
        nowIso,
      );
      this.repository.save(entity);
      const dto = entity.toDto();
      const events = entity.pullDomainEvents();
      this.realtimeBroker?.publish("task.transitioned", dto, nowIso);
      return {
        ok: true,
        data: {
          task: dto,
          events,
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
    return this.repository.findById(taskId)?.toDto();
  }

  public listCurrentWorkspaceTasks(): readonly TaskDto[] {
    return this.repository.listAll().map((entity) => entity.toDto());
  }

  public getHealthSummary(): HealthSummary {
    return HealthSummarySchema.parse({
      service: "teamflow-api",
      status: "ok",
      contractVersion: "1.1.0",
      taskCount: this.repository.countAllAcrossTenantsForHealth(),
    });
  }
}
