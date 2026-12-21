import {
  canRoleExecuteTaskAction,
  ERROR_I18N_CATALOG,
  formatLocalizedProblem,
  getAllowedTaskActions,
  type ProblemDetails,
  type SupportedLocale,
  type TaskAction,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
  type TeamflowErrorCode,
  type WorkspaceRole,
  type WorkspaceSummary,
} from "@ts-expert/p5-shared-contracts";

/**
 * 使用 Readonly<Record<Union, string>> 强制穷尽覆盖共享契约中的所有状态/动作/优先级/角色/错误码。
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

export const TASK_ACTION_LABELS: Readonly<Record<TaskAction, string>> = {
  START_WORK: "开始开发",
  SUBMIT_REVIEW: "提交评审",
  REQUEST_CHANGES: "打回修改",
  BLOCK: "标记阻塞",
  UNBLOCK: "解除阻塞",
  COMPLETE: "确认完成",
  REOPEN: "重新打开",
  ARCHIVE: "归档工单",
};

export const TASK_PRIORITY_LABELS: Readonly<Record<TaskPriority, string>> = {
  low: "低优先级",
  medium: "中优先级",
  high: "高优先级",
  urgent: "紧急",
};

export const WORKSPACE_ROLE_LABELS: Readonly<Record<WorkspaceRole, string>> = {
  owner: "所有者",
  admin: "管理员",
  member: "成员",
  viewer: "只读访客",
};

export const ERROR_CODE_BANNERS: Readonly<Record<TeamflowErrorCode, string>> =
  ERROR_I18N_CATALOG["zh-CN"];

export interface TaskActionButtonViewModel {
  readonly action: TaskAction;
  readonly label: string;
}

export interface TaskCardViewModel {
  readonly id: string;
  readonly heading: string;
  readonly statusLabel: string;
  readonly priorityLabel: string;
  readonly assigneeDisplay: string;
  readonly versionTag: string;
  readonly blockedNotice: string | null;
  readonly availableActions: readonly TaskActionButtonViewModel[];
}

export interface WorkspaceSwitcherItemViewModel {
  readonly slug: string;
  readonly label: string;
  readonly roleLabel: string;
  readonly isActive: boolean;
}

export function toTaskCardViewModel(
  task: TaskDto,
  role: WorkspaceRole = "viewer",
): TaskCardViewModel {
  return {
    id: task.id,
    heading: `[${task.id}] ${task.title}`,
    statusLabel: TASK_STATUS_LABELS[task.status],
    priorityLabel: TASK_PRIORITY_LABELS[task.priority],
    assigneeDisplay: `@${task.assigneeName}`,
    versionTag: `v${task.version}`,
    blockedNotice: task.blockedReason !== null ? `阻塞原因：${task.blockedReason}` : null,
    availableActions: getAllowedTaskActions(task.status)
      .filter((action) => canRoleExecuteTaskAction(role, action))
      .map((action) => ({
        action,
        label: TASK_ACTION_LABELS[action],
      })),
  };
}

export function toWorkspaceSwitcherViewModel(
  workspaces: readonly WorkspaceSummary[],
  activeSlug: string,
): readonly WorkspaceSwitcherItemViewModel[] {
  return workspaces.map((ws) => ({
    slug: ws.slug,
    label: `${ws.name} (${ws.slug})`,
    roleLabel: WORKSPACE_ROLE_LABELS[ws.role],
    isActive: ws.slug === activeSlug,
  }));
}

export function formatProblemBanner(
  problem: ProblemDetails,
  locale: SupportedLocale = "zh-CN",
): string {
  return formatLocalizedProblem(problem, locale);
}
