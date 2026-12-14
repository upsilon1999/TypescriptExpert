// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useKeyboardShortcut } from "./use-keyboard-shortcut";

function ShortcutHarness() {
  const [slashHits, setSlashHits] = useState(0);
  const [escHits, setEscHits] = useState(0);
  const [lastDefaultPrevented, setLastDefaultPrevented] = useState(false);

  useKeyboardShortcut({
    key: "/",
    preventDefault: true,
    onTrigger: (event) => {
      setSlashHits((prev) => prev + 1);
      setLastDefaultPrevented(event.defaultPrevented);
    },
  });

  useKeyboardShortcut({
    key: "Escape",
    ignoreWhenTyping: false,
    onTrigger: () => {
      setEscHits((prev) => prev + 1);
    },
  });

  return (
    <div>
      <input id="typing-box" type="text" />
      <p data-slash="true">{slashHits}</p>
      <p data-esc="true">{escHits}</p>
      <p data-prevented="true">{String(lastDefaultPrevented)}</p>
    </div>
  );
}

describe("useKeyboardShortcut 自定义 Hook 边界与清理测试", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("在非输入区域按 '/' 应触发回调并阻止默认行为，而在 <input> 内打字时应被 ignoreWhenTyping 放行", () => {
    act(() => {
      root.render(<ShortcutHarness />);
    });

    // Act 1：在 window 上按 "/"
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(container.querySelector("[data-slash]")?.textContent).toBe("1");
    expect(container.querySelector("[data-prevented]")?.textContent).toBe(
      "true",
    );

    // Act 2：在输入框内打 "/"，应被 ignoreWhenTyping 放行不误触
    const input = container.querySelector<HTMLInputElement>("#typing-box");
    act(() => {
      input?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(container.querySelector("[data-slash]")?.textContent).toBe("1");
  });

  it("配置 ignoreWhenTyping=false 的 Escape 即使在输入框内也应正常触发", () => {
    act(() => {
      root.render(<ShortcutHarness />);
    });
    const input = container.querySelector<HTMLInputElement>("#typing-box");

    act(() => {
      input?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });

    expect(container.querySelector("[data-esc]")?.textContent).toBe("1");
  });

  it("中文输入法拼字中（isComposing=true）或带 Ctrl/Meta 修饰键时不应误触快捷键", () => {
    act(() => {
      root.render(<ShortcutHarness />);
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          isComposing: true,
          bubbles: true,
        }),
      );
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          ctrlKey: true,
          bubbles: true,
        }),
      );
    });

    expect(container.querySelector("[data-slash]")?.textContent).toBe("0");
  });

  it("组件卸载后必须完整注销 keydown 监听器，避免触发幽灵回调", () => {
    let triggerCount = 0;

    function CountingHookHost() {
      useKeyboardShortcut({
        key: "/",
        onTrigger: () => {
          triggerCount += 1;
        },
      });
      return <p>mounted</p>;
    }

    act(() => {
      root.render(<CountingHookHost />);
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "/" }));
    });
    expect(triggerCount).toBe(1);

    // 卸载后再按 "/"，计数必须保持为 1
    act(() => {
      root.unmount();
    });
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "/" }));
    expect(triggerCount).toBe(1);
  });
});
