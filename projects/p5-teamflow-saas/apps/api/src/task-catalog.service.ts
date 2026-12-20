import {
  CreateTaskInputSchema,
  HealthSummarySchema,
  ProblemDetailsSchema,
  TaskDtoSchema,
  TEAMFLOW_ERROR_CODES,
  type HealthSummary,
  type ProblemDetails,
  type TaskDto,
} from "@ts-expert/p5-shared-contracts";

export type ServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly problem: ProblemDetails };

/**
 * TeamFlow 后端工单目录服务骨架（L32 专注共享契约出/入参联动；
 * 复杂有限状态机与多租户持久化将在 L33–L34 增量接入）
 */
export class TaskCatalogService {
  private readonly tasks: TaskDto[] = [];
  private sequence = 1;

  public createTask(rawInput: unknown, nowIso = new Date().toISOString()): ServiceResult<TaskDto> {
    const parsed = CreateTaskInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      const problem = ProblemDetailsSchema.parse({
        type: "https://teamflow.example.com/errors/validation",
        title: "工单入参校验失败",
        status: 400,
        detail,
        code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
      });
      return { ok: false, problem };
    }

    const dto = TaskDtoSchema.parse({
      id: `TF-${String(this.sequence).padStart(4, "0")}`,
      workspaceSlug: parsed.data.workspaceSlug,
      title: parsed.data.title,
      status: "todo",
      priority: parsed.data.priority,
      assigneeName: parsed.data.assigneeName,
      version: 1,
      createdAt: nowIso,
    });

    this.sequence += 1;
    this.tasks.push(dto);
    return { ok: true, data: dto };
  }

  public listTasksByWorkspace(workspaceSlug: string): readonly TaskDto[] {
    return this.tasks.filter((task) => task.workspaceSlug === workspaceSlug);
  }

  public getHealthSummary(): HealthSummary {
    return HealthSummarySchema.parse({
      service: "teamflow-api",
      status: "ok",
      contractVersion: "1.0.0",
      taskCount: this.tasks.length,
    });
  }
}
