# 最小化独立 Demo：`L13-D01` — `useState` 渲染快照、函数式更新与不可变更新实验室

- **关联课程**：[L13 - 状态心智模型与不可变更新：`useState` 与 `useReducer`](../../lessons/phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/02-lesson.md)
- **包名**：`@ts-expert/demo-l13-d01-usestate-snapshot-and-immutability`
- **单一教学目标**：剥离一切业务噪音，在终端通过 `jsdom` + 真实 React 19 `createRoot`/`act`，亲眼验证 `useState` 的**渲染快照与批处理陷阱**（`setCount(count + 1)` vs `setCount(prev => prev + 1)`）以及**原地修改同引用被 `Object.is` 跳过刷新** vs **不可变更新触发重渲染**。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 初始挂载画面 ===
  [真实 DOM] count=0 | 反例标签=[晨跑] | 正例标签=[晨跑]

=== 实验 1：渲染快照陷阱（连续两次 setCount(count + 1)）===
  [回调内立刻读取] count 仍是当前帧快照：0
  [更新后 DOM] count=1 | 反例标签=[晨跑] | 正例标签=[晨跑]

=== 实验 2：函数式更新器（连续两次 setCount(prev => prev + 1)）===
  [回调内立刻读取] count 仍是当前帧快照：1
  [更新后 DOM] count=3 | 反例标签=[晨跑] | 正例标签=[晨跑]

=== 实验 3：原地篡改同引用（Object.is 跳过更新）vs 不可变更新 ===
  [原地 push 后内存数组] [晨跑, 原地偷塞]
  [原地 push 后 DOM] count=3 | 反例标签=[晨跑] | 正例标签=[晨跑]
  [DOM 是否刷新] false（同一引用被 Object.is 判定无变化！）
  [不可变拷贝后 DOM] count=3 | 反例标签=[晨跑, 原地偷塞] | 正例标签=[晨跑, 不可变新增]
  [DOM 是否刷新] true（新引用触发刷新，连带暴露之前潜伏的脏数据！）
```

---

## 3. 代码结构说明

- `src/index.tsx`（114 行）：借助 `jsdom` 启动轻量虚拟浏览器壳并挂载纯组件 `SnapshotAndImmutabilityLab`，依次触发 4 个真实按钮点击事件，对照演示渲染快照陷阱、函数式更新器、原地 `.push()` 跳过刷新与不可变展开拷贝刷新。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查，叠加 `DOM` 库与 `react-jsx`。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察运行变化与编译报错，才能真正理解 React 与 TypeScript 底层究竟在保护什么。

### 实验 1：把函数式更新器改回“直接传快照值”，复现丢更新 Bug
1. **改动位置**：打开 `src/index.tsx` 第 `27–28` 行（`handleUpdaterDoubleAdd` 内）
2. **临时修改**：将两行 `setCount((prev) => prev + 1);` 都改为 `setCount(count + 1);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run start`
4. **预期观察到的输出变化**：
   ```text
   === 实验 2：函数式更新器（连续两次 setCount(prev => prev + 1)）===
     [回调内立刻读取] count 仍是当前帧快照：1
     [更新后 DOM] count=2 | 反例标签=[晨跑] | 正例标签=[晨跑]
   ```
5. **背后原理**：在同一渲染帧里，`count` 是定格不变的快照 `1`。直接传 `count + 1` 会往更新队列连塞两条“把状态设成 `2`”的工单，最终只加了 `1`；而传 `(prev) => prev + 1` 是往队列塞两条“在上一条待决结果上 `+ 1`”的函数指令，因此能准确连加 `+2` 变为 `3`。
6. **还原代码**：改回 `setCount((prev) => prev + 1);`，重新运行 `start` 确认 `count=3` 恢复。

### 实验 2：尝试对 `readonly string[]` 状态调用 `.push()`，触发编译期红线拦截
1. **改动位置**：打开 `src/index.tsx` 第 `41` 行（`handleImmutableAdd` 函数体内）
2. **临时修改**：在 `setSafeTags(...)` 上方临时插入一行 `safeTags.push("强行原地修改");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(41,14): error TS2339: Property 'push' does not exist on type 'readonly string[]'.
   ```
5. **背后原理**：React 靠 `Object.is` 对比新旧状态引用来决定是否重渲染，原地 `.push()` 不会产生新引用，不仅当时界面纹丝不动，还会把脏数据埋在内存里污染后续无关渲染。给状态标上 `readonly string[]` 后，TypeScript 编译器在保存代码那一秒就把这类隐蔽 Bug 彻底拦死！
6. **还原代码**：删掉临时插入的 `safeTags.push(...)` 行，再次运行 `typecheck` 确认恢复无报错。
