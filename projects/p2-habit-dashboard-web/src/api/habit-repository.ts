import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  DEFAULT_HABIT_FILTERS,
  habitBoardReducer,
  type HabitBoardAction,
  type HabitBoardState,
} from "../state/habit-reducer";
import {
  HABIT_BOARD_STORAGE_KEY,
  isHabitBoardState,
  isHabitItem,
} from "../state/habit-storage-guard";
import type { HabitItem } from "../types/habit";

/**
 * 异步习惯数据仓库契约（Repository Pattern）：
 * 页面与 TanStack Query Hooks 只依赖本接口，而不直接耦合 localStorage 或具体 fetch URL。
 * 未来接入 Phase 3/5 真实 REST API 时，仅需新增一个基于 fetch 的实现即可无缝替换。
 */
export interface HabitRepository {
  listHabits(): Promise<readonly HabitItem[]>;
  getHabitById(habitId: string): Promise<HabitItem | null>;
  toggleCheckIn(habitId: string): Promise<HabitItem>;
  togglePause(habitId: string): Promise<HabitItem>;
  createHabit(payload: HabitConfigPayload): Promise<HabitItem>;
  updateHabit(habitId: string, payload: HabitConfigPayload): Promise<HabitItem>;
  resetHabits(): Promise<readonly HabitItem[]>;
  getStorageWarning(): string | null;
}

export interface LocalHabitRepositoryOptions {
  readonly initialHabits?: readonly HabitItem[];
  /** 本地持久化键名；传 null 时仅使用内存保存（便于只读预览与测试隔离） */
  readonly storageKey?: string | null;
  /** 模拟异步网络延迟毫秒数（浏览器默认可用 120ms，测试默认 0ms） */
  readonly delayMs?: number;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function generateHabitId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `habit-${globalThis.crypto.randomUUID()}`;
  }
  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isHabitItemArray(value: unknown): value is readonly HabitItem[] {
  if (!Array.isArray(value)) {
    return false;
  }
  const seenIds = new Set<string>();
  for (const item of value) {
    if (!isHabitItem(item) || seenIds.has(item.id)) {
      return false;
    }
    seenIds.add(item.id);
  }
  return true;
}

/**
 * 复用 L13/L16 的纯领域归约器与运行时存储守卫，构造基于本地存储的异步仓库实现。
 */
export function createLocalHabitRepository(
  options: LocalHabitRepositoryOptions = {},
): HabitRepository {
  const initialHabits = options.initialHabits ?? INITIAL_HABITS;
  const storageKey =
    options.storageKey !== undefined
      ? options.storageKey
      : HABIT_BOARD_STORAGE_KEY;
  const delayMs = options.delayMs ?? 0;

  let storageWarning: string | null = null;
  let memoryHabits: readonly HabitItem[] = [...initialHabits];
  let hasHydratedFromStorage = false;

  const canUseStorage = (): boolean =>
    storageKey !== null &&
    typeof window !== "undefined" &&
    typeof window.localStorage !== "undefined";

  const readFromStorage = (): readonly HabitItem[] => {
    if (!canUseStorage() || storageKey === null) {
      return [...memoryHabits];
    }

    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw === null) {
        if (!hasHydratedFromStorage) {
          memoryHabits = [...initialHabits];
          hasHydratedFromStorage = true;
        }
        storageWarning = null;
        return [...memoryHabits];
      }

      const parsed: unknown = JSON.parse(raw);
      // 向后兼容 L14–L16 的 { habits, filters } 存档格式，同时支持纯数组格式
      if (isHabitBoardState(parsed)) {
        memoryHabits = [...parsed.habits];
        hasHydratedFromStorage = true;
        storageWarning = null;
        return [...memoryHabits];
      }
      if (isHabitItemArray(parsed)) {
        memoryHabits = [...parsed];
        hasHydratedFromStorage = true;
        storageWarning = null;
        return [...memoryHabits];
      }

      storageWarning =
        "检测到本地存档结构不兼容或已损坏，已安全降级为默认习惯快照。";
      memoryHabits = [...initialHabits];
      hasHydratedFromStorage = true;
      return [...memoryHabits];
    } catch {
      storageWarning =
        "读取本地存档时发生解析异常，已安全降级为默认习惯快照。";
      memoryHabits = [...initialHabits];
      hasHydratedFromStorage = true;
      return [...memoryHabits];
    }
  };

  const writeToStorage = (nextHabits: readonly HabitItem[]): void => {
    memoryHabits = [...nextHabits];
    hasHydratedFromStorage = true;
    if (!canUseStorage() || storageKey === null) {
      return;
    }

    try {
      const snapshot: HabitBoardState = {
        habits: nextHabits,
        filters: DEFAULT_HABIT_FILTERS,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
      storageWarning = null;
    } catch {
      storageWarning = "本地存储空间不足或被浏览器禁用，当前修改仅保留在内存中。";
    }
  };

  const runDomainAction = (
    currentHabits: readonly HabitItem[],
    action: HabitBoardAction,
  ): readonly HabitItem[] => {
    const nextState = habitBoardReducer(
      { habits: currentHabits, filters: DEFAULT_HABIT_FILTERS },
      action,
    );
    return nextState.habits;
  };

  return {
    getStorageWarning(): string | null {
      return storageWarning;
    },

    async listHabits(): Promise<readonly HabitItem[]> {
      await sleep(delayMs);
      return readFromStorage();
    },

    async getHabitById(habitId: string): Promise<HabitItem | null> {
      await sleep(delayMs);
      const habits = readFromStorage();
      return habits.find((item) => item.id === habitId) ?? null;
    },

    async toggleCheckIn(habitId: string): Promise<HabitItem> {
      await sleep(delayMs);
      const current = readFromStorage();
      const target = current.find((item) => item.id === habitId);
      if (target === undefined) {
        throw new Error(`未找到编号为 ${habitId} 的习惯，无法打卡`);
      }
      if (target.status === "paused") {
        throw new Error("该习惯当前处于暂停状态，请先恢复追踪后再打卡");
      }

      const nextHabits = runDomainAction(current, {
        type: "TOGGLE_CHECK_IN",
        habitId,
      });
      writeToStorage(nextHabits);
      const updated = nextHabits.find((item) => item.id === habitId);
      if (updated === undefined) {
        throw new Error(`更新习惯 ${habitId} 状态失败`);
      }
      return updated;
    },

    async togglePause(habitId: string): Promise<HabitItem> {
      await sleep(delayMs);
      const current = readFromStorage();
      const target = current.find((item) => item.id === habitId);
      if (target === undefined) {
        throw new Error(`未找到编号为 ${habitId} 的习惯，无法切换暂停状态`);
      }

      const nextHabits = runDomainAction(current, {
        type: "TOGGLE_PAUSE",
        habitId,
      });
      writeToStorage(nextHabits);
      const updated = nextHabits.find((item) => item.id === habitId);
      if (updated === undefined) {
        throw new Error(`更新习惯 ${habitId} 暂停状态失败`);
      }
      return updated;
    },

    async createHabit(payload: HabitConfigPayload): Promise<HabitItem> {
      await sleep(delayMs);
      const current = readFromStorage();
      const habitId = generateHabitId();
      const nextHabits = runDomainAction(current, {
        type: "CREATE_HABIT",
        habitId,
        payload,
      });
      writeToStorage(nextHabits);
      const created = nextHabits.find((item) => item.id === habitId);
      if (created === undefined) {
        throw new Error("创建习惯失败，请重试");
      }
      return created;
    },

    async updateHabit(
      habitId: string,
      payload: HabitConfigPayload,
    ): Promise<HabitItem> {
      await sleep(delayMs);
      const current = readFromStorage();
      if (!current.some((item) => item.id === habitId)) {
        throw new Error(`未找到编号为 ${habitId} 的习惯，无法保存修改`);
      }
      const nextHabits = runDomainAction(current, {
        type: "UPDATE_HABIT",
        habitId,
        payload,
      });
      writeToStorage(nextHabits);
      const updated = nextHabits.find((item) => item.id === habitId);
      if (updated === undefined) {
        throw new Error(`保存习惯 ${habitId} 修改失败`);
      }
      return updated;
    },

    async resetHabits(): Promise<readonly HabitItem[]> {
      await sleep(delayMs);
      memoryHabits = [...initialHabits];
      hasHydratedFromStorage = true;
      storageWarning = null;
      if (canUseStorage() && storageKey !== null) {
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          storageWarning = "重置本地存档时无法清除存储键，已恢复内存默认快照。";
        }
      }
      return [...memoryHabits];
    },
  };
}
