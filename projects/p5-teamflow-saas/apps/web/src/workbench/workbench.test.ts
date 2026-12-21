import { describe, expect, it } from "vitest";
import {
  TEAMFLOW_ERROR_CODES,
  type TaskDto,
  type WorkspaceMember,
} from "@ts-expert/p5-shared-contracts";
import {
  evaluateWorkbenchBundleBudget,
  evaluateWorkbenchRoute,
  getVisibleWorkbenchNavItems,
  loadWorkbenchRouteModule,
} from "./route-guard.js";
import {
  parseWorkbenchSearchParams,
  serializeWorkbenchSearchParams,
} from "./url-filter-state.js";
import { computeVirtualWindow } from "./virtual-list.js";
import {
  buildKanbanBoardView,
  buildPermissionsSettingsView,
  buildTaskDetailDrawerView,
  buildVirtualListView,
} from "./workbench-views.js";

function makeTask(index: number, overrides: Partial<TaskDto> = {}): TaskDto {
  const id = `TF-${String(index + 1).padStart(4, "0")}`;
  return {
    id,
    workspaceSlug: "acme-eng",
    title: `研发任务 #${index + 1}`,
    status: index % 3 === 0 ? "todo" : index % 3 === 1 ? "in_progress" : "blocked",
    priority: index % 2 === 0 ? "high" : "medium",
    assigneeName: index % 2 === 0 ? "Alice" : "Bob",
    blockedReason: index % 3 === 2 ? "等待上游网关发版" : null,
    completedAt: null,
    version: 1,
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
    ...overrides,
  };
}

describe("P5 前端工作台架构：权限路由、URL 状态真相源、万级虚拟列表与四大视图", () => {
  it("路由级权限守卫正确放行/拦截各角色，并守住 250 KB 首屏分包预算", async () => {
    expect(evaluateWorkbenchRoute("/w/acme-eng/board", "viewer")).toEqual({
      allowed: true,
      routeId: "board",
      workspaceSlug: "acme-eng",
      lazy: false,
    });
    expect(evaluateWorkbenchRoute("/w/acme-eng/settings/permissions", "member")).toMatchObject({
      allowed: false,
      statusCode: 403,
    });
    expect(evaluateWorkbenchRoute("/w/acme-eng/settings/permissions", "admin")).toEqual({
      allowed: true,
      routeId: "permissions",
      workspaceSlug: "acme-eng",
      lazy: true,
    });
    expect(evaluateWorkbenchRoute("/w/acme-eng/unknown", "owner")).toMatchObject({
      allowed: false,
      statusCode: 404,
    });

    expect(getVisibleWorkbenchNavItems("acme-eng", "viewer").map((i) => i.routeId)).toEqual([
      "board",
      "list",
    ]);
    expect(getVisibleWorkbenchNavItems("acme-eng", "owner").map((i) => i.routeId)).toEqual([
      "board",
      "list",
      "permissions",
    ]);

    const budget = evaluateWorkbenchBundleBudget(250);
    expect(budget.initialLazyKb).toBe(165);
    expect(budget.totalAllSyncKb).toBe(320);
    expect(budget.withinBudget).toBe(true);
    expect(await loadWorkbenchRouteModule("permissions")).toBe("TeamflowPermissionsSettingsView");
  });

  it("URLSearchParams 双向同步筛选与详情抽屉深链接，恶意参数安全回退默认值", () => {
    const valid = parseWorkbenchSearchParams("?status=blocked&priority=high&q=支付&taskId=TF-0042");
    expect(valid).toEqual({
      status: "blocked",
      priority: "high",
      q: "支付",
      taskId: "TF-0042",
    });
    expect(serializeWorkbenchSearchParams(valid)).toBe(
      "?status=blocked&priority=high&q=%E6%94%AF%E4%BB%98&taskId=TF-0042",
    );

    const tampered = parseWorkbenchSearchParams("?status=HACKED&priority=SUPER&taskId=bad-id&q=  ");
    expect(tampered).toEqual({
      status: "all",
      priority: "all",
      q: "",
      taskId: null,
    });
    expect(serializeWorkbenchSearchParams(tampered)).toBe("");
  });

  it("10,000 条工单列表走虚拟列表仅投影 O(1) 可视行，总滚动高度严格守恒", () => {
    const tasks = Array.from({ length: 10_000 }, (_, i) => makeTask(i));
    const filter = parseWorkbenchSearchParams("");
    const listView = buildVirtualListView(tasks, filter, "member", {
      itemHeightPx: 56,
      viewportHeightPx: 560,
      scrollTopPx: 280_000,
      overscan: 3,
    });

    expect(listView.totalMatched).toBe(10_000);
    expect(listView.window.visibleCount).toBe(16);
    expect(listView.visibleRows).toHaveLength(16);
    expect(listView.visibleRows[0]?.index).toBe(4997);
    expect(listView.visibleRows[0]?.topPx).toBe(4997 * 56);
    expect(
      listView.window.offsetTopPx +
        listView.window.visibleCount * 56 +
        listView.window.paddingBottomPx,
    ).toBe(listView.window.totalHeightPx);
    expect(computeVirtualWindow({ totalCount: 0, itemHeightPx: 56, viewportHeightPx: 560, scrollTopPx: 0 }).visibleCount).toBe(0);
  });

  it("看板视图、详情抽屉深链接与权限配置工作台（含最后一位 owner 锁定）协同工作", () => {
    const tasks = [makeTask(0), makeTask(1), makeTask(2)];
    const board = buildKanbanBoardView(tasks, parseWorkbenchSearchParams("?priority=high"), "viewer");
    expect(board.totalMatched).toBe(2);
    // viewer 按钮级裁剪：不暴露任何写操作按钮
    expect(board.columns.find((c) => c.status === "todo")?.cards[0]?.availableActions).toEqual([]);

    const drawer = buildTaskDetailDrawerView(
      tasks,
      parseWorkbenchSearchParams("?taskId=TF-0001"),
      "member",
      {
        type: "https://teamflow.dev/errors/version-conflict",
        title: "Conflict",
        status: 409,
        code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
        detail: "版本已过期",
      },
    );
    expect(drawer.isOpen).toBe(true);
    if (drawer.isOpen && drawer.found) {
      expect(drawer.etag).toBe('"v1"');
      expect(drawer.conflictBanner?.recommendedAction).toBe("REFRESH_AND_RETRY");
      expect(drawer.card.availableActions.map((a) => a.action)).toEqual(["START_WORK"]);
    }

    const members: readonly WorkspaceMember[] = [
      {
        workspaceSlug: "acme-eng",
        userId: "u-alice",
        email: "alice@acme.com",
        displayName: "Alice",
        role: "owner",
        joinedAt: "2026-12-21T00:00:00.000Z",
      },
      {
        workspaceSlug: "acme-eng",
        userId: "u-bob",
        email: "bob@acme.com",
        displayName: "Bob",
        role: "member",
        joinedAt: "2026-12-21T00:00:00.000Z",
      },
    ];

    const denied = buildPermissionsSettingsView("acme-eng", "member", members);
    expect(denied).toMatchObject({ allowed: false, statusCode: 403 });

    const adminView = buildPermissionsSettingsView("acme-eng", "admin", members);
    expect(adminView.allowed).toBe(true);
    if (adminView.allowed) {
      expect(adminView.canInviteMembers).toBe(true);
      expect(adminView.canManageRoles).toBe(false);
      expect(adminView.members.every((m) => !m.canChangeRole)).toBe(true);
    }

    const ownerView = buildPermissionsSettingsView("acme-eng", "owner", members);
    expect(ownerView.allowed).toBe(true);
    if (ownerView.allowed) {
      expect(ownerView.ownerCount).toBe(1);
      // 唯一 owner 被显式锁定不可降级，普通成员允许调角色
      expect(ownerView.members[0]?.canChangeRole).toBe(false);
      expect(ownerView.members[0]?.lockReason).toContain("至少需保留 1 位所有者");
      expect(ownerView.members[1]?.canChangeRole).toBe(true);
    }
  });
});
