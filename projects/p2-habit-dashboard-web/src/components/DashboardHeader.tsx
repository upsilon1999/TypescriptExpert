import type { ReactNode } from "react";

export interface DashboardHeaderProps {
  readonly appName: string;
  readonly snapshotDate: string;
  readonly completedTodayCount: number;
  readonly activeHabitsCount: number;
  /** 右侧组合插槽：调用方可按需放入视图切换、密度选择等工具条，不与顶栏硬耦合 */
  readonly actions?: ReactNode;
}

export function DashboardHeader({
  appName,
  snapshotDate,
  completedTodayCount,
  activeHabitsCount,
  actions,
}: DashboardHeaderProps) {
  const allActiveDone =
    activeHabitsCount > 0 && completedTodayCount === activeHabitsCount;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Phase 2 · P2 复杂表单工程与 Zod 强类型校验（L16）
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {appName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            数据快照日期：{snapshotDate} · React Hook Form + Zod + 通用 UI 原语 + 本地持久化
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              allActiveDone
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
            }`}
          >
            {allActiveDone
              ? `今日活跃目标已全数达成（${completedTodayCount}/${activeHabitsCount}）`
              : `今日进度：${completedTodayCount} / ${activeHabitsCount} 项活跃习惯已完成`}
          </div>
          {actions !== undefined && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>
      </div>
    </header>
  );
}
