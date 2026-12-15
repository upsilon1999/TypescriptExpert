import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";

export type HabitFilterCategory = "all" | HabitCategory;
export type HabitFilterStatus = "all" | HabitStatus;

export interface HabitFilterState {
  readonly category: HabitFilterCategory;
  readonly status: HabitFilterStatus;
  readonly searchQuery: string;
}

export interface HabitBoardState {
  readonly habits: readonly HabitItem[];
  readonly filters: HabitFilterState;
}

export type HabitBoardAction =
  | { readonly type: "TOGGLE_CHECK_IN"; readonly habitId: string }
  | { readonly type: "TOGGLE_PAUSE"; readonly habitId: string }
  | {
      readonly type: "CREATE_HABIT";
      readonly habitId: string;
      readonly payload: HabitConfigPayload;
    }
  | {
      readonly type: "UPDATE_HABIT";
      readonly habitId: string;
      readonly payload: HabitConfigPayload;
    }
  | {
      readonly type: "SET_CATEGORY_FILTER";
      readonly category: HabitFilterCategory;
    }
  | { readonly type: "SET_STATUS_FILTER"; readonly status: HabitFilterStatus }
  | { readonly type: "SET_SEARCH_QUERY"; readonly query: string }
  | { readonly type: "RESET_FILTERS" };

export const DEFAULT_HABIT_FILTERS: HabitFilterState = {
  category: "all",
  status: "all",
  searchQuery: "",
};

/**
 * 惰性初始化工厂：配合 useReducer 第 3 参数使用，仅在组件首次挂载时构造初始状态快照。
 */
export function createInitialBoardState(
  initialHabits: readonly HabitItem[],
): HabitBoardState {
  return {
    habits: [...initialHabits],
    filters: DEFAULT_HABIT_FILTERS,
  };
}

function assertNever(value: never): never {
  throw new Error(`未处理的 HabitBoardAction 类型：${JSON.stringify(value)}`);
}

/**
 * 纯函数判断当前是否处于任意筛选激活态（用于控制“重置筛选”按钮与空结果提示）。
 */
export function hasActiveFilters(filters: HabitFilterState): boolean {
  return (
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.searchQuery.trim().length > 0
  );
}

/**
 * 强类型状态归约器（Reducer）：
 * 1. 严格不可变更新，绝不原地修改旧数组或旧习惯对象；
 * 2. 严守 L12 约定：暂停中的习惯拒绝打卡操作，恢复暂停时保留原今日完成态；
 * 3. L16 新增 CREATE_HABIT / UPDATE_HABIT，编辑时保留打卡连胜与完成态不丢失。
 */
export function habitBoardReducer(
  state: HabitBoardState,
  action: HabitBoardAction,
): HabitBoardState {
  switch (action.type) {
    case "TOGGLE_CHECK_IN": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined || target.status === "paused") {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        if (item.completedToday) {
          return {
            ...item,
            completedToday: false,
            status: "active" as const,
            streakDays: Math.max(0, item.streakDays - 1),
            completedDaysThisWeek: Math.max(0, item.completedDaysThisWeek - 1),
          };
        }
        return {
          ...item,
          completedToday: true,
          status: "completed" as const,
          streakDays: item.streakDays + 1,
          completedDaysThisWeek: item.completedDaysThisWeek + 1,
        };
      });

      return { ...state, habits: nextHabits };
    }

    case "TOGGLE_PAUSE": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined) {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        if (item.status === "paused") {
          return {
            ...item,
            status: item.completedToday
              ? ("completed" as const)
              : ("active" as const),
          };
        }
        return {
          ...item,
          status: "paused" as const,
        };
      });

      return { ...state, habits: nextHabits };
    }

    case "CREATE_HABIT": {
      if (state.habits.some((item) => item.id === action.habitId)) {
        return state;
      }
      const newHabit: HabitItem = {
        id: action.habitId,
        title: action.payload.title,
        description: action.payload.description,
        category: action.payload.category,
        status: "active",
        completedToday: false,
        streakDays: 0,
        targetDaysPerWeek: action.payload.targetDaysPerWeek,
        completedDaysThisWeek: 0,
        frequency: action.payload.frequency,
        reminderTimes: [...action.payload.reminderTimes],
      };

      return {
        ...state,
        habits: [newHabit, ...state.habits],
      };
    }

    case "UPDATE_HABIT": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined) {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        return {
          ...item,
          title: action.payload.title,
          description: action.payload.description,
          category: action.payload.category,
          frequency: action.payload.frequency,
          targetDaysPerWeek: action.payload.targetDaysPerWeek,
          reminderTimes: [...action.payload.reminderTimes],
        };
      });

      return { ...state, habits: nextHabits };
    }

    case "SET_CATEGORY_FILTER": {
      if (state.filters.category === action.category) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, category: action.category },
      };
    }

    case "SET_STATUS_FILTER": {
      if (state.filters.status === action.status) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, status: action.status },
      };
    }

    case "SET_SEARCH_QUERY": {
      if (state.filters.searchQuery === action.query) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, searchQuery: action.query },
      };
    }

    case "RESET_FILTERS": {
      if (!hasActiveFilters(state.filters) && state.filters.searchQuery === "") {
        return state;
      }
      return {
        ...state,
        filters: DEFAULT_HABIT_FILTERS,
      };
    }

    default:
      return assertNever(action);
  }
}

/**
 * 纯函数派生选择器：在渲染期间直接根据唯一习惯快照与筛选条件算出可见列表，
 * 杜绝额外维护一份 filteredHabits 的冗余 useState。
 */
export function selectFilteredHabits(
  habits: readonly HabitItem[],
  filters: HabitFilterState,
): readonly HabitItem[] {
  const normalizedQuery = filters.searchQuery.trim().toLowerCase();

  return habits.filter((item) => {
    const matchesCategory =
      filters.category === "all" || item.category === filters.category;
    const matchesStatus =
      filters.status === "all" || item.status === filters.status;
    const matchesQuery =
      normalizedQuery.length === 0 ||
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery);

    return matchesCategory && matchesStatus && matchesQuery;
  });
}
