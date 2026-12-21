import { pathToFileURL } from "node:url";

export interface VirtualWindowInput {
  readonly totalCount: number;
  readonly itemHeightPx: number;
  readonly viewportHeightPx: number;
  readonly scrollTopPx: number;
  readonly overscan: number;
}

export interface VirtualWindow {
  readonly totalHeightPx: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly visibleCount: number;
  readonly offsetTopPx: number;
  readonly paddingBottomPx: number;
}

/** 1) 固定行高虚拟列表窗口引擎：严格 O(1) 计算，保持总滚动高度守恒 */
export function computeVirtualWindow(input: VirtualWindowInput): VirtualWindow {
  const totalCount = Math.max(0, Math.floor(input.totalCount));
  const itemHeightPx = Math.max(1, Math.floor(input.itemHeightPx));
  const viewportHeightPx = Math.max(itemHeightPx, Math.floor(input.viewportHeightPx));
  const overscan = Math.max(0, Math.floor(input.overscan));
  const totalHeightPx = totalCount * itemHeightPx;

  if (totalCount === 0) {
    return { totalHeightPx: 0, startIndex: 0, endIndex: 0, visibleCount: 0, offsetTopPx: 0, paddingBottomPx: 0 };
  }

  const maxScrollTop = Math.max(0, totalHeightPx - viewportHeightPx);
  const clampedScrollTop = Math.min(Math.max(0, input.scrollTopPx), maxScrollTop);
  const rawStart = Math.floor(clampedScrollTop / itemHeightPx);
  const visibleRows = Math.ceil(viewportHeightPx / itemHeightPx);

  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(totalCount, rawStart + visibleRows + overscan);
  const visibleCount = endIndex - startIndex;
  const offsetTopPx = startIndex * itemHeightPx;
  const paddingBottomPx = totalHeightPx - offsetTopPx - visibleCount * itemHeightPx;

  return { totalHeightPx, startIndex, endIndex, visibleCount, offsetTopPx, paddingBottomPx };
}

/** 2) 模拟 React Profiler 渲染计数：顶层大状态雪崩 vs 状态下沉隔离 */
export function simulateTypingProfiler(rowCount: number, keystrokes: number): {
  readonly monolithStoreRowRenders: number;
  readonly colocatedStateRowRenders: number;
  readonly searchBoxRenders: number;
} {
  let monolithStoreRowRenders = 0;
  let colocatedStateRowRenders = 0;
  let searchBoxRenders = 0;

  for (let i = 0; i < keystrokes; i += 1) {
    // 反例：搜索草稿放在顶层大 Store，每次按键整棵树与全部列表行重渲染
    monolithStoreRowRenders += 1 + rowCount;
    // 正例：草稿下沉到搜索框叶组件，列表行完全不订阅草稿状态
    searchBoxRenders += 1;
    colocatedStateRowRenders += 0;
  }

  return { monolithStoreRowRenders, colocatedStateRowRenders, searchBoxRenders };
}

export interface RouteChunkSpec {
  readonly routeId: string;
  readonly sizeKb: number;
  readonly lazy: boolean;
  readonly load: () => Promise<string>;
}

export const INITIAL_BUDGET_KB = 250;

export const ROUTE_CHUNKS: readonly RouteChunkSpec[] = [
  { routeId: "board", sizeKb: 140, lazy: false, load: async () => "KanbanBoardModule" },
  { routeId: "list", sizeKb: 40, lazy: false, load: async () => "VirtualListModule" },
  { routeId: "settings-permissions", sizeKb: 160, lazy: true, load: async () => "PermissionsSettingsModule" },
  { routeId: "audit-export", sizeKb: 200, lazy: true, load: async () => "AuditExportModule" },
];

/** 3) 首屏 JS 体积预算体检：区分同步首屏包与路由级按需懒加载分块 */
export function evaluateBundleBudget(chunks: readonly RouteChunkSpec[], budgetKb: number): {
  readonly totalAllSyncKb: number;
  readonly initialLazyKb: number;
  readonly savedPercent: number;
  readonly withinBudget: boolean;
} {
  const totalAllSyncKb = chunks.reduce((sum, c) => sum + c.sizeKb, 0);
  const initialLazyKb = chunks.filter((c) => !c.lazy).reduce((sum, c) => sum + c.sizeKb, 0);
  const savedPercent = totalAllSyncKb === 0 ? 0 : Math.round(((totalAllSyncKb - initialLazyKb) / totalAllSyncKb) * 1000) / 10;
  return {
    totalAllSyncKb,
    initialLazyKb,
    savedPercent,
    withinBudget: initialLazyKb <= budgetKb,
  };
}

export async function runDemo(): Promise<void> {
  const totalTasks = 10_000;
  console.log("=== 实验 1：10,000 条工单全量渲染 vs 虚拟列表（视口 560px / 行高 56px / overscan 3） ===");
  const topWin = computeVirtualWindow({ totalCount: totalTasks, itemHeightPx: 56, viewportHeightPx: 560, scrollTopPx: 0, overscan: 3 });
  const midWin = computeVirtualWindow({ totalCount: totalTasks, itemHeightPx: 56, viewportHeightPx: 560, scrollTopPx: 280_000, overscan: 3 });
  console.log(`  全量渲染 DOM 行节点数: ${totalTasks}（首屏直接阻塞主线程排版）`);
  console.log(`  虚拟列表 [顶部 scrollTop=0]      挂载行数: ${topWin.visibleCount} (索引 ${topWin.startIndex}..${topWin.endIndex - 1}), offsetTop=${topWin.offsetTopPx}px, totalHeight=${topWin.totalHeightPx}px`);
  console.log(`  虚拟列表 [中段 scrollTop=280000] 挂载行数: ${midWin.visibleCount} (索引 ${midWin.startIndex}..${midWin.endIndex - 1}), offsetTop=${midWin.offsetTopPx}px, paddingBottom=${midWin.paddingBottomPx}px`);

  console.log("\n=== 实验 2：React Profiler 视角 — 连续输入 5 个搜索字符的重渲染对比 ===");
  const prof = simulateTypingProfiler(totalTasks, 5);
  console.log(`  [反例] 顶层大状态存搜索草稿 -> 累计组件渲染次数: ${prof.monolithStoreRowRenders}`);
  console.log(`  [正例] 搜索草稿状态下沉隔离 -> 搜索框渲染: ${prof.searchBoxRenders} 次, 列表行重渲染: ${prof.colocatedStateRowRenders} 次`);

  console.log("\n=== 实验 3：路由级懒加载代码分割与首屏预算体检（预算 <= 250 KB） ===");
  const budget = evaluateBundleBudget(ROUTE_CHUNKS, INITIAL_BUDGET_KB);
  console.log(`  全量打入主包: ${budget.totalAllSyncKb} KB -> 超出预算!`);
  console.log(`  路由懒加载首屏: ${budget.initialLazyKb} KB (瘦身 ${budget.savedPercent}%) -> 预算达标: ${budget.withinBudget}`);
  const permChunk = ROUTE_CHUNKS.find((c) => c.routeId === "settings-permissions");
  if (permChunk) {
    console.log(`  用户点击权限设置页后按需加载模块: ${await permChunk.load()}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runDemo();
}
