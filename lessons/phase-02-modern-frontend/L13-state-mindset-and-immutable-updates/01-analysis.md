# Step 1 单课深度分析文档：`L13` - `状态心智模型与不可变更新：useState 与 useReducer`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L13` / `lessons/phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★☆☆` |
| **关联实战项目** | `projects/p2-habit-dashboard-web` |
| **前序依赖课程** | `L04`（栈/堆内存引用、浅拷贝与词法作用域）、`L06`（不可变数据、`readonly` 与数组纯函数变换）、`L07`（可辨识联合、`switch` 与 `assertNever` 穷尽性检查）、`L10`（数组解构 `const [a, b] = ...`）、`L12`（`UI = f(state)` 声明式渲染、函数组件、只读 `Props`、单向数据流与 `P2` 静态看板骨架） |
| **本课明确不讲（Scope Out）** | 1. `useEffect` 副作用、浏览器 `localStorage` 持久化、键盘快捷键监听与陈旧闭包异步陷阱 → 留待 **`L14`**；<br/>2. 跨层共享 `Context`、组合模式与泛型 UI 组件 → 留待 **`L15`**；<br/>3. `React Hook Form` + `Zod` 新增/编辑习惯表单 → 留待 **`L16`**；<br/>4. `React Router v7` 多视图路由与 `TanStack Query` 服务端异步状态 → 留待 **`L17`**；<br/>5. `@testing-library/react` 完整用户行为测试套件 → 留待 **`L18`**；<br/>6. `useMemo` / `useCallback` / `React.memo` 渲染性能微调 → 留待 **`L37`**（本课只立“先消灭冗余状态”的正确心智，避免过早优化） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能结合**渲染快照（Render Snapshot）**与**自动批处理（Automatic Batching）**机制，准确说出为什么连续调用两次 `setCount(count + 1)` 后立刻 `console.log(count)` 仍打印旧值且界面只加 `1`，并能用函数式更新器 `setCount(prev => prev + 1)` 修复。
2. 能解释 React 为什么要求对对象和数组执行**不可变更新**（基于 `Object.is` 引用比较判断是否需要重渲染），并能在开启 `readonly` 的严格 TS 下编写零原地篡改的数组/对象状态更新逻辑。
3. 能识别组件中“把可计算结果重复塞进 `useState`”的**冗余状态反模式**，改为渲染期间用纯函数直接**派生状态（Derived State）**，并能审查 AI 代码中多余的衍生状态。
4. 能结合 `L07` 的**可辨识联合 + `assertNever` 穷尽性检查**编写强类型 `useReducer`，并将其集成进 `projects/p2-habit-dashboard-web`，实现点击打卡、暂停/恢复切换与多维筛选联动，且通过全部 `typecheck`、`test` 与 `build` 校验。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：普通局部 let 变量为何留不住状态<br/>与 useState 基本用法 + 事件绑定"]
  K2["核心点 2：渲染快照心智、自动批处理<br/>与函数式更新器 prev => prev + 1"]
  K3["核心点 3：对象/数组不可变更新<br/>与 Object.is 浅比较跳过重渲染机制"]
  K4["核心点 4：单一真相源与派生状态<br/>(消除冗余 useState) + 状态提升"]
  K5["核心点 5：强类型 useReducer 状态机<br/>(可辨识联合 Action + assertNever) 与选型边界"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 为什么普通 `let` 变量不能驱动界面更新、`useState` 与事件回调（`onClick`/`onChange`）及 Hook 顶层调用规则 | `L1 基础事实` | 痛点反例 + 生活类比（函数每次重跑像重新拆封新白板，Hook 像 React 后台记事本槽位） | 否（在 Demo 1 中自然承接） |
| 2 | React **渲染快照**、**自动批处理**与**函数式更新器**（为何 `setCount` 后立刻 `console.log` 还是旧值） | `L3 反直觉陷阱` | 电影胶片单帧类比 + 类比边界 + Mermaid 时序图 + 独立 Demo + 改错实验 | **是（`L13-D01`）** |
| 3 | 对象/数组**不可变更新**与 `Object.is` 浅比较（为何原地 `.push()` 界面纹丝不动） | `L3 反直觉陷阱` | `L04` 储物柜钥匙延续类比 + 内存引用对比图 + 独立 Demo + `readonly` 改错实验 | **是（`L13-D01`）** |
| 4 | **派生状态（Derived State）** vs 冗余 `useState` 反模式 + **状态提升（Lifting State Up）** | `L2 抽象模型` | Excel 公式格 vs 手抄副本类比 + 单向数据流回环图 + 正反对照 Demo | **是（`L13-D02`）** |
| 5 | 强类型 **`useReducer`**（可辨识联合 `Action` + `dispatch` + `assertNever`）及与 `useState` 选型边界 | `L2 抽象模型` | 餐厅前台点单票据（Action）交后厨固定规则手册（Reducer）类比 + 独立 Demo + 改错实验 + P2 落地 | **是（`L13-D02`）** |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为 `setCount(count + 1)` 会像 `count = count + 1` 一样当场改写当前变量
- **错误直觉**：受传统同步赋值习惯影响，学员把 `setCount(1)` 理解成“把内存里的 `count` 立刻改成 `1`”，因此看到紧跟着的 `console.log(count)` 依然打印 `0`，或者连续写两行 `setCount(count + 1)` 结果只加 `1` 时，会怀疑电脑或 React 出了 Bug。
- **高频卡壳场景**：在事件回调里先 `setCount(count + 1)`，紧接着用 `count` 发请求或算衍生值，发现拿到的永远是上一次的旧值；或者在一个点击里想连加两次却失效。
- **生活化类比**：**电影胶片的一帧定格画面**。组件每一次执行渲染，就像冲印出一张定格胶片，这一帧里的 `count` 永远是 `0`（印在相纸上的数字绝不会自己变形）；调用 `setCount(count + 1)` 不是拿橡皮擦改这张旧照片，而是向剪辑师递交“下一帧请印 `0 + 1 = 1`”的预约工单。连续递交两张写着 `0 + 1` 的工单，下一帧自然还是 `1`；而传函数 `prev => prev + 1` 相当于递交“在上一张工单结果上再加 1”的流水线指令！
- **类比边界提醒**：电影胶片在拍摄前全部已定型，而 React 组件的下一帧是在用户触发事件（调用 `setState`/`dispatch`）后才按需重新执行函数计算出来的；此外，React 在同一事件内会通过**自动批处理**把多次预约攒齐后只重渲染一次，而不是每递交一张工单就立刻重印一帧。

### 盲区 2：以为改了数组/对象里面的属性再 `setItems(items)`，React 就能发现变化并刷新屏幕
- **错误直觉**：学员刚学会 `items.push(newItem)`，顺手写 `items.push(newItem); setItems(items);`，心想“我明明往数组里塞了新元素，还特意调了 `setItems` 通知 React，怎么屏幕一点反应都没有？”
- **高频卡壳场景**：对象属性原地赋值或数组原地 `.push()`/`.sort()` 后传入同一个引用给 `setState`，导致页面死活不更新；或者为了规避 `readonly` 报错而偷偷删掉类型里的 `readonly`。
- **生活化类比**：延续 `L04` 的**“储物柜门牌钥匙”**。React 的更新安检员极度追求速度，它不会挨个打开储物柜翻看里面的每件衣服变没变，而是直接用 `Object.is(旧钥匙, 新钥匙)` 核对门牌号——你顺着旧钥匙往 `305` 号柜里塞了一双鞋，再把同一把 `305` 号钥匙递给安检员，安检员一看“还是 `305` 号没换柜子”，直接跳过重渲染！只有拷贝到新柜子（如 `[...items, newItem]`）拿到 `306` 号新钥匙，安检员才会立刻放行刷新画面。
- **类比边界提醒**：`Object.is` 比较不仅用于对象引用，也用于原始值（`0` vs `1`、`NaN` vs `NaN` 视作相等、`+0` vs `-0` 视作不等）；此外，不可变更新只需浅拷贝**沿修改路径向上的那一串容器**（结构共享），未改动到的其他兄弟习惯对象直接复用旧引用，并不需要每次把整棵数据树做昂贵的 `structuredClone` 深拷贝。

### 盲区 3：喜欢把“算出来的统计数字/筛选结果”也存一份到 `useState` 里
- **错误直觉**：看到界面上有“习惯列表”“筛选后的列表”“今日完成率”三块展示区域，学员（以及很多不严谨的 AI）会直觉地建三个 `useState`：`habits`、`filteredHabits`、`completionRate`，然后在每个按钮点击事件里手忙脚乱地同时更新三份 state。
- **高频卡壳场景**：改了打卡状态却忘了同步更新 `filteredHabits` 或 `completionRate`，立刻退回到 `L12` 痛恨的“状态与界面撕裂”惨案；或者为了同步它们被迫引入混乱的 `useEffect`（`L14` 头号大坑）。
- **生活化类比**：**Excel 里的自动公式单元格 vs 手工抄写小黑板**。`habits` 和 `filters` 是源头输入格，而 `filteredHabits` 与 `summary` 就像写了 `=COUNTIF(...)` 的公式格——每当源头数据一变，组件函数重跑时自动重新算一遍即可，永远不可能抄错漏抄！
- **类比边界提醒**：如果未来遇到十万条数据的超重计算，每次渲染全量重算确实会卡顿，那是 `L37` 用 `useMemo` 做缓存优化的场景；但在绝大多数常规列表（几十到几千条）下，直接渲染期纯函数派生耗时不到 `0.1ms`，清晰正确远比过早优化重要。

### 盲区 4：在 `if` 条件语句或循环里调用 `useState`/`useReducer`，或把 `useReducer` 当成“必须替代所有 `useState` 的高级货”
- **错误直觉**：学员把 `useState` 当成普通工具函数，随手写进 `if (showFilter) { const [q, setQ] = useState(""); }`；或者学完 `useReducer` 后走极端，连一个简单弹窗开关 `isOpen` 也大费周章写 40 行 Action + Reducer。
- **高频卡壳场景**：条件调用 Hook 导致 React 内部槽位错乱崩溃（`Rendered more/fewer hooks than during the previous render`）；或者相反，把 6 个强联动状态散落在 6 个 `useState` 里到处传 setter 搞成意大利面条。
- **生活化类比**：React 在组件背后维护了一条**按序号排队的固定寄存柜（第 0 格、第 1 格、第 2 格）**，每次重渲染 React 不看变量名，只严格按调用顺序逐格取回上次存的状态！一旦你把第 1 格塞进 `if` 里时有时无，后面所有格子的钥匙都会全员错位。至于 `useState` vs `useReducer`：单身开关用 `useState`（便利贴），多动作强联动状态用 `useReducer`（带编号工单的后台规则引擎）。
- **类比边界提醒**：Hook 并非真的用数组下标实现（React 底层 Fiber 节点上是用单向链表串联 Hook 节点的），但“必须按完全相同的顶层顺序调用，严禁放进条件分支、循环或嵌套函数”这一铁律 100% 精确一致。

---

## 5. 最小化独立 Demo 详细规划

> 说明：由于 `useState` 与 `useReducer` 的核心机制体现在**多次状态更新、批处理与重渲染**上，仅靠 `L12` 的单次静态 `renderToStaticMarkup` 无法复现重渲染与 `Object.is` 跳出。因此本课两个 Demo 将借助极轻量的 `jsdom` 虚拟浏览器壳 + React 19 官方 `createRoot` 与 `act`，在 Node.js 终端里运行 **100% 真实的 React 19 状态更新与重渲染循环**（无需手动打开浏览器即可确定性复现全部输出）。

### Demo 1：`demos/L13-D01-usestate-snapshot-and-immutability/`
- **包名**：`@ts-expert/demo-l13-d01-usestate-snapshot-and-immutability`
- **单一教学目标**：用真实 React 19 `useState` 演练两大反直觉机制——① 渲染快照 + 批处理（`setCount(count + 1)` 连续两次只加 1 vs `setCount(prev => prev + 1)` 连加 2）；② 原地 `.push()` 传同引用被 `Object.is` 静默忽略不重渲染 vs 不可变 `[...prev, item]` 正常重渲染。
- **剥离的噪音与预计规模**：零路由、零 Tailwind、零复杂习惯业务字段，仅保留一个极简计数器 + 标签清单实验组件；核心源码 `src/index.tsx` 控制在 **95–115 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L13`（含 `typecheck` 与 `start`）
- **预期输出结构**：
  - `=== 实验 1：渲染快照陷阱（连续两次 setCount(count + 1)）===`（打印调用后立刻读取仍为 `0`、提交后下一次渲染仅变为 `1`）
  - `=== 实验 2：函数式更新器（连续两次 setCount(prev => prev + 1)）===`（打印队列累加后渲染变为 `3`）
  - `=== 实验 3：原地修改数组（Object.is 同引用跳过重渲染）vs 不可变更新 ===`（打印原地篡改后 `renderCount` 毫无变化、界面滞后；改为 `[...prev.tags, ...]` 新引用后 `renderCount` 递增且界面立即同步）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（逻辑反直觉复现）**：
    - **实验动作**：把实验 2 中的两行 `setCount((prev) => prev + 1)` 改成 `setCount(count + 1)`，运行 `start`。
    - **预期触发**：实验 2 的最终结果不再是 `3`（`+2`），而是只增加 `1` 变成 `2`。
    - **教学领悟**：彻底看清“直接传值依赖当前帧快照，函数式更新器依赖队列中最新待决值”的本质差异。
  - **实验 2（编译期 `readonly` 守护）**：
    - **实验动作**：在 `ProfileState` 的 `readonly tags: readonly string[]` 上直接写 `profile.tags.push("非法原地修改")`，运行 `typecheck`。
    - **预期触发**：编译期立刻报 `TS2339`（`Property 'push' does not exist on type 'readonly string[]'`）。
    - **教学领悟**：体会 TypeScript `readonly` 与 React 不可变更新心智的天然绝配——把原本极难察觉的“界面静默不刷新 Bug”前移为编译期红线报错！

### Demo 2：`demos/L13-D02-typed-usereducer-and-derived-state/`
- **包名**：`@ts-expert/demo-l13-d02-typed-usereducer-and-derived-state`
- **单一教学目标**：用真实 React 19 `useReducer` 演练“可辨识联合 `Action` + `assertNever` 穷尽性检查”，并直观对比“冗余 `useState` 缓存过滤数量导致撕裂”与“纯函数渲染期派生状态（Derived State）零撕裂”。
- **剥离的噪音与预计规模**：零样式、零复杂习惯面板布局，仅用 3 条迷你任务 + 分类/仅看未完成/重置筛选演示 Reducer 与派生状态；核心源码 `src/index.tsx` 控制在 **100–120 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L13`（含 `typecheck` 与 `start`）
- **预期输出结构**：
  - `=== 实验 1：强类型 useReducer 状态流转（派发 3 组 Action）===`（清晰打印每次 `dispatch` 后当前筛选状态与纯函数派生的匹配项数）
  - `=== 实验 2：反例（冗余 useState 缓存计数忘记同步）vs 正例（单一真相源派生状态）===`（直观打印冗余 state 与真实列表数量矛盾，而派生状态永远 100% 吻合）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（`assertNever` 穷尽检查报警）**：
    - **实验动作**：在 `FilterAction` 联合里新增 `{ readonly type: "TOGGLE_ONLY_HIGH_PRIORITY" }`，故意不修改 `filterReducer` 的 `switch`，运行 `typecheck`。
    - **预期触发**：在 `assertNever(action)` 处立刻触发 `TS2345`（`Argument of type '{ readonly type: "TOGGLE_ONLY_HIGH_PRIORITY"; }' is not assignable to parameter of type 'never'`）。
    - **教学领悟**：亲眼见证 `L07` 学的 `assertNever` 如何无缝保护 `useReducer`，新增业务动作时绝不会漏写分支。
  - **实验 2（非法 Action 载荷拦截）**：
    - **实验动作**：尝试调用 `dispatch({ type: "SET_CATEGORY", category: "gaming" })`，运行 `typecheck`。
    - **预期触发**：编译期报 `TS2322`（`"gaming"` 无法赋给分类字面量联合类型）。
    - **教学领悟**：明白 `useReducer` 配合可辨识联合后，组件内任何非法指令在写下那一秒就会被编译器拦下。

---

## 6. 实战项目增量规划（Phase 2 · `projects/p2-habit-dashboard-web`）

- **目标项目**：`projects/p2-habit-dashboard-web/`
- **本课增量核心定位**：将 `L12` 的静态 HabitFlow 看板升级为**可交互状态看板**——支持实时点击“今日打卡 / 撤销打卡”、支持“暂停 / 恢复追踪”状态切换，并支持按**分类、状态与关键词**进行多维组合筛选与一键重置筛选，全部状态由强类型 `useReducer` 统一管理，统计指标与过滤列表全部在渲染期纯函数派生（零冗余衍生 `useState`、零 `useEffect`）。
- **状态更新不变量约定（承接 `L12` 交接备忘）**：
  - `HabitItem` 继续沿用 `L12` 的扁平字段结构，并保持 `paused` 最高优先级：
    - 对 `status === "paused"` 的习惯派发 `TOGGLE_CHECK_IN` 时，Reducer 必须直接忽略并返回原 `state` 引用（防止绕过 UI 禁用态篡改暂停习惯）；
    - 对活跃习惯打卡（`completedToday: false -> true`）：`status` 变为 `"completed"`，`streakDays + 1`，`completedDaysThisWeek + 1`；
    - 撤销今日打卡（`completedToday: true -> false`）：`status` 变为 `"active"`，`streakDays` 与 `completedDaysThisWeek` 各减 1 并用 `Math.max(0, ...)` 防负数；
    - 暂停/恢复切换（`TOGGLE_PAUSE`）：暂停时置 `status: "paused"` 保留原 `completedToday` 与连胜天数；恢复时依据 `completedToday` 精准还原为 `"completed"` 或 `"active"`，避免丢失今日已打卡进度。
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p2-habit-dashboard-web/package.json` — 新增 `devDependencies`: `jsdom`（与 `@types/jsdom`）用于 Vitest 交互式 React 19 状态更新测试（延续 Vitest 单一测试框架，不引入平行框架）
  - `[新增]` `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` — 定义 `HabitFilterCategory`、`HabitFilterStatus`、`HabitFilterState`、`HabitBoardState`、`HabitBoardAction`（可辨识联合）、`createInitialBoardState`、`habitBoardReducer`（含 `assertNever` 穷尽检查）、`selectFilteredHabits` 与 `hasActiveFilters` 纯函数
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` — 多维筛选工具栏组件（分类筛选按钮、状态筛选按钮、受控关键词搜索输入框、匹配结果计数与“重置筛选”按钮；全部只读 Props + 回调上行）
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` — 新增可选/显式回调 Props（`onToggleCheckIn`、`onTogglePause`），把静态状态文字升级为可交互打卡按钮与暂停/恢复切换按钮，暂停态禁用打卡按钮
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 将顶部阶段小标更新为 `Phase 2 · P2 交互式状态看板（L13）`
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` — 接入 `useReducer(habitBoardReducer, habits, createInitialBoardState)` 惰性初始化状态；纯函数派生 `summary`、`filteredHabits`、`activeFilterFlag`；接入 `HabitFilterBar` 并区分“暂无任何习惯”与“当前筛选无匹配结果（含一键重置按钮）”双空状态
  - `[新增]` `projects/p2-habit-dashboard-web/src/state/habit-reducer.test.ts` — 针对 Reducer 与多维筛选纯函数的 AAA 单元测试（覆盖打卡/撤销/防负边界、暂停拦截、暂停恢复还原、组合筛选、空白关键词、原状态不可变零污染等）
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — 保留 `L12` 原有静态/边界/XSS 断言，并新增基于 `jsdom` + `createRoot` + `act` 的真实点击交互测试（点击打卡联动统计数字、暂停/恢复切换、多维筛选与一键重置）
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 更新进度说明、目录树与勾选 `L13`
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck`（0 报错）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test`（Reducer 纯函数单测 + `App` 静态与交互式状态测试全绿）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build`（Vite 6 + Tailwind v4 生产打包成功）
  - `pnpm run verify:lesson -- L13` 与 `pnpm run verify:all`（全仓库 0 报错、0 违规 `any`）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 组件状态（Component State） | 第 3.1 节 | 组件在多次渲染之间能够持久记住、且一旦改变就会自动触发界面刷新的内部动态数据 |
| React 钩子与调用规则（React Hook / Rules of Hooks） | 第 3.1 节 | 以 `use` 开头、为函数组件挂接状态等能力的内置函数；必须只在组件最顶层按固定顺序调用，严禁放进 `if` 或循环 |
| `useState` 与状态设置函数（`useState` / State Setter） | 第 3.1 节 | 声明单个组件状态的 Hook，返回 `[当前状态, 更新预约函数]` 二元组，通知 React 按新值重绘下一帧 |
| 重渲染与渲染快照（Re-render / Render Snapshot） | 第 3.2 节 | 状态更新后 React 重新执行组件函数产出新图纸的过程叫重渲染；每一次渲染内的变量值都是定格不变的快照 |
| 闭包（Closure） | 第 3.2 节 | 内部函数（如事件回调）在出生时随身打包带走外层那一帧作用域变量引用的机制 |
| 自动批处理与更新队列（Automatic Batching / Update Queue） | 第 3.2 节 | React 将同一事件内的多次状态更新攒进队列一次性合并重渲染的性能与一致性机制 |
| 函数式更新器（Functional Updater） | 第 3.2 节 | 向 `setState` 传入 `(prev) => next` 回调函数，让 React 按更新队列里最新的待决值依次计算下一步状态 |
| `Object.is` 比较与跳过重渲染（`Object.is` / Bailout） | 第 3.3 节 | React 对比新旧状态是否同一引用或同值的内置方法；若判定无变化则直接跳过本次重渲染（Bailout） |
| 派生状态与冗余状态（Derived State / Redundant State） | 第 3.4 节 | 可直接由已有 props/state 现场算出来的数据叫派生状态；多建一份 `useState` 重复抄写它们就是易撕裂的冗余状态 |
| 事件处理器与受控输入（Event Handler / `onClick` / `onChange` / Controlled Input） | 第 3.1 节 / 第 6 节 | 响应点击或输入的回调函数叫事件处理器；由 React state 统一掌管 `value` 并经 `onChange` 更新的输入框叫受控输入 |
| 状态提升与回调上行（Lifting State Up / Callback Props） | 第 3.4 节 | 当多个兄弟组件共享同一份数据时，把状态上移到共同父组件，通过 Props 向下传数据、通过回调函数向上汇报意图 |
| `useReducer`、状态归约器、动作与派发（`useReducer` / Reducer / Action / `dispatch`） | 第 3.5 节 | 通过 `dispatch(action)` 提交强类型操作单、由纯函数 `reducer(state, action)` 统一算出新状态的集中式状态管理 Hook |
| 惰性初始化（Lazy Initialization） | 第 3.5 节 / 第 6 节 | 向 `useState(() => ...)` 或 `useReducer(reducer, arg, init)` 传入初始化函数，确保昂贵初始计算只在首次挂载执行一次 |
| `jsdom` 与 React `act` | 第 4.1 节 | `jsdom` 是在 Node.js 中模拟浏览器 DOM 环境的轻量工具；`act()` 用来包裹状态触发操作，确保 React 将更新同步提交完再断言或打印 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张）**：
  1. **图解 1（`sequenceDiagram`）**：React 渲染快照 + 自动批处理时序图——清晰对比连续两次 `setCount(count + 1)`（两次读取帧 #1 快照 `0`，队列写入 `1, 1`）与连续两次 `setCount(prev => prev + 1)`（队列依次计算 `0→1→2`）的完整执行过程。
  2. **图解 2（`flowchart LR`）**：`Object.is` 浅比较与内存引用对比图——直观展示“原地 `push` 同引用（`0xA1 === 0xA1` → Bailout 跳过重渲染）”vs“展开拷贝新引用（`0xA1 !== 0xB2` → 触发重渲染并结构共享未改对象）”。
  3. **图解 3（`flowchart LR`）**：单向数据流与 `useReducer` 闭环架构图——展示 P2 中 `App (useReducer)` → 派生 `summary` & `filteredHabits` → 向下传只读 Props 给 `HabitFilterBar` / `HabitCard` → 用户点击触发回调上行 `dispatch(Action)` → `habitBoardReducer` 纯函数返回新快照的完整闭环。
- **高频报错 FAQ 预判（4 条）**：
  1. 调用 `setCount(count + 1)` 后立刻 `console.log(count)` 打印旧值，或连续调用两次只加了 `1`；
  2. 修改了数组或对象属性后调用 `setHabits(habits)` 界面毫无反应（或直接改 `readonly` 状态触发 `TS2540`/`TS2339`）；
  3. 在 JSX 里误写成 `onClick={handleClick(habit.id)}` 导致刚渲染就立刻无限触发重渲染报错 `Too many re-renders`；
  4. 在 `if` 分支里调用 `useState` 报 `Rendered more hooks than during the previous render`，或用 `useState` 初始化空数组 `useState([])` 推导出 `never[]` 触发 `TS2345`。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 连续调用 `setCount(count + 1)`、`setCount((n) => n + 5)`、`setCount(42)` 的混合队列最终结果推导；② 识别哪些字段应放进 `state`、哪些必须作为派生状态直接计算。
  - 排错/读代码题（2 题）：① 揪出组件中“在 JSX 直接执行回调 `onClick={onRemove(id)}` + 原地 `.splice()` 改状态 + 条件调用 Hook”3 处致命 Bug；② **成长期 AI Code Review 实战**：审查一段 AI 生成的带“冗余 `filteredList` `useState` + 漏同步 + `as any` dispatch”的筛选组件并按规范重构。
  - 动手拓展题（1 题）：为 P2 的 `habitBoardReducer` 设计并新增一个 `RESET_TODAY_CHECK_INS` 动作（一键把所有非暂停习惯重置为“今日待打卡”同时安全回退连胜/本周天数），并写出对应的 Vitest AAA 单测验证不可变性与暂停习惯不受影响。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - **专项能力**：用 AI **审查组件中多余的衍生 `useState`**（对照 `ai-dev-standards-spec.md` 第 1.4 节高频隐患 #3），并坚持“先由自己敲定 `State` 与 `Action` 可辨识联合契约，再让 AI 辅助补全 Reducer 单测或筛选 UI 样板”的契约先行习惯；严禁让 AI 随意把计算结果塞进额外 `useState` 或用 `as` 跳过 Action 类型检查。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（已设计 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L13-D01`、`L13-D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
