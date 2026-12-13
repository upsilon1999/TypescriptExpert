import { DashboardHeader } from "./components/DashboardHeader";
import { HabitCard } from "./components/HabitCard";
import { SummaryCard } from "./components/SummaryCard";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
}

export function App({
  habits = INITIAL_HABITS,
  snapshotDate = SNAPSHOT_DATE,
}: AppProps) {
  const summary = computeDashboardSummary(habits);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <DashboardHeader
        appName="HabitFlow 习惯追踪面板"
        snapshotDate={snapshotDate}
        completedTodayCount={summary.completedTodayCount}
        activeHabitsCount={summary.activeHabits}
      />

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        <section aria-label="核心统计概览">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              label="今日活跃完成率"
              value={`${summary.completionRatePercent}%`}
              hint={`已完成 ${summary.completedTodayCount} / ${summary.activeHabits} 项活跃习惯`}
              accent="indigo"
            />
            <SummaryCard
              label="今日已打卡"
              value={`${summary.completedTodayCount} 项`}
              hint="仅统计处于活跃状态的习惯"
              accent="emerald"
            />
            <SummaryCard
              label="最长连续坚持"
              value={`${summary.longestStreakDays} 天`}
              hint="来自当前快照中的最佳连胜记录"
              accent="amber"
            />
            <SummaryCard
              label="追踪习惯总数"
              value={`${summary.totalHabits} 项`}
              hint={`含 ${summary.totalHabits - summary.activeHabits} 项暂停中习惯`}
              accent="slate"
            />
          </div>
        </section>

        <section aria-label="习惯卡片列表">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <span className="text-xs text-slate-500">
              当前为 L12 静态快照视图 · 点击打卡与多维筛选将在 L13 接入
            </span>
          </div>

          {habits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                当前还没有追踪任何习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                后续课程中，你将通过表单亲手创建并持久化属于自己的每日习惯。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {habits.map((item) => (
                <HabitCard key={item.id} habit={item} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
