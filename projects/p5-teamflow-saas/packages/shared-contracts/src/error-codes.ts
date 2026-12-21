import { z } from "zod";

/**
 * TeamFlow 前后端共享业务错误码（单一真相源）
 */
export const TEAMFLOW_ERROR_CODES = {
  VALIDATION_FAILED: "TEAMFLOW_VALIDATION_FAILED",
  TASK_NOT_FOUND: "TEAMFLOW_TASK_NOT_FOUND",
  WORKSPACE_ACCESS_DENIED: "TEAMFLOW_WORKSPACE_ACCESS_DENIED",
  VERSION_CONFLICT: "TEAMFLOW_VERSION_CONFLICT",
  ILLEGAL_TASK_TRANSITION: "TEAMFLOW_ILLEGAL_TASK_TRANSITION",
  DOMAIN_INVARIANT_VIOLATION: "TEAMFLOW_DOMAIN_INVARIANT_VIOLATION",
} as const;

export const TeamflowErrorCodeSchema = z.enum([
  TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
  TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND,
  TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
  TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
  TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
  TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
]);

export const ProblemDetailsSchema = z
  .object({
    type: z.string().min(1),
    title: z.string().min(1),
    status: z.number().int().min(400).max(599),
    detail: z.string().min(1),
    code: TeamflowErrorCodeSchema,
  })
  .strict();

export type TeamflowErrorCode = z.infer<typeof TeamflowErrorCodeSchema>;
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;
