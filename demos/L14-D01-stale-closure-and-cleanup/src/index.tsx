import { JSDOM } from "jsdom";
import { act, useEffect, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";

// 在 Node.js 中搭建最小浏览器 DOM 环境，以 100% 确定性演示真实 window 事件监听与清理
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "Event", dom.window.Event);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

interface ListenerMetrics {
  activeListeners: number;
  ghostTriggersAfterUnmount: number;
  unmounted: boolean;
}
interface TickerProps {
  readonly metrics: ListenerMetrics;
}

// 反例 1：依赖数组写成 [] 隐瞒了 step，导致监听回调永远锁死第 1 帧快照（陈旧闭包）
function StaleClosureTicker({ metrics }: TickerProps) {
  const [step, setStep] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    const onTick = () => {
      if (metrics.unmounted) metrics.ghostTriggersAfterUnmount += 1;
      setTotal((prev) => prev + step);
    };
    window.addEventListener("demo:tick", onTick);
    metrics.activeListeners += 1;
    return () => {
      window.removeEventListener("demo:tick", onTick);
      metrics.activeListeners -= 1;
    };
  }, []); // ❌ 故意漏写 step，制造陈旧闭包
  return (
    <div>
      <button type="button" onClick={() => setStep(5)}>切步长5</button>
      <p data-out="true">步长={step} | 累计={total}</p>
    </div>
  );
}

// 反例 2：诚实写了 [step]，却漏写清理函数，导致切步长时监听器倍增、卸载后依然幽灵空跑
function LeakingTicker({ metrics }: TickerProps) {
  const [step, setStep] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    const onTick = () => {
      if (metrics.unmounted) metrics.ghostTriggersAfterUnmount += 1;
      setTotal((prev) => prev + step);
    };
    window.addEventListener("demo:tick", onTick);
    metrics.activeListeners += 1;
    // ❌ 故意漏写 return () => window.removeEventListener(...)
  }, [step, metrics]);
  return (
    <div>
      <button type="button" onClick={() => setStep(5)}>切步长5</button>
      <p data-out="true">步长={step} | 累计={total}</p>
    </div>
  );
}

// 正例：诚实声明依赖 [step, metrics] + 函数式更新器 + 完整对称清理函数
function SafeTicker({ metrics }: TickerProps) {
  const [step, setStep] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    const onTick = () => {
      if (metrics.unmounted) metrics.ghostTriggersAfterUnmount += 1;
      setTotal((prev) => prev + step);
    };
    window.addEventListener("demo:tick", onTick);
    metrics.activeListeners += 1;
    return () => {
      window.removeEventListener("demo:tick", onTick);
      metrics.activeListeners -= 1;
    };
  }, [step, metrics]);
  return (
    <div>
      <button type="button" onClick={() => setStep(5)}>切步长5</button>
      <p data-out="true">步长={step} | 累计={total}</p>
    </div>
  );
}

function runScenario(title: string, Component: (props: TickerProps) => ReactElement): void {
  console.log(`\n=== ${title} ===`);
  const metrics: ListenerMetrics = { activeListeners: 0, ghostTriggersAfterUnmount: 0, unmounted: false };
  const container = document.createElement("div");
  const root = createRoot(container);
  const fireTick = () => act(() => { window.dispatchEvent(new Event("demo:tick")); });
  const readText = () => container.querySelector("[data-out]")?.textContent ?? "";

  act(() => { root.render(<Component metrics={metrics} />); });
  fireTick();
  console.log(`1. 初始步长=1 触发 1 次 tick -> ${readText()} | 活跃监听器=${metrics.activeListeners}`);

  act(() => { container.querySelector("button")?.click(); });
  fireTick();
  fireTick();
  console.log(`2. 切步长=5 后触发 2 次 tick -> ${readText()} | 活跃监听器=${metrics.activeListeners}`);

  act(() => { root.unmount(); });
  metrics.unmounted = true;
  fireTick();
  console.log(`3. 卸载组件后再触发 1 次 tick -> 残留监听器=${metrics.activeListeners} | 卸载后幽灵触发=${metrics.ghostTriggersAfterUnmount}`);
}

runScenario("实验 1：漏写依赖 [] 触发陈旧闭包（步长改 5 却仍按旧快照 +1）", StaleClosureTicker);
runScenario("实验 2：漏写清理函数触发监听器泄漏（切步长倍增 + 卸载后幽灵空跑）", LeakingTicker);
runScenario("实验 3：诚实依赖 [step] + 函数式更新器 + 对称清理函数（精准同步零泄漏）", SafeTicker);
