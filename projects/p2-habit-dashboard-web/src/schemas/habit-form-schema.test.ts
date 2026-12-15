import { describe, expect, it } from "vitest";
import { INITIAL_HABITS } from "../data/mock-habits";
import { isHabitItem } from "../state/habit-storage-guard";
import {
  formValuesToHabitPayload,
  habitFormSchema,
  habitItemToFormValues,
  type HabitFormValues,
} from "./habit-form-schema";

describe("habitFormSchema — 单字段与跨字段联动校验", () => {
  it("应对合法配置执行首尾去空白并通过校验，同时支持与 HabitItem 双向转换", () => {
    const validInput: HabitFormValues = {
      title: "  早起复习算法  ",
      description: "  每天手写 1 道基础题  ",
      category: "learning",
      frequency: "weekdays",
      targetDaysPerWeek: 5,
      reminders: [{ time: "07:30" }, { time: "20:00" }],
    };

    const parsed = habitFormSchema.safeParse(validInput);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("早起复习算法");
      expect(parsed.data.description).toBe("每天手写 1 道基础题");
      expect(formValuesToHabitPayload(parsed.data)).toEqual({
        title: "早起复习算法",
        description: "每天手写 1 道基础题",
        category: "learning",
        frequency: "weekdays",
        targetDaysPerWeek: 5,
        reminderTimes: ["07:30", "20:00"],
      });
    }

    const firstHabit = INITIAL_HABITS[0];
    expect(firstHabit).toBeDefined();
    if (firstHabit !== undefined) {
      expect(habitItemToFormValues(firstHabit)).toEqual({
        title: firstHabit.title,
        description: firstHabit.description,
        category: firstHabit.category,
        frequency: "weekdays",
        targetDaysPerWeek: 5,
        reminders: [{ time: "07:00" }],
      });
    }
  });

  it("应拦截空白标题、NaN 或非整数目标天数与非法 24 小时制时间格式", () => {
    const result = habitFormSchema.safeParse({
      title: "   ",
      description: "",
      category: "health",
      frequency: "custom",
      targetDaysPerWeek: Number.NaN,
      reminders: [{ time: "25:99" }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((issue) => issue.message);
      expect(messages).toContain("习惯名称至少 2 个字符");
      expect(messages).toContain("每周目标天数必须填写有效数字");
      expect(messages).toContain("请使用 24 小时制 HH:MM 格式（如 07:30）");
    }

    const floatDays = habitFormSchema.safeParse({
      title: "有效标题",
      description: "",
      category: "focus",
      frequency: "custom",
      targetDaysPerWeek: 3.5,
      reminders: [],
    });
    expect(floatDays.success).toBe(false);
    if (!floatDays.success) {
      expect(floatDays.error.issues[0]?.message).toBe("每周目标天数必须为整数");
    }
  });

  it("应拦截每日模式非 7 天、仅工作日模式超过 5 天等跨字段联动违规", () => {
    const invalidDaily = habitFormSchema.safeParse({
      title: "每日打卡测试",
      description: "",
      category: "health",
      frequency: "daily",
      targetDaysPerWeek: 5,
      reminders: [],
    });
    expect(invalidDaily.success).toBe(false);
    if (!invalidDaily.success) {
      expect(invalidDaily.error.issues[0]).toMatchObject({
        path: ["targetDaysPerWeek"],
        message: "每日坚持模式下，每周目标天数必须为 7 天",
      });
    }

    const invalidWeekdays = habitFormSchema.safeParse({
      title: "工作日打卡测试",
      description: "",
      category: "focus",
      frequency: "weekdays",
      targetDaysPerWeek: 6,
      reminders: [],
    });
    expect(invalidWeekdays.success).toBe(false);
    if (!invalidWeekdays.success) {
      expect(invalidWeekdays.error.issues[0]).toMatchObject({
        path: ["targetDaysPerWeek"],
        message: "仅工作日模式下，每周目标天数不能超过 5 天",
      });
    }
  });

  it("应拦截超过 3 条提醒时段以及数组内重复的提醒时段并精准定位到重复行", () => {
    const duplicateReminders = habitFormSchema.safeParse({
      title: "重复提醒测试",
      description: "",
      category: "mindfulness",
      frequency: "custom",
      targetDaysPerWeek: 4,
      reminders: [{ time: "08:00" }, { time: "12:00" }, { time: "08:00" }],
    });
    expect(duplicateReminders.success).toBe(false);
    if (!duplicateReminders.success) {
      expect(duplicateReminders.error.issues[0]).toMatchObject({
        path: ["reminders", 2, "time"],
        message: "提醒时段 08:00 已存在，请勿重复添加",
      });
    }

    const tooManyReminders = habitFormSchema.safeParse({
      title: "超额提醒测试",
      description: "",
      category: "mindfulness",
      frequency: "custom",
      targetDaysPerWeek: 4,
      reminders: [
        { time: "07:00" },
        { time: "12:00" },
        { time: "18:00" },
        { time: "22:00" },
      ],
    });
    expect(tooManyReminders.success).toBe(false);
    if (!tooManyReminders.success) {
      expect(tooManyReminders.error.issues[0]?.message).toBe(
        "最多添加 3 个提醒时段",
      );
    }
  });

  it("isHabitItem 运行时存储守卫应向后兼容旧快照，并拦截非法 frequency 或重复/错格式 reminderTimes", () => {
    const legacyHabit = {
      id: "h-legacy",
      title: "旧版存档习惯",
      description: "无 frequency 与 reminderTimes 字段",
      category: "health",
      status: "active",
      completedToday: false,
      streakDays: 3,
      targetDaysPerWeek: 5,
      completedDaysThisWeek: 2,
    };
    expect(isHabitItem(legacyHabit)).toBe(true);
    expect(
      isHabitItem({
        ...legacyHabit,
        frequency: "weekdays",
        reminderTimes: ["07:30", "21:00"],
      }),
    ).toBe(true);
    expect(isHabitItem({ ...legacyHabit, frequency: "monthly" })).toBe(false);
    expect(
      isHabitItem({ ...legacyHabit, frequency: "daily", targetDaysPerWeek: 3 }),
    ).toBe(false);
    expect(
      isHabitItem({
        ...legacyHabit,
        frequency: "weekdays",
        targetDaysPerWeek: 6,
      }),
    ).toBe(false);
    expect(isHabitItem({ ...legacyHabit, reminderTimes: ["99:00"] })).toBe(
      false,
    );
    expect(
      isHabitItem({ ...legacyHabit, reminderTimes: ["08:00", "08:00"] }),
    ).toBe(false);
  });
});
