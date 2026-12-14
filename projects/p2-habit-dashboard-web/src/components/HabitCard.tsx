import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";
import { HABIT_CATEGORY_LABELS, HABIT_STATUS_LABELS } from "../types/habit";

export interface HabitCardProps {
  readonly habit: HabitItem;
  readonly onToggleCheckIn?: (habitId: string) => void;
  readonly onTogglePause?: (habitId: string) => void;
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

export function HabitCard({
  habit,
  onToggleCheckIn,
  onTogglePause,
}: HabitCardProps) {
  const isPaused = habit.status === "paused";
  const isCheckedInToday = !isPaused && habit.completedToday;

  const weeklyPercent =
    habit.targetDaysPerWeek <= 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              (habit.completedDaysThisWeek / habit.targetDaysPerWeek) * 100,
            ),
          ),
        );

  return (
    <article
      data-habit-id={habit.id}
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${CATEGORY_BADGE_STYLES[habit.category]}`}
          >
            {HABIT_CATEGORY_LABELS[habit.category]}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_BADGE_STYLES[habit.status]}`}
          >
            {HABIT_STATUS_LABELS[habit.status]}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-semibold text-slate-900">
          {habit.title}
        </h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          {habit.description}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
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
        </div>
      </div>
    </article>
  );
}
