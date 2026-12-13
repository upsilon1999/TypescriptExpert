export interface DashboardHeaderProps {
  readonly appName: string;
  readonly snapshotDate: string;
  readonly completedTodayCount: number;
  readonly activeHabitsCount: number;
}

export function DashboardHeader({
  appName,
  snapshotDate,
  completedTodayCount,
  activeHabitsCount,
}: DashboardHeaderProps) {
  const allActiveDone =
    activeHabitsCount > 0 && completedTodayCount === activeHabitsCount;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Phase 2 · P2 静态看板骨架（L12）
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {appName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            数据快照日期：{snapshotDate} · 严格遵循单向数据流 UI = f(state)
          </p>
        </div>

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
      </div>
    </header>
  );
}
