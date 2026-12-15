// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { INITIAL_HABITS } from "../data/mock-habits";
import { HABIT_BOARD_STORAGE_KEY } from "../state/habit-storage-guard";
import { createLocalHabitRepository } from "./habit-repository";

describe("createLocalHabitRepository 异步仓库单元测试（L17）", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("listHabits 与 getHabitById 应异步返回完整习惯列表与按 ID 定位单条记录", async () => {
    const repo = createLocalHabitRepository({ storageKey: null });

    const list = await repo.listHabits();
    expect(list.length).toBe(INITIAL_HABITS.length);

    const found = await repo.getHabitById("habit-morning-run");
    expect(found?.title).toBe("晨跑 30 分钟");

    const missing = await repo.getHabitById("habit-does-not-exist");
    expect(missing).toBeNull();
  });

  it("toggleCheckIn 与 togglePause 应不可变更新并持久化到 localStorage，且暂停态拒绝打卡", async () => {
    const repo = createLocalHabitRepository({
      storageKey: HABIT_BOARD_STORAGE_KEY,
    });

    const checked = await repo.toggleCheckIn("habit-deep-work");
    expect(checked.completedToday).toBe(true);
    expect(checked.streakDays).toBe(7);

    // 重新构造仓库实例模拟刷新，应读到持久化的打卡结果
    const reloadedRepo = createLocalHabitRepository({
      storageKey: HABIT_BOARD_STORAGE_KEY,
    });
    const reloaded = await reloadedRepo.getHabitById("habit-deep-work");
    expect(reloaded?.completedToday).toBe(true);
    expect(reloaded?.streakDays).toBe(7);

    // 暂停中的习惯拒绝打卡并抛出清晰业务异常
    await expect(reloadedRepo.toggleCheckIn("habit-english-docs")).rejects.toThrow(
      "暂停状态",
    );

    // togglePause 可把暂停习惯恢复为活跃，再暂停回 paused
    const resumed = await reloadedRepo.togglePause("habit-english-docs");
    expect(resumed.status).toBe("active");
    const pausedAgain = await reloadedRepo.togglePause("habit-english-docs");
    expect(pausedAgain.status).toBe("paused");
  });

  it("createHabit 与 updateHabit 应正确新增与更新习惯并保留历史连胜天数", async () => {
    const repo = createLocalHabitRepository({ storageKey: null });

    const created = await repo.createHabit({
      title: "晚间复盘 15 分钟",
      description: "记录当日收获与明日首要任务",
      category: "mindfulness",
      frequency: "daily",
      targetDaysPerWeek: 7,
      reminderTimes: ["21:30"],
    });
    expect(created.title).toBe("晚间复盘 15 分钟");
    expect(created.streakDays).toBe(0);

    const updated = await repo.updateHabit("habit-morning-run", {
      title: "晨跑 40 分钟",
      description: "保持配速轻松跑",
      category: "health",
      frequency: "daily",
      targetDaysPerWeek: 7,
      reminderTimes: ["06:50"],
    });
    expect(updated.title).toBe("晨跑 40 分钟");
    expect(updated.streakDays).toBe(14);
  });

  it("当 localStorage 遭损坏或篡改时，应降级为默认快照并记录 storageWarning，resetHabits 后清除告警", async () => {
    window.localStorage.setItem(
      HABIT_BOARD_STORAGE_KEY,
      '{"habits":"broken-payload"}',
    );
    const repo = createLocalHabitRepository({
      storageKey: HABIT_BOARD_STORAGE_KEY,
    });

    const list = await repo.listHabits();
    expect(list.length).toBe(INITIAL_HABITS.length);
    expect(repo.getStorageWarning()).toContain("检测到本地存档结构不兼容或已损坏");

    const restored = await repo.resetHabits();
    expect(restored.length).toBe(INITIAL_HABITS.length);
    expect(repo.getStorageWarning()).toBeNull();
    expect(window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY)).toBeNull();
  });
});
