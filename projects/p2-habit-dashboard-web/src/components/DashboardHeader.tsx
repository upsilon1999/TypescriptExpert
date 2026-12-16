import type { ReactNode } from "react";

export interface DashboardHeaderProps {
  readonly appName: string;
  readonly snapshotDate: string;
  readonly completedTodayCount: number;
  readonly activeHabitsCount: number;
  readonly isSyncing?: boolean;
  /** 导航插槽：承载 React Router <NavLink> 多页面主导航 */
  readonly navigation?: ReactNode;
  /** 右侧组合插槽：调用方可按需放入视图切换、密度选择等工具条，不与顶栏硬耦合 */
  readonly actions?: ReactNode;
}

export function DashboardHeader({
  appName,
  snapshotDate,
  completedTodayCount,
  activeHabitsCount,
  isSyncing = false,
  navigation,
  actions,
}: DashboardHeaderProps) {
  const allActiveDone =
    activeHabitsCount > 0 && completedTodayCount === activeHabitsCount;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-5xl px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Phase 2 · P2 现代前端工程架构验收版（L18）
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {appName}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              数据快照日期：{snapshotDate} · React 19 + Router v7 + TanStack Query v5 + Testing Library
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              data-header-progress="true"
              className={`rounded-full px-4 py-2 text-sm font-medium ${
                allActiveDone
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
              }`}
            >
              {allActiveDone
                ? `今日活跃目标已全数达成（${completedTodayCount}/${activeHabitsCount}）`
                : `今日进度：${completedTodayCount} / ${activeHabitsCount} 项活跃习惯已完成`}
              {isSyncing && (
                <span className="ml-2 text-xs opacity-75">· 同步中...</span>
              )}
            </div>
            {actions !== undefined && (
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            )}
          </div>
        </div>

        {navigation !== undefined && (
          <nav
            aria-label="主导航"
            className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
          >
            {navigation}
          </nav>
        )}
      </div>
    </header>
  );
}
