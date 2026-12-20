import { TaskSummarySchema, type TaskSummary } from "./contracts.js";

/**
 * 反例前端：手抄了一份过期的后端接口类型，且直接用 as 强转 JSON.parse 结果。
 */
interface LegacyWebTask {
  readonly id: string;
  readonly title: string;
  readonly assigneeName: string;
  readonly priority: "low" | "medium" | "high";
}

export function renderLegacyTaskBadge(rawJson: string): string {
  // 危险反例：仅靠编译期断言强转外部 JSON，发生契约漂移时编译全绿但运行期崩溃
  const parsed = JSON.parse(rawJson) as LegacyWebTask;
  return `[${parsed.priority.toUpperCase()}] ${parsed.title} @${parsed.assigneeName.toUpperCase()}`;
}

/**
 * 正例前端：直接消费共享契约 TaskSummary（编译期联动 + 运行时守卫）。
 */
export function renderContractTaskBadge(task: TaskSummary): string {
  return `[${task.priority.toUpperCase()}] ${task.title} @${task.assigneeName.toUpperCase()}`;
}

export function parseContractResponse(rawUnknown: unknown):
  | { readonly ok: true; readonly data: TaskSummary }
  | { readonly ok: false; readonly issues: readonly string[] } {
  const result = TaskSummarySchema.safeParse(rawUnknown);
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
    };
  }
  return { ok: true, data: result.data };
}
