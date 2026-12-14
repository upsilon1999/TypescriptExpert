// @vitest-environment jsdom
import { act, memo } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DashboardPreferencesProvider,
  useDashboardPreferencesActions,
  useDashboardPreferencesState,
} from "./DashboardPreferencesContext";

describe("DashboardPreferencesContext — 拆包性能边界与哨兵守卫测试", () => {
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

  it("在 Provider 外部调用消费 Hook 应立即抛出明确中文哨兵错误", () => {
    function OrphanStateReader() {
      const state = useDashboardPreferencesState();
      return <p>{state.viewMode}</p>;
    }
    function OrphanActionsReader() {
      const actions = useDashboardPreferencesActions();
      return <button type="button" onClick={() => actions.setViewMode("table")}>切换</button>;
    }

    const silentRoot1 = createRoot(document.createElement("div"), {
      onUncaughtError: () => {},
    });
    expect(() => {
      act(() => {
        silentRoot1.render(<OrphanStateReader />);
      });
    }).toThrow("useDashboardPreferencesState 必须在 DashboardPreferencesProvider 内部使用");
    act(() => {
      silentRoot1.unmount();
    });

    const silentRoot2 = createRoot(document.createElement("div"), {
      onUncaughtError: () => {},
    });
    expect(() => {
      act(() => {
        silentRoot2.render(<OrphanActionsReader />);
      });
    }).toThrow("useDashboardPreferencesActions 必须在 DashboardPreferencesProvider 内部使用");
    act(() => {
      silentRoot2.unmount();
    });
  });

  it("切换 viewMode 与 density 时，仅消费 State 的组件重渲染，仅消费 Actions 的 memo 组件零多余重渲染", () => {
    const renders = { stateReader: 0, actionsOnly: 0 };

    const StateReader = memo(function StateReader() {
      renders.stateReader += 1;
      const { viewMode, density } = useDashboardPreferencesState();
      return (
        <p data-pref-state="true">
          {viewMode}:{density}
        </p>
      );
    });

    const ActionsOnlyControls = memo(function ActionsOnlyControls() {
      renders.actionsOnly += 1;
      const { setViewMode, setDensity } = useDashboardPreferencesActions();
      return (
        <div>
          <button
            type="button"
            data-act="to-table"
            onClick={() => setViewMode("table")}
          >
            切表格
          </button>
          <button
            type="button"
            data-act="to-compact"
            onClick={() => setDensity("compact")}
          >
            切紧凑
          </button>
        </div>
      );
    });

    act(() => {
      root.render(
        <DashboardPreferencesProvider>
          <StateReader />
          <ActionsOnlyControls />
        </DashboardPreferencesProvider>,
      );
    });

    expect(renders).toEqual({ stateReader: 1, actionsOnly: 1 });
    expect(container.querySelector("[data-pref-state]")?.textContent).toBe(
      "cards:comfortable",
    );

    // 连续触发 2 次状态变更
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-act="to-table"]')?.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-act="to-compact"]')?.click();
    });

    expect(container.querySelector("[data-pref-state]")?.textContent).toBe(
      "table:compact",
    );
    // StateReader 随状态更新重渲染至 3 次，而 ActionsOnlyControls 始终停留在 1 次！
    expect(renders).toEqual({ stateReader: 3, actionsOnly: 1 });
  });
});
