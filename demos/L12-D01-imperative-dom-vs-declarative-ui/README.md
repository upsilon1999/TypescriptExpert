# 最小化独立 Demo：`L12-D01` — 命令式 DOM 撕裂 vs 声明式 React `UI = f(state)`

- **关联课程**：[L12 - 浏览器与 React 的第一性原理：`UI = f(state)`](../../lessons/phase-02-modern-frontend/L12-browser-and-react-first-principles/02-lesson.md)
- **包名**：`@ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui`
- **单一教学目标**：剥离样式、路由与状态钩子噪音，并排对照“命令式手动维护多处 DOM 节点漏同步 1 处引发的状态与画面撕裂（含手拼 HTML 的 XSS 注入隐患）”与“声明式 React 函数组件 `UI = f(state)` 永远一次性产出完全一致且自动转义的界面”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run typecheck

# 2. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：命令式手动操作 DOM（漏同步 1 处导致界面撕裂）===
  [初始画面]
    列表区   : [✓] 晨跑 30 分钟 | [ ] 学习 TypeScript 45 分钟
    计数区   : 已完成 1/2
    顶部徽章 : 今日待冲刺
  [打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）]
    列表区   : [✓] 晨跑 30 分钟 | [✓] 学习 TypeScript 45 分钟
    计数区   : 已完成 2/2
    顶部徽章 : 今日待冲刺

=== 实验 2：声明式 React UI = f(state)（单一快照，3 处自动一致）===
  [状态快照 1]
  <section><h2>今日习惯清单</h2><p>已完成 1/2 | 顶部徽章：今日待冲刺</p><ul><li>[✓] 晨跑 30 分钟</li><li>[ ] 学习 TypeScript 45 分钟</li></ul></section>
  [状态快照 2（仅替换数据快照，无需手找任何 DOM 节点）]
  <section><h2>今日习惯清单</h2><p>已完成 2/2 | 顶部徽章：今日全部达成！</p><ul><li>[✓] 晨跑 30 分钟</li><li>[✓] 学习 TypeScript 45 分钟</li></ul></section>

=== 实验 3：手拼 HTML 字符串（XSS 风险）vs React JSX 自动转义 ===
  手拼 HTML 字符串（危险原样注入）: <li><script>alert("xss")</script> 每日阅读</li>
  React JSX 输出（自动安全转义） : <li>&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; 每日阅读</li>
```

---

## 3. 代码结构说明

- `src/index.tsx`（109 行）：包含三组核心对照实验——① `ImperativeBoardView` 模拟命令式手动维护 3 处节点漏改 1 处导致状态撕裂；② `HabitBoard` 演示 React 声明式纯函数 `UI = f(state)` 经 `renderToStaticMarkup` 输出 100% 一致的 HTML；③ 对比模板字符串手拼 HTML 与 React JSX 自动防 XSS 转义。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查并开启 `"jsx": "react-jsx"` 与浏览器 `DOM` 类型库。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 与 React 声明式模型究竟在保护什么。

### 实验 1：试图在函数组件里直接篡改父级传入的 `Props`
1. **改动位置**：打开 `src/index.tsx` 第 `60` 行 `function HabitBoard(props: HabitBoardProps) {` 的下一行
2. **临时修改**：插入一行 `props.boardTitle = "子组件偷偷改标题";`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(61,9): error TS2540: Cannot assign to 'boardTitle' because it is a read-only property.
   ```
5. **背后原理**：React 组件遵循**单向数据流**，`props` 是父组件下发的只读数据快照。用 `readonly` 修饰后，任何试图在子组件内部偷改入参的行为都会在编译期被 `TS2540` 立刻拦截。
6. **还原代码**：删掉临时插入的那一行，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：亲手给命令式代码打补丁，体会维护成本乘法爆炸
1. **改动位置**：打开 `src/index.tsx` 第 `42` 行（`this.counterText = ...` 下方）
2. **临时修改**：手动补上缺失的徽章同步代码：
   ```ts
   this.badgeText =
     doneCount === this.tasks.length ? "今日全部达成！" : "今日待冲刺";
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run start`
4. **预期观察到的变化**：
   ```text
     [打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）]
       列表区   : [✓] 晨跑 30 分钟 | [✓] 学习 TypeScript 45 分钟
       计数区   : 已完成 2/2
       顶部徽章 : 今日全部达成！
   ```
5. **背后原理**：虽然在 `markDone` 里补写一行暂时修好了撕裂，但如果业务再新增“取消打卡”“删除习惯”“新增习惯”“一键全选” 4 个动作、界面再加“进度条”“完成率”，命令式写法要在 `5 个动作 × 5 处节点 = 25` 处代码里人工同步！而实验 2 的 React 组件 `HabitBoard` 只需写 1 份 `UI = f(state)` 映射公式，永不漏同步。
6. **还原代码**：删除刚才临时补上的 `this.badgeText = ...` 两行（保留反例演示），重跑 `pnpm run verify:lesson -- L12` 确认通过。
