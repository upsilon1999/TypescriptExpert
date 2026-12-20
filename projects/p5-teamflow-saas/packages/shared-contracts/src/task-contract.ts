import { z } from "zod";

/**
 * TeamFlow 研发工单 6 态契约（为 L33 有限状态机 FSM 预留稳定枚举）
 */
export const TaskStatusSchema = z.enum([
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "archived",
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

export const TaskDtoSchema = z
  .object({
    id: z.string().min(1),
    workspaceSlug: WorkspaceSlugSchema,
    title: z.string().min(2).max(120),
    status: TaskStatusSchema,
    priority: TaskPrioritySchema,
    assigneeName: z.string().min(1).max(60),
    version: z.number().int().min(1),
    createdAt: z.string().datetime(),
  })
  .strict();

export const HealthSummarySchema = z
  .object({
    service: z.literal("teamflow-api"),
    status: z.literal("ok"),
    contractVersion: z.literal("1.0.0"),
    taskCount: z.number().int().nonnegative(),
  })
  .strict();

export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type CreateTaskInput = z.infer<typeof CreateTaskInputSchema>;
export type TaskDto = z.infer<typeof TaskDtoSchema>;
export type HealthSummary = z.infer<typeof HealthSummarySchema>;
