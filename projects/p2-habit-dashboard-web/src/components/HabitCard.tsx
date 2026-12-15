import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  HABIT_STATUS_LABELS,
  resolveHabitFrequency,
  resolveHabitReminderTimes,
} from "../types/habit";
import { Card, CardBody, CardFooter, CardHeader } from "./ui/Card";

export interface HabitCardProps {
  readonly habit: HabitItem;
  readonly compact?: boolean;
  readonly onToggleCheckIn?: (habitId: string) => void;
  readonly onTogglePause?: (habitId: string) => void;
  readonly onInspect?: (habitId: string) => void;
  readonly onEdit?: (habitId: string) => void;
}

const CATEGORY_BADGE_STYLES: Readonly<Record<HabitCategory, string>> = {
  health: "bg-emerald-50 text-emerald-700",
  learning: "bg-indigo-50 text-indigo-700",
  focus: "bg-amber-50 text-amber-700",
  mindfulness: "bg-sky-50 text-sky-700",
};

const STATUS_BADGE_STYLES: Readonly<Record<HabitStatus, string>> = {
  completed: "bg-emerald-100 text-emerald-800",
  active: "bg-slate-100 text-slate-700",
  paused: "bg-rose-50 text-rose-700",
};

export function computeWeeklyProgressPercent(habit: HabitItem): number {
  if (habit.targetDaysPerWeek <= 0) {
    return 0;
  }
  return Math.max(
    0,
    Math.min(
      100,
      Math.round((habit.completedDaysThisWeek / habit.targetDaysPerWeek) * 100),
    ),
  );
}

export function HabitCard({
  habit,
  compact = false,
  onToggleCheckIn,
  onTogglePause,
  onInspect,
  onEdit,
}: HabitCardProps) {
  const isPaused = habit.status === "paused";
  const isCheckedInToday = !isPaused && habit.completedToday;
  const weeklyPercent = computeWeeklyProgressPercent(habit);
  const frequency = resolveHabitFrequency(habit);
  const reminderTimes = resolveHabitReminderTimes(habit);

  return (
    <Card
      as="article"
      padding={compact ? "compact" : "comfortable"}
      dataAttributes={{ "data-habit-id": habit.id }}
      className="flex flex-col justify-between"
    >
      <CardBody>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${CATEGORY_BADGE_STYLES[habit.category]}`}
            >
              {HABIT_CATEGORY_LABELS[habit.category]}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
              {HABIT_FREQUENCY_LABELS[frequency]}
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_BADGE_STYLES[habit.status]}`}
          >
            {HABIT_STATUS_LABELS[habit.status]}
          </span>
        </CardHeader>

        <h3
          className={`mt-3 font-semibold text-slate-900 ${compact ? "text-base" : "text-lg"}`}
        >
          {habit.title}
        </h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          {habit.description}
        </p>
        {reminderTimes.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            提醒时段：{reminderTimes.join(" · ")}
          </p>
        )}
      </CardBody>

      <CardFooter
        className={compact ? "mt-3 space-y-2.5" : "mt-5 space-y-3 pt-4"}
      >
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            本周进度：{habit.completedDaysThisWeek} / {habit.targetDaysPerWeek}{" "}
            天
          </span>
          <span className="font-semibold text-slate-700">{weeklyPercent}%</span>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={weeklyPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${habit.title} 本周完成进度`}
        >
          <div
            className={`h-full rounded-full ${
              isPaused ? "bg-slate-300" : "bg-indigo-500"
            }`}
            style={{ width: `${weeklyPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">
            {habit.streakDays > 0
              ? `已连续坚持 ${habit.streakDays} 天`
              : "暂未开启连续记录"}
          </span>
          <span
            className={
              isCheckedInToday
                ? "font-semibold text-emerald-700"
                : "text-slate-400"
            }
          >
            {isPaused
              ? "暂停追踪"
              : habit.completedToday
                ? "今日已打卡"
                : "今日待打卡"}
          </span>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            data-action="toggle-check-in"
            disabled={isPaused || onToggleCheckIn === undefined}
            aria-pressed={isCheckedInToday}
            onClick={() => onToggleCheckIn?.(habit.id)}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
              isCheckedInToday
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            {isPaused
              ? "暂停中不可打卡"
              : habit.completedToday
                ? "撤销今日打卡"
                : "今日打卡"}
          </button>

          <button
            type="button"
            data-action="toggle-pause"
            disabled={onTogglePause === undefined}
            onClick={() => onTogglePause?.(habit.id)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPaused ? "恢复追踪" : "暂停"}
          </button>

          {onEdit !== undefined && (
            <button
              type="button"
              data-action="edit-habit"
              onClick={() => onEdit(habit.id)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              编辑
            </button>
          )}

          {onInspect !== undefined && (
            <button
              type="button"
              data-action="inspect-habit"
              onClick={() => onInspect(habit.id)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50"
            >
              详情
            </button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
