import {
  HABIT_CATEGORY_LABELS,
  type HabitCategory,
  type HabitItem,
} from "../../types/habit";
import { Card } from "../ui/Card";

export const INSIGHT_CATEGORY_ORDER: readonly HabitCategory[] = [
  "health",
  "learning",
  "focus",
  "mindfulness",
];

const CATEGORY_BAR_FILL: Readonly<Record<HabitCategory, string>> = {
  health: "#10b981",
  learning: "#4f46e5",
  focus: "#f59e0b",
  mindfulness: "#0ea5e9",
};

export interface CategoryCompletionDatum {
  readonly category: HabitCategory;
  readonly label: string;
  readonly totalCount: number;
  readonly activeCount: number;
  readonly completedCount: number;
  readonly ratePercent: number;
}

export interface StreakLeaderboardDatum {
  readonly id: string;
  readonly title: string;
  readonly category: HabitCategory;
  readonly streakDays: number;
  readonly barWidthPercent: number;
}

export function computeCategoryChartData(
  habits: readonly HabitItem[],
): readonly CategoryCompletionDatum[] {
  return INSIGHT_CATEGORY_ORDER.map((category) => {
    const items = habits.filter((h) => h.category === category);
    const activeItems = items.filter((h) => h.status !== "paused");
    const completedCount = activeItems.filter((h) => h.completedToday).length;
    const ratePercent =
      activeItems.length === 0
        ? 0
        : Math.round((completedCount / activeItems.length) * 100);

    return {
      category,
      label: HABIT_CATEGORY_LABELS[category],
      totalCount: items.length,
      activeCount: activeItems.length,
      completedCount,
      ratePercent,
    };
  });
}

export function computeStreakLeaderboard(
  habits: readonly HabitItem[],
  limit = 5,
): readonly StreakLeaderboardDatum[] {
  const sorted = habits
    .toSorted((a, b) => b.streakDays - a.streakDays)
    .slice(0, limit);
  const maxStreak = sorted.reduce(
    (max, item) => (item.streakDays > max ? item.streakDays : max),
    0,
  );
  const denominator = Math.max(1, maxStreak);

  return sorted.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    streakDays: item.streakDays,
    barWidthPercent:
      item.streakDays <= 0
        ? 0
        : Math.round((item.streakDays / denominator) * 100),
  }));
}

export interface HabitInsightsChartsProps {
  readonly habits: readonly HabitItem[];
  readonly selectedCategory: HabitCategory | "all";
  readonly onSelectCategory: (category: HabitCategory | "all") => void;
}

/**
 * 强类型、零黑盒重型依赖的无障碍 SVG 数据可视化图表组（L18）：
 * 1. 各分类今日活跃完成率柱状图（支持按钮点击筛选高亮）；
 * 2. 习惯连续坚持天数横向条形排行榜（全 0 天与空列表自动防除零）。
 */
export function HabitInsightsCharts({
  habits,
  selectedCategory,
  onSelectCategory,
}: HabitInsightsChartsProps) {
  const categoryData = computeCategoryChartData(habits);
  const leaderboard = computeStreakLeaderboard(habits);
  const plotHeight = 110;
  const baselineY = 142;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              各分类今日达成率柱状图
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              点击下方分类按钮可高亮该分类并联动过滤明细卡片
            </p>
          </div>
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => onSelectCategory("all")}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              selectedCategory === "all"
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            全部分类
          </button>
        </div>

        <svg
          role="img"
          aria-label="各分类今日活跃完成率柱状图"
          viewBox="0 0 420 185"
          className="mt-4 h-48 w-full"
        >
          <line
            x1="20"
            y1={baselineY}
            x2="400"
            y2={baselineY}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
          {categoryData.map((datum, index) => {
            const slotWidth = 92;
            const barWidth = 44;
            const x = 36 + index * slotWidth;
            const barHeight = Math.round((datum.ratePercent / 100) * plotHeight);
            const y = baselineY - barHeight;
            const isDimmed =
              selectedCategory !== "all" && selectedCategory !== datum.category;

            return (
              <g key={datum.category} opacity={isDimmed ? 0.35 : 1}>
                <rect
                  x={x}
                  y={baselineY - plotHeight}
                  width={barWidth}
                  height={plotHeight}
                  rx="6"
                  fill="#f1f5f9"
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx="6"
                  fill={CATEGORY_BAR_FILL[datum.category]}
                />
                <text
                  x={x + barWidth / 2}
                  y={Math.max(18, y - 6)}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#334155"
                >
                  {datum.ratePercent}%
                </text>
                <text
                  x={x + barWidth / 2}
                  y={baselineY + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#475569"
                >
                  {datum.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div
          role="group"
          aria-label="图表分类筛选"
          className="mt-3 flex flex-wrap gap-2"
        >
          {categoryData.map((datum) => {
            const isSelected = selectedCategory === datum.category;
            return (
              <button
                key={datum.category}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  onSelectCategory(isSelected ? "all" : datum.category)
                }
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  isSelected
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {datum.label} {datum.ratePercent}%
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <h3 className="text-sm font-semibold text-slate-900">
          习惯连续坚持排行（Top 5）
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          横向条形比例自动按当前最高连胜天数缩放，0 天记录安全展示不除零
        </p>

        {leaderboard.length === 0 ? (
          <p className="mt-8 text-center text-xs text-slate-500">
            暂无可展示的习惯连胜记录
          </p>
        ) : (
          <svg
            role="img"
            aria-label="习惯连续坚持天数排行榜"
            viewBox="0 0 420 190"
            className="mt-4 h-48 w-full"
          >
            {leaderboard.map((item, index) => {
              const rowY = 14 + index * 35;
              const maxBarWidth = 220;
              const barWidth = Math.round(
                (item.barWidthPercent / 100) * maxBarWidth,
              );
              const shortTitle =
                item.title.length > 10
                  ? `${item.title.slice(0, 10)}…`
                  : item.title;

              return (
                <g key={item.id}>
                  <text
                    x="8"
                    y={rowY + 15}
                    fontSize="11"
                    fill="#334155"
                    fontWeight="500"
                  >
                    {shortTitle}
                  </text>
                  <rect
                    x="136"
                    y={rowY + 4}
                    width={maxBarWidth}
                    height="14"
                    rx="7"
                    fill="#f1f5f9"
                  />
                  <rect
                    x="136"
                    y={rowY + 4}
                    width={barWidth}
                    height="14"
                    rx="7"
                    fill={CATEGORY_BAR_FILL[item.category]}
                  />
                  <text
                    x="366"
                    y={rowY + 15}
                    fontSize="11"
                    fontWeight="600"
                    fill="#475569"
                  >
                    {item.streakDays} 天
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </Card>
    </div>
  );
}
