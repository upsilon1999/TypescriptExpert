import { z } from "zod";

export type TenantSlug = "acme-eng" | "beta-labs";
export type WorkspaceRole = "owner" | "member" | "viewer";
export type TaskStatus = "todo" | "in_progress" | "in_review" | "blocked" | "done" | "archived";
export type TaskAction = "start" | "submit_review" | "block" | "resume" | "complete" | "archive";

export interface AuthenticatedActor {
  readonly userId: string;
  readonly email: string;
  readonly tenantSlug: TenantSlug;
  readonly role: WorkspaceRole;
}

export interface OpsTaskRecord {
  readonly id: string;
  readonly tenantSlug: TenantSlug;
  readonly title: string;
  readonly status: TaskStatus;
  readonly blockedReason?: string;
  readonly createdBy: string;
  readonly createdAtMs: number;
  readonly version: number;
}

export const CreateTaskInputSchema = z
  .object({
    title: z.string().trim().min(2, "工单标题至少需要 2 个字符").max(80, "工单标题不能超过 80 个字符"),
    tenantSlug: z.enum(["acme-eng", "beta-labs"]).optional(),
  })
  .strict();

export const TransitionTaskInputSchema = z
  .object({
    action: z.enum(["start", "submit_review", "block", "resume", "complete", "archive"]),
    reason: z.string().trim().optional(),
  })
  .strict();

const TASK_TRANSITION_TABLE: Readonly<Record<TaskStatus, Partial<Readonly<Record<TaskAction, TaskStatus>>>>> = {
  todo: { start: "in_progress", block: "blocked" },
  in_progress: { submit_review: "in_review", block: "blocked", complete: "done" },
  in_review: { complete: "done", block: "blocked" },
  blocked: { resume: "in_progress" },
  done: { archive: "archived" },
  archived: {},
};

export class TaskOpsError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  public constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class MultiTenantTaskOpsService {
  private readonly tasks = new Map<string, OpsTaskRecord>();
  private sequence = 1000;

  public constructor() {
    this.seedInitialTasks();
  }

  private seedInitialTasks(): void {
    const now = Date.now();
    const seed: readonly OpsTaskRecord[] = [
      {
        id: "TF-1001",
        tenantSlug: "acme-eng",
        title: "配置核心支付主链路 E2E 回归",
        status: "todo",
        createdBy: "alice@acme.dev",
        createdAtMs: now - 30 * 60_000,
        version: 1,
      },
      {
        id: "TF-2001",
        tenantSlug: "beta-labs",
        title: "Beta 租户机密财务对账任务",
        status: "todo",
        createdBy: "bob@beta.dev",
        createdAtMs: now - 30 * 60_000,
        version: 1,
      },
    ];
    for (const item of seed) {
      this.tasks.set(item.id, item);
    }
    this.sequence = 1001;
  }

  public listTasks(actor: AuthenticatedActor): readonly OpsTaskRecord[] {
    return Array.from(this.tasks.values()).filter((task) => task.tenantSlug === actor.tenantSlug);
  }

  public createTask(actor: AuthenticatedActor, rawInput: unknown): OpsTaskRecord {
    if (actor.role === "viewer") {
      throw new TaskOpsError(403, "INSUFFICIENT_WORKSPACE_ROLE", "只读成员无权创建工单");
    }
    const parsed = CreateTaskInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new TaskOpsError(400, "VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "入参校验失败");
    }
    if (parsed.data.tenantSlug && parsed.data.tenantSlug !== actor.tenantSlug) {
      throw new TaskOpsError(403, "CROSS_TENANT_FORBIDDEN", "禁止向其他企业租户写入工单");
    }

    this.sequence += 1;
    const created: OpsTaskRecord = {
      id: `TF-${this.sequence}`,
      tenantSlug: actor.tenantSlug,
      title: parsed.data.title,
      status: "todo",
      createdBy: actor.email,
      createdAtMs: Date.now(),
      version: 1,
    };
    this.tasks.set(created.id, created);
    return created;
  }

  public transitionTask(actor: AuthenticatedActor, taskId: string, rawInput: unknown): OpsTaskRecord {
    if (actor.role === "viewer") {
      throw new TaskOpsError(403, "INSUFFICIENT_WORKSPACE_ROLE", "只读成员无权流转工单状态");
    }
    const parsed = TransitionTaskInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new TaskOpsError(400, "VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "状态流转参数非法");
    }

    const existing = this.tasks.get(taskId);
    // 隐蔽 404：对跨租户或不存在工单统一返回 404，防止探测其他企业 ID
    if (!existing || existing.tenantSlug !== actor.tenantSlug) {
      throw new TaskOpsError(404, "TASK_NOT_FOUND", `未在当前工作区找到工单 ${taskId}`);
    }

    const nextStatus = TASK_TRANSITION_TABLE[existing.status][parsed.data.action];
    if (!nextStatus) {
      throw new TaskOpsError(
        409,
        "ILLEGAL_TASK_TRANSITION",
        `工单处于 ${existing.status} 状态时禁止执行 ${parsed.data.action}`,
      );
    }

    if (nextStatus === "blocked") {
      if (!parsed.data.reason || parsed.data.reason.length === 0) {
        throw new TaskOpsError(422, "BLOCKED_REASON_REQUIRED", "流转到 blocked 状态必须填写非空阻塞原因");
      }
      const blockedRecord: OpsTaskRecord = {
        ...existing,
        status: nextStatus,
        blockedReason: parsed.data.reason,
        version: existing.version + 1,
      };
      this.tasks.set(existing.id, blockedRecord);
      return blockedRecord;
    }

    const updated: OpsTaskRecord = {
      id: existing.id,
      tenantSlug: existing.tenantSlug,
      title: existing.title,
      status: nextStatus,
      createdBy: existing.createdBy,
      createdAtMs: existing.createdAtMs,
      version: existing.version + 1,
    };
    this.tasks.set(existing.id, updated);
    return updated;
  }
}
