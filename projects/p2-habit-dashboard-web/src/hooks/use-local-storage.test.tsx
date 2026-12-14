// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useLocalStorage } from "./use-local-storage";

interface CounterData {
  readonly count: number;
}

function isCounterData(value: unknown): value is CounterData {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    !("count" in value)
  ) {
    return false;
  }
  return (
    typeof value.count === "number" &&
    Number.isInteger(value.count) &&
    value.count >= 0
  );
}

const TEST_KEY = "test:use-local-storage:counter";

function StorageHarness({
  storageKey = TEST_KEY,
  validator = isCounterData,
}: {
  readonly storageKey?: string | null;
  readonly validator?: (value: unknown) => value is CounterData;
}) {
  const [data, setData, storage] = useLocalStorage<CounterData>(
    storageKey,
    () => ({ count: 0 }),
    validator,
  );

  return (
    <div>
      <p data-count="true">{data.count}</p>
      <p data-error="true">{storage.error ?? ""}</p>
      <button
        type="button"
        data-inc="true"
        onClick={() => setData((prev) => ({ count: prev.count + 1 }))}
      >
        +1
      </button>
      <button type="button" data-reset="true" onClick={storage.reset}>
        重置
      </button>
    </div>
  );
}

describe("useLocalStorage 自定义 Hook 边界与同步测试", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
  });

  it("首次挂载无存档时应使用默认值且不主动写脏 localStorage，更新后落盘并在重新挂载时恢复", () => {
    // Arrange & Act 1：首次挂载
    act(() => {
      root.render(<StorageHarness />);
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("0");
    expect(window.localStorage.getItem(TEST_KEY)).toBeNull();

    // Act 2：点击两次 +1
    const incBtn = container.querySelector<HTMLButtonElement>("[data-inc]");
    act(() => {
      incBtn?.click();
      incBtn?.click();
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("2");
    expect(window.localStorage.getItem(TEST_KEY)).toBe('{"count":2}');

    // Act 3：卸载并重新挂载（模拟浏览器 F5 刷新）
    act(() => {
      root.unmount();
    });
    root = createRoot(container);
    act(() => {
      root.render(<StorageHarness />);
    });

    // Assert
    expect(container.querySelector("[data-count]")?.textContent).toBe("2");
    expect(container.querySelector("[data-error]")?.textContent).toBe("");
  });

  it("当 localStorage 存有损坏 JSON 字符串时应安全回退默认值并暴露 error 提示", () => {
    window.localStorage.setItem(TEST_KEY, "{broken-json");

    act(() => {
      root.render(<StorageHarness />);
    });

    expect(container.querySelector("[data-count]")?.textContent).toBe("0");
    expect(container.querySelector("[data-error]")?.textContent).toContain(
      "读取本地存储失败",
    );
  });

  it("当 localStorage 数据结构非法（如负数或错误字段类型）时应被类型守卫拦截并安全降级", () => {
    window.localStorage.setItem(TEST_KEY, JSON.stringify({ count: -99 }));

    act(() => {
      root.render(<StorageHarness />);
    });

    expect(container.querySelector("[data-count]")?.textContent).toBe("0");
    expect(container.querySelector("[data-error]")?.textContent).toContain(
      "检测到本地存档结构不兼容或已损坏",
    );
  });

  it("应通过 storage 事件同步同源其他标签页的合法写入，并拒绝其他标签页的非法数据", () => {
    act(() => {
      root.render(<StorageHarness />);
    });

    // Act 1：模拟其他标签页写入合法数据
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: TEST_KEY,
          newValue: JSON.stringify({ count: 42 }),
        }),
      );
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("42");
    expect(container.querySelector("[data-error]")?.textContent).toBe("");

    // Act 2：模拟其他标签页写入非法字段
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: TEST_KEY,
          newValue: JSON.stringify({ count: "not-a-number" }),
        }),
      );
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("42");
    expect(container.querySelector("[data-error]")?.textContent).toContain(
      "其他标签页写入了无效格式的数据",
    );
  });

  it("动态切换 storageKey 时应立即读取新键数据，严禁把旧键状态覆写污染新键", () => {
    const keyA = "test:use-local-storage:key-a";
    const keyB = "test:use-local-storage:key-b";
    window.localStorage.setItem(keyA, JSON.stringify({ count: 10 }));
    window.localStorage.setItem(keyB, JSON.stringify({ count: 99 }));

    // Arrange：先挂载 keyA 并 +1 更新为 11
    act(() => {
      root.render(<StorageHarness storageKey={keyA} />);
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("10");
    act(() => {
      container.querySelector<HTMLButtonElement>("[data-inc]")?.click();
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("11");
    expect(window.localStorage.getItem(keyA)).toBe('{"count":11}');

    // Act 1：动态切换到 keyB，应读到 99 且严禁把 keyA 的 11 覆写进 keyB
    act(() => {
      root.render(<StorageHarness storageKey={keyB} />);
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("99");
    expect(window.localStorage.getItem(keyB)).toBe('{"count":99}');

    // Act 2：在 keyB 上 +1 更新为 100，应仅写入 keyB 而不影响 keyA
    act(() => {
      container.querySelector<HTMLButtonElement>("[data-inc]")?.click();
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("100");
    expect(window.localStorage.getItem(keyB)).toBe('{"count":100}');
    expect(window.localStorage.getItem(keyA)).toBe('{"count":11}');
  });

  it("调用 reset() 应清除 localStorage 对应键并恢复默认值，且卸载后必须真正注销 storage 监听器", () => {
    let storageValidationCalls = 0;
    const trackedValidator = (value: unknown): value is CounterData => {
      storageValidationCalls += 1;
      return isCounterData(value);
    };

    window.localStorage.setItem(TEST_KEY, JSON.stringify({ count: 7 }));
    act(() => {
      root.render(<StorageHarness validator={trackedValidator} />);
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("7");
    const callsAfterMount = storageValidationCalls;

    // Act 1：挂载期派发一次 storage 事件，确认监听器处于活跃态（计数 +1）
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: TEST_KEY,
          newValue: JSON.stringify({ count: 15 }),
        }),
      );
    });
    expect(storageValidationCalls).toBe(callsAfterMount + 1);
    expect(container.querySelector("[data-count]")?.textContent).toBe("15");

    // Act 2：点击重置，验证清除 localStorage 并回退默认 0
    const resetBtn = container.querySelector<HTMLButtonElement>("[data-reset]");
    act(() => {
      resetBtn?.click();
    });
    expect(container.querySelector("[data-count]")?.textContent).toBe("0");
    expect(window.localStorage.getItem(TEST_KEY)).toBeNull();

    // Act 3：卸载后再派发 storage 事件，校验函数绝不可再被调用（证明 removeEventListener 真正生效）
    const callsBeforeUnmount = storageValidationCalls;
    act(() => {
      root.unmount();
    });
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: TEST_KEY,
        newValue: JSON.stringify({ count: 99 }),
      }),
    );
    expect(storageValidationCalls).toBe(callsBeforeUnmount);
  });
});
