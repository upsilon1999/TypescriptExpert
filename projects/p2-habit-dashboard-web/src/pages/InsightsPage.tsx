import { useState } from "react";
import { Link } from "react-router";
import {
  computeCategoryChartData,
  HabitInsightsCharts,
} from "../components/insights/HabitInsightsCharts";
import { Card } from "../components/ui/Card";
import { computeDashboardSummary } from "../data/mock-habits";
import { useHabitRepository } from "../queries/HabitRepositoryContext";
import { useHabitsQuery } from "../queries/habit-queries";
import {
  HABIT_FREQUENCY_LABELS,
  resolveHabitFrequency,
  type HabitCategory,
  type HabitFrequency,
} from "../types/habit";

const FREQUENCY_ORDER: readonly HabitFrequency[] = [
  "daily",
  "weekdays",
  "custom",
];

/**
 * 数据洞察路由页（/insights，L18 升级版）：
 * - 直接复用 habitKeys.lists() 缓存零重复请求；
 * - 集成无障碍交互式 SVG 柱状图与连胜排行条形图，支持点击分类高亮联动过滤；
 * - 在 App.tsx 中通过 React.lazy + Suspense 实现路由级按需代码分割。
 */
export function InsightsPage() {
  const repository = useHabitRepository();
  const habitsQuery = useHabitsQuery(repository);
  const [selectedCategory, setSelectedCategory] = useState<
    HabitCategory | "all"
  >("all");

  if (habitsQuery.isPending) {
    return (
      <Card
        role="status"
        dataAttributes={{ "data-loading-state": "insights" }}
        className="p-8 text-center text-sm text-slate-500"
      >
        正在同步习惯洞察数据...
      </Card>
    );
  }

  if (habitsQuery.isError) {
    return (
      <Card role="alert" tone="warning" className="p-6 text-sm">
        <p className="font-semibold">加载洞察数据失败：{habitsQuery.error.message}</p>
        <button
          type="button"
          data-action="retry-insights"
          onClick={() => void habitsQuery.refetch()}
          className="mt-3 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
        >
          重新加载
        </button>
      </Card>
    );
  }

  const habits = habitsQuery.data;
  const summary = computeDashboardSummary(habits);
  const categoryStats = computeCategoryChartData(habits);
  const visibleCategoryStats =
    selectedCategory === "all"
      ? categoryStats
      : categoryStats.filter((item) => item.category === selectedCategory);

  return (
    <section aria-label="习惯数据洞察" data-page="insights" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            数据洞察与分类分布
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            本页与今日看板共享同一份 TanStack Query 缓存（零重复拉取），当前总计 {summary.totalHabits} 项习惯，活跃完成率 {summary.completionRatePercent}%。
          </p>
        </div>
        <Link
          to="/"
          data-action="insights-back-home"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          ← 返回今日看板
        </Link>
      </div>

      <HabitInsightsCharts
        habits={habits}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold text-slate-900">按习惯分类统计</h3>
          <div className="mt-4 space-y-3">
            {visibleCategoryStats.map((stat) => (
              <div key={stat.category} data-insight-category={stat.category}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {stat.label}（{stat.totalCount} 项）
                  </span>
                  <span className="text-slate-500">
                    今日完成 {stat.completedCount}/{stat.activeCount}（
                    {stat.ratePercent}%）
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${stat.ratePercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-slate-900">按打卡频率分布</h3>
          <div className="mt-4 space-y-3">
            {FREQUENCY_ORDER.map((freq) => {
              const count = habits.filter(
                (h) => resolveHabitFrequency(h) === freq,
              ).length;
              const percent =
                habits.length === 0
                  ? 0
                  : Math.round((count / habits.length) * 100);

              return (
                <div key={freq} data-insight-frequency={freq}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {HABIT_FREQUENCY_LABELS[freq]}
                    </span>
                    <span className="text-slate-500">
                      {count} 项（占 {percent}%）
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </section>
  );
}
