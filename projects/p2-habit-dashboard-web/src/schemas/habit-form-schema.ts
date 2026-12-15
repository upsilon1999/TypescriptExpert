import { z } from "zod";
import {
  resolveHabitFrequency,
  resolveHabitReminderTimes,
  type HabitCategory,
  type HabitFrequency,
  type HabitItem,
} from "../types/habit";

export const REMINDER_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MAX_REMINDER_TIMES = 3;

const HABIT_CATEGORY_VALUES = [
  "health",
  "learning",
  "focus",
  "mindfulness",
] as const satisfies readonly HabitCategory[];

const HABIT_FREQUENCY_VALUES = [
  "daily",
  "weekdays",
  "custom",
] as const satisfies readonly HabitFrequency[];

export const reminderEntrySchema = z.object({
  time: z
    .string()
    .trim()
    .regex(REMINDER_TIME_REGEX, "请使用 24 小时制 HH:MM 格式（如 07:30）"),
});

/**
 * 习惯创建与编辑表单的唯一真相源 Zod Schema：
 * 1. 单字段规则：标题去空白 2~40 字、说明 <= 120 字、目标天数 1~7 整数、提醒时段 0~3 条且符合 HH:MM；
 * 2. 跨字段联动规则（.superRefine）：
 *    - frequency === "daily" 时，targetDaysPerWeek 必须等于 7；
 *    - frequency === "weekdays" 时，targetDaysPerWeek 不得超过 5；
 *    - reminders 数组内不允许出现重复的提醒时段。
 */
export const habitFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "习惯名称至少 2 个字符")
      .max(40, "习惯名称最多 40 个字符"),
    description: z
      .string()
      .trim()
      .max(120, "习惯说明最多 120 个字符"),
    category: z.enum(HABIT_CATEGORY_VALUES, {
      errorMap: () => ({ message: "请选择合法的习惯分类" }),
    }),
    frequency: z.enum(HABIT_FREQUENCY_VALUES, {
      errorMap: () => ({ message: "请选择合法的打卡频率" }),
    }),
    targetDaysPerWeek: z
      .number({ invalid_type_error: "每周目标天数必须填写有效数字" })
      .int("每周目标天数必须为整数")
      .min(1, "每周目标至少 1 天")
      .max(7, "每周目标最多 7 天"),
    reminders: z
      .array(reminderEntrySchema)
      .max(MAX_REMINDER_TIMES, `最多添加 ${MAX_REMINDER_TIMES} 个提醒时段`),
  })
  .superRefine((data, ctx) => {
    if (data.frequency === "daily" && data.targetDaysPerWeek !== 7) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetDaysPerWeek"],
        message: "每日坚持模式下，每周目标天数必须为 7 天",
      });
    }

    if (data.frequency === "weekdays" && data.targetDaysPerWeek > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetDaysPerWeek"],
        message: "仅工作日模式下，每周目标天数不能超过 5 天",
      });
    }

    const seenTimes = new Set<string>();
    for (const [index, entry] of data.reminders.entries()) {
      if (seenTimes.has(entry.time)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reminders", index, "time"],
          message: `提醒时段 ${entry.time} 已存在，请勿重复添加`,
        });
      }
      seenTimes.add(entry.time);
    }
  });

export type HabitFormValues = z.infer<typeof habitFormSchema>;

/** 提交给 Reducer 的领域配置载荷（与表单临时字段解耦） */
export interface HabitConfigPayload {
  readonly title: string;
  readonly description: string;
  readonly category: HabitCategory;
  readonly frequency: HabitFrequency;
  readonly targetDaysPerWeek: number;
  readonly reminderTimes: readonly string[];
}

export const DEFAULT_HABIT_FORM_VALUES: HabitFormValues = {
  title: "",
  description: "",
  category: "learning",
  frequency: "weekdays",
  targetDaysPerWeek: 5,
  reminders: [{ time: "08:30" }],
};

export function habitItemToFormValues(habit: HabitItem): HabitFormValues {
  return {
    title: habit.title,
    description: habit.description,
    category: habit.category,
    frequency: resolveHabitFrequency(habit),
    targetDaysPerWeek: habit.targetDaysPerWeek,
    reminders: resolveHabitReminderTimes(habit).map((time) => ({ time })),
  };
}

export function formValuesToHabitPayload(
  values: HabitFormValues,
): HabitConfigPayload {
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    frequency: values.frequency,
    targetDaysPerWeek: values.targetDaysPerWeek,
    reminderTimes: values.reminders.map((entry) => entry.time),
  };
}
