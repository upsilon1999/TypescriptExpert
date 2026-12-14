# `L14`：副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L04（副作用与作用域）](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)、[L07（自定义类型守卫）](../../phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)、[L08（泛型）](../../phase-01-ts-core/L08-generics-constraints-and-utility-types/02-lesson.md)、[L10（异步与运行时边界）](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L12（React 第一性原理）](../L12-browser-and-react-first-principles/02-lesson.md)、[L13（状态快照与 `useReducer`）](../L13-state-mindset-and-immutable-updates/02-lesson.md)
> **关联 Demo**：`demos/L14-D01-stale-closure-and-cleanup/`、`demos/L14-D02-debounced-search-race-condition/`
> **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用一句话讲透 `useEffect` 的唯一合法职责是**“把 React 组件与外部系统保持同步”**，并能一眼揪出并重构新手与 AI 最常写的 **3 类滥用 `useEffect` 反模式**。
- [ ] 在最小化 Demo `L14-D01` 中亲手复现**漏写依赖数组导致的“陈旧闭包”**与**漏写清理函数导致的“监听器泄漏”**，并用“诚实依赖 + 函数式更新器 + 对称清理函数”彻底根治。
- [ ] 在最小化 Demo `L14-D02` 中亲眼看到异步搜索“先发后到”引发的**竞态覆盖惨案**，并掌握用强类型泛型自定义 Hook 组合**防抖 + `AbortController` + `cancelled` 标志位**守住异步一致性。
- [ ] 在 P2 实战项目 `projects/p2-habit-dashboard-web` 中独立落地企业级 **`useLocalStorage<T>`**（含惰性读盘、运行时守卫、动态换 `key` 隔离、跨标签同步与异常降级）与 **`useKeyboardShortcut`**（按 `/` 一键聚焦搜索框、按 `Esc` 清空筛选），跑通全套 30 条 Vitest 单测与 Vite 生产构建。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认上一课 P2 项目处于全绿健康状态：

```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课 `L13`，我们刚把 `HabitFlow` 升级成了能丝滑点击打卡、暂停与多维筛选的交互式看板。但只要你手痒按一下浏览器的 **`F5` 刷新键**，刚才辛辛苦苦打完的卡立刻灰飞烟灭——因为 `useState` 和 `useReducer` 里的数据全部住在浏览器**内存**里，一刷新就清零！

再想两个真实产品需求：
1. **自动保存进度**：每次打卡后，自动把最新习惯数据写进浏览器本地存储，下次打开或刷新原样恢复；
2. **键盘快捷键**：在看板任意位置按一下 `/` 键，光标立刻跳进搜索框，按一下 `Esc` 键立刻清空筛选。

于是很多刚学完 React 的同学（甚至绝大多数 AI 助手）会立刻祭出 **`useEffect`** 这把“瑞士军刀”，结果往往一不小心同时踩进 4 个最经典的大坑：
- **坑 1（滥用 `useEffect`）**：连统计数字、筛选列表都要塞进 `useEffect` + `setState`，导致页面每次操作闪烁两次甚至无限死循环；
- **坑 2（陈旧闭包）**：绑了键盘或定时器监听后把依赖数组写成 `[]`，界面数据早就更新了，监听器里读到的却永远是 5 分钟前的老值；
- **坑 3（内存泄漏）**：忘了在清理函数里注销监听，多点几次页面，按一次键竟然连续触发五六次，切走页面后还在后台疯狂空跑；
- **坑 4（异步竞态覆盖）**：用户快速先搜 `"r"` 再改搜 `"react"`，结果更早发出的慢请求 `"r"` 晚到一步，反手把屏幕上正确的 `"react"` 列表给盖成了 `"Rust"`！

今天这节课，我们就把前端界**被误解最多、被滥用最狠**的 `useEffect` 剥开看个底朝天，并教你把干净、可复用、零泄漏的同步逻辑封装成企业级**自定义 Hook**！

---

## 3. 核心概念精讲

### 3.1 `useEffect` 的第一性原理：只同步“外部系统”

> **新术语解释**：**React 副作用与外部系统（React Side Effect / External System）** —— 在 `L04` 我们学过普通函数的“副作用”是指修改函数外部的数据；到了 React 里，组件函数本职工作是纯粹按 `UI = f(state)` 算出画面，而除此之外需要去接触“React 管辖范围之外的世界”——比如浏览器本地存储（`localStorage`）、全局键盘监听、定时器、浏览器标签页标题、或后端网络接口——并让它们与 React 状态保持一致的操作，统称为 **React 副作用**，这些 React 管不到的工具统称**外部系统**。

> **新术语解释**：**`useEffect`（副作用同步钩子）** —— React 官方提供的内置 Hook，语法为 `useEffect(同步函数, 依赖数组)`。它的作用是告诉 React：“**先把这一帧的画面画到屏幕上，画完之后，再帮我运行这段和外部系统打交道的同步代码。**”

理解 `useEffect` 的头号铁律只有一句话：**如果一件事压根没碰到任何“外部系统”，你 99% 不需要写 `useEffect`！**

- **生活化类比**：把你的 React 组件想象成一家餐厅的“点餐黑板”。
  - **计算套餐总价**（主食 30 元 + 饮料 10 元 = 40 元）：这完全发生在店里，店员写黑板那一刻顺手一加就写上去了（渲染期纯函数派生），**不需要**雇一个保安等黑板挂上墙后再跑进来擦掉重写一遍！
  - **把今日最新价格同步上传到外卖平台 App**：外卖平台在餐厅围墙之外（外部系统），店员光改黑板外卖平台不知道，此时才需要派专人把最新价格同步过去——这才是 `useEffect` 的正当工作！

下面这张 **“我到底需不需要 `useEffect`？”企业级决策树**，建议在写每一个 `useEffect` 前先默念一遍：

```mermaid
flowchart TD
  Start["遇到一个需要执行逻辑的需求"] --> Q1{"能直接由现有 props 或 state<br/>在渲染期间纯函数算出来吗？"}
  Q1 -- "是（例如：筛选列表、完成率、总数）" --> A1["严禁使用 useEffect！<br/>直接在组件体内纯函数派生计算"]
  Q1 -- "否" --> Q2{"是由某次具体用户操作触发的吗？<br/>（例如：点击按钮提交、点击重置）"}
  Q2 -- "是" --> A2["严禁绕道 useEffect！<br/>直接写在 onClick / onSubmit 事件处理器里"]
  Q2 -- "否（例如：组件显示期间需与外部同步）" --> Q3{"是否真的在连接外部系统？<br/>（如 localStorage / window 事件 / 定时器 / 网络）"}
  Q3 -- "是" --> A3["合法使用 useEffect！<br/>诚实写依赖数组 + 必须配清理函数"]
  Q3 -- "否" --> A4["重新审视状态归属<br/>检查是否多建了冗余 useState"]
```

来看一段新手和 AI 最常写出的 **“经典滥用反例 vs 一行重构正解”**：

```tsx
// ❌ 反例：用 useEffect + 冗余 useState 同步派生列表（多渲染 1 帧 + 容易失步）
function BadList({ habits, query }: Props) {
  const [filtered, setFiltered] = useState<readonly HabitItem[]>([]);
  useEffect(() => {
    setFiltered(habits.filter((h) => h.title.includes(query)));
  }, [habits, query]);
  return <ul>{filtered.map((h) => <li key={h.id}>{h.title}</li>)}</ul>;
}

// ✅ 正解：0 个 useEffect，0 个冗余 useState，渲染期纯函数直出！
function GoodList({ habits, query }: Props) {
  const filtered = habits.filter((h) => h.title.includes(query));
  return <ul>{filtered.map((h) => <li key={h.id}>{h.title}</li>)}</ul>;
}
```

> **类比边界提醒**：千万不要走向另一个极端，误以为“凡是在 `useEffect` 里调用 `setState` 就一定违法”！**当新数据真正从外部系统传回来时**（比如其他浏览器标签页修改了本地存储触发事件，或者异步搜索拿到新结果），在回调里调用 `setState` 把外部变化带回 React 画面是完全正当的。禁止的仅仅是“拿 `useEffect` 去搬运 React 内部本来自己就能算出来的派生值”。

---

### 3.2 依赖数组与“陈旧闭包”陷阱

> **新术语解释**：**依赖数组（Dependency Array）** —— 传给 `useEffect(fn, deps)` 的第二个参数数组（例如 `[step, metrics]`），用来向 React 诚实报备：“我的副作用函数内部读取了哪些会随渲染变化的响应式变量（`props`、`state` 或组件内派生的变量）。”每次重渲染后，React 会用 `Object.is` 把新旧依赖数组里的每一项逐一比对，只要有任何一项变了，就会先清理旧同步、再运行新同步。

依赖数组有 **3 种形态**，含义天差地别：

| 写法 | 触发时机 | 适用场景 |
| :--- | :--- | :--- |
| `useEffect(fn)`（**不传第 2 参数**） | 首次挂载 + **每一次**重渲染之后都运行 | 极少使用（通常意味着忘了传数组，容易造成性能浪费或死循环） |
| `useEffect(fn, [])`（**空数组**） | 仅在组件首次挂载时运行 1 次（卸载时清理） | 副作用内部**真的不依赖**任何会变化的 `props`/`state` |
| `useEffect(fn, [a, b])`（**诚实依赖表**） | 首次挂载 + 每当 `a` 或 `b` 用 `Object.is` 判定变化时重新同步 | **95% 真实场景的标准写法** |

> **新术语解释**：**陈旧闭包（Stale Closure）** —— 在 `L13` 我们知道每一帧渲染的 `state` 都是定格的“单帧照片”，事件/定时器回调出生时会靠**闭包**把那一帧的快照塞进口袋。如果你在 `useEffect` 里读了变量 `step`，却为了省事在依赖数组撒谎写成 `[]`，那么这个监听回调永远只会是第 1 帧出生的老函数，口袋里装的 `step` 永远定格在初始值 `1`，即使屏幕早就变成 `5` 它也一无所知——这就叫**陈旧闭包**。

- **生活化类比**：第 1 帧渲染时派出去站岗的保安，兜里揣着写有“每次喊口号加 1 分（`step = 1`）”的旧通知单。后来主管把屏幕规则改成了“加 5 分（`step = 5`）”，但因为你写了空依赖 `[]`，相当于告诉前台“永远别给保安换班”，老保安低头看兜里的旧通知单，依然一板一眼地只加 1 分！
- **如何彻底治好陈旧闭包？两条正道**：
  1. **诚实补全依赖**：`useEffect` 里读了 `step`，依赖数组里就老老实实写 `[step]`（React 会在 `step` 变化时先让旧保安交班，再派拿着最新 `step = 5` 通知单的新保安上岗）；
  2. **需要基于前值更新状态时用函数式更新器**：写 `setTotal((prev) => prev + step)`，因为最新的 `prev` 会由 React 更新队列在结算时亲手递进来，这样就不需要把 `total` 也塞进依赖数组反复重绑监听！

> **类比边界提醒**：React 官方保证了 `useState` 返回的 setter（如 `setTotal`）和 `useReducer` 返回的 `dispatch` 自身引用跨渲染永远稳定，因此写进依赖数组不会引起多余重跑，不写也不会变陈旧；但任何普通 `state`、`props` 或组件内定义的变量，只要在 `useEffect` 内被读取，就绝不能对依赖数组隐瞒。

---

### 3.3 清理函数、组件卸载与 `<StrictMode>` 消防演习

> **新术语解释**：**清理函数（Cleanup Function）、组件卸载（Unmount）与内存泄漏（Memory Leak）** —— 在 `useEffect` 的回调末尾 `return () => { ... }` 返回的收尾函数叫**清理函数**。它会在两个关键时刻被 React 自动调用：① **依赖变化准备重新同步之前**（先拆旧的、再建新的）；② **组件从屏幕上彻底移除（卸载 Unmount）之时**。如果忘了注销浏览器监听器或定时器，无用回调函数会带着整个闭包的内存永远留在浏览器里空转无法被垃圾回收，这就是**内存泄漏**。

- **生活化类比**：把每次 `useEffect` 想象成**住酒店换房间**：
  - 第 1 次挂载 = 办理入住 101 房（绑定 `step = 1` 监听器）；
  - `step` 改成 5 重新同步 = **先退掉 101 房卡并拔掉电源（执行第 1 次清理函数注销旧监听）**，再办理入住 205 房（绑定 `step = 5` 新监听）；
  - 组件卸载关闭 = **离店退回 205 房卡（执行最后一次清理函数）**。
  - 而我们在 `L12` 开启的 **`<StrictMode>`**，在开发环境下每次挂载组件都会故意做一次 **“入住 → 立刻模拟退房（跑清理）→ 再重新入住”** 的闪电消防演习！只要你的清理函数写得对称无漏洞，连续跑 1 遍和跑 2 遍后的最终状态（监听器数量、缓存结果）会完全一致——工程上把“做 1 遍和做多遍结果丝毫不差”的性质称为**幂等（Idempotency）**（我们会在 Phase 3/5 进一步深入后端接口幂等设计）。如果你漏写了清理函数，开发期一进页面就会看到监听触发两次，逼着你在上线前把漏洞补上（生产打包 `vite build` 下不会重复跑）。

看这张完整的生命周期时序图，一次记牢执行顺序：

```mermaid
sequenceDiagram
  participant React as React 渲染引擎
  participant DOM as 真实浏览器 DOM
  participant Ext as 外部系统（如 window 监听）

  Note over React,Ext: 阶段 1：首次挂载（step = 1）
  React->>DOM: 渲染组件并提交画面到屏幕
  React->>Ext: 执行 Effect #1（注册 step=1 监听器）

  Note over React,Ext: （仅开发期 StrictMode 体检：立刻跑 Cleanup #1 再重跑 Effect #1）

  Note over React,Ext: 阶段 2：用户把 step 改为 5 触发重渲染
  React->>DOM: 用 step=5 重新渲染并更新屏幕 DOM
  React->>Ext: 先执行上一次的 Cleanup #1（注销 step=1 监听器）
  React->>Ext: 再执行本次的 Effect #2（注册 step=5 监听器）

  Note over React,Ext: 阶段 3：组件从页面移除（Unmount 卸载）
  React->>Ext: 执行最后一次 Cleanup #2（注销 step=5 监听器，内存归零）
```

> **类比边界提醒**：注意时序图里的精确顺序——当 `step` 变成 5 时，React 并不是先清理再画屏幕，而是**先把 `step = 5` 的新画面提交并画到屏幕上之后，再依次执行“旧清理 Cleanup #1 → 新同步 Effect #2”**，这样用户在屏幕上能立刻看到最新界面，不会被副作用卡顿。

---

### 3.4 异步竞态条件、防抖与 `AbortController` 双重取消

当你把 `useEffect` 用于随搜索词变化去异步查数据时，两个现实世界的问题会同时扑面而来：

1. **连续敲字浪费流量**：用户想搜 `"react"`，短短半秒敲了 5 个键（`"r"` → `"re"` → `"rea"` → `"reac"` → `"react"`），如果每敲一个字母就立刻发一次请求，白白浪费 4 次无效网络开销。
2. **更致命的“先发后到”数据覆盖**：

> **新术语解释**：**竞态条件（Race Condition）** —— 当多个异步请求同时在网络上飞奔时，到达终点的先后顺序完全受网速波动影响，**更早发出的旧请求完全可能比更新的请求更晚到达**，如果不拦截，迟到的旧结果就会反手把屏幕上正确的新结果覆盖掉！

> **新术语解释**：**防抖（Debounce）与 `clearTimeout`** —— 面对高频连续触发（如打字），不急着立刻发请求，而是用 `setTimeout` 设定一个短暂等待窗口（比如 300 毫秒）；只要窗口期内用户又敲了下一个字，就立刻在清理函数里用 **`clearTimeout(timerId)`** 取消上一轮尚未到点的定时器重新计时，直到用户真正停顿再发最后那 1 次请求。

> **新术语解释**：**中止控制器与中止信号（`AbortController` / `AbortSignal`）与 `fetch`** —— `fetch(url, options)` 是浏览器与 Node.js 内置的异步发起网络请求函数；而 `AbortController` 是内置的标准异步取消遥控器：`const controller = new AbortController()` 造出遥控器，把 `controller.signal`（信号接收器）交给 `fetch` 或自定义异步函数；一旦清理函数按下 `controller.abort()`，信号里的 `signal.aborted` 立即变为 `true` 并触发 `"abort"` 事件，通知底层请求立刻停工！

- **生活化类比**：你先在 A 店点了一碗拉面（请求 #1 `"r"`），1 秒后改主意在 B 店点了一份更快送达的盖饭（请求 #2 `"react"`）。B 店 5 分钟送到你正在吃，10 分钟后 A 店迟到的拉面送到了——如果家门口没留纸条拒收旧单（没有清理取消），外卖员直接把拉面倒进你的盖饭碗里！防抖相当于“选菜时犹豫超过 3 秒不换才真正下单”，而 `AbortController` + `let cancelled = true` 相当于“换了新单后立刻打电话取消旧单，就算旧单已经送到门口也坚决拒收”。

看清下面这张“无防护覆盖 vs 防抖取消拦截”的对照时序图：

```mermaid
sequenceDiagram
  participant User as 用户搜索框
  participant Effect as useEffect 逻辑
  participant Net as 异步查询服务

  Note over User,Net: 反例：无清理取消导致“先发后到”惨案
  User->>Effect: 输入 "r"
  Effect->>Net: 发出慢请求 #1（"r"）
  User->>Effect: 立刻改搜 "react"
  Effect->>Net: 发出快请求 #2（"react"）
  Net-->>Effect: 快请求 #2 先到达 -> 界面展示 "React 19"
  Net-->>Effect: 慢请求 #1 迟到 -> 直接覆盖成 "Rust 入门"！（严重 Bug）

  Note over User,Net: 正例：防抖 + AbortController + cancelled 双重拦截
  User->>Effect: 改搜 "ts"（触发旧 Effect 清理函数）
  Effect->>Net: 清理函数执行 clearTimeout + cancelled=true + controller.abort()
  Effect->>Net: 防抖后发出新请求 #2（"ts"）
  Net-->>Effect: 新请求 #2 到达 -> 界面展示 "TypeScript 严格模式"
  Net-->>Effect: 旧请求 #1 即使强行迟到 -> 命中 cancelled=true，被彻底丢弃！
```

> **类比边界提醒**：真实中大型前端项目里，从后端接口拉取服务端数据、做缓存与竞态取消，我们会在 **`L17` 引入专业库 TanStack Query** 来统一托管，而不是在几十个页面里手写几十份 `useEffect` fetch；但今天亲手写透 `useDebouncedSearch`，能让你彻底看清所有异步缓存库底层的防抖与取消真相！

---

### 3.5 自定义 Hook 与 `useRef`、`useCallback` 的真实边界

> **新术语解释**：**自定义 Hook（Custom Hook）** —— 名字**严格以小写 `use` 开头**（如 `useDebouncedSearch`、`useLocalStorage`、`useKeyboardShortcut`）、内部可以组合调用 `useState` / `useEffect` / `useRef` 等官方 Hook 的普通 TypeScript 函数。它是 React 复用**“带有状态或外部系统同步逻辑的配方”**的标准方式（且同样必须遵守 `L13` 的 Hooks 顶层调用规则）。

> **新术语解释**：**引用容器（`useRef` / `RefObject`）** —— React 内置 Hook，返回一个形如 `{ current: 初始值 }` 的普通可变盒子（它在 TypeScript 中的官方类型名就是 **`RefObject<T>`**）。它与 `useState` 最大的区别是：**修改 `ref.current` 绝对不会触发组件重渲染**，且这个盒子对象在组件整个生命周期里门牌号永远不变。它在企业前端有两大黄金用途：
> 1. **挂接真实 DOM 节点**：写 `<input ref={searchInputRef} />`，就能在快捷键回调里直接调用 `searchInputRef.current?.focus()` 让输入框获取光标；
> 2. **暂存最新回调函数或校验器**：把外部传入的 `onTrigger` 存进 `onTriggerRef.current`，监听回调读取 `.current` 永远拿到最新闭包，同时不必把变动频繁的箭头函数塞进 `window.addEventListener` 的依赖数组导致监听器反复拆装！

> **新术语解释**：**记忆化回调（`useCallback`）** —— React 内置 Hook，语法为 `useCallback(函数, 依赖数组)`。只要依赖数组里的项没变，React 就把上一次创建的同一个函数引用（门牌号）原样还给你，避免每次组件重渲染都造出新函数引用。日常不必盲目给每个小点击函数套 `useCallback`，它最适合用在**自定义 Hook 对外返回的操作函数**（如 `setValue`、`reset`）或稳定 `dispatch` 包装上。

- **生活化类比**：
  - **自定义 Hook** 像一张可复用的**“炒饭食谱卡”**，而不是“全餐厅共享的一口大锅”。组件 A 和组件 B 都调用一次 `useLocalStorage`，相当于两张桌各自按食谱现炒了一盘独立的饭——它们复用的是**同一套同步配方**，各自拥有**完全独立的状态槽**！
  - **`useRef`** 像厨师围裙口袋里的一张**“私人小纸条”**：厨师往小纸条上记个编号（改 `.current`），餐厅大厅的电子屏根本不会闪烁重画（零重渲染）；只有改 `useState`（正式下单）才会刷新屏幕！

> **类比边界提醒**：严禁在组件渲染主体（`return` 之前）里随意读/写 `ref.current` 来拼装界面内容——因为改 `.current` 不通知 React 刷新，很容易造成画面与数据脱节；读写 `ref.current` 的正确场所是 **事件处理器** 和 **`useEffect` 内部**。

---

## 4. 最小化独立 Demo 演练

> 为了剥离样式与业务噪音，本课拆出 2 个 100% 确定性的最小化独立 Demo，全部基于 `jsdom` + 真实 React 19 `createRoot`/`act`，零随机波动、一键复现。

### 4.1 Demo 1：陈旧闭包与清理函数防泄漏实验室

- **所在目录**：`demos/L14-D01-stale-closure-and-cleanup/`
- **本 Demo 只讲透一件事**：通过标准 `window.addEventListener("demo:tick", ...)` 外部事件，直观对照“漏写依赖触发陈旧闭包”、“漏写清理函数触发监听器倍增与卸载幽灵空跑”和“诚实依赖 + 函数式更新器 + 对称清理函数”三种结果的铁证差异。

> **新术语解释**：**浏览器事件监听与退订（`window.addEventListener` / `window.removeEventListener`）** —— 向浏览器全局窗口订阅（监听）某种事件、以及取消该订阅的标准 Web API。两者必须成对使用，且退订时必须传入**同一个回调函数引用**，否则注销无效！

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l14-d01-stale-closure-and-cleanup run typecheck
pnpm --filter @ts-expert/demo-l14-d01-stale-closure-and-cleanup run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：漏写依赖 [] 触发陈旧闭包（步长改 5 却仍按旧快照 +1） ===
1. 初始步长=1 触发 1 次 tick -> 步长=1 | 累计=1 | 活跃监听器=1
2. 切步长=5 后触发 2 次 tick -> 步长=5 | 累计=3 | 活跃监听器=1
3. 卸载组件后再触发 1 次 tick -> 残留监听器=0 | 卸载后幽灵触发=0

=== 实验 2：漏写清理函数触发监听器泄漏（切步长倍增 + 卸载后幽灵空跑） ===
1. 初始步长=1 触发 1 次 tick -> 步长=1 | 累计=1 | 活跃监听器=1
2. 切步长=5 后触发 2 次 tick -> 步长=5 | 累计=13 | 活跃监听器=2
3. 卸载组件后再触发 1 次 tick -> 残留监听器=2 | 卸载后幽灵触发=2

=== 实验 3：诚实依赖 [step] + 函数式更新器 + 对称清理函数（精准同步零泄漏） ===
1. 初始步长=1 触发 1 次 tick -> 步长=1 | 累计=1 | 活跃监听器=1
2. 切步长=5 后触发 2 次 tick -> 步长=5 | 累计=11 | 活跃监听器=1
3. 卸载组件后再触发 1 次 tick -> 残留监听器=0 | 卸载后幽灵触发=0
```

盯着三组实验第 2 步的“累计”数字对比看：
- **实验 1（陈旧闭包）**：`1 + 1 + 1 = 3`——明明界面写着 `步长=5`，背地里还在用第 1 帧老照片 `+1`！
- **实验 2（漏清理泄漏）**：`1 + (1+5) + (1+5) = 13`——新旧 2 个监听叠加同时跑，卸载后竟然还有 `残留监听器=2 | 卸载后幽灵触发=2`！
- **实验 3（正例）**：`1 + 5 + 5 = 11`，且全程 `活跃监听器=1`，卸载后立刻归 `0`！

#### 第 2 步：逐段拆解代码（零跳步）
完整源码位于 `demos/L14-D01-stale-closure-and-cleanup/src/index.tsx`（共 115 行），我们分三段逐行拆看：

**第一段（第 1–43 行）：最小浏览器环境与反例 1（`StaleClosureTicker`）**

```tsx
// demos/L14-D01-stale-closure-and-cleanup/src/index.tsx（第 1–43 行）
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
```

- **第 25–36 行在做什么**：`StaleClosureTicker` 明明用对了函数式更新器 `setTotal((prev) => prev + step)` 和清理函数，却偏偏在第 36 行把依赖写成了 `[]`。点击按钮把 `step` 改成 `5` 后，React 认为依赖没变，压根不换新监听，`onTick` 里的 `step` 永远是第 1 帧的 `1`。

**第二段（第 45–88 行）：反例 2（`LeakingTicker`）与正例（`SafeTicker`）对照**

```tsx
// demos/L14-D01-stale-closure-and-cleanup/src/index.tsx（第 45–88 行）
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
```

- **第 77–81 行为什么这样写**：在 `SafeTicker` 中，`addEventListener("demo:tick", onTick)` 和 `removeEventListener("demo:tick", onTick)` 传入的是**同一个 `onTick` 引用**，且依赖数组诚实列出 `[step, metrics]`。切步长瞬间旧清理先退订、新同步再订阅，监听器始终精准保持 1 个！

**第三段（第 90–115 行）：确定性实验调度器**

```tsx
// demos/L14-D01-stale-closure-and-cleanup/src/index.tsx（第 90–115 行）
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
```

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：对正例依赖数组撒谎，亲手复活陈旧闭包**
1. 打开 `demos/L14-D01-stale-closure-and-cleanup/src/index.tsx`，找到第 `81` 行（`SafeTicker` 内）：
   `}, [step, metrics]);`
2. 临时把它改成：`}, []);`
3. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l14-d01-stale-closure-and-cleanup run start
   ```
4. **你会观察到的异常输出关键词**：
   ```text
   === 实验 3：诚实依赖 [step] + 函数式更新器 + 对称清理函数（精准同步零泄漏） ===
   1. 初始步长=1 触发 1 次 tick -> 步长=1 | 累计=1 | 活跃监听器=1
   2. 切步长=5 后触发 2 次 tick -> 步长=5 | 累计=3 | 活跃监听器=1
   ```
5. **底层启示**：TypeScript 并不会因为你漏写依赖报错，但运行时立刻发生了极其隐蔽的“步长 5 却按 1 累加”逻辑事故！永远诚实填满依赖数组，切忌把它当“屏蔽重跑的开关”。
6. **还原代码**：把第 `81` 行改回 `}, [step, metrics]);`。

**实验 2：注释清理函数，亲眼见证监听器泄漏**
1. 在同一文件的 `SafeTicker` 中，将第 `77`–`80` 行（整个 `return () => { ... };`）全部加上 `//` 注释掉。
2. 再次运行 `pnpm --filter @ts-expert/demo-l14-d01-stale-closure-and-cleanup run start`。
3. **你会观察到的异常输出关键词**：
   ```text
   2. 切步长=5 后触发 2 次 tick -> 步长=5 | 累计=13 | 活跃监听器=2
   3. 卸载组件后再触发 1 次 tick -> 残留监听器=2 | 卸载后幽灵触发=2
   ```
4. **底层启示**：只要 `useEffect` 里建立了订阅、定时器或连接，就必须对称返回清理函数。
5. **实验收尾**：取消注释还原第 `77`–`80` 行，重跑 `typecheck` 和 `start` 确认恢复 `累计=11` 与 `残留监听器=0`。

---

### 4.2 Demo 2：异步搜索防抖与竞态取消自定义 Hook

- **所在目录**：`demos/L14-D02-debounced-search-race-condition/`
- **本 Demo 只讲透一件事**：对比无清理取消的 `useEffect` 遭遇“先发后到”数据覆写，与泛型自定义 Hook `useDebouncedSearch<T>` 用**防抖 + `AbortController` + `cancelled`** 彻底防住过期响应。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run typecheck
pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：无清理取消的 useEffect 遭遇“先发后到”竞态覆盖惨案 ===
1. 快请求 #2("react") 先到达 -> 当前关键词=react | 展示结果=React 19 核心教程
2. 慢请求 #1("r") 迟到覆盖！ -> 当前关键词=react | 展示结果=Rust 入门（过期旧结果）

=== 实验 2：自定义 Hook useDebouncedSearch<T>（防抖消噪 + 竞态取消） ===
1. 连打 r -> re -> react，防抖后仅发请求数=1（关键词="react"）
2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=1（请求#1 aborted=true）
3. 新请求 #2("ts") 到达 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
4. 已取消旧请求 #1 强行迟到 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
```

#### 第 2 步：逐段拆解代码（零跳步）
完整源码位于 `demos/L14-D02-debounced-search-race-condition/src/index.tsx`（共 116 行）：

**第一段（第 1–45 行）：可控异步模拟器与反例 `NaiveSearch`**

```tsx
// demos/L14-D02-debounced-search-race-condition/src/index.tsx（第 1–45 行）
import { JSDOM } from "jsdom";
import { act, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>");
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

interface SearchDoc { readonly id: string; readonly title: string; }
interface TrackedRequest {
  readonly id: number;
  readonly keyword: string;
  aborted: boolean;
  readonly finish: (docs: readonly SearchDoc[]) => void;
}

// 确定性可控异步搜索模拟器：可人为控制任意请求先到或后到，100% 稳定复现网络竞态
function createControlledSearchApi() {
  const requests: TrackedRequest[] = [];
  const waiters: Array<() => void> = [];
  const search = (keyword: string, signal?: AbortSignal): Promise<readonly SearchDoc[]> =>
    new Promise((resolve) => {
      const entry: TrackedRequest = { id: requests.length + 1, keyword, aborted: false, finish: resolve };
      signal?.addEventListener("abort", () => { entry.aborted = true; }, { once: true });
      requests.push(entry);
      waiters.splice(0).forEach((wake) => wake());
    });
  const waitForRequestCount = async (target: number): Promise<void> => {
    while (requests.length < target) {
      await new Promise<void>((wake) => waiters.push(wake));
    }
  };
  return { search, requests, waitForRequestCount };
}
type SearchApi = ReturnType<typeof createControlledSearchApi>;

// 反例：无防抖、无清理取消，旧请求迟到直接把新搜索结果覆盖
function NaiveSearch({ query, api }: { readonly query: string; readonly api: SearchApi }) {
  const [docs, setDocs] = useState<readonly SearchDoc[]>([]);
  useEffect(() => {
    void api.search(query).then((list) => setDocs(list));
  }, [query, api]);
  return <p data-out="true">当前关键词={query} | 展示结果={docs.map((d) => d.title).join(", ") || "（加载中）"}</p>;
}
```

- **看懂 3 个小语法细节**：
  - 第 25 行 `{ once: true }`：传给 `addEventListener` 的可选配置，意思是“这个监听器最多触发 1 次后自动失效销毁”，非常适合只会触发一次的 `"abort"` 信号；
  - 第 27 行 `waiters.splice(0)`：`.splice(0)` 是数组内置的原地裁剪方法，这里把等待队列里的全部唤醒函数一次性取出清空并依次通知；
  - 第 42 行 **`void` 运算符（`void api.search(...)`）**：区别于函数返回值类型 `: void`，写在表达式前面的 `void` 运算符用来明确告诉阅读者和代码检查器“我知道它返回了一个 `Promise`，这里是有意不 `await` 而交由 `.then()` 处理的副作用”。

**第二段（第 47–79 行）：强类型泛型自定义 Hook `useDebouncedSearch<T>` 与正例组件**

```tsx
// demos/L14-D02-debounced-search-race-condition/src/index.tsx（第 47–79 行）
// 正例：强类型泛型自定义 Hook（防抖消噪 + AbortController + cancelled 双保险拦截过期响应）
function useDebouncedSearch<T>(
  query: string,
  fetcher: (keyword: string, signal: AbortSignal) => Promise<readonly T[]>,
  delayMs: number,
): readonly T[] {
  const [items, setItems] = useState<readonly T[]>([]);
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timerId = setTimeout(() => {
      void fetcher(trimmed, controller.signal).then((nextItems) => {
        if (!cancelled) setItems(nextItems);
      });
    }, delayMs);
    return () => {
      clearTimeout(timerId);
      cancelled = true;
      controller.abort();
    };
  }, [query, fetcher, delayMs]);
  return items;
}

function SafeDebouncedSearch({ query, api }: { readonly query: string; readonly api: SearchApi }) {
  const docs = useDebouncedSearch<SearchDoc>(query, api.search, 25);
  return <p data-out="true">当前关键词={query} | 展示结果={docs.map((d) => d.title).join(", ") || "（等待防抖/加载）"}</p>;
}
```

- **第 67–71 行清理函数三连击缺一不可**：
  1. `clearTimeout(timerId)`：如果还没过防抖等待期，直接取消定时器，**连请求都不发**；
  2. `cancelled = true`：给本轮闭包贴上“已作废”封条，即便某个不响应 `AbortSignal` 的异步任务事后强行返回，第 64 行的 `if (!cancelled)` 也会把它拒之门外；
  3. `controller.abort()`：真正向底层请求发送中止信号，省掉无用的网络与服务端开销！
- **实战对接提醒**：本 Demo 的模拟器在收到 `abort` 时仅做标记不抛错；而在真实浏览器里调用 `fetch(url, { signal: controller.signal })` 时，一旦调用 `controller.abort()`，`fetch` 的 Promise 会主动 `reject` 一个 `AbortError` 异常！因此真实异步请求务必配合 `try...catch`（或 `.catch`），并显式判断 `if (cancelled || controller.signal.aborted) return;` 区分“主动取消”与“真实断网失败”，避免触发未捕获拒绝（`UnhandledPromiseRejection`）（后文第 8 节题 4 有完整示范）。

**第三段（第 81–116 行）：双实验确定性驱动脚本**

```tsx
// demos/L14-D02-debounced-search-race-condition/src/index.tsx（第 81–116 行）
async function runExperiments(): Promise<void> {
  console.log("=== 实验 1：无清理取消的 useEffect 遭遇“先发后到”竞态覆盖惨案 ===");
  const api1 = createControlledSearchApi();
  const c1 = document.createElement("div");
  const r1 = createRoot(c1);
  act(() => { r1.render(<NaiveSearch query="r" api={api1} />); });
  act(() => { r1.render(<NaiveSearch query="react" api={api1} />); });
  await act(async () => { api1.requests[1]?.finish([{ id: "2", title: "React 19 核心教程" }]); });
  console.log(`1. 快请求 #2("react") 先到达 -> ${c1.textContent}`);
  await act(async () => { api1.requests[0]?.finish([{ id: "1", title: "Rust 入门（过期旧结果）" }]); });
  console.log(`2. 慢请求 #1("r") 迟到覆盖！ -> ${c1.textContent}`);
  act(() => { r1.unmount(); });

  console.log("\n=== 实验 2：自定义 Hook useDebouncedSearch<T>（防抖消噪 + 竞态取消） ===");
  const api2 = createControlledSearchApi();
  const c2 = document.createElement("div");
  const r2 = createRoot(c2);
  act(() => { r2.render(<SafeDebouncedSearch query="r" api={api2} />); });
  act(() => { r2.render(<SafeDebouncedSearch query="re" api={api2} />); });
  act(() => { r2.render(<SafeDebouncedSearch query="react" api={api2} />); });
  await api2.waitForRequestCount(1);
  console.log(`1. 连打 r -> re -> react，防抖后仅发请求数=${api2.requests.length}（关键词="${api2.requests[0]?.keyword}"）`);

  act(() => { r2.render(<SafeDebouncedSearch query="ts" api={api2} />); });
  await api2.waitForRequestCount(2);
  const abortedCount = api2.requests.filter((req) => req.aborted).length;
  console.log(`2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=${abortedCount}（请求#1 aborted=${String(api2.requests[0]?.aborted)}）`);

  await act(async () => { api2.requests[1]?.finish([{ id: "3", title: "TypeScript 严格模式" }]); });
  console.log(`3. 新请求 #2("ts") 到达 -> ${c2.textContent}`);
  await act(async () => { api2.requests[0]?.finish([{ id: "4", title: "React 旧版（应被拦截）" }]); });
  console.log(`4. 已取消旧请求 #1 强行迟到 -> ${c2.textContent}`);
  act(() => { r2.unmount(); });
}

await runExperiments();
```

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：删掉清理函数里的取消逻辑，让竞态 Bug 在正例中复活**
1. 打开 `demos/L14-D02-debounced-search-race-condition/src/index.tsx`，找到第 `69`–`70` 行：
   ```ts
   cancelled = true;
   controller.abort();
   ```
2. 把这两行临时注释掉，重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run start
   ```
3. **你会观察到的异常输出关键词**：
   ```text
   2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=0（请求#1 aborted=false）
   3. 新请求 #2("ts") 到达 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
   4. 已取消旧请求 #1 强行迟到 -> 当前关键词=ts | 展示结果=React 旧版（应被拦截）
   ```
4. **底层启示**：防抖只能拦住还没发出的敲键，救不了已经发出去的在途旧请求；只有靠清理函数里的 `cancelled` + `AbortController` 才能守住异步结果一致性。
5. **还原代码**：恢复第 `69`–`70` 行代码。

**实验 2：验证泛型自定义 Hook 的编译期类型保护**
1. 在同一文件第 `78` 行，把 `docs.map((d) => d.title)` 故意拼错成 `docs.map((d) => d.name)`。
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run typecheck
   ```
3. **你会看到的真实 TS 编译报错**：
   ```text
   src/index.tsx(78,69): error TS2339: Property 'name' does not exist on type 'SearchDoc'.
   ```
4. **底层启示**：通过 `L08` 学的泛型 `<T>`，自定义 Hook 既能复用于搜索文章、搜索用户、搜索习惯等任意场景，又能在编译期把 `SearchDoc` 字段精确透传给调用方组件！
5. **实验收尾**：改回 `d.title`，再运行一次 `typecheck` 与 `start` 确认全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

很多同学学完语法后还是好奇：**React 底层到底是在哪一微秒决定跑 `useEffect` 的？为什么写 `useEffect` 比直接改状态慢半拍？**

1. **一次 React 更新的 4 个精确阶段**：
   > **新术语解释**：**提交阶段（Commit Phase）与浏览器绘制（Browser Paint）** —— React 调用你的组件函数算出新虚拟 DOM 叫**渲染阶段（Render）**；把差异局部写入真实 DOM 树叫**提交阶段（Commit Phase）**；随后浏览器排版引擎把真实 DOM 真正变成屏幕像素画到显示器上，叫**浏览器绘制（Browser Paint）**。
   - React 刻意把 **`useEffect` 安排在“浏览器绘制完成之后”异步调度执行**！
   - **为什么这样设计？** 因为与外部系统通信（写存储、绑监听、发统计、调接口）通常比较慢，放在绘制之后运行，就能保证用户第一时间先看到丝滑的新界面，不会因为 `useEffect` 里的重活把屏幕卡死！
   - **顺带瞬间看懂“为什么滥用 `useEffect` 同步派生状态会闪烁”**：
     - 第 1 轮：渲染（旧派生列表）→ 提交 DOM → **浏览器把旧画面画出来了（用户闪见 1 帧旧图！）** → 跑 `useEffect` 发现不对又调 `setFiltered`；
     - 第 2 轮：被迫立刻重跑整套渲染 → 提交 → 再次绘制！白干双倍苦力还肉眼闪烁！
2. **每个 Effect 节点都挂在 Fiber 的 Hook 链表上**：
   - 和 `L13` 的 `useState` 一样，`useEffect` 也在组件 Fiber 节点的单向链表上占一个槽位，里面存着：`上一次的依赖数组 prevDeps` + `上一次返回的清理函数 cleanup`。
   - 每次重渲染提交完，React 把 `newDeps` 和 `prevDeps` 逐项按 `Object.is` 对比：只要全相等就彻底跳过；只要有任意一项不等（**比如你把每次渲染都新创建的 `{ a: 1 }` 对象字面量直接放进依赖数组，`Object.is(旧对象, 新对象)` 永远为 `false`**），就会先执行 `prev.cleanup()`，再执行新的同步回调并把新返回的清理函数覆盖存回去！
3. **延伸视野（一句话定位，暂不展开）**：
   - 极少数场景需要在浏览器真正画像素**之前**同步测量 DOM 宽高（如防弹窗定位跳闪），React 提供了同步阻塞版 `useLayoutEffect`；订阅某些高频外部数据源时也有 `useSyncExternalStore`。日常 99% 场景只需掌握本课的 `useEffect` + `useRef` + 自定义 Hook 即可游刃有余。

---

## 6. 实战项目集成（`projects/p2-habit-dashboard-web/`）

现在，我们把今天学透的**外部系统同步 + 运行时边界守卫 + 自定义 Hook + `useRef`/`useCallback`** 全部落地到 `HabitFlow` 实战项目，彻底终结“一按 F5 打卡进度清零”的遗憾，并加上资深效率软件标配的 `/` 与 `Esc` 键盘快捷键！

> **新术语解释**：**浏览器本地存储与跨标签事件（`localStorage` / `StorageEvent` / `storageArea` / `sessionStorage` / `QuotaExceededError`）** —— `localStorage` 是浏览器按网站域名隔离的持久化小抽屉（只存字符串，刷新页面甚至关掉浏览器重开都不会丢失），常用 3 个方法：**`getItem(key)`** 读取、**`setItem(key, value)`** 写入、**`removeItem(key)`** 删除；当同一网站的**另一个浏览器标签页**修改存储时，当前页的 `window` 会收到 `StorageEvent`（`"storage"` 事件），其中 **`event.storageArea`** 指向真正发生变化的存储区对象，用来区分永久 `localStorage` 与关闭标签即清空的会话存储（`sessionStorage`）；如果空间写满（通常 5MB 左右）或隐私模式禁用，写盘时会抛出异常（如 `QuotaExceededError`）。

> **新术语解释**：**键盘事件、事件目标元素、修饰键与焦点控制（`KeyboardEvent` / `EventTarget` / `HTMLElement` / `tagName` / `ctrlKey` / `metaKey` / `altKey` / `preventDefault` / `isComposing` / `document.activeElement` / `.focus()` / `.blur()` / `isContentEditable` / `<kbd>`）** —— 监听 `"keydown"` 会收到 `KeyboardEvent`：其中 `event.target` 的类型是 `EventTarget`（能触发事件的任意对象基类），用 `instanceof HTMLElement` 收窄后可确认它是真实网页标签元素，并通过 `target.tagName`（大写标签名如 `"INPUT"`、`"TEXTAREA"`）与 `target.isContentEditable`（富文本可编辑区）判断用户是否正在打字；`ctrlKey`、`metaKey`（Mac `Cmd` / Windows 键）、`altKey` 分别表示是否同时按住了系统修饰键；`event.preventDefault()` 阻止默认字符输入；`event.isComposing` 在中文拼音选词期间为 `true`；`document.activeElement` 指向当前获焦元素，`.focus()`/`.blur()` 控制获焦与失焦；`<kbd>` 是展示键盘按键的语义标签。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts` | 定义 `HABIT_BOARD_STORAGE_KEY` 与强类型运行时守卫 `isHabitItem`/`isHabitFilterState`/`isHabitBoardState`（零 `any`、拦截脏数据与重复 ID） |
| `新增` | `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts` | 通用泛型自定义 Hook `useLocalStorage<T>`（惰性初始化读盘、动态切 `key` 隔离防跨键污染、避重同步写盘、跨标签 `storage` 同步与清理、错误降级与 `reset()`） |
| `新增` | `projects/p2-habit-dashboard-web/src/hooks/use-keyboard-shortcut.ts` | 通用键盘快捷键 Hook `useKeyboardShortcut`（`useRef` 稳定回调、防输入框与修饰键误触、防中文输入法误触与卸载清理） |
| `修改` | `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` | 顶部导入 `useRef` 与 `useKeyboardShortcut`，挂载搜索框 DOM 引用并接入 `/` 聚焦、`Esc` 重置失焦及 `<kbd>` 提示徽章 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 更新第 22 行阶段标语为 `Phase 2 · P2 本地持久化与快捷键看板（L14）` 及第 28 行副标题说明 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` | 接入 `useLocalStorage` 复用 `habitBoardReducer` 保持单一真相源，新增存储异常温和提示条与“恢复默认数据”按钮 |
| `新增` | `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.test.tsx` | 6 条 Vitest 测试：覆盖默认不乱写盘、刷新恢复、损坏 JSON/非法结构拦截、动态切换 `key` 防跨键污染、跨标签同步、`reset()` 与反永真卸载清理验证 |
| `新增` | `projects/p2-habit-dashboard-web/src/hooks/use-keyboard-shortcut.test.tsx` | 4 条 Vitest 测试：覆盖 `/` 触发与 `preventDefault`、输入框防误触、`Esc` 放行、输入法 `isComposing` / `ctrlKey` 拦截与卸载清理 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 增加 `localStorage.clear()` 隔离，保留全部 11 条 `L12`/`L13` 回归用例，新增 3 条 `L14` 持久化刷新恢复与快捷键集成测试 |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 更新当前进度、目录树并勾选 `L14` |

### 关键实现步骤与代码解析

#### 第 1 步：守住外部存储运行时边界 `src/state/habit-storage-guard.ts`

记住 `L10` 的铁律：**`localStorage` 和本地 JSON 文件一样，属于不可信的运行时外部边界！** 任何用户按 `F12` 改坏字段，或产品升级字段结构，都可能让 `JSON.parse()` 吐出脏数据。我们在引入 `L16` 的 Zod 表单校验之前，先复用 `L07` 的自定义类型守卫实现零依赖的严格安检门（完整 107 行，其中 `Number.isInteger(value)` 是 JS 内置的严格整数判断函数，能一并挡住小数、字符串和 `NaN`）：

```ts
// projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts（完整 107 行）
import type {
  HabitBoardState,
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "./habit-reducer";
import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";

export const HABIT_BOARD_STORAGE_KEY = "habitflow:board-state:v1";

const VALID_CATEGORIES: ReadonlySet<string> = new Set<HabitCategory>([
  "health",
  "learning",
  "focus",
  "mindfulness",
]);

const VALID_STATUSES: ReadonlySet<string> = new Set<HabitStatus>([
  "active",
  "completed",
  "paused",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isHabitCategory(value: unknown): value is HabitCategory {
  return typeof value === "string" && VALID_CATEGORIES.has(value);
}

function isHabitStatus(value: unknown): value is HabitStatus {
  return typeof value === "string" && VALID_STATUSES.has(value);
}

function isHabitFilterCategory(value: unknown): value is HabitFilterCategory {
  return value === "all" || isHabitCategory(value);
}

function isHabitFilterStatus(value: unknown): value is HabitFilterStatus {
  return value === "all" || isHabitStatus(value);
}

/**
 * 运行时自定义类型守卫：逐字段核验外部存储中的单条习惯数据，
 * 杜绝直接写 JSON.parse(...) as HabitItem 放行脏数据引发白屏。
 */
export function isHabitItem(value: unknown): value is HabitItem {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value["id"] === "string" &&
    value["id"].trim().length > 0 &&
    typeof value["title"] === "string" &&
    value["title"].trim().length > 0 &&
    typeof value["description"] === "string" &&
    isHabitCategory(value["category"]) &&
    isHabitStatus(value["status"]) &&
    typeof value["completedToday"] === "boolean" &&
    isNonNegativeInteger(value["streakDays"]) &&
    isNonNegativeInteger(value["targetDaysPerWeek"]) &&
    isNonNegativeInteger(value["completedDaysThisWeek"])
  );
}

export function isHabitFilterState(value: unknown): value is HabitFilterState {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isHabitFilterCategory(value["category"]) &&
    isHabitFilterStatus(value["status"]) &&
    typeof value["searchQuery"] === "string"
  );
}

/**
 * 看板状态总守卫：同时校验 habits 数组与 filters 结构，并防止重复习惯 ID 污染渲染 key。
 */
export function isHabitBoardState(value: unknown): value is HabitBoardState {
  if (!isRecord(value)) {
    return false;
  }

  const habits = value["habits"];
  const filters = value["filters"];
  if (!Array.isArray(habits) || !isHabitFilterState(filters)) {
    return false;
  }

  const seenIds = new Set<string>();
  for (const item of habits) {
    if (!isHabitItem(item) || seenIds.has(item.id)) {
      return false;
    }
    seenIds.add(item.id);
  }

  return true;
}
```

#### 第 2 步：封装企业级泛型持久化 Hook `src/hooks/use-local-storage.ts`

我们把 `use-local-storage.ts`（完整 209 行）拆成两段细看它的 5 个企业级工程巧思：

**第一段（第 1–57 行）：契约定义与安全读盘函数 `readValidatedStorage`**

```ts
// projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts（第 1–57 行）
import { useCallback, useEffect, useRef, useState } from "react";

export interface LocalStorageMeta {
  readonly error: string | null;
  readonly reset: () => void;
}

export type StorageValueSetter<T> = (next: T | ((prev: T) => T)) => void;

interface StorageState<T> {
  readonly value: T;
  readonly error: string | null;
}

function isUpdaterFunction<T>(
  next: T | ((prev: T) => T),
): next is (prev: T) => T {
  return typeof next === "function";
}

/**
 * 安全从浏览器 localStorage 读取并校验数据：
 * 1. 兼容无 window 静态渲染环境与隐私模式禁用存储异常；
 * 2. 将 JSON.parse 的结果先收入 unknown，必须通过 isValid 类型守卫才采纳。
 */
export function readValidatedStorage<T>(
  key: string | null,
  fallback: T,
  isValid: (value: unknown) => value is T,
): StorageState<T> {
  if (key === null || typeof window === "undefined") {
    return { value: fallback, error: null };
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return { value: fallback, error: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValid(parsed)) {
      return {
        value: fallback,
        error: "检测到本地存档结构不兼容或已损坏，已安全回退为默认数据。",
      };
    }

    return { value: parsed, error: null };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      value: fallback,
      error: `读取本地存储失败（${reason}），已使用默认数据运行。`,
    };
  }
}
```

**第二段（第 59–209 行）：`useLocalStorage<T>` 惰性读盘、动态切 `key` 隔离、避重写盘、跨标签同步与 `reset()`**

```ts
// projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts（第 59–209 行）
/**
 * 强类型泛型自定义 Hook：将 React 状态与浏览器 localStorage 双向安全同步。
 * - 首次挂载采用 useState 惰性初始化同步读盘，避免首屏闪烁与多余二次渲染；
 * - 支持 key 动态切换时安全重读新键，严格阻断旧键状态污染写入新键；
 * - 值变更后在 useEffect 中避重写入外部存储，并捕获配额满等异常温和提示；
 * - 订阅 window "storage" 事件同步同源其他标签页修改，卸载时自动清理监听。
 */
export function useLocalStorage<T>(
  key: string | null,
  createInitialValue: () => T,
  isValid: (value: unknown) => value is T,
): readonly [T, StorageValueSetter<T>, LocalStorageMeta] {
  const [storageState, setStorageState] = useState<StorageState<T>>(() =>
    readValidatedStorage(key, createInitialValue(), isValid),
  );

  const isValidRef = useRef(isValid);
  const createInitialValueRef = useRef(createInitialValue);
  const prevKeyRef = useRef<string | null>(key);
  // 记录最后一次已与外部存储对齐的值引用，在 React StrictMode 下保持幂等且避免首次无改动写盘
  const lastSyncedValueRef = useRef<T>(storageState.value);

  useEffect(() => {
    isValidRef.current = isValid;
    createInitialValueRef.current = createInitialValue;
  }, [isValid, createInitialValue]);

  // 1. 仅当 key 未切换且状态发生主动变化时同步写入外部存储（必须排在重读 Effect 之前，严防旧键数据写入新键）
  useEffect(() => {
    if (key === null || typeof window === "undefined") {
      return;
    }
    if (prevKeyRef.current !== key) {
      return;
    }
    if (Object.is(lastSyncedValueRef.current, storageState.value)) {
      return;
    }

    try {
      const serialized = JSON.stringify(storageState.value);
      if (window.localStorage.getItem(key) !== serialized) {
        window.localStorage.setItem(key, serialized);
      }
      lastSyncedValueRef.current = storageState.value;
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : String(err);
      setStorageState((prev) => ({
        ...prev,
        error: `保存到本地存储失败（${reason}），刷新后改动可能无法保留。`,
      }));
    }
  }, [key, storageState.value]);

  // 2. 当 key 动态切换时，重新读取新键存档并更新对齐引用
  useEffect(() => {
    if (prevKeyRef.current === key) {
      return;
    }
    prevKeyRef.current = key;
    const reloaded = readValidatedStorage(
      key,
      createInitialValueRef.current(),
      isValidRef.current,
    );
    lastSyncedValueRef.current = reloaded.value;
    setStorageState(reloaded);
  }, [key]);

  // 3. 订阅跨标签页 storage 事件，卸载或切换 key 时完整注销监听器防泄漏
  useEffect(() => {
    if (key === null || typeof window === "undefined") {
      return;
    }

    const handleStorage = (event: StorageEvent): void => {
      if (
        event.storageArea !== null &&
        event.storageArea !== window.localStorage
      ) {
        return;
      }
      if (event.key !== null && event.key !== key) {
        return;
      }

      if (event.newValue === null) {
        const fallback = createInitialValueRef.current();
        lastSyncedValueRef.current = fallback;
        setStorageState({ value: fallback, error: null });
        return;
      }

      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (!isValidRef.current(parsed)) {
          setStorageState((prev) => ({
            ...prev,
            error: "其他标签页写入了无效格式的数据，已拒绝同步以保护当前画面。",
          }));
          return;
        }
        lastSyncedValueRef.current = parsed;
        setStorageState({ value: parsed, error: null });
      } catch {
        setStorageState((prev) => ({
          ...prev,
          error: "其他标签页写入了损坏的 JSON 数据，已忽略该次同步。",
        }));
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, [key]);

  const setValue: StorageValueSetter<T> = useCallback((next) => {
    setStorageState((prev) => {
      const nextValue = isUpdaterFunction(next) ? next(prev.value) : next;
      if (Object.is(prev.value, nextValue) && prev.error === null) {
        return prev;
      }
      return { value: nextValue, error: null };
    });
  }, []);

  const reset = useCallback((): void => {
    const fallback = createInitialValueRef.current();
    lastSyncedValueRef.current = fallback;
    let removeError: string | null = null;

    if (key !== null && typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : String(err);
        removeError = `清除本地存档失败（${reason}），已先恢复内存中的默认数据。`;
      }
    }

    setStorageState({ value: fallback, error: removeError });
  }, [key]);

  return [
    storageState.value,
    setValue,
    { error: storageState.error, reset },
  ] as const;
}
```

重点品读这 5 处企业级细节：
- **为什么不在 `useEffect` 里首次读盘？** 如果先给 `useState` 塞默认数据、等画完一帧再在 `useEffect` 里读 `localStorage` 并 `setState`，用户每次刷新都会亲眼看到屏幕先闪一下旧数据再跳成存档！放在 `useState(() => readValidatedStorage(...))` 惰性初始化里，首帧直接一步到位；
- **动态切换 `key` 防跨键污染（写盘 Effect 必须排在重读 Effect 之前）**：当父组件把 `key` 从 `keyA` 动态切到 `keyB` 时，`useState` 不会自动重跑初始函数，那一帧里 `storageState.value` 还是 `keyA` 的旧数据！我们用 `prevKeyRef` 拦住写盘 Effect（`if (prevKeyRef.current !== key) return;`），绝不让 `keyA` 的旧值误写覆盖 `keyB`；紧接着由第 2 个 Effect 安全重读 `keyB` 并同步更新 `prevKeyRef` 与 `lastSyncedValueRef`；
- **`lastSyncedValueRef` 防首次误写与 `<StrictMode>` 双重运行**：只要状态引用等于上次已对齐的引用，就不重复写盘，同时完美避免跨标签页同步回来后又重复写回磁盘；
- **`isValidRef` / `createInitialValueRef` 与 `event.storageArea` 守卫**：把校验器与初始化函数放进 `useRef`，让跨标签页监听器只需依赖 `[key]` 不反复拆装；同时检查 `event.storageArea` 过滤掉 `sessionStorage` 变更干扰；
- **绝不静默吞错**：无论读盘损坏、写盘空间满、跨标签写入脏数据，还是 `reset()` 调用 `removeItem` 抛错，全部把可读中文原因写入 `storage.error` 提醒用户。

#### 第 3 步：封装键盘快捷键 Hook `src/hooks/use-keyboard-shortcut.ts`

```ts
// projects/p2-habit-dashboard-web/src/hooks/use-keyboard-shortcut.ts（完整 79 行）
import { useEffect, useRef } from "react";

export interface KeyboardShortcutOptions {
  /** 要监听的按键名称（对应 KeyboardEvent.key，如 "/" 或 "Escape"） */
  readonly key: string;
  /** 命中快捷键时执行的动作回调 */
  readonly onTrigger: (event: KeyboardEvent) => void;
  /** 是否启用该快捷键，默认 true */
  readonly enabled?: boolean;
  /** 当用户正在输入框/文本框内打字时是否忽略触发，默认 true */
  readonly ignoreWhenTyping?: boolean;
  /** 命中后是否阻止浏览器默认按键行为（如阻止把 "/" 打进输入框），默认 false */
  readonly preventDefault?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * 通用键盘快捷键自定义 Hook：
 * - 用 useRef 保存最新回调，避免父组件每次重渲染传入新箭头函数时反复拆装 window 监听；
 * - 内置中文输入法拼字态（isComposing）、修饰键冲突与输入框防误触守卫；
 * - 严格返回清理函数注销 keydown 监听，组件卸载后零幽灵触发。
 */
export function useKeyboardShortcut({
  key,
  onTrigger,
  enabled = true,
  ignoreWhenTyping = true,
  preventDefault = false,
}: KeyboardShortcutOptions): void {
  const onTriggerRef = useRef(onTrigger);

  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      // 中文/日文输入法正在拼字选词期间绝不误触快捷键
      if (event.isComposing) {
        return;
      }
      // 跳过带系统修饰键的组合，防止劫持浏览器默认快捷键
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key !== key) {
        return;
      }
      if (ignoreWhenTyping && isEditableElement(event.target)) {
        return;
      }
      if (preventDefault) {
        event.preventDefault();
      }
      onTriggerRef.current(event);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [key, enabled, ignoreWhenTyping, preventDefault]);
}
```

#### 第 4 步：零状态撕裂接入 `HabitFilterBar.tsx`、`DashboardHeader.tsx` 与 `App.tsx`

先打开 `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx`，在文件最顶部新增 `useRef` 与 `useKeyboardShortcut` 两条导入（第 `1–8` 行）：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx（第 1–8 行）
import { useRef } from "react";
import { useKeyboardShortcut } from "../hooks/use-keyboard-shortcut";
import type {
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "../state/habit-reducer";
import { HABIT_CATEGORY_LABELS, HABIT_STATUS_LABELS } from "../types/habit";
```

接着在 `HabitFilterBar` 函数体内挂载 `searchInputRef` 并接入 `/` 与 `Escape` 两条快捷键（第 `42–113` 行，其余分类/状态按钮组与 `L13` 保持完全一致）：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx（第 42–113 行）
export function HabitFilterBar({
  filters,
  matchedCount,
  totalCount,
  hasActiveFilter,
  onCategoryChange,
  onStatusChange,
  onSearchChange,
  onResetFilters,
}: HabitFilterBarProps) {
  // 用 useRef 挂载真实 DOM 节点，供快捷键直接调用 .focus() / .blur()
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 快捷键 1：非输入状态下按 "/" 阻止默认字符输入并一键聚焦搜索框
  useKeyboardShortcut({
    key: "/",
    preventDefault: true,
    onTrigger: () => {
      searchInputRef.current?.focus();
    },
  });

  // 快捷键 2：按 "Escape" 允许在搜索框聚焦时清空筛选并退出焦点
  useKeyboardShortcut({
    key: "Escape",
    ignoreWhenTyping: false,
    onTrigger: () => {
      if (hasActiveFilter) {
        onResetFilters();
      }
      if (document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    },
  });

  return (
    <section
      aria-label="多维筛选工具栏"
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <label
            htmlFor="habit-search-input"
            className="shrink-0 text-xs font-medium text-slate-600"
          >
            关键词搜索
          </label>
          <input
            ref={searchInputRef}
            id="habit-search-input"
            type="search"
            value={filters.searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="输入习惯标题或说明（按 / 快速聚焦，Esc 重置）"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          <span
            className="hidden shrink-0 items-center gap-1 text-xs text-slate-400 lg:inline-flex"
            aria-hidden="true"
          >
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
              /
            </kbd>
            聚焦 ·
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
              Esc
            </kbd>
            重置
          </span>
        </div>
```

接着顺手更新 `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` 中的两行阶段提示文案：
- 将第 `22` 行改为 `Phase 2 · P2 本地持久化与快捷键看板（L14）`；
- 将第 `28` 行改为 `数据快照日期：{snapshotDate} · 本地自动持久化 + 键盘快捷键同步`。

最后看 `projects/p2-habit-dashboard-web/src/App.tsx` 第 `1–93` 行最精彩的一笔架构结合：我们把原来的 `useReducer` 导入替换为 `useCallback` + `useLocalStorage` + `habit-storage-guard`，**没有**另建第二份 `habits` 状态导致两张皮，而是让 `useLocalStorage` 统一保管唯一的 `boardState`，再用 `useCallback` 包装出调用 `L13` 纯函数 `habitBoardReducer` 的强类型 `dispatch`！

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 1–93 行）
import { useCallback } from "react";
import { DashboardHeader } from "./components/DashboardHeader";
import { HabitCard } from "./components/HabitCard";
import { HabitFilterBar } from "./components/HabitFilterBar";
import { SummaryCard } from "./components/SummaryCard";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import { useLocalStorage } from "./hooks/use-local-storage";
import {
  createInitialBoardState,
  habitBoardReducer,
  hasActiveFilters,
  selectFilteredHabits,
  type HabitBoardAction,
} from "./state/habit-reducer";
import {
  HABIT_BOARD_STORAGE_KEY,
  isHabitBoardState,
} from "./state/habit-storage-guard";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
  /** 本地持久化键名；传 null 时禁用 localStorage，便于静态预览或测试隔离 */
  readonly storageKey?: string | null;
}

export function App({
  habits,
  snapshotDate = SNAPSHOT_DATE,
  storageKey,
}: AppProps) {
  const initialHabits = habits ?? INITIAL_HABITS;
  // 若外部显式传入自定义 habits 快照且未指定 storageKey，则默认不读旧存档，避免覆盖传入快照
  const resolvedStorageKey =
    storageKey !== undefined
      ? storageKey
      : habits === undefined
        ? HABIT_BOARD_STORAGE_KEY
        : null;

  const [boardState, setBoardState, storage] = useLocalStorage(
    resolvedStorageKey,
    () => createInitialBoardState(initialHabits),
    isHabitBoardState,
  );

  // 复用 L13 纯函数 Reducer 作为唯一状态更新入口，保持单一真相源与零冗余状态
  const dispatch = useCallback(
    (action: HabitBoardAction): void => {
      setBoardState((prev) => habitBoardReducer(prev, action));
    },
    [setBoardState],
  );

  // 渲染期直接纯函数派生统计指标与可见列表，严禁滥用 useEffect 同步衍生状态
  const summary = computeDashboardSummary(boardState.habits);
  const filteredHabits = selectFilteredHabits(
    boardState.habits,
    boardState.filters,
  );
  const activeFilterFlag = hasActiveFilters(boardState.filters);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <DashboardHeader
        appName="HabitFlow 习惯追踪面板"
        snapshotDate={snapshotDate}
        completedTodayCount={summary.completedTodayCount}
        activeHabitsCount={summary.activeHabits}
      />

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        {storage.error !== null && (
          <div
            role="alert"
            data-storage-error="true"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <span>{storage.error}</span>
            <button
              type="button"
              onClick={storage.reset}
              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              重新初始化本地存档
            </button>
          </div>
        )}
```

同时，把 `App.tsx` 第 `141–163` 行的习惯列表标题栏升级为带自动保存状态与一键 **“恢复默认数据”** 按钮（`data-action="reset-storage"`）的完整片段（其余核心统计卡片与卡片列表区域与 `L13` 保持完全一致）：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 141–163 行）
        <section aria-label="习惯卡片列表">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">
                {resolvedStorageKey !== null
                  ? "已开启本地自动保存（刷新不丢失）· 按 / 聚焦搜索"
                  : "当前为只读快照预览模式"}
              </span>
              {resolvedStorageKey !== null && (
                <button
                  type="button"
                  data-action="reset-storage"
                  onClick={storage.reset}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  恢复默认数据
                </button>
              )}
            </div>
          </div>
```

### 项目级验收命令

在仓库根目录依次执行类型检查、全部 30 条 Vitest 自动化测试（含前序 17 条回归 + 本课 13 条新用例）与生产构建：

```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

**预期验收结果**：
- `typecheck` 退出码 `0`（零错误）；
- `test` 4 个测试文件共 **30 条测试用例全部通过**（`habit-reducer.test.ts` 6 条 + `use-local-storage.test.tsx` 6 条 + `use-keyboard-shortcut.test.tsx` 4 条 + `App.test.tsx` 14 条）；
- `build` 在约 1 秒内完成打包，产出 `dist/`。你也可以运行 `pnpm --filter @ts-expert/p2-habit-dashboard-web run dev`，在浏览器里亲手打卡后按 `F5` 刷新，再按 `/` 体验一键聚焦搜索！

---

## 7. 高频报错与踩坑 FAQ

### Q1：把 `useEffect` 回调写成 `async` 时，TS 立刻报红 `TS2345`？
- **真实报错信息**：
  ```text
  error TS2345: Argument of type '() => Promise<void>' is not assignable to parameter of type 'EffectCallback'.
    Type 'Promise<void>' is not assignable to type 'void | Destructor'.
  ```
- **根因解析**：React 官方把 `useEffect` 回调的签名定义为 `EffectCallback`——它要求函数要么什么都不返回（`void`），要么返回一个无参的清理函数（官方类型名叫 `Destructor`，即“析构/清理器”）。而 `async` 函数天生一定会返回一个 `Promise`，React 拿到一个 `Promise` 根本没办法在卸载时把它当成清理函数调用，所以 TS 在编译期立刻严厉拦截！
- **一步步修复法**：
  1. 去掉 `useEffect` 外层回调的 `async` 关键字；
  2. 在 `useEffect` 内部单独定义一个 `async function load() { ... }` 并调用 `void load()`（或在 `setTimeout` 内用 `.then`），并在外层同步返回 `return () => { cancelled = true; controller.abort(); }` 清理函数。

### Q2：开发环境刚打开页面，为什么我的 `useEffect` 控制台打印了 2 次？是不是写错代码了？
- **根因解析**：这是 `projects/p2-habit-dashboard-web/src/main.tsx` 中 React 19 **`<StrictMode>`** 在开发模式下故意帮你做的“清理体检演习”！它会把每个新挂载的组件走一遍 **“挂载 → 执行 Effect → 立刻执行 Cleanup 清理 → 重新执行 Effect”**。只要你的清理函数写对了，执行 2 次后的结果（监听器数量、网络取消状态）应该和执行 1 次完全一致（即满足**幂等**特性）。
- **一步步修复法**：
  1. **绝对不要为了图清静而删掉 `<StrictMode>`！** 删掉它只是闭上眼睛无视内存泄漏；
  2. 检查你的 `useEffect` 是否对称返回了清理函数（`removeEventListener`、`clearTimeout`、`controller.abort()`）；
  3. 记住生产打包（`vite build`）后 `<StrictMode>` 不会重复执行 Effect，零生产性能损耗。

### Q3：把对象或函数放进依赖数组后，页面直接卡死并报 `Maximum update depth exceeded`？
- **根因解析**：每次组件重渲染时，写在组件体内的对象字面量（如 `const options = { key: "/" }`）或内联箭头函数（如 `const onHit = () => ...`）都会在堆内存里分配一个**全新的门牌号**。React 用 `Object.is(旧, 新)` 一比对判定“变了”，于是重跑 `useEffect`；如果 `useEffect` 里又调了 `setState`，就会立刻触发下一轮渲染、再造新对象、再重跑 `useEffect`……瞬间形成无限死循环！
- **一步步修复法**：
  1. **拆出原始值依赖**：像本课 `useKeyboardShortcut` 那样，在参数里直接解构出原始值 `[key, enabled, ignoreWhenTyping, preventDefault]`（字符串和布尔值按内容比较，天然稳定）；
  2. **不需要重绑监听的回调函数用 `useRef` 暂存**：像 `onTriggerRef.current = onTrigger`，让监听器只绑一次、每次触发自动读最新回调；
  3. **仅在必要时用 `useCallback` 稳定向外暴露的操作函数**（如 `useLocalStorage` 的 `setValue` 与 `reset`）。

### Q4：改完代码刷新浏览器，页面居然报错白屏，怎么排查是不是 `localStorage` 旧存档害的？
- **根因解析**：`localStorage` 不会随你保存源码自动清空！如果你早先开发调试时写进去过旧格式数据，或者不小心存了非法 JSON，而代码又偷懒写了 `JSON.parse(raw) as HabitBoardState` 跳过运行时检查，页面就会在读取旧存档的一瞬间崩溃。
- **一步步修复法**：
  1. **写代码防患于未然**：永远像本课 `readValidatedStorage` 那样，把 `JSON.parse` 包进 `try...catch`、收进 `unknown`，再过一遍自定义类型守卫 `isValid`，不合格立刻回退默认值并展示温和提示；
  2. **手动清脏存档排错**：在浏览器按 `F12` 打开开发者工具 → 切到 **Application（应用）→ Local Storage** → 删除对应键（如 `habitflow:board-state:v1`），或者直接点我们做好的“恢复默认数据”按钮。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：以下 4 个前端业务场景中，哪 **1 个** 才是 **`useEffect` 的正当使用场景**？其余 3 个分别应该怎么写？
- A. 根据 `habits` 数组算出今日完成率 `completionRatePercent`；
- B. 用户点击“保存草稿”按钮后，弹出成功提示并写入 `localStorage`；
- C. 组件在屏幕上显示期间，监听浏览器窗口缩放事件 `window.addEventListener("resize", ...)` 更新窗口宽度；
- D. 当搜索框文字 `query` 改变时，同步更新另一个状态 `setFilteredHabits(...)`。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：只有 **C** 是 `useEffect` 的正当使用场景！
- **原理解析**：
  - **A 和 D** 都属于能直接由现有状态算出来的**派生状态**，应在渲染期间直接纯函数计算，严禁写 `useEffect` + 冗余 `useState`；
  - **B** 是由某次具体点击动作触发的业务逻辑，应直接写在按钮的 `onClick` 事件处理器里，不要绕远路用状态 + `useEffect` 中转；
  - **C** 是在组件展示期间与 React 之外的浏览器窗口事件系统保持持续同步（且必须在清理函数中 `window.removeEventListener("resize", ...)` 防泄漏），完全契合 `useEffect` 的第一性原理。

</details>

**题 2**：组件 `Header` 和组件 `Sidebar` 位于同一张网页中，它们各自调用了同一个自定义 Hook：`useLocalStorage("theme", () => "light", isTheme)`。当用户在 `Header` 里把主题切换为 `"dark"` 时，**在当前同一个标签页内**，`Sidebar` 内存里的主题状态会自动同步变成 `"dark"` 吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**不会！**
- **原理解析**：
  1. **自定义 Hook 复用的是同步逻辑配方，绝不共享状态实例**：`Header` 和 `Sidebar` 各自拥有独立的 Fiber Hook 状态槽；
  2. **浏览器的 `"storage"` 事件只向同源的其他标签页广播，不会向修改数据的当前标签页自己触发**；
  3. 如果同一张页面内两个兄弟组件需要共享同一份动态状态，必须使用 `L13` 的**状态提升**（由共同父组件调一次 `useLocalStorage` 再通过 Props 下传），或下一课 `L15` 即将学习的 **React Context**。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段自动计时组件代码里用到了浏览器循环定时器 **`setInterval(回调, 毫秒)`**（类似“每隔 `ms` 毫秒响一次的循环闹钟”，必须用成对的 **`clearInterval(timerId)`** 停表注销，否则会永远在后台循环执行）。代码中藏着 **2 处严重 `useEffect` 隐患**，请先不运行，指出它们分别在哪一行、会造成什么后果，并给出修复版代码：

```tsx
function AutoCounter() {
  const [step, setStep] = useState(1);
  const [count, setCount] = useState(0);

  useEffect(() => {
    setInterval(() => {
      setCount(count + step);
    }, 1000);
  }, []);

  return (
    <div>
      <button type="button" onClick={() => setStep(10)}>步长改为 10</button>
      <p>{count}</p>
    </div>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处隐患位置与原因**：
  1. **第 6–9 行陈旧闭包**：依赖数组写了 `[]` 隐瞒了 `count` 与 `step`，定时器回调永远锁死第 1 帧的 `count = 0` 和 `step = 1`，屏幕每秒都在重复算 `0 + 1`，永远卡死在 `1` 动弹不得！
  2. **第 6 行缺失清理函数（内存泄漏）**：没有保存 `timerId` 并在 `return () => clearInterval(timerId)` 中清理；组件卸载或 `<StrictMode>` 双重挂载后，旧定时器永远在后台疯狂空转，每秒叠着多倍累加！
- **推荐修复写法**（用函数式更新器解除对 `count` 的依赖 + 诚实列出 `[step]` + 返回 `clearInterval` 清理）：
```tsx
function AutoCounter() {
  const [step, setStep] = useState(1);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const timerId = setInterval(() => {
      setCount((prev) => prev + step);
    }, 1000);

    return () => {
      clearInterval(timerId);
    };
  }, [step]);

  return (
    <div>
      <button type="button" onClick={() => setStep(10)}>步长改为 10</button>
      <p>{count}</p>
    </div>
  );
}
```

</details>

**题 4**：下面是某 AI 助手帮新人写的一段“用 `fetch` 按用户 ID 查资料并拼接欢迎语”的组件代码（补充说明：`await fetch(...)` 返回的响应对象中，**`res.ok`** 为 `true` 表示 HTTP 状态码属于 `2xx` 成功范围，**`await res.json()`** 用于把响应体 JSON 文本异步解析为 JS 值）。它同时犯了 **3 个 AI 最典型的 `useEffect` 毛病**，请全部揪出来并重构为干净的 TypeScript 代码：

```tsx
function UserGreeting({ userId }: { readonly userId: string }) {
  const [userName, setUserName] = useState("");
  const [greeting, setGreeting] = useState("");

  // 问题区 A
  useEffect(async () => {
    const res = await fetch(`/api/users/${userId}`);
    const data = await res.json();
    setUserName(data.name);
  }, [userId]);

  // 问题区 B
  useEffect(() => {
    setGreeting(`你好，${userName}`);
  }, [userName]);

  return <h2>{greeting}</h2>;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **AI 犯的 3 个典型毛病**：
  1. **直接写 `useEffect(async () => ...)`**：返回 `Promise<void>` 违背 `EffectCallback`，TS 编译期直接报 `TS2345`；
  2. **缺少 `AbortController` + `cancelled` 竞态清理，且 `res.json()` 未做运行时校验、也未区分请求失败与主动中止**：快速切换 `userId` 时旧请求迟到会覆盖新用户的名字，且直接读 `data.name` 绕过了运行时边界检查；
  3. **问题区 B 滥用 `useEffect` + 冗余 `useState` 维护派生字符串 `greeting`**：`greeting` 完全可以渲染期一行算出来！
- **推荐重构写法**（含 `error` 状态、切换 `userId` 重置旧态、严格 `!res.ok` 报错、区分主动取消与真实异常，绝不静默吞错）：
```tsx
function isUserPayload(value: unknown): value is { readonly name: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "name" in value &&
    typeof value.name === "string"
  );
}

function UserGreeting({ userId }: { readonly userId: string }) {
  const [userName, setUserName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    // 切换 userId 时重置上一位用户的残留状态与报错，避免旧信息误导用户
    setUserName("");
    setError(null);

    async function loadUser(): Promise<void> {
      try {
        const res = await fetch(`/api/users/${userId}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`加载用户资料失败（HTTP ${res.status}）`);
        }
        const raw: unknown = await res.json();
        if (!isUserPayload(raw)) {
          throw new Error("服务端返回的用户数据结构不合法");
        }
        if (!cancelled) {
          setUserName(raw.name);
        }
      } catch (err: unknown) {
        // 仅放行组件卸载或切 userId 触发的主动取消，严禁把真实断网/500 故障静默吞掉！
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setError(err instanceof Error ? err.message : "加载用户资料失败");
      }
    }

    void loadUser();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [userId]);

  if (error !== null) {
    return <p role="alert">{error}</p>;
  }

  // 渲染期直接派生，消灭冗余 useState 与第 2 个 useEffect！（生产中此类服务端请求将在 L17 交由 TanStack Query 统一托管）
  const greeting = userName.length > 0 ? `你好，${userName}` : "加载中...";
  return <h2>{greeting}</h2>;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p2-habit-dashboard-web/src/hooks/` 的架构规范下，自己动手设计一个实用小自定义 Hook **`useDocumentTitle(title: string, restoreTitle?: string)`**：
- **功能契约**：
  1. 当组件挂载或 `title` 变化时，用 `useEffect` 将浏览器标签页标题 `document.title` 同步为最新 `title`（例如：`"HabitFlow (2/4 已达成)"`）；
  2. 当组件卸载（Unmount）时，自动在清理函数中把 `document.title` 恢复为 `restoreTitle`（如果未传 `restoreTitle`，则恢复为挂载前 `document.title` 的原始标题！提示：用 `useRef` 或清理闭包记住挂载前标题）；
  3. 写出 1 条基于 `jsdom` + `createRoot` + `act` 的 Vitest 测试，验证初始同步、更新标题以及组件卸载后精准恢复原标题。

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. `document.title` 属于浏览器标签栏（React 之外的外部系统），完全符合 `useEffect` 正当职责；
  2. 注意区分“依赖 `title` 变化更新”与“仅在卸载时还原”：如果把还原逻辑写在依赖 `[title]` 的清理函数里，每次改标题也会先闪一下原标题再设新标题；把**同步新标题**和**卸载还原旧标题**拆成职责单一的两个极简 `useEffect`（卸载还原 Effect 依赖 `[]` 并读取 `restoreTitleRef`），体验更丝滑！
- **完整参考实现与 Vitest 单测**：
```tsx
// use-document-title.ts
import { useEffect, useRef } from "react";

export function useDocumentTitle(title: string, restoreTitle?: string): void {
  const fallbackTitleRef = useRef<string>(
    restoreTitle ?? (typeof document !== "undefined" ? document.title : ""),
  );

  useEffect(() => {
    if (restoreTitle !== undefined) {
      fallbackTitleRef.current = restoreTitle;
    }
  }, [restoreTitle]);

  // 1. 同步最新标题到浏览器标签页
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    document.title = title;
  }, [title]);

  // 2. 仅在组件彻底卸载时把标题恢复原样
  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.title = fallbackTitleRef.current;
      }
    };
  }, []);
}

// use-document-title.test.tsx（Vitest AAA 测试示例）
// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

describe("useDocumentTitle", () => {
  it("应同步更新 document.title，并在组件卸载时恢复原始标题", () => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    document.title = "默认页标题";
    const container = document.createElement("div");
    const root = createRoot(container);

    function TitleHost({ count }: { readonly count: number }) {
      useDocumentTitle(`HabitFlow (${count}/4 已达成)`);
      return <p>{count}</p>;
    }

    act(() => {
      root.render(<TitleHost count={2} />);
    });
    expect(document.title).toBe("HabitFlow (2/4 已达成)");

    act(() => {
      root.render(<TitleHost count={3} />);
    });
    expect(document.title).toBe("HabitFlow (3/4 已达成)");

    act(() => {
      root.unmount();
    });
    expect(document.title).toBe("默认页标题");
  });
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **外部系统准入铁律**：`useEffect` 不是“变量一变就顺手算状态”的胶水，它只负责把 React 画面与**外部系统**（存储、事件监听、定时器、网络、标题）保持同步；凡纯内部派生值一律渲染期直算，凡用户动作响应一律写进事件处理器。
2. **诚实依赖防陈旧闭包**：永远不要为了省事对依赖数组撒谎写 `[]`；依赖了什么状态就老实列出，配合函数式更新器 `setState((prev) => ...)` 或 `useRef` 解除多余重绑。
3. **建立与清理必须成对**：凡 `addEventListener` 必配 `removeEventListener`，凡 `setTimeout` 必配 `clearTimeout`，凡异步拉取必配 `AbortController` + `cancelled`；把 `<StrictMode>` 当免费体检仪而非麻烦。
4. **自定义 Hook 复用配方而非数据**：以 `use` 开头封装泛型可复用同步逻辑，守住外部存储运行时边界（`JSON.parse` 进 `unknown` + 类型守卫 + `try...catch` 异常提示），绝不静默吞错。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| React 副作用与外部系统（React Side Effect / External System） | 在算出界面之外，与浏览器存储、全局事件、定时器、网络等 React 之外世界同步的操作 |
| `useEffect` 与依赖数组（Dependency Array / `EffectCallback` / `Destructor`） | 在浏览器绘制后同步外部系统的 Hook；依赖数组列明用到的变量，禁写 `async` 回调 |
| 陈旧闭包（Stale Closure） | 回调出生时锁死旧渲染帧快照，因依赖漏报导致永远读着过期旧值的隐蔽陷阱 |
| 清理函数、组件卸载、内存泄漏与幂等（Cleanup Function / Unmount / Memory Leak / Idempotency） | `useEffect` 返回的收尾函数在重同步前和卸载时注销资源防泄漏；跑 1 遍和跑 2 遍结果一致称幂等 |
| 浏览器事件监听与退订（`window.addEventListener` / `removeEventListener` / `{ once: true }`） | 订阅与注销全局浏览器事件的标准 API，退订必须传同一函数引用 |
| 竞态条件（Race Condition） | 多请求并发时早发出的慢请求后到达，把新请求结果覆盖掉的异步时序错乱 Bug |
| 防抖、单次与循环定时器清除（Debounce / `clearTimeout` / `setInterval` / `clearInterval`） | 高频输入等停顿再发请求并用 `clearTimeout` 消抖；循环定时器 `setInterval` 必配 `clearInterval` 停表 |
| 中止控制器、中止信号与网络请求（`AbortController` / `AbortSignal` / `fetch` / `res.ok` / `res.json()`） | 标准异步取消遥控器：调用 `.abort()` 通知 `fetch` 或自定义任务中止；`res.ok` 判 HTTP 2xx，`res.json()` 异步解 JSON |
| 自定义 Hook（Custom Hook） | 以 `use` 开头、组合官方 Hook 复用带状态同步配方的函数（各调用点状态彼此独立） |
| 引用容器（`useRef` / `RefObject`） | 改 `.current` 不触发重渲染的持久盒子（官方类型 `RefObject<T>`），常用于挂 DOM 与暂存最新回调 |
| 记忆化回调（`useCallback`） | 依赖未变时复用同一函数引用的 Hook，避免自定义 Hook 返回回调引发下游重复重绑 |
| 浏览器本地存储、跨标签事件与会话存储（`localStorage` `getItem`/`setItem`/`removeItem` / `StorageEvent` / `storageArea` / `sessionStorage` / `QuotaExceededError`） | 同域名刷新不丢失的字符串键值存储、跨标签同步事件（用 `storageArea` 过滤 `sessionStorage`）与空间满异常 |
| 键盘事件、事件目标、修饰键与焦点控制（`KeyboardEvent` / `EventTarget` / `HTMLElement` / `tagName` / `ctrlKey`/`metaKey`/`altKey` / `preventDefault` / `isComposing` / `activeElement` / `.focus()` / `.blur()` / `isContentEditable` / `<kbd>`） | 识别按键、过滤输入元素与系统修饰键、拦截默认行为与中文拼字态，以及操控元素焦点的浏览器标准工具集 |
| 提交阶段、浏览器绘制与严格整数/`void` 表达式（Commit Phase / Browser Paint / `Number.isInteger` / `void` / `.splice`） | React 写真实 DOM 称提交，随后浏览器画像素后异步跑 Effect；`Number.isInteger` 判整数，`void` 显式丢弃返回值 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：专项围剿 AI `useEffect` 滥用）

在真实企业 Code Review 里，**AI 生成代码最泛滥的头号“精致垃圾”就是乱写 `useEffect`**——它几乎本能地把派生状态、点击联动和裸奔 `JSON.parse() as T` 塞进一堆互相缠绕的 `useEffect` 里。从今天起，每当让 AI 帮你写 React 组件或自定义 Hook，请务必套用下面这条 **“AI `useEffect` 专项审查 5 连问 Prompt”**：

- **推荐这样用 AI（绿灯行为 · 审查 Prompt 模板）**：
  > “请扮演挑剔的资深 React 19 + TypeScript 架构师，严格审查下面这段代码中的每一个 `useEffect` 与自定义 Hook：`[贴出代码]`。请按 5 条清单逐项打分并指出具体行号：① 是否存在把可直接渲染期计算的派生状态或用户事件逻辑误塞进 `useEffect` 的滥用？② 是否存在依赖数组漏报引发的陈旧闭包，或把内联对象/函数塞进依赖引发反复拆装？③ 每一个监听器、定时器或异步请求是否都配有对称清理函数（含 `AbortController` / `cancelled` 防竞态覆盖）？④ 对 `localStorage` 或 `fetch` 等外部边界是否用 `unknown` + 运行时守卫和 `try...catch` 兜底，而无 `as` 裸奔？⑤ 若可抽离为泛型自定义 Hook，请先给出函数类型签名让我确认，再实现代码与 Vitest 清理单测。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 遇到 `useEffect` 频繁执行或陈旧值时，盲听 AI “把依赖数组删空改成 `[]`”或“关掉 `<StrictMode>` 就不跑两次了”；
  - ❌ 直接照抄 AI 给的 `JSON.parse(localStorage.getItem(k)!) as MyState`（既用非空断言 `!` 又裸奔 `as` 强转）；
  - ❌ 放任 AI 在异步 `useEffect` 里写 `if (!res.ok) return;` 或空 `catch {}` 把真实网络报错静默吞掉；
  - ❌ 接受 AI 写出只测 `expect(() => dispatchEvent(...)).not.toThrow()` 的“永真清理测试”——一定要用计数器或真实可观测行为验证卸载后监听器确实停跑！

### 下节预告
现在的 `HabitFlow` 看板已经不仅能实时打卡筛选，还能自动存进浏览器本地存储、跨标签同步，甚至按 `/` 和 `Esc` 像专业效率软件一样盲操！但你打开 `src/App.tsx` 往下一扫，会发现随着功能越做越多，统计卡片、筛选栏、习惯卡片以及马上要新增的“创建/编辑弹窗”如果全都堆在一起层层往下传 Props，组件很快会变得臃肿且难以复用。

下一课 **`L15`：企业级组件架构：泛型组件、组合模式与 Context 边界**，我们将学习如何用 `children` 组合模式替代臃肿的配置项、手写强类型泛型表格组件 `DataTable<T>`、摸清 React `Context` 跨层级传递的性能边界，并把 `P2` 抽离出一套整洁的企业级通用 UI 原语组件库！下节课见！
