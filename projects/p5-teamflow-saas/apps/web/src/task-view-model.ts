import {
  TEAMFLOW_ERROR_CODES,
  type ProblemDetails,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
  type TeamflowErrorCode,
} from "@ts-expert/p5-shared-contracts";

/**
 * 使用 Readonly<Record<Union, string>> 强制穷尽覆盖共享契约中的所有状态/优先级/错误码。
 * 一旦 packages/shared-contracts 新增枚举值，前端 apps/web 编译会立刻报错提醒同步 UI 文案。
 */
export const TASK_STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  todo: "待办",
  in_progress: "进行中",
  in_review: "评审中",
  blocked: "已阻塞",
  done: "已完成",
  archived: "已归档",
};

export const TASK_PRIORITY_LABELS: Readonly<Record<TaskPriority, string>> = {
  low: "低优先级",
  medium: "中优先级",
  high: "高优先级",
  urgent: "紧急",
};

export const ERROR_CODE_BANNERS: Readonly<Record<TeamflowErrorCode, string>> = {
  [TEAMFLOW_ERROR_CODES.VALIDATION_FAILED]: "提交内容格式不符合要求，请检查标红字段。",
  [TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND]: "目标工单不存在或已被归档清理。",
  [TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED]: "你当前没有权限访问该工作区数据。",
  [TEAMFLOW_ERROR_CODES.VERSION_CONFLICT]: "该工单已被同事更新，请刷新最新内容后重试。",
};

export interface TaskCardViewModel {
  readonly id: string;
  readonly heading: string;
  readonly statusLabel: string;
  readonly priorityLabel: string;
  readonly assigneeDisplay: string;
  readonly versionTag: string;
}

export function toTaskCardViewModel(task: TaskDto): TaskCardViewModel {
  return {
    id: task.id,
    heading: `[${task.id}] ${task.title}`,
    statusLabel: TASK_STATUS_LABELS[task.status],
    priorityLabel: TASK_PRIORITY_LABELS[task.priority],
    assigneeDisplay: `@${task.assigneeName}`,
    versionTag: `v${task.version}`,
  };
}

export function formatProblemBanner(problem: ProblemDetails): string {
  return `${ERROR_CODE_BANNERS[problem.code]}（错误码：${problem.code}）`;
}
