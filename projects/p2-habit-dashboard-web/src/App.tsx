import { useReducer } from "react";
import { DashboardHeader } from "./components/DashboardHeader";
import { HabitCard } from "./components/HabitCard";
import { HabitFilterBar } from "./components/HabitFilterBar";
import { SummaryCard } from "./components/SummaryCard";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import {
  createInitialBoardState,
  habitBoardReducer,
  hasActiveFilters,
  selectFilteredHabits,
} from "./state/habit-reducer";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
}

export function App({
  habits = INITIAL_HABITS,
  snapshotDate = SNAPSHOT_DATE,
}: AppProps) {
  const [boardState, dispatch] = useReducer(
    habitBoardReducer,
    habits,
    createInitialBoardState,
  );

  // 严格遵守“单一真相源 + 派生状态”原则：渲染期直接纯函数算出统计与筛选列表
  const summary = computeDashboardSummary(boardState.habits);
  const filteredHabits = selectFilteredHabits(
    boardState.habits,
    boardState.filters,
  );
  const activeFilterFlag = hasActiveFilters(boardState.filters);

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

        <HabitFilterBar
          filters={boardState.filters}
          matchedCount={filteredHabits.length}
          totalCount={boardState.habits.length}
          hasActiveFilter={activeFilterFlag}
          onCategoryChange={(category) =>
            dispatch({ type: "SET_CATEGORY_FILTER", category })
          }
          onStatusChange={(status) =>
            dispatch({ type: "SET_STATUS_FILTER", status })
          }
          onSearchChange={(query) =>
            dispatch({ type: "SET_SEARCH_QUERY", query })
          }
          onResetFilters={() => dispatch({ type: "RESET_FILTERS" })}
        />

        <section aria-label="习惯卡片列表">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <span className="text-xs text-slate-500">
              点击卡片按钮可实时打卡或暂停 · 数据持久化将在 L14 接入
            </span>
          </div>

          {boardState.habits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                当前还没有追踪任何习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                后续课程中，你将通过表单亲手创建并持久化属于自己的每日习惯。
              </p>
            </div>
          ) : filteredHabits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                没有符合当前筛选条件的习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                试试放宽分类、状态或关键词条件，或一键清空筛选查看全部习惯。
              </p>
              <button
                type="button"
                data-action="empty-reset-filters"
                onClick={() => dispatch({ type: "RESET_FILTERS" })}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                重置全部筛选
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredHabits.map((item) => (
                <HabitCard
                  key={item.id}
                  habit={item}
                  onToggleCheckIn={(habitId) =>
                    dispatch({ type: "TOGGLE_CHECK_IN", habitId })
                  }
                  onTogglePause={(habitId) =>
                    dispatch({ type: "TOGGLE_PAUSE", habitId })
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
