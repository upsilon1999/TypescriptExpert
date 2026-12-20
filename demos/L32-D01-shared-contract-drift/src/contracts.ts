import { z } from "zod";

/**
 * 模拟 packages/shared-contracts：前后端共用的唯一契约真相源（SSOT）
 */
export const TaskPrioritySchema = z.enum(["low", "medium", "high"]);

export const TaskSummarySchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    assigneeName: z.string().min(1),
    priority: TaskPrioritySchema,
  })
  .strict();

export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type TaskSummary = z.infer<typeof TaskSummarySchema>;
