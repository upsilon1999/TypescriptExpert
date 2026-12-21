import {
  getAllowedTaskActions,
  resolveNextTaskStatus,
  TaskDtoSchema,
  TEAMFLOW_ERROR_CODES,
  type CreateTaskInput,
  type TaskAction,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
  type TransitionTaskInput,
} from "@ts-expert/p5-shared-contracts";
import { TaskDomainError } from "./task-domain-error.js";

/**
 * 值对象：非空阻塞原因（保证进入 blocked 态绝不会出现空串或纯空格）
 */
export class BlockedReason {
  private constructor(public readonly value: string) {}

  public static create(raw: string | undefined): BlockedReason {
    const trimmed = raw?.trim() ?? "";
    if (trimmed.length < 2) {
      throw new TaskDomainError(
        TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
        422,
        "阻塞原因不满足领域不变量",
        "将工单标记为阻塞（BLOCK）时，必须填写至少 2 个非空字符的阻塞原因",
      );
    }
    if (trimmed.length > 200) {
      throw new TaskDomainError(
        TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
        422,
        "阻塞原因超出长度限制",
        "阻塞原因长度不能超过 200 个字符",
      );
    }
    return new BlockedReason(trimmed);
  }
}

/**
 * 领域事件（过去式业务事实）：
 * 供未来 L34 审计、L36 SSE 实时看板推送等下游消费，避免实体直接耦合外部 I/O
 */
export interface TaskTransitionedEvent {
  readonly eventType: "TaskTransitioned";
  readonly taskId: string;
  readonly workspaceSlug: string;
  readonly fromStatus: TaskStatus;
  readonly toStatus: TaskStatus;
  readonly action: TaskAction;
  readonly actorName: string;
  readonly version: number;
  readonly occurredAt: string;
  readonly reason: string | null;
}

/**
 * TeamFlow 研发工单充血领域实体（Rich Domain Entity）
 *
 * 核心不变量（Domain Invariants）：
 * 1. status 只能通过表驱动 transition() 推进，外部不可直接篡改
 * 2. 当且仅当 status === "blocked" 时，blockedReason 非空
 * 3. 当 status === "done" 时，completedAt 非空；一旦 REOPEN 重开，completedAt 清零
 * 4. archived 为终态，拒绝任何出边流转
 * 5. 每次合法状态变更必然递增 version、更新 updatedAt 并产生一条 TaskTransitionedEvent
 */
export class TaskEntity {
  private _status: TaskStatus;
  private _blockedReason: BlockedReason | null;
  private _completedAt: string | null;
  private _version: number;
  private _updatedAt: string;
  private readonly _domainEvents: TaskTransitionedEvent[] = [];

  private constructor(
    public readonly id: string,
    public readonly workspaceSlug: string,
    public readonly title: string,
    public readonly priority: TaskPriority,
    public readonly assigneeName: string,
    public readonly createdAt: string,
  ) {
    this._status = "todo";
    this._blockedReason = null;
    this._completedAt = null;
    this._version = 1;
    this._updatedAt = createdAt;
  }

  public static create(id: string, input: CreateTaskInput, nowIso: string): TaskEntity {
    return new TaskEntity(
      id,
      input.workspaceSlug,
      input.title,
      input.priority,
      input.assigneeName,
      nowIso,
    );
  }

  public get status(): TaskStatus {
    return this._status;
  }

  public get version(): number {
    return this._version;
  }

  public getAllowedActions(): readonly TaskAction[] {
    return getAllowedTaskActions(this._status);
  }

  public transition(input: TransitionTaskInput, nowIso: string): TaskTransitionedEvent {
    const nextStatus = resolveNextTaskStatus(this._status, input.action);
    if (nextStatus === undefined) {
      const allowed = this.getAllowedActions();
      throw new TaskDomainError(
        TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
        409,
        "非法工单状态流转",
        `工单 ${this.id} 当前处于 "${this._status}"，不允许执行 "${input.action}"（允许动作: ${allowed.join(", ") || "无/已归档终态"}）`,
      );
    }

    // 守卫条件与不变量更新（全部在校验通过后再原子提交）
    let nextBlockedReason: BlockedReason | null = null;
    if (input.action === "BLOCK") {
      nextBlockedReason = BlockedReason.create(input.reason);
    }

    let nextCompletedAt = this._completedAt;
    if (nextStatus === "done") {
      nextCompletedAt = nowIso;
    } else if (input.action === "REOPEN") {
      nextCompletedAt = null;
    }

    const fromStatus = this._status;
    this._status = nextStatus;
    this._blockedReason = nextBlockedReason;
    this._completedAt = nextCompletedAt;
    this._version += 1;
    this._updatedAt = nowIso;

    const event: TaskTransitionedEvent = Object.freeze({
      eventType: "TaskTransitioned",
      taskId: this.id,
      workspaceSlug: this.workspaceSlug,
      fromStatus,
      toStatus: nextStatus,
      action: input.action,
      actorName: input.actorName ?? this.assigneeName,
      version: this._version,
      occurredAt: nowIso,
      reason: nextBlockedReason?.value ?? null,
    });
    this._domainEvents.push(event);
    return event;
  }

  /** 拉取并清空待发布的领域事件队列 */
  public pullDomainEvents(): readonly TaskTransitionedEvent[] {
    const events = [...this._domainEvents];
    this._domainEvents.length = 0;
    return events;
  }

  /** 导出只读 DTO 快照，确保外部无法反过来篡改实体内部状态 */
  public toDto(): TaskDto {
    return TaskDtoSchema.parse({
      id: this.id,
      workspaceSlug: this.workspaceSlug,
      title: this.title,
      status: this._status,
      priority: this.priority,
      assigneeName: this.assigneeName,
      blockedReason: this._blockedReason?.value ?? null,
      completedAt: this._completedAt,
      version: this._version,
      createdAt: this.createdAt,
      updatedAt: this._updatedAt,
    });
  }
}
