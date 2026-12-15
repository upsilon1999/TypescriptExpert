export type HabitCategory = "health" | "learning" | "focus" | "mindfulness";

export type HabitStatus = "active" | "completed" | "paused";

export type HabitFrequency = "daily" | "weekdays" | "custom";

/**
 * 单条习惯领域契约（L12 采用扁平快照建模；
 * 当 status === "paused" 时，统计与展示层统一以暂停为最高优先级；
 * L16 向后兼容新增 frequency 与 reminderTimes 配置字段）。
 */
export interface HabitItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly category: HabitCategory;
  readonly status: HabitStatus;
  readonly completedToday: boolean;
  readonly streakDays: number;
  readonly targetDaysPerWeek: number;
  readonly completedDaysThisWeek: number;
  readonly frequency?: HabitFrequency;
  readonly reminderTimes?: readonly string[];
}

export interface DashboardSummary {
  readonly totalHabits: number;
  readonly activeHabits: number;
  readonly completedTodayCount: number;
  readonly completionRatePercent: number;
  readonly longestStreakDays: number;
}

export const HABIT_CATEGORY_LABELS: Readonly<Record<HabitCategory, string>> = {
  health: "健康体能",
  learning: "技术精进",
  focus: "深度专注",
  mindfulness: "身心平衡",
};

export const HABIT_STATUS_LABELS: Readonly<Record<HabitStatus, string>> = {
  active: "进行中",
  completed: "今日达成",
  paused: "已暂停",
};

export const HABIT_FREQUENCY_LABELS: Readonly<Record<HabitFrequency, string>> = {
  daily: "每日坚持",
  weekdays: "仅工作日",
  custom: "自定义每周",
};

export function resolveHabitFrequency(habit: HabitItem): HabitFrequency {
  if (habit.frequency !== undefined) {
    return habit.frequency;
  }
  if (habit.targetDaysPerWeek >= 7) {
    return "daily";
  }
  return "custom";
}

export function resolveHabitReminderTimes(habit: HabitItem): readonly string[] {
  return habit.reminderTimes ?? [];
}
