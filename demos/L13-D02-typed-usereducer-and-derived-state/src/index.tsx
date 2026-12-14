import { JSDOM } from "jsdom";
import { act, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

type TaskCategory = "health" | "learning" | "focus";
type FilterCategory = "all" | TaskCategory;

interface TaskItem {
  readonly id: string;
  readonly title: string;
  readonly category: TaskCategory;
  readonly done: boolean;
}

interface FilterState {
  readonly category: FilterCategory;
  readonly onlyPending: boolean;
}

type FilterAction =
  | { readonly type: "SET_CATEGORY"; readonly category: FilterCategory }
  | { readonly type: "TOGGLE_ONLY_PENDING" }
  | { readonly type: "RESET" };

const INITIAL_FILTER: FilterState = { category: "all", onlyPending: false };
const SAMPLE_TASKS: readonly TaskItem[] = [
  { id: "t-1", title: "晨跑 30 分钟", category: "health", done: true },
  { id: "t-2", title: "精读 TS 手册", category: "learning", done: true },
  { id: "t-3", title: "手写 useReducer", category: "learning", done: false },
];

function assertNever(value: never): never {
  throw new Error(`存在未处理的 Action 分支：${JSON.stringify(value)}`);
}

function filterReducer(state: FilterState, action: FilterAction): FilterState {
  switch (action.type) {
    case "SET_CATEGORY":
      return { ...state, category: action.category };
    case "TOGGLE_ONLY_PENDING":
      return { ...state, onlyPending: !state.onlyPending };
    case "RESET":
      return INITIAL_FILTER;
    default:
      return assertNever(action);
  }
}

function ReducerAndDerivedLab() {
  const [filter, dispatch] = useReducer(filterReducer, INITIAL_FILTER);
  // 正例：渲染期由单一真相源纯函数派生，绝不建多余 useState
  const visibleTasks = SAMPLE_TASKS.filter(
    (task) =>
      (filter.category === "all" || task.category === filter.category) &&
      (!filter.onlyPending || !task.done),
  );

  // 实验 2 反例：冗余 useState 缓存长度（重置时记得同步，新增时漏同步立刻撕裂）
  const [habits, setHabits] = useState<readonly string[]>(["晨跑", "精读 TS"]);
  const [redundantCount, setRedundantCount] = useState<number>(2);
  const derivedCount = habits.length;

  return (
    <main>
      <p id="reducer-screen">
        分类={filter.category} | 仅看未完成={String(filter.onlyPending)} | 匹配={visibleTasks.length}
        项 [{visibleTasks.map((item) => item.title).join(" / ")}]
      </p>
      <p id="derived-screen">
        真实列表=[{habits.join(", ")}] | 冗余 useState 计数={redundantCount} | 派生计数={derivedCount}
      </p>
      <button id="btn-cat" type="button" onClick={() => dispatch({ type: "SET_CATEGORY", category: "learning" })}>
        只看学习
      </button>
      <button id="btn-pending" type="button" onClick={() => dispatch({ type: "TOGGLE_ONLY_PENDING" })}>
        切换仅看未完成
      </button>
      <button id="btn-reset" type="button" onClick={() => dispatch({ type: "RESET" })}>
        重置筛选
      </button>
      <button id="btn-add" type="button" onClick={() => setHabits((prev) => [...prev, "正念呼吸"])}>
        新增习惯（漏同步冗余计数）
      </button>
      <button id="btn-restore" type="button" onClick={() => { setHabits(["晨跑", "精读 TS"]); setRedundantCount(2); }}>
        恢复习惯
      </button>
    </main>
  );
}

function click(id: string): void {
  const target = document.getElementById(id);
  if (target === null) throw new Error(`未找到按钮 #${id}`);
  act(() => target.click());
}

const rootEl = document.getElementById("root");
if (rootEl === null) throw new Error("未找到挂载节点 #root");
const root = createRoot(rootEl);
act(() => root.render(<ReducerAndDerivedLab />));

console.log("=== 实验 1：强类型 useReducer + assertNever 状态流转（纯函数派生列表）===");
console.log(`  [初始] ${document.getElementById("reducer-screen")?.textContent ?? ""}`);
click("btn-cat");
console.log(`  [派发 SET_CATEGORY("learning")] ${document.getElementById("reducer-screen")?.textContent ?? ""}`);
click("btn-pending");
console.log(`  [派发 TOGGLE_ONLY_PENDING]      ${document.getElementById("reducer-screen")?.textContent ?? ""}`);
click("btn-reset");
console.log(`  [派发 RESET]                    ${document.getElementById("reducer-screen")?.textContent ?? ""}`);
console.log("\n=== 实验 2：冗余 useState 缓存计数（撕裂反例）vs 渲染期派生状态（正例）===");
console.log(`  [新增前] ${document.getElementById("derived-screen")?.textContent ?? ""}`);
click("btn-add");
console.log(`  [新增后] ${document.getElementById("derived-screen")?.textContent ?? ""}`);
act(() => root.unmount());
dom.window.close();
