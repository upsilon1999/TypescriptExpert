import type { DashboardSummary, HabitItem } from "../types/habit";

export const SNAPSHOT_DATE = "2026-12-15";

export const INITIAL_HABITS: readonly HabitItem[] = [
  {
    id: "habit-morning-run",
    title: "晨跑 30 分钟",
    description: "配速轻松区间，保持心肺耐力与全天精力",
    category: "health",
    status: "completed",
    completedToday: true,
    streakDays: 14,
    targetDaysPerWeek: 5,
    completedDaysThisWeek: 5,
    frequency: "weekdays",
    reminderTimes: ["07:00"],
  },
  {
    id: "habit-ts-study",
    title: "TypeScript 实战精读 45 分钟",
    description: "完成本课最小化 Demo 改错实验并手敲项目增量",
    category: "learning",
    status: "completed",
    completedToday: true,
    streakDays: 12,
    targetDaysPerWeek: 6,
    completedDaysThisWeek: 5,
    frequency: "custom",
    reminderTimes: ["09:00", "20:30"],
  },
  {
    id: "habit-deep-work",
    title: "番茄钟深度专注 2 组",
    description: "关闭消息弹窗，连续完成两个 25 分钟无打断编码周期",
    category: "focus",
    status: "active",
    completedToday: false,
    streakDays: 6,
    targetDaysPerWeek: 5,
    completedDaysThisWeek: 3,
    frequency: "weekdays",
    reminderTimes: ["10:00", "14:30"],
  },
  {
    id: "habit-evening-meditation",
    title: "睡前正念呼吸 10 分钟",
    description: "远离蓝光屏幕，帮助大脑从高频思考平滑切换到休息状态",
    category: "mindfulness",
    status: "active",
    completedToday: false,
    streakDays: 4,
    targetDaysPerWeek: 7,
    completedDaysThisWeek: 4,
    frequency: "daily",
    reminderTimes: ["22:30"],
  },
  {
    id: "habit-english-docs",
    title: "英文官方文档精读 1 篇",
    description: "当前项目冲刺周暂缓，下周恢复每周 3 篇节奏",
    category: "learning",
    status: "paused",
    completedToday: false,
    streakDays: 0,
    targetDaysPerWeek: 3,
    completedDaysThisWeek: 1,
    frequency: "custom",
    reminderTimes: [],
  },
];

/**
 * 纯函数汇总：从唯一习惯快照派生统计看板指标，杜绝手动同步导致的数字撕裂。
 * 约定：仅将非暂停（status !== "paused"）习惯计入今日活跃完成率分母。
 */
export function computeDashboardSummary(
  habits: readonly HabitItem[],
): DashboardSummary {
  const activeList = habits.filter((item) => item.status !== "paused");
  const completedTodayCount = activeList.filter(
    (item) => item.completedToday,
  ).length;
  const completionRatePercent =
    activeList.length === 0
      ? 0
      : Math.round((completedTodayCount / activeList.length) * 100);
  const longestStreakDays = habits.reduce(
    (max, item) => (item.streakDays > max ? item.streakDays : max),
    0,
  );

  return {
    totalHabits: habits.length,
    activeHabits: activeList.length,
    completedTodayCount,
    completionRatePercent,
    longestStreakDays,
  };
}
