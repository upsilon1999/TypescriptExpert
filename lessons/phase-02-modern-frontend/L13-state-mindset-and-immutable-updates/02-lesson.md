# `L13`：状态心智模型与不可变更新：`useState` 与 `useReducer`

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L04](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)、[L06](../../phase-01-ts-core/L06-functions-contracts-and-immutability/02-lesson.md)、[L07](../../phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)、[L12](../L12-browser-and-react-first-principles/02-lesson.md) | **关联 Demo**：`demos/L13-D01-usestate-snapshot-and-immutability`、`demos/L13-D02-typed-usereducer-and-derived-state` | **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用**渲染快照**与**自动批处理**心智，准确解释为什么调用 `setCount(count + 1)` 后立刻 `console.log(count)` 打印的仍是旧值，并用函数式更新器 `setCount(prev => prev + 1)` 修复连续更新丢失问题。
- [ ] 说清 React 为什么要求对象和数组状态必须做**不可变更新**（基于 `Object.is` 引用相等性检查），并结合 TypeScript `readonly` 在编译期拦截原地 `.push()` 等隐蔽静默失效 Bug。
- [ ] 识别并消灭组件里“把能算出来的筛选结果/统计数重复塞进 `useState`”的**冗余状态反模式**，掌握渲染期纯函数**派生状态**与**状态提升**架构。
- [ ] 运用 `L07` 的**可辨识联合 + `assertNever`** 编写强类型 `useReducer`，并将其落地到 `projects/p2-habit-dashboard-web`，让 HabitFlow 看板真正支持实时点击打卡、暂停恢复与多维筛选。

### 课前 1 分钟环境检查
在仓库根目录打开终端，确认前序 `L12` 与 `P2` 工程处于正常健康状态：

```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课 `L12` 我们搭出了漂亮的 `HabitFlow` 看板，但它目前只是一张“静态海报”——用户点击卡片不能打卡，也不能按分类筛选。

假如你今天第一次尝试给 React 组件加上点击计数功能，最直觉的写法可能是这样的：

```tsx
function BrokenCounter() {
  let count = 0; // ❌ 普通局部变量

  function handleClick() {
    count = count + 1;
    console.log("现在的 count 是：", count);
  }

  return <button type="button" onClick={handleClick}>当前计数：{count}</button>;
}
```

你兴冲冲地连点 3 下按钮，发现控制台明明打印了 `1`、`2`、`3`，可网页上的按钮文字却死活停在 `当前计数：0` 纹丝不动！

后来你听前辈说：“在 React 里要用 `useState`！”于是你兴冲冲改成了 `useState`，并在一次点击里写了连加两次：

```tsx
setCount(count + 1);
setCount(count + 1);
console.log("加完之后：", count);
```

结果更让你怀疑人生的事情发生了：**控制台打印出来居然还是 `0`，页面上也只加了 `1` 而不是 `2`！** 等你接着尝试给数组状态做 `tags.push("新标签"); setTags(tags);` 时，页面又一次纹丝不动！

如果没建立正确的 **React 状态心智模型**，这三个“灵异现象”会让 90% 的前端新手反复抓狂。今天这节课，我们就把 React 状态的底层运行规则彻底拆成大白话，让你再也不会被它绊倒！

---

## 3. 核心概念精讲

### 3.1 为什么普通 `let` 留不住界面变化？认识 `useState` 与 Hook 规则

先回答开篇第一个谜题：为什么 `let count = 0` 改完之后画面不动？

原因只有两条：
1. **改普通局部变量不会通知 React 重画页面**：React 根本不知道你偷偷改了一个函数内部的 `let` 变量；
2. **就算将来父组件触发重新执行 `BrokenCounter()`**，函数从头跑一遍，`let count = 0` 会被再次归零，上次存的数字瞬间蒸发！

就像每次点单都拿出一张全新空白点单纸，上面写的临时草稿用完就扔，根本留不到下一轮。React 为此提供了专门记住跨渲染数据的工具——**`useState`**。

> **新术语解释**：
> - **组件状态（Component State）**——组件在多次渲染之间能够持久记住、且一旦更新就会自动通知 React 重绘界面的内部动态数据。好比餐厅后厨贴在墙上的“今日剩余份数翻牌器”，翻动它不仅能记住新数字，还会同步刷新前台显示。
> - **React 钩子函数（React Hook）与 Hook 调用规则（Rules of Hooks）**——以 `use` 开头（如 `useState`、`useReducer`）、专门用来给函数组件挂接状态等能力的官方内置函数。必须严格遵守两条铁律：**① 只能在 React 函数组件（或自定义 Hook）的最顶层调用；② 严禁放进 `if` 条件、循环或嵌套普通函数里调用**。
> - **`useState` 与状态设置函数（State Setter）**——声明单个组件状态的 Hook，写法为 `const [count, setCount] = useState<number>(0)`（用 `L10` 学过的数组解构一口气拿到二元组）：第 1 项 `count` 是当前状态值，第 2 项 `setCount` 是**状态设置函数**，调用它即可预约下一次界面更新。
> - **事件处理器（Event Handler）与合成事件（Synthetic Event）**——绑定在 JSX 标签上响应用户操作的回调函数（如点击用 `onClick={handleClick}`、输入框变化用 `onChange={(event) => ...}`）；React 会把不同浏览器的原生事件包装成统一规格的**合成事件对象**（`event`）传给你的回调，其中输入框的最新文字放在 `event.target.value` 里。另外，JSX 里的 `<button>` 建议始终显式写上 `type="button"`（HTML 规定 `<button>` 若不写 `type`，放在表单里默认是触发整页提交的 `submit`，显式标明 `type="button"` 是企业级防呆好习惯）。

> **生活化类比（Hook 槽位）**：把 React 后台给每个组件配发的状态记忆想象成**一排按序号编好号的寄存柜（第 0 格、第 1 格、第 2 格）**。函数组件每次重新执行时，React 不靠变量名找数据，而是严格按调用顺序逐格打开——第 1 个 `useState` 取第 0 格，第 2 个 `useState` 取第 1 格。
> **类比边界提醒**：React 底层在 **Fiber 节点（Fiber，React 内部用来追踪每个组件实例当前状态与渲染进度的工作节点对象，详见第 5 节）** 上实际上是用 **单向链表（Linked List，每个节点顺着指针首尾相连排成一串的数据结构）** 把各个 Hook 节点串联起来的（而不是普通数组下标），但“每次渲染必须以完全相同的顶层顺序调用每一个 Hook”这一结果 100% 相同——一旦把某个 `useState` 塞进 `if` 里时有时无，后面所有槽位就会全员错位崩溃！

---

### 3.2 渲染快照、自动批处理与函数式更新器（揭开 `setCount` 最大的反直觉真相）

现在拆解开篇第二个谜题：为什么写了 `setCount(count + 1); setCount(count + 1); console.log(count);`，控制台打印 `0`，最后画面也只变成 `1`？

> **新术语解释**：
> - **重渲染（Re-render）与渲染快照（Render Snapshot）**——调用状态设置函数后，React 再次执行组件函数算出新虚拟 DOM 图纸并局部更新真实 DOM 的过程叫**重渲染**。每一次渲染执行时的所有 `const` 状态、Props 和事件函数，都是属于**这一帧定格不变的渲染快照**。
> - **闭包（Closure）**——函数（例如组件里的 `handleClick`）在“出生”那一刻，会像背着随身背包一样，自动打包记住它外层作用域里那一帧的变量快照（如 `count = 0`）。就算组件函数当时已经返回了，稍后用户点击按钮执行 `handleClick` 时，它打开背包看到的仍是出生那一帧的 `0`。（`L14` 将进一步深挖异步场景下的闭包陷阱。）
> - **自动批处理（Automatic Batching）与更新队列（Update Queue）**——在同一个事件回调里多次调用 `setState`，React 不会傻傻地每调用一次就立刻重画一次页面，而是先把这些预约工单依次放进**更新队列**，等整个事件函数执行完毕，一次性按顺序结算队列并只触发 **1 次重渲染**。
> - **函数式更新器（Functional Updater）**——向 `setState` 传入一个回调函数，例如 `setCount((prev) => prev + 1)`。它告诉 React：“别用我这一帧死板的旧快照，请结算队列时把上一条工单算出的最新待决值 `prev` 递给我来 `+ 1`！”

> **生活化类比**：把组件的每一次渲染想象成**电影胶片的一帧定格照片**。
> - 第 1 帧照片上印着 `count = 0`，印在相纸上的数字永远不会在当前帧里自己变形；
> - `setCount(count + 1)` **不是**拿橡皮擦改第 1 帧照片，而是向剪辑师递交一张预约工单：“下一帧请帮我印成 `0 + 1 = 1`”；
> - 所以你在第 1 帧回调里紧接着 `console.log(count)`，看的当然还是第 1 帧照片上的 `0`！连续递交两张写死“请印成 `1`”的工单，第 2 帧印出来的自然还是 `1`；
> - 只有改递两张函数式更新器工单 `(prev) => prev + 1`（“请在上一张工单的结果上再加 1”），剪辑师顺着队列执行 `0 → 1 → 2`，第 2 帧才会印出 `2`！
> **类比边界提醒**：电影胶片在放映前已经全部拍好定型，而 React 的“下一帧”是在你递交工单后由引擎现场重新执行组件函数算出来的；而且如果新旧值完全相同，React 还会通过下文 `3.3` 的 `Object.is` 检查直接跳过冲印下一帧。

下面这张时序图把两种写法放进更新队列的全过程画得一清二楚：

```mermaid
sequenceDiagram
  participant User as "用户点击按钮 (当前帧 count = 0)"
  participant Handler as "事件处理器 (闭包锁死 count = 0)"
  participant Queue as "React 更新队列 (自动批处理)"
  participant Render as "下一帧重渲染"

  Note over User,Render: 场景 A：直接传值 setCount(count + 1) x 2
  User->>Handler: 触发 onClick
  Handler->>Queue: 入队工单 1：替换为 0 + 1 (= 1)
  Handler->>Queue: 入队工单 2：替换为 0 + 1 (= 1)
  Handler-->>User: 回调内 console.log(count) -> 仍是 0
  Queue->>Render: 批处理依次结算：0 -> 1 -> 1 (仅重渲染 1 次)

  Note over User,Render: 场景 B：函数式更新器 setCount(prev => prev + 1) x 2
  User->>Handler: 触发 onClick
  Handler->>Queue: 入队工单 1：函数 (prev) => prev + 1
  Handler->>Queue: 入队工单 2：函数 (prev) => prev + 1
  Handler-->>User: 回调内 console.log(count) -> 仍是 0
  Queue->>Render: 批处理依次结算：0 -> 1 -> 2 (仅重渲染 1 次)
```

---

### 3.3 不可变更新与 `Object.is` 浅比较（为什么原地 `.push()` 界面纹丝不动？）

现在拆解开篇第三个谜题：为什么 `mutableTags.push("原地偷塞"); setMutableTags(mutableTags);` 之后，屏幕完全不刷新？

> **新术语解释**：
> - **`Object.is` 比较与跳过重渲染（`Object.is` / Bailout）**——React 收到新的状态值后，会用 JavaScript 内置方法 `Object.is(旧状态, 新状态)`（在 `L11` 的 Vitest `toBe` 中曾初遇）核对两者是否相同；如果返回 `true`，React 就认为“状态压根没变”，直接**跳过本次界面更新（Bailout）**以节省性能。
> - **结构共享（Structural Sharing）**——对数组或对象做不可变更新时，我们只用展开运算符 `[...]`/`{ ... }` 替换“被修改的那一条对象及其上层容器”，数组里**没改动的其他兄弟对象直接复用原内存引用**，既触发了新引用刷新，又省内存、跑得极快。

> **生活化类比**：延续 `L04` 学过的**“储物柜门牌钥匙”**！
> React 的更新安检员追求极致效率，它绝不会把储物柜撬开挨个检查里面的每件衣服有没有变，它只做一件事——**核对旧钥匙和新钥匙是不是同一个门牌号（`Object.is(旧钥匙, 新钥匙)`）**！
> - 你顺着 `0xA1` 号钥匙往数组柜子里 `.push("原地偷塞")`，再把同一把 `0xA1` 钥匙交回给 React，安检员一看 `Object.is(0xA1, 0xA1) === true`，立刻放手跳过刷新！更可怕的是，这条脏数据已经悄悄潜伏在堆内存里，等下次毫不相干的状态触发重渲染时，它会像幽灵一样突然冒到屏幕上！
> - 只有使用不可变写法 `[...prev, "不可变新增"]` 搬进 `0xB2` 号新储物柜，交出新钥匙 `0xB2`，安检员一看 `Object.is(0xA1, 0xB2) === false`，才会立刻刷新界面！
> **类比边界提醒**：`Object.is` 对原始值（数字、字符串、布尔）比较的是值内容（且把 `NaN` 与 `NaN` 判为相等、把 `+0` 与 `-0` 判为不等）；对对象/数组才比较内存引用地址。同时，不可变更新只需浅拷贝修改路径上的容器并**结构共享**未改元素，不要盲目对整个列表做昂贵的 `structuredClone` 深拷贝。

```mermaid
flowchart LR
  subgraph BAD["反例：原地 mutableTags.push(...)"]
    K1["旧 state 钥匙: 0xA1"] --> H1["堆内存数组 0xA1<br/>['晨跑', '原地偷塞']"]
    K2["新 state 钥匙: 0xA1"] --> H1
    C1{"Object.is(0xA1, 0xA1)?"} -- "true -> 跳过刷新 (Bailout)" --> R1["屏幕仍停留在旧画面!"]
  end

  subgraph GOOD["正例：不可变 [...prev, '不可变新增']"]
    K3["旧 state 钥匙: 0xA1"] --> H2["堆内存数组 0xA1<br/>['晨跑']"]
    K4["新 state 钥匙: 0xB2"] --> H3["堆内存新数组 0xB2<br/>['晨跑', '不可变新增']"]
    C2{"Object.is(0xA1, 0xB2)?"} -- "false -> 立即重渲染" --> R2["屏幕精准同步最新画面"]
  end
```

**常用不可变更新速查表（牢记绝不调用原地修改方法：末尾追加 `.push`、末尾弹出 `.pop`、原地增删 `.splice`、原地排序 `.sort`、原地反转 `.reverse`）：**

| 操作场景 | ❌ 危险的原地修改（禁止） | ✅ 安全的不可变更新（推荐） |
| :--- | :--- | :--- |
| 数组末尾新增 | `arr.push(newItem)` | `setArr((prev) => [...prev, newItem])` |
| 数组按 ID 删除 | `arr.splice(idx, 1)` | `setArr((prev) => prev.filter((item) => item.id !== id))` |
| 数组修改其中 1 项 | `arr[i].done = true` | `setArr((prev) => prev.map((item) => item.id === id ? { ...item, done: true } : item))` |
| 对象修改 1 个字段 | `user.name = "新名字"` | `setUser((prev) => ({ ...prev, name: "新名字" }))` |
| 数组安全排序 | `arr.sort(compareFn)` | `setArr((prev) => prev.toSorted(compareFn))`（`L06` ES2023 标准） |

更重要的是：**在 TypeScript 里给状态类型标上 `readonly`（如 `useState<readonly string[]>(...)` 和 `readonly HabitItem[]`）**，编译器就会直接把 `.push()` 和属性赋值堵死在保存代码那一秒！

---

### 3.4 单一真相源：派生状态 vs 冗余状态 + 状态提升

学完 `useState` 后，新手（以及很多不严谨的 AI）最容易犯的架构级错误就是：**“页面上有几个展示数字，就建几个 `useState`”**。

> **新术语解释**：
> - **派生状态（Derived State）与冗余状态（Redundant State）**——只要某个值能由现有的 `props` 或 `state` 通过纯函数直接算出来（如筛选后的习惯列表 `filteredHabits`、今日完成率 `summary`、当前匹配数量 `matchedCount`），它就是**派生状态**，应当在组件渲染期间直接算出来；如果多建一份 `useState` 把它重复抄存一遍，就是极易失步撕裂的**冗余状态**。
> - **状态提升（Lifting State Up）与回调上行（Callback Props）**——当两个兄弟组件（例如 P2 中的“筛选工具栏 `HabitFilterBar`”和“习惯卡片列表 `HabitCard`”）需要联动同一份数据时，绝不在两个子组件里各自私存一份状态，而是把状态**提升**到它们的共同父组件 `App` 里统一保管；父组件通过只读 `Props` 把数据向下传递，子组件则通过父组件传下来的**回调函数（如 `onToggleCheckIn(id)`）向上汇报用户意图**。
> - **受控输入组件（Controlled Input）**——像搜索框 `<input value={filters.searchQuery} onChange={(e) => onSearchChange(e.target.value)} />` 这样，输入框里显示的文字完全由 React 状态通过 `value` 统一掌控、用户每次敲字都通过 `onChange` 通知状态更新的写法叫受控输入。好处是点击“重置筛选”把状态清空成 `""` 时，输入框里的文字也会自动清零，绝不会不同步！

> **生活化类比**：把组件状态当成 **Excel 表格**。`habits` 和 `filters` 是你亲手录入的“源数据单元格”，而 `filteredHabits` 和 `completionRatePercent` 应该是写着 `=COUNTIF(...)` 的**自动公式格**——源数据一改，公式格自动重算，永远不可能算错！冗余 `useState` 就像不用公式、而在旁边另一张小黑板上手动抄写总数，只要有一个按钮忘了同步擦改小黑板，报表就撕裂了。
> **类比边界提醒**：如果未来遇到包含数万条记录的复杂聚合计算，每次渲染都重算确实会耗费性能，届时会在 `L37` 引入 `useMemo` 缓存计算结果；但对于常规几十到几千条数据的界面，渲染期直接纯函数派生的耗时不到 `0.1ms`，**“零状态撕裂”永远优先于过早优化**。

---

### 3.5 当动作变多时升级为强类型 `useReducer`（以及何时该用 `useState`）

在 P2 习惯看板里，用户既可以点击卡片“打卡/撤销打卡”“暂停/恢复”，又可以在筛选栏“切换分类”“切换状态”“输入搜索词”“一键重置筛选”。如果把这些逻辑全散落在 5 个 `useState` 和一堆事件函数里，父组件很快就会变成一团乱麻，而且很难脱离浏览器单独做单元测试！

此时，React 的另一把瑞士军刀 **`useReducer`** 闪亮登场——它和我们在 `L07` 亲手写过的“可辨识联合命令分发器 + `assertNever`”是天作之合！

> **新术语解释**：
> - **`useReducer`、状态归约器（Reducer）、动作（Action）与派发函数（`dispatch`）**——`useReducer(reducer, initialState)` 是用来集中管理复杂状态流转的 Hook，返回 `[当前状态, dispatch]`。组件交互时不再自己手写一堆修改逻辑，只需调用 `dispatch(action)` 递交一张标明 `type` 的**动作指令单（Action）**；React 会自动把 `(旧状态, action)` 交给纯函数 **Reducer**，由它集中算出并返回一份全新状态快照。
> - **惰性初始化（Lazy Initialization）**——向 `useState(() => computeInit())` 传函数，或向 `useReducer(reducer, initialArg, initFn)` 传第 3 个初始化工厂函数，确保构造初始状态的逻辑**只在组件首次挂载时执行 1 次**，后续每次重渲染都不会重复白干活。

> **生活化类比**：
> - **`useState`** 像工位上的**个人便利贴**——记录一个弹窗开没开（`isOpen`）、当前选中的页签（`activeTab`），随手改最轻便；
> - **`useReducer`** 像餐厅**“前台只填标准点单票据（`Action`），后厨按固定菜谱手册（`Reducer` 纯函数）统一出餐”**——前台（UI 组件）只管 `dispatch({ type: "TOGGLE_CHECK_IN", habitId })` 描述“发生了什么事”，所有复杂的业务规则（暂停中禁止打卡、撤销打卡防负数）全部收口在纯函数 `habitBoardReducer` 里，既能用 `assertNever` 编译期防漏写分支，又能直接用 Vitest 脱离浏览器做毫秒级单元测试！
> **类比边界提醒**：千万不要走向“学了 `useReducer` 就把所有 `useState` 都替换掉”的极端！简单独立值（如单个开关、单个输入框）用 `useState` 最清晰；只有当**同一份状态存在多种联动业务动作、复杂不变量规则，或需要把状态迁移逻辑抽离成独立纯函数测试**时，才升级为 `useReducer`。

下面这张图完整展示了 `L13` 中 P2 看板的**单向数据流 + `useReducer` 交互闭环**：

```mermaid
flowchart LR
  State["App 唯一真相源<br/>useReducer(habitBoardReducer)"]
  Derive["渲染期纯函数派生<br/>summary + filteredHabits"]
  UI1["DashboardHeader & SummaryCard<br/>(只读 Props 展示)"]
  UI2["HabitFilterBar<br/>(受控输入 + 筛选按钮)"]
  UI3["HabitCard 列表<br/>(打卡 / 暂停按钮)"]
  Dispatch["回调上行: dispatch(Action)<br/>强类型可辨识联合"]
  Reducer["habitBoardReducer(state, action)<br/>纯函数 + assertNever -> 返回新快照"]

  State --> Derive
  Derive --> UI1
  Derive --> UI2
  Derive --> UI3
  UI2 -- "onCategoryChange / onSearchChange / onResetFilters" --> Dispatch
  UI3 -- "onToggleCheckIn / onTogglePause" --> Dispatch
  Dispatch --> Reducer
  Reducer -- "不可变新快照触发重渲染" --> State
```

---

## 4. 最小化独立 Demo 演练

> 为了让你不用打开浏览器、也不用被几十个 Tailwind 样式类干扰，就能在终端里亲眼见证 **100% 真实的 React 19 状态更新、批处理与 `Object.is` 跳过刷新机制**，我们准备了 2 个极简独立 Demo。

> **新术语解释（Demo 终端运行壳）**：
> - **`jsdom` 与 React `act`**——Node.js 终端默认没有浏览器的 `window` 和 `document`，**`jsdom`** 是一个专门在 Node.js 内存里模拟标准浏览器 DOM 环境的轻量工具库；而 React 官方提供的 **`act(() => { ... })`** 用来包裹挂载或点击事件，确保 React 把队列里的全部状态更新同步提交到虚拟 DOM 后再往下执行打印或断言。
> - **`globalThis`、`Reflect.set` 与 `IS_REACT_ACT_ENVIRONMENT`**——`globalThis` 是 JS 跨平台访问全局对象的标准入口；`Reflect.set(对象, 属性名, 值)` 是标准内置的强类型安全写属性方法（无需使用任何 `as` 类型强转就能把虚拟 DOM 挂到全局）；将全局开关 `IS_REACT_ACT_ENVIRONMENT` 设为 `true` 是告诉 React：“当前正处于自动化演示/测试环境，请配合 `act()` 同步提交状态且不要输出环境告警。”

### 4.1 Demo 1：`useState` 渲染快照、函数式更新与不可变更新实验室

- **所在目录**：`demos/L13-D01-usestate-snapshot-and-immutability/`
- **本 Demo 只讲透一件事**：亲手验证 React 19 `useState` 的两大反直觉机制——① 渲染快照与函数式更新器队列；② 原地 `.push()` 同引用被 `Object.is` 忽略不刷新 vs 不可变拷贝立即刷新。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run typecheck
pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

盯住实验 3 的最后两行！当你原地 `mutableTags.push("原地偷塞")` 时，`[DOM 是否刷新]` 是 **`false`**——内存明明已经脏了，屏幕却毫无反应；而当你点击另一个毫不相干的 `正例标签` 按钮触发重渲染时，之前潜伏在内存里的 `"原地偷塞"` 居然幽灵般地一起蹦上了屏幕！这就是线上最让人头疼的“诡异延迟串改 Bug”的真凶！

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L13-D01-usestate-snapshot-and-immutability/src/index.tsx`（完整 114 行）：

```tsx
// demos/L13-D01-usestate-snapshot-and-immutability/src/index.tsx（完整 114 行）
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
```

- **第 6–9 行**：在 Node.js 终端启动轻量 `JSDOM` 虚拟页面，并通过 `Reflect.set` 把 `window`、`document` 和 `IS_REACT_ACT_ENVIRONMENT` 挂到 `globalThis`，全程零 `as` 强转、零 `any`。
- **第 12–16 行**：注意所有 3 个 `useState` 都规规矩矩写在组件函数最顶层，绝不放进 `if` 里；且第 16 行专门给正例状态加上 `readonly string[]` 编译期护盾。
- **第 18–30 行**：两段代码唯一的差别在于传给 `setCount` 的是“当前帧写死的值 `count + 1`”还是“队列回调函数 `(prev) => prev + 1`”。注意无论哪一种，回调里立刻 `console.log(count)` 打印的都是当前帧快照！
- **第 32–42 行**：`handleMutateInPlace` 原地 `.push()` 传回旧引用触发 `Object.is` 跳过刷新；`handleImmutableAdd` 用 `[...prev, "不可变新增"]` 返回新数组引用立即触发重渲染。
- **第 65–77 行**：`clickButton` 用 `act()` 包裹按钮点击确保同步提交更新；`readScreen` 通过 DOM 元素的 `textContent` 属性（读取节点内纯文本内容，配合 `?.` 可选链防空与 `?? ""` 兜底）实时核对屏幕真实显示。
- **第 111–114 行**：实验结束主动调用 `root.unmount()` 与 `dom.window.close()` 卸载组件并释放虚拟浏览器资源，保持严谨的工程收尾习惯。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（逻辑反直觉验证）：把函数式更新器改回直接传快照值**
1. 打开 `demos/L13-D01-usestate-snapshot-and-immutability/src/index.tsx`，找到第 `27–28` 行：
   ```tsx
   setCount((prev) => prev + 1);
   setCount((prev) => prev + 1);
   ```
2. 把这两行临时改成：
   ```tsx
   setCount(count + 1);
   setCount(count + 1);
   ```
3. 重新运行 Demo：
   ```powershell
   pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run start
   ```
4. **你会看到的真实输出变化**：
   ```text
   === 实验 2：函数式更新器（连续两次 setCount(prev => prev + 1)）===
     [回调内立刻读取] count 仍是当前帧快照：1
     [更新后 DOM] count=2 | 反例标签=[晨跑] | 正例标签=[晨跑]
   ```
   （顺带一提：因为实验 2 结束后 `count` 停在了 `2`，紧随其后打印的实验 3 画面里 `count` 也会联动显示为 `2`，这是完全正常的连贯状态。）
5. **人话翻译与底层启示**：因为当前帧里 `count` 被闭包锁死在 `1`，两行 `setCount(count + 1)` 都只是往队列里塞了“请设为 `2`”，所以最终从 `1` 只涨到 `2` 而不是 `3`！凡是新状态依赖前一次最新状态时，请养成无条件使用函数式更新器 `(prev) => ...` 的肌肉记忆。
6. **实验收尾**：改回 `(prev) => prev + 1`，再跑一次 `start` 确认恢复 `count=3`。

**实验 2（编译期 `readonly` 拦截）：尝试对 `readonly string[]` 调用 `.push()`**
1. 打开 `demos/L13-D01-usestate-snapshot-and-immutability/src/index.tsx`，在第 `41` 行 `setSafeTags(...)` 上方临时插入一行：
   ```tsx
   safeTags.push("强行原地修改");
   ```
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l13-d01-usestate-snapshot-and-immutability run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(41,14): error TS2339: Property 'push' does not exist on type 'readonly string[]'.
   ```
4. **人话翻译与底层启示**：TypeScript 直接把原本极其隐蔽的“React 不刷新 + 脏数据潜伏”运行时灾难，转化成了保存代码瞬间就能看到的 `TS2339` 编译期红线！
5. **实验收尾**：删除临时插入的那一行，再跑一次 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：强类型 `useReducer`（可辨识联合）与派生状态实验室

- **所在目录**：`demos/L13-D02-typed-usereducer-and-derived-state/`
- **本 Demo 只讲透一件事**：把 `L07` 的可辨识联合 + `assertNever` 装进 React 19 `useReducer`，并直观对比“冗余 `useState` 忘记同步引发撕裂”与“渲染期派生状态永远一致”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck
pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：强类型 useReducer + assertNever 状态流转（纯函数派生列表）===
  [初始] 分类=all | 仅看未完成=false | 匹配=3项 [晨跑 30 分钟 / 精读 TS 手册 / 手写 useReducer]
  [派发 SET_CATEGORY("learning")] 分类=learning | 仅看未完成=false | 匹配=2项 [精读 TS 手册 / 手写 useReducer]
  [派发 TOGGLE_ONLY_PENDING]      分类=learning | 仅看未完成=true | 匹配=1项 [手写 useReducer]
  [派发 RESET]                    分类=all | 仅看未完成=false | 匹配=3项 [晨跑 30 分钟 / 精读 TS 手册 / 手写 useReducer]

=== 实验 2：冗余 useState 缓存计数（撕裂反例）vs 渲染期派生状态（正例）===
  [新增前] 真实列表=[晨跑, 精读 TS] | 冗余 useState 计数=2 | 派生计数=2
  [新增后] 真实列表=[晨跑, 精读 TS, 正念呼吸] | 冗余 useState 计数=2 | 派生计数=3
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L13-D02-typed-usereducer-and-derived-state/src/index.tsx`（完整 120 行）：

```tsx
// demos/L13-D02-typed-usereducer-and-derived-state/src/index.tsx（完整 120 行）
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
```

- **第 25–28 行**：用 `type` 判别字段定义可辨识联合 `FilterAction`，每一个合法业务动作带什么参数（载荷）都锁死在类型里。
- **第 41–52 行**：`filterReducer` 是完全不依赖浏览器和 React 的纯函数！每个 `case` 返回全新不可变对象，`default` 分支放着 `assertNever(action)` 兜底。
- **第 55–61 行**：`useReducer(filterReducer, INITIAL_FILTER)` 自动根据 `filterReducer` 签名推导出 `filter` 为 `FilterState`、`dispatch` 只接受 `FilterAction`，全程连尖括号都不用手写！紧接着直接用 `.filter()` 派生 `visibleTasks`，零冗余状态。
- **第 64–66 行与第 86–91 行**：实验 2 故意演示了真实项目里最常见的翻车——你在“恢复习惯”按钮里记得同时调了 `setRedundantCount(2)`，却在“新增习惯”按钮里忘了同步，结果列表明明有 3 项，冗余状态却还显示 `2`；而直接写 `const derivedCount = habits.length` 的派生状态永远准确无误！

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（`assertNever` 穷尽性报警）：新增 Action 却漏写 `switch` 分支**
1. 打开 `demos/L13-D02-typed-usereducer-and-derived-state/src/index.tsx`，在第 `28` 行 `FilterAction` 联合末尾临时追加一行：
   ```ts
   | { readonly type: "TOGGLE_ONLY_HIGH_PRIORITY" };
   ```
   （记得去掉原本第 28 行末尾的分号，且故意不改 `filterReducer`）
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(51,26): error TS2345: Argument of type '{ readonly type: "TOGGLE_ONLY_HIGH_PRIORITY"; }' is not assignable to parameter of type 'never'.
   ```
4. **人话翻译与底层启示**：因为 `switch` 没处理新加的 `"TOGGLE_ONLY_HIGH_PRIORITY"`，它滑落到 `default` 的 `assertNever(action)` 时立刻撞墙报错！以后团队多人协作新增业务动作，再也不怕漏改 Reducer 了。
5. **实验收尾**：删掉临时追加的分支并恢复原分号，跑一遍 `typecheck` 确认恢复全绿。

**实验 2（非法 Action 载荷拦截）：向 `dispatch` 传入未登记的分类字符串**
1. 打开 `demos/L13-D02-typed-usereducer-and-derived-state/src/index.tsx`，找到第 `77` 行：
   `onClick={() => dispatch({ type: "SET_CATEGORY", category: "learning" })}`
2. 把 `"learning"` 临时改成 `"gaming"`。
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(77,90): error TS2322: Type '"gaming"' is not assignable to type 'FilterCategory'.
   ```
5. **人话翻译与底层启示**：`dispatch` 的入参类型已经和 `FilterAction` 死死绑定，任何拼写错误或越界枚举值在按下保存那一刻就会被拦截。
6. **实验收尾**：改回 `"learning"`，再跑一次 `typecheck` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

剥开语法外壳，有 4 条 React 底层真相值得你刻进肌肉记忆：

1. **Hook 的底层其实是 Fiber 节点上的“单向链表”**：
   - 在 React 内部，每个挂载到页面上的组件实例都对应一个名为 **Fiber（纤维节点，React 用来记录组件当前状态、虚拟 DOM 与更新进度的内部数据结构）** 的 JS 对象；
   - 你的组件里每调用一次 `useState` 或 `useReducer`，React 就在该组件 Fiber 对象的 `memoizedState` 链条上按顺序挂一个节点（第 1 个 Hook → 指向第 2 个 Hook → 指向第 3 个 Hook）；
   - 这就是为什么 React 根本不知道你的变量名叫 `count` 还是 `filter`——它只认**“本轮渲染第 1 次调 Hook 拿第 1 个节点，第 2 次调 Hook 拿第 2 个节点”**。一旦把 Hook 放进 `if` 里导致某次渲染少调了第 1 个，第 2 个 Hook 就会错领第 1 个的旧数据，整条链直接雪崩！
2. **`useState` 底层本质上就是特化版的 `useReducer`**：
   - 很多人以为 `useState` 和 `useReducer` 是两套毫不相干的系统，其实在 React 源码内部，`useState` 就是内置了一个极简 `basicStateReducer(state, action)` 的 `useReducer`——当传入函数时返回 `action(state)`，当传入普通值时直接返回 `action`！
   - 这也完美解释了为什么两者在快照、更新队列、批处理和 `Object.is` 跳出机制上 100% 遵循完全相同的规则。
3. **更新队列的混合计算公式（读懂就能答对任何队列题）**：
   - React 结算同一个事件里攒下的更新队列时，从当前状态 `baseState` 出发逐条顺序计算：
     - 遇到**直接值 `x`** → 把中间结果直接覆盖为 `x`（之前队列里算出来的都会被覆盖！）；
     - 遇到**更新器函数 `fn`** → 把当前中间结果喂给 `fn(pendingState)` 得到下一个中间结果；
   - 全部结算完后，用 `Object.is(oldState, finalState)` 核对一次：若相等则跳过本次 DOM 提交，若不等则以 `finalState` 触发重渲染。
4. **渲染期间必须保持绝对纯洁（Pure Render）**：
   - 就像 `L12` 强调的 `UI = f(state)`，组件函数主体和 `reducer(state, action)` 都必须是**纯函数**——不要在组件主体里偷偷修改外部全局变量或原地改坏状态数组！这就是为什么 `<StrictMode>` 在开发模式下会故意把你的组件函数和 `reducer` 连续调用两次：纯函数调用两次结果丝毫不差，而藏了原地篡改副作用的代码会立刻露馅！

---

## 6. 实战项目集成（`projects/p2-habit-dashboard-web/`）

现在，我们把今天练透的 **`useReducer` + 可辨识联合 + 不可变更新 + 派生状态 + 状态提升** 全套落地到 P2 实战项目，让 `HabitFlow` 从 `L12` 的“静态海报”正式蜕变为**可交互习惯追踪看板**！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p2-habit-dashboard-web/package.json` | 新增 `jsdom` 与 `@types/jsdom` 开发依赖，支持 Vitest 运行真实 DOM 点击交互测试（不引入平行测试框架） |
| `新增` | `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` | 核心状态机模块：定义 `HabitBoardState`/`HabitBoardAction`、`createInitialBoardState`、`habitBoardReducer`（含 `assertNever`）、`selectFilteredHabits` 与 `hasActiveFilters` |
| `新增` | `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx` | 多维筛选工具栏：分类按钮组、状态按钮组、受控关键词搜索框、当前匹配计数与“重置筛选”按钮 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` | 接入 `onToggleCheckIn` 与 `onTogglePause` 回调 Props，新增“今日打卡 / 撤销今日打卡”与“暂停 / 恢复追踪”按钮（暂停态禁用打卡） |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 更新阶段标语为 `Phase 2 · P2 交互式状态看板（L13）` |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` | 用 `useReducer` 惰性初始化统一接管习惯与筛选状态；渲染期纯函数派生 `summary` 与 `filteredHabits`；区分“无习惯”与“筛选无匹配（含一键重置）”双空状态 |
| `新增` | `projects/p2-habit-dashboard-web/src/state/habit-reducer.test.ts` | 6 条 Vitest AAA 单元测试，全覆盖打卡/撤销防负、暂停拦截、暂停恢复一致性、多维组合筛选与原状态零污染 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 保留全部 8 条 `L12` 回归用例，新增 3 条基于 `jsdom` + `createRoot` + `act` 的真实点击与搜索框交互测试 |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 更新进度、目录树并勾选 `L13` |

### 关键实现步骤与代码解析

#### 第 1 步：把状态流转与多维筛选沉淀到纯函数层 `src/state/habit-reducer.ts`

之所以专门新建 `src/state/` 目录而不是把 150 行逻辑塞进 `App.tsx`，是遵循中大型前端项目的**“视图与状态逻辑分层”**规范：纯 TS 文件零 React/DOM 依赖，任何业务规则一眼看透且毫秒级可测。

我们按逻辑分段拆解 `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts`（完整 196 行）：

**第一段（第 1–59 行）：状态契约、可辨识联合 `Action`、惰性初始化工厂与激活判断**

```ts
// projects/p2-habit-dashboard-web/src/state/habit-reducer.ts（第 1–59 行）
import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";

export type HabitFilterCategory = "all" | HabitCategory;
export type HabitFilterStatus = "all" | HabitStatus;

export interface HabitFilterState {
  readonly category: HabitFilterCategory;
  readonly status: HabitFilterStatus;
  readonly searchQuery: string;
}

export interface HabitBoardState {
  readonly habits: readonly HabitItem[];
  readonly filters: HabitFilterState;
}

export type HabitBoardAction =
  | { readonly type: "TOGGLE_CHECK_IN"; readonly habitId: string }
  | { readonly type: "TOGGLE_PAUSE"; readonly habitId: string }
  | {
      readonly type: "SET_CATEGORY_FILTER";
      readonly category: HabitFilterCategory;
    }
  | { readonly type: "SET_STATUS_FILTER"; readonly status: HabitFilterStatus }
  | { readonly type: "SET_SEARCH_QUERY"; readonly query: string }
  | { readonly type: "RESET_FILTERS" };

export const DEFAULT_HABIT_FILTERS: HabitFilterState = {
  category: "all",
  status: "all",
  searchQuery: "",
};

/**
 * 惰性初始化工厂：配合 useReducer 第 3 参数使用，仅在组件首次挂载时构造初始状态快照。
 */
export function createInitialBoardState(
  initialHabits: readonly HabitItem[],
): HabitBoardState {
  return {
    habits: [...initialHabits],
    filters: DEFAULT_HABIT_FILTERS,
  };
}

function assertNever(value: never): never {
  throw new Error(`未处理的 HabitBoardAction 类型：${JSON.stringify(value)}`);
}

/**
 * 纯函数判断当前是否处于任意筛选激活态（用于控制“重置筛选”按钮与空结果提示）。
 */
export function hasActiveFilters(filters: HabitFilterState): boolean {
  return (
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.searchQuery.trim().length > 0
  );
}
```

**第二段（第 61–196 行）：不可变 `habitBoardReducer` 与纯函数派生选择器 `selectFilteredHabits`**

```ts
// projects/p2-habit-dashboard-web/src/state/habit-reducer.ts（第 61–196 行）
/**
 * 强类型状态归约器（Reducer）：
 * 1. 严格不可变更新，绝不原地修改旧数组或旧习惯对象；
 * 2. 严守 L12 约定：暂停中的习惯拒绝打卡操作，恢复暂停时保留原今日完成态。
 */
export function habitBoardReducer(
  state: HabitBoardState,
  action: HabitBoardAction,
): HabitBoardState {
  switch (action.type) {
    case "TOGGLE_CHECK_IN": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined || target.status === "paused") {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        if (item.completedToday) {
          return {
            ...item,
            completedToday: false,
            status: "active" as const,
            streakDays: Math.max(0, item.streakDays - 1),
            completedDaysThisWeek: Math.max(0, item.completedDaysThisWeek - 1),
          };
        }
        return {
          ...item,
          completedToday: true,
          status: "completed" as const,
          streakDays: item.streakDays + 1,
          completedDaysThisWeek: item.completedDaysThisWeek + 1,
        };
      });

      return { ...state, habits: nextHabits };
    }

    case "TOGGLE_PAUSE": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined) {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        if (item.status === "paused") {
          return {
            ...item,
            status: item.completedToday
              ? ("completed" as const)
              : ("active" as const),
          };
        }
        return {
          ...item,
          status: "paused" as const,
        };
      });

      return { ...state, habits: nextHabits };
    }

    case "SET_CATEGORY_FILTER": {
      if (state.filters.category === action.category) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, category: action.category },
      };
    }

    case "SET_STATUS_FILTER": {
      if (state.filters.status === action.status) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, status: action.status },
      };
    }

    case "SET_SEARCH_QUERY": {
      if (state.filters.searchQuery === action.query) {
        return state;
      }
      return {
        ...state,
        filters: { ...state.filters, searchQuery: action.query },
      };
    }

    case "RESET_FILTERS": {
      if (!hasActiveFilters(state.filters) && state.filters.searchQuery === "") {
        return state;
      }
      return {
        ...state,
        filters: DEFAULT_HABIT_FILTERS,
      };
    }

    default:
      return assertNever(action);
  }
}

/**
 * 纯函数派生选择器：在渲染期间直接根据唯一习惯快照与筛选条件算出可见列表，
 * 杜绝额外维护一份 filteredHabits 的冗余 useState。
 */
export function selectFilteredHabits(
  habits: readonly HabitItem[],
  filters: HabitFilterState,
): readonly HabitItem[] {
  const normalizedQuery = filters.searchQuery.trim().toLowerCase();

  return habits.filter((item) => {
    const matchesCategory =
      filters.category === "all" || item.category === filters.category;
    const matchesStatus =
      filters.status === "all" || item.status === filters.status;
    const matchesQuery =
      normalizedQuery.length === 0 ||
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery);

    return matchesCategory && matchesStatus && matchesQuery;
  });
}
```

注意这 4 处企业级细节：
- **不变量双保险**：不仅 UI 层会禁用暂停习惯的打卡按钮，Reducer 内部第 73 行也显式拦截 `target === undefined || target.status === "paused"` 并直接返回原 `state` 引用（触发 React `Object.is` 跳过重渲染）！
- **防负数兜底**：撤销今日打卡时用 `Math.max(0, item.streakDays - 1)` 防止极端边界数据出现 `-1 天`。
- **暂停/恢复不丢进度**：暂停已完成习惯只把 `status` 改为 `"paused"`，保留 `completedToday`；恢复时再根据 `item.completedToday` 精准还原为 `"completed"` 或 `"active"`，与 `L12` 的 `paused` 优先约定 100% 严丝合缝！
- **搜索体验优化**：第 182 行先对搜索词做 `.trim()`（去掉首尾空格）和 `.toLowerCase()`（统一转小写），再用 `.includes()`（检查字符串是否包含某段子文字）同时匹配标题与说明，大小写输入 `"typescript"` 或 `"TypeScript"` 都能稳稳搜中！

#### 第 2 步：受控筛选工具栏 `HabitFilterBar.tsx` 与交互卡片 `HabitCard.tsx`

先看新增的 `projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx`（完整 138 行），它不私存任何状态，完全遵循**“Props 向下、回调上行”**的状态提升原则：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFilterBar.tsx（完整 138 行）
import type {
  HabitFilterCategory,
  HabitFilterState,
  HabitFilterStatus,
} from "../state/habit-reducer";
import { HABIT_CATEGORY_LABELS, HABIT_STATUS_LABELS } from "../types/habit";

export interface HabitFilterBarProps {
  readonly filters: HabitFilterState;
  readonly matchedCount: number;
  readonly totalCount: number;
  readonly hasActiveFilter: boolean;
  readonly onCategoryChange: (category: HabitFilterCategory) => void;
  readonly onStatusChange: (status: HabitFilterStatus) => void;
  readonly onSearchChange: (query: string) => void;
  readonly onResetFilters: () => void;
}

const CATEGORY_OPTIONS: readonly {
  readonly value: HabitFilterCategory;
  readonly label: string;
}[] = [
  { value: "all", label: "全部分类" },
  { value: "health", label: HABIT_CATEGORY_LABELS.health },
  { value: "learning", label: HABIT_CATEGORY_LABELS.learning },
  { value: "focus", label: HABIT_CATEGORY_LABELS.focus },
  { value: "mindfulness", label: HABIT_CATEGORY_LABELS.mindfulness },
];

const STATUS_OPTIONS: readonly {
  readonly value: HabitFilterStatus;
  readonly label: string;
}[] = [
  { value: "all", label: "全部状态" },
  { value: "active", label: HABIT_STATUS_LABELS.active },
  { value: "completed", label: HABIT_STATUS_LABELS.completed },
  { value: "paused", label: HABIT_STATUS_LABELS.paused },
];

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
            id="habit-search-input"
            type="search"
            value={filters.searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="输入习惯标题或说明（如：TypeScript、晨跑）"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-xs text-slate-500" data-filter-summary="true">
            当前显示 {matchedCount} / {totalCount} 项
          </span>
          <button
            type="button"
            data-action="reset-filters"
            disabled={!hasActiveFilter}
            onClick={onResetFilters}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            重置筛选
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按分类筛选">
          <span className="mr-1 text-xs font-medium text-slate-500">分类：</span>
          {CATEGORY_OPTIONS.map((option) => {
            const isSelected = filters.category === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-filter-category={option.value}
                aria-pressed={isSelected}
                onClick={() => onCategoryChange(option.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  isSelected
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按状态筛选">
          <span className="mr-1 text-xs font-medium text-slate-500">状态：</span>
          {STATUS_OPTIONS.map((option) => {
            const isSelected = filters.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-filter-status={option.value}
                aria-pressed={isSelected}
                onClick={() => onStatusChange(option.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  isSelected
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
```

- 注意 `<label htmlFor="habit-search-input">`（沿用 `L12` 提到的 JSX 约定：因 `for` 是 JS 保留字，表单标签绑定对应 `id` 输入框时写 `htmlFor`，点文字标签即可自动把光标聚焦到输入框）、按钮上的 `aria-pressed={isSelected}`（无障碍语义属性，标明该切换按钮当前是否处于“按下选中”态）和 `disabled={!hasActiveFilter}`（HTML 原生禁用属性，没有激活任何筛选条件时按钮自动置灰不可点击）。
- 同样在 `src/components/HabitCard.tsx`（完整 150 行）中，我们给 `HabitCardProps` 增加了两个可选回调函数 `onToggleCheckIn?: (habitId: string) => void` 和 `onTogglePause?: (habitId: string) => void`，并在卡片底部加入了两枚交互按钮（当 `isPaused` 为真时禁用打卡按钮并显示 `"暂停中不可打卡"`）：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitCard.tsx（第 117–146 行增量按钮区）
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            data-action="toggle-check-in"
            disabled={isPaused || onToggleCheckIn === undefined}
            aria-pressed={isCheckedInToday}
            onClick={() => onToggleCheckIn?.(habit.id)}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
              isCheckedInToday
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            {isPaused
              ? "暂停中不可打卡"
              : habit.completedToday
                ? "撤销今日打卡"
                : "今日打卡"}
          </button>

          <button
            type="button"
            data-action="toggle-pause"
            disabled={onTogglePause === undefined}
            onClick={() => onTogglePause?.(habit.id)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPaused ? "恢复追踪" : "暂停"}
          </button>
        </div>
```

#### 第 3 步：在根组件 `src/App.tsx` 接入 `useReducer` 与派生状态

打开 `projects/p2-habit-dashboard-web/src/App.tsx`（完整 154 行）：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（完整 154 行）
import { useReducer } from "react";
import { DashboardHeader } from "./components/DashboardHeader";
import { HabitCard } from "./components/HabitCard";
import { HabitFilterBar } from "./components/HabitFilterBar";
import { SummaryCard } from "./components/SummaryCard";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import {
  createInitialBoardState,
  habitBoardReducer,
  hasActiveFilters,
  selectFilteredHabits,
} from "./state/habit-reducer";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
}

export function App({
  habits = INITIAL_HABITS,
  snapshotDate = SNAPSHOT_DATE,
}: AppProps) {
  const [boardState, dispatch] = useReducer(
    habitBoardReducer,
    habits,
    createInitialBoardState,
  );

  // 严格遵守“单一真相源 + 派生状态”原则：渲染期直接纯函数算出统计与筛选列表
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
        <section aria-label="核心统计概览">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              label="今日活跃完成率"
              value={`${summary.completionRatePercent}%`}
              hint={`已完成 ${summary.completedTodayCount} / ${summary.activeHabits} 项活跃习惯`}
              accent="indigo"
            />
            <SummaryCard
              label="今日已打卡"
              value={`${summary.completedTodayCount} 项`}
              hint="仅统计处于活跃状态的习惯"
              accent="emerald"
            />
            <SummaryCard
              label="最长连续坚持"
              value={`${summary.longestStreakDays} 天`}
              hint="来自当前快照中的最佳连胜记录"
              accent="amber"
            />
            <SummaryCard
              label="追踪习惯总数"
              value={`${summary.totalHabits} 项`}
              hint={`含 ${summary.totalHabits - summary.activeHabits} 项暂停中习惯`}
              accent="slate"
            />
          </div>
        </section>

        <HabitFilterBar
          filters={boardState.filters}
          matchedCount={filteredHabits.length}
          totalCount={boardState.habits.length}
          hasActiveFilter={activeFilterFlag}
          onCategoryChange={(category) =>
            dispatch({ type: "SET_CATEGORY_FILTER", category })
          }
          onStatusChange={(status) =>
            dispatch({ type: "SET_STATUS_FILTER", status })
          }
          onSearchChange={(query) =>
            dispatch({ type: "SET_SEARCH_QUERY", query })
          }
          onResetFilters={() => dispatch({ type: "RESET_FILTERS" })}
        />

        <section aria-label="习惯卡片列表">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <span className="text-xs text-slate-500">
              点击卡片按钮可实时打卡或暂停 · 数据持久化将在 L14 接入
            </span>
          </div>

          {boardState.habits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                当前还没有追踪任何习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                后续课程中，你将通过表单亲手创建并持久化属于自己的每日习惯。
              </p>
            </div>
          ) : filteredHabits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                没有符合当前筛选条件的习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                试试放宽分类、状态或关键词条件，或一键清空筛选查看全部习惯。
              </p>
              <button
                type="button"
                data-action="empty-reset-filters"
                onClick={() => dispatch({ type: "RESET_FILTERS" })}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                重置全部筛选
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredHabits.map((item) => (
                <HabitCard
                  key={item.id}
                  habit={item}
                  onToggleCheckIn={(habitId) =>
                    dispatch({ type: "TOGGLE_CHECK_IN", habitId })
                  }
                  onTogglePause={(habitId) =>
                    dispatch({ type: "TOGGLE_PAUSE", habitId })
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
```

- **看第 28–32 行**：`useReducer(habitBoardReducer, habits, createInitialBoardState)` 使用了 3 参数**惰性初始化**，只在首次挂载时调用 `createInitialBoardState(habits)`。
- **看第 34–40 行**：整个 `App` 只有这一份 `boardState`，顶部的完成率 `summary`、筛选栏的计数 `filteredHabits.length`、下方的卡片列表全部由它**实时纯函数派生**——当你点击任意一张卡片的“今日打卡”时，顶部进度徽章、4 张 KPI 统计卡、卡片连胜天数与按钮文字会在同一次渲染里 100% 步调一致！
- **看交互测试文件 `src/App.test.tsx`（326 行）与 `src/state/habit-reducer.test.ts`（194 行）**：
  - 在 `App.test.tsx` 顶部加上 Vitest 环境注释 `// @vitest-environment jsdom`（告诉 Vitest 自动为本测试文件挂载浏览器 `window`/`document` 模拟环境）；
  - 我们封装了极简泛型辅助函数 `getRequiredElement`（内部调用 `querySelector` 按 CSS 属性选择器查找按钮或输入框，找不到立即抛错而非用 `?.click()` 静默跳过测试）；
  - 在无外部组件测试库的纯 `jsdom` 环境里模拟用户往受控输入框打字时，这里藏着一个小底层知识：因为 React 19 为了追踪受控输入的值变化，会偷偷覆写该 `<input>` 实例自身的 `value` 赋值器——如果测试代码只写 `input.value = "xxx"`，React 会误以为“值本来就是 xxx，没有新变化”，从而不触发 `onChange`！所以 `setControlledInputValue` 辅助函数先用 `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set`（读取浏览器输入框原始原型上的 `value` 属性描述符与原生写入器）写入新值，再调用 `input.dispatchEvent(new Event("input", { bubbles: true }))`（向该节点手动派发一个允许向上冒泡传递的 `input` 事件）唤醒 React 的 `onChange`。你现在只需理解原理、无需死背这 6 行套路——到了 `L18` 引入 Testing Library 后，`userEvent.type(...)` 会把它浓缩成一行优雅代码！

### 项目级验收命令与实测输出

在仓库根目录依次执行：

```powershell
# 1. 类型检查 + Vitest 17 条单测（Reducer 纯函数 6 条 + App 静态与交互 11 条）
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 2. 验证 Vite 6 + Tailwind CSS v4 生产构建打包
pnpm --filter @ts-expert/p2-habit-dashboard-web run build

# 3. 本课 Demo 专项校验 + 全仓库回归校验
pnpm run verify:lesson -- L13
pnpm run verify:all
```

如果你想在真实浏览器里亲手点一点打卡按钮、体验筛选和搜索联动，运行：

```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web run dev
```

打开终端提示的 `http://localhost:5173/`，试试点击“番茄钟深度专注 2 组”的 **今日打卡**，你会立刻看到顶部的完成率从 `50%` 丝滑跳到 `75%`！（注意刷新浏览器后会回到初始快照——下一课 `L14` 我们就会用 `useEffect` + `localStorage` 给它装上持久化记忆！）

**实测验收输出（测试 + 生产构建）：**

```text
 ✓ src/state/habit-reducer.test.ts (6 tests) 3ms
 ✓ src/App.test.tsx (11 tests) 81ms

 Test Files  2 passed (2)
      Tests  17 passed (17)
```

```text
vite v6.4.6 building for production...
transforming...
✓ 36 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.48 kB │ gzip:  0.37 kB
dist/assets/index-_zUjbwD3.css   16.38 kB │ gzip:  4.15 kB
dist/assets/index-B1dLCWIY.js   238.36 kB │ gzip: 74.55 kB
✓ built in 453ms
```

> 说明：终端显示的测试和构建毫秒耗时（如 `81ms`、`453ms`）会随不同电脑硬件略有浮动，只要退出码为 `0` 且测试条数与产物模块正常即可。

---

## 7. 高频报错与踩坑 FAQ

### Q1：调用 `setCount(count + 1)` 后立刻 `console.log(count)` 打印旧值，或连写两次只加了 `1`
- **根因解析**：`count` 是当前渲染帧定格的快照常量，调用 `setCount` 只是向 React 更新队列预约下一帧的值，绝不会原地改写当前作用域里的 `count`。连续两次传 `count + 1` 读到的都是同一个旧快照。
- **一步步修复法**：
  1. 如果想在回调里用到即将更新的新值，先存入局部常量：`const nextCount = count + 1; setCount(nextCount); console.log(nextCount);`；
  2. 如果在同一事件里连续多次基于前值累加，一律改用函数式更新器：`setCount((prev) => prev + 1)`。

### Q2：给对象属性重新赋值或对数组调用 `.push()` 后执行 `setState`，页面毫无反应（或触发 `TS2339`/`TS2540`）
- **根因解析**：React 使用 `Object.is(prev, next)` 对比引用地址；原地修改后传回的还是同一把内存钥匙，`Object.is` 返回 `true` 导致跳过重渲染（同时把脏数据埋在内存里）。如果状态类型标了 `readonly`，TS 会在编译期直接报 `TS2339`（无 `.push` 方法）或 `TS2540`（只读属性不可赋值）。
- **一步步修复法**：
  1. 始终保持状态类型全量 `readonly`（如 `readonly HabitItem[]`），借编译器之力杜绝手滑；
  2. 更新数组用 `[...prev, item]`、`.filter()`、`.map()`、`.toSorted()`；更新对象用 `{ ...prev, field: newValue }`。

### Q3：在 JSX 里写成 `onClick={handleToggle(habit.id)}`，页面一打开就白屏报错 `Too many re-renders`
- **根因解析**：JSX 里的 `{ ... }` 在**渲染期间**会立刻求值。写 `onClick={handleToggle(habit.id)}` 等于在渲染画面时就**当场执行了** `handleToggle` 触发 `setState` → 触发重渲染 → 再次当场执行 `handleToggle` → 陷入无限死循环，React 立刻拉闸报错 `Too many re-renders`！
- **一步步修复法**：
  1. 需要传参的回调必须包一层箭头函数，把“函数本身”交给 `onClick` 而不是“函数调用的结果”：
     `onClick={() => handleToggle(habit.id)}`；
  2. 无参函数可以直接传函数名引用（不要带括号）：`onClick={handleReset}`。

### Q4：在 `if` 分支里调用 `useState` 报错 `Rendered more/fewer hooks`，或写 `useState([])` 后报 `TS2345: Argument of type '...' is not assignable to parameter of type 'never'`
- **根因解析**：① Hook 依赖 Fiber 链表上固定的调用顺序，放进 `if`/循环/提前 `return` 之后会打乱顺序直接崩溃；② 当你只写 `useState([])` 而不给泛型实参时，TS 看到一个空数组无法猜出元素类型，严格模式下会保守推导为 `never[]`（永远不能放任何元素的数组）。
- **一步步修复法**：
  1. 把所有 `useState`/`useReducer` 全部挪到组件函数最顶部（放在任何 `if (...) return ...` 之前）；
  2. 初始化空数组或可空状态（如 `null`）时，显式传入泛型实参：
     `const [items, setItems] = useState<readonly HabitItem[]>([]);`
     `const [selectedId, setSelectedId] = useState<string | null>(null);`

---

## 8. 阶梯式自测练习

> 请先独立思考并动手演算，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：假设当前渲染帧的 `count` 为 `10`，用户点击按钮后触发了下面 4 行连续调用。请推演：**① 回调里的 `console.log(count)` 会打印什么？② 下一次重渲染后的最终 `count` 是多少？**

```tsx
function handleClick() {
  setCount(count + 1);
  setCount((prev) => prev + 5);
  setCount(42);
  setCount((prev) => prev + 1);
  console.log(count);
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：① `console.log(count)` 打印 **`10`**；② 下一帧最终 `count` 为 **`43`**。
- **原理解析**：
  1. 当前帧快照 `count` 固定为 `10`，因此回调内立刻 `console.log(count)` 必打印 `10`；
  2. 批处理更新队列依次结算 4 条工单：
     - 工单 1（直接值 `10 + 1`）：中间值变为 `11`；
     - 工单 2（函数 `prev => prev + 5`）：`11 + 5 = 16`；
     - 工单 3（直接值 `42`）：**直接覆盖**前面的 `16`，中间值变为 `42`；
     - 工单 4（函数 `prev => prev + 1`）：`42 + 1 = 43`。
  3. 最终以 `43` 触发唯一 1 次重渲染！

</details>

**题 2**：你正在设计一个在线书店的购物车组件，涉及以下 5 项数据。请判断**哪 2 项应该放进 `state`，哪 3 项必须作为渲染期派生状态（严禁塞进 `useState`）**，并说明理由：
- A. 购物车里的商品条目数组 `cartItems`
- B. 购物车商品总件数 `totalQuantity`
- C. 用户勾选的优惠券代码 `couponCode`
- D. 折扣后的应付总金额 `finalPriceCents`
- E. 当前是否达到满 99 元包邮门槛 `isFreeShipping`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：应放进 `state` 的只有 **A（`cartItems`）和 C（`couponCode`）**；**B、D、E** 全部必须是**渲染期派生状态**！
- **原理解析**：
  - `cartItems` 和 `couponCode` 是无法从其他状态推算出来的“独立源头事实（唯一真相源）”；
  - `totalQuantity` 可由 `cartItems.reduce(...)` 算出，`finalPriceCents` 与 `isFreeShipping` 可由 `cartItems` + `couponCode` 经纯函数算出。如果把 B/D/E 也塞进 `useState`，未来增加“清空购物车”“修改件数”“换优惠券”任意入口时漏同步一处就会算出错误账单！

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段待办清单组件里藏着 **3 处会导致崩溃或静默失效的致命 Bug**（注：代码中 `.findIndex(...)` 是数组内置查找方法，返回第一个满足条件的元素下标，找不到则返回 `-1`）。请先不运行，逐一揪出并给出修复版：

```tsx
interface TodoItem {
  id: string;
  title: string;
}

function BrokenTodoList({ initialTodos }: { readonly initialTodos: readonly TodoItem[] }) {
  if (initialTodos.length === 0) {
    return <p>暂无待办</p>;
  }

  const [todos, setTodos] = useState<TodoItem[]>([...initialTodos]);

  function handleRemove(targetId: string) {
    const idx = todos.findIndex((item) => item.id === targetId);
    if (idx !== -1) {
      todos.splice(idx, 1);
      setTodos(todos);
    }
  }

  return (
    <ul>
      {todos.map((todo) => (
        <li key={todo.id}>
          {todo.title}
          <button type="button" onClick={handleRemove(todo.id)}>删除</button>
        </li>
      ))}
    </ul>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处致命 Bug**：
  1. **违反 Hook 顶层调用规则（第 7–11 行）**：`useState` 写在了 `if (initialTodos.length === 0) return ...` 之后！当 `initialTodos` 从空数组变成非空数组（或反之）时，Hook 调用次数变化，React 直接崩溃报 `Rendered more/fewer hooks`。
  2. **原地修改数组未触发刷新（第 16–17 行）**：`todos.splice(idx, 1)` 原地修改了旧数组，`setTodos(todos)` 传回同一个引用被 `Object.is` 忽略，画面纹丝不动！应使用 `setTodos((prev) => prev.filter((item) => item.id !== targetId))` 且给状态标注 `readonly TodoItem[]`。
  3. **JSX 事件里直接调用了函数（第 26 行）**：`onClick={handleRemove(todo.id)}` 会在渲染期间立刻执行删除逻辑（同时 `void` 也不匹配 `onClick` 回调类型报 `TS2322`），必须改成箭头函数 `onClick={() => handleRemove(todo.id)}`！
- **推荐修复写法**：
```tsx
interface TodoItem {
  readonly id: string;
  readonly title: string;
}

function SafeTodoList({ initialTodos }: { readonly initialTodos: readonly TodoItem[] }) {
  const [todos, setTodos] = useState<readonly TodoItem[]>(() => [...initialTodos]);

  if (todos.length === 0) {
    return <p>暂无待办</p>;
  }

  function handleRemove(targetId: string): void {
    setTodos((prev) => prev.filter((item) => item.id !== targetId));
  }

  return (
    <ul>
      {todos.map((todo) => (
        <li key={todo.id}>
          {todo.title}
          <button type="button" onClick={() => handleRemove(todo.id)}>
            删除
          </button>
        </li>
      ))}
    </ul>
  );
}
```

</details>

**题 4（成长期 AI Code Review 实战）**：假设你让 AI 帮忙写了一个“按分类筛选习惯并统计数量”的组件，它生成了下面这段代码。请扮演挑剔的前端架构师，揪出其中 **3 处典型 AI 隐患**并重写为高质量版本：

```tsx
function AiHabitFilter({ habits }: { readonly habits: readonly HabitItem[] }) {
  const [category, setCategory] = useState("all");
  const [filteredHabits, setFilteredHabits] = useState(habits);
  const [matchedCount, setMatchedCount] = useState(habits.length);

  function selectCategory(next: any) {
    setCategory(next);
    const list = next === "all" ? habits : habits.filter((h) => h.category === next);
    setFilteredHabits(list);
    setMatchedCount(list.length);
  }

  return (
    <div>
      <button onClick={() => selectCategory("health")}>健康</button>
      <p>匹配 {matchedCount} 项（当前：{category}）</p>
      <ul>{filteredHabits.map((h) => <li key={h.id}>{h.title}</li>)}</ul>
    </div>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处高危 AI 隐患**：
  1. **严重冗余状态（第 3–4 行 `filteredHabits`、`matchedCount`）**：这两个值完全可以由 `habits` 和 `category` 直接派生！不仅平白多出 2 个 `useState`，而且当父组件传入的 `habits` 更新（比如某条习惯刚刚打卡或新增）时，`filteredHabits` 仍死抱着初始化那份陈旧快照，界面彻底撕裂！
  2. **类型逃生舱与宽泛推导（第 2 行与第 6 行）**：`useState("all")` 未标注泛型会宽泛成 `string`，且第 6 行偷偷塞了 `next: any`，允许传入 `"不存在的分类"` 逃过编译检查！应明确标注 `useState<HabitFilterCategory>("all")` 与 `next: HabitFilterCategory`。
  3. **按钮缺省 `type="button"`（第 15 行）**：未显式声明 `type="button"`，一旦该组件被嵌进 `<form>` 就会误触发表单提交。
- **高质量重构写法**：
```tsx
function CleanHabitFilter({ habits }: { readonly habits: readonly HabitItem[] }) {
  const [category, setCategory] = useState<HabitFilterCategory>("all");

  // 单一真相源：每次渲染由最新 props.habits 与 category 纯函数派生
  const filteredHabits =
    category === "all"
      ? habits
      : habits.filter((item) => item.category === category);

  return (
    <div>
      <button type="button" onClick={() => setCategory("health")}>
        健康
      </button>
      <p>
        匹配 {filteredHabits.length} 项（当前：{category}）
      </p>
      <ul>
        {filteredHabits.map((item) => (
          <li key={item.id}>{item.title}</li>
        ))}
      </ul>
    </div>
  );
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` 的架构设计下，扩展一条新的强类型业务动作 **`RESET_TODAY_CHECK_INS`（一键重置今日全部打卡）**：
- **动作契约**：在 `HabitBoardAction` 联合中新增 `{ readonly type: "RESET_TODAY_CHECK_INS" }`；
- **业务规则**：
  1. 仅对 `status !== "paused"` 且 `completedToday === true` 的活跃已打卡习惯生效：将其恢复为 `completedToday: false`、`status: "active"`，并将 `streakDays` 与 `completedDaysThisWeek` 各减 `1`（使用 `Math.max(0, ...)` 防负数）；
  2. 已暂停（`status === "paused"`）或今日尚未打卡的习惯保持原对象引用不变（结构共享）；
  3. 若当前没有任何需要重置的活跃已打卡习惯，直接返回原 `state` 引用；
- **验收测试**：写出 1 条 Vitest AAA 单元测试验证上述全部规则与原快照零污染。

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. 在 `HabitBoardAction` 联合中追加 `{ readonly type: "RESET_TODAY_CHECK_INS" }`（你会发现只要此时先不改 `switch`，`assertNever` 立刻会贴心提醒你补齐 `case`！）；
  2. 先用数组内置方法 `.some(...)`（只要数组里至少有 1 项满足条件就立刻返回 `true`，全不满足才返回 `false`）检查是否有待重置项，没有就直接 `return state` 触发 `Object.is` 跳过重渲染；
  3. 对命中的项用 `{ ...item, ... }` 不可变回退，未命中的项原样 `return item`；
  4. 在 `habit-reducer.test.ts` 里先刻意把一条已打卡习惯（如 `habit-ts-study`）切到暂停态（同时满足 `status: "paused"` 且 `completedToday: true`），再编写断言覆盖全部规则：活跃已打卡项的 `completedToday`/`status`/`streakDays`/`completedDaysThisWeek` 全部正确回退、未打卡项与暂停已打卡项均保持原对象引用、旧快照零污染、以及重复派发直接返回原 `state` 引用。
- **核心 Reducer 分支与单测参考实现**：
```ts
// 1. 在 HabitBoardAction 联合中追加：
// | { readonly type: "RESET_TODAY_CHECK_INS" }

// 2. 在 habitBoardReducer 的 switch 中新增分支：
    case "RESET_TODAY_CHECK_INS": {
      const hasAnyCheckedInActive = state.habits.some(
        (item) => item.status !== "paused" && item.completedToday,
      );
      if (!hasAnyCheckedInActive) {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.status === "paused" || !item.completedToday) {
          return item;
        }
        return {
          ...item,
          completedToday: false,
          status: "active" as const,
          streakDays: Math.max(0, item.streakDays - 1),
          completedDaysThisWeek: Math.max(0, item.completedDaysThisWeek - 1),
        };
      });

      return { ...state, habits: nextHabits };
    }

// 3. Vitest AAA 单元测试示例：
it("RESET_TODAY_CHECK_INS 应仅重置活跃已打卡习惯，保持暂停已打卡项与未打卡项引用不变且零污染旧快照", () => {
  // Arrange：先把已打卡的 habit-ts-study 切为暂停态（status="paused" 且 completedToday=true）
  const baseState = createInitialBoardState(INITIAL_HABITS);
  const initialState = habitBoardReducer(baseState, {
    type: "TOGGLE_PAUSE",
    habitId: "habit-ts-study",
  });
  const runBefore = initialState.habits.find(
    (item) => item.id === "habit-morning-run",
  );
  const deepWorkBefore = initialState.habits.find(
    (item) => item.id === "habit-deep-work",
  );
  const pausedCompletedBefore = initialState.habits.find(
    (item) => item.id === "habit-ts-study",
  );

  // Act
  const resetState = habitBoardReducer(initialState, {
    type: "RESET_TODAY_CHECK_INS",
  });
  const secondResetState = habitBoardReducer(resetState, {
    type: "RESET_TODAY_CHECK_INS",
  });

  // Assert
  const runAfter = resetState.habits.find(
    (item) => item.id === "habit-morning-run",
  );
  const deepWorkAfter = resetState.habits.find(
    (item) => item.id === "habit-deep-work",
  );
  const pausedCompletedAfter = resetState.habits.find(
    (item) => item.id === "habit-ts-study",
  );

  // 1. 活跃已打卡习惯：状态与两项天数均精准回退
  expect(runAfter?.completedToday).toBe(false);
  expect(runAfter?.status).toBe("active");
  expect(runAfter?.streakDays).toBe(13);
  expect(runAfter?.completedDaysThisWeek).toBe(4);
  // 2. 未打卡习惯与“已暂停但今日打过卡”的习惯：保持原引用不变（结构共享且暂停优先豁免）
  expect(deepWorkAfter).toBe(deepWorkBefore);
  expect(pausedCompletedAfter).toBe(pausedCompletedBefore);
  expect(pausedCompletedAfter?.completedToday).toBe(true);
  // 3. 原快照零污染
  expect(runBefore?.completedToday).toBe(true);
  expect(runBefore?.streakDays).toBe(14);
  expect(runBefore?.completedDaysThisWeek).toBe(5);
  // 4. 再次派发无待重置项，直接返回同一 state 引用
  expect(secondResetState).toBe(resetState);
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **渲染快照与更新队列**：每一帧里的 state 都是定格不变的快照，`setState` 是预约下一帧而非当场改变量；凡是基于前值连续更新，一律使用函数式更新器 `setState((prev) => ...)`。
2. **不可变更新与 `Object.is`**：React 只核对新旧状态的 `Object.is` 门牌号；更新对象/数组必须创建新容器并结构共享未改元素，配合 TS `readonly` 把原地 `.push()` 扼杀在编译期。
3. **单一真相源（派生状态）**：凡是能从已有 `props`/`state` 算出来的统计数字或筛选列表，一律在渲染期纯函数派生，坚决消灭冗余 `useState`。
4. **状态提升与 `useReducer`**：兄弟组件共享状态先提升到共同父级，数据向下（Props）、意图向上（回调）；多动作强联动状态用 `useReducer` + 可辨识联合 `Action` + `assertNever` 集中管理并抽离单测。
5. **Hook 顶层调用铁律**：React 靠 Fiber 节点链表顺序认领 Hook，所有 `useState`/`useReducer` 必须写在组件函数最顶层，严禁放进 `if` 或循环。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 组件状态（Component State） | 组件跨渲染持久记住、更新后自动触发界面刷新的内部动态数据 |
| React 钩子与调用规则（React Hook / Rules of Hooks） | `use` 开头的官方能力函数；必须在组件最顶层按固定顺序调用，禁放 `if`/循环 |
| `useState` 与状态设置函数（State Setter） | 声明单个状态的 Hook，返回 `[当前快照, 更新预约函数]` |
| 重渲染与渲染快照（Re-render / Render Snapshot） | 状态变后重跑组件函数叫重渲染；每帧里的变量值都是定格不变的快照 |
| 闭包（Closure） | 内部函数出生时随身打包带走外层那一帧作用域变量快照的机制 |
| 自动批处理与更新队列（Automatic Batching / Update Queue） | 同一事件内多次 `setState` 先入队攒齐，再一次性合并计算并只重渲染 1 次 |
| 函数式更新器（Functional Updater） | 传 `(prev) => next` 回调给 `setState`，按队列最新待决值依次累加不丢更新 |
| `Object.is` 比较、跳过重渲染与结构共享（Bailout / Structural Sharing） | React 用 `Object.is` 查同引用跳过刷新；不可变更新只换改动路径容器、复用未改兄弟对象 |
| 派生状态与冗余状态（Derived State / Redundant State） | 渲染期纯函数现场算出的值叫派生状态；重复塞进多余 `useState` 极易失步撕裂 |
| 事件处理器、合成事件与受控输入（Event Handler / Synthetic Event / Controlled Input） | `onClick`/`onChange` 回调接统一事件对象；由 state 经 `value` + `onChange` 全权掌控的输入框叫受控输入 |
| 状态提升与回调上行（Lifting State Up / Callback Props） | 共享状态上移到共同父组件，Props 向下传数据、回调函数向上汇报用户意图 |
| `useReducer`、Reducer、Action 与 `dispatch` | `dispatch` 提交强类型可辨识联合指令单，纯函数 `reducer` 集中不可变算出新状态 |
| 惰性初始化（Lazy Initialization） | 向 `useState(() => ...)` 或 `useReducer(reducer, arg, init)` 传工厂函数，仅首次挂载算 1 次 |
| Fiber 节点与单向链表（Fiber / Linked List） | React 内部追踪组件状态的节点对象，用首尾相连的链条按序挂载各个 Hook 槽位 |
| `jsdom`、`act`、`Reflect.set`、`globalThis` 与原生 `value` 写入器/`dispatchEvent` | 在 Node.js 模拟浏览器 DOM 并同步提交 React 更新；纯 `jsdom` 测受控输入框需借原型写入器设值并派发冒泡 `input` 事件 |
| 常用数组判定/查下标与末尾弹出（`.some` / `.findIndex` / `.pop`） | `.some` 判至少 1 项命中，`.findIndex` 查首项下标，`.pop` 原地弹出末尾项（React 状态中严禁直接调用） |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：专项审查冗余衍生 `useState`）

在 React 项目里，AI 最爱犯的头号坏毛病之一就是**过度拆建冗余 `useState`**（甚至在下一课 `L14` 里还会搭配滥用 `useEffect` 去修补同步！）。从今天开始，把下面这套 **“AI 状态设计审查清单”** 加入你的日常工作流：

- **推荐这样用 AI（绿灯行为 · 审查多余衍生状态 Prompt）**：
  - 写完或拿到一个 React 组件后，先自己标出“唯一真相源”，再用下面这条 Prompt 让 AI 反向挑刺：
    > “请扮演挑剔的 React 19 + TypeScript 架构师，审查下面这段组件代码的状态设计：`[贴出组件代码]`。请重点核查 4 件事：① 哪些 `useState` 属于可以从已有 `props` 或其他 `state` 直接算出来的**冗余衍生状态**，请指出并改为渲染期纯函数派生；② 是否存在原地修改对象/数组（`.push`/`.splice`/属性赋值）或漏标 `readonly` 的风险；③ 是否存在连续 `setState` 依赖旧快照未用函数式更新器，或 JSX 里误写 `onClick={fn()}` 的问题；④ 如果动作超过 3 个且存在联动不变量，请给出 `useReducer` + 可辨识联合 `Action` + `assertNever` 的类型契约建议。”
  - 在开发新交互功能时，坚持**先亲手写好 `State` 接口与 `Action` 可辨识联合**，再请 AI 帮你补充 Vitest 边界单测（例如防负数、暂停拦截、空筛选结果）与 Tailwind 按钮样式；同时切记逐条核对 AI 生成的单测，警惕“测试标题写得面面俱到、实际 `expect` 断言却漏测关键字段或原快照零污染”的敷衍测试隐患！
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接把需求丢给 AI 后，盲目接受它吐出来的 `filteredList`、`totalCount`、`isEmpty` 一堆冗余 `useState`；
  - ❌ 遇到 `useReducer` 的 `dispatch` 报类型错误时，听信 AI 用 `as any` 或把 `Action.type` 放宽成 `string` 来“快速消除红线”！

### 下节预告
现在的 `HabitFlow` 看板已经可以丝滑地点击打卡、暂停追踪、按多维度筛选了！不过你一定发现了一个小遗憾：**一按浏览器的 `F5` 刷新键，刚才辛辛苦苦打完的卡全都没了，瞬间打回初始快照！**

要让数据持久写进浏览器本地存储（`localStorage`），或者监听键盘快捷键（如按 `/` 一键聚焦搜索框），就必须和 React 之外的“外部世界”打交道——这就是 **`useEffect` 副作用**的舞台。下一课 **`L14`：副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用**，我们将亲手拆穿前端界被滥用最多的 Hook，复现让人抓狂的“闭包陈旧值”与“异步竞态覆盖”惨案，并为 `P2` 封装真正企业级的持久化与快捷键自定义 Hook！下节课见！
