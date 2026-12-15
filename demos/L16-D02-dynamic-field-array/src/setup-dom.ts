import { JSDOM } from "jsdom";

// 必须在导入 react-hook-form 前挂好 window / document，避免 RHF 在模块加载期误判为非浏览器环境
const dom = new JSDOM("<!doctype html><html><body></body></html>");
for (const key of [
  "window",
  "document",
  "Node",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLFormElement",
  "Event",
] as const) {
  Reflect.set(globalThis, key, key === "window" ? dom.window : dom.window[key]);
}
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const valueSetter = Object.getOwnPropertyDescriptor(
  dom.window.HTMLInputElement.prototype,
  "value",
)?.set;

export function typeValue(input: HTMLInputElement, next: string): void {
  valueSetter?.call(input, next);
  input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}

export function requireEl<T extends Element>(parent: ParentNode, selector: string): T {
  const el = parent.querySelector<T>(selector);
  if (el === null) {
    throw new Error(`未找到预期 DOM 节点：${selector}`);
  }
  return el;
}
