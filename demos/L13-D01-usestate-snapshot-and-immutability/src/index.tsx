import { JSDOM } from "jsdom";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";

// 在 Node.js 终端中启动轻量虚拟 DOM 壳，驱动真实 React 19 状态更新与重渲染
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

function SnapshotAndImmutabilityLab() {
  const [count, setCount] = useState<number>(0);
  // 教学反例：刻意允许可变数组，用于演示原地 push 被 Object.is 忽略
  const [mutableTags, setMutableTags] = useState<string[]>(["晨跑"]);
  // 企业正道：显式标注 readonly string[]，在编译期彻底锁死原地篡改
  const [safeTags, setSafeTags] = useState<readonly string[]>(["晨跑"]);

  function handleBuggyDoubleAdd(): void {
    // 两次读取的都是当前渲染帧里的同一个快照值 count
    setCount(count + 1);
    setCount(count + 1);
    console.log(`  [回调内立刻读取] count 仍是当前帧快照：${count}`);
  }

  function handleUpdaterDoubleAdd(): void {
    // 函数式更新器把“基于上一条待决结果 + 1”排进更新队列
    setCount((prev) => prev + 1);
    setCount((prev) => prev + 1);
    console.log(`  [回调内立刻读取] count 仍是当前帧快照：${count}`);
  }

  function handleMutateInPlace(): void {
    // 反例：原地修改数组后把同一个内存引用传回去，Object.is(旧, 新) 为 true -> 跳过更新
    mutableTags.push("原地偷塞");
    setMutableTags(mutableTags);
    console.log(`  [原地 push 后内存数组] [${mutableTags.join(", ")}]`);
  }

  function handleImmutableAdd(): void {
    // 正例：用展开运算符创建全新数组引用，Object.is(旧, 新) 为 false -> 立即重渲染
    setSafeTags((prev) => [...prev, "不可变新增"]);
  }

  return (
    <main>
      <p id="screen-state">
        count={count} | 反例标签=[{mutableTags.join(", ")}] | 正例标签=[{safeTags.join(", ")}]
      </p>
      <button id="btn-buggy" type="button" onClick={handleBuggyDoubleAdd}>
        快照连加两次
      </button>
      <button id="btn-updater" type="button" onClick={handleUpdaterDoubleAdd}>
        函数式连加两次
      </button>
      <button id="btn-mutate" type="button" onClick={handleMutateInPlace}>
        原地篡改数组
      </button>
      <button id="btn-immutable" type="button" onClick={handleImmutableAdd}>
        不可变新增标签
      </button>
    </main>
  );
}

function clickButton(buttonId: string): void {
  const button = document.getElementById(buttonId);
  if (button === null) {
    throw new Error(`未找到实验按钮 #${buttonId}`);
  }
  act(() => {
    button.click();
  });
}

function readScreen(): string {
  return document.getElementById("screen-state")?.textContent ?? "";
}

const container = document.getElementById("root");
if (container === null) {
  throw new Error("未找到挂载节点 #root");
}

const root = createRoot(container);
act(() => {
  root.render(<SnapshotAndImmutabilityLab />);
});
console.log("=== 初始挂载画面 ===");
console.log(`  [真实 DOM] ${readScreen()}`);

console.log("\n=== 实验 1：渲染快照陷阱（连续两次 setCount(count + 1)）===");
clickButton("btn-buggy");
console.log(`  [更新后 DOM] ${readScreen()}`);

console.log("\n=== 实验 2：函数式更新器（连续两次 setCount(prev => prev + 1)）===");
clickButton("btn-updater");
console.log(`  [更新后 DOM] ${readScreen()}`);

console.log("\n=== 实验 3：原地篡改同引用（Object.is 跳过更新）vs 不可变更新 ===");
const beforeMutateDom = readScreen();
clickButton("btn-mutate");
const afterMutateDom = readScreen();
console.log(`  [原地 push 后 DOM] ${afterMutateDom}`);
console.log(`  [DOM 是否刷新] ${beforeMutateDom !== afterMutateDom}（同一引用被 Object.is 判定无变化！）`);

clickButton("btn-immutable");
const afterImmutableDom = readScreen();
console.log(`  [不可变拷贝后 DOM] ${afterImmutableDom}`);
console.log(`  [DOM 是否刷新] ${afterMutateDom !== afterImmutableDom}（新引用触发刷新，连带暴露之前潜伏的脏数据！）`);

act(() => {
  root.unmount();
});
dom.window.close();
