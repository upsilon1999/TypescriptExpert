import {
  TaskPrioritySchema,
  TaskStatusSchema,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
} from "@ts-expert/p5-shared-contracts";

export interface WorkbenchFilterState {
  readonly status: TaskStatus | "all";
  readonly priority: TaskPriority | "all";
  readonly q: string;
  readonly taskId: string | null;
}

const VALID_STATUS_SET: ReadonlySet<string> = new Set<string>(TaskStatusSchema.options);
const VALID_PRIORITY_SET: ReadonlySet<string> = new Set<string>(TaskPrioritySchema.options);
const TASK_ID_PATTERN = /^TF-\d{4,}$/;
const MAX_QUERY_LENGTH = 60;

export const DEFAULT_WORKBENCH_FILTER: WorkbenchFilterState = {
  status: "all",
  priority: "all",
  q: "",
  taskId: null,
};

/**
 * 将浏览器地址栏查询串（URLSearchParams）解析为强类型筛选与详情抽屉深链接状态。
 * 地址栏属于不可信外部输入边界，任何非法枚举或超长参数均自动安全回退默认值。
 */
export function parseWorkbenchSearchParams(rawSearch: string): WorkbenchFilterState {
  const params = new URLSearchParams(rawSearch);
  const rawStatus = params.get("status");
  const rawPriority = params.get("priority");
  const rawQuery = (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const rawTaskId = params.get("taskId");

  return {
    status: rawStatus !== null && VALID_STATUS_SET.has(rawStatus) ? (rawStatus as TaskStatus) : "all",
    priority:
      rawPriority !== null && VALID_PRIORITY_SET.has(rawPriority)
        ? (rawPriority as TaskPriority)
        : "all",
    q: rawQuery,
    taskId: rawTaskId !== null && TASK_ID_PATTERN.test(rawTaskId) ? rawTaskId : null,
  };
}

/**
 * 将筛选与抽屉状态规范化回写为 URL 查询串：
 * 省略处于默认值的字段，让分享给同事的深链接保持简短纯净。
 */
export function serializeWorkbenchSearchParams(state: WorkbenchFilterState): string {
  const params = new URLSearchParams();
  if (state.status !== "all") params.set("status", state.status);
  if (state.priority !== "all") params.set("priority", state.priority);
  const cleanQ = state.q.trim().slice(0, MAX_QUERY_LENGTH);
  if (cleanQ.length > 0) params.set("q", cleanQ);
  if (state.taskId !== null && TASK_ID_PATTERN.test(state.taskId)) {
    params.set("taskId", state.taskId);
  }
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}

/** 基于 URL 筛选真相源对内存中的工单集合执行纯函数过滤 */
export function filterTasksByUrlState(
  tasks: readonly TaskDto[],
  filter: WorkbenchFilterState,
): readonly TaskDto[] {
  const normalizedQ = filter.q.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filter.status !== "all" && task.status !== filter.status) return false;
    if (filter.priority !== "all" && task.priority !== filter.priority) return false;
    if (normalizedQ.length > 0) {
      const haystack = `${task.id} ${task.title} ${task.assigneeName}`.toLowerCase();
      if (!haystack.includes(normalizedQ)) return false;
    }
    return true;
  });
}
