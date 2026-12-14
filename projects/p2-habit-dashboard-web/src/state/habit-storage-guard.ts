import type {
  HabitBoardState,
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "./habit-reducer";
import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";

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

function isHabitFilterCategory(value: unknown): value is HabitFilterCategory {
  return value === "all" || isHabitCategory(value);
}

function isHabitFilterStatus(value: unknown): value is HabitFilterStatus {
  return value === "all" || isHabitStatus(value);
}

/**
 * 运行时自定义类型守卫：逐字段核验外部存储中的单条习惯数据，
 * 杜绝直接写 JSON.parse(...) as HabitItem 放行脏数据引发白屏。
 */
export function isHabitItem(value: unknown): value is HabitItem {
  if (!isRecord(value)) {
    return false;
  }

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
    isNonNegativeInteger(value["targetDaysPerWeek"]) &&
    isNonNegativeInteger(value["completedDaysThisWeek"])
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
