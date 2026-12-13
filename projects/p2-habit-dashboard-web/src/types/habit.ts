export type HabitCategory = "health" | "learning" | "focus" | "mindfulness";

export type HabitStatus = "active" | "completed" | "paused";

/**
 * 单条习惯领域契约（L12 采用扁平快照建模；
 * 当 status === "paused" 时，统计与展示层统一以暂停为最高优先级）。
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
