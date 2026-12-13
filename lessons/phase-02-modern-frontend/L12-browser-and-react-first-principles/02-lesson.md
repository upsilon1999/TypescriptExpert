# `L12`：浏览器与 React 的第一性原理：`UI = f(state)`

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L01](../../phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md) / [L04](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md) / [L05](../../phase-01-ts-core/L05-types-as-sets-unions-intersections/02-lesson.md) / [L06](../../phase-01-ts-core/L06-functions-contracts-and-immutability/02-lesson.md) / [L11](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md) | **关联 Demo**：`demos/L12-D01-imperative-dom-vs-declarative-ui`、`demos/L12-D02-jsx-element-and-typed-props` | **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

欢迎正式踏入 **Phase 2：现代前端工程开发与组件架构**！在 Phase 1 里，你已经在终端黑框里交付了第一款严谨可测的命令行作品 `P1`。从今天开始，我们要把严谨的 TypeScript 工程思维搬进浏览器，开启第二个实战项目——**`P2`：HabitFlow 习惯追踪与数据可视化 Web 面板**。

### 本课学完你将能够
- [ ] 用自己的话讲清浏览器从 HTML/CSS 到 **DOM 树、渲染树、重排与重绘** 的成像过程，并说明“手动同步多处 DOM”为何必然导致界面撕裂与 XSS 风险。
- [ ] 彻底看透 **`UI = f(state)`** 声明式心智与 **JSX 编译真相**，亲手打印并验证 JSX 标签编译后产出的纯 JavaScript `ReactElement` 对象。
- [ ] 用 TypeScript `interface` + `readonly` + 字面量联合写出严格的函数组件 **Props 契约**，正确运用 `children: ReactNode`、条件渲染与列表唯一 `key`，并读懂 `TS2540`、`TS2322` 等典型 React + TS 报错。
- [ ] 在本地运行、检查、测试并打包全新的 **`projects/p2-habit-dashboard-web`**（Vite 6 + React 19 + Tailwind CSS v4 静态看板骨架），理解开发热更新（HMR）与生产构建的区别。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认前序环境与最新依赖就绪：

```powershell
node -v
pnpm -v
pnpm run verify:lesson -- L12
```

如果你刚拉取本课代码尚未安装 Phase 2 新增的 React / Vite / Tailwind 依赖，先在仓库根目录执行一次 `pnpm install` 再运行上述检查即可。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设产品经理让你做一个“每日习惯打卡面板”网页。第一版只有 3 个区域：
1. **任务列表**：显示每条习惯是 `[✓]` 还是 `[ ]`；
2. **完成计数器**：显示 `已完成 1/2`；
3. **顶部励志徽章**：没全部做完显示 `今日待冲刺`，全做完立刻变绿显示 `今日全部达成！`。

如果你按照早年间的“手工操作网页”思路去写：每当用户勾选一条习惯，你就得在代码里手写一长串步骤——先找到列表里的那一行打上勾、再找到计数器改文字、再算出是不是全做完了去改徽章……

听起来好像还能扛住？但只要过两周，产品经理又加了 **4 个操作入口**（取消打卡、删除习惯、新增习惯、一键全选），界面又加了 **3 处联动展示**（周进度条、最长连胜天数、分类徽章）。这时任何一个人只要在某个按钮事件里**漏改了 1 处页面文字**，线上立刻就会出现极其荒诞的**“状态与界面撕裂”**：列表明明全部打勾、计数器写着 `已完成 2/2`，顶部徽章却死活还挂着 `今日待冲刺`！

更可怕的是，如果有人偷懒用模板字符串手拼 HTML（比如 `` `<li>${userInput}</li>` ``）直接塞进网页，只要恶意用户把习惯名写成 `<script>alert("盗号")</script>`，浏览器就会把这段文字当成真代码执行！

**React 并不是什么花哨的炫技框架，它诞生就是为了用一条极其朴素的第一性原理，从根上终结这两类灾难：`UI = f(state)`。**

---

## 3. 核心概念精讲

### 3.1 浏览器是如何把代码画成画面的？（HTML、CSS、DOM 树、重排与重绘）

在理解 React 之前，我们先花 3 分钟看清浏览器这个“展示舞台”幕后到底怎么干活。由于 Phase 0–1 我们一直在 Node.js 终端里写纯控制台程序，今天是第一次正式迈入浏览器网页世界，先把最基础的两块网页地基讲透：

> **新术语解释**：
> - **HTML 与 CSS（HyperText Markup Language / Cascading Style Sheets）** —— **HTML（超文本标记语言）**用尖括号标签（如 `<h2>`、`<p>`、`<ul>`）搭出网页的“内容骨架”；**CSS（层叠样式表）**用样式规则（颜色、字号、间距、排版）给骨架刷漆装修。**生活类比**：建房子时，HTML 是钢筋混凝土毛坯结构，CSS 是刷墙软装设计图纸，而 TypeScript/JavaScript 则是水电开关与智能交互系统。
> - **DOM 树与节点（DOM Tree / Node）** —— 在 `L01` 里我们初次听过 **DOM** 这个名字。当浏览器拿到一段嵌套的 HTML 标签（如 `<section><h2>...</h2><ul><li>...</li></ul></section>`），它会在内存里把每个标签和文字解析成一棵“倒挂的家族树”对象，树上的每一个分支和叶子就叫一个**节点**。
> - **CSSOM 与渲染树（CSSOM / Render Tree）** —— 浏览器同时会把 CSS 样式规则解析成另一棵样式树（**CSSOM**），再把 DOM 树和 CSSOM 合并、剔除隐藏不显示的节点，合成为一张只包含“真正要画在屏幕上的元素及其样式”的清单，叫做**渲染树**。
> - **重排与重绘（Reflow / Layout & Repaint）** —— 当元素的宽、高、位置或增删节点发生变化，浏览器被迫重新计算整个页面各元素的几何坐标，叫做**重排（也称布局 Layout）**，计算开销很大；如果元素位置大小没变，只是换了字体颜色或背景色，浏览器只需重新涂色，叫做**重绘（Repaint）**，开销小得多。

> **本课常见 HTML 语义标签速查**（零基础看代码不再发懵）：
> | 标签 | 一句话作用 |
> | :--- | :--- |
> | `<header>` / `<main>` | 网页顶栏区域 / 页面主体核心内容区 |
> | `<section>` / `<article>` | 页面上的一个独立专题区块 / 一张独立可复用的卡片或文章单元 |
> | `<h1>` / `<h2>` / `<h3>` / `<p>` | 一/二/三级标题与普通文字段落 |
> | `<ul>` 与 `<li>` | 无序列表容器（Unordered List）与里面的单条列表项（List Item） |
> | `<div>` 与 `<span>` | 通用块级布局盒子（独占一行）与通用行内文字包裹标签（同行排列） |

**生活化类比**：把浏览器的 DOM 树想象成餐厅前台的**活页菜单架**，每一行菜名、价格、标签都是架上的一张实体卡片：
- 只是把“推荐菜”的卡片底色从灰色换成绿色贴纸 → 只需局部涂色，这就是**重绘（Repaint）**；
- 突然在第一页中间硬塞进 3 道新菜，导致后面每一页卡片全都往后挤、页码全部错位重排 → 整架重新量尺寸排版，这就是**重排（Reflow）**！

```mermaid
flowchart LR
  HTML["HTML 源码文本"] --> DOM["DOM 树<br/>(内存中的页面结构对象)"]
  CSS["CSS 样式文本"] --> CSSOM["CSSOM 树<br/>(样式规则对象)"]
  DOM --> RT["渲染树 (Render Tree)<br/>仅保留可见节点与最终样式"]
  CSSOM --> RT
  RT --> Layout["重排 / 布局 (Reflow / Layout)<br/>计算每个盒子的宽高与坐标"]
  Layout --> Paint["重绘 (Repaint)<br/>填充颜色、文字与边框像素"]
  Paint --> Screen["最终呈现在浏览器屏幕上"]
```

> **类比边界提醒**：真实浏览器比“手工挪动纸片”聪明得多——现代浏览器渲染引擎自带“批量合并队列”，短时间内连续改几条样式时通常会尽量合并成一次重排；但如果你在循环里一边改 DOM 尺寸、一边立刻读取元素的实时高度，就会强迫浏览器反复同步重排，页面立刻掉帧卡顿。这也解释了为什么现代前端不鼓励开发者到处零散地手摸真实 DOM。

---

### 3.2 命令式 DOM 崩溃 vs React 声明式 `UI = f(state)`

理解了浏览器如何画页面后，我们回到第 2 节的惨案。在 `L06` 我们对比过“命令式”与“声明式”写数组代码；在前端页面里，这两派思维的差别更是天壤之别：

> **新术语解释**：
> - **跨站脚本攻击与 HTML 转义（XSS / HTML Escaping）** —— 攻击者把 `<script>` 等可执行网页代码伪装成普通用户输入（如昵称、标题），骗过网页原样执行以窃取账号的漏洞叫 **XSS**；把特殊字符 `<`、`>`、`"` 自动替换成纯文本实体 `&lt;`、`&gt;`、`&quot;`，让浏览器乖乖把它们当文字显示而不是当标签执行，叫做 **HTML 转义**。
> - **声明式 UI 与 `UI = f(state)`（Declarative UI）** —— 放弃手写“先找到 A 节点改文字、再找 B 节点换颜色”的碎步指令，而是把页面定义成一个纯函数映射：`界面画面 = 组件函数(当前数据状态)`。只要数据状态确定，整张画面就唯一确定。
> - **React 与函数组件（React / Function Component）** —— **React** 是由 Meta 开源、当今全球中大型企业最主流的声明式 UI 库；在现代 React 中，一个**函数组件**本质上就是一个**函数名首字母大写**、接收配置参数并返回界面描述的普通 TypeScript 函数。

**生活化类比**：
- **命令式操作 DOM** = 菜品涨价时，服务员拿着抹布跑遍大厅黑板、前台菜单架、收银台价目表 **3 个地方手工逐一擦改**。只要新人少跑了收银台那一趟，顾客结账立刻扯皮（**状态与界面撕裂**）。
- **声明式 `UI = f(state)`** = **Excel 电子表格公式**！你只在唯一的数据源表格（`state`）里把单价从 `20` 改成 `25`，旁边展示的“小计”“满减提示”“应付总额”三块区域全都靠公式（组件函数 `f`）自动一次性重算刷新，**从数学结构上杜绝漏同步**！

```mermaid
flowchart TD
  subgraph IMP["命令式手动改 DOM（入口越多越易撕裂）"]
    A1["用户打卡事件"] --> B1["手改列表节点"]
    A1 --> B2["手改计数节点 (2/2)"]
    A1 -. "开发者漏写这行!" .-> B3["顶部徽章仍停在 '今日待冲刺'"]
  end

  subgraph DEC["React 声明式 UI = f(state)（唯一真相源）"]
    S1["不可变状态快照 (state)"] --> F1["纯函数组件 f(state)"]
    F1 --> V1["统一产出整份 ReactElement 图纸"]
    V1 --> R1["React 协调对比差异<br/>精准同步真实 DOM"]
  end
```

> **类比边界提醒**：Excel 修改一个单元格通常只重算依赖该格的公式；而 React 在状态变化时，会先把受影响的组件函数重新执行一遍，生成一份轻量的内存新图纸（马上在 `3.3` 节拆解），再由 React 内部的差异对比算法算出“到底哪几个文字或属性真的变了”，只去最小限度更新真实 DOM——并不是粗暴把整张网页砸掉重画。

---

### 3.3 掀开 JSX 的神秘面纱：它不是 HTML 字符串！

第一次看到 React 代码的同学，最容易被 `.tsx` 文件里长得像 HTML 的尖括号吓一跳：

```tsx
const badge = <span className="pill">连续 7 天</span>;
```

“Wait，这是 TypeScript 文件，怎么能直接把 HTML 标签不加引号写进变量里？浏览器认识它吗？”

**答案是：浏览器根本不认识 JSX！** 如果你把上面的代码原封不动丢给浏览器，浏览器会立刻报语法错误。那它为什么能跑起来？

> **新术语解释**：
> - **JSX / TSX 与自动 JSX 运行时（JSX / TSX / `react-jsx`）** —— **JSX（JavaScript XML）** 是允许我们在 JS 里用类似 HTML 标签写法来描述界面结构的**语法糖**（加上 TypeScript 静态类型检查的文件扩展名就是 `.tsx`）。在 `tsconfig.json` 中配置 `"jsx": "react-jsx"` 后，编译器会在运行前自动把它翻译成 `jsx(...)` 函数调用，无需像远古教程那样在每个文件顶部手写 `import React from "react"`。
> - **React 元素与虚拟 DOM（`ReactElement` / Virtual DOM）** —— `jsx(...)` 执行后吐出来的不是浏览器真实 DOM 节点，而是一个极轻量的**普通 JavaScript 对象图纸**（包含 `type`、`key`、`props` 等字段），叫做 **`ReactElement`**；由成百上千个 `ReactElement` 嵌套组成的内存树结构，业界通称为**虚拟 DOM（Virtual DOM）**。

**生活化类比**：JSX 就像给工厂下的**速记乐高订单表**——你用顺手的 `<span className="pill">连续 7 天</span>` 写完，TypeScript / Vite 翻译官在运行前瞬间帮你翻译成标准 JS 函数调用：

```ts
// 你写的 JSX 语法糖：
const badge = <span className="pill">连续 7 天</span>;

// 编译转换后交给引擎真正运行的纯 JS 代码（概念等价）：
import { jsx } from "react/jsx-runtime";
const badge = jsx("span", { className: "pill", children: "连续 7 天" });

// 执行后内存里得到的普通 JS 对象（ReactElement 图纸）：
// { $$typeof: Symbol(react.transitional.element), type: "span", key: null, props: { className: "pill", children: "连续 7 天" } }
```

> 顺手说明上面对象里的 **`Symbol`**（如 `Symbol(react.transitional.element)`）：它是 JavaScript 内置的一种“全局唯一防伪标识”，无法通过 JSON 文本伪造；React 19 用它给每个合法的 `ReactElement` 盖防伪章（稍后第 4.2 节我们会亲手打印它，第 5 节再深挖它的防攻击原理）。

看懂这层编译真相，新手最困惑的 **4 条 JSX 怪规矩** 瞬间全通了：
1. **为什么样式属性叫 `className` 而不是 `class`？** 因为 `class` 是 JavaScript 用来定义类（`L11`）的保留关键词，JSX 属性最终要变成 JS 对象的键名，因此 DOM 的 `class` 在 JSX 里改名叫 `className`！
2. **为什么大括号 `{ ... }` 里能写三元表达式和 `.map()`，却不能写 `if (...) {}` 或 `for` 循环？** 因为大括号里的内容会被编译成普通 JS 函数参数值，**只能放能算出一个结果的表达式（Expression）**，不能塞没有返回值的语句块（Statement）。
3. **为什么所有标签必须闭合（如 `<img />`、`<input />`）且组件只能返回 1 个最外层根标签？** 因为 1 个 JSX 标签对应 1 次 `jsx(...)` 函数调用，函数每次只能 `return` 1 个对象！（如果不想额外多包一层 `<div>`，可以用空标签 Fragment `<>...</>` 包裹。）
4. **为什么组件函数名必须首字母大写（如 `HabitCard`）？** 编译器全靠首字母大小写区分：小写 `<span />` 编译成字符串 `"span"`（代表浏览器原生 HTML 标签），大写 `<HabitCard />` 编译成函数引用 `HabitCard`（代表你写的自定义组件）！

> **类比边界提醒**：JSX 产出的 `ReactElement` 对象只是轻量的“静态设计图”，创建它本身完全不会触碰真实浏览器 DOM；真正把图纸变成屏幕上像素的，是稍后 `react-dom` 的挂载（Mounting）与协调（Reconciliation）引擎。

---

### 3.4 函数组件与 `Props` 强类型契约

既然函数组件本质上就是普通 TypeScript 函数，那我们 Phase 1 学透的 **`interface`、`readonly`、字面量联合、`Record`** 在 React 里全都是降维打击级别的杀手锏！

> **新术语解释**：
> - **组件属性与单向数据流（`Props` / One-Way Data Flow）** —— 父组件像传函数参数一样、自上而下传给子组件的配置对象叫做 **`Props`**（Properties 的缩写）。在 React 中，数据只能从父组件流向子组件，子组件把 `Props` 当作**绝对只读快照**来渲染，绝不允许直接修改入参，这套架构纪律叫做**单向数据流**。
> - **`ReactNode` 与 `children` 插槽** —— **`ReactNode`** 是 `@types/react` 官方提供的联合类型，囊括所有允许放进 JSX 页面渲染的合法值（`string`、`number`、`ReactElement`、`boolean`、`null`、`undefined` 及它们的只读数组）；当你写 `<HabitSection>这里面的内容</HabitSection>` 时，开闭标签之间包裹的内容会自动作为名为 **`children`** 的属性传给组件。
> - **列表渲染与唯一键（List Rendering / `key`）** —— 用数组 `.map()` 把数据数组一对一映射成 JSX 元素数组叫列表渲染；每个最外层列表项必须贴上一个同级唯一的 **`key`** 属性（例如业务主键 `item.id`），帮 React 在下次数据增删排序时准确认出“谁是谁”。

**生活化类比**：
- **`Props`** = 总厨递给配菜员的**塑封点菜单**——只读不准涂改，想换菜必须由总厨改源头订单后再下发新单。
- **列表 `key`** = 医院病房里贴在手腕上的**病人身份证号**——绝不能拿“1 号床、2 号床”（数组下标 `index`）充当身份证明！一旦 1 号床病人出院、后面所有病人往前挪一个床位，按床号发药就会全员吃错药！

> **类比边界提醒**：① TypeScript 的 `readonly` 在编译期拦住篡改 `props`，React 在开发模式下也会在运行时浅冻结 `props` 顶层属性；② **`key` 是 React 内部协调器专用的特殊标签**，它不会出现在子组件收到的 `props` 对象里（试图在子组件里读 `props.key` 拿不到值，如需在子组件使用 ID，请通过普通字段如 `habit.id` 传入）。

---

## 4. 最小化独立 Demo 演练

> 为了剥离 CSS、打包器与路由噪音，我们把本课最核心的两大机制拆成 2 个可在终端 1 秒跑通的最小化独立 Demo。两份 Demo 均直接使用真实的 `react` 19 与 `react-dom/server`！

> **新术语解释**：**服务端静态渲染方法（`renderToStaticMarkup`）** —— 来自 React 官方包 `react-dom/server` 的同步工具函数，能直接把任意 React 组件树渲染成干净的静态 HTML 字符串。今天用它在终端里直观打印组件的真实渲染产出，顺带为 `P2` 静态看板编写毫秒级自动化测试！

### 4.1 Demo 1：命令式 DOM 撕裂 vs 声明式 React `UI = f(state)`

- **所在目录**：`demos/L12-D01-imperative-dom-vs-declarative-ui/`
- **本 Demo 只讲透一件事**：亲眼见证“命令式手动维护 3 处节点漏改 1 处导致画面自相矛盾（及手拼 HTML 触发 XSS）” vs “React 声明式纯函数 `UI = f(state)` 永远 100% 同步且自动转义”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run typecheck
pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

#### 第 2 步：逐段拆解代码（零跳步）
完整打开 `demos/L12-D01-imperative-dom-vs-declarative-ui/src/index.tsx`（共 109 行）：

```tsx
// demos/L12-D01-imperative-dom-vs-declarative-ui/src/index.tsx
import { renderToStaticMarkup } from "react-dom/server";

interface HabitTask {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
}

// 实验 1：命令式手动维护 3 处内存 DOM 节点（展示“漏同步 1 处”导致的状态撕裂）
class ImperativeBoardView {
  private readonly tasks: Array<{ id: string; title: string; done: boolean }>;
  private listText = "";
  private counterText = "";
  private badgeText = "";

  constructor(initialTasks: readonly HabitTask[]) {
    this.tasks = initialTasks.map((item) => ({ ...item }));
    this.syncAllNodes();
  }

  private syncAllNodes(): void {
    const doneCount = this.tasks.filter((item) => item.done).length;
    this.listText = this.tasks
      .map((item) => `${item.done ? "[✓]" : "[ ]"} ${item.title}`)
      .join(" | ");
    this.counterText = `已完成 ${doneCount}/${this.tasks.length}`;
    this.badgeText =
      doneCount === this.tasks.length ? "今日全部达成！" : "今日待冲刺";
  }

  // 模拟打卡后手动逐个更新页面节点
  markDone(taskId: string): void {
    const target = this.tasks.find((item) => item.id === taskId);
    if (target === undefined) return;
    target.done = true;

    // 记得更新了“列表”和“统计数字”两处 DOM 节点……
    const doneCount = this.tasks.filter((item) => item.done).length;
    this.listText = this.tasks
      .map((item) => `${item.done ? "[✓]" : "[ ]"} ${item.title}`)
      .join(" | ");
    this.counterText = `已完成 ${doneCount}/${this.tasks.length}`;
    // 经典翻车：漏写了对 this.badgeText 的同步更新！
  }

  printScreen(stage: string): void {
    console.log(`  [${stage}]`);
    console.log(`    列表区   : ${this.listText}`);
    console.log(`    计数区   : ${this.counterText}`);
    console.log(`    顶部徽章 : ${this.badgeText}`);
  }
}

// 实验 2：声明式 React 函数组件 —— UI = f(state)
interface HabitBoardProps {
  readonly boardTitle: string;
  readonly tasks: readonly HabitTask[];
}

function HabitBoard(props: HabitBoardProps) {
  const { boardTitle, tasks } = props;
  const doneCount = tasks.filter((item) => item.done).length;
  const allDone = tasks.length > 0 && doneCount === tasks.length;
  const badgeText = allDone ? "今日全部达成！" : "今日待冲刺";

  return (
    <section>
      <h2>{boardTitle}</h2>
      <p>
        已完成 {doneCount}/{tasks.length} | 顶部徽章：{badgeText}
      </p>
      <ul>
        {tasks.map((item) => (
          <li key={item.id}>
            {item.done ? "[✓]" : "[ ]"} {item.title}
          </li>
        ))}
      </ul>
    </section>
  );
}

// 运行三组对照实验
const snapshotBefore: readonly HabitTask[] = [
  { id: "h-1", title: "晨跑 30 分钟", done: true },
  { id: "h-2", title: "学习 TypeScript 45 分钟", done: false },
];
const snapshotAfter: readonly HabitTask[] = snapshotBefore.map((item) =>
  item.id === "h-2" ? { ...item, done: true } : item,
);

console.log("=== 实验 1：命令式手动操作 DOM（漏同步 1 处导致界面撕裂）===");
const imperativeView = new ImperativeBoardView(snapshotBefore);
imperativeView.printScreen("初始画面");
imperativeView.markDone("h-2");
imperativeView.printScreen("打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）");

console.log("\n=== 实验 2：声明式 React UI = f(state)（单一快照，3 处自动一致）===");
console.log("  [状态快照 1]");
console.log(" ", renderToStaticMarkup(<HabitBoard boardTitle="今日习惯清单" tasks={snapshotBefore} />));
console.log("  [状态快照 2（仅替换数据快照，无需手找任何 DOM 节点）]");
console.log(" ", renderToStaticMarkup(<HabitBoard boardTitle="今日习惯清单" tasks={snapshotAfter} />));

console.log("\n=== 实验 3：手拼 HTML 字符串（XSS 风险）vs React JSX 自动转义 ===");
const maliciousTitle = '<script>alert("xss")</script> 每日阅读';
const rawHtmlString = `<li>${maliciousTitle}</li>`;
const safeJsxHtml = renderToStaticMarkup(<li>{maliciousTitle}</li>);
console.log(`  手拼 HTML 字符串（危险原样注入）: ${rawHtmlString}`);
console.log(`  React JSX 输出（自动安全转义） : ${safeJsxHtml}`);
```

- **第 11–14 行的 `private` 修饰符**：TS 类里在字段或方法前写 `private`，表示它是这个类的内部私密财产，只允许在 `class` 内部读写，外部代码无权直接伸手乱改。
- **第 32–44 行的命令式痛点**：`markDone` 里更新了 `listText` 和 `counterText`，却漏更新了 `badgeText`。注意 TypeScript 编译器**不会**报错——因为从语法和类型看，漏写一行同步逻辑完全“合法”！这种隐蔽的状态撕裂正是早期前端 Bug 的头号来源。
- **第 60–81 行的 `HabitBoard` 纯函数**：它不保存任何独立的 `listText`/`counterText`/`badgeText` 副本，每次只根据传入的唯一 `tasks` 数组快照，用 `.filter()` 和 `.map()` 一次性算出列表、计数与徽章！配合第 88–90 行的不可变副本 `snapshotAfter`，无论上游怎么更新数据，三块 UI 永远同生共死、绝不撕裂！
- **第 105–109 行的自动 XSS 转义**：模板字符串把 `<script>` 原封不动塞进 HTML，而在 React JSX 的 `<li>{maliciousTitle}</li>` 里，任何通过 `{}` 插入的文本都会被 React 默认转义成无害纯文本 `&lt;script&gt;...`，天然筑起第一道安全防线。

#### 第 3 步：动手改错实验（Break-It Lab · 2 组）

##### 改错实验 1：试图在函数组件里直接篡改父级传入的只读 `Props`
1. 打开 `demos/L12-D01-imperative-dom-vs-declarative-ui/src/index.tsx`，在第 `60` 行 `function HabitBoard(props: HabitBoardProps) {` 的下一行，插入：
   ```ts
   props.boardTitle = "子组件偷偷改标题";
   ```
2. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(61,9): error TS2540: Cannot assign to 'boardTitle' because it is a read-only property.
   ```
4. **人话翻译与底层启示**：因为我们在 `HabitBoardProps` 上写了 `readonly`，TS 在编译期就把“子组件反向篡改父级传参”的行为一巴掌拍死（`TS2540`）。请牢记单向数据流铁律：**组件只能读取 `props` 画页面，绝不原地涂改 `props`！**
5. **实验收尾**：删掉刚才临时插入的那一行，重跑 `typecheck` 确认恢复全绿。

##### 改错实验 2：亲手给命令式代码打补丁，体会维护灾难
1. 打开 `demos/L12-D01-imperative-dom-vs-declarative-ui/src/index.tsx`，在第 `42` 行（`this.counterText = ...` 下方）手动补上缺失的同步逻辑：
   ```ts
   this.badgeText =
     doneCount === this.tasks.length ? "今日全部达成！" : "今日待冲刺";
   ```
2. 运行 Demo 查看输出变化：
   ```powershell
   pnpm --filter @ts-expert/demo-l12-d01-imperative-dom-vs-declarative-ui run start
   ```
3. **你会观察到的真实变化**：
   ```text
     [打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）]
       列表区   : [✓] 晨跑 30 分钟 | [✓] 学习 TypeScript 45 分钟
       计数区   : 已完成 2/2
       顶部徽章 : 今日全部达成！
   ```
4. **人话翻译与底层启示**：注意控制台上方括号里的阶段标题（`打卡 h-2 后（注意计数 2/2 却与徽章自相矛盾！）`）只是第 96 行写死的打印提示文本，真正看下面那一行 **`顶部徽章 : 今日全部达成！`**——手动补齐后撕裂表面上修好了！但请想一想：如果后续增加“取消打卡”“删除习惯”“新增习惯”“一键全选”等 5 个入口，又增加“进度条”“完成率”等 5 块 UI，命令式写法就要在 `5 × 5 = 25` 处人工重复同步；而声明式 `HabitBoard` 只需要维护 **1 份** `UI = f(state)` 映射！
5. **实验收尾**：删除刚才临时补上的两行（还原反例对照演示），重跑 `pnpm run verify:lesson -- L12` 确认通过。

---

### 4.2 Demo 2：掀开 JSX 魔法盖子与强类型 `Props` 契约

- **所在目录**：`demos/L12-D02-jsx-element-and-typed-props/`
- **本 Demo 只讲透一件事**：亲眼对比 `<StatusBadge ... />` 和手写 `jsx(StatusBadge, ...)` 吐出来的真实 `ReactElement` 普通 JS 对象，并演练 `Props` 强类型契约、`children: ReactNode` 插槽、条件渲染与列表唯一 `key`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck
pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：掀开 JSX 盖子 —— JSX 语法糖 vs 手写 jsx() 产出的 ReactElement ===
  [JSX 写法产出对象] {
  '$$typeof': 'Symbol(react.transitional.element)',
  type: 'StatusBadge',
  key: null,
  props: { label: '今日已打卡', tone: 'ok' }
}
  [手写 jsx() 产出对象] {
  '$$typeof': 'Symbol(react.transitional.element)',
  type: 'StatusBadge',
  key: null,
  props: { label: '今日已打卡', tone: 'ok' }
}
  两者 type 指向同一个函数：true
  两者 props 内容完全一致：true
  [原生标签 <span> 产出的 ReactElement] { type: 'span', props: { className: 'pill', children: '连续 7 天' } }

=== 实验 2：Props 强类型契约 + children 插槽 + 唯一 key 列表渲染 ===
<section><h2>本周追踪列表</h2><div><article data-habit-id="hb-run"><h3>晨跑 30 分钟</h3><span data-tone="ok">[今日已完成]</span><p>每周目标：5 天 | 连续打卡 12 天</p></article><article data-habit-id="hb-ts"><h3>TypeScript 实战练习</h3><span data-tone="pending">[进行中]</span><p>每周目标：6 天 | 连续打卡 6 天</p></article><article data-habit-id="hb-read"><h3>睡前技术阅读</h3><span data-tone="paused">[已暂停]</span><p>每周目标：4 天 | 今日重新出发</p></article></div></section>
```

#### 第 2 步：逐段拆解代码（零跳步）
完整打开 `demos/L12-D02-jsx-element-and-typed-props/src/index.tsx`（共 106 行）：

```tsx
// demos/L12-D02-jsx-element-and-typed-props/src/index.tsx
import type { ReactNode } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

// 实验 1：掀开 JSX 盖子 —— JSX 语法糖编译后就是普通 JS 对象（ReactElement）
type BadgeTone = "ok" | "pending" | "paused";

interface StatusBadgeProps {
  readonly label: string;
  readonly tone: BadgeTone;
}

function StatusBadge({ label, tone }: StatusBadgeProps) {
  return <span data-tone={tone}>[{label}]</span>;
}

const elementFromJsx = <StatusBadge label="今日已打卡" tone="ok" />;
const elementFromCall = jsx(StatusBadge, { label: "今日已打卡", tone: "ok" });
const nativeSpanElement = <span className="pill">连续 7 天</span>;

function inspectElement(el: { readonly type: unknown; readonly key: string | null; readonly props: unknown }) {
  const tag = "$$typeof" in el ? String(el.$$typeof) : "unknown";
  const typeLabel = typeof el.type === "function" ? el.type.name : String(el.type);
  return { $$typeof: tag, type: typeLabel, key: el.key, props: el.props };
}

console.log("=== 实验 1：掀开 JSX 盖子 —— JSX 语法糖 vs 手写 jsx() 产出的 ReactElement ===");
console.log("  [JSX 写法产出对象]", inspectElement(elementFromJsx));
console.log("  [手写 jsx() 产出对象]", inspectElement(elementFromCall));
console.log(`  两者 type 指向同一个函数：${elementFromJsx.type === elementFromCall.type}`);
console.log(
  `  两者 props 内容完全一致：${JSON.stringify(elementFromJsx.props) === JSON.stringify(elementFromCall.props)}`,
);
console.log("  [原生标签 <span> 产出的 ReactElement]", {
  type: nativeSpanElement.type,
  props: nativeSpanElement.props,
});

// 实验 2：Props 强类型契约 + children 插槽 + 条件渲染 + 列表唯一 key
type HabitStatus = "active" | "completed" | "paused";

interface HabitItem {
  readonly id: string;
  readonly title: string;
  readonly streakDays: number;
  readonly targetPerWeek: number;
  readonly status: HabitStatus;
}

interface HabitSectionProps {
  readonly heading: string;
  readonly children: ReactNode;
}

function HabitSection({ heading, children }: HabitSectionProps) {
  return (
    <section>
      <h2>{heading}</h2>
      <div>{children}</div>
    </section>
  );
}

interface HabitCardProps {
  readonly habit: HabitItem;
  readonly showStreak?: boolean;
}

const STATUS_BADGE_MAP: Readonly<Record<HabitStatus, StatusBadgeProps>> = {
  completed: { label: "今日已完成", tone: "ok" },
  active: { label: "进行中", tone: "pending" },
  paused: { label: "已暂停", tone: "paused" },
};

function HabitCard({ habit, showStreak = true }: HabitCardProps) {
  const badge = STATUS_BADGE_MAP[habit.status];

  return (
    <article data-habit-id={habit.id}>
      <h3>{habit.title}</h3>
      <StatusBadge label={badge.label} tone={badge.tone} />
      <p>
        每周目标：{habit.targetPerWeek} 天 |{" "}
        {showStreak && habit.streakDays > 0
          ? `连续打卡 ${habit.streakDays} 天`
          : "今日重新出发"}
      </p>
    </article>
  );
}

const sampleHabits: readonly HabitItem[] = [
  { id: "hb-run", title: "晨跑 30 分钟", streakDays: 12, targetPerWeek: 5, status: "completed" },
  { id: "hb-ts", title: "TypeScript 实战练习", streakDays: 6, targetPerWeek: 6, status: "active" },
  { id: "hb-read", title: "睡前技术阅读", streakDays: 0, targetPerWeek: 4, status: "paused" },
];

console.log("\n=== 实验 2：Props 强类型契约 + children 插槽 + 唯一 key 列表渲染 ===");
const renderedHtml = renderToStaticMarkup(
  <HabitSection heading="本周追踪列表">
    {sampleHabits.map((item) => (
      <HabitCard key={item.id} habit={item} />
    ))}
  </HabitSection>,
);
console.log(renderedHtml);
```

- **第 13 行对象参数解构 `({ label, tone }: StatusBadgeProps)`**：这是 React 组件最常见的清爽写法，直接把传入的 `props` 对象拆出 `label` 和 `tone` 两个局部变量，省去满屏写 `props.label`、`props.tone`；第 75 行的 `{ habit, showStreak = true }` 还顺手给可选属性配了默认值 `true`。
- **第 17–37 行的破除魔法时刻**：`elementFromJsx`（JSX 标签写法）和 `elementFromCall`（手写 `jsx(StatusBadge, ...)`）产出的是**结构一模一样的普通 JS 对象**！两者 `type` 都指向同一个 `StatusBadge` 函数引用，而原生标签 `<span className="pill">连续 7 天</span>` 的 `type` 则是纯字符串 `"span"`，夹在标签中间的文字 `"连续 7 天"` 自动变成了 `props.children`！
- **第 22 行的 `"$$typeof" in el` 与 `Symbol`**：`Symbol` 是 JS 内置的“防伪唯一标识”，React 19 给每个真 `ReactElement` 都盖上 `Symbol(react.transitional.element)` 防伪章。由于公开类型 `ReactElement` 隐藏了这个内部字段，我们直接复用 `L07` 学的 `in` 运算符安全收窄读取它，**全程零 `any`、零 `as`**！
- **第 83 行的 `{" "}` 与 `data-*` 自定义属性**：HTML 和 JSX 中换行缩进会被折叠，写成 `|{" "}` 表示“在竖线后显式保留一个空格”；`data-habit-id` 与 `data-tone` 则是标准 HTML5 自定义数据属性，方便样式或测试精准定位。

#### 第 3 步：动手改错实验（Break-It Lab · 2 组）

##### 改错实验 1：传入组件契约未允许的字面量属性值
1. 打开 `demos/L12-D02-jsx-element-and-typed-props/src/index.tsx` 第 `17` 行，把：
   `const elementFromJsx = <StatusBadge label="今日已打卡" tone="ok" />;`
   临时改成：
   `const elementFromJsx = <StatusBadge label="今日已打卡" tone="urgent" />;`
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(17,51): error TS2322: Type '"urgent"' is not assignable to type 'BadgeTone'.
   ```
4. **人话翻译与底层启示**：因为 `StatusBadgeProps` 把 `tone` 锁死在字面量联合 `"ok" | "pending" | "paused"`，任何拼错或超纲的颜色主题在编译期立刻被 `TS2322` 拦住（若直接删掉 `tone="ok"`，还会触发 `TS2741` 提示漏传必填属性）。
5. **实验收尾**：把 `tone="urgent"` 改回 `tone="ok"`，重跑 `typecheck` 确认恢复全绿。

##### 改错实验 2：把普通 JS 对象直接塞进 JSX `{}` 插槽
1. 打开 `demos/L12-D02-jsx-element-and-typed-props/src/index.tsx` 第 `80` 行，把 `<h3>{habit.title}</h3>` 临时改成 `<h3>{habit}</h3>`。
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l12-d02-jsx-element-and-typed-props run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(80,11): error TS2322: Type 'HabitItem' is not assignable to type 'ReactNode'.
   ```
4. **人话翻译与底层启示**：JSX 大括号 `{}` 位置只接收符合 `ReactNode` 类型的值（文字、数字、React 元素、数组或空值/布尔值）。如果不小心把整坨对象塞进去，纯 JS 会在浏览器里直接白屏崩溃，而 TS 提前用 `ReactNode` 替你挡下了这一刀！
5. **实验收尾**：把 `<h3>{habit}</h3>` 改回 `<h3>{habit.title}</h3>`，重跑 `typecheck` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **为什么 React 19 要给每个 `ReactElement` 盖上 `Symbol(react.transitional.element)` 防伪章？**
   - 试想如果后端接口或第三方 JSON 存在漏洞，返回了一段伪装成 React 元素的 JSON 对象：`{ "type": "script", "props": { "children": "恶意代码" } }`。
   - JSON 格式**只能**传输字符串、数字、布尔、数组和普通对象，**根本无法表示 JS 内存里的 `Symbol`**！因此 React 在渲染前只需核验 `$$typeof` 是否等于真正的内部 `Symbol`，就能直接识破任何来自 JSON 的伪造元素对象，筑起第二道深层防 XSS 护城河。
2. **协调（Reconciliation）与挂载（Mounting）：React 真的每次都推倒重建整张网页吗？**
   - > **新术语解释**：**协调、挂载与根节点（Reconciliation / Mounting / `createRoot`）** —— 浏览器启动应用时，React 调用 `createRoot(document.getElementById("root"))` 接管宿主页里的空白 `<div id="root"></div>`，并把组件树首次绘制成真实 DOM 的过程叫**挂载（Mounting）**；之后每当数据变化，React 重新算出新的轻量化虚拟 DOM 图纸并与上一份图纸逐层比对，只把**真正发生改变的那一小块**打补丁同步到真实 DOM，这个精细比对与局部更新的过程叫做**协调（Reconciliation）**。
   - 这正是 React 能够兼顾“开发者像写纯函数一样痛快（`UI = f(state)`）”和“浏览器无需大面积重排重绘、依然流畅如飞”的底层秘密！
3. **Vite 为什么开发启动秒开？以及为何依然必须跑 `tsc --noEmit`？**
   - > **新术语解释**：
     > - **Vite、热模块替换与生产构建（Vite / HMR / Bundle）** —— **Vite** 是本教程锁定的现代前端构建工具。开发时运行 `vite`，它直接利用现代浏览器的原生 ESM 能力，浏览器请求哪个 `.tsx` 文件就现场极速转译哪一个，你保存修改后只需通过 **HMR（Hot Module Replacement，热模块替换）** 秒级局部换掉改动的组件而不刷新整页；上线前运行 `vite build`，它再把全部代码和 CSS 合并、Tree-Shaking 瘦身并压缩打包（**Bundle**）进 `dist/` 目录，供生产服务器高速分发。
     > - **打包器模块解析（`moduleResolution: "Bundler"`）** —— Phase 1 的 Node.js CLI 使用 `NodeNext`（直接让 Node 执行，因此强制写 `.js` 后缀）；而在 Phase 2 的 Vite 前端工程中，实际由 Vite 打包器统一解析 `.tsx`/`.ts`/`.css` 文件，因此 `tsconfig.json` 会切换为 `module: "ESNext"` + `moduleResolution: "Bundler"`，导入自己写的组件可直接写 `"./components/HabitCard"`，同时**完整保留 `tsconfig.base.json` 的全部严格检查选项**！
   - **极其关键的防坑提醒**：为了追求毫秒级热更新，Vite 开发服务器底层使用极速转译器剥离 TS 类型（和 Phase 1 的 `tsx` 一样**不做完整类型检查**）！所以千万别因为 `vite dev` 浏览器画面出来了就以为代码没类型错——**每次提交或构建前，必须运行 `pnpm --filter <包名> run typecheck` 做严格安检**！

---

## 6. 实战项目集成：正式启航 P2（`projects/p2-habit-dashboard-web/`）

现在让我们亲手点亮 Phase 2 的实战作品：**`P2` —— HabitFlow 习惯追踪与数据可视化 Web 面板**！

在本课（`L12`），我们严格守住边界：**不偷跑 `L13` 的 `useState` 交互钩子**，而是把 Vite 6 + React 19 + TypeScript 5.8 + Tailwind CSS v4 的企业级工程骨架搭得固若金汤，用纯 `UI = f(state)` 渲染出完整、美观、类型严格且自带 Vitest 自动化测试的静态习惯看板！

> **新术语解释**：
> - **单页应用与严格模式组件（SPA / `<StrictMode>`）** —— 整个网站只有一份 `index.html` 入口文件、所有界面模块都由 React 动态挂载到 `#root` 节点渲染的应用叫**单页应用（SPA, Single-Page Application）**；`<StrictMode>` 是 React 官方提供的开发期体检护罩（生产打包自动移除零开销），会在开发模式下额外帮你检查不纯组件与过时用法。
> - **Tailwind CSS 与原子化工具类（Tailwind CSS / Utility-First CSS）** —— 本教程锁定的现代样式方案（v4 版）。与其另开一大堆 `.css` 文件起各种容易撞名的 `.card-header-title-v2`，Tailwind 直接提供短小直观、单一职责的原子类名（如 `p-5` 内边距、`rounded-xl` 大圆角、`bg-white` 白底、`grid grid-cols-1 md:grid-cols-2` 响应式网格），直接写在 `className` 里即可快速拼出企业级清爽界面！

### P2 组件树与单向 Props 数据流全景图

```mermaid
flowchart TD
  Main["src/main.tsx<br/>createRoot(#root) + StrictMode"] --> App["src/App.tsx<br/>接收 habits 快照 + 调用 computeDashboardSummary()"]
  App --> Header["DashboardHeader<br/>Props: appName / snapshotDate / 完成数 / 活跃数"]
  App --> KPI["SummaryCard x 4<br/>关键指标 (KPI): label / value / hint / accent"]
  App --> List["HabitCard x N (唯一 key=item.id)<br/>Props: readonly habit: HabitItem"]
```

### 本课新增文件清单（共 14 个文件）

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p2-habit-dashboard-web/package.json` | 声明 `@ts-expert/p2-habit-dashboard-web`、锁定依赖与 `dev`/`build`/`preview`/`typecheck`/`test` 脚本 |
| `新增` | `projects/p2-habit-dashboard-web/tsconfig.json` | 继承 `../../tsconfig.base.json` 全部严格选项，叠加 `DOM`、`jsx: "react-jsx"` 与 `Bundler` 解析 |
| `新增` | `projects/p2-habit-dashboard-web/vite.config.ts` | 注册 `@vitejs/plugin-react` 与 Tailwind CSS v4 官方插件 `@tailwindcss/vite` |
| `新增` | `projects/p2-habit-dashboard-web/index.html` | SPA 宿主页，提供 `<div id="root"></div>` 挂载容器与 `/src/main.tsx` 模块脚本入口 |
| `新增` | `projects/p2-habit-dashboard-web/src/index.css` | 仅 1 行 `@import "tailwindcss";` 开启 Tailwind CSS v4 全套样式能力 |
| `新增` | `projects/p2-habit-dashboard-web/src/types/habit.ts` | 领域强类型契约（`HabitCategory`、`HabitStatus`、`HabitItem`、`DashboardSummary` 与中文标签 `Record`） |
| `新增` | `projects/p2-habit-dashboard-web/src/data/mock-habits.ts` | 5 条初始习惯静态快照 `INITIAL_HABITS` 与无副作用汇总纯函数 `computeDashboardSummary` |
| `新增` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 顶部应用标题、快照日期与今日进度胶囊徽章组件 |
| `新增` | `projects/p2-habit-dashboard-web/src/components/SummaryCard.tsx` | 可复用关键统计指标（KPI，Key Performance Indicator）卡片组件（带 `SummaryAccent` 色条主题） |
| `新增` | `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` | 单条习惯卡片（分类/状态徽章、每周进度条与连续坚持天数） |
| `新增` | `projects/p2-habit-dashboard-web/src/App.tsx` | 根展示组件 `App`，按 `UI = f(state)` 组合 Header、4 张关键指标卡片与习惯网格（含空状态保护） |
| `新增` | `projects/p2-habit-dashboard-web/src/main.tsx` | 浏览器入口：显式判空 `#root`（拒绝 `!` 非空断言）并用 `<StrictMode>` 挂载 `<App />` |
| `新增` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 8 条 Vitest 自动化测试：验证纯函数统计、除零/负数/超 100%/暂停边界、全达成状态与 XSS 自动转义 |
| `新增` | `projects/p2-habit-dashboard-web/README.md` | P2 项目结构速查与 `L12`–`L18` Phase 2 演进路线图 |

### 关键实现步骤与代码解析

#### 第 1 步：工程配置与 Vite + Tailwind v4 极简启动（`tsconfig.json` & `vite.config.ts`）

```json
// projects/p2-habit-dashboard-web/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "vite.config.ts"]
}
```

```ts
// projects/p2-habit-dashboard-web/vite.config.ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

- 注意 `tsconfig.json` **没有关闭任何一条**来自 `tsconfig.base.json` 的严格选项（`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes` 全部开启）；仅按浏览器 + Vite 打包场景叠加了 `DOM` / `DOM.Iterable`（让浏览器节点列表也能用于 `for...of` 等迭代语法）、`react-jsx` 与 `Bundler` 模块解析，而 `allowImportingTsExtensions: true` 则专门允许在继承了 `noEmit: true` 且由 Vite 打包器负责转译的前端项目里，直接按 `.ts`/`.tsx` 源后缀导入文件而不报错。

#### 第 2 步：无缝衔接 Phase 1 的领域强类型契约与派生纯函数

```ts
// projects/p2-habit-dashboard-web/src/types/habit.ts（完整 40 行）
export type HabitCategory = "health" | "learning" | "focus" | "mindfulness";

export type HabitStatus = "active" | "completed" | "paused";

/**
 * 单条习惯领域契约（L12 采用扁平快照建模；
 * 当 status === "paused" 时，统计与展示层统一以暂停为最高优先级）。
 */
export interface HabitItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly category: HabitCategory;
  readonly status: HabitStatus;
  readonly completedToday: boolean;
  readonly streakDays: number;
  readonly targetDaysPerWeek: number;
  readonly completedDaysThisWeek: number;
}

export interface DashboardSummary {
  readonly totalHabits: number;
  readonly activeHabits: number;
  readonly completedTodayCount: number;
  readonly completionRatePercent: number;
  readonly longestStreakDays: number;
}

export const HABIT_CATEGORY_LABELS: Readonly<Record<HabitCategory, string>> = {
  health: "健康体能",
  learning: "技术精进",
  focus: "深度专注",
  mindfulness: "身心平衡",
};

export const HABIT_STATUS_LABELS: Readonly<Record<HabitStatus, string>> = {
  active: "进行中",
  completed: "今日达成",
  paused: "已暂停",
};
```

- 这和 Phase 1 `P1` 记账引擎的设计规范一脉相承：所有数据契约字段标满 `readonly`，所有枚举标签使用 `Readonly<Record<..., string>>` 强制全覆盖（以后只要新增一个分类，漏写中文名编译期立刻报 `TS2741`）。
- 接着看 `src/data/mock-habits.ts`（第 63–90 行，完整文件 90 行含 5 条初始习惯静态快照 `INITIAL_HABITS`），它用无副作用纯函数 `computeDashboardSummary(habits)` 从唯一数组快照派生出全部统计数字，并提前守住“活跃习惯为 0 时返回 `0%` 而非算出 `NaN`”的除零边界：

```ts
// projects/p2-habit-dashboard-web/src/data/mock-habits.ts（第 63–90 行）
/**
 * 纯函数汇总：从唯一习惯快照派生统计看板指标，杜绝手动同步导致的数字撕裂。
 * 约定：仅将非暂停（status !== "paused"）习惯计入今日活跃完成率分母。
 */
export function computeDashboardSummary(
  habits: readonly HabitItem[],
): DashboardSummary {
  const activeList = habits.filter((item) => item.status !== "paused");
  const completedTodayCount = activeList.filter(
    (item) => item.completedToday,
  ).length;
  const completionRatePercent =
    activeList.length === 0
      ? 0
      : Math.round((completedTodayCount / activeList.length) * 100);
  const longestStreakDays = habits.reduce(
    (max, item) => (item.streakDays > max ? item.streakDays : max),
    0,
  );

  return {
    totalHabits: habits.length,
    activeHabits: activeList.length,
    completedTodayCount,
    completionRatePercent,
    longestStreakDays,
  };
}
```

#### 第 3 步：单条卡片 `HabitCard`、整页组装 `App` 与浏览器入口 `main.tsx`

先看单条习惯卡片 `src/components/HabitCard.tsx`（完整 110 行）里的几个 React 新写法与边界防线：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitCard.tsx（完整 110 行）
import type { HabitCategory, HabitItem, HabitStatus } from "../types/habit";
import { HABIT_CATEGORY_LABELS, HABIT_STATUS_LABELS } from "../types/habit";

export interface HabitCardProps {
  readonly habit: HabitItem;
}

const CATEGORY_BADGE_STYLES: Readonly<Record<HabitCategory, string>> = {
  health: "bg-emerald-50 text-emerald-700",
  learning: "bg-indigo-50 text-indigo-700",
  focus: "bg-amber-50 text-amber-700",
  mindfulness: "bg-sky-50 text-sky-700",
};

const STATUS_BADGE_STYLES: Readonly<Record<HabitStatus, string>> = {
  completed: "bg-emerald-100 text-emerald-800",
  active: "bg-slate-100 text-slate-700",
  paused: "bg-rose-50 text-rose-700",
};

export function HabitCard({ habit }: HabitCardProps) {
  const weeklyPercent =
    habit.targetDaysPerWeek <= 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              (habit.completedDaysThisWeek / habit.targetDaysPerWeek) * 100,
            ),
          ),
        );

  return (
    <article
      data-habit-id={habit.id}
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${CATEGORY_BADGE_STYLES[habit.category]}`}
          >
            {HABIT_CATEGORY_LABELS[habit.category]}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_BADGE_STYLES[habit.status]}`}
          >
            {HABIT_STATUS_LABELS[habit.status]}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-semibold text-slate-900">
          {habit.title}
        </h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          {habit.description}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            本周进度：{habit.completedDaysThisWeek} / {habit.targetDaysPerWeek}{" "}
            天
          </span>
          <span className="font-semibold text-slate-700">{weeklyPercent}%</span>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={weeklyPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${habit.title} 本周完成进度`}
        >
          <div
            className={`h-full rounded-full ${
              habit.status === "paused" ? "bg-slate-300" : "bg-indigo-500"
            }`}
            style={{ width: `${weeklyPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">
            {habit.streakDays > 0
              ? `已连续坚持 ${habit.streakDays} 天`
              : "暂未开启连续记录"}
          </span>
          <span
            className={
              habit.status !== "paused" && habit.completedToday
                ? "font-semibold text-emerald-700"
                : "text-slate-400"
            }
          >
            {habit.status === "paused"
              ? "暂停追踪"
              : habit.completedToday
                ? "今日已打卡"
                : "今日待打卡"}
          </span>
        </div>
      </div>
    </article>
  );
}
```

- **看第 22–33 行的双边夹紧防护（`Math.max` + `Math.min` + `Math.round`）**：`Math.round` 四舍五入取整，外层用 `Math.min(100, ...)` 封顶防超额打卡撑爆进度条，再用 `Math.max(0, ...)` 兜底防负数数据破坏 `aria-valuemin={0}` 与 CSS 宽度！
- **看第 73–77 行的 `role="progressbar"` 与 `aria-*` 属性**：这是 HTML 无障碍语义属性（Accessibility，简称 a11y，将在 `L16` 深入），能让屏幕阅读器把这段进度条清晰朗读给视障用户，同时也是未来 `L18` 编写组件测试时最稳健的语义定位锚点！
- **看第 83 行的“双大括号” `style={{ width: \`${weeklyPercent}%\` }}`**：很多新手第一眼以为双大括号是某种神秘语法，其实完全不是！**外层 `{ ... }`** 是 JSX 表达式插槽，**内层 `{ width: "..." }`** 只是一个普通 JS 对象字面量，因为动态百分比宽度无法提前穷举 Tailwind 静态类名，这里用行内样式对象设置精确宽度。
- **看第 93–105 行的暂停状态优先级防护**：哪怕数据异常出现 `status === "paused"` 且 `completedToday === true`，第 95 行也会先检查 `habit.status !== "paused"`，确保文字显示“暂停追踪”的同时颜色保持低调灰色，绝不误亮绿色高亮！

接着看把整张看板串联起来的根组件 `src/App.tsx`（完整 91 行）——这就是 **`UI = f(state)`** 最直观的企业级组件组装示范：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（完整 91 行）
import { DashboardHeader } from "./components/DashboardHeader";
import { HabitCard } from "./components/HabitCard";
import { SummaryCard } from "./components/SummaryCard";
import {
  computeDashboardSummary,
  INITIAL_HABITS,
  SNAPSHOT_DATE,
} from "./data/mock-habits";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
}

export function App({
  habits = INITIAL_HABITS,
  snapshotDate = SNAPSHOT_DATE,
}: AppProps) {
  const summary = computeDashboardSummary(habits);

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

        <section aria-label="习惯卡片列表">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              我的习惯清单
            </h2>
            <span className="text-xs text-slate-500">
              当前为 L12 静态快照视图 · 点击打卡与多维筛选将在 L13 接入
            </span>
          </div>

          {habits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-medium text-slate-700">
                当前还没有追踪任何习惯
              </p>
              <p className="mt-1 text-sm text-slate-500">
                后续课程中，你将通过表单亲手创建并持久化属于自己的每日习惯。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {habits.map((item) => (
                <HabitCard key={item.id} habit={item} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
```

- **看第 16–20 行**：`App` 接受可选的 `habits` 与 `snapshotDate`（正常启动默认使用 `INITIAL_HABITS`，单元测试里可以轻松传入 `habits={[]}` 或自定义测试快照），并在第 20 行直接用纯函数算出 `summary`——顶部栏、4 张统计卡与下方习惯列表共享**同一份数据真相源**！
- **看第 71–86 行**：用三元条件渲染优雅处理“空习惯列表”兜底画面；有数据时用 `.map()` 批量渲染 `<HabitCard key={item.id} habit={item} />`，严格使用稳定唯一主键 `item.id` 作 `key`。

最后看看极简且严守零 `!` 断言红线的浏览器启动入口 `src/main.tsx`（完整 15 行）：

```tsx
// projects/p2-habit-dashboard-web/src/main.tsx（完整 15 行）
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("未在 index.html 中找到挂载节点 #root，无法启动应用");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- 许多网上脚手架模板会图省事写成 `document.getElementById("root")!`，用非空断言 `!` 蒙住编译器。我们坚持 Phase 1 的工程纪律：**显式判空 `if (rootElement === null)` 并在找不到挂载点时抛出清晰中文报错**，不埋隐蔽运行时雷！
- 其余辅助展示组件 `DashboardHeader.tsx`（46 行）、`SummaryCard.tsx`（32 行）以及完整测试套件 `App.test.tsx`（8 条用例）也已全部落盘于 `projects/p2-habit-dashboard-web/src/`，建议打开通读对照。

### 项目级验收命令与真实输出

在仓库根目录执行以下验收命令：

```powershell
# 1. 类型检查 + Vitest 8 条静态看板/边界/XSS 单元测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 2. 验证 Vite 6 + Tailwind CSS v4 生产构建打包
pnpm --filter @ts-expert/p2-habit-dashboard-web run build

# 3. 本课专项校验 + 全仓库回归校验
pnpm run verify:lesson -- L12
pnpm run verify:all
```

如果你想在真实浏览器里亲眼欣赏刚搭好的 **HabitFlow 静态看板**（并顺手改一行标题文字感受 Vite 秒级 HMR 热更新），可以执行：

```powershell
# 启动本地开发服务器，打开终端提示的 http://localhost:5173/（按 Ctrl+C 停止）
pnpm --filter @ts-expert/p2-habit-dashboard-web run dev
```

**实测验收输出（测试 + 生产构建）：**

```text
 ✓ src/App.test.tsx (8 tests) 13ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
```

```text
vite v6.4.6 building for production...
transforming...
✓ 34 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.48 kB │ gzip:  0.37 kB
dist/assets/index-7_uz1HLG.css   13.79 kB │ gzip:  3.62 kB
dist/assets/index-ALCWoUJ5.js   231.59 kB │ gzip: 72.83 kB
✓ built in 440ms
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：在 `.tsx` 里写 `<div class="card">` 或 `<input>` 没加斜杠，报 `TS2322` 或 `TS17008`
- **根因解析**：JSX 不是原生 HTML，而是编译成 JS 对象调用的严格语法。`class` 是 JS 保留字，React DOM 属性统一改名为 `className`（同理 `<label for="...">` 改名为 `htmlFor`）；而且 JSX 要求每个标签都必须严格成对闭合或自闭合。
- **一步步修复法**：
  1. 把所有 JSX 标签里的 `class=` 替换为 `className=`（注意 `index.html` 是纯 HTML 文件，里面依然写 `class=`）；
  2. 所有无子元素的单标签务必以 `/>` 结尾（如 `<input type="text" />`、`<br />`、`<hr />`）。

### Q2：想在页面打印一个对象写了 `<p>{habit}</p>`，报 `Type 'HabitItem' is not assignable to type 'ReactNode'`
- **根因解析**：JSX 大括号 `{}` 只允许放入可渲染的 `ReactNode`（文字、数字、React 元素、数组或空值/布尔值），React 不知道怎么直接把一个包含多个字段的对象变成界面文字。
- **一步步修复法**：
  1. 明确点出要展示的具体字符串或数字字段，例如 `<p>{habit.title}</p>`；
  2. 如果只是开发期想临时在页面上瞄一眼整坨对象长什么样，可以写成 `<pre>{JSON.stringify(habit, null, 2)}</pre>`（先把对象序列化成字符串，再放进保留原始换行与缩进的 HTML `<pre>` 预格式化文本标签里显示）。

### Q3：用 `.map()` 渲染列表时漏写 `key`，或习惯性填 `key={index}`，甚至想在子组件里读取 `props.key`
- **根因解析**：React 协调器靠 `key` 识别同一份数据在列表增删排序前后的身份对应。数组下标 `index` 在头部插入或删除元素后会全员顺移，导致状态错配；此外 `key` 由 React 内部截留，根本不会透传进子组件的 `props` 对象。
- **一步步修复法**：
  1. 永远在 `.map()` 返回的**最外层元素**上贴上业务稳定唯一主键（如 `<HabitCard key={item.id} habit={item} />`）；
  2. 只有在列表**绝对静态永不增删排序**时才勉强允许下标，日常业务请直接养成用 `item.id` 的肌肉记忆；
  3. 如果子组件内部确实需要用到 ID，请通过普通字段（如 `habit.id` 或 `habitId={item.id}`）传递。

### Q4：在 `p2-habit-dashboard-web` 里用 `tsx src/main.tsx` 运行报 `ReferenceError: document is not defined`，或看 `vite dev` 画面正常就跳过 `typecheck`
- **根因解析**：① `tsx` 是运行在 **Node.js** 里的命令行工具，Node 里没有浏览器 `document` 对象；前端网页应用必须交给 `vite` 启动开发服务器并在浏览器里运行；② Vite 开发期追求毫秒级热更新，默认只做语法转译、**不做完整 TS 类型检查**。
- **一步步修复法**：
  1. 启动网页预览用 `pnpm --filter @ts-expert/p2-habit-dashboard-web run dev`，跑自动化测试用 `run test`；
  2. 每次改完代码准备收工前，务必显式跑一遍 `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` 做严格类型安检！

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：为什么说当页面交互入口和联动区域变多时，“命令式手动操作 DOM”几乎必然发生状态与界面撕裂，而 React 的 `UI = f(state)` 能从根上消除这个问题？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为命令式写法把界面维护成本变成了**“操作入口数 × 联动 DOM 区域数”的乘法关系**，开发者必须在每个事件处理函数里人工同步每一处节点，漏写一行就会导致前后矛盾；而 `UI = f(state)` 把整张界面定义为**当前唯一数据状态的纯函数映射**，无论上游有多少入口修改状态，最终都通过同一份组件函数重新推导全部区域，从结构上保证 100% 一致。
- **原理解析**：React 配合虚拟 DOM 与协调（Reconciliation）机制，既让开发者享受“只管更新数据、不用手找 DOM”的声明式简单性，又能在底层自动算出最小差异精准更新真实 DOM，避免整页重建的性能浪费。

</details>

**题 2**：关于 JSX，下面哪两项说法是**错误**的？请说明理由。
- A. 浏览器引擎不能直接执行 `.tsx` 里的 JSX，必须先经编译器转换为 `jsx(...)` 等 JS 函数调用。
- B. `<StatusBadge label="已打卡" />` 在运行后会直接变成一段 HTML 字符串 `"<span>已打卡</span>"`。
- C. JSX 的大括号 `{}` 里可以直接写 `if (done) { return "完成"; }` 语句。
- D. 原生标签首字母小写（如 `<div>`）编译后 `type` 是字符串，自定义组件首字母大写（如 `<HabitCard />`）编译后 `type` 是函数引用。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**B 和 C 是错误的**（A 和 D 正确）。
- **原理解析**：
  - **B 错**：`<StatusBadge ... />` 编译运行后产出的是一个轻量级纯 JS 对象 **`ReactElement`**（含 `$$typeof`、`type`、`key`、`props`），而不是 HTML 字符串！只有在真正挂载到浏览器或调用 `renderToStaticMarkup` 时，React 才会执行组件函数并生成真实 DOM 或 HTML。
  - **C 错**：JSX 的 `{}` 编译后是 JS 函数参数位，只能放入有求值结果的**表达式**（如三元运算符 `done ? "完成" : "待办"`、`&&`、`.map()`），不能直接写 `if`/`for` 语句块。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 React + TypeScript 组件代码里藏着 **3 处典型错误**（既有编译报错，也有单向数据流违规），请先不运行，把它们全部揪出来并写出修复版：

```tsx
interface TaskListProps {
  readonly heading: string;
  readonly tasks: readonly { readonly id: string; readonly title: string }[];
}

function TaskList(props: TaskListProps) {
  props.heading = props.heading.trim();

  return (
    <div class="box">
      <h2>{props.heading}</h2>
      <ul>
        {props.tasks.map((task) => (
          <li key={task.id}>{task}</li>
        ))}
      </ul>
    </div>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **第 7 行 `props.heading = ...`**：违反单向数据流，直接篡改父级传入的只读 `props` 属性，编译期报 `TS2540`；应把清洗结果存进新的局部常量 `const cleanHeading = props.heading.trim();`。
  2. **第 10 行 `<div class="box">`**: JSX 中样式属性名必须写 `className`，写 `class` 会触发 `TS2322`。
  3. **第 14 行 `<li>{task}</li>`**：把整个对象 `task` 直接塞进了 JSX 插槽，不满足 `ReactNode` 类型，编译期报 `TS2322`；应明确渲染字段 `{task.title}`。
- **推荐修复写法**：
```tsx
function TaskList({ heading, tasks }: TaskListProps) {
  const cleanHeading = heading.trim();

  return (
    <div className="box">
      <h2>{cleanHeading}</h2>
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>{task.title}</li>
        ))}
      </ul>
    </div>
  );
}
```

</details>

**题 4（成长期 AI Code Review 实战）**：假设你让 AI 帮忙写了一个“习惯列表”静态展示组件，它吐出了下面这段代码。请扮演严谨的 Code Reviewer，揪出其中 **3 处高危工程隐患**：

```tsx
export function HabitPreviewList(props: any) {
  return (
    <ul>
      {props.items.map((item: any, index: number) => (
        <li
          key={index}
          dangerouslySetInnerHTML={{ __html: item.title }}
        />
      ))}
    </ul>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处高危隐患**：
  1. **类型逃生舱（第 1、4 行 `props: any` / `item: any`）**：彻底关掉了 TS 类型检查，父组件漏传 `items` 或拼错 `item.title` 全都静默放行，运行时直接白屏崩溃。
  2. **滥用数组下标 `key={index}`（第 6 行）**：列表增删排序时会导致 React 身份追踪错位，必须使用稳定的业务主键 `item.id`。
  3. **高危 XSS 漏洞（第 7 行 `dangerouslySetInnerHTML`）**：这是 React 刻意起得吓人的“危险逃生口”，它会绕过 React 默认的 HTML 自动转义，直接把 `item.title` 当原始 HTML 注入浏览器，一旦数据含 `<script>` 立刻中招！普通标题必须直接用 `{item.title}` 渲染。
- **合格重写写法**：
```tsx
interface HabitPreviewItem {
  readonly id: string;
  readonly title: string;
}

interface HabitPreviewListProps {
  readonly items: readonly HabitPreviewItem[];
}

export function HabitPreviewList({ items }: HabitPreviewListProps) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.title}</li>
      ))}
    </ul>
  );
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p2-habit-dashboard-web` 思维框架下，独立设计并编写一个无状态统计徽章组件 `CategoryLegend`（分类图例条）：
- **输入契约**：接收 `readonly habits: readonly HabitItem[]`；
- **渲染规则**：按 4 个固定分类顺序 `["health", "learning", "focus", "mindfulness"]` 渲染出 4 个徽章，每个徽章显示“分类中文名 + 该分类下习惯数量”（例如 `技术精进：2 项`），且每个徽章必须拥有唯一 `key={category}`；
- **验收测试**：用 Vitest + `renderToStaticMarkup` 写出至少 1 条 AAA 单元测试，验证传入 `INITIAL_HABITS` 时正确渲染出 `健康体能：1 项`、`技术精进：2 项`、`深度专注：1 项`、`身心平衡：1 项`。

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. 定义常量数组 `CATEGORY_ORDER: readonly HabitCategory[]` 固定展示顺序；
  2. 在组件函数内纯函数统计每个分类的数量（无副作用、绝不修改 `habits`）；
  3. 用 `.map()` 配合 `key={category}` 渲染 4 个徽章，并复用 `HABIT_CATEGORY_LABELS[category]`；
  4. 编写 Vitest 测试，验证默认快照与空数组下各分类归零。
- **完整参考实现**：
```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { INITIAL_HABITS } from "./data/mock-habits";
import type { HabitCategory, HabitItem } from "./types/habit";
import { HABIT_CATEGORY_LABELS } from "./types/habit";

const CATEGORY_ORDER: readonly HabitCategory[] = [
  "health",
  "learning",
  "focus",
  "mindfulness",
];

interface CategoryLegendProps {
  readonly habits: readonly HabitItem[];
}

export function CategoryLegend({ habits }: CategoryLegendProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {CATEGORY_ORDER.map((category) => {
        const count = habits.filter((item) => item.category === category).length;
        return (
          <li
            key={category}
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
          >
            {HABIT_CATEGORY_LABELS[category]}：{count} 项
          </li>
        );
      })}
    </ul>
  );
}

describe("CategoryLegend — 分类图例条", () => {
  it("应准确统计并渲染默认习惯快照的 4 个分类计数", () => {
    // Act
    const html = renderToStaticMarkup(<CategoryLegend habits={INITIAL_HABITS} />);

    // Assert
    expect(html).toContain("健康体能：1 项");
    expect(html).toContain("技术精进：2 项");
    expect(html).toContain("深度专注：1 项");
    expect(html).toContain("身心平衡：1 项");
  });

  it("在传入空习惯数组时，4 个分类计数应全部归零为 0 项", () => {
    // Act
    const html = renderToStaticMarkup(<CategoryLegend habits={[]} />);

    // Assert
    expect(html).toContain("健康体能：0 项");
    expect(html).toContain("技术精进：0 项");
    expect(html).toContain("深度专注：0 项");
    expect(html).toContain("身心平衡：0 项");
  });
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **浏览器渲染直觉**：HTML → DOM 树 + CSSOM → 渲染树 → 重排（改布局，贵）→ 重绘（改颜色，便宜）；避免零散手改真实 DOM。
2. **React 第一性原理**：永远用 `UI = f(state)` 思考界面——只维护唯一状态快照，让纯函数组件一次性推导出整张画面，彻底消灭状态撕裂，同时默认享有 JSX 防 XSS 自动转义。
3. **破除 JSX 魔法**：JSX 不是 HTML 字符串，编译后就是 `jsx(...)` 函数调用，产出带 `Symbol` 防伪章的轻量纯 JS 对象 `ReactElement`（虚拟 DOM 图纸）。
4. **单向数据流与强类型 `Props`**：`Props` 必须标 `readonly` 只读不改；`{}` 插槽只放合法 `ReactNode`；列表渲染永远用稳定唯一主键（如 `item.id`）当 `key`。
5. **Vite 工程纪律**：Vite 开发时靠原生 ESM + HMR 实现秒级刷新，但跳过完整 TS 检查——提交和构建前必须显式跑 `typecheck`（`tsc --noEmit`）与 `test`！

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| HTML 与 CSS（HyperText Markup Language / Cascading Style Sheets） | HTML 用尖括号标签搭网页内容骨架，CSS 用样式规则给骨架做颜色、间距与排版装修 |
| DOM 树与节点（DOM Tree / Node） | 浏览器把 HTML 解析后在内存中建成的倒挂树状对象，每个标签或文字都是一个节点 |
| CSSOM 与渲染树（CSSOM / Render Tree） | 样式规则树叫 CSSOM；DOM 树与 CSSOM 合并去掉隐藏项后的待绘制清单叫渲染树 |
| 重排与重绘（Reflow / Layout & Repaint） | 改变位置尺寸重新排版叫重排（贵）；仅换颜色背景不影响位置叫重绘（较便宜） |
| 跨站脚本攻击与 HTML 转义（XSS / HTML Escaping） | 恶意 `<script>` 伪装文字偷跑叫 XSS；自动把 `<`/`>` 换成 `&lt;`/`&gt;` 当纯文本展示叫转义 |
| 声明式 UI 与 `UI = f(state)`（Declarative UI） | 把界面写成“输入当前数据快照、输出画面描述”的纯函数，杜绝手改多处 DOM 撕裂 |
| React 与函数组件（React / Function Component） | 主流声明式 UI 库；首字母大写、接收 `props` 并返回 JSX 界面的普通 TS 函数 |
| JSX / TSX 与自动 JSX 运行时（JSX / TSX / `react-jsx`） | 类似 HTML 的语法糖（TS 版后缀 `.tsx`）；`react-jsx` 编译期自动注入 `jsx()` 调用 |
| React 元素、虚拟 DOM 与 `Symbol` 防伪标签（`ReactElement` / Virtual DOM） | JSX 编译执行后产出的轻量 JS 对象图纸，带无法被 JSON 伪造的内部 `Symbol` 标记 |
| 协调、挂载与根节点（Reconciliation / Mounting / `createRoot`） | `createRoot` 接管 `#root` 首次画出页面叫挂载；后续对比新旧图纸局部打补丁叫协调 |
| 组件属性、单向数据流与参数解构（`Props` / One-Way Data Flow） | 父传子的只读配置对象叫 `Props`，只能自上而下单向流动，常用 `{ a, b }` 简洁解构 |
| `ReactNode` 与 `children` 插槽 | 允许渲染进 JSX 的全部合法内容联合类型叫 `ReactNode`；开闭标签中间的内容自动传入 `children` |
| 列表渲染与唯一键（List Rendering / `key`） | 用 `.map()` 批量渲染元素列表；`key` 是帮 React 认清身份的稳定主键，忌滥用下标 `index` |
| Vite、热模块替换与生产构建（Vite / HMR / Bundle） | 开发期用原生 ESM 按需编译并支持秒级无刷新局部更新（HMR），上线前打包瘦身至 `dist/` |
| 单页应用与严格模式组件（SPA / `<StrictMode>`） | 单 `index.html` 由 JS 接管渲染的 Web 应用叫 SPA；`<StrictMode>` 是开发期体检护罩 |
| Tailwind CSS 与原子化工具类（Tailwind CSS / Utility-First） | 直接在 `className` 组合短小单一职责样式类（如 `p-5`、`rounded-xl`），告别 CSS 命名冲突 |
| `renderToStaticMarkup`、打包器解析与 ARIA 无障碍属性 | 同步把组件渲染成静态 HTML 字符串用于演示测试；`Bundler` 交给 Vite 解析模块；`aria-*` 提升无障碍语义 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期启航：受约束的初级结对搭档）

恭喜你从 Phase 2 正式步入《AI 辅助开发规范》的 **阶段二：成长期（主控设计与审查）**！从今天开始，AI 的角色升级为你的**“受约束的初级结对搭档”**——**架构拆分和类型契约必须由你拍板，样板 UI 可以让 AI 提速，但每一行 AI 代码都必须经过你的火眼金睛审查！**

- **推荐这样用 AI（绿灯行为 · 契约先行组件生成模板）**：
  - 先自己画好组件树并亲手敲出 `interface XxxProps` 强类型契约，再把契约发给 AI 让它辅助编写静态 JSX 结构与 Tailwind 样式：
    > “我正在开发 `projects/p2-habit-dashboard-web`（Vite 6 + React 19 + TS 严格模式 + Tailwind CSS v4）。我已经设计好了组件 Props 契约：`[贴出你的 interface XxxProps]`。请**严格按照这个契约**帮我实现纯展示函数组件（仅做 `UI = f(state)` 静态渲染）：① 禁止使用 `any`、`as` 和 `!` 非空断言；② 禁止引入 `useState` 或 `useEffect`；③ 列表渲染必须用稳定业务 ID 作 `key`；④ 严禁使用 `dangerouslySetInnerHTML`。”
  - 拿到 AI 代码后，重点做 **4 项人工前端审查**：① 有无偷塞 `any` 或改坏你的 `readonly` 契约？② 有无滥用 `key={index}`？③ 有无把 `class` 误写成原生 HTML 或偷用 `dangerouslySetInnerHTML`？④ 跑一遍 `typecheck` 和 `test` 确认全绿！
  - 你还可以把写好的纯函数与组件 Props 契约发给 AI，让它**辅助补充边界测试用例**（例如目标为 `0`、负数进度、空列表、暂停冲突与 XSS 输入），并用 `L11` 学过的“故意改坏一行代码看红灯”反向排查 AI 是否写出永真测试！
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 不画组件树、不写 `Props` 接口，直接甩一句“帮我做一个 React 习惯追踪看板”让 AI 一把梭吐出几百行夹杂乱七八糟 Hook 的黑盒巨型组件；
  - ❌ 看到浏览器画面能显示，就不跑 `tsc --noEmit` 直接把 AI 生成的前端代码合入项目！

### 下节预告
今天的 `HabitFlow` 看板已经长得像模像样，但它现在还只是一张“静态快照”——点了卡片还不能真的打卡、也不能按分类筛选！

下一课 **`L13`：状态心智模型与不可变更新：`useState` 与 `useReducer`** 将带你解开 React 最容易让新手怀疑人生的反直觉谜题：**为什么调用 `setCount(count + 1)` 之后立刻 `console.log(count)` 打印出来的居然还是旧数字？** 我们还会亲手为 `P2` 接入实时打卡与多维筛选，让整个看板真正“活”起来！下节课见！
