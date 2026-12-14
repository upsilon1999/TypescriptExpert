# Step 1 单课深度分析文档：`L14` - `副作用真相与自定义 Hook：useEffect 何时该用与何时不该用`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L14` / `lessons/phase-02-modern-frontend/L14-effects-and-custom-hooks/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p2-habit-dashboard-web`（封装 `localStorage` 本地存储持久化同步 Hook 与键盘快捷键 Hook，接入习惯看板） |
| **前序依赖课程** | `L04`（副作用、引用类型与词法作用域）、`L07`（自定义类型守卫 `x is T` 与收窄）、`L08`（泛型函数与类型实参推导）、`L10`（Promise、异步事件循环与运行时边界 `JSON.parse` 不可信原则）、`L12`（React 声明式渲染与 `<StrictMode>`）、`L13`（渲染快照、闭包、`useState`/`useReducer`、函数式更新器、派生状态与 `jsdom`+`act` 交互测试） |
| **本课明确不讲（Scope Out）** | 1. 跨层级共享状态的 `Context` 边界与泛型 UI 组件组合模式（留待 `L15`）；<br/>2. React Hook Form + Zod 复杂表单工程（留待 `L16`，本课在 P2 存储边界复用 `L07` 自定义类型守卫零依赖完成运行时校验，并预告 `L16` 引入 Zod 后可无缝升级）；<br/>3. 真实服务端 HTTP API 缓存、乐观更新与 TanStack Query / React Router v7（留待 `L17`；本课 `D02` 仅用本地可控异步查询模拟器讲透防抖与竞态取消底层原理，并明确说明企业级服务端数据请求应交由 TanStack Query 而非手写海量 `useEffect` fetch）；<br/>4. Testing Library 用户行为组件测试（留待 `L18`，本课沿用 `L13` 已掌握的 `jsdom` + `createRoot` + `act` 机制）；<br/>5. `useLayoutEffect` / `useSyncExternalStore` 高阶调度细节（仅在底层原理处作一句话延伸定位，不展开语法） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用一句话讲清 `useEffect` 的唯一合法职责是**“把 React 组件与外部系统保持同步”**，并能一眼挑出并重构 AI 与新手最常写的 **3 类滥用 `useEffect` 反模式**（同步派生状态、借 Effect 中转用户事件、无条件状态联动死循环）。
2. 能在本地运行最小化 Demo `L14-D01`，亲眼复现**漏写依赖数组引发的“陈旧闭包（Stale Closure）”**与**漏写清理函数引发的“幽灵监听器泄漏”**，并用“诚实依赖 + 函数式更新器 + `return () => cleanup()`”彻底修复。
3. 能在本地运行最小化 Demo `L14-D02`，复现异步搜索中“先发后到”导致旧结果覆盖新结果的**竞态条件（Race Condition）**事故，并掌握封装**防抖（Debounce）+ `AbortController` / `cancelled` 双重取消**自定义 Hook 的完整方法。
4. 能在实战项目 `projects/p2-habit-dashboard-web` 中独立落地强类型 **`useLocalStorage<T>`**（含惰性初始化读盘、运行时类型守卫防脏数据、`useEffect` 写盘与跨标签页 `storage` 事件同步及异常降级）与 **`useKeyboardShortcut`**（含 `useRef` 稳定回调、输入框防误触与输入法 `isComposing` 守卫），并通过全部 `typecheck`、Vitest 单测与 `vite build`。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：useEffect 第一性原理<br/>同步外部系统 vs 3 类滥用红线"] --> K2["核心点 2：依赖数组与陈旧闭包<br/>诚实依赖 + 函数式更新器"]
  K2 --> K3["核心点 3：清理函数与 StrictMode 真相<br/>防监听器泄漏与定时残留"]
  K3 --> K4["核心点 4：异步竞态覆盖与防抖取消<br/>AbortController + cancelled 标志位"]
  K4 --> K5["核心点 5：自定义 Hook 与 useRef 边界<br/>复用带状态同步逻辑 + localStorage/快捷键落地"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | `useEffect` 的本质（同步外部系统）与“何时不该用”决策树 | `L2 抽象模型` | 生活类比（厨房做菜 vs 给外卖平台同步招牌）+ 决策 Mermaid 流程图 + 反例重构 | 否（正反对比内嵌正文与 AI 审查清单） |
| 2 | 依赖数组三形态、陈旧闭包（Stale Closure）与清理函数（Cleanup）防泄漏 | `L3 反直觉陷阱` | 生活类比（过期的对讲机频道表 + 退房交钥匙）+ 时序 Mermaid 图 + `D01` 独立实验 + 改错实验 | **是（`L14-D01`）** |
| 3 | 异步竞态条件（Race Condition）、防抖（Debounce）与 `AbortController` 取消 | `L3 反直觉陷阱` | 生活类比（先后点两份外卖，早点的慢单最后送到把桌上的热饭盖掉）+ `sequenceDiagram` + `D02` 独立实验 + 改错实验 | **是（`L14-D02`）** |
| 4 | 自定义 Hook（Custom Hook）命名契约、`useRef` 两大工程职责与外部存储运行时边界守卫 | `L2 抽象模型` | 生活类比（可复用配方盒 vs 共享同一锅汤；`useRef` 像不触动屏幕刷新的“口袋记事本”）+ 接入 P2 实战项目 | 否（`D02` 承接抽象封装，P2 完整实战落地） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把 `useEffect` 当成“监听某变量变化后顺手算另一个状态”的万能胶水
- **错误直觉**：学完 `useState` 后，一遇到“筛选条件变了就更新列表”或“点击提交后发通知”，新手（以及许多 AI 模型）的本能反应都是立刻写一个 `useEffect(() => setFiltered(habits.filter(...)), [habits, query])`，以为“数据变了再联动更新一下很自然”。
- **高频卡壳场景**：写出成串互锁的 `useEffect` 后，页面出现闪烁（先画 1 帧旧列表，提交完立刻触发第 2 帧重渲染）、状态滞后半拍，甚至因为把对象/数组直接塞进依赖数组触发无限重渲染死循环（`Maximum update depth exceeded`）。
- **生活化类比**：餐厅菜单里“每份套餐总价 = 主食 + 饮料”。你应该在算账那一刻直接把主食和饮料相加（渲染期纯函数派生），而不是每次改完主食价格后，专门雇一个保安站在门外盯着菜单，等菜单贴上墙后再跑进来重新涂改总价并重贴一遍（`useEffect` + 多余 `setState`）。`useEffect` 只用来通知“墙外的外部系统”——比如把最新菜单同步上传到外卖平台、或给浏览器挂键盘监听。
- **类比边界提醒**：并非所有在 `useEffect` 中调用 `setState` 都是错的！当新数据**真正来自外部系统**（例如跨标签页 `storage` 事件回调、或异步网络/搜索结果返回）时，在回调中调用 `setState` 把外部变化同步回 React 状态是完全合法且必要的；禁止的只是“用 `useEffect` 去同步原本全在 React 内部就能算出来的派生值”。

### 盲区 2：以为 `useEffect(..., [])` 里的回调能自动读到最新的 state（陈旧闭包陷阱）
- **错误直觉**：觉得 `const [step, setStep] = useState(1)` 里的 `step` 是一个随时更新的“实时大屏”，在组件首次挂载时用 `useEffect(..., [])` 绑一次监听器，以后 `step` 改成 `5` 时监听器自然就读到 `5`。
- **高频卡壳场景**：为了“防止监听器反复重绑”，故意把依赖数组写成空数组 `[]` 撒谎隐瞒 `step`，结果运行后发现步长明明在界面上变成了 `5`，每次触发事件却依然顽固地加 `1`，而且没有任何报错，查半天摸不着头脑。
- **生活化类比**：结合 `L13` 的电影胶片类比，第 1 帧渲染创建出来的监听回调函数，随身拍了一张当时 `step = 1` 的拍立得照片放进兜里（闭包）。如果依赖数组写 `[]`，等于告诉 React“永远别换新保安，一直让拿着第 1 帧老照片的保安站岗”，后面舞台上的道具早换成 `step = 5` 了，老保安低头看兜里的照片依然只会喊 `1`。
- **类比边界提醒**：闭包捕获的不是“某一行文字”，而是那一帧词法作用域里的变量绑定；同时，`React` 保证 `setState` / `dispatch` 自身引用跨渲染稳定，且函数式更新器 `setTotal((prev) => prev + step)` 中的 `prev` 由 React 更新队列在结算时实时注入，不需要把 `total` 放进依赖数组（但 `step` 依然必须诚实列入 `[step]` 或通过受控的 `useRef` 读取）。

### 盲区 3：以为清理函数（Cleanup）只在组件被彻底关闭/卸载时才跑一次，且看不懂 `<StrictMode>` 为何跑两次
- **错误直觉**：把 `return () => { ... }` 理解成“关电脑前最后扫一次地”，以为只要组件还留在屏幕上，清理函数就不会执行；或者开启 `<StrictMode>` 后看到 `useEffect` 控制台打印了两次，吓得以为 React 出 Bug 了或赶紧把 `<StrictMode>` 删掉。
- **高频卡壳场景**：忘记在 `useEffect` 返回 `() => window.removeEventListener(...)` 或 `clearTimeout`，当依赖变化重跑 `useEffect` 后，屏幕上同时叠了 2 个、3 个甚至 10 个重复监听器，点 1 下键盘触发多次；组件卸载后定时器依然在后台强行跑回调，造成内存泄漏与异常告警。
- **生活化类比**：每次依赖变更重新同步，就像换房间住酒店：**搬进新房间（新 Effect）之前，必须先退掉旧房卡并拔掉旧房间电源（旧 Cleanup）**；最后彻底离店（组件卸载 Unmount）时，再退最后一张房卡。而 `<StrictMode>` 在开发期故意让你“刚入住 → 立刻模拟退房 → 再重新入住”，就像消防演习专门检查你有没有忘记写退房清理逻辑！
- **类比边界提醒**：React 并不是在“下一次渲染开始前”就立刻执行旧清理函数，而是先用新状态渲染并把新 DOM 提交到屏幕后，**先执行上一次 Effect 的清理函数，再紧接着执行这一次新的 Effect 本体**；且 `<StrictMode>` 双重校验仅在开发环境生效，生产构建（`vite build`）下只会执行 1 次。

### 盲区 4：误以为调用自定义 Hook 就能让两个组件共享同一份数据，或以为 `localStorage` 里读出来的数据天然符合 TS 类型
- **错误直觉**：① 看到 `Header` 和 `Sidebar` 都写了 `useLocalStorage("count", 0)` 或 `useCounter()`，以为“既然叫同一个 Hook，改一个地方另一个组件内存状态会自动联动”；② 写 `JSON.parse(raw) as HabitItem[]` 觉得省事又没有 TS 红线，忘了用户手动改坏浏览器存储或版本升级字段缺失时会直接把整页弄白屏。
- **高频卡壳场景**：两个组件分别调用同一自定义 Hook 却互相看不到更新（不明白 Hook 复用的是逻辑配方而非共享状态）；或者 `localStorage` 里残留一段不合法 JSON / 旧版缺字段数据，一打开页面立刻抛出 `SyntaxError` 或 `.map is not a function` 白屏崩溃。
- **生活化类比**：① 自定义 Hook 就像一份**“标准炒饭食谱”**：两张餐桌都按同一份食谱各炒了一盘饭（复用逻辑配方），但 A 桌往自己盘里加辣椒，并不会凭空变到 B 桌的盘子里（各自拥有独立的 `useState`/`useEffect` 槽位；想同页共享请用 `L13` 状态提升或 `L15` Context；跨标签页同源存储才靠 `storage` 事件联动）。② `localStorage` 就像放在大楼门口公共快递柜里的纸箱，任何浏览器插件或用户按 `F12` 都能改里面的内容，取回时必须经过运行时类型守卫逐项安检，不合格立刻安全降级。
- **类比边界提醒**：同一浏览器**不同标签页**之间修改同一 `localStorage` key 会触发 `window` 的 `storage` 事件，但**当前标签页自己**调用 `localStorage.setItem` 不会向自己触发 `storage` 事件——因此同页多组件仍须坚持单一真相源（状态提升）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用 `jsdom` + React 19 `createRoot` + `act` 真实挂载与卸载，100% 确定性输出，零外网依赖、零飘忽耗时等待。

### Demo 1：`demos/L14-D01-stale-closure-and-cleanup/`
- **包名**：`@ts-expert/demo-l14-d01-stale-closure-and-cleanup`
- **单一教学目标**：通过标准浏览器事件监听（`window.addEventListener("demo:tick", ...)`），直观对照**漏写依赖引发的陈旧闭包**、**漏写清理函数引发的监听器倍增与卸载泄漏**，以及**诚实依赖 + 函数式更新器 + 完整清理函数**的正确同步方案。
- **剥离的噪音与预计规模**：剥离一切样式、复杂表单与随机异步计时器，仅保留 3 个极简计步器组件（`StaleClosureTicker` / `LeakingTicker` / `SafeTicker`）与一个监听计数统计器；核心源码 `src/index.tsx` 预计 110–120 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L14`
- **预期输出结构**：
  - `=== 实验 1：漏写依赖 [] 触发“陈旧闭包”（步长改 5 却仍按旧快照 +1） ===`
  - `=== 实验 2：漏写清理函数触发“监听器泄漏”（切步长倍增 + 卸载后幽灵空跑） ===`
  - `=== 实验 3：诚实依赖 [step] + 函数式更新器 + 清理函数（精准同步且卸载零泄漏） ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `SafeTicker` 的 `useEffect` 依赖数组中把 `[step]` 故意改成空数组 `[]`，重新运行 `pnpm --filter @ts-expert/demo-l14-d01-stale-closure-and-cleanup run start`。
  - **实验 1 预期触发**：代码虽无 TS 编译报错，但实验 3 切换步长 `1 -> 5` 后触发 2 次 tick，总计从预期的 `11` 退化成陈旧的 `3`（每次依然只加第 1 帧锁死的 `1`）。
  - **实验 1 教学领悟**：切身体会到依赖数组不是“性能优化开关”，而是告诉 React “这个同步逻辑依赖哪些快照变量”的诚实清单；对依赖数组撒谎就是陈旧闭包的元凶。
  - **实验 2 动作**：还原 `[step]` 后，在 `SafeTicker` 的 `useEffect` 中注释掉 `return () => { ... }` 整段清理函数，重新运行 `start`。
  - **实验 2 预期触发**：实验 3 切换步长后 1 次 tick 同时唤醒新旧 2 个监听器（总计暴增并失真），且组件 `root.unmount()` 卸载后 `activeListeners` 仍不为 `0`、卸载后再派发 `"demo:tick"` 依然持续触发幽灵回调！
  - **实验 2 教学领悟**：彻底理解“每次依赖变更重同步前 + 组件卸载时都会执行上一次清理函数”的对称配对铁律（凡 `addEventListener` 必配 `removeEventListener`）。

### Demo 2：`demos/L14-D02-debounced-search-race-condition/`
- **包名**：`@ts-expert/demo-l14-d02-debounced-search-race-condition`
- **单一教学目标**：通过可控异步搜索模拟器确定性复现“先发后到”导致的**异步竞态覆盖事故**，并演示如何抽取强类型泛型自定义 Hook `useDebouncedSearch<T>`（组合**防抖 `setTimeout`/`clearTimeout`** + **`AbortController` 信号取消** + **`cancelled` 闭包防线**）实现零浪费请求、零过期结果覆盖。
- **剥离的噪音与预计规模**：剥离真实 HTTP 网络与 UI 样式，用 ~25 行确定性 `createControlledSearchApi()`（支持 `AbortSignal` 与按序号手动 `resolveRequest(id, items)` 精确制造“后发先到、先发后到”）驱动反例 `NaiveSearch` 与正例 `SafeDebouncedSearch`；核心源码 `src/index.tsx` 预计 115–120 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L14`
- **预期输出结构**：
  - `=== 实验 1：无清理取消的 useEffect 遭遇“先发后到”竞态覆盖惨案 ===`（搜 `"react"` 却被迟到的 `"r"` 结果覆盖！）
  - `=== 实验 2：自定义 Hook useDebouncedSearch<T>（防抖消噪 + AbortController/cancelled 拦截旧响应） ===`（连打 `"r" -> "re" -> "react"` 仅发 1 次请求；切搜 `"ts"` 自动中止旧请求，旧响应强行返回也被彻底拦截）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `useDebouncedSearch` 的清理函数中注释掉 `cancelled = true;` 与 `controller.abort();`，运行 `start`。
  - **实验 1 预期触发**：实验 2 中原本已被拦下的旧请求 `"react"` 在延迟到达后直接覆盖掉当前 `"ts"` 的正确列表，且 `已取消请求数` 从 `1` 掉为 `0`！
  - **实验 1 教学领悟**：直观看到网络到达顺序与发出顺序无关，单靠防抖救不了已经发出去的旧请求，必须靠 `useEffect` 清理函数中的取消机制守住异步一致性底线。
  - **实验 2 动作**：还原清理函数后，尝试把 `useDebouncedSearch` 传给 `fetcher` 的调用处故意漏传 `signal` 参数或把状态泛型改为不匹配类型（或将 `useDebouncedSearch` 声明的泛型 `<T>` 调用处误把返回的 `readonly SearchItem[]` 字段拼错成 `item.name`），运行 `typecheck`。
  - **实验 2 预期触发**：触发真实 TS 编译期报错（如 `TS2339: Property 'name' does not exist on type 'SearchDoc'`），并在 Step 2 实测锁定精准报错码与关键词。
  - **实验 2 教学领悟**：理解自定义 Hook 结合泛型 `<T>` 后，既能复用完整的防抖与竞态取消状态机，又能把具体业务数据的严格类型无损透传到调用组件。

---

## 6. 实战项目增量规划（`projects/p2-habit-dashboard-web/`）

- **目标项目**：`projects/p2-habit-dashboard-web/`
- **架构演进原则**：
  - 严格保留 `L13` 已沉淀的纯函数 `habitBoardReducer`、`HabitBoardState`/`HabitBoardAction`（零破坏前序 6 条 Reducer 单测与 11 条 `App` 回归测试）；
  - 坚持**单一真相源**：不引入第二份重复的 `habits` 状态，而是将 `App.tsx` 的 `boardState` 接入通用强类型持久化 Hook `useLocalStorage<HabitBoardState>`，并继续通过 `setBoardState((prev) => habitBoardReducer(prev, action))` 复用强类型 `dispatch` 入口，彻底杜绝“多一份 `useState` + `useEffect` 互相拷贝”的反模式！
  - 守住运行时外部存储边界：对 `localStorage` 读出的 `unknown` 数据使用手写强类型类型守卫 `isHabitBoardState` 逐字段检验（不提前透支 `L16` 的 Zod 依赖），损坏数据时安全回退至初始快照并向用户展示可感知的温和提示横幅（绝不静默吞错）。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts` — 导出 `HABIT_BOARD_STORAGE_KEY` 常量与强类型运行时守卫 `isHabitItem`、`isHabitFilterState`、`isHabitBoardState`（零 `any`，校验字面量枚举、有限非负数字与完整结构）
  - `[新增]` `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts` — 通用泛型自定义 Hook `useLocalStorage<T>`（支持惰性初始化同步读盘、可选 `key: string | null` 控制禁用持久化、`isValid` 运行时守卫与 `useRef` 稳定引用、`useEffect` 避重同步写盘、跨标签页 `storage` 事件监听与 cleanup 清理、异常降级 `error` 提示与 `reset()` 方法）
  - `[新增]` `projects/p2-habit-dashboard-web/src/hooks/use-keyboard-shortcut.ts` — 通用键盘快捷键自定义 Hook `useKeyboardShortcut`（支持目标按键 `key`、是否开启 `enabled`、`ignoreWhenTyping` 防输入框误触、`event.isComposing` 防中文输入法拼字误触、`preventDefault` 阻止 `/` 键入输入框、`useRef` 稳定最新回调避免监听器反复拆装、`useEffect` 注册与卸载清理 `keydown`）
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` — 使用 `useRef<HTMLInputElement>(null)` 挂载搜索框 DOM 引用；接入两次 `useKeyboardShortcut`（按 `/` 一键聚焦搜索框，按 `Escape` 在聚焦或激活筛选时一键重置并失焦）；在 UI 上展示 `<kbd>/</kbd>` 与 `<kbd>Esc</kbd>` 快捷键微提示
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 更新阶段标识为 `Phase 2 · P2 本地持久化与快捷键看板（L14）` 与副标题说明
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` — 新增可选 `storageKey?: string | null`（当传入自定义 `habits` 且未指定 `storageKey` 时默认关闭本地读盘以保证静态快照测试纯洁，正常打开 `<App />` 默认启用 `HABIT_BOARD_STORAGE_KEY`）；接入 `useLocalStorage` + `habitBoardReducer` 保持单一真相源；展示存储异常温和提示条与“恢复默认数据”按钮
  - `[新增]` `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.test.tsx` — 覆盖默认值回退、写盘与重新挂载恢复、损坏 JSON 拦截与 `error` 提示、非法字段结构守卫拦截、跨标签页 `StorageEvent` 同步、卸载后清理监听器以及 `reset()` 清除存档
  - `[新增]` `projects/p2-habit-dashboard-web/src/hooks/use-keyboard-shortcut.test.tsx` — 覆盖按 `/` 触发与 `preventDefault`、在 `<input>` 内打字被 `ignoreWhenTyping` 放行、`Escape` 在输入框内允许触发、中文输入法 `isComposing` 拦截与卸载清理防泄漏
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — 在 `beforeEach`/`afterEach` 增加 `window.localStorage.clear()` 隔离，保留全部 11 条 `L12`/`L13` 回归用例，新增 `L14` 端到端交互测试（打卡后卸载重挂模拟 `F5` 刷新保留 75%、点击“恢复默认数据”还原 50%、按 `/` 自动聚焦 `#habit-search-input` 且按 `Escape` 重置筛选）
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 更新进度说明、目录结构与勾选 `L14`
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` → 退出码 `0`
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` → 全部前序 17 条 + 本课新增单测全绿
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` → Vite 生产打包成功生成 `dist/`

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已逐条对照 `docs/glossary.md`（截至 `L13` 共 208 项），确认以下均为首次系统引入的新术语（部分如 `副作用` 在 `L04` 已讲普通函数副作用，本课重点区分 **React 副作用与外部系统同步**）：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| React 副作用与外部系统（React Side Effect / External System） | 第 3.1 节 | React 组件在把画面画到屏幕之外，需要与浏览器存储、定时器、键盘监听、网络接口等“React 管辖之外的世界”打交道并保持状态同步的操作 |
| `useEffect` 与依赖数组（Dependency Array） | 第 3.1 / 3.2 节 | React 专用于“渲染提交后再与外部系统同步”的 Hook；第二个参数数组列出它用到的组件变量，React 用 `Object.is` 逐项比对决定是否重新同步 |
| 陈旧闭包（Stale Closure） | 第 3.2 节 | 异步回调、定时器或事件监听器在旧渲染帧出生后，因依赖数组漏报而一直读着早已过期的旧变量快照的经典陷阱 |
| 清理函数、组件卸载与内存泄漏（Cleanup Function / Unmount / Memory Leak） | 第 3.3 节 | `useEffect` 返回的收尾函数，在下次重新同步前或组件从屏幕移除（卸载 Unmount）时执行，用来注销监听、清除定时器或取消请求，防止无用资源常驻内存造成泄漏 |
| 浏览器事件监听（`window.addEventListener` / `removeEventListener` / `CustomEvent`） | 第 4.1 节 | 向浏览器窗口订阅或退订全局事件（如键盘按键、跨标签存储变更或自定义事件）的标准 Web API，必须成对出现 |
| 竞态条件（Race Condition） | 第 3.4 节 | 多个异步请求并发在途时，由于网速快慢不可控，较早发出的旧请求反而更晚到达、最终把较新请求结果盖掉的时序错乱 Bug |
| 防抖（Debounce）与 `clearTimeout` | 第 3.4 节 | 连续高频触发（如打字搜索）时先等用户停顿一小段时间再真正发请求，期间新输入会用 `clearTimeout` 取消上一次尚未触发的定时器 |
| 中止控制器与中止信号（`AbortController` / `AbortSignal`） | 第 3.4 节 | 浏览器与 Node.js 内置的标准异步取消遥控器：调用 `controller.abort()` 后，传入异步任务的 `signal.aborted` 立即变 `true` 并触发 `abort` 事件 |
| 自定义 Hook（Custom Hook） | 第 3.5 节 | 名字以 `use` 开头、内部可组合调用 `useState`/`useEffect`/`useRef` 等内置 Hook 的普通函数，用于复用“带状态与同步逻辑的配方”（不共享同一份实例数据） |
| 引用容器（`useRef` / `RefObject`） | 第 3.5 节 | 返回 `{ current }` 可变盒子的 Hook：修改 `.current` 不会触发组件重渲染，常用于① 挂载并操控真实 DOM 节点（如 `.focus()`），② 保存最新回调引用避免事件监听反复拆装 |
| 浏览器本地存储与跨标签事件（`localStorage` / `StorageEvent` / `QuotaExceededError`） | 第 6 节 | 浏览器为当前网站域名提供的持久化键值小抽屉（刷新不丢、仅存字符串）；同源其他标签页修改时会触发 `storage` 事件；空间写满会抛 `QuotaExceededError` |
| 键盘事件、默认行为拦截与输入法合成态（`KeyboardEvent` / `preventDefault` / `isComposing` / `document.activeElement` / `<kbd>`） | 第 6 节 | `keydown` 回调收到的按键详情对象；`preventDefault()` 阻止浏览器默认行为（如把 `/` 打进框里）；`isComposing` 识别中文等输入法拼字中以防误触；`activeElement` 指向当前焦点元素；`<kbd>` 是展示键盘按键的语义标签 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid 图）**：
  1. `flowchart TD`：**“我到底需不需要 `useEffect`？”企业级决策树**（区分渲染期纯派生、用户事件处理器、真正外部系统同步 3 条路径）。
  2. `sequenceDiagram`：**`useEffect` 完整同步与清理生命周期时序图**（首次挂载 → 提交 DOM → 执行 Effect #1 → 状态变化重渲染 → 提交 DOM → 先跑 Cleanup #1 → 再跑 Effect #2 → 卸载跑 Cleanup #2，并标注 `<StrictMode>` 开发期演习流程）。
  3. `sequenceDiagram`：**异步搜索竞态覆盖（先发后到）vs `AbortController` + `cancelled` 拦截对照图**。
- **高频报错 / 误区 FAQ 预判（4 条）**：
  1. **现象**：把 `useEffect(async () => { ... }, [])` 直接写成 `async` 函数，TS 立刻报红 `TS2345`（返回 `Promise<void>` 无法赋给 `EffectCallback`）——根因与内部定义 `async function run()` 正解。
  2. **现象**：开发环境下 `useEffect` 一进页面竟然执行了 2 次，怀疑代码写错或 `<StrictMode>` 有 Bug——揭示 React 19 `<StrictMode>` 故意模拟“挂载→卸载清理→再挂载”的体检真相。
  3. **现象**：在 `useEffect` 依赖数组里放入每次渲染都新建的对象字面量或内联箭头函数，触发无限重渲染死循环（`Maximum update depth exceeded`）或监听器疯狂拆装——讲解拆原始值依赖、移入 Effect 内部、或用 `useRef` 稳定回调引用。
  4. **现象**：刷新页面后 `localStorage` 里有一条手改坏的 JSON 或旧版缺字段数据，导致页面白屏或状态异常——演示运行时边界守卫 `isValid` + `try/catch` 安全降级与异常提示。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 识别哪些场景**不该**用 `useEffect`（如统计已完成数量、点击按钮发提交请求 vs 订阅键盘事件）；② 判断“两个组件同时调用 `useLocalStorage` / 自定义 Hook 是否会自动内存同步”与清理函数触发时机。
  - 排错/读代码题（2 题）：① 找出一段带定时器/监听器代码里的 **陈旧闭包 + 缺失清理函数** 两处连环 Bug 并修复；② 找出一段 AI 生成的典型 **`useEffect` 滥用同步派生状态 + 缺少竞态取消** 代码并重构。
  - 动手拓展题（1 题）：为 P2 `HabitFlow` 设计并实现一个小而实用的自定义 Hook **`useDocumentTitle(completedCount, activeCount)`**（用 `useEffect` 把今日完成进度同步到浏览器标签页标题 `document.title`，卸载时恢复原标题 `HabitFlow 习惯追踪面板`，并编写 1 条 Vitest + `jsdom` 单测验证同步与卸载还原）。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期 & `curriculum-roadmap.md` L14 专项）：
  - **高频 AI 坑专项排查**：AI 极爱滥用 `useEffect` 同步衍生状态、极爱用空数组 `[]` 撒谎引发陈旧闭包、也极爱写裸奔 `JSON.parse(...) as MyType` 和忘写清理函数/竞态取消；给出可直接复用的 **“AI `useEffect` 专项审查 5 连问 Prompt”** 与红灯禁令。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了错误直觉、高频卡壳、生活类比与类比边界
- [x] 所有 L3 反直觉/高危点（陈旧闭包与泄漏、异步竞态与防抖取消）均规划了最小化独立 Demo 与 4 组动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
