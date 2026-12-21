import { z } from "zod";

/**
 * TeamFlow 研发工单 6 态契约（L32 预留，L33 正式接入强类型表驱动有限状态机 FSM）
 */
export const TaskStatusSchema = z.enum([
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "archived",
]);

/**
 * 研发工单状态机触发动作集合（前后端共享单一真相源）
 */
export const TaskActionSchema = z.enum([
  "START_WORK",
  "SUBMIT_REVIEW",
  "REQUEST_CHANGES",
  "BLOCK",
  "UNBLOCK",
  "COMPLETE",
  "REOPEN",
  "ARCHIVE",
]);

export const TaskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export const WorkspaceSlugSchema = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[a-z0-9-]+$/, "工作区标识仅允许小写字母、数字和连字符");

export const CreateTaskInputSchema = z
  .object({
    workspaceSlug: WorkspaceSlugSchema,
    title: z.string().trim().min(2).max(120),
    priority: TaskPrioritySchema,
    assigneeName: z.string().trim().min(1).max(60),
  })
  .strict();

export const TransitionTaskInputSchema = z
  .object({
    action: TaskActionSchema,
    reason: z.string().max(200).optional(),
    actorName: z.string().trim().min(1).max(60).optional(),
    expectedVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const TaskDtoSchema = z
  .object({
    id: z.string().min(1),
    workspaceSlug: WorkspaceSlugSchema,
    title: z.string().min(2).max(120),
    status: TaskStatusSchema,
    priority: TaskPrioritySchema,
    assigneeName: z.string().min(1).max(60),
    blockedReason: z.string().min(2).max(200).nullable(),
    completedAt: z.string().datetime().nullable(),
    version: z.number().int().min(1),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export const HealthSummarySchema = z
  .object({
    service: z.literal("teamflow-api"),
    status: z.literal("ok"),
    contractVersion: z.literal("1.1.0"),
    taskCount: z.number().int().nonnegative(),
  })
  .strict();

export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type TaskAction = z.infer<typeof TaskActionSchema>;
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type CreateTaskInput = z.infer<typeof CreateTaskInputSchema>;
export type TransitionTaskInput = z.infer<typeof TransitionTaskInputSchema>;
export type TaskDto = z.infer<typeof TaskDtoSchema>;
export type HealthSummary = z.infer<typeof HealthSummarySchema>;

/**
 * TeamFlow 研发工单 6 态强类型转移表（纯数据拓扑，零框架/Node 依赖）
 * - 编译期：Record<TaskStatus, ...> 强制覆盖全部 6 个状态，漏写任一状态即刻编译报错
 * - 运行期：后端 TaskEntity 与前端操作按钮共用同一份合法流转真相源
 */
export const TASK_TRANSITION_TABLE: Readonly<
  Record<TaskStatus, Readonly<Partial<Record<TaskAction, TaskStatus>>>>
> = {
  todo: {
    START_WORK: "in_progress",
    ARCHIVE: "archived",
  },
  in_progress: {
    SUBMIT_REVIEW: "in_review",
    BLOCK: "blocked",
    ARCHIVE: "archived",
  },
  in_review: {
    COMPLETE: "done",
    REQUEST_CHANGES: "in_progress",
    BLOCK: "blocked",
  },
  blocked: {
    UNBLOCK: "in_progress",
    ARCHIVE: "archived",
  },
  done: {
    REOPEN: "in_progress",
    ARCHIVE: "archived",
  },
  archived: {},
};

/** 派生指定状态下允许执行的全部动作列表（零类型断言） */
export function getAllowedTaskActions(status: TaskStatus): readonly TaskAction[] {
  return TaskActionSchema.options.filter((action) => TASK_TRANSITION_TABLE[status][action] !== undefined);
}

/** O(1) 查表解析下一状态；若非法则返回 undefined */
export function resolveNextTaskStatus(status: TaskStatus, action: TaskAction): TaskStatus | undefined {
  return TASK_TRANSITION_TABLE[status][action];
}

/** 将工单版本号编码为标准 HTTP ETag（例如 version=2 -> '"v2"'） */
export function formatTaskEtag(version: number): string {
  return `"v${version}"`;
}

const IF_MATCH_VERSION_RE = /^(?:W\/)?"v([1-9]\d*)"$/;

/** 解析 HTTP If-Match 请求头中的乐观锁版本号（支持强/弱 ETag） */
export function parseIfMatchVersion(ifMatchHeader: string | undefined): number | undefined {
  if (ifMatchHeader === undefined) return undefined;
  const match = IF_MATCH_VERSION_RE.exec(ifMatchHeader.trim());
  if (match?.[1] === undefined) return undefined;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : undefined;
}
