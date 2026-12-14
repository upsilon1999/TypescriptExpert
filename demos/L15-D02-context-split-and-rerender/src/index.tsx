import { JSDOM } from "jsdom";
import { act, createContext, memo, useCallback, useContext, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

type Theme = "light" | "dark";
interface RenderStats { themeBadge: number; countDisplay: number; incrementBtn: number; }
interface StatsProps { readonly stats: RenderStats; }

// ============ 反例：把低频 theme、高频 count 与动作全塞进 1 个大杂烩 Context ============
interface MonolithicValue { readonly theme: Theme; readonly count: number; readonly increment: () => void; readonly toggleTheme: () => void; }
const MonolithicContext = createContext<MonolithicValue | null>(null);
function useMonolithic(): MonolithicValue {
  const ctx = useContext(MonolithicContext);
  if (ctx === null) throw new Error("useMonolithic 必须在 MonolithicProvider 内部使用");
  return ctx;
}
function MonolithicProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const [theme, setTheme] = useState<Theme>("light");
  const [count, setCount] = useState(0);
  const increment = useCallback(() => setCount((c) => c + 1), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);
  // 哪怕加了 useMemo，只要 count 变了，整份大对象引用照样换新，牵连所有消费者重渲染
  const value = useMemo(() => ({ theme, count, increment, toggleTheme }), [theme, count, increment, toggleTheme]);
  return <MonolithicContext value={value}>{children}</MonolithicContext>;
}
const BadThemeBadge = memo(function BadThemeBadge({ stats }: StatsProps) {
  stats.themeBadge += 1;
  const { theme, toggleTheme } = useMonolithic();
  return <button type="button" data-btn="theme" onClick={toggleTheme}>主题:{theme}</button>;
});
const BadCountDisplay = memo(function BadCountDisplay({ stats }: StatsProps) {
  stats.countDisplay += 1;
  const { count } = useMonolithic();
  return <span data-count="true">计数:{count}</span>;
});
const BadIncrementBtn = memo(function BadIncrementBtn({ stats }: StatsProps) {
  stats.incrementBtn += 1;
  const { increment } = useMonolithic();
  return <button type="button" data-btn="inc" onClick={increment}>+1</button>;
});

// ============ 正解：按职责/频率拆包 + useMemo 锁引用 + React.memo 守入口 ============
interface ThemeContextValue { readonly theme: Theme; readonly toggleTheme: () => void; }
const ThemeContext = createContext<ThemeContextValue | null>(null);
const CountStateContext = createContext<number | null>(null);
const CountActionsContext = createContext<(() => void) | null>(null);

function requireContext<T>(ctx: T | null, hookName: string): T {
  if (ctx === null) throw new Error(`${hookName} 必须在 SplitProvider 内部使用`);
  return ctx;
}
const useTheme = () => requireContext(useContext(ThemeContext), "useTheme");
const useCountState = () => requireContext(useContext(CountStateContext), "useCountState");
const useCountIncrement = () => requireContext(useContext(CountActionsContext), "useCountIncrement");

function SplitProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const [theme, setTheme] = useState<Theme>("light");
  const [count, setCount] = useState(0);
  const increment = useCallback(() => setCount((c) => c + 1), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);
  // 关键：themeValue 仅依赖 theme 与稳定 toggleTheme，修改 count 时它的引用纹丝不动
  const themeValue = useMemo<ThemeContextValue>(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return (
    <ThemeContext value={themeValue}>
      <CountActionsContext value={increment}>
        <CountStateContext value={count}>{children}</CountStateContext>
      </CountActionsContext>
    </ThemeContext>
  );
}
const GoodThemeBadge = memo(function GoodThemeBadge({ stats }: StatsProps) {
  stats.themeBadge += 1;
  const { theme, toggleTheme } = useTheme();
  return <button type="button" data-btn="theme" onClick={toggleTheme}>主题:{theme}</button>;
});
const GoodCountDisplay = memo(function GoodCountDisplay({ stats }: StatsProps) {
  stats.countDisplay += 1;
  const count = useCountState();
  return <span data-count="true">计数:{count}</span>;
});
const GoodIncrementBtn = memo(function GoodIncrementBtn({ stats }: StatsProps) {
  stats.incrementBtn += 1;
  const increment = useCountIncrement();
  return <button type="button" data-btn="inc" onClick={increment}>+1</button>;
});

function runExperiment(title: string, renderTree: (stats: RenderStats) => ReactElement): void {
  console.log(`\n=== ${title} ===`);
  const stats: RenderStats = { themeBadge: 0, countDisplay: 0, incrementBtn: 0 };
  const container = document.createElement("div");
  const root = createRoot(container);
  const fmt = () => `ThemeBadge=${stats.themeBadge}次 | CountDisplay=${stats.countDisplay}次 | IncrementBtn=${stats.incrementBtn}次`;
  act(() => { root.render(renderTree(stats)); });
  console.log(`1. 首次挂载后 -> ${fmt()}`);
  act(() => { container.querySelector<HTMLButtonElement>('[data-btn="inc"]')?.click(); });
  console.log(`2. 点击 +1 后 -> ${fmt()}（屏幕：${container.querySelector("[data-count]")?.textContent}）`);
  act(() => { container.querySelector<HTMLButtonElement>('[data-btn="theme"]')?.click(); });
  console.log(`3. 切主题后   -> ${fmt()}（屏幕：${container.querySelector('[data-btn="theme"]')?.textContent}）`);
  act(() => { root.unmount(); });
}

runExperiment("实验 1（反例）：大杂烩 Context — 点 +1 牵连无关子组件全部重渲染", (s) => (
  <MonolithicProvider><BadThemeBadge stats={s} /><BadCountDisplay stats={s} /><BadIncrementBtn stats={s} /></MonolithicProvider>
));
runExperiment("实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染", (s) => (
  <SplitProvider><GoodThemeBadge stats={s} /><GoodCountDisplay stats={s} /><GoodIncrementBtn stats={s} /></SplitProvider>
));
console.log("\n=== 实验 3：Provider 缺失哨兵护栏 — 脱离 Provider 调用立刻抛出明确错误 ===");
const guardRoot = createRoot(document.createElement("div"), { onUncaughtError: () => {} });
try {
  act(() => { guardRoot.render(<GoodThemeBadge stats={{ themeBadge: 0, countDisplay: 0, incrementBtn: 0 }} />); });
} catch (error: unknown) {
  console.log(`捕获到预期哨兵错误 -> ${error instanceof Error ? error.message : String(error)}`);
}
act(() => { guardRoot.unmount(); });
