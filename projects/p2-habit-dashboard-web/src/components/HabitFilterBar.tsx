import type {
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "../state/habit-reducer";
import { HABIT_CATEGORY_LABELS, HABIT_STATUS_LABELS } from "../types/habit";

export interface HabitFilterBarProps {
  readonly filters: HabitFilterState;
  readonly matchedCount: number;
  readonly totalCount: number;
  readonly hasActiveFilter: boolean;
  readonly onCategoryChange: (category: HabitFilterCategory) => void;
  readonly onStatusChange: (status: HabitFilterStatus) => void;
  readonly onSearchChange: (query: string) => void;
  readonly onResetFilters: () => void;
}

const CATEGORY_OPTIONS: readonly {
  readonly value: HabitFilterCategory;
  readonly label: string;
}[] = [
  { value: "all", label: "全部分类" },
  { value: "health", label: HABIT_CATEGORY_LABELS.health },
  { value: "learning", label: HABIT_CATEGORY_LABELS.learning },
  { value: "focus", label: HABIT_CATEGORY_LABELS.focus },
  { value: "mindfulness", label: HABIT_CATEGORY_LABELS.mindfulness },
];

const STATUS_OPTIONS: readonly {
  readonly value: HabitFilterStatus;
  readonly label: string;
}[] = [
  { value: "all", label: "全部状态" },
  { value: "active", label: HABIT_STATUS_LABELS.active },
  { value: "completed", label: HABIT_STATUS_LABELS.completed },
  { value: "paused", label: HABIT_STATUS_LABELS.paused },
];

export function HabitFilterBar({
  filters,
  matchedCount,
  totalCount,
  hasActiveFilter,
  onCategoryChange,
  onStatusChange,
  onSearchChange,
  onResetFilters,
}: HabitFilterBarProps) {
  return (
    <section
      aria-label="多维筛选工具栏"
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <label
            htmlFor="habit-search-input"
            className="shrink-0 text-xs font-medium text-slate-600"
          >
            关键词搜索
          </label>
          <input
            id="habit-search-input"
            type="search"
            value={filters.searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="输入习惯标题或说明（如：TypeScript、晨跑）"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-xs text-slate-500" data-filter-summary="true">
            当前显示 {matchedCount} / {totalCount} 项
          </span>
          <button
            type="button"
            data-action="reset-filters"
            disabled={!hasActiveFilter}
            onClick={onResetFilters}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            重置筛选
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按分类筛选">
          <span className="mr-1 text-xs font-medium text-slate-500">分类：</span>
          {CATEGORY_OPTIONS.map((option) => {
            const isSelected = filters.category === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-filter-category={option.value}
                aria-pressed={isSelected}
                onClick={() => onCategoryChange(option.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  isSelected
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按状态筛选">
          <span className="mr-1 text-xs font-medium text-slate-500">状态：</span>
          {STATUS_OPTIONS.map((option) => {
            const isSelected = filters.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-filter-status={option.value}
                aria-pressed={isSelected}
                onClick={() => onStatusChange(option.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  isSelected
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
