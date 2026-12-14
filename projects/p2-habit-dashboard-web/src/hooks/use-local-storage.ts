import { useCallback, useEffect, useRef, useState } from "react";

export interface LocalStorageMeta {
  readonly error: string | null;
  readonly reset: () => void;
}

export type StorageValueSetter<T> = (next: T | ((prev: T) => T)) => void;

interface StorageState<T> {
  readonly value: T;
  readonly error: string | null;
}

function isUpdaterFunction<T>(
  next: T | ((prev: T) => T),
): next is (prev: T) => T {
  return typeof next === "function";
}

/**
 * 安全从浏览器 localStorage 读取并校验数据：
 * 1. 兼容无 window 静态渲染环境与隐私模式禁用存储异常；
 * 2. 将 JSON.parse 的结果先收入 unknown，必须通过 isValid 类型守卫才采纳。
 */
export function readValidatedStorage<T>(
  key: string | null,
  fallback: T,
  isValid: (value: unknown) => value is T,
): StorageState<T> {
  if (key === null || typeof window === "undefined") {
    return { value: fallback, error: null };
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return { value: fallback, error: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValid(parsed)) {
      return {
        value: fallback,
        error: "检测到本地存档结构不兼容或已损坏，已安全回退为默认数据。",
      };
    }

    return { value: parsed, error: null };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      value: fallback,
      error: `读取本地存储失败（${reason}），已使用默认数据运行。`,
    };
  }
}

/**
 * 强类型泛型自定义 Hook：将 React 状态与浏览器 localStorage 双向安全同步。
 * - 首次挂载采用 useState 惰性初始化同步读盘，避免首屏闪烁与多余二次渲染；
 * - 支持 key 动态切换时安全重读新键，严格阻断旧键状态污染写入新键；
 * - 值变更后在 useEffect 中避重写入外部存储，并捕获配额满等异常温和提示；
 * - 订阅 window "storage" 事件同步同源其他标签页修改，卸载时自动清理监听。
 */
export function useLocalStorage<T>(
  key: string | null,
  createInitialValue: () => T,
  isValid: (value: unknown) => value is T,
): readonly [T, StorageValueSetter<T>, LocalStorageMeta] {
  const [storageState, setStorageState] = useState<StorageState<T>>(() =>
    readValidatedStorage(key, createInitialValue(), isValid),
  );

  const isValidRef = useRef(isValid);
  const createInitialValueRef = useRef(createInitialValue);
  const prevKeyRef = useRef<string | null>(key);
  // 记录最后一次已与外部存储对齐的值引用，在 React StrictMode 下保持幂等且避免首次无改动写盘
  const lastSyncedValueRef = useRef<T>(storageState.value);

  useEffect(() => {
    isValidRef.current = isValid;
    createInitialValueRef.current = createInitialValue;
  }, [isValid, createInitialValue]);

  // 1. 仅当 key 未切换且状态发生主动变化时同步写入外部存储（必须排在重读 Effect 之前，严防旧键数据写入新键）
  useEffect(() => {
    if (key === null || typeof window === "undefined") {
      return;
    }
    if (prevKeyRef.current !== key) {
      return;
    }
    if (Object.is(lastSyncedValueRef.current, storageState.value)) {
      return;
    }

    try {
      const serialized = JSON.stringify(storageState.value);
      if (window.localStorage.getItem(key) !== serialized) {
        window.localStorage.setItem(key, serialized);
      }
      lastSyncedValueRef.current = storageState.value;
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : String(err);
      setStorageState((prev) => ({
        ...prev,
        error: `保存到本地存储失败（${reason}），刷新后改动可能无法保留。`,
      }));
    }
  }, [key, storageState.value]);

  // 2. 当 key 动态切换时，重新读取新键存档并更新对齐引用
  useEffect(() => {
    if (prevKeyRef.current === key) {
      return;
    }
    prevKeyRef.current = key;
    const reloaded = readValidatedStorage(
      key,
      createInitialValueRef.current(),
      isValidRef.current,
    );
    lastSyncedValueRef.current = reloaded.value;
    setStorageState(reloaded);
  }, [key]);

  // 3. 订阅跨标签页 storage 事件，卸载或切换 key 时完整注销监听器防泄漏
  useEffect(() => {
    if (key === null || typeof window === "undefined") {
      return;
    }

    const handleStorage = (event: StorageEvent): void => {
      if (
        event.storageArea !== null &&
        event.storageArea !== window.localStorage
      ) {
        return;
      }
      if (event.key !== null && event.key !== key) {
        return;
      }

      if (event.newValue === null) {
        const fallback = createInitialValueRef.current();
        lastSyncedValueRef.current = fallback;
        setStorageState({ value: fallback, error: null });
        return;
      }

      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (!isValidRef.current(parsed)) {
          setStorageState((prev) => ({
            ...prev,
            error: "其他标签页写入了无效格式的数据，已拒绝同步以保护当前画面。",
          }));
          return;
        }
        lastSyncedValueRef.current = parsed;
        setStorageState({ value: parsed, error: null });
      } catch {
        setStorageState((prev) => ({
          ...prev,
          error: "其他标签页写入了损坏的 JSON 数据，已忽略该次同步。",
        }));
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, [key]);

  const setValue: StorageValueSetter<T> = useCallback((next) => {
    setStorageState((prev) => {
      const nextValue = isUpdaterFunction(next) ? next(prev.value) : next;
      if (Object.is(prev.value, nextValue) && prev.error === null) {
        return prev;
      }
      return { value: nextValue, error: null };
    });
  }, []);

  const reset = useCallback((): void => {
    const fallback = createInitialValueRef.current();
    lastSyncedValueRef.current = fallback;
    let removeError: string | null = null;

    if (key !== null && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : String(err);
        removeError = `清除本地存档失败（${reason}），已先恢复内存中的默认数据。`;
      }
    }

    setStorageState({ value: fallback, error: removeError });
  }, [key]);

  return [
    storageState.value,
    setValue,
    { error: storageState.error, reset },
  ] as const;
}
