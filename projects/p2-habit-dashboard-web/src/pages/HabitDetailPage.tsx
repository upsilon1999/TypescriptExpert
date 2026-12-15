import { useState } from "react";
import { Link, useParams } from "react-router";
import { computeWeeklyProgressPercent } from "../components/HabitCard";
import { HabitFormModal } from "../components/HabitFormModal";
import { Card } from "../components/ui/Card";
import { useHabitRepository } from "../queries/HabitRepositoryContext";
import {
  useHabitDetailQuery,
  useToggleCheckInMutation,
  useTogglePauseMutation,
  useUpdateHabitMutation,
} from "../queries/habit-queries";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  HABIT_STATUS_LABELS,
  resolveHabitFrequency,
  resolveHabitReminderTimes,
} from "../types/habit";

/**
 * 动态习惯详情路由页（/habits/:habitId）：
 * - 使用 useParams<{ habitId: string }>() 读取动态参数并做严格判空收窄；
 * - 命中列表缓存时瞬间秒开，直接深链访问或刷新时自动按 ID 异步拉取；
 * - 详情页内的乐观打卡、暂停与编辑实时同步回列表缓存与顶部进度条。
 */
export function HabitDetailPage() {
  const { habitId } = useParams<{ habitId: string }>();
  const repository = useHabitRepository();
  const detailQuery = useHabitDetailQuery(repository, habitId);
  const toggleCheckInMutation = useToggleCheckInMutation(repository);
  const togglePauseMutation = useTogglePauseMutation(repository);
  const updateHabitMutation = useUpdateHabitMutation(repository);
  const [isEditOpen, setIsEditOpen] = useState(false);

  if (detailQuery.isPending) {
    return (
      <Card
        role="status"
        dataAttributes={{ "data-loading-state": "detail" }}
        className="p-8 text-center text-sm text-slate-500"
      >
        正在加载习惯详情...
      </Card>
    );
  }

  if (detailQuery.isError) {
    return (
      <Card role="alert" tone="warning" className="p-6 text-sm">
        <p className="font-semibold">
          加载习惯详情失败：{detailQuery.error.message}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            data-action="retry-detail"
            onClick={() => void detailQuery.refetch()}
            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            重新加载
          </button>
          <Link
            to="/"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            返回今日看板
          </Link>
        </div>
      </Card>
    );
  }

  const habit = detailQuery.data ?? null;

  if (habit === null) {
    return (
      <section aria-label="习惯不存在" data-page="habit-not-found">
        <Card tone="dashed" className="mx-auto max-w-lg p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            未找到编号为「{habitId ?? "未知"}」的习惯
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            该习惯可能已被重置或地址参数拼写有误，请返回看板重新选择。
          </p>
          <div className="mt-5">
            <Link
              to="/"
              data-action="detail-back-home"
              className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              返回今日看板
            </Link>
          </div>
        </Card>
      </section>
    );
  }

  const isPaused = habit.status === "paused";
  const reminderTimes = resolveHabitReminderTimes(habit);
  const weeklyPercent = computeWeeklyProgressPercent(habit);
  const mutationError =
    toggleCheckInMutation.error?.message ??
    togglePauseMutation.error?.message ??
    updateHabitMutation.error?.message ??
    null;

  const handleSaveEdit = (payload: HabitConfigPayload): void => {
    updateHabitMutation.mutate({ habitId: habit.id, payload });
  };

  return (
    <section
      aria-label="习惯详情"
      data-page="habit-detail"
      data-detail-habit-id={habit.id}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          data-action="detail-back-home"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          ← 返回今日看板
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action="detail-edit-habit"
            onClick={() => setIsEditOpen(true)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            编辑配置
          </button>
          <button
            type="button"
            data-action="detail-toggle-pause"
            onClick={() => togglePauseMutation.mutate(habit.id)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {isPaused ? "恢复追踪" : "暂停追踪"}
          </button>
          <button
            type="button"
            data-action="detail-toggle-check-in"
            disabled={isPaused}
            onClick={() => toggleCheckInMutation.mutate(habit.id)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPaused
              ? "暂停中不可打卡"
              : habit.completedToday
                ? "撤销今日打卡"
                : "立即打卡"}
          </button>
        </div>
      </div>

      {mutationError !== null && (
        <Card
          role="alert"
          tone="warning"
          padding="compact"
          dataAttributes={{ "data-mutation-error": "true" }}
          className="text-sm"
        >
          操作同步失败（已自动回滚）：{mutationError}
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-indigo-600">
              习惯档案 · ID: {habit.id}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {habit.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {habit.description}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {HABIT_STATUS_LABELS[habit.status]}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-slate-400">所属分类</p>
            <p className="mt-1 font-semibold text-slate-800">
              {HABIT_CATEGORY_LABELS[habit.category]}
            </p>
          </div>
          <div>
            <p className="text-slate-400">打卡频率</p>
            <p className="mt-1 font-semibold text-slate-800">
              {HABIT_FREQUENCY_LABELS[resolveHabitFrequency(habit)]}
            </p>
          </div>
          <div>
            <p className="text-slate-400">提醒时段</p>
            <p className="mt-1 font-semibold text-slate-800">
              {reminderTimes.length > 0 ? reminderTimes.join(" · ") : "未设置"}
            </p>
          </div>
          <div>
            <p className="text-slate-400">本周达成</p>
            <p className="mt-1 font-semibold text-slate-800">
              {habit.completedDaysThisWeek} / {habit.targetDaysPerWeek} 天（
              {weeklyPercent}%）
            </p>
          </div>
          <div>
            <p className="text-slate-400">连续坚持</p>
            <p className="mt-1 font-semibold text-slate-800">
              {habit.streakDays} 天
            </p>
          </div>
          <div>
            <p className="text-slate-400">今日打卡状态</p>
            <p className="mt-1 font-semibold text-slate-800">
              {isPaused
                ? "暂停追踪"
                : habit.completedToday
                  ? "今日已打卡"
                  : "今日待打卡"}
            </p>
          </div>
        </div>
      </Card>

      <HabitFormModal
        isOpen={isEditOpen}
        mode="edit"
        initialHabit={habit}
        onClose={() => setIsEditOpen(false)}
        onSubmitHabit={handleSaveEdit}
      />
    </section>
  );
}
