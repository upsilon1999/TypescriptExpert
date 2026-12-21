import {
  formatTaskEtag,
  hasWorkspacePermission,
  TaskStatusSchema,
  type ProblemDetails,
  type SupportedLocale,
  type TaskDto,
  type TaskStatus,
  type WorkspaceMember,
  type WorkspaceRole,
} from "@ts-expert/p5-shared-contracts";
import {
  buildConflictResolutionBanner,
  type ConflictResolutionBanner,
} from "../realtime/task-board-sync.js";
import {
  TASK_STATUS_LABELS,
  toTaskCardViewModel,
  WORKSPACE_ROLE_LABELS,
  type TaskCardViewModel,
} from "../task-view-model.js";
import { evaluateWorkbenchRoute } from "./route-guard.js";
import {
  filterTasksByUrlState,
  type WorkbenchFilterState,
} from "./url-filter-state.js";
import {
  computeVirtualWindow,
  sliceVirtualWindow,
  type VirtualRowSlice,
  type VirtualWindowMetrics,
} from "./virtual-list.js";

export interface KanbanColumnViewModel {
  readonly status: TaskStatus;
  readonly label: string;
  readonly count: number;
  readonly cards: readonly TaskCardViewModel[];
}

export interface KanbanBoardViewModel {
  readonly totalMatched: number;
  readonly columns: readonly KanbanColumnViewModel[];
}

/** 1) 看板视图模型：按 6 态分组，受 URL 筛选与当前角色按钮裁剪共同驱动 */
export function buildKanbanBoardView(
  tasks: readonly TaskDto[],
  filter: WorkbenchFilterState,
  role: WorkspaceRole,
): KanbanBoardViewModel {
  const filtered = filterTasksByUrlState(tasks, filter);
  const grouped = new Map<TaskStatus, TaskCardViewModel[]>();
  for (const status of TaskStatusSchema.options) {
    grouped.set(status, []);
  }
  for (const task of filtered) {
    grouped.get(task.status)?.push(toTaskCardViewModel(task, role));
  }

  return {
    totalMatched: filtered.length,
    columns: TaskStatusSchema.options.map((status) => {
      const cards = grouped.get(status) ?? [];
      return {
        status,
        label: TASK_STATUS_LABELS[status],
        count: cards.length,
        cards,
      };
    }),
  };
}

export interface VirtualListViewport {
  readonly itemHeightPx: number;
  readonly viewportHeightPx: number;
  readonly scrollTopPx: number;
  readonly overscan?: number;
}

export interface VirtualListViewModel {
  readonly totalMatched: number;
  readonly window: VirtualWindowMetrics;
  readonly visibleRows: readonly VirtualRowSlice<TaskCardViewModel>[];
}

/** 2) 虚拟列表视图模型：面对万级工单仅对当前可视窗口行执行卡片投影（O(1) 渲染成本） */
export function buildVirtualListView(
  tasks: readonly TaskDto[],
  filter: WorkbenchFilterState,
  role: WorkspaceRole,
  viewport: VirtualListViewport,
): VirtualListViewModel {
  const filtered = filterTasksByUrlState(tasks, filter);
  const window = computeVirtualWindow({
    totalCount: filtered.length,
    itemHeightPx: viewport.itemHeightPx,
    viewportHeightPx: viewport.viewportHeightPx,
    scrollTopPx: viewport.scrollTopPx,
    ...(viewport.overscan !== undefined ? { overscan: viewport.overscan } : {}),
  });
  const rawSlices = sliceVirtualWindow(filtered, window, viewport.itemHeightPx);
  const visibleRows = rawSlices.map((slice) => ({
    index: slice.index,
    topPx: slice.topPx,
    item: toTaskCardViewModel(slice.item, role),
  }));

  return {
    totalMatched: filtered.length,
    window,
    visibleRows,
  };
}

export type TaskDetailDrawerViewModel =
  | { readonly isOpen: false }
  | {
      readonly isOpen: true;
      readonly found: false;
      readonly requestedTaskId: string;
      readonly emptyMessage: string;
    }
  | {
      readonly isOpen: true;
      readonly found: true;
      readonly card: TaskCardViewModel;
      readonly etag: string;
      readonly workspaceSlug: string;
      readonly updatedAt: string;
      readonly conflictBanner: ConflictResolutionBanner | null;
    };

/** 3) 详情抽屉视图模型：由 URL ?taskId= 深链接驱动开关，携带 ETag 与 409 冲突横幅 */
export function buildTaskDetailDrawerView(
  tasks: readonly TaskDto[],
  filter: WorkbenchFilterState,
  role: WorkspaceRole,
  conflictProblem?: ProblemDetails,
  locale: SupportedLocale = "zh-CN",
): TaskDetailDrawerViewModel {
  if (filter.taskId === null) {
    return { isOpen: false };
  }
  const target = tasks.find((t) => t.id === filter.taskId);
  if (!target) {
    return {
      isOpen: true,
      found: false,
      requestedTaskId: filter.taskId,
      emptyMessage: `未在当前工作区找到工单 ${filter.taskId}（可能已被归档移除或无权查看）`,
    };
  }
  return {
    isOpen: true,
    found: true,
    card: toTaskCardViewModel(target, role),
    etag: formatTaskEtag(target.version),
    workspaceSlug: target.workspaceSlug,
    updatedAt: target.updatedAt,
    conflictBanner:
      conflictProblem !== undefined ? buildConflictResolutionBanner(conflictProblem, locale) : null,
  };
}

export interface PermissionMemberRowViewModel {
  readonly userId: string;
  readonly displayName: string;
  readonly email: string;
  readonly role: WorkspaceRole;
  readonly roleLabel: string;
  readonly canChangeRole: boolean;
  readonly lockReason: string | null;
}

export type PermissionsSettingsViewModel =
  | {
      readonly allowed: false;
      readonly statusCode: 403 | 404;
      readonly reason: string;
    }
  | {
      readonly allowed: true;
      readonly workspaceSlug: string;
      readonly canInviteMembers: boolean;
      readonly canManageRoles: boolean;
      readonly ownerCount: number;
      readonly members: readonly PermissionMemberRowViewModel[];
    };

/**
 * 4) 权限配置工作台视图模型：
 * - 先过路由级权限守卫（member/viewer 直接返回 403 降级态）
 * - admin 可邀请成员但不可修改角色；owner 可改角色且自动锁定最后一位 owner 防止产生孤儿工作区
 */
export function buildPermissionsSettingsView(
  workspaceSlug: string,
  actorRole: WorkspaceRole,
  members: readonly WorkspaceMember[],
): PermissionsSettingsViewModel {
  const guard = evaluateWorkbenchRoute(`/w/${workspaceSlug}/settings/permissions`, actorRole);
  if (!guard.allowed) {
    return {
      allowed: false,
      statusCode: guard.statusCode,
      reason: guard.reason,
    };
  }

  const canInviteMembers = hasWorkspacePermission(actorRole, "member:invite");
  const canManageRoles = hasWorkspacePermission(actorRole, "member:manage_role");
  const ownerCount = members.filter((m) => m.role === "owner").length;

  return {
    allowed: true,
    workspaceSlug,
    canInviteMembers,
    canManageRoles,
    ownerCount,
    members: members.map((member) => {
      const isSoleOwner = member.role === "owner" && ownerCount <= 1;
      const canChangeRole = canManageRoles && !isSoleOwner;
      let lockReason: string | null = null;
      if (!canManageRoles) {
        lockReason = "仅工作区所有者可调整成员角色";
      } else if (isSoleOwner) {
        lockReason = "工作区至少需保留 1 位所有者，无法直接降级";
      }
      return {
        userId: member.userId,
        displayName: member.displayName,
        email: member.email,
        role: member.role,
        roleLabel: WORKSPACE_ROLE_LABELS[member.role],
        canChangeRole,
        lockReason,
      };
    }),
  };
}
