import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  computeWeeklyProgressPercent,
  HabitCard,
} from "../components/HabitCard";
import { HabitFilterBar } from "../components/HabitFilterBar";
import { HabitFormModal } from "../components/HabitFormModal";
import { SummaryCard } from "../components/SummaryCard";
import { Card } from "../components/ui/Card";
import { DataTable, type DataTableColumn } from "../components/ui/DataTable";
import { useDashboardPreferencesState } from "../context/DashboardPreferencesContext";
import { computeDashboardSummary } from "../data/mock-habits";
import { useHabitRepository } from "../queries/HabitRepositoryContext";
import {
  useCreateHabitMutation,
  useHabitsQuery,
  useResetHabitsMutation,
  useToggleCheckInMutation,
  useTogglePauseMutation,
  useUpdateHabitMutation,
} from "../queries/habit-queries";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  DEFAULT_HABIT_FILTERS,
  hasActiveFilters,
  selectFilteredHabits,
  type HabitFilterState,
} from "../state/habit-reducer";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  HABIT_STATUS_LABELS,
  resolveHabitFrequency,
  type HabitItem,
} from "../types/habit";

export interface DashboardPageProps {
  readonly canResetStorage: boolean;
}

type HabitFormModalState =
  | { readonly mode: "closed" }
  | { readonly mode: "create" }
  | { readonly mode: "edit"; readonly habitId: string };

/**
 * 今日习惯看板主页（根路由 /）：
 * - 服务端状态（habits 列表与异步写操作）全权托管给 TanStack Query；
 * - 客户端 UI 状态（filters 多维筛选、formModal 开关）留在本地 React 状态中，职责零混杂。
 */
export function DashboardPage({ canResetStorage }: DashboardPageProps) {
  const navigate = useNavigate();
  const { viewMode, density } = useDashboardPreferencesState();
  const isCompact = density === "compact";

  const repository = useHabitRepository();
  const habitsQuery = useHabitsQuery(repository);
  const toggleCheckInMutation = useToggleCheckInMutation(repository);
  const togglePauseMutation = useTogglePauseMutation(repository);
  const createHabitMutation = useCreateHabitMutation(repository);
  const updateHabitMutation = useUpdateHabitMutation(repository);
  const resetHabitsMutation = useResetHabitsMutation(repository);

  // 客户端本地 UI 状态：筛选条件与新建/编辑表单弹窗状态
  const [filters, setFilters] = useState<HabitFilterState>(
    DEFAULT_HABIT_FILTERS,
  );
  const [formModal, setFormModal] = useState<HabitFormModalState>({
    mode: "closed",
  });

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  );
  const summary = computeDashboardSummary(habits);
  const filteredHabits = selectFilteredHabits(habits, filters);
  const activeFilterFlag = hasActiveFilters(filters);

  const editingHabit =
    formModal.mode === "edit"
      ? (habits.find((item) => item.id === formModal.habitId) ?? null)
      : null;
  const isFormModalOpen =
    formModal.mode === "create" ||
    (formModal.mode === "edit" && editingHabit !== null);

  const mutationErrorMessage =
    toggleCheckInMutation.error?.message ??
    togglePauseMutation.error?.message ??
    createHabitMutation.error?.message ??
    updateHabitMutation.error?.message ??
    resetHabitsMutation.error?.message ??
    null;

  const storageWarning = repository.getStorageWarning();

  const { mutate: mutateToggleCheckIn } = toggleCheckInMutation;
  const { mutate: mutateTogglePause } = togglePauseMutation;
  const { mutate: mutateCreateHabit } = createHabitMutation;
  const { mutate: mutateUpdateHabit } = updateHabitMutation;

  const handleToggleCheckIn = useCallback(
    (habitId: string): void => {
      mutateToggleCheckIn(habitId);
    },
    [mutateToggleCheckIn],
  );

  const handleTogglePause = useCallback(
    (habitId: string): void => {
      mutateTogglePause(habitId);
    },
    [mutateTogglePause],
  );

  const handleInspectHabit = useCallback(
    (habitId: string): void => {
      void navigate(`/habits/${habitId}`);
    },
    [navigate],
  );

  const handleSubmitHabitForm = useCallback(
    (payload: HabitConfigPayload): void => {
      switch (formModal.mode) {
        case "closed":
          return;
        case "edit":
          mutateUpdateHabit({ habitId: formModal.habitId, payload });
          return;
        case "create":
          mutateCreateHabit(payload);
          return;
      }
    },
    [formModal, mutateCreateHabit, mutateUpdateHabit],
  );

  const habitColumns = useMemo<readonly DataTableColumn<HabitItem>[]>(
    () => [
      {
        id: "title",
        header: "习惯名称",
        renderCell: (row) => (
          <div>
            <p className="font-semibold text-slate-900">{row.title}</p>
            <p className="text-xs text-slate-500">
              {HABIT_CATEGORY_LABELS[row.category]} ·{" "}
              {HABIT_FREQUENCY_LABELS[resolveHabitFrequency(row)]}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "状态",
        renderCell: (row) => (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {HABIT_STATUS_LABELS[row.status]}
          </span>
        ),
      },
      {
        id: "weekly",
        header: "本周进度",
        align: "right",
        renderCell: (row) =>
          `${row.completedDaysThisWeek}/${row.targetDaysPerWeek} 天 (${computeWeeklyProgressPercent(row)}%)`,
      },
      {
        id: "streak",
        header: "连续天数",
        align: "right",
        renderCell: (row) => `${row.streakDays} 天`,
      },
      {
        id: "actions",
        header: "快捷操作",
        align: "right",
        renderCell: (row) => {
          const isPaused = row.status === "paused";
          return (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                data-action="toggle-check-in"
                disabled={isPaused}
                onClick={() => handleToggleCheckIn(row.id)}
                className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isPaused
                  ? "已暂停"
                  : row.completedToday
                    ? "撤销打卡"
                    : "打卡"}
              </button>
              <button
                type="button"
                data-action="edit-habit"
                onClick={() => setFormModal({ mode: "edit", habitId: row.id })}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                编辑
              </button>
              <button
                type="button"
                data-action="inspect-habit"
                onClick={() => handleInspectHabit(row.id)}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50"
              >
                详情
              </button>
            </div>
          );
        },
      },
    ],
    [handleInspectHabit, handleToggleCheckIn],
  );

  if (habitsQuery.isPending) {
    return (
      <section aria-label="加载习惯列表" data-loading-state="dashboard">
        <Card role="status" className="p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            正在从异步数据仓库加载今日习惯...
          </p>
          <p className="mt-1 text-xs text-slate-500">
            TanStack Query 首次拉取中（加载完成后切换页面将直接复用缓存）
          </p>
        </Card>
      </section>
    );
  }

  if (habitsQuery.isError) {
    return (
      <section aria-label="加载失败提示" data-error-state="dashboard">
        <Card
          role="alert"
          tone="warning"
          className="flex flex-wrap items-center justify-between gap-4 p-6"
        >
          <div>
            <p className="text-sm font-semibold">
              拉取习惯数据失败：{habitsQuery.error.message}
            </p>
            <p className="mt-1 text-xs opacity-85">
              你可以点击右侧按钮重新向异步仓库发起查询请求。
            </p>
          </div>
          <button
            type="button"
            data-action="retry-load-habits"
            onClick={() => void habitsQuery.refetch()}
            className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            重新加载
          </button>
        </Card>
      </section>
    );
  }

  return (
    <div data-page="dashboard" className="space-y-8">
      {storageWarning !== null && (
        <Card
          role="alert"
          tone="warning"
          padding="compact"
          dataAttributes={{ "data-storage-error": "true" }}
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <span>{storageWarning}</span>
          <button
            type="button"
            onClick={() => resetHabitsMutation.mutate()}
            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            重新初始化本地存档
          </button>
        </Card>
      )}

      {mutationErrorMessage !== null && (
        <Card
          role="alert"
          tone="warning"
          padding="compact"
          dataAttributes={{ "data-mutation-error": "true" }}
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <span>同步失败（已自动回滚到一致状态）：{mutationErrorMessage}</span>
          <button
            type="button"
            data-action="dismiss-mutation-error"
            onClick={() => {
              toggleCheckInMutation.reset();
              togglePauseMutation.reset();
              createHabitMutation.reset();
              updateHabitMutation.reset();
              resetHabitsMutation.reset();
            }}
            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
          >
            我知道了
          </button>
        </Card>
      )}

      <section aria-label="核心统计概览">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            label="今日活跃完成率"
            value={`${summary.completionRatePercent}%`}
            hint={`已完成 ${summary.completedTodayCount} / ${summary.activeHabits} 项活跃习惯`}
            accent="indigo"
            compact={isCompact}
          />
          <SummaryCard
            label="今日已打卡"
            value={`${summary.completedTodayCount} 项`}
            hint="仅统计处于活跃状态的习惯"
            accent="emerald"
            compact={isCompact}
          />
          <SummaryCard
            label="最长连续坚持"
            value={`${summary.longestStreakDays} 天`}
            hint="来自当前快照中的最佳连胜记录"
            accent="amber"
            compact={isCompact}
          />
          <SummaryCard
            label="追踪习惯总数"
            value={`${summary.totalHabits} 项`}
            hint={`含 ${summary.totalHabits - summary.activeHabits} 项暂停中习惯`}
            accent="slate"
            compact={isCompact}
          />
        </div>
      </section>

      <HabitFilterBar
        filters={filters}
        matchedCount={filteredHabits.length}
        totalCount={habits.length}
        hasActiveFilter={activeFilterFlag}
        disableShortcuts={isFormModalOpen}
        onCategoryChange={(category) =>
          setFilters((prev) => ({ ...prev, category }))
        }
        onStatusChange={(status) => setFilters((prev) => ({ ...prev, status }))}
        onSearchChange={(searchQuery) =>
          setFilters((prev) => ({ ...prev, searchQuery }))
        }
        onResetFilters={() => setFilters(DEFAULT_HABIT_FILTERS)}
      />

      <section aria-label="习惯卡片列表">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">我的习惯清单</h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs text-slate-500">
              {canResetStorage
                ? "已接入异步仓库 + TanStack Query 缓存 · 按 / 聚焦搜索"
                : "当前为快照预览模式"}
            </span>
            <button
              type="button"
              data-action="open-create-habit"
              onClick={() => setFormModal({ mode: "create" })}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              + 新建习惯
            </button>
            {canResetStorage && (
              <button
                type="button"
                data-action="reset-storage"
                onClick={() => resetHabitsMutation.mutate()}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                恢复默认数据
              </button>
            )}
          </div>
        </div>

        {habits.length === 0 ? (
          <Card tone="dashed" className="p-10 text-center">
            <p className="text-base font-medium text-slate-700">
              当前还没有追踪任何习惯
            </p>
            <p className="mt-1 text-sm text-slate-500">
              点击下方按钮，使用强类型表单创建你的第一条日常习惯吧。
            </p>
            <button
              type="button"
              data-action="empty-create-habit"
              onClick={() => setFormModal({ mode: "create" })}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              + 创建第一条习惯
            </button>
          </Card>
        ) : filteredHabits.length === 0 ? (
          <Card tone="dashed" className="p-10 text-center">
            <p className="text-base font-medium text-slate-700">
              没有符合当前筛选条件的习惯
            </p>
            <p className="mt-1 text-sm text-slate-500">
              试试放宽分类、状态或关键词条件，或一键清空筛选查看全部习惯。
            </p>
            <button
              type="button"
              data-action="empty-reset-filters"
              onClick={() => setFilters(DEFAULT_HABIT_FILTERS)}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              重置全部筛选
            </button>
          </Card>
        ) : viewMode === "table" ? (
          <DataTable<HabitItem>
            rows={filteredHabits}
            columns={habitColumns}
            getRowKey={(item) => item.id}
            caption="习惯追踪明细表"
            compact={isCompact}
          />
        ) : (
          <div
            className={`grid grid-cols-1 md:grid-cols-2 ${isCompact ? "gap-3.5" : "gap-5"}`}
          >
            {filteredHabits.map((item) => (
              <HabitCard
                key={item.id}
                habit={item}
                compact={isCompact}
                onToggleCheckIn={handleToggleCheckIn}
                onTogglePause={handleTogglePause}
                onEdit={(habitId) => setFormModal({ mode: "edit", habitId })}
                onInspect={handleInspectHabit}
              />
            ))}
          </div>
        )}
      </section>

      <HabitFormModal
        isOpen={isFormModalOpen}
        mode={formModal.mode === "edit" ? "edit" : "create"}
        initialHabit={editingHabit}
        onClose={() => setFormModal({ mode: "closed" })}
        onSubmitHabit={handleSubmitHabitForm}
      />
    </div>
  );
}
