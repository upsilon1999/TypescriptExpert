import {
  MAX_REMINDER_TIMES,
  REMINDER_TIME_REGEX,
} from "../schemas/habit-form-schema";
import type {
  HabitBoardState,
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "./habit-reducer";
import type {
  HabitCategory,
  HabitFrequency,
  HabitItem,
  HabitStatus,
} from "../types/habit";

export const HABIT_BOARD_STORAGE_KEY = "habitflow:board-state:v1";

const VALID_CATEGORIES: ReadonlySet<string> = new Set<HabitCategory>([
  "health",
  "learning",
  "focus",
  "mindfulness",
]);

const VALID_STATUSES: ReadonlySet<string> = new Set<HabitStatus>([
  "active",
  "completed",
  "paused",
]);

const VALID_FREQUENCIES: ReadonlySet<string> = new Set<HabitFrequency>([
  "daily",
  "weekdays",
  "custom",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isHabitCategory(value: unknown): value is HabitCategory {
  return typeof value === "string" && VALID_CATEGORIES.has(value);
}

function isHabitStatus(value: unknown): value is HabitStatus {
  return typeof value === "string" && VALID_STATUSES.has(value);
}

function isOptionalHabitFrequency(
  value: unknown,
): value is HabitFrequency | undefined {
  return (
    value === undefined ||
    (typeof value === "string" && VALID_FREQUENCIES.has(value))
  );
}

function isConsistentFrequencyTarget(
  frequency: HabitFrequency | undefined,
  targetDaysPerWeek: number,
): boolean {
  if (frequency === "daily") {
    return targetDaysPerWeek === 7;
  }
  if (frequency === "weekdays") {
    return targetDaysPerWeek >= 1 && targetDaysPerWeek <= 5;
  }
  return true;
}

function isOptionalReminderTimes(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  if (!Array.isArray(value) || value.length > MAX_REMINDER_TIMES) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (
      typeof item !== "string" ||
      !REMINDER_TIME_REGEX.test(item) ||
      seen.has(item)
    ) {
      return false;
    }
    seen.add(item);
  }
  return true;
}

function isHabitFilterCategory(value: unknown): value is HabitFilterCategory {
  return value === "all" || isHabitCategory(value);
}

function isHabitFilterStatus(value: unknown): value is HabitFilterStatus {
  return value === "all" || isHabitStatus(value);
}

/**
 * 运行时自定义类型守卫：逐字段核验外部存储中的单条习惯数据，
 * 杜绝直接写 JSON.parse(...) as HabitItem 放行脏数据引发白屏；
 * 同时向后兼容 L14/L15 尚未写入 frequency 与 reminderTimes 的旧版存档。
 */
export function isHabitItem(value: unknown): value is HabitItem {
  if (!isRecord(value)) {
    return false;
  }

  const frequency = value["frequency"];
  const targetDaysPerWeek = value["targetDaysPerWeek"];

  return (
    typeof value["id"] === "string" &&
    value["id"].trim().length > 0 &&
    typeof value["title"] === "string" &&
    value["title"].trim().length > 0 &&
    typeof value["description"] === "string" &&
    isHabitCategory(value["category"]) &&
    isHabitStatus(value["status"]) &&
    typeof value["completedToday"] === "boolean" &&
    isNonNegativeInteger(value["streakDays"]) &&
    isNonNegativeInteger(targetDaysPerWeek) &&
    isNonNegativeInteger(value["completedDaysThisWeek"]) &&
    isOptionalHabitFrequency(frequency) &&
    isConsistentFrequencyTarget(frequency, targetDaysPerWeek) &&
    isOptionalReminderTimes(value["reminderTimes"])
  );
}

export function isHabitFilterState(value: unknown): value is HabitFilterState {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isHabitFilterCategory(value["category"]) &&
    isHabitFilterStatus(value["status"]) &&
    typeof value["searchQuery"] === "string"
  );
}

/**
 * 看板状态总守卫：同时校验 habits 数组与 filters 结构，并防止重复习惯 ID 污染渲染 key。
 */
export function isHabitBoardState(value: unknown): value is HabitBoardState {
  if (!isRecord(value)) {
    return false;
  }

  const habits = value["habits"];
  const filters = value["filters"];
  if (!Array.isArray(habits) || !isHabitFilterState(filters)) {
    return false;
  }

  const seenIds = new Set<string>();
  for (const item of habits) {
    if (!isHabitItem(item) || seenIds.has(item.id)) {
      return false;
    }
    seenIds.add(item.id);
  }

  return true;
}
