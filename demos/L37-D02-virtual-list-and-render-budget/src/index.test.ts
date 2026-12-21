import { describe, expect, it } from "vitest";
import {
  computeVirtualWindow,
  evaluateBundleBudget,
  INITIAL_BUDGET_KB,
  ROUTE_CHUNKS,
  simulateTypingProfiler,
} from "./index.js";

describe("L37-D02 虚拟列表窗口引擎、状态下沉与首屏分包预算", () => {
  it("10,000 条列表在顶部与中段滚动均仅挂载 O(1) 行且总高度严格守恒", () => {
    const win = computeVirtualWindow({
      totalCount: 10_000,
      itemHeightPx: 56,
      viewportHeightPx: 560,
      scrollTopPx: 280_000,
      overscan: 3,
    });
    expect(win.visibleCount).toBe(16);
    expect(win.startIndex).toBe(4997);
    expect(win.endIndex).toBe(5013);
    expect(win.offsetTopPx + win.visibleCount * 56 + win.paddingBottomPx).toBe(win.totalHeightPx);
    expect(win.totalHeightPx).toBe(560_000);
  });

  it("状态下沉彻底消除输入搜索草稿引发的 10,000 行无辜重渲染", () => {
    const result = simulateTypingProfiler(10_000, 5);
    expect(result.monolithStoreRowRenders).toBe(50_005);
    expect(result.colocatedStateRowRenders).toBe(0);
    expect(result.searchBoxRenders).toBe(5);
  });

  it("路由级懒加载将首屏包体压至 250 KB 预算以内", async () => {
    const report = evaluateBundleBudget(ROUTE_CHUNKS, INITIAL_BUDGET_KB);
    expect(report.totalAllSyncKb).toBe(540);
    expect(report.initialLazyKb).toBe(180);
    expect(report.withinBudget).toBe(true);
    const perm = ROUTE_CHUNKS.find((c) => c.routeId === "settings-permissions");
    expect(await perm?.load()).toBe("PermissionsSettingsModule");
  });
});
