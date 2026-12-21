import { pathToFileURL } from "node:url";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type Permission = "task:read" | "task:create" | "task:archive" | "member:manage_role";
export type ViewMode = "board" | "list";
export type TaskStatusFilter = "all" | "todo" | "in_progress" | "blocked" | "done";

/** 编译期穷尽锁死 4 种角色的权限矩阵（漏写任一角色立刻报 TS2741） */
export const ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, readonly Permission[]>> = {
  owner: ["task:read", "task:create", "task:archive", "member:manage_role"],
  admin: ["task:read", "task:create", "task:archive"],
  member: ["task:read", "task:create"],
  viewer: ["task:read"],
};

export interface RoutePolicy {
  readonly routeId: "board" | "list" | "permissions";
  readonly path: string;
  readonly requiredPermission: Permission;
}

export const WORKBENCH_ROUTES: readonly RoutePolicy[] = [
  { routeId: "board", path: "/w/acme-eng/board", requiredPermission: "task:read" },
  { routeId: "list", path: "/w/acme-eng/list", requiredPermission: "task:read" },
  { routeId: "permissions", path: "/w/acme-eng/settings/permissions", requiredPermission: "member:manage_role" },
];

export type RouteGuardDecision =
  | { readonly allowed: true; readonly routeId: RoutePolicy["routeId"] }
  | { readonly allowed: false; readonly statusCode: 403 | 404; readonly reason: string };

export function hasPermission(role: WorkspaceRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** 1) 路由级权限守卫：无权访问返回显式 403 降级态，绝不静默白屏 */
export function evaluateRouteGuard(path: string, role: WorkspaceRole): RouteGuardDecision {
  const matched = WORKBENCH_ROUTES.find((route) => route.path === path);
  if (!matched) {
    return { allowed: false, statusCode: 404, reason: `未匹配到工作台路由: ${path}` };
  }
  if (!hasPermission(role, matched.requiredPermission)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: `角色 ${role} 缺少 ${matched.requiredPermission} 权限，禁止进入 ${matched.routeId}`,
    };
  }
  return { allowed: true, routeId: matched.routeId };
}

/** 2) 按钮级权限裁剪：前端隐藏按钮提升体验，但后端必须独立做二次兜底 */
export function getVisibleToolbarActions(role: WorkspaceRole): readonly string[] {
  const actions: string[] = [];
  if (hasPermission(role, "task:create")) actions.push("新建工单");
  if (hasPermission(role, "task:archive")) actions.push("归档工单");
  if (hasPermission(role, "member:manage_role")) actions.push("成员权限配置");
  return actions;
}

export function simulateBackendManageRole(role: WorkspaceRole): { readonly status: 200 | 403; readonly message: string } {
  return hasPermission(role, "member:manage_role")
    ? { status: 200, message: "后端放行：角色已更新" }
    : { status: 403, message: "后端硬拦截：403 权限不足（即使绕过前端按钮也无法越权）" };
}

export interface WorkbenchUrlState {
  readonly view: ViewMode;
  readonly status: TaskStatusFilter;
  readonly q: string;
  readonly taskId: string | null;
}

const VALID_VIEWS: ReadonlySet<string> = new Set<ViewMode>(["board", "list"]);
const VALID_STATUSES: ReadonlySet<string> = new Set<TaskStatusFilter>(["all", "todo", "in_progress", "blocked", "done"]);
const TASK_ID_PATTERN = /^TF-\d{4,}$/;

/** 3) URLSearchParams 作为筛选与详情抽屉的唯一真相源（地址栏属外部输入，必须白名单校验） */
export function parseFilterFromSearchParams(rawQuery: string): WorkbenchUrlState {
  const params = new URLSearchParams(rawQuery);
  const rawView = params.get("view");
  const rawStatus = params.get("status");
  const rawQ = (params.get("q") ?? "").trim().slice(0, 40);
  const rawTaskId = params.get("taskId");

  return {
    view: rawView !== null && VALID_VIEWS.has(rawView) ? (rawView as ViewMode) : "board",
    status: rawStatus !== null && VALID_STATUSES.has(rawStatus) ? (rawStatus as TaskStatusFilter) : "all",
    q: rawQ,
    taskId: rawTaskId !== null && TASK_ID_PATTERN.test(rawTaskId) ? rawTaskId : null,
  };
}

/** 规范化回写地址栏：省略默认值，保持分享链接干净可读 */
export function serializeFilterToSearchParams(state: WorkbenchUrlState): string {
  const params = new URLSearchParams();
  if (state.view !== "board") params.set("view", state.view);
  if (state.status !== "all") params.set("status", state.status);
  if (state.q.length > 0) params.set("q", state.q);
  if (state.taskId !== null) params.set("taskId", state.taskId);
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}

export function runDemo(): void {
  console.log("=== 实验 1：路由级权限守卫（同一路由，不同角色） ===");
  for (const role of ["viewer", "member", "admin", "owner"] as const) {
    const decision = evaluateRouteGuard("/w/acme-eng/settings/permissions", role);
    console.log(`  [${role.padEnd(6)}] ->`, decision.allowed ? `200 放行 (${decision.routeId})` : `${decision.statusCode} ${decision.reason}`);
  }

  console.log("\n=== 实验 2：按钮级权限裁剪 vs 后端独立兜底 ===");
  for (const role of ["viewer", "member", "owner"] as const) {
    console.log(`  [${role.padEnd(6)}] 可见按钮:`, getVisibleToolbarActions(role).join(" / ") || "(仅只读查看)");
  }
  console.log("  [绕过UI直调] member 直接 curl 改角色 ->", simulateBackendManageRole("member"));

  console.log("\n=== 实验 3：URLSearchParams 筛选/抽屉深链接与恶意参数安全回退 ===");
  const validShareUrl = "?view=list&status=blocked&q=支付&taskId=TF-0042";
  const parsedValid = parseFilterFromSearchParams(validShareUrl);
  console.log("  正常深链解析:", JSON.stringify(parsedValid));
  console.log("  回写规范化 URL:", serializeFilterToSearchParams(parsedValid));

  const tamperedUrl = "?view=evil&status=HACKED&taskId=../../etc/passwd&q=  超时  ";
  const parsedSafe = parseFilterFromSearchParams(tamperedUrl);
  console.log("  恶意篡改 URL 解析（安全回退）:", JSON.stringify(parsedSafe));
  console.log("  回写净化后 URL:", serializeFilterToSearchParams(parsedSafe));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runDemo();
}
