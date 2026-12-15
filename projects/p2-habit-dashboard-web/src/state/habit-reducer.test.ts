import { describe, expect, it } from "vitest";
import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitItem } from "../types/habit";
import {
  createInitialBoardState,
  DEFAULT_HABIT_FILTERS,
  habitBoardReducer,
  hasActiveFilters,
  selectFilteredHabits,
} from "./habit-reducer";

describe("habitBoardReducer — 不可变状态流转与多维筛选", () => {
  it("TOGGLE_CHECK_IN 应对进行中习惯完成打卡并递增连胜与本周天数，且绝不原地修改旧快照", () => {
    // Arrange
    const initialState = createInitialBoardState(INITIAL_HABITS);
    const originalDeepWork = initialState.habits.find(
      (item) => item.id === "habit-deep-work",
    );
    const originalRun = initialState.habits.find(
      (item) => item.id === "habit-morning-run",
    );

    // Act
    const nextState = habitBoardReducer(initialState, {
      type: "TOGGLE_CHECK_IN",
      habitId: "habit-deep-work",
    });

    // Assert
    const updatedDeepWork = nextState.habits.find(
      (item) => item.id === "habit-deep-work",
    );
    const untouchedRun = nextState.habits.find(
      (item) => item.id === "habit-morning-run",
    );

    expect(nextState).not.toBe(initialState);
    expect(nextState.habits).not.toBe(initialState.habits);
    expect(updatedDeepWork).toEqual({
      ...originalDeepWork,
      completedToday: true,
      status: "completed",
      streakDays: 7,
      completedDaysThisWeek: 4,
    });
    // 未改动的兄弟对象保持同一引用（结构共享），原快照完全无污染
    expect(untouchedRun).toBe(originalRun);
    expect(originalDeepWork?.completedToday).toBe(false);
    expect(originalDeepWork?.streakDays).toBe(6);
  });

  it("TOGGLE_CHECK_IN 撤销今日打卡时应安全回退天数，且对 0 天边界兜底不产生负数", () => {
    // Arrange
    const zeroStreakCompleted: readonly HabitItem[] = [
      {
        id: "h-zero-undo",
        title: "零天数边界测试",
        description: "验证撤销不会减成负数",
        category: "focus",
        status: "completed",
        completedToday: true,
        streakDays: 0,
        targetDaysPerWeek: 5,
        completedDaysThisWeek: 0,
      },
    ];
    const initialState = createInitialBoardState(zeroStreakCompleted);

    // Act
    const nextState = habitBoardReducer(initialState, {
      type: "TOGGLE_CHECK_IN",
      habitId: "h-zero-undo",
    });

    // Assert
    const target = nextState.habits[0];
    expect(target?.completedToday).toBe(false);
    expect(target?.status).toBe("active");
    expect(target?.streakDays).toBe(0);
    expect(target?.completedDaysThisWeek).toBe(0);
  });

  it("TOGGLE_CHECK_IN 对已暂停习惯或不存在 ID 应直接返回原 state 引用（触发 Object.is 跳过重渲染）", () => {
    // Arrange
    const initialState = createInitialBoardState(INITIAL_HABITS);

    // Act
    const afterPausedCheckIn = habitBoardReducer(initialState, {
      type: "TOGGLE_CHECK_IN",
      habitId: "habit-english-docs",
    });
    const afterUnknownId = habitBoardReducer(initialState, {
      type: "TOGGLE_CHECK_IN",
      habitId: "habit-not-found",
    });

    // Assert
    expect(afterPausedCheckIn).toBe(initialState);
    expect(afterUnknownId).toBe(initialState);
  });

  it("TOGGLE_PAUSE 暂停并恢复后应保留原今日打卡完成态（completed 恢复为 completed，active 恢复为 active）", () => {
    // Arrange
    const initialState = createInitialBoardState(INITIAL_HABITS);

    // Act：先暂停已完成习惯，再恢复
    const pausedState = habitBoardReducer(initialState, {
      type: "TOGGLE_PAUSE",
      habitId: "habit-morning-run",
    });
    const resumedState = habitBoardReducer(pausedState, {
      type: "TOGGLE_PAUSE",
      habitId: "habit-morning-run",
    });

    // Assert
    const pausedItem = pausedState.habits.find(
      (item) => item.id === "habit-morning-run",
    );
    const resumedItem = resumedState.habits.find(
      (item) => item.id === "habit-morning-run",
    );
    expect(pausedItem?.status).toBe("paused");
    expect(pausedItem?.completedToday).toBe(true);
    expect(resumedItem?.status).toBe("completed");
    expect(resumedItem?.completedToday).toBe(true);
  });

  it("selectFilteredHabits 应支持分类 + 状态 + 大小写不敏感与首尾去空白关键词多维组合筛选", () => {
    // Arrange & Act
    const byLearning = selectFilteredHabits(INITIAL_HABITS, {
      category: "learning",
      status: "all",
      searchQuery: "",
    });
    const byLearningCompleted = selectFilteredHabits(INITIAL_HABITS, {
      category: "learning",
      status: "completed",
      searchQuery: "",
    });
    const byQueryCaseInsensitive = selectFilteredHabits(INITIAL_HABITS, {
      category: "all",
      status: "all",
      searchQuery: "  typescript  ",
    });
    const byDescriptionQuery = selectFilteredHabits(INITIAL_HABITS, {
      category: "all",
      status: "all",
      searchQuery: "蓝光屏幕",
    });

    // Assert
    expect(byLearning.map((item) => item.id)).toEqual([
      "habit-ts-study",
      "habit-english-docs",
    ]);
    expect(byLearningCompleted.map((item) => item.id)).toEqual([
      "habit-ts-study",
    ]);
    expect(byQueryCaseInsensitive.map((item) => item.id)).toEqual([
      "habit-ts-study",
    ]);
    expect(byDescriptionQuery.map((item) => item.id)).toEqual([
      "habit-evening-meditation",
    ]);
  });

  it("筛选动作与 RESET_FILTERS 应正确切换 hasActiveFilters 并还原默认条件", () => {
    // Arrange
    const initialState = createInitialBoardState(INITIAL_HABITS);

    // Act
    const step1 = habitBoardReducer(initialState, {
      type: "SET_CATEGORY_FILTER",
      category: "focus",
    });
    const step2 = habitBoardReducer(step1, {
      type: "SET_STATUS_FILTER",
      status: "active",
    });
    const step3 = habitBoardReducer(step2, {
      type: "SET_SEARCH_QUERY",
      query: "番茄",
    });
    const resetState = habitBoardReducer(step3, { type: "RESET_FILTERS" });

    // Assert
    expect(hasActiveFilters(initialState.filters)).toBe(false);
    expect(step2.filters.status).toBe("active");
    expect(hasActiveFilters(step3.filters)).toBe(true);
    expect(resetState.filters).toEqual(DEFAULT_HABIT_FILTERS);
    expect(hasActiveFilters(resetState.filters)).toBe(false);
  });

  it("CREATE_HABIT 与 UPDATE_HABIT 应不可变增改配置，编辑时保留打卡进度且对重复/未知 ID 返回原引用", () => {
    const initialState = createInitialBoardState(INITIAL_HABITS);

    // 1. 新增习惯应插到列表首位并赋予干净初始进度
    const createdState = habitBoardReducer(initialState, {
      type: "CREATE_HABIT",
      habitId: "habit-new-1",
      payload: {
        title: "每日手写 SQL 1 题",
        description: "为 Phase 3 数据库做预热",
        category: "learning",
        frequency: "daily",
        targetDaysPerWeek: 7,
        reminderTimes: ["09:00", "21:00"],
      },
    });
    expect(createdState.habits).toHaveLength(INITIAL_HABITS.length + 1);
    expect(createdState.habits[0]).toMatchObject({
      id: "habit-new-1",
      title: "每日手写 SQL 1 题",
      status: "active",
      completedToday: false,
      streakDays: 0,
      frequency: "daily",
      targetDaysPerWeek: 7,
      reminderTimes: ["09:00", "21:00"],
    });

    // 重复 ID 应触发 Bailout 返回原引用
    const dupCreateState = habitBoardReducer(createdState, {
      type: "CREATE_HABIT",
      habitId: "habit-new-1",
      payload: {
        title: "重复ID拦截",
        description: "",
        category: "focus",
        frequency: "custom",
        targetDaysPerWeek: 3,
        reminderTimes: [],
      },
    });
    expect(dupCreateState).toBe(createdState);

    // 2. 编辑已有习惯应更新配置但完整保留 streakDays / completedToday / status
    const updatedState = habitBoardReducer(createdState, {
      type: "UPDATE_HABIT",
      habitId: "habit-morning-run",
      payload: {
        title: "晨跑 40 分钟（进阶）",
        description: "周中坚持配速训练",
        category: "health",
        frequency: "weekdays",
        targetDaysPerWeek: 5,
        reminderTimes: ["06:45"],
      },
    });
    const updatedRun = updatedState.habits.find(
      (item) => item.id === "habit-morning-run",
    );
    expect(updatedRun).toMatchObject({
      title: "晨跑 40 分钟（进阶）",
      streakDays: 14,
      completedToday: true,
      status: "completed",
      reminderTimes: ["06:45"],
    });

    // 未知 ID 编辑应返回原引用
    const unknownUpdate = habitBoardReducer(updatedState, {
      type: "UPDATE_HABIT",
      habitId: "habit-unknown",
      payload: {
        title: "不存在",
        description: "",
        category: "focus",
        frequency: "custom",
        targetDaysPerWeek: 2,
        reminderTimes: [],
      },
    });
    expect(unknownUpdate).toBe(updatedState);
  });
});
