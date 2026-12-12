# `L03`：像侦探一样查错：VS Code 断点调试与阅读调用栈

> **所属阶段**：`Phase 0 - 编程核心心智、运行原理与环境破冰` | **预计耗时**：`60–85 分钟` | **难度**：`★★☆☆☆`
> **前置课程**：[L01](../L01-how-code-runs-and-setup/02-lesson.md)、[L02](../L02-why-typescript-compile-vs-runtime/02-lesson.md) | **关联 Demo**：`demos/L03-D01-buggy-calculator-debug`、`demos/L03-D02-reading-stack-trace` | **关联项目**：`无（本课同时沉淀仓库级 .vscode/launch.json 调试配置，服务后续 P1–P6 全部实战项目）`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **分清三类错误的边界**：准确说清“语法错误（`L01`）”“编译期类型错误（`L02`）”与“编译全绿但算错钱的逻辑 Bug（`L03`）”各自归谁管。
- [ ] **熟练操作 VS Code 断点调试器**：会用“JavaScript 调试终端”或一键 `F5` 启动调试，熟练使用断点、`F10`（步过）、`F11`（步入）、`Shift+F11`（步出）、`F5`（继续）、Variables/Watch 面板与条件断点，独立抓出 3 个隐蔽逻辑 Bug。
- [ ] **3 秒看懂任意同步（代码按顺序逐行执行、暂不涉及网络等待等异步跳转）`Error.stack` 报错堆栈**：能用“叠盘子”模型解释函数调用栈的入栈/出栈顺序，从满屏英文红字里跳过系统帧，精准锁定直接崩溃点与上游传错参数的调用者。
- [ ] **践行新手期 AI 侦探协作法**：学会让 AI 帮你列“排查假设清单与推荐断点行”，再亲手进调试器验证，而不是直接把代码丢给 AI 要成品答案。

### 课前 1 分钟环境检查
在仓库根目录打开 VS Code 集成终端，运行以下命令确认基础环境与前两课 Demo 一切正常：

```powershell
node -v; pnpm -v; pnpm run verify:lesson -- L02
```

确认能看到 Node.js（`>= v22.14.0`）、pnpm（`>= 10.0.0`）版本号，以及 `L02` 校验输出 `✅ 全部校验通过！`，就可以正式开启今天的“代码侦探课”！

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课你刚见识了 TypeScript 编译器（`tsc --noEmit`）的威力——拼错属性名、把文字传给数字，起飞前立刻亮红灯拦停。于是很多新手会产生一种错觉：“太好了！以后只要 `tsc --noEmit` 零报错，我的程序就肯定没 Bug 了吧？”

现实往往会狠狠上一课。看看下面这个电商结账翻车现场：

- 运营定下规则：**商品小计满 100 元（含 100 元）免 12 元运费；会员享 8 折优惠**。
- 新人小王用 TypeScript 写完计费代码，执行 `tsc --noEmit`——**0 报错！**
- 跑了一笔测试单（1 件 80 元商品，非会员），算出 `92` 元——**完全正确！**
- 结果一上线，买 100 元商品的顾客被多收了 12 元运费；更惨的是，买 200 元商品的会员本该付 `160` 元，系统竟然只收了 **`40` 元**（把 8 折算成了 2 折白送）！

> **新术语解释**：**逻辑错误（Logic Bug）** —— 代码的语法完全合法、TypeScript 类型检查全部通过、程序运行起来也不会崩溃报错，但算出来的业务结果和现实需求对不上。就像一份字迹工整、格式满分的算术作业，每一行都是合法数字，但你把“减 20%”写成了“减 80%”。

遇到这种“编译器看不出、程序也不崩，就是结果不对”的逻辑 Bug，大多数新手的第一反应是满屏幕狂塞 `console.log("到这里了 1")`、`console.log("a=", a)`，改一次代码、保存、重跑，猜错了位置又得再改再跑，最后满屏日志挤成一团还忘删干净。

今天，我们要彻底告别“盲人摸象式 `console.log`”，掌握资深全栈工程师最核心的破案武器：**VS Code 断点调试器** 与 **调用栈与报错堆栈（Call Stack / Error Stack Trace）解剖术**！

---

## 3. 核心概念精讲

### 3.1 为什么专业工程师优先用调试器，而不是到处塞 `console.log`？

> **新术语解释**：**调试与调试器（Debugging / Debugger）** —— 像侦探一样逐步追踪程序内部数据变化、寻找并修复 Bug 根因的过程叫做**调试**；能够让正在运行的程序在指定行“踩刹车暂停”，并让你实时查看所有变量数值的专用工具叫做**调试器**。

我们先用一个生活类比把两者的差距看透：
- **满屏塞 `console.log`**：像在案发现场装了几台“只能提前固定位置、定时抓拍一张静态照片”的相机。如果真凶刚好没从镜头前走过，或者你忘了拍抽屉里面，就只能重新布控、把整个案发过程再演一遍。
- **使用 VS Code 断点调试器**：像直接拥有一台带**“随时按暂停、逐帧慢动作播放、暂停时可以随便拉开桌上每个抽屉查看证物”**的高清现场回放仪——你不用改动一行业务代码，就能把程序定格在任意一行，把所有变量的值看得清清楚楚。

> **类比边界提醒**：普通监控录像机只能“回看已经发生的历史”，而真实调试器暂停的是**正在电脑内存里活生生运行着的程序**——你甚至可以在暂停时顺手测试一个临时表达式来验证猜想。但请注意：即便你在调试面板里临时改了某个变量的内存值，它**不会**自动修改你硬盘上的 `.ts` 源码；查清根因后，仍需要回到代码编辑器改源码并保存。

先花 30 秒把前 3 课遇到的三类错误摆在一张表里，彻底理清“谁负责抓哪类问题”：

| 错误类型 | 典型例子 | 谁能发现它？ | 发生阶段 |
| :--- | :--- | :--- | :--- |
| **语法错误（`L01`）** | 漏掉右引号、错用中文分号 | `tsc` 与 `tsx` 立刻报错 | 编写 / 编译期 |
| **类型错误（`L02`）** | 把 `"100"` 传给 `number` 参数、拼错属性名 | `tsc --noEmit`（以及 VS Code 红波浪线） | 编译期 |
| **逻辑错误（`L03`）** | `>` 漏写 `=`、漏乘数量、8 折写反成 2 折 | **编译器管不了！**必须靠**断点调试器**与**自动化测试** | 运行时（业务结果异常） |

---

### 3.2 VS Code 断点调试四件套（零门槛上手）

在 VS Code 里像侦探一样查错，只需要认识 **4 个核心工具**：

1. **断点（Breakpoint）**
   > **新术语解释**：**断点（Breakpoint）** —— 你用鼠标在 VS Code 代码行号最左侧空白处点下的那个**小红点**。它相当于给程序立了一块“前方红灯，到此刹车”的指示牌。

   **新手最容易踩的第一个大坑：断点停在某一行，说明这一行已经算完了吗？**
   - **恰恰相反！** 断点是画在代码行**前面**的**十字路口停止线**。
   - 当黄色高亮条稳稳停在第 49 行 `const subtotal = calculateSubtotal(order.items);` 时，意思是：**“程序马上就要执行第 49 行了，但此刻还没执行！”**
   - 所以你此刻去看左侧变量面板，`subtotal` 还是 `undefined`（尚未赋值）——这完全正常，不是函数算错了！只有等你再按一次前进键跨过第 49 行，计算结果才会写进 `subtotal`。

2. **单步执行遥控器（Stepping：4 个高频快捷键）**
   > **新术语解释**：**单步执行（Stepping）** —— 程序在断点处刹停后，由你手持遥控器指挥它慢动作一步步往前走的 4 个核心操作：`Step Over`（单步跳过）、`Step Into`（单步步入）、`Step Out`（单步跳出）与 `Continue`（继续运行）。

   下面这张决策图，能帮你一秒钟决定此刻该按哪个键（再也不用怕乱按 `F11` 掉进底层源码迷路！）：

```mermaid
flowchart LR
  P["程序停在黄色高亮行<br/>(即将执行这一行)"] --> Q1{"这一行调用了<br/>我自己写的函数吗?"}
  Q1 -- "否 / 是系统自带函数<br/>(如 console.log)" --> OVER["按 F10 (Step Over 单步跳过)<br/>直接执行完这一行，停在下一行"]
  Q1 -- "是，我想钻进去<br/>看它内部怎么算" --> INTO["按 F11 (Step Into 单步步入)<br/>跳进该函数第 1 行逐行排查"]
  INTO --> Q2{"查清原因了 /<br/>不小心钻太深?"}
  Q2 -- "立刻退回外层" --> OUT["按 Shift+F11 (Step Out 单步跳出)<br/>跑完当前函数，直接回到调用者"]
  OVER --> Q3{"本段查完了，<br/>想快进到下个断点?"}
  Q3 -- "继续飞奔" --> CONT["按 F5 (Continue 继续)<br/>恢复全速直到下一个红点或结束"]
```

   - **生活类比**：就像校对自己的论文——遇到自己写的子章节（自己写的函数），翻进去逐字细查（`F11` 步入）；遇到引用的《新华字典》词条（`console.log`、`Math.round` 等官方自带工具），默认字典没印错，直接扫过看结果就行（`F10` 跳过）；万一不小心翻进了字典深处，按 `Shift+F11`（跳出）一键退回刚才那页！
   - **类比边界提醒**：以后在 Phase 1 学到高阶函数（把你自己写的函数当参数传给系统方法）时，直接按 `F10` 会跨过你传入的回调逻辑；那时只需要在你自己的回调函数体内**提前点一个小红点，然后按 `F5`** 就能精准直达，不必狂按 `F11`。

3. **变量面板与监视（Variables / Watch）**
   > **新术语解释**：**变量面板与监视（Variables / Watch）** —— 程序暂停时，VS Code 左侧调试栏的 **Variables（变量）** 面板会自动列出当前函数里所有变量的实时值；而 **Watch（监视）** 面板像“侦探黑板”，允许你手动钉上某个你重点关心的表达式（例如 `item.unitPrice * item.quantity`），每走一步自动帮你重算。

4. **条件断点（Conditional Breakpoint）**
   > **新术语解释**：**条件断点（Conditional Breakpoint）** —— 给普通小红点加一条触发规则的“智能拦截器”。右键点击行号左侧的小红点，选择 **“编辑断点（Edit Breakpoint）”**，填入条件（例如 `item.quantity > 1`），程序只有在条件成立时才会刹车暂停。

   想象一个循环要跑 1000 次，只有第 857 次数据异常——有了条件断点，你不用手按 856 次 `F5`，一秒直达案发现场！

---

### 3.3 调用栈（Call Stack）：把函数嵌套想象成“餐厅叠盘子”

程序很少只由一个函数完成任务，通常是 **函数 A 调用函数 B，函数 B 再调用函数 C，函数 C 再调用函数 D**。Node.js 怎么记住“D 干完活后该回到 C 的哪一行继续？C 干完活后又该回到 B 的哪一行？”答案就是 **调用栈**。

> **新术语解释**：**调用栈（Call Stack）** —— 运行时用来记录“此刻正处在哪个函数里、它是被谁一路调用进来的”那摞记录清单，严格遵守**后进先出（LIFO）**规矩；里面的每一层记录叫做一个 **栈帧（Stack Frame）**，保存着这一次函数调用的参数、局部变量和当前停靠行号。

- **生活化类比**：就像餐厅后厨洗碗池边的一摞盘子——
  1. 最先放进去的 `runOrderPipeline` 压在最底下（入栈 1）；
  2. 它调用 `processOrderCheckout`，第二个盘子叠在上面（入栈 2）；
  3. 再调用 `validateOrderPricing`（入栈 3）→ 再调用 `assertValidDiscountRate`（入栈 4），压在最顶上！
  4. **收盘子只能从最顶上拿**：必须等最顶上的 `assertValidDiscountRate` 先干完活离开（出栈 4），下面一层才能继续往下走，最后 `runOrderPipeline` 才结束（出栈 1）。

```mermaid
flowchart TD
  subgraph PUSH["正常运行：函数层层调用（入栈 Push）"]
    direction TB
    F4["栈顶 [栈帧 4] assertValidDiscountRate(1.5)<br/>⬅️ 此刻正在这里执行 / 抛错案发现场"]
    F3["[栈帧 3] validateOrderPricing(order)"]
    F2["[栈帧 2] processOrderCheckout(order)"]
    F1["栈底 [栈帧 1] runOrderPipeline(order)"]
    F4 -. "由谁调用" .-> F3
    F3 -. "由谁调用" .-> F2
    F2 -. "由谁调用" .-> F1
  end

  subgraph TRACE["一旦在栈顶 throw new Error(...)"]
    direction TB
    T1["Error.stack 从上往下拍下整摞盘子："]
    T2["第 1 行：at assertValidDiscountRate (src/index.ts:13)"]
    T3["第 2 行：at validateOrderPricing (src/index.ts:21)"]
    T4["第 3 行：at processOrderCheckout (src/index.ts:28)"]
    T5["第 4 行：at runOrderPipeline (src/index.ts:37)"]
    T1 --> T2 --> T3 --> T4 --> T5
  end

  PUSH --> TRACE
```

---

### 3.4 阅读报错堆栈（Error Stack Trace）：3 秒锁定真凶口诀

> **新术语解释**：**报错堆栈（Error Stack Trace）** —— 当程序在运行期抛出异常时，Node.js 把那一瞬间调用栈里叠着的所有栈帧**从栈顶到栈底**拍成一张文字清单打印出来，清晰标明每一层的函数名、文件路径、行号和列号。

- **生活化类比**：报错堆栈就像快递包裹破损后的**倒序流转追责单**——
  - **最顶上第 1 行**：包裹摔碎的最后那个网点（直接抛出报错的代码行）；
  - **往下每走一行**：它的上一站发货网点（是谁调用了上面这个函数）；
  - **最底下带 `node:internal/...` 的行**：国家高速公路系统本身（Node.js 内部启动代码）——路一般没坏，查案时先跳过！

> **类比边界提醒**：很多新手一看到报错堆栈第 1 行，就拼命盯着第 1 行的函数改来改去，怎么看都没写错——因为**第 1 行往往只是“发现坏数据并拉警报的安检员”**，真正把坏数据（比如 `discountRate: 1.5`）传进来的**上游幕后主谋**，常常藏在往下数第 2、3、4 帧的调用者里！所以读栈口诀是：**从上往下读，跳过 `node:internal`，先看第 1 个自己文件行了解“为什么报错”，再顺着往下找“谁传了坏数据”**。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务框架干扰，我们把今天的两大武器分别做成了两个纯同步（顺序逐行执行、不牵扯异步等待）、零外部依赖的最小化实验靶场，并已经在仓库根目录为你预置好了免踩坑的 `.vscode/launch.json` 调试配置。

### 4.1 Demo 1：电商账单计算器 · VS Code 断点侦探靶场

- **所在目录**：`demos/L03-D01-buggy-calculator-debug/`
- **本 Demo 只讲透一件事**：亲眼确认“TS 编译检查 0 报错也能算错钱”，并亲手用 VS Code 断点调试器在不加一行 `console.log` 的情况下抓出 3 个经典逻辑 Bug。

#### 第 1 步：先运行看效果
在仓库根目录打开终端，分别执行类型检查与运行命令：

```powershell
pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck
pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run start
```

**预期输出（注意：`typecheck` 零报错通过，但 `start` 巡检出 3 笔订单算错了钱！）：**

```text
=== L03-D01：电商账单计算器 · 断点侦探靶场 ===

案件 1（正常基线：1 件 80 元，非会员）
  预期实付：92 元 | 当前算出：92 元
  校验结论：✅ 与预期一致

案件 2（多件购买：2 件 60 元，非会员）
  预期实付：120 元 | 当前算出：72 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

案件 3（临界满额：1 件 100 元，非会员）
  预期实付：100 元 | 当前算出：112 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

案件 4（会员 8 折：1 件 200 元，会员）
  预期实付：160 元 | 当前算出：40 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

=== 巡检汇总：共检测 4 笔订单，发现 3 处金额异常 ===
提示：请按 L03 教程在 VS Code 打上红点断点，像侦探一样逐个捉出真凶！
```

#### 第 2 步：认识本 Demo 新语法 + 逐段拆解源码（零跳步）
在看完整代码前，先用 30 秒把源码里首次出现的 3 个极简基础语法用人话讲清：

> **新术语解释**：
> 1. **数组与 `for...of` 循环（Array / `for...of` Loop）** —— **数组**是用中括号 `[...]` 按顺序排成一队的列表（如 `CartItem[]` 表示“由多条购物车商品组成的列表”，`.length` 表示列表里共有几项）；**`for (const item of items)`** 则是把列表里的每一项依次拿出来，重复执行大括号里的计算。
> 2. **条件分支（`if...else` Statement）** —— 根据括号里的判断条件是真（`true`）还是假（`false`），决定代码走哪条岔路（如 `if (subtotal > 100) { ... }`）。
> 3. **可重新赋值变量 `let` 与严格相等 `===`** —— 前两课用的 `const` 像“贴死的标签”，赋值后不能换新值；而 `let subtotal = 0;` 允许在循环里不断把累加后的新数值写回 `subtotal`。`===` 用来严格判断左右两边的值和类型是否完全相等。

现在打开 `demos/L03-D01-buggy-calculator-debug/src/index.ts`，我们来分段细看完整源码（共 103 行，**零省略**）：

**片段 A：数据蓝图与 3 个核心计费小函数（第 1–54 行）**

```ts
// demos/L03-D01-buggy-calculator-debug/src/index.ts (第 1–54 行)
// L03-D01：电商账单计算器 · VS Code 断点侦探靶场
// 说明：本文件语法与 TypeScript 类型 100% 合法（tsc --noEmit 零报错），
// 但故意埋有 3 个隐蔽的业务逻辑 Bug，请你用 VS Code 断点调试器把它们逐一揪出来！

type CartItem = {
  name: string;
  unitPrice: number;
  quantity: number;
};

type OrderCase = {
  caseName: string;
  items: CartItem[];
  isMember: boolean;
  expectedTotal: number;
};

// 规则 1：商品小计 = 每件商品（单价 × 数量）之和
function calculateSubtotal(items: CartItem[]): number {
  let subtotal = 0;
  for (const item of items) {
    // 🔎 侦探提示：试着在这里打断点（或条件断点 item.quantity > 1）观察 subtotal 变化
    subtotal = subtotal + item.unitPrice;
  }
  return subtotal;
}

// 规则 2：折前商品小计满 100 元（含 100 元）免运费，否则收 12 元运费
function calculateShippingFee(subtotal: number): number {
  // 🔎 侦探提示：试着按 F11 步入这里，看看 subtotal 刚好等于 100 时走了哪条路
  if (subtotal > 100) {
    return 0;
  }
  return 12;
}

// 规则 3：会员享商品小计 8 折（即实付 80%，省去 20%），非会员按原价计算
function applyMemberDiscount(subtotal: number, isMember: boolean): number {
  if (isMember) {
    // 🔎 侦探提示：步入这里后盯紧 Variables 面板里的 discountAmount 数值
    const discountAmount = subtotal * 0.8;
    return subtotal - discountAmount;
  }
  return subtotal;
}

// 汇总计算：先算商品小计 -> 按折前小计算运费 -> 会员打折 -> 加上运费
function calculateOrderTotal(order: OrderCase): number {
  const subtotal = calculateSubtotal(order.items);
  const shippingFee = calculateShippingFee(subtotal);
  const discountedSubtotal = applyMemberDiscount(subtotal, order.isMember);
  const finalTotal = discountedSubtotal + shippingFee;
  return finalTotal;
}
```

**片段 B：4 笔对照测试案件与巡检打印（第 56–103 行）**

```ts
// demos/L03-D01-buggy-calculator-debug/src/index.ts (第 56–103 行)
const orderCases: OrderCase[] = [
  {
    caseName: "案件 1（正常基线：1 件 80 元，非会员）",
    items: [{ name: "桌面小风扇", unitPrice: 80, quantity: 1 }],
    isMember: false,
    expectedTotal: 92, // 小计 80 + 运费 12 = 92
  },
  {
    caseName: "案件 2（多件购买：2 件 60 元，非会员）",
    items: [{ name: "降噪耳机垫", unitPrice: 60, quantity: 2 }],
    isMember: false,
    expectedTotal: 120, // 小计 120（满 100 免邮）+ 运费 0 = 120
  },
  {
    caseName: "案件 3（临界满额：1 件 100 元，非会员）",
    items: [{ name: "机械键盘腕托", unitPrice: 100, quantity: 1 }],
    isMember: false,
    expectedTotal: 100, // 小计 100（含 100 免邮）+ 运费 0 = 100
  },
  {
    caseName: "案件 4（会员 8 折：1 件 200 元，会员）",
    items: [{ name: "人体工学鼠标", unitPrice: 200, quantity: 1 }],
    isMember: true,
    expectedTotal: 160, // 小计 200 × 8 折 = 160，满 100 免邮 = 160
  },
];

console.log("=== L03-D01：电商账单计算器 · 断点侦探靶场 ===");

let bugCount = 0;
for (const order of orderCases) {
  const actualTotal = calculateOrderTotal(order);
  const isMatched = actualTotal === order.expectedTotal;

  console.log(`\n${order.caseName}`);
  console.log(`  预期实付：${order.expectedTotal} 元 | 当前算出：${actualTotal} 元`);
  if (isMatched) {
    console.log("  校验结论：✅ 与预期一致");
  } else {
    bugCount = bugCount + 1;
    console.log("  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）");
  }
}

console.log(`\n=== 巡检汇总：共检测 ${orderCases.length} 笔订单，发现 ${bugCount} 处金额异常 ===`);
if (bugCount > 0) {
  console.log("提示：请按 L03 教程在 VS Code 打上红点断点，像侦探一样逐个捉出真凶！");
}
```

#### 第 3 步：手把手用 VS Code 断点破获全部 3 起案件！

现在请你**不要只用肉眼看**，严格照着下面步骤在 VS Code 里亲手启动一次断点调试，体验“慢动作透视程序”的爽感：

**① 启动调试器的两种零踩坑方式（任选其一，建议两种都试一次）：**
- **方式 A（最通用、零配置的秘技：JavaScript Debug Terminal）**：
  1. 在 VS Code 按 `Ctrl + Shift + P`（macOS 按 `Cmd + Shift + P`）打开命令面板；
  2. 输入 `JavaScript Debug Terminal` 并回车，VS Code 底部会打开一个专用的调试终端；
  3. 在代码里打好红点后，直接在这个终端里运行平时一样的命令：
     ```powershell
     pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run start
     ```
     VS Code 会自动接管并在你的红点处稳稳刹停！
- **方式 B（一键 `F5` 启动，使用仓库预置 `.vscode/launch.json`）**：
  1. 点击 VS Code 最左侧活动栏的 **“运行和调试（虫子+三角图标）”**（快捷键 `Ctrl + Shift + D`）；
  2. 在顶部绿色三角旁的下拉菜单中，选择 **`调试 L03-D01：电商账单计算器断点靶场`**；
  3. 直接按 **`F5`** 启动！

**② 三步破案演练：**
1. **捉拿 Bug 1（练条件断点 + Variables）**：
   - 在 `src/index.ts` **第 23 行**（`subtotal = subtotal + item.unitPrice;`）左侧行号边栏右键 → 选择 **“添加条件断点（Add Conditional Breakpoint）”** → 输入 `item.quantity > 1` 回车。
   - 按 `F5` 启动调试！你会发现程序**直接跳过案件 1（数量为 1）**，精准停在案件 2 的第 23 行！
   - 看左侧 **Variables → Local（当前函数内的局部变量）** 面板：展开 `item`，赫然看到 `unitPrice: 60`、`quantity: 2`；此时 `subtotal` 还是 `0`（记住停止线原则：第 23 行还没执行！）。
   - 按一次 **`F10`（单步跳过）**，看 `subtotal` 变成了 **`60`** 而不是 **`120`**！罪证确凿：第 23 行忘了乘 `item.quantity`！
2. **捉拿 Bug 2（练 `F11` 单步步入 + 分支追踪）**：
   - 取消第 23 行断点（左键点一下红点），改在 **第 50 行**（`const shippingFee = calculateShippingFee(subtotal);`）打普通断点，右键编辑条件为 `subtotal === 100`（精准盯梢案件 3）。
   - 重启调试（或按 `F5` 继续），程序停在第 50 行。
   - 此时**不要按 `F10`**，按 **`F11`（单步步入）** 钻进 `calculateShippingFee` 内部！
   - 停在第 31 行 `if (subtotal > 100)`，看左侧 Variables 里 `subtotal: 100`。再按一次 `F10`，你会亲眼看到黄色高亮条**绕过了 `return 0;`，直接掉进了第 34 行 `return 12;`**！罪证确凿：`>` 漏掉了临界值 `100`，应该写成 `>=`！
3. **捉拿 Bug 3（练 `Watch` 监视 + `F11` 步入）**：
   - 先左键点掉第 50 行的断点（免得无关案件再停顿），再在 **第 41 行**（`const discountAmount = subtotal * 0.8;`）打普通断点（只有会员订单才会走进第 39 行 `if (isMember)`，所以刚好只拦案件 4！）。
   - 在左侧 **Watch（监视）** 面板点 `+` 号，输入 `subtotal - discountAmount` 并回车。
   - 按 `F5` 跳到第 41 行（注意：刚停在第 41 行还没执行这一行时，`discountAmount` 尚未计算，所以 Watch 暂时显示 `<not available>` 属完全正常现象）。按一次 **`F10`** 执行完第 41 行：瞬间看到 Variables 里 `discountAmount: 160`，Watch 里 `subtotal - discountAmount` 立刻算出 `40`！罪证确凿：8 折优惠应该减掉 **20%（`subtotal * 0.2`）**，而不是把 80% 全减掉！

> **资深工程师工程注记**：本靶场为了让你把注意力 100% 放在断点调试心智上，使用了直观的元和小数（如 `subtotal * 0.2`）。但在真实中大型企业财务/支付结算系统里，为了彻底避免计算机小数运算的微小精度误差，通常会把金额统一按最小整数单位 **“分”** 来存储和计算（后续实战项目会落地）。

#### 第 4 步：动手改错实验（Break-It Lab）
> 光查出 Bug 还不够，我们亲手修复验证，再故意触发一次编译期类型报错，彻底把“编译期错 vs 逻辑 Bug”的分工刻进肌肉记忆！

**实验 A（亲手修复 3 处逻辑 Bug 验证翻绿）**：
1. 打开 `demos/L03-D01-buggy-calculator-debug/src/index.ts`，依次临时修改刚才捉出的 3 行：
   - 第 `23` 行：`subtotal = subtotal + item.unitPrice;` → 改为 `subtotal = subtotal + item.unitPrice * item.quantity;`
   - 第 `31` 行：`if (subtotal > 100) {` → 改为 `if (subtotal >= 100) {`
   - 第 `41` 行：`const discountAmount = subtotal * 0.8;` → 改为 `const discountAmount = subtotal * 0.2;`
2. 保存文件（`Ctrl + S` / `Cmd + S`），运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck
   pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run start
   ```
3. 你会看到 4 笔案件全部翻绿，末尾汇总变为：
   ```text
   === 巡检汇总：共检测 4 笔订单，发现 0 处金额异常 ===
   ```

**实验 B（故意传字符串参数，对比 `tsc` 拦截 vs 逻辑 Bug）**：
1. 找到 `demos/L03-D01-buggy-calculator-debug/src/index.ts` 第 `50` 行：
   `const shippingFee = calculateShippingFee(subtotal);`
2. 临时改成字符串：
   `const shippingFee = calculateShippingFee("100");`
   并保存。
3. 运行编译期类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(50,44): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
   ```
5. **人话翻译与底层启示**：`tsc` 就像安检门，能 100% 拦住“把字符串 `"100"` 塞进数字入口”这种类型错误；但它**永远无法替你判断**“满 100 是 `>` 还是 `>=`、打 8 折该减 20% 还是 80%”。因此：**编译期靠 `tsc` 守类型，运行期靠断点调试器 + 自动化测试守逻辑！**
6. **实验收尾**：把实验 A 和实验 B 修改的 4 处全部还原回靶场初始代码并保存（保留靶场方便日后重练），运行 `pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck` 确认无报错。

---

### 4.2 Demo 2：4 层同步调用链 · 调用栈“叠盘子”与阅读 `Error.stack`

- **所在目录**：`demos/L03-D02-reading-stack-trace/`
- **本 Demo 只讲透一件事**：亲眼看见 4 层函数调用的入栈/出栈对称轨迹，并逐行解剖真实 Node.js `Error.stack`，练会跳过系统帧、从上往下锁定业务根因。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run typecheck
pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run start
```

**预期输出（说明：`Error.stack` 里的磁盘绝对路径会显示你本机存放仓库的位置，函数调用链与行号列号完全一致）：**

```text
=== 实验 1：正常订单的调用栈“叠盘子”入栈与出栈顺序 ===
[入栈 1] -> 进入 runOrderPipeline (订单 ORD-2026-001)
  [入栈 2] -> 进入 processOrderCheckout
    [入栈 3] -> 进入 validateOrderPricing
      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = 0.8)
      [出栈 4] <- 离开 assertValidDiscountRate（校验通过）
    [出栈 3] <- 离开 validateOrderPricing
  [出栈 2] <- 离开 processOrderCheckout
[出栈 1] <- 离开 runOrderPipeline，实付金额：160 元

=== 实验 2：非法折扣率触发异常，解剖真实 Error Stack Trace ===
[入栈 1] -> 进入 runOrderPipeline (订单 ORD-2026-999)
  [入栈 2] -> 进入 processOrderCheckout
    [入栈 3] -> 进入 validateOrderPricing
      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = 1.5)

捕获到运行时异常名称：Error
异常原因说明：非法折扣率：期望在 (0, 1] 之间，实际收到 1.5

--- 下面是 Node.js 拍下的原始报错堆栈（Error.stack）---
Error: 非法折扣率：期望在 (0, 1] 之间，实际收到 1.5
    at assertValidDiscountRate (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13:11)
    at validateOrderPricing (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:21:3)
    at processOrderCheckout (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:28:3)
    at runOrderPipeline (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:37:23)
    at <anonymous> (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:57:3)
    at ModuleJob.run (node:internal/modules/esm/module_job:303:25)
    at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:663:26)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:99:5)
--- 堆栈结束 ---

侦探读栈三步速查：
  1. 第 1 帧（assertValidDiscountRate）：直接抛出异常的案发现场
  2. 顺着往下读（validateOrderPricing -> processOrderCheckout -> runOrderPipeline）：逐层追溯是谁调用进来的
  3. 忽略带 node:internal 或 tsx 内部路径的系统帧，直奔自己项目文件与上游入参！
```

#### 第 2 步：认识本 Demo 新语法 + 逐段拆解源码（零跳步）
先用人话点破本文件里首次出现的 4 个写法：

> **新术语解释**：
> 1. **无返回值类型（`: void`）** —— 写在函数返回值位置，表示“这个函数只负责干活、打印或检查，干完活不往外吐出任何计算结果”。
> 2. **主动抛出异常（`throw new Error(...)`）** —— 当代码发现绝不能放行的非法数据（例如折扣率 `1.5`）时，用 `throw new Error("原因")` 主动拉响警报并立刻中断当前执行链，同时自动生成一张记录完整调用栈的错误报告单。
> 3. **逻辑或（`||`）** —— 写在 `if (rate <= 0 || rate > 1)` 里，意思是“或者”：只要“小于等于 0”和“大于 1”满足任意一个，就判定为非法。
> 4. **安全错误检查（`error instanceof Error`）与空值兜底（`??`）** —— 在严格模式 TypeScript 里，`catch (error)` 接住的异常默认是未知材质，用 `if (error instanceof Error)` 先确认它确实是一张标准错误报告单，才能安全读取 `.name`、`.message`、`.stack`；`error.stack ?? "(无堆栈信息)"` 里的 `??` 叫空值合并运算符，意思是“如果左边是空的，就用右边的兜底文字”。

现在打开 `demos/L03-D02-reading-stack-trace/src/index.ts`，通读完整 72 行源码（零省略）：

**片段 A：4 层嵌套函数定义（第 1–39 行）**

```ts
// demos/L03-D02-reading-stack-trace/src/index.ts (第 1–39 行)
// L03-D02：4 层同步函数调用链 · 调用栈“叠盘子”模型与阅读 Error Stack Trace

type CheckoutOrder = {
  orderId: string;
  amount: number;
  discountRate: number;
};

// 第 4 层（最深层）：严格校验折扣率，一旦越界立刻拉响警报（throw new Error）
function assertValidDiscountRate(rate: number): void {
  console.log(`      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = ${rate})`);
  if (rate <= 0 || rate > 1) {
    throw new Error(`非法折扣率：期望在 (0, 1] 之间，实际收到 ${rate}`);
  }
  console.log("      [出栈 4] <- 离开 assertValidDiscountRate（校验通过）");
}

// 第 3 层：负责订单价格字段核验
function validateOrderPricing(order: CheckoutOrder): void {
  console.log("    [入栈 3] -> 进入 validateOrderPricing");
  assertValidDiscountRate(order.discountRate);
  console.log("    [出栈 3] <- 离开 validateOrderPricing");
}

// 第 2 层：负责结账核心计算
function processOrderCheckout(order: CheckoutOrder): number {
  console.log("  [入栈 2] -> 进入 processOrderCheckout");
  validateOrderPricing(order);
  const payable = order.amount * order.discountRate;
  console.log("  [出栈 2] <- 离开 processOrderCheckout");
  return payable;
}

// 第 1 层（最外层入口）：串联整条订单处理流水线
function runOrderPipeline(order: CheckoutOrder): void {
  console.log(`[入栈 1] -> 进入 runOrderPipeline (订单 ${order.orderId})`);
  const finalAmount = processOrderCheckout(order);
  console.log(`[出栈 1] <- 离开 runOrderPipeline，实付金额：${finalAmount} 元`);
}
```

**片段 B：正常调用轨迹 vs 触发异常解剖堆栈（第 41–72 行）**

```ts
// demos/L03-D02-reading-stack-trace/src/index.ts (第 41–72 行)
console.log("=== 实验 1：正常订单的调用栈“叠盘子”入栈与出栈顺序 ===");
const normalOrder: CheckoutOrder = {
  orderId: "ORD-2026-001",
  amount: 200,
  discountRate: 0.8,
};
runOrderPipeline(normalOrder);

console.log("\n=== 实验 2：非法折扣率触发异常，解剖真实 Error Stack Trace ===");
const brokenOrder: CheckoutOrder = {
  orderId: "ORD-2026-999",
  amount: 200,
  discountRate: 1.5, // 上游源头传入了非法折扣率 1.5（相当于收 150% 的钱！）
};

try {
  runOrderPipeline(brokenOrder);
} catch (error) {
  if (error instanceof Error) {
    console.log(`\n捕获到运行时异常名称：${error.name}`);
    console.log(`异常原因说明：${error.message}`);
    console.log("\n--- 下面是 Node.js 拍下的原始报错堆栈（Error.stack）---");
    console.log(error.stack ?? "(无堆栈信息)");
    console.log("--- 堆栈结束 ---");
    console.log("\n侦探读栈三步速查：");
    console.log("  1. 第 1 帧（assertValidDiscountRate）：直接抛出异常的案发现场");
    console.log("  2. 顺着往下读（validateOrderPricing -> processOrderCheckout -> runOrderPipeline）：逐层追溯是谁调用进来的");
    console.log("  3. 忽略带 node:internal 或 tsx 内部路径的系统帧，直奔自己项目文件与上游入参！");
  } else {
    console.log("捕获到非标准异常：", error);
  }
}
```

**逐行解剖刚才打印出的 8 行 `Error.stack`（请务必对照看懂每一行的角色！）：**
1. `at assertValidDiscountRate (...src\index.ts:13:11)` → **第 1 帧（栈顶）**：直接拉响警报（`throw new Error`）的第 13 行。它只是尽职拦下了非法数值 `1.5`，它本身没有写错！
2. `at validateOrderPricing (...src\index.ts:21:3)` → **第 2 帧**：是第 21 行把 `order.discountRate` 传给了第 1 帧。
3. `at processOrderCheckout (...src\index.ts:28:3)` → **第 3 帧**：第 28 行调用了 `validateOrderPricing`。
4. `at runOrderPipeline (...src\index.ts:37:23)` → **第 4 帧**：第 37 行调用了 `processOrderCheckout`。
5. `at <anonymous> (...src\index.ts:57:3)` → **第 5 帧**：`<anonymous>` 是“匿名顶层代码”的意思，也就是文件最外层（没包在任何 `function` 里的代码）第 57 行 `runOrderPipeline(brokenOrder);`！顺着它往上一看第 53 行，**真正的源头主谋现形了：`brokenOrder.discountRate` 被错误填成了 `1.5`！**
6. 底下 3 行 `node:internal/modules/esm/...` → **Node.js 系统启动帧**：负责把你的文件加载进内存跑起来，查业务 Bug 时直接一眼跳过！

> **小彩蛋实操**：你可以直接在 `L03-D02/src/index.ts` 第 13 行打一个红点断点，然后通过左侧虫子面板选择 **`调试 L03-D02：调用栈与 Error Stack Trace 解剖台`** 按 `F5` 运行——当程序停在第 13 行时，看看左下角的 **CALL STACK（调用堆栈）** 面板，你会发现那里活生生叠着和刚才 `Error.stack` **一模一样顺序**的 4 层函数盘子，而且**点哪一层就能立刻时空穿越跳到那一层的代码行查看它当时的变量值！**

#### 第 3 步：动手改错实验（Break-It Lab）
> 刚才实验 2 因为有 `try...catch` 当安全气囊接住了异常，程序才体面收场——**退出码（Exit Code，程序结束时汇报给操作系统的状态编号：`0` 表示正常跑完，非 `0` 如 `1` 表示中途出错异常终止）** 为 `0`。现在我们通过两组实验，亲手拆掉安全气囊，再联动修改上游入参！

**实验 A（拆掉 `try...catch`，直面未捕获异常崩溃堆栈）**：
1. 打开 `demos/L03-D02-reading-stack-trace/src/index.ts`，找到第 `56–72` 行的整个 `try { ... } catch (error) { ... }` 代码块。
2. 把它临时替换成孤零零的一行调用（拆掉 `try...catch`）并保存：
   ```ts
   runOrderPipeline(brokenOrder);
   ```
3. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run start
   ```
4. **你会看到的真实崩溃输出（进程直接中断，返回非零退出码 `1`；实际目录盘符与 `Node.js` 版本号视本机环境而定）**：
   ```text
   E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13
       throw new Error(`非法折扣率：期望在 (0, 1] 之间，实际收到 ${rate}`);
             ^


   Error: 非法折扣率：期望在 (0, 1] 之间，实际收到 1.5
       at assertValidDiscountRate (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13:11)
       at validateOrderPricing (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:21:3)
       at processOrderCheckout (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:28:3)
       at runOrderPipeline (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:37:23)
       at <anonymous> (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:56:1)
       at ModuleJob.run (node:internal/modules/esm/module_job:303:25)
       at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:663:26)
       at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:99:5)

   Node.js v24.0.0
   E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace:
    ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  @ts-expert/demo-l03-d02-reading-stack-trace@0.1.0 start: `tsx src/index.ts`
   Exit status 1
   ```
   （注：如果你不是在根目录通过 `pnpm --filter` 运行，而是先 `cd` 进该 Demo 目录执行 `pnpm run start`，pnpm 最后一行通常会显示 `ELIFECYCLE Command failed with exit code 1.`，本质都是退出码 `1` 异常终止。）
5. **人话翻译与底层启示**：当异常一路沿着调用栈从第 4 层冒泡到顶层却没人用 `try...catch` 接住时，Node.js 会直接终止整个进程，并把出事那一行连带精准指向第 `11` 列（`new`）的 `^` 箭头和完整堆栈一起打印出来。注意观察第 1 帧依然精准指向你的 `.ts` 文件第 `13` 行！
6. **先还原第 `56–72` 行的 `try...catch` 并保存**，准备做实验 B。

**实验 B（修改上游入参，体会“安检员不变，源头决定生死”）**：
1. 找到 `demos/L03-D02-reading-stack-trace/src/index.ts` 第 `53` 行 `discountRate: 1.5`。
2. 先临时改成另一个非法负数 `discountRate: -0.2` 并保存，重新运行 `start`——你会发现报错依然发生在第 `13` 行 `assertValidDiscountRate`，但报错原因实时变成了 `实际收到 -0.2`。
3. 再改成合法折扣率 `discountRate: 0.85` 并保存，重新运行 `start`——你会看到异常彻底消失，4 层函数完整走完入栈与出栈，末尾打印 `[出栈 1] <- 离开 runOrderPipeline，实付金额：170 元`！
4. **实验收尾**：将第 `53` 行改回 `1.5` 并保存，执行 `pnpm run verify:lesson -- L03` 确认恢复全绿！

---

## 5. 底层原理剖析（知其然更知其所以然）

细心的同学可能会冒出一个极有深度的问题：
> “上一课（`L02`）不是刚说 Node.js 根本看不懂 TypeScript，运行时 `tsx` 会把 `.ts` 里的类型标注擦除转成纯 JS 吗？那为什么今天我把断点打在 `.ts` 文件的第 23 行，以及 `Error.stack` 报错时，它都能**一字不差地精准停在我的 `.ts` 源码第 13 行**，而不是转换后乱七八糟的 JS 行号呢？”

答案藏在一个现代前端与后端工程里无处不在的核心机制里：**源码映射（Source Map）**。

> **新术语解释**：
> 1. **源码映射（Source Map）** —— 一份记录“转换后的纯 JS 第几行第几列 ↔ 你手写的原始 `.ts` 第几行第几列”精确对应关系的“双语翻译地图”。如果这份地图直接嵌在内存中的转译结果里、不额外落盘生成单独 `.map` 文件，就称为 **内联（Inline）Source Map**。
> 2. **V8 引擎与 Inspector 调试协议** —— **V8 引擎**是 Node.js 内部真正负责把 JavaScript 代码跑起来的核心发动机（原本诞生于 Chrome 浏览器）；**Inspector 调试协议**则是 V8 引擎与 VS Code 之间传递“请停在这一行 / 把当前变量传给我看”等指令的专用对话频道。

```mermaid
flowchart LR
  TS["你写的原始源码<br/>src/index.ts (第 13 行)"] --> TSX["tsx 内存中极速转译<br/>擦除类型 -> 纯 JS<br/>+ 生成内联 Source Map 地图"]
  TSX --> V8["Node.js V8 引擎执行纯 JS<br/>通过 Inspector 调试协议通信"]
  V8 --> MAP["借助 Source Map 反向查表<br/>把 JS 行号翻译回 .ts 第 13 行"]
  MAP --> VSC["VS Code 精准高亮 .ts 红点行<br/>& Error.stack 显示真实 .ts 行号"]
```

把这条幕后链路看懂后，你一下子就打通了未来中大型全栈工程里的 3 个关键认知：
1. **为什么 VS Code 调试器不需要先手动编译出一堆 `.js` 文件？** 因为我们通过 `node --import tsx` 启动时，`tsx` 会在内存里边转译边附带内联（直接嵌在内存中、不落盘）的 Source Map，同时自动开启 Node.js 的堆栈行号映射。
2. **为什么 `.vscode/launch.json` 里加了 `"skipFiles": ["<node_internals>/**"]`？** 这是告诉 VS Code 调试器：“如果我不小心按了 `F11`，凡是属于 Node.js 系统底层内部的文件一律跳过，只把我留在自己写的业务代码里！”
3. **未来上线生产环境（Phase 6）也会用到它**：真实企业前端打包（Vite）和后端编译（`tsc`）同样依靠 Source Map，才能把线上压缩成一行的报错堆栈精准还原到原始 `.ts` 代码行。

---

## 6. 综合小实验：认识并验证本仓库通用调试底座（`.vscode/launch.json`）

虽然 Phase 0 还没有进入 `projects/p1-...`，但今天我们为整个 Monorepo 仓库沉淀了通用调试配置文件 `.vscode/launch.json`，从今天直到第 42 课，你随时可以一键调试任何 Demo 或脚本！

### 本课工程配置文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `已预置` | `.vscode/launch.json` | 定义 3 个零配置 VS Code 调试启动项（当前打开 TS 文件、`L03-D01` 靶场、`L03-D02` 解剖台），并内置 `skipFiles` 屏蔽系统黑洞源码 |

打开仓库根目录的 `.vscode/launch.json`，看清核心字段在做什么（全文件共 35 行）：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "调试当前打开的 TS 文件 (tsx)",
      "runtimeArgs": ["--import", "tsx"],
      "args": ["${file}"],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "type": "node",
      "request": "launch",
      "name": "调试 L03-D01：电商账单计算器断点靶场",
      "runtimeArgs": ["--import", "tsx"],
      "args": ["${workspaceFolder}/demos/L03-D01-buggy-calculator-debug/src/index.ts"],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "type": "node",
      "request": "launch",
      "name": "调试 L03-D02：调用栈与 Error Stack Trace 解剖台",
      "runtimeArgs": ["--import", "tsx"],
      "args": ["${workspaceFolder}/demos/L03-D02-reading-stack-trace/src/index.ts"],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

- `"runtimeArgs": ["--import", "tsx"]`：让 Node.js 启动前自动挂载 `tsx` 加载器，直接运行并映射 `.ts` 源码；
- `"args": ["${file}"]`：代表“你编辑器此刻正打开的那个 `.ts` 文件”，以后写完任何练习文件都能直接按 `F5` 调试；
- `"skipFiles": ["<node_internals>/**"]`：新手保护罩，防止按错 `F11` 掉进 Node.js 内部源码。

### 本课统一验收命令
请确认所有临时修改均已还原，然后在仓库根目录运行：

```powershell
pnpm run verify:lesson -- L03
```

确认终端末尾输出 **`✅ 全部校验通过！`**，同时你也可以在终端测试与 `launch.json` 等价的底层命令：

```powershell
node --import tsx demos/L03-D01-buggy-calculator-debug/src/index.ts
```

确认能够正常输出 4 笔订单巡检结果且无任何报错，即代表你的本地调试引擎 100% 就绪！

---

## 7. 高频报错与踩坑 FAQ

### Q1：我明明在行号左边点了红点，但一运行红点变成了灰色空心圆（Unbound Breakpoint），程序一口气跑完根本不停！
- **根因解析**：灰色空心圆表示“调试器没挂载到这次运行的进程上”，或“当前运行的并不是你打断点的那个文件”。新手 90% 的情况是因为在**普通 PowerShell 终端**里直接敲了 `pnpm ... run start`，而不是在 **JavaScript Debug Terminal** 里运行，也没按 `F5`。
- **一步步修复法**：
  1. 确认启动方式：要么点左侧虫子图标选好配置按 **`F5`**，要么按 `Ctrl + Shift + P` 打开 **`JavaScript Debug Terminal`** 再敲命令。
  2. 确认文件已保存（标签页文件名旁没有白色小圆点），且打断点的是有实际执行逻辑的代码行（不要把断点打在空行、纯注释行或 `type Foo = { ... }` 类型定义行——记住 `L02` 讲的类型擦除，`type` 定义运行前就没了，永远不会停在那里！）。

### Q2：我不小心按 `F11` 钻进了 `node:internal/...` 一堆看不懂的英文源码里，怎么逃出来？
- **根因解析**：`F11`（Step Into）会尝试钻进当前行调用的每一个函数内部；如果停在 `console.log(...)` 这种系统内置函数上按了 `F11`（且没配置 `skipFiles`），就会跳进 Node.js 内部源码。
- **一步步修复法**：
  1. 别慌，什么都没按坏！立刻按 **`Shift + F11`（Step Out 单步跳出）**，可能连按 1–2 次就能一键跳回你自己的业务代码行。
  2. 以后遇到 `console.log`、系统内置函数时养成条件反射按 **`F10`（单步跳过）**，只在想排查自己写的函数时按 `F11`；并且使用本仓库预置的 `.vscode/launch.json`（已开启 `skipFiles` 屏蔽系统内部文件）。

### Q3：我刚停在 `const subtotal = calculateSubtotal(order.items);` 这一行，看 Variables 面板里 `subtotal` 是 `undefined`，是不是函数坏了？
- **根因解析**：不是函数坏了，而是踩中了“停止线误解”！断点停在这一行，代表这一行**即将执行、尚未执行完**，此时右边函数还没跑完把结果塞进左边变量里。
- **一步步修复法**：
  1. 记住口诀：**黄色高亮行 = 马上要跑、还没跑完**。
  2. 按一次 **`F10`** 让高亮条落到下一行，再去 Variables 面板看 `subtotal`，真正算出来的值就会立刻出现；如果想看 `calculateSubtotal` 内部过程，则在停在这一行时按 **`F11`** 钻进去。

### Q4：报错时终端一下子吐出十几行英文 `Error.stack`，夹杂着 `node:internal` 和奇怪路径，我该从哪里下手看？
- **根因解析**：Node.js 默认把从程序启动入口到最终抛错的每一层函数（包括它自己内部加载模块的步骤）全部打出来，看着吓人，其实真正有用的往往只有最上面那 2–4 行属于你自己的代码。
- **一步步修复法**：
  1. **先看最顶上第一行报错文字**（例如 `Error: 非法折扣率：期望在 (0, 1] 之间，实际收到 1.5`），搞清到底触发了什么异常。
  2. **再从上往下找第一个不包含 `node:internal` 和 `node_modules`（存放第三方依赖包的目录）的行**，点击文件路径（VS Code 终端里按住 `Ctrl` 点击路径可直接跳转！）确认“哪里炸了”。
  3. **继续往下看 1–3 行你自己的调用者函数**，搞清“是谁把坏数据传给了它”。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手验证，再点开折叠面板逐条核对原理！

### 第一关：基础概念辨析（2 题）

**题 1**：调试时黄色高亮条正停在下面第 3 行代码上，你想**直接拿到 `subtotal` 的结果继续看第 4 行，不想钻进 `calculateSubtotal` 内部**；而停在第 4 行时，你想**钻进 `calculateShippingFee` 内部逐行检查**。请问你在第 3 行和第 4 行分别应该按哪个快捷键？刚停在第 3 行还没按键时，`subtotal` 在 Variables 面板里是什么值？

```ts
const items: CartItem[] = [{ name: "键盘", unitPrice: 100, quantity: 1 }];
// ↓ 当前停在第 3 行
const subtotal = calculateSubtotal(items);
const shippingFee = calculateShippingFee(subtotal);
console.log(subtotal + shippingFee);
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - 在第 3 行按 **`F10`（Step Over 单步跳过）**；
  - 在第 4 行按 **`F11`（Step Into 单步步入）**；
  - 刚停在第 3 行还没按键时，`subtotal` 在 Variables 面板里尚未被赋值（显示为 `undefined` 或未初始化）。
- **原理解析**：断点停在停止线“执行前”。想直接执行完函数并拿到结果停在下一行用 `F10`；想钻进自己写的函数内部逐行排查用 `F11`；遇到第 5 行的 `console.log` 系统自带函数则应该用 `F10` 跳过。

</details>

**题 2**：关于报错堆栈（`Error.stack`），下面哪种说法是**正确**的？
- A. 报错堆栈必须从最底下一行往上看，最底下一行才是报错发生的位置。
- B. 报错堆栈最顶上第 1 帧一定是写错业务逻辑的罪魁祸首，根本不用看第 2、3 帧。
- C. 报错堆栈从上往下依次是“直接抛错现场 → 上一层调用者 → 更外层调用者”，排查时跳过 `node:internal` 等系统帧，并顺着自己的业务帧追溯坏数据来源。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**C**。
- **原理解析**：调用栈是后进先出的叠盘子结构，最深层抛错的函数压在栈顶，因此 `Error.stack` 从上往下第 1 行是直接抛错现场，往下依次是调用它的外层函数。很多时候第 1 帧只是尽责校验并抛错（如 `assertValidDiscountRate`），真正传错数据的源头往往在下面的业务调用帧里，所以 B 错、A 顺序反了。

</details>

### 第二关：火眼金睛读栈与排错题（2 题）

**题 3**：某电商后台报出下面这段同步 `Error.stack`，请不看源码仅凭堆栈回答 3 个问题：
1. 异常直接是在哪个文件的第几行抛出的？
2. 是哪个函数调用了抛错函数？
3. 哪几行属于你可以先跳过的系统/第三方内部帧？

```text
Error: 商品库存不足，无法扣减：请求 5 件，剩余 2 件
    at deductInventory (E:\shop\src\inventory.ts:42:11)
    at confirmOrderPayment (E:\shop\src\order-service.ts:88:5)
    at handlePayRequest (E:\shop\src\checkout.ts:19:18)
    at ModuleJob.run (node:internal/modules/esm/module_job:303:25)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:99:5)
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **直接抛错点**：`E:\shop\src\inventory.ts` 第 **42** 行（`deductInventory` 函数内）。
  2. **直接调用者**：`confirmOrderPayment`（位于 `E:\shop\src\order-service.ts` 第 **88** 行）；更外层入口是 `handlePayRequest`（`checkout.ts` 第 19 行）。
  3. **可先跳过的系统帧**：最底下两行带 `node:internal/...` 路径的帧（`ModuleJob.run` 与 `asyncRunEntryPointWithESMLoader`）。
- **原理解析**：先看顶行错误原因知道是“请求 5 件但库存剩 2 件”，接着聚焦上面 3 个 `E:\shop\src\` 业务帧：排查是不是上游 `handlePayRequest` 或 `confirmOrderPayment` 传错了数量 `5`，还是库存本身不足应该在业务层友好提示用户。

</details>

**题 4**：小李写了一段“满 100 减 20 再打 9 折”的代码，但实际业务规则要求**先打 9 折、折后满 100 再减 20**。现在传入原价 `110` 元，预期应该是 `110 × 0.9 = 99`（不满 100 不减，实付 `99` 元），小李的程序却算出了 `81` 元。请指出问题所在，并说明如果用断点调试，把断点打在哪一行、看哪一个变量就能一眼破案？

```ts
function calcPromoPrice(originalPrice: number): number {
  let price = originalPrice;
  if (price >= 100) {      // 第 3 行
    price = price - 20;    // 第 4 行
  }
  price = price * 0.9;     // 第 6 行
  return price;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：第 3–6 行把“满减”和“打 9 折”的先后顺序写反了！原价 `110` 先触发 `if (price >= 100)` 减掉了 20 变成 `90`，再乘 `0.9` 变成 `81`。
- **断点侦探定位法**：在 **第 3 行** 打断点，按 `F10` 单步往下走并盯住 Variables 面板里的 `price`：刚走完第 4 行就看到 `price` 从 `110` 变成了 `90`（还没打折就先满减了！），瞬间破案。
- **推荐修复写法**：
```ts
function calcPromoPrice(originalPrice: number): number {
  let price = originalPrice * 0.9;
  if (price >= 100) {
    price = price - 20;
  }
  return price;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请临时打开 `demos/L03-D01-buggy-calculator-debug/src/index.ts`，在文件末尾新增一个独立小函数 `applyVipVoucher(amount: number, voucherValue: number): number`：
- **业务规则**：从账单金额 `amount` 中减去代金券面额 `voucherValue`，**但实付金额绝对不能低于 `0` 元**（减成负数时必须返回 `0`）。
- **调试要求**：
  1. 第一遍故意**不写下限保护**，先用中间变量算出结果再返回：
     ```ts
     const result = amount - voucherValue;
     return result;
     ```
     分别调用 `applyVipVoucher(50, 80)` 和 `applyVipVoucher(100, 30)`，把红点断点打在 **`return result;` 这一行**并按 `F5` 运行——此时上一行减法已经执行完毕，你可以在 Variables 面板亲眼看到 `result` 出现负数 `-30`；
  2. 第二遍在 `const result = amount - voucherValue;` 与 `return result;` 之间补上 `if (result < 0) { return 0; }` 下限保护，再次运行 `typecheck` 和 `start`，确认 `applyVipVoucher(50, 80)` 返回 `0`、`applyVipVoucher(100, 30)` 返回 `70`；
  3. **验收收尾**：把刚才临时新增的代码删掉还原文件，执行 `pnpm run verify:lesson -- L03` 确认恢复全绿！

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 先把减法结果存进中间变量 `const result = amount - voucherValue;`（这样打断点时一眼能在 Variables 面板看到减完后的原始值，比直接 `return amount - voucherValue;` 更容易调试！）；
  2. 用 `if (result < 0)` 拦截负数并返回 `0`；
  3. 其余情况正常返回 `result`。
- **参考实现（临时追加在 `L03-D01/src/index.ts` 末尾实测，测完记得还原）**：
```ts
function applyVipVoucher(amount: number, voucherValue: number): number {
  const result = amount - voucherValue;
  if (result < 0) {
    return 0;
  }
  return result;
}

console.log("\n=== 拓展题验证：VIP 代金券下限保护 ===");
console.log(`50 元用 80 元券实付：${applyVipVoucher(50, 80)} 元`);
console.log(`100 元用 30 元券实付：${applyVipVoucher(100, 30)} 元`);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **编译全绿 ≠ 没有 Bug**：`tsc --noEmit` 管语法和类型，管不了业务逻辑公式写反或临界条件漏等号；逻辑 Bug 必须靠调试器与测试捉拿。
2. **断点停在执行前，步过步入分清楚**：`F10` 跳过当前行或系统内置函数，`F11` 钻进自己写的函数内部，`Shift+F11` 一键逃出深层调用，`F5` 全速跑向下一个红点。
3. **条件断点是循环查错神器**：在长循环里右键红点加条件（如 `item.quantity > 1`），一秒直达异常数据那一轮。
4. **读 `Error.stack` 记住三步法**：从上往下读帧 → 跳过 `node:internal` 等系统噪音帧 → 看顶帧搞清“为什么炸”，顺着下面业务帧揪出“谁传了坏数据”。
5. **Source Map 是幕后翻译官**：正因有它，调试经过 `tsx` 转译的 TypeScript 代码才能精准停在 `.ts` 原行号。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 逻辑错误（Logic Bug） | 语法类型全对、程序也不崩，但算出的业务结果不对的隐蔽缺陷 |
| 调试 / 调试器（Debugging / Debugger） | 像侦探一样逐步追踪程序找根因 / 能让代码暂停并透视变量的回放工具 |
| 断点（Breakpoint） | 点在行号左侧的小红点，命令程序执行到这一行**之前**立刻刹车暂停 |
| 单步执行（`F10` / `F11` / `Shift+F11` / `F5`） | 跨过当前行、钻进函数内部、跳出当前函数、继续飞奔到下一个断点 |
| 变量面板与监视（Variables / Watch） | 自动展示当前全部变量实时值 / 手动钉在黑板上重点盯梢的表达式 |
| 条件断点（Conditional Breakpoint） | 只有满足设定条件时才刹车的智能断点，专治大循环排错 |
| 数组 / `for...of` 循环 / `if...else` | 中括号排队的列表数据 / 逐项遍历列表 / 按真假走不同岔路 |
| `let` / `===` / `\|\|` / `??` / `instanceof` | 可重赋值变量 / 严格相等 / 逻辑“或者” / 空值兜底 / 运行时类型模板核验 |
| 无返回值类型（`: void`） | 标注在函数返回值处，表示该函数只负责干活不向外返回数据 |
| 调用栈 / 栈帧（Call Stack / Stack Frame） | 记录函数层层调用的后进先出“叠盘子”清单 / 其中的每一只盘子 |
| 报错堆栈（Error Stack Trace） | 抛错瞬间从栈顶到栈底拍下的调用链路径与行号清单 |
| 主动抛出异常（`throw new Error(...)`） | 检测到非法状态时主动拉警报并中断流程、附带堆栈报告 |
| 源码映射（Source Map）与内联 | 把运行时的纯 JS 行号精准翻译回原始 `.ts` 行号的幕后地图（内联指直接嵌在内存中不额外落盘） |
| V8 引擎 / Inspector 调试协议 | Node.js 内置的 JS 执行发动机 / Node.js 与 VS Code 之间传递断点与变量指令的对话频道 |
| 退出码（Exit Code）与 `node_modules` | 程序结束时向系统汇报的状态号（`0` 正常、非 `0` 异常）/ 存放第三方依赖包的目录 |

### 本课 AI 辅助学习守则（阶段一：新手期·用 AI 生成排查假设清单）
从今天起，当你遇到“类型全绿但结果算不对”的逻辑 Bug 时，千万不要整段代码贴给 AI 喊“帮我改对”！直接要答案会彻底剥夺你培养“调试直觉”的宝贵机会。

- **推荐这样用 AI（绿灯行为）**：
  - 把“预期结果 vs 实际结果”与相关代码贴给 AI，**让它扮演资深侦探搭档给你列出排查假设和推荐断点行**，然后你亲手进 VS Code 调试器验证谁是真凶！可直接复制下面的标准提示词（Prompt）：
    > “我正在学习 TypeScript（Phase 0 第 3 课：断点调试）。下面这段代码 `tsc --noEmit` 零报错，但业务结果不对：输入是 `[输入数据]`，预期输出 `[预期值]`，实际输出 `[实际值]`。请**不要直接给我修复后的代码**，而是帮我：① 列出 2–3 条最有可能的排查假设；② 告诉我应该把 VS Code 断点打在哪几行、在 Variables 面板重点观察哪些变量来亲手验证假设。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接让 AI 重写整段逻辑然后复制粘贴覆盖，自己一次断点都没打过；
  - ❌ 遇到 `Error.stack` 连看都不看一眼就整屏甩给 AI 说“报错了帮我修”（至少先自己挑出最上面 1–3 行属于你自己文件的报错帧，带着自己的初步判断再去问 AI！）。

### 下节预告
今天你已经学会暂停程序、亲眼透视 Variables 面板里每个变量的实时值。但很快你会遇到一个让无数初学者怀疑人生的灵异现象：**我明明只改了对象 B 的属性，为什么从来没碰过的对象 A 居然也跟着悄悄变了？！** 下一课 **`L04`：数据在内存里长什么样？值类型、引用类型与作用域心智**，我们将揭开计算机内存的“便利贴 vs 储物柜钥匙”底层真相，为你打通 Phase 0 的最后一块核心心智拼图！
