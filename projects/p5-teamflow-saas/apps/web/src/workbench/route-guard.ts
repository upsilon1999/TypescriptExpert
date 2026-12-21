import {
  hasWorkspacePermission,
  type WorkspacePermission,
  type WorkspaceRole,
} from "@ts-expert/p5-shared-contracts";

export type WorkbenchRouteId = "board" | "list" | "permissions";

export interface WorkbenchRouteDefinition {
  readonly routeId: WorkbenchRouteId;
  readonly subpath: string;
  readonly navLabel: string;
  /** 只要当前工作区角色具备列表中的任意一项权限即可进入该路由 */
  readonly requiredAnyPermissions: readonly WorkspacePermission[];
  readonly lazy: boolean;
  readonly estimatedSizeKb: number;
  readonly loadModule: () => Promise<string>;
}

export const WORKBENCH_ROUTE_REGISTRY: readonly WorkbenchRouteDefinition[] = [
  {
    routeId: "board",
    subpath: "board",
    navLabel: "看板视图",
    requiredAnyPermissions: ["task:read"],
    lazy: false,
    estimatedSizeKb: 120,
    loadModule: async () => "TeamflowKanbanBoardView",
  },
  {
    routeId: "list",
    subpath: "list",
    navLabel: "列表视图",
    requiredAnyPermissions: ["task:read"],
    lazy: false,
    estimatedSizeKb: 45,
    loadModule: async () => "TeamflowVirtualListView",
  },
  {
    routeId: "permissions",
    subpath: "settings/permissions",
    navLabel: "权限配置",
    requiredAnyPermissions: ["member:invite", "member:manage_role"],
    lazy: true,
    estimatedSizeKb: 155,
    loadModule: async () => "TeamflowPermissionsSettingsView",
  },
];

export type WorkbenchRouteGuardResult =
  | {
      readonly allowed: true;
      readonly routeId: WorkbenchRouteId;
      readonly workspaceSlug: string;
      readonly lazy: boolean;
    }
  | {
      readonly allowed: false;
      readonly statusCode: 403 | 404;
      readonly workspaceSlug: string | null;
      readonly reason: string;
    };

const WORKSPACE_ROUTE_PATTERN = /^\/w\/([a-z0-9-]+)\/(.+?)\/?$/;

export function canAccessRoute(role: WorkspaceRole, route: WorkbenchRouteDefinition): boolean {
  return route.requiredAnyPermissions.some((perm) => hasWorkspacePermission(role, perm));
}

/**
 * 路由级权限守卫：
 * - 解析 /w/:workspaceSlug/<subpath>
 * - 基于共享契约包 WORKSPACE_ROLE_PERMISSIONS 校验访问权限
 * - 无权时显式返回 403 拒绝结果供 UI 展示友好提示页，绝不静默白屏
 */
export function evaluateWorkbenchRoute(
  pathname: string,
  role: WorkspaceRole,
): WorkbenchRouteGuardResult {
  const match = WORKSPACE_ROUTE_PATTERN.exec(pathname.trim());
  if (!match) {
    return {
      allowed: false,
      statusCode: 404,
      workspaceSlug: null,
      reason: `未匹配到合法的工作台路径: ${pathname}`,
    };
  }

  const workspaceSlug = match[1]!;
  const subpath = match[2]!;
  const route = WORKBENCH_ROUTE_REGISTRY.find((item) => item.subpath === subpath);
  if (!route) {
    return {
      allowed: false,
      statusCode: 404,
      workspaceSlug,
      reason: `工作区 ${workspaceSlug} 下不存在子路由: ${subpath}`,
    };
  }

  if (!canAccessRoute(role, route)) {
    return {
      allowed: false,
      statusCode: 403,
      workspaceSlug,
      reason: `当前角色 ${role} 无权访问「${route.navLabel}」（需要 ${route.requiredAnyPermissions.join(" 或 ")}）`,
    };
  }

  return {
    allowed: true,
    routeId: route.routeId,
    workspaceSlug,
    lazy: route.lazy,
  };
}

export interface WorkbenchNavItem {
  readonly routeId: WorkbenchRouteId;
  readonly label: string;
  readonly href: string;
  readonly lazy: boolean;
}

/** 按当前角色动态裁剪工作台左侧导航菜单 */
export function getVisibleWorkbenchNavItems(
  workspaceSlug: string,
  role: WorkspaceRole,
): readonly WorkbenchNavItem[] {
  return WORKBENCH_ROUTE_REGISTRY.filter((route) => canAccessRoute(role, route)).map((route) => ({
    routeId: route.routeId,
    label: route.navLabel,
    href: `/w/${workspaceSlug}/${route.subpath}`,
    lazy: route.lazy,
  }));
}

export interface BundleBudgetReport {
  readonly totalAllSyncKb: number;
  readonly initialLazyKb: number;
  readonly budgetKb: number;
  readonly withinBudget: boolean;
}

/** 核验路由级代码分割后的首屏同步 JS 包体是否守住预算红线 */
export function evaluateWorkbenchBundleBudget(budgetKb = 250): BundleBudgetReport {
  const totalAllSyncKb = WORKBENCH_ROUTE_REGISTRY.reduce((sum, r) => sum + r.estimatedSizeKb, 0);
  const initialLazyKb = WORKBENCH_ROUTE_REGISTRY.filter((r) => !r.lazy).reduce(
    (sum, r) => sum + r.estimatedSizeKb,
    0,
  );
  return {
    totalAllSyncKb,
    initialLazyKb,
    budgetKb,
    withinBudget: initialLazyKb <= budgetKb,
  };
}

export async function loadWorkbenchRouteModule(routeId: WorkbenchRouteId): Promise<string> {
  const route = WORKBENCH_ROUTE_REGISTRY.find((item) => item.routeId === routeId);
  if (!route) {
    throw new Error(`未知工作台路由模块: ${routeId}`);
  }
  return route.loadModule();
}
