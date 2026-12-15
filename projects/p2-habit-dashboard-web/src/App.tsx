import { useCallback, useMemo, useState } from "react";
import { DashboardHeader } from "./components/DashboardHeader";
import { computeWeeklyProgressPercent, HabitCard } from "./components/HabitCard";
import { HabitFilterBar } from "./components/HabitFilterBar";
import { HabitFormModal } from "./components/HabitFormModal";
import { SummaryCard } from "./components/SummaryCard";
import { Card } from "./components/ui/Card";
import { DataTable, type DataTableColumn } from "./components/ui/DataTable";
import { Modal } from "./components/ui/Modal";
import { Select, type SelectOption } from "./components/ui/Select";
import {
  DashboardPreferencesProvider,
  useDashboardPreferencesActions,
  useDashboardPreferencesState,
  type LayoutDensity,
} from "./context/DashboardPreferencesContext";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import { useLocalStorage } from "./hooks/use-local-storage";
import type { HabitConfigPayload } from "./schemas/habit-form-schema";
import {
  createInitialBoardState,
  habitBoardReducer,
  hasActiveFilters,
  selectFilteredHabits,
  type HabitBoardAction,
} from "./state/habit-reducer";
import {
  HABIT_BOARD_STORAGE_KEY,
  isHabitBoardState,
} from "./state/habit-storage-guard";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  HABIT_STATUS_LABELS,
  resolveHabitFrequency,
  resolveHabitReminderTimes,
  type HabitItem,
} from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
  /** 本地持久化键名；传 null 时禁用 localStorage，便于静态预览或测试隔离 */
  readonly storageKey?: string | null;
}

type HabitFormModalState =
  | { readonly mode: "closed" }
  | { readonly mode: "create" }
  | { readonly mode: "edit"; readonly habitId: string };

const DENSITY_OPTIONS: readonly SelectOption<LayoutDensity>[] = [
  { value: "comfortable", label: "舒适" },
  { value: "compact", label: "紧凑" },
];

function generateHabitId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `habit-${globalThis.crypto.randomUUID()}`;
  }
  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function PreferencesToolbar() {
  const { viewMode, density } = useDashboardPreferencesState();
  const { setViewMode, setDensity } = useDashboardPreferencesActions();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="切换列表展示视图"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
      >
        <button
          type="button"
          data-view-mode="cards"
          aria-pressed={viewMode === "cards"}
          onClick={() => setViewMode("cards")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "cards"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          卡片视图
        </button>
        <button
          type="button"
          data-view-mode="table"
          aria-pressed={viewMode === "table"}
          onClick={() => setViewMode("table")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "table"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          表格视图
        </button>
      </div>

      <Select<LayoutDensity>
        id="dashboard-density-select"
        label="密度"
        value={density}
        options={DENSITY_OPTIONS}
        onChange={setDensity}
      />
    </div>
  );
}

function HabitDashboardContent({
  habits,
  snapshotDate = SNAPSHOT_DATE,
  storageKey,
}: AppProps) {
  const { viewMode, density } = useDashboardPreferencesState();
  const isCompact = density === "compact";

  const initialHabits = habits ?? INITIAL_HABITS;
  // 若外部显式传入自定义 habits 快照且未指定 storageKey，则默认不读旧存档，避免覆盖传入快照
  const resolvedStorageKey =
    storageKey !== undefined
      ? storageKey
      : habits === undefined
        ? HABIT_BOARD_STORAGE_KEY
        : null;

  const [boardState, setBoardState, storage] = useLocalStorage(
    resolvedStorageKey,
    () => createInitialBoardState(initialHabits),
    isHabitBoardState,
  );

  // 仅保存当前查看详情的习惯 ID，详情对象本身从 boardState.habits 实时派生，杜绝陈旧副本
  const [inspectedHabitId, setInspectedHabitId] = useState<string | null>(null);
  // 用可辨识联合管理表单弹窗状态，彻底杜绝“既是新建又带着编辑对象”的非法状态
  const [formModal, setFormModal] = useState<HabitFormModalState>({
    mode: "closed",
  });

  // 复用 L13 纯函数 Reducer 作为唯一状态更新入口，保持单一真相源与零冗余状态
  const dispatch = useCallback(
    (action: HabitBoardAction): void => {
      setBoardState((prev) => habitBoardReducer(prev, action));
    },
    [setBoardState],
  );

  // 渲染期直接纯函数派生统计指标、可见列表、当前详情项与编辑目标
  const summary = computeDashboardSummary(boardState.habits);
  const filteredHabits = selectFilteredHabits(
    boardState.habits,
    boardState.filters,
  );
  const activeFilterFlag = hasActiveFilters(boardState.filters);
  const inspectedHabit =
    inspectedHabitId === null
      ? null
      : (boardState.habits.find((item) => item.id === inspectedHabitId) ??
        null);
  const editingHabit =
    formModal.mode === "edit"
      ? (boardState.habits.find((item) => item.id === formModal.habitId) ??
        null)
      : null;
  const isFormModalOpen =
    formModal.mode === "create" ||
    (formModal.mode === "edit" && editingHabit !== null);
  const isAnyModalOpen = inspectedHabit !== null || isFormModalOpen;

  const handleSubmitHabitForm = useCallback(
    (payload: HabitConfigPayload): void => {
      switch (formModal.mode) {
        case "closed":
          return;
        case "edit":
          dispatch({
            type: "UPDATE_HABIT",
            habitId: formModal.habitId,
            payload,
          });
          return;
        case "create":
          dispatch({
            type: "CREATE_HABIT",
            habitId: generateHabitId(),
            payload,
          });
          return;
      }
    },
    [dispatch, formModal],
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
                onClick={() =>
                  dispatch({ type: "TOGGLE_CHECK_IN", habitId: row.id })
                }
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
                onClick={() => setInspectedHabitId(row.id)}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50"
              >
                详情
              </button>
            </div>
          );
        },
      },
    ],
    [dispatch],
  );

  return (
    <div
      data-layout-density={density}
      className="min-h-screen bg-slate-50 text-slate-900"
    >
      <DashboardHeader
        appName="HabitFlow 习惯追踪面板"
        snapshotDate={snapshotDate}
        completedTodayCount={summary.completedTodayCount}
        activeHabitsCount={summary.activeHabits}
        actions={<PreferencesToolbar />}
      />

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        {storage.error !== null && (
          <Card
            role="alert"
            tone="warning"
            padding="compact"
            dataAttributes={{ "data-storage-error": "true" }}
            className="flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <span>{storage.error}</span>
            <button
              type="button"
              onClick={storage.reset}
              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              重新初始化本地存档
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
          filters={boardState.filters}
          matchedCount={filteredHabits.length}
          totalCount={boardState.habits.length}
          hasActiveFilter={activeFilterFlag}
          disableShortcuts={isAnyModalOpen}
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs text-slate-500">
                {resolvedStorageKey !== null
                  ? "已开启本地自动保存（刷新不丢失）· 按 / 聚焦搜索"
                  : "当前为只读快照预览模式"}
              </span>
              <button
                type="button"
                data-action="open-create-habit"
                onClick={() => setFormModal({ mode: "create" })}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                + 新建习惯
              </button>
              {resolvedStorageKey !== null && (
                <button
                  type="button"
                  data-action="reset-storage"
                  onClick={storage.reset}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  恢复默认数据
                </button>
              )}
            </div>
          </div>

          {boardState.habits.length === 0 ? (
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
                onClick={() => dispatch({ type: "RESET_FILTERS" })}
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
                  onToggleCheckIn={(habitId) =>
                    dispatch({ type: "TOGGLE_CHECK_IN", habitId })
                  }
                  onTogglePause={(habitId) =>
                    dispatch({ type: "TOGGLE_PAUSE", habitId })
                  }
                  onEdit={(habitId) => setFormModal({ mode: "edit", habitId })}
                  onInspect={(habitId) => setInspectedHabitId(habitId)}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <Modal
        isOpen={inspectedHabit !== null}
        title={inspectedHabit?.title ?? "习惯详情"}
        onClose={() => setInspectedHabitId(null)}
        footer={
          inspectedHabit !== null ? (
            <>
              <button
                type="button"
                data-action="modal-edit-habit"
                onClick={() => {
                  const targetId = inspectedHabit.id;
                  setInspectedHabitId(null);
                  setFormModal({ mode: "edit", habitId: targetId });
                }}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                编辑配置
              </button>
              <button
                type="button"
                data-action="modal-toggle-check-in"
                disabled={inspectedHabit.status === "paused"}
                onClick={() =>
                  dispatch({
                    type: "TOGGLE_CHECK_IN",
                    habitId: inspectedHabit.id,
                  })
                }
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {inspectedHabit.status === "paused"
                  ? "暂停中不可打卡"
                  : inspectedHabit.completedToday
                    ? "撤销今日打卡"
                    : "立即打卡"}
              </button>
              <button
                type="button"
                onClick={() => setInspectedHabitId(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                完成预览
              </button>
            </>
          ) : undefined
        }
      >
        {inspectedHabit !== null && (
          <div className="space-y-4 text-sm text-slate-600">
            <p className="leading-6">{inspectedHabit.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-slate-400">所属分类</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {HABIT_CATEGORY_LABELS[inspectedHabit.category]}
                </p>
              </div>
              <div>
                <p className="text-slate-400">当前状态</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {HABIT_STATUS_LABELS[inspectedHabit.status]}
                </p>
              </div>
              <div>
                <p className="text-slate-400">打卡频率</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {HABIT_FREQUENCY_LABELS[resolveHabitFrequency(inspectedHabit)]}
                </p>
              </div>
              <div>
                <p className="text-slate-400">提醒时段</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {resolveHabitReminderTimes(inspectedHabit).length > 0
                    ? resolveHabitReminderTimes(inspectedHabit).join(" · ")
                    : "未设置"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">本周达成</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {inspectedHabit.completedDaysThisWeek} /{" "}
                  {inspectedHabit.targetDaysPerWeek} 天（
                  {computeWeeklyProgressPercent(inspectedHabit)}%）
                </p>
              </div>
              <div>
                <p className="text-slate-400">连续坚持</p>
                <p className="mt-1 font-semibold text-slate-800">
                  {inspectedHabit.streakDays} 天
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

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

export function App(props: AppProps) {
  return (
    <DashboardPreferencesProvider>
      <HabitDashboardContent {...props} />
    </DashboardPreferencesProvider>
  );
}
