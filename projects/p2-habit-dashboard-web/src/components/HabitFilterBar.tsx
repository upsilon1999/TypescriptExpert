import { useRef } from "react";
import { useKeyboardShortcut } from "../hooks/use-keyboard-shortcut";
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
  /** 当 Modal 弹窗打开时暂停筛选栏的 "/" 与 "Escape" 快捷键，防止误拉焦点或误清筛选 */
  readonly disableShortcuts?: boolean;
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
  disableShortcuts = false,
}: HabitFilterBarProps) {
  // 用 useRef 挂载真实 DOM 节点，供快捷键直接调用 .focus() / .blur()
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 快捷键 1：非输入状态下按 "/" 阻止默认字符输入并一键聚焦搜索框（弹窗打开时暂停）
  useKeyboardShortcut({
    key: "/",
    enabled: !disableShortcuts,
    preventDefault: true,
    onTrigger: () => {
      searchInputRef.current?.focus();
    },
  });

  // 快捷键 2：按 "Escape" 允许在搜索框聚焦时清空筛选并退出焦点（弹窗打开时暂停）
  useKeyboardShortcut({
    key: "Escape",
    enabled: !disableShortcuts,
    ignoreWhenTyping: false,
    onTrigger: () => {
      if (hasActiveFilter) {
        onResetFilters();
      }
      if (document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    },
  });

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
            ref={searchInputRef}
            id="habit-search-input"
            type="search"
            value={filters.searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="输入习惯标题或说明（按 / 快速聚焦，Esc 重置）"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          <span
            className="hidden shrink-0 items-center gap-1 text-xs text-slate-400 lg:inline-flex"
            aria-hidden="true"
          >
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
              /
            </kbd>
            聚焦 ·
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
              Esc
            </kbd>
            重置
          </span>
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
