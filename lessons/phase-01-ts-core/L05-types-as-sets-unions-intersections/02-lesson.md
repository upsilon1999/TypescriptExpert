# `L05`：类型是值的集合：基础类型、字面量类型、联合与交叉

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`75–90 分钟` | **难度**：`★★☆☆☆`
> **前置课程**：[L01](../../phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md) · [L02](../../phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/02-lesson.md) · [L03](../../phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md) · [L04](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md) | **关联 Demo**：`demos/L05-D01-sets-literals-unions-intersections`、`demos/L05-D02-unknown-vs-any-contagion` | **关联项目**：`projects/p1-cli-expense-tracker`（本课正式初始化）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **建立“类型 = 合法值的集合”第一性心智**：画出从空集 `never` → 字面量类型 → 联合类型（`|`）→ 宽泛基础类型（`string`/`number`）→ 安全全集 `unknown` 的集合包容阶梯，并说清为什么 `const` 会锁定字面量类型而 `let` 会自动拓宽。
- [ ] **用字面量联合与对象交叉精确表达业务规则**：用 `|` 把非法拼写挡在编译期，用 `&` 组合多套对象契约，并彻底想通“为什么对象交叉 `&` 字段变多了，却依然叫交集”。
- [ ] **守住 `unknown` 底线、坚决杜绝随意 `any`**：亲手运行两个独立 Demo 及 4 组改错实验，读懂 `TS2820`、`TS2322`、`TS18046` 报错，并具备审查 AI 生成代码中隐式/显式 `any` 的火眼金睛。
- [ ] **亲手启动第一个实战项目 P1**：搭建并验收 `projects/p1-cli-expense-tracker`（CLI 个人记账与预算分析引擎）的基础工程骨架与领域类型定义。

### 课前 1 分钟环境检查
在仓库根目录（`E:\workspace\TypescriptExpert`）打开终端，运行以下命令确认 Phase 0 底座正常且工具链就绪：

```powershell
node -v; pnpm -v; pnpm run status
```

看到 Node.js `>= 22.14.0`、pnpm `>= 10.0.0`，且 `L01`–`L04` 均已显示 `PASSED`，即可正式开启 Phase 1！

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

欢迎正式踏入 **Phase 1**！从今天起，我们要开始打造你的第一个真实项目——**CLI 个人记账与预算分析引擎（P1）**。

先看两个在公司真实代码评审中几乎每周都在上演的翻车现场：

- **惨案一：“明明标了 `string`，怎么账单还是对不上？”**
  小张写记账功能时，把支付方式标成了 `method: string`。结果 A 页面传入 `"alipay"`，B 页面手滑打成 `"aliPay"`（多了一个大写 `P`），C 页面干脆传了 `"zfb"`。因为三者全都是合法字符串，`tsc --noEmit` 欢快地亮起绿灯！直到月底对账，报表里漏掉了一半支付宝交易，老板找上门才发现是大小写拼写不统一。
- **惨案二：“红线太烦了，AI 让我加个 `any`，结果上线直接崩溃！”**
  小李从外部读取一条未知的备注数据，TypeScript 报红线提醒他不能直接调用 `.trim()`（用来去掉字符串首尾空格的方法）。他图省事问 AI “怎么消除报错”，并照抄了 AI 给出的 `rawNote: any`。红线瞬间消失，代码顺利上线——第二天有用户没填备注，外部传进来一个数字编号或 `null`，程序当场抛出 `TypeError: downstream.trim is not a function`，整条账单导入任务直接崩停！

**为什么刚学会给变量贴 `: string`、`: number` 还远远不够？**
因为真实业务里，你需要的不是“随便什么文字都行”，而是“**只能是指定的这几个合法值**”；面对未知外部数据时，你需要的也不是“关掉安检的 `any`”，而是“**先验明正身再放行的 `unknown`**”。要彻底驾驭 TypeScript 的类型系统，只需打通一个核心底层心智：**类型，本质上就是“合法值的集合”！**

---

## 3. 核心概念精讲

### 3.1 第一性原理：类型是“所有合法值的集合”

> **新术语解释**：
> - **类型即值的集合（Types as Sets）** —— 不要把类型当成死记硬背的语法标签，而要把它看作“所有允许通过安检的合法值组成的数学集合”。
> - **字面量类型（Literal Type）** —— 只允许取某一个精确具体值（比如 `"food"`、`200` 或 `true`）的单元素“VIP 专属类型”。
> - **空集类型（`never`）** —— 不包含任何合法值的空集合类型（就像名单上一个名字也没有），任何具体值都无法放进它里面。

在 `L02` 里，我们把类型检查比作飞机起飞前的安检员。今天我们再往深处看一层：**安检员手里拿的到底是什么？是一张“合法白名单集合”！**

用日常生活来类比：
- `string` 就像一张**“全球所有文字字符串组成的无限大白名单”**——`"hello"`、`"food"`、`"12345"`、`""` 全都在名单里；
- `number` 就像一张**“所有合法数字组成的无限大白名单”**——`0`、`38.5`、`-10`、`2026` 全在名单里；
- `boolean` 就像一张**“只有 2 个成员的小白名单”**——里面只写着 `true` 和 `false`；
- **字面量类型** `"food"` 就像一张**“只有 1 个名字的 VIP 专属白名单”**——除了精确拼写的 `"food"` 本人，连 `"Food"` 或 `"food "` 都会被门卫拦下；
- **`never`** 就像一张**“空白名单（0 个成员）”**——谁来都进不去；
- **`unknown`**（第 3.5 节详讲）就像一张**“宇宙全集白名单”**——任何值都可以先进入，但拿出来干活前必须先验明身份。

一旦建立“集合”视角，TypeScript 里最核心的一条赋值规则就自然而然浮现了：**小集合里的成员，可以安全放进大集合（因为你本来就在大名单里）；大集合里的成员，不能直接塞进小集合（因为安检员无法保证你刚好是那几个 VIP 之一）！**

```mermaid
flowchart TB
  U["安全全集 unknown<br/>(包含一切合法值)"]
  S["基础类型 string<br/>(包含所有字符串)"]
  L2["字面量联合类型<br/>'food' | 'transport' (仅 2 个值)"]
  L1["单值字面量类型<br/>'food' (仅 1 个值)"]
  N["空集 never<br/>(0 个值，谁也进不去)"]

  N -- "子集可安全赋给上级集合" --> L1
  L1 -- "子集可安全赋给上级集合" --> L2
  L2 -- "子集可安全赋给上级集合" --> S
  S -- "子集可安全赋给上级集合" --> U
```

> **类比边界提醒**：这张“白名单集合”只存在于 **TypeScript 编译期**的数学推理中，用来判断“把值 A 放进变量 B 安不安全”。正如 `L02` 学过的**类型擦除**，代码一旦转换成 JavaScript 交到 Node.js 运行，所有的集合边界和字面量类型都会被彻底抹掉，内存中只剩下普通字符串 `"food"`。

---

### 3.2 类型推导 vs 显式标注：`const` 锁定字面量与 `let` 自动拓宽

> **新术语解释**：
> - **类型推导（Type Inference）** —— 你没有手写 `: string` 等冒号标注，TypeScript 自己根据等号右边的值猜出变量类型的能力。
> - **类型拓宽（Type Widening）** —— 当你用 `let` 声明变量（例如 `let method = "alipay"`）且不写类型标注时，TypeScript 考虑到你后面可能会给它改赋其他文字，主动把它的类型从单值 `"alipay"` 放宽成宽泛的 `string` 的机制。

很多初学者刚接触 TypeScript 时会陷入一个极端：每一行代码都机械地写满 `const age: number = 18;`、`const city: string = "上海";`。其实大可不必！就像寄快递时，如果你已经把一部手机放进透明快递盒里，快递员一眼就能自动填上“电子产品”（**类型推导**），不需要你每件都手写一遍。

但是，在 **`const` 和 `let`** 身上，TypeScript 的推导策略有一个非常重要的区别（正好承接 `L04` 所学的 `const` 不可换绑特性）：

```ts
// 1. const 永远不能重新赋值，TS 直接把它锁成“单元素字面量类型”："alipay"
const fixedMethod = "alipay";

// 2. let 将来可能被改成任何其他文字，TS 自动触发“类型拓宽”，推导为宽泛的 string
let flexibleMethod = "alipay";
```

如果你此时有一个函数 `function printPaymentLabel(method: "alipay" | "wechat" | "card")`，把 `fixedMethod` 传进去**立刻通过**（因为单元素集合 `"alipay"` 是 3 元素集合的子集）；但把 `flexibleMethod` 传进去**会被拦截报错 `TS2345`**（因为大集合 `string` 塞不进小集合 `"alipay" | "wechat" | "card"`）！

那工程中到底**什么时候放手让 TS 自动推导，什么时候必须自己显式写冒号标注**？记住下面这张实战速查表：

| 场景 | 推荐做法 | 原因一句话说清 |
| :--- | :---: | :--- |
| 局部 `const`/`let` 且初始值一目了然（如 `const count = 0`） | **交给 TS 自动推导** | 减少视觉噪音，避免画蛇添足 |
| 函数的所有**参数**（如 `price: number`） | **必须显式标注** | TS 看不到未来谁会调用它，不标就会在严格模式下报错（隐式 `any`） |
| 希望把 `let` 变量限制在精确**字面量联合**内 | **必须显式标注** | 阻止 `let` 自动拓宽成宽泛的 `string` / `number` |
| **空数组**初始化（如 `const list: string[] = []`） | **必须显式标注** | 空数组里没有样本，TS 猜不出将来要往里装什么 |
| 导出给其他文件用的**函数返回值**或核心数据结构 | **强烈建议显式标注** | 防止函数体里不小心改错 `return`，把错误悄悄扩散到全项目 |

---

### 3.3 字面量类型与联合类型（`|`）：精确白名单与“共有能力”法则

> **新术语解释**：
> - **联合类型（Union Type）** —— 用单竖线 `|` 连接多个类型（如 `"alipay" | "wechat" | "card"` 或 `string | number`），表示数学里的**并集（“或”关系）**：只要属于其中任意一个集合的值都允许通过。
> - **类型收窄（Type Narrowing）** —— 编译器顺着代码里的 `if (typeof x === "string")` 等条件判断，把原本很宽的联合类型一步步缩小成更确定具体类型的智能分析过程。

回到第 2 节的惨案一。只要把支付方式写成**字面量联合类型**：

```ts
type PaymentMethod = "alipay" | "wechat" | "card";
```

现在，`"alipay"`、`"wechat"`、`"card"` 三个单值集合用 `|` 合并成了一个**精确的 3 元素白名单**。以后任何人在代码里手滑敲成 `"aliPay"` 或 `"zfb"`，根本不用等到月底对账，保存代码的一瞬间编译器就会亮红灯拦住！

再看另一种常见联合类型：**混合基础类型联合**，比如一张优惠券输入框，既可能输入字符串优惠码（`"  vip2026  "`），也可能直接输入立减金额数字（`15`）：

```ts
type CouponInput = string | number;
```

这里埋着新手高频卡点：**为什么我把 `input: CouponInput` 传进函数后，不能直接写 `input.toUpperCase()`？**
用生活类比秒懂：假设仓库的“混合接收窗口（`string | number`）”同时收**玻璃杯（能倒水）**和**精装书（能翻页）**。在还没开箱验货之前，你手里的包裹可能是杯子也可能是书——如果你闭着眼睛直接倒水（调用 `string` 专属的 `.toUpperCase()`），万一盒子里装的是书（`number`）就会当场泡毁！

因此，TypeScript 制定了铁律：**面对联合类型，在未收窄之前，你只能调用所有成员“共同拥有”的操作；想调用某个类型的专属方法，必须先用 `if (typeof ...)` 拆箱收窄！**

```ts
function formatCouponCode(input: CouponInput): string {
  if (typeof input === "string") {
    // 走进这个 if 房间，TS 已把 input 从 string | number 收窄为确定的 string！
    // .trim() 用来去掉字符串首尾多余空格；.toUpperCase() 把英文字母全部转成大写
    return `优惠券码：${input.trim().toUpperCase()}`;
  }
  // 既然前面排除了 string，走到这里 TS 自动推导出剩下的只可能是 number！
  // .toFixed(2) 用来把数字格式化成保留 2 位小数的文字（例如 15 -> "15.00"）
  return `立减金额：¥${input.toFixed(2)}`;
}
```

> **类比边界提醒**：今天我们用 `typeof` 就能轻松把 `string | number` 拆箱分开；但如果联合类型里装的是**两种不同字段结构的对象**，因为对象的 `typeof` 全都是 `"object"`，`typeof` 就分不清了——那种场景我们会在 **`L07`（可辨识联合）** 用专属标签字段彻底解决！

---

### 3.4 交叉类型（`&`）的反直觉真相：为什么属性变多了，却还叫“交集”？

> **新术语解释**：
> - **交叉类型（Intersection Type）** —— 用符号 `&` 连接多个类型（如 `TicketCore & AuditInfo`），表示数学里的**交集（“且”关系）**：一个值必须**同时满足**符号两边所有类型的全部约束条件才算合格。

这是 Phase 1 最容易让人大脑打结的概念，如果第一眼觉得绕非常正常，我们用一个“公司招聘全栈工程师”的生活类比彻底击穿它：

- **集合 A（`TicketCore` / 会前端的人）**：要求候选人简历上必须具备 `ticketId` 和 `title`（对应前端技能）；
- **集合 B（`AuditInfo` / 会后端的人）**：要求候选人简历上必须具备 `createdBy` 和 `createdAt`（对应后端技能）。

现在老板发话：我们要招满足 **`A & B`（既属于集合 A，又同时属于集合 B）** 的人！
请你想一想这两个结果：
1. **合格的候选人数量变多了还是变少了？** —— **明显变少了！** 必须同时满足两套苛刻条件的人，只落在两个圆圈重叠的**交集**区域里；
2. **但是，每一个合格候选人的简历上，必须写明的技能字段变多了还是变少了？** —— **变多了！** 他必须把 A 的全部字段和 B 的全部字段**一项不落地同时填齐**！

反过来，如果老板提出一个互相矛盾的要求：`string & number`（找一个**既是文字、同时又是数字**的原始值），世界上根本不存在这种东西，合格人数瞬间归零——这就是数学里的**空集 `never`**！

```mermaid
flowchart LR
  subgraph S1["对比 1：互斥原始类型做交叉 (&)"]
    P1["集合 A：string<br/>(所有文字)"]
    P2["集合 B：number<br/>(所有数字)"]
    PR["string & number = never<br/>(0 个成员：不存在既是文字又是数字的值)"]
    P1 --> PR
    P2 --> PR
  end

  subgraph S2["对比 2：对象契约做交叉 (&)"]
    O1["TicketCore<br/>(必含 ticketId, title)"]
    O2["AuditInfo<br/>(必含 createdBy, createdAt)"]
    OR["TicketCore & AuditInfo<br/>(条件叠加：必须同时填齐 4 个字段)"]
    O1 --> OR
    O2 --> OR
  end
```

> **类比边界提醒**：如果两个对象类型里碰巧有**同名但类型互相冲突的字段**（例如一个要求 `id: string`，另一个要求 `id: number`），把它们用 `&` 交叉后，`id` 字段的类型会变成 `string & number` 即 `never`，导致你再也构造不出合法对象！在企业项目里拆分再组合对象契约时，应保证两个子类型的字段职责清晰、不互相打架。

---

### 3.5 `unknown` 安全门卫 vs `any` 毒药传染（以及警惕 `as` 断言）

> **新术语解释**：
> - **顶层安全类型（`unknown`）** —— 包含一切合法值的安全“全集”类型：任何外部未知数据都能先收进来，但在用 `if (typeof ...)` 等方式验明正身之前，TypeScript 严禁你对它调用任何方法或读写属性。
> - **任意类型逃生舱（`any`）与隐式 `any`** —— `any` 会彻底关闭当前变量的静态类型检查，并且像病毒一样传染给被它赋值的下游变量；如果你写函数参数忘记标类型（如 `function f(x)`），TS 猜不出它是什么，就会把它当作**隐式 `any`**，在严格模式（`strict: true`）下会被直接报错拦截。
> - **类型断言（Type Assertion, `as`）** —— 写作 `rawData as string`，相当于你拍胸脯对编译器喊“别管了，听我的，把它当成字符串吧！”。它只在编译期闭嘴，**不会在运行时做任何真实数据检查**。

当你从用户输入、外部文件或网络接口拿到一份“暂时不确定长什么样”的数据时，TypeScript 提供了两个长得有点像的顶层类型：`any` 和 `unknown`。但它们在工程安全上简直是**天堂与地狱的区别**：

- **`any` = 给危险品贴上“全厂免检假通行证”**：
  不仅 `rawInput: any` 自己彻底逃离了 `tsc` 的安检，只要你写了一句 `const downstream = rawInput;`，下游变量 `downstream` 也会被悄悄传染成 `any`！就算你把方法名拼错，或者把数字 `2026` 传进去调用 `.trim()`，编译器都一片静默放行，把炸弹留到线上引爆！
- **`unknown` = 未拆封的“盲盒快递”**：
  不管外面寄来的是字符串、数字还是 `null`，仓库都能先用 `unknown` 安全签收；但如果你想往外拿出来调用 `.toUpperCase()`，门口的 X 光机（`tsc`）会立刻亮红灯拦住你（`TS18046`），强迫你先写 `if (typeof rawInput === "string")` 拆箱确认材质，确认无误才放行！

```mermaid
flowchart LR
  subgraph Bad["反面教材：any 免检假通行证（传染下游）"]
    A1["外部脏数据 2026<br/>进入 rawInput: any"] --> A2["赋值传染给 downstream<br/>(自动变成 any)"]
    A2 --> A3["调用 downstream.trim()<br/>tsc 彻底罢工：0 报错"]
    A3 --> A4["Node 运行时爆炸<br/>TypeError 崩溃"]
  end

  subgraph Good["企业正道：unknown 未拆封盲盒（强制安检）"]
    U1["外部脏数据 2026<br/>进入 rawInput: unknown"] --> U2["未检查直接调用方法？<br/>tsc 立刻报 TS18046 拦截"]
    U2 --> U3["通过 typeof === 'string'<br/>与 typeof === 'number' 分流"]
    U3 --> U4["Node 运行时零崩溃<br/>安全输出格式化结果"]
  end
```

> **类比边界提醒**：① 既然 `any` 这么危险，为什么 TypeScript 还要留着它？它主要是为了给十几年前的老旧纯 JavaScript 大项目做渐进式迁移准备的“历史逃生舱”。在本教程和现代新建企业项目中，**严禁随意使用 `: any`、`as any` 或 `@ts-ignore`**！② 同样地，不要把 `unknown` 随手写成 `(rawInput as string).toUpperCase()`——**类型断言 `as` 只是蒙住了编译器的眼睛**，如果运行期传进来数字 `2026`，它一样会在运行时当场炸出 `TypeError`！

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的记账业务逻辑干扰，我们先用 2 个高度提纯的最小化独立 Demo，把今天学的“集合视角”与“`unknown` vs `any`”全部亲手跑通并做一次“动手改错实验”！

### 4.1 Demo 1：类型即集合——字面量、联合与交叉实验室

- **所在目录**：`demos/L05-D01-sets-literals-unions-intersections/`
- **本 Demo 只讲透一件事**：亲眼验证 `const`/`let` 推导差异、字面量联合防拼错、联合类型先收窄再用，以及对象交叉 `&` 要求字段齐全、原始值交叉为空集 `never`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck
pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===
const 字面量传入通过：alipay -> 支付宝
显式标注的 let 变量安全切换：card -> 银行卡（未标注的 flexibleMethod 当前值："alipay"，类型已拓宽为宽泛 string）

=== 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===
本次结账方式：alipay（支付宝）

=== 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===
优惠券码：VIP2026
立减金额：¥15.00

=== 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===
工单 [TK-001] "修复登录按钮样式" | 创建人：小李 | 日期：2026-12-12
string & number 交叉结果是空集 never，空集数组只能保持 0 个元素，当前长度：0
```

#### 第 2 步：逐段拆解代码（零跳步，完整覆盖第 1–85 行）
打开 `demos/L05-D01-sets-literals-unions-intersections/src/index.ts`，按 2 个完整片段逐行对照阅读：

**片段 A：实验 1 与实验 2（第 1–35 行）**

```ts
// demos/L05-D01-sets-literals-unions-intersections/src/index.ts (第 1–35 行)
// === 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===
// const 永不换绑，TS 自动把它推导为只含 1 个值的“字面量类型”："alipay"
const fixedMethod = "alipay";
// let 未来可能被重新赋值，TS 会自动把它的类型拓宽（Type Widening）为宽泛的 string
let flexibleMethod = "alipay";

type PaymentMethod = "alipay" | "wechat" | "card";

function printPaymentLabel(method: PaymentMethod): string {
  if (method === "alipay") {
    return "支付宝";
  }
  if (method === "wechat") {
    return "微信支付";
  }
  return "银行卡";
}

console.log("=== 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===");
// fixedMethod 的类型是单元素集合 "alipay"，它是 PaymentMethod 的子集，所以直接通过！
console.log(`const 字面量传入通过：${fixedMethod} -> ${printPaymentLabel(fixedMethod)}`);
// 如果直接把未标注的 let 变量 flexibleMethod（已被拓宽为 string）传给 printPaymentLabel，TS 会报 TS2345！
// 正确做法：给 let 变量显式标注精确集合类型
let explicitMethod: PaymentMethod = "wechat";
explicitMethod = "card";
console.log(
  `显式标注的 let 变量安全切换：${explicitMethod} -> ${printPaymentLabel(explicitMethod)}（未标注的 flexibleMethod 当前值："${flexibleMethod}"，类型已拓宽为宽泛 string）`,
);

// === 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===
console.log("\n=== 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===");
// 动手改错实验 A 位置：把下面的 "alipay" 临时改成拼错的 "aliPay" 或 "bitcoin"
const payMethod: PaymentMethod = "alipay";
console.log(`本次结账方式：${payMethod}（${printPaymentLabel(payMethod)}）`);
```

- **第 3–5 行与第 21–25 行**：仔细把鼠标在 VS Code 里悬停到 `fixedMethod` 和 `flexibleMethod` 上看看！你会亲眼看到 VS Code 弹窗提示：`const fixedMethod: "alipay"`，而 `let flexibleMethod: string`。因此第 21 行直接把 `fixedMethod` 传给需要 `PaymentMethod` 的函数完全合法；而需要用 `let` 后续改值时，必须像第 24 行那样显式写上 `: PaymentMethod`，既允许合法切换成 `"card"`，又挡住所有非法文字。
- **第 9–17 行**：`printPaymentLabel` 里用前两个 `if` 排除了 `"alipay"` 和 `"wechat"` 后，走到第 16 行时，TypeScript 顺着集合推理已经确定剩下的唯一合法成员就是 `"card"`！

**片段 B：实验 3 与实验 4（第 36–85 行）**

```ts
// demos/L05-D01-sets-literals-unions-intersections/src/index.ts (第 36–85 行)
// === 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===
type CouponInput = string | number;

function formatCouponCode(input: CouponInput): string {
  // 在 if 之前，input 可能是 string 也可能是 number，直接调 .toUpperCase() 或 .toFixed() 都会被 TS 拦截！
  if (typeof input === "string") {
    // 走进这里后，TS 把 input 的集合收窄为 string，可以安全调用去空格 .trim() 和转大写 .toUpperCase()
    return `优惠券码：${input.trim().toUpperCase()}`;
  }
  // 走到这里后，TS 知道剩下的只可能是 number，可以安全调用保留两位小数 .toFixed(2)
  return `立减金额：¥${input.toFixed(2)}`;
}

console.log("\n=== 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===");
console.log(formatCouponCode("  vip2026  "));
console.log(formatCouponCode(15));

// === 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===
type TicketCore = {
  ticketId: string;
  title: string;
};

type AuditInfo = {
  createdBy: string;
  createdAt: string;
};

// 对象交叉：同时满足 TicketCore 和 AuditInfo 两套约束，合法成员必须填齐两边全部字段！
type AuditedTicket = TicketCore & AuditInfo;

// 对比：对互不相交的两个原始类型做交叉，没有任何值既是 string 又是 number，结果是空集 never
type ImpossibleValue = string & number;
const emptySetList: ImpossibleValue[] = [];

console.log("\n=== 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===");
// 动手改错实验 B 位置：临时注释掉下面对象中的 createdBy 行，观察 TS2322 缺字段报错
const ticket: AuditedTicket = {
  ticketId: "TK-001",
  title: "修复登录按钮样式",
  createdBy: "小李",
  createdAt: "2026-12-12",
};

console.log(
  `工单 [${ticket.ticketId}] "${ticket.title}" | 创建人：${ticket.createdBy} | 日期：${ticket.createdAt}`,
);
console.log(
  `string & number 交叉结果是空集 never，空集数组只能保持 0 个元素，当前长度：${emptySetList.length}`,
);
```

- **第 39–47 行**：`typeof input === "string"` 把 `string | number` 一劈为二——`if` 块里面变成纯 `string`，因为有 `return` 提前返回，走到第 46 行时 TypeScript 自动排除 `string`，稳稳推导出 `input` 一定是 `number`。
- **第 67–69 行**：在 VS Code 里把鼠标悬停到 `ImpossibleValue` 上，你会看到编译器直接把它化简显示为 `type ImpossibleValue = never`！一个装 `never` 的空数组 `emptySetList` 合法，但你永远无法往里面塞进任何具体值。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（故意拼错字面量大小写，触发 `TS2820`）**：
1. 打开 `demos/L05-D01-sets-literals-unions-intersections/src/index.ts`，找到第 `33` 行：
   ```ts
   const payMethod: PaymentMethod = "alipay";
   ```
2. 把它临时改成大小写拼错的 `"aliPay"` 并保存：
   ```ts
   const payMethod: PaymentMethod = "aliPay";
   ```
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(33,7): error TS2820: Type '"aliPay"' is not assignable to type 'PaymentMethod'. Did you mean '"alipay"'?
   ```
5. **人话翻译与底层启示**：`"aliPay"` 不在 `PaymentMethod` 的 3 元素白名单里，TypeScript 不仅立刻拦截，连“你是不是想打 `"alipay"`？”都贴心帮你猜出来了！回头想想第 2 节的对账惨案，如果当初标的是 `PaymentMethod` 而不是宽泛 `string`，事故根本没有机会发生。
6. **还原代码**：把第 `33` 行改回 `"alipay"` 并保存，运行 `typecheck` 确认恢复零报错。

**实验 B（交叉类型对象故意漏填字段，触发 `TS2322`）**：
1. 打开 `demos/L05-D01-sets-literals-unions-intersections/src/index.ts`，找到第 `76` 行：
   ```ts
     createdBy: "小李",
   ```
2. 在前面加上双斜杠临时注释掉并保存：
   ```ts
     // createdBy: "小李",
   ```
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l05-d01-sets-literals-unions run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(73,7): error TS2322: Type '{ ticketId: string; title: string; createdAt: string; }' is not assignable to type 'AuditedTicket'.
     Property 'createdBy' is missing in type '{ ticketId: string; title: string; createdAt: string; }' but required in type 'AuditInfo'.
   ```
5. **人话翻译与底层启示**：报错精准点出了 `AuditInfo` 里必填的 `createdBy` 缺失。这就是 `&` 交集契约的威力——把多张小型可复用蓝图拼成复杂业务对象，少填任何一张蓝图的字段都会在起飞前被拦下！
6. **还原代码**：取消第 `76` 行注释并保存，运行 `typecheck` 确认恢复零报错。

---

### 4.2 Demo 2：`unknown` 安全门卫 vs `any` 毒药传染实验室

- **所在目录**：`demos/L05-D02-unknown-vs-any-contagion/`
- **本 Demo 只讲透一件事**：眼见为实——亲眼看到 `any` 如何在 `tsc` 全绿的假象下把程序炸停，以及 `unknown` 如何强迫你写出零崩溃的安全代码。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck
pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：any 毒药实况——关闭安检并向下游传染 ===
[any 传入字符串] 侥幸成功 -> "COFFEE"
[any 传入数字] 运行时当场崩溃！捕获异常：TypeError: downstream.trim is not a function

=== 实验 2：unknown 安全门卫——先安检收窄再使用 ===
[unknown 传入 "  coffee  "] -> 文本标签：COFFEE
[unknown 传入 2026]         -> 数字编号：#2026
[unknown 传入 null]         -> （空值 null，已安全拦截）
[unknown 传入 true]         -> （其他未知类型，已安全兜底）
```

#### 第 2 步：逐段拆解代码（零跳步，完整覆盖第 1–50 行）
打开 `demos/L05-D02-unknown-vs-any-contagion/src/index.ts`：

```ts
// demos/L05-D02-unknown-vs-any-contagion/src/index.ts (第 1–50 行)
// === 实验 1：any 毒药实况——关闭安检并向下游传染，编译全绿但运行炸雷 ===
function parseUnsafeTag(rawInput: any): string { // @ts-expert-allow-any: 教学反例：演示 any 关闭安检并向下游传染
  // 危险的传染链：因为 rawInput 是 any，downstream 也会自动被传染成 any！
  const downstream = rawInput;
  // 哪怕上游误传了数字 2026，直接调用字符串专属方法 .trim().toUpperCase()，tsc 也一言不发！
  return downstream.trim().toUpperCase();
}

console.log("=== 实验 1：any 毒药实况——关闭安检并向下游传染 ===");
console.log(`[any 传入字符串] 侥幸成功 -> "${parseUnsafeTag("  coffee  ")}"`);

try {
  // 外部数据不小心传进来一个数字 2026：编译期安检因为 any 已罢工，运行时当场爆炸！
  const crashResult = parseUnsafeTag(2026);
  console.log(`[any 传入数字] 结果 -> ${crashResult}`);
} catch (error) {
  if (error instanceof Error) {
    console.log(`[any 传入数字] 运行时当场崩溃！捕获异常：${error.name}: ${error.message}`);
  }
}

// === 实验 2：unknown 安全门卫——任何值都能收进来，但必须先过 typeof 安检才能操作 ===
function formatSafeInput(rawInput: unknown): string {
  // 动手改错实验 A 位置：如果取消下面这行注释，未做安检直接调用 .toUpperCase()，tsc 会立刻报 TS18046 拦住你！
  // console.log(rawInput.toUpperCase());

  if (typeof rawInput === "string") {
    const cleaned = rawInput.trim();
    if (cleaned === "") {
      return "（空字符串）";
    }
    return `文本标签：${cleaned.toUpperCase()}`;
  }

  if (typeof rawInput === "number") {
    return `数字编号：#${rawInput.toFixed(0)}`;
  }

  if (rawInput === null) {
    return "（空值 null，已安全拦截）";
  }

  return "（其他未知类型，已安全兜底）";
}

console.log("\n=== 实验 2：unknown 安全门卫——先安检收窄再使用 ===");
console.log(`[unknown 传入 "  coffee  "] -> ${formatSafeInput("  coffee  ")}`);
console.log(`[unknown 传入 2026]         -> ${formatSafeInput(2026)}`);
console.log(`[unknown 传入 null]         -> ${formatSafeInput(null)}`);
console.log(`[unknown 传入 true]         -> ${formatSafeInput(true)}`);
```

- **第 2 行行尾的特殊注释 `// @ts-expert-allow-any: ...`**：本仓库的自动化体检脚本 `verify:lesson` 和 `verify:all` 会扫描全仓源码，一旦抓到任何 `: any` 或 `as any` 就会直接判失败！只有像这里专门演示反面教材的教学行，附带这条豁免理由注释才能放行——你自己在实战项目和练习里一律不准写 `any`。
- **第 4 行与第 6 行**：注意第 4 行我们根本没给 `downstream` 写 `: any`，只写了 `const downstream = rawInput;`——这就是 **`any` 的病毒式传染**！只要上游有一个 `any`，它碰过的所有变量都会失去类型保护，第 14 行传入数字 `2026` 时编译零告警，运行瞬间抛出 `TypeError`。
- **第 23–44 行**：同样接收任意未知数据，`formatSafeInput` 用 `unknown` 当入口，依次用 `typeof === "string"`、`typeof === "number"`、`=== null`（复习 `L04`：绝不用 `typeof` 判 `null`！）收窄处理，最后留一条兜底分支，无论外部塞进什么奇葩数据都能从容应对、绝不崩溃。（顺带提醒一个小坑：在 JS 中 `typeof NaN` 也是 `"number"`，所以在处理严肃的财务金额计算时，还要像后面自测题 4 那样搭配 `Number.isFinite()` 进一步排除 `NaN`！）

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（跳过安检直接操作 `unknown`，触发 `TS18046`）**：
1. 打开 `demos/L05-D02-unknown-vs-any-contagion/src/index.ts`，找到第 `25` 行：
   ```ts
     // console.log(rawInput.toUpperCase());
   ```
2. 去掉行首的 `// ` 注释符号并保存：
   ```ts
     console.log(rawInput.toUpperCase());
   ```
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(25,15): error TS18046: 'rawInput' is of type 'unknown'.
   ```
5. **人话翻译与底层启示**：`TS18046` 就是安全门卫举起的红牌：“`rawInput` 现在还是未拆封的 `unknown`，没过 `typeof` 安检前，禁止直接调用 `.toUpperCase()`！”

**实验 B（模仿偷懒做法把 `unknown` 改成 `any`，亲眼目睹“编译全绿却线上崩停”）**：
1. **暂时保留刚才第 `25` 行取消注释后的代码**，同时把第 `23` 行参数从 `unknown` 临时改成 `any` 并保存：
   ```ts
   function formatSafeInput(rawInput: any): string {
   ```
2. 依次运行 `typecheck` 和 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck
   pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run start
   ```
3. **你会看到的真实震撼现象**：
   - `typecheck` 居然**零报错静默通过**！
   - 一运行 `start`，第 47 行传入字符串 `"  coffee  "` 侥幸打印成功，但紧接着第 `48` 行传入数字 `2026` 时，程序当场爆炸并打印报错堆栈（复习 `L03` 读栈技巧！）：
   ```text
   TypeError: rawInput.toUpperCase is not a function
       at formatSafeInput (.../demos/L05-D02-unknown-vs-any-contagion/src/index.ts:25:24)
       at <anonymous> (.../demos/L05-D02-unknown-vs-any-contagion/src/index.ts:48:45)
   ```
4. **底层启示**：以后每当你想顺手敲下 `: any` 消除红线时，请回想刚才屏幕里炸出的这行 `TypeError`——`any` 从来不是修 Bug，而是拔掉火警警报器的电源！
5. **实验收尾（务必还原）**：把第 `23` 行改回 `rawInput: unknown`，把第 `25` 行重新注释为 `// console.log(rawInput.toUpperCase());` 并保存；运行全课校验确认 2 个 Demo 恢复全绿：
   ```powershell
   pnpm run verify:lesson -- L05
   ```

---

## 5. 底层原理剖析（知其然更知其所以然）

如果你想真正从“会写 TS 语法”迈向“具备资深架构师的类型系统直觉”，下面 3 个底层原理会帮你打通任督二脉：

### 5.1 为什么对象交叉 `A & B` 在数学上确实是“交集”？——结构化类型系统
> **新术语解释**：**结构化类型系统（Structural Type System）** —— TypeScript 判断一个对象属不属于某个类型，**只看它长得是否满足所需字段结构**（业内常戏称为“鸭子类型”：走起来像鸭子、叫起来像鸭子，就认为它是鸭子），而不死板要求它必须先声明继承自某个名字。

站在“结构化类型 + 集合”的视角，对象类型 `RecordMeta = { id: string; createdAt: string }` 代表的集合其实是：**宇宙中所有至少拥有 `id: string` 和 `createdAt: string` 这两个字段的对象**（哪怕它顺带还多带了 `amountCents` 或 `note` 字段，它依然属于这个集合！）。
同样地，`ExpensePayload` 代表**宇宙中所有至少拥有记账业务 5 个字段的对象**。
所以，当你求这两个巨大集合的**数学交集 `RecordMeta & ExpensePayload`** 时，落入重叠区的对象，自然就是**同时至少拥有这两边全部 7 个字段的对象**！这彻底从底层数学上统一了为什么原始值交叉 `string & number` 是空集 `never`，而对象交叉 `A & B` 字段变多——**底层用的是同一套集合交集规则，没有任何自相矛盾的例外！**

### 5.2 `unknown`、`never` 与 `any` 在类型体系里的真实地位
在编程语言类型理论里，所有合法类型构成一张从底到顶的“集合网络”：
- **`unknown` 是顶类型（Top Type）**：集合的最高天花板，**任何类型都可以安全赋值给 `unknown`**；但它不能未经收窄直接赋给具体类型（除 `unknown` 和 `any` 外）。
- **`never` 是底类型（Bottom Type）**：集合的最低地板（空集），**没有任何具体值能赋给 `never`**；但在数学上空集是任何集合的子集，所以 `never` 可以赋给任何类型（`L07` 讲“穷尽性检查”时，我们就是利用“任何具体值都塞不进 `never`”这一铁律，逼迫编译器帮你抓出漏写的分支！）。
- **`any` 是跳出数学集合的“双面作弊通道”**：它既允许任何类型塞进来，又允许自己伪装成任何类型塞出去——直接破坏了整张集合网络的可靠性，这也是为什么中大型企业代码库都在 CI 门禁里严厉封杀 `any`。

### 5.3 为什么财务金额用整数“分”（`amountCents`）存储？
在下面即将搭建的 P1 记账项目里，你会看到我们没有把金额存成小数 `38.5`（元），而是存成了整数 `3850`（分：`amountCents: number`）。这是因为 JavaScript（以及绝大多数编程语言）的 `number` 底层采用二进制浮点数（IEEE 754）存小数，在二进制里像 `0.1 + 0.2` 根本存不精确，算出来会变成 `0.30000000000000004`！在账单和电商支付系统里，**用最小货币整数单位“分”做计算、仅在最后展示给用户时才除以 `100` 格式化成两位小数**，是中大型企业防对账误差的黄金基本功。

---

## 6. 实战项目集成：正式初始化 P1（`projects/p1-cli-expense-tracker/`）

🎉 **里程碑时刻！** 从今天起，我们正式开启 Phase 1 贯穿 7 节课（`L05`–`L11`）的第一个实战项目：**P1 — CLI 个人记账与预算分析引擎**。

本课目标非常聚焦、绝不贪多：**搭起 P1 的干净工程骨架，并用今天所学的字面量联合、对象交叉 `&` 和 `unknown` 安全清洗，把“记账领域基础类型契约”牢牢立起来！**

### 本课改动文件清单
```text
projects/p1-cli-expense-tracker/
├── package.json            # [新增] 项目身份证与 typecheck / start 脚本
├── tsconfig.json           # [新增] 继承根目录严格 TypeScript 规则
├── README.md               # [新增] P1 业务定位、L05–L11 演进路线与验收命令
└── src/
    ├── types/
    │   └── expense.ts      # [新增] 记账领域基础类型（字面量联合/交叉类型）与安全清洗辅助函数
    └── index.ts            # [新增] 首版 CLI 账单预览程序入口
```

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p1-cli-expense-tracker/package.json` | 声明包名 `@ts-expert/p1-cli-expense-tracker`、ESM 模块模式与运行脚本 |
| `新增` | `projects/p1-cli-expense-tracker/tsconfig.json` | 继承 `../../tsconfig.base.json`，启用全套严格检查 |
| `新增` | `projects/p1-cli-expense-tracker/README.md` | 记录 P1 项目说明与后续各课演进路线 |
| `新增` | `projects/p1-cli-expense-tracker/src/types/expense.ts` | 定义 `TransactionKind`、`ExpenseCategory`、`CurrencyCode`、`ExpenseRecord` 与 `normalizeRawNote` / `formatAmount` |
| `新增` | `projects/p1-cli-expense-tracker/src/index.ts` | 导入领域类型与辅助函数，构造 3 条强类型账单并打印首版预览清单 |

### 关键实现步骤与零跳步代码解析

#### 第 1 步：项目配置文件（`package.json` 与 `tsconfig.json`）

文件路径：`projects/p1-cli-expense-tracker/package.json`

```json
{
  "name": "@ts-expert/p1-cli-expense-tracker",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Phase 1 实战项目 P1：CLI 个人记账与预算分析引擎",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "start": "tsx src/index.ts"
  }
}
```

文件路径：`projects/p1-cli-expense-tracker/tsconfig.json`

```json
{
  "extends": "../../tsconfig.base.json",
  "include": ["src"]
}
```

因为根目录的 `pnpm-workspace.yaml` 已经提前声明了 `"projects/*"`，只要按规范建好这两个文件，pnpm 就会自动把 `@ts-expert/p1-cli-expense-tracker` 纳入整个仓库工作区，无需额外修改根目录配置！

#### 第 2 步：记账领域基础类型与清洗函数（`src/types/expense.ts`，完整 50 行）

> **新术语解释**：**导出与导入（`export` / `import`）** —— 当项目拆分出多个文件时，在一个文件里给类型或函数前面加上 `export`（导出），就相当于把它放进“对外借阅架”，另一个文件才能用 `import`（导入）拿来复用。

打开 `projects/p1-cli-expense-tracker/src/types/expense.ts`：

```ts
// projects/p1-cli-expense-tracker/src/types/expense.ts (第 1–50 行)
// 1. 字面量联合类型：把所有合法的记账枚举值收紧成精确白名单集合
export type TransactionKind = "expense" | "income";

export type ExpenseCategory =
  | "food"
  | "transport"
  | "housing"
  | "entertainment"
  | "study"
  | "other";

export type CurrencyCode = "CNY" | "USD";

// 2. 元信息与业务字段拆分，再用交叉类型（&）组合成完整记账记录契约
export type RecordMeta = {
  id: string;
  createdAt: string;
};

export type ExpensePayload = {
  kind: TransactionKind;
  category: ExpenseCategory;
  // 企业级财务习惯：用整数“分”存金额（例如 3850 代表 38.50 元），避免小数二进制计算精度误差
  amountCents: number;
  currency: CurrencyCode;
  note: string;
};

// 交叉类型：一条合法的完整账单，必须同时满足 RecordMeta 和 ExpensePayload 的全部字段要求
export type ExpenseRecord = RecordMeta & ExpensePayload;

// 3. 面对来自外部的未知原始备注，一律先用 unknown 接住，经 typeof 收窄后再安全使用
export function normalizeRawNote(rawNote: unknown): string {
  if (typeof rawNote === "string") {
    const trimmed = rawNote.trim();
    if (trimmed !== "") {
      return trimmed;
    }
  }
  return "（无备注）";
}

// 4. 根据币种字面量联合格式化金额展示
export function formatAmount(amountCents: number, currency: CurrencyCode): string {
  const majorUnits = (amountCents / 100).toFixed(2);
  if (currency === "CNY") {
    return `¥${majorUnits}`;
  }
  return `$${majorUnits}`;
}
```

- **第 2–12 行**：把收支类型、6 大消费分类和币种全部用**字面量联合**钉死！以后整个记账系统里，谁敢把 `"food"` 拼成 `"Food"`、把 `"CNY"` 拼成 `"RMB"`，编译器立刻拦停。
- **第 15–30 行**：刻意把系统自动生成的元信息（`RecordMeta`：`id`、`createdAt`）和用户录入的业务内容（`ExpensePayload`）拆成两块，再用 **`&` 交叉类型**拼成 `ExpenseRecord`。这样做大有深意——到了下节课 `L06` 实现“新增记账记录”函数时，调用者只需提交 `ExpensePayload`，系统再自动补上 `RecordMeta`，结构清晰又零重复！
- **第 33–41 行**：`normalizeRawNote` 演示了如何守住系统边界：不管外部塞进来什么未知备注（`unknown`），先确认 `typeof rawNote === "string"` 且去掉首尾空格后不等于空字符串（`!==` 表示“严格不等于”，是 `===` 的反义词），其余非字符串或空文本一律安全兜底为 `"（无备注）"`。
- **第 43–50 行**：`formatAmount` 把整数“分”除以 `100` 并用 `.toFixed(2)` 转成两位小数展示，再借助字面量联合 `CurrencyCode`（`"CNY" | "USD"`）匹配货币符号 `¥` 或 `$`（在 `L06` 编写“新增记账记录”纯函数时，我们还会为 `amountCents` 加上“必须为正整数”的运行时入参校验，避免负数金额与外层收支符号拼出 `--¥` 的边界问题）。

#### 第 3 步：首版 CLI 预览入口（`src/index.ts`，完整 57 行）

> **新术语解释**：**仅类型导入（`import type`）与 `NodeNext` 扩展名规则** —— ① `import type { ExpenseRecord } ...` 明确告诉编译器“我只借用编译期类型蓝图，不包含运行时代码”，让类型擦除干干净净；② 本仓库启用了现代 Node.js ESM 模块规则（`NodeNext`），要求相对路径导入**必须写明编译后的 `.js` 后缀**（如 `"./types/expense.js"`），不用担心，TypeScript 和 `tsx` 会自动把它精准对应回你的 `.ts` 源文件！

打开 `projects/p1-cli-expense-tracker/src/index.ts`：

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 1–57 行)
// 仅导入编译期类型蓝图时，严格模式（verbatimModuleSyntax）要求显式写作 import type
import type { ExpenseRecord } from "./types/expense.js";
// 导入运行时需要真实执行的函数，相对路径在 NodeNext 模式下以编译目标 .js 后缀书写
import { formatAmount, normalizeRawNote } from "./types/expense.js";

// 模拟从外部命令行或文件读到的未经清洗的原始备注（类型设为 unknown，绝不写 any！）
const rawExternalNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawExternalNote2: unknown = null;
const rawExternalNote3: unknown = 404;

// 严格遵守 ExpenseRecord 契约的首批示例账单记录
const sampleRecords: ExpenseRecord[] = [
  {
    id: "REC-001",
    createdAt: "2026-12-12",
    kind: "expense",
    category: "food",
    amountCents: 3850,
    currency: "CNY",
    note: normalizeRawNote(rawExternalNote1),
  },
  {
    id: "REC-002",
    createdAt: "2026-12-12",
    kind: "expense",
    category: "study",
    amountCents: 1990,
    currency: "USD",
    note: normalizeRawNote(rawExternalNote2),
  },
  {
    id: "REC-003",
    createdAt: "2026-12-12",
    kind: "income",
    category: "other",
    amountCents: 50000,
    currency: "CNY",
    note: normalizeRawNote(rawExternalNote3),
  },
];

function printExpensePreview(records: ExpenseRecord[]): void {
  console.log("=== P1 CLI 个人记账与预算分析引擎（L05 基础类型骨架预览） ===");
  for (const record of records) {
    let sign = "-";
    if (record.kind === "income") {
      sign = "+";
    }
    const formattedMoney = formatAmount(record.amountCents, record.currency);
    console.log(
      `[${record.id}] ${record.createdAt} | ${record.kind} | ${record.category} | ${sign}${formattedMoney} | 备注：${record.note}`,
    );
  }
  console.log(`共加载 ${records.length} 条已通过严格类型校验的账单记录。`);
}

printExpensePreview(sampleRecords);
```

### 项目级验收命令与真实输出

在仓库根目录依次运行以下命令，验收 P1 骨架与全仓库回归健康度：

```powershell
# 1. 对 P1 执行严格类型检查与运行预览
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start

# 2. 运行全仓库统一校验（覆盖全部 Demo 与 P1 项目）
pnpm run verify:all
```

运行 `start` 后，你的终端应看到与下面完全一致的 P1 首版输出：

```text
=== P1 CLI 个人记账与预算分析引擎（L05 基础类型骨架预览） ===
[REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
[REC-002] 2026-12-12 | expense | study | -$19.90 | 备注：（无备注）
[REC-003] 2026-12-12 | income | other | +¥500.00 | 备注：（无备注）
共加载 3 条已通过严格类型校验的账单记录。
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：我明明写的是 `let cat = "food"`，传给需要 `ExpenseCategory` 的函数时却报错 `TS2345: Argument of type 'string' is not assignable to parameter of type 'ExpenseCategory'.`？
- **根因解析**：因为你用了 `let` 且没有写冒号标注，TypeScript 触发了**类型拓宽（Type Widening）**，把 `cat` 的类型猜成了宽泛大集合 `string`；大集合 `string` 无法塞进小集合 `ExpenseCategory`（6 个固定分类名）。
- **一步步修复法**：
  1. 如果这个变量后续不需要重新赋值，直接把 `let` 改成 `const`（`const cat = "food";`），TS 会把它锁成单元素字面量 `"food"`，自动通过！
  2. 如果这个变量后续确实要切换分类，请给 `let` 加上显式类型标注：`let cat: ExpenseCategory = "food";`。

### Q2：变量类型是 `string | number`，我想调 `.toUpperCase()` 却报错 `TS2339: Property 'toUpperCase' does not exist on type 'string | number'.`？
- **根因解析**：在拆箱确认它到底是 `string` 还是 `number` 之前，TypeScript 担心你传入的是 `number`（数字没有 `.toUpperCase()` 方法，强行调用会在运行时抛 `TypeError`），因此只允许访问两者共有的属性。
- **一步步修复法**：
  1. 在调用专属方法前加上 `if (typeof value === "string") { ... }` 做**类型收窄**；
  2. 在 `if` 块内安全调用 `.toUpperCase()` / `.trim()`，在另一条分支安全调用数字方法 `.toFixed()`；
  3. **绝对不要**为了图省事把参数改成 `: any` 或写 `(value as string).toUpperCase()`！

### Q3：函数参数标成 `unknown` 后，报 `TS18046: 'rawInput' is of type 'unknown'.`，是不是说明 `unknown` 很难用？
- **根因解析**：恰恰相反，这说明 `unknown` 安全门卫正在尽职尽责地保护你！它提醒你“这份外部数据还没经过类型校验，不能直接当作字符串或对象操作”。
- **一步步修复法**：
  1. 用 `if (typeof rawInput === "string")`、`if (typeof rawInput === "number")`、`if (rawInput === null)` 逐一检查你真正想处理的材质；
  2. 为所有未命中的意外输入提供明确的兜底返回值（如 `"（无备注）"`）或抛出清晰业务错误；
  3. 遇到复杂外部 JSON 对象时，也不用一层层手写十几个 `if`，到 **`L10`** 我们会用企业标准库 **Zod** 一行搞定运行时结构校验！

### Q4：在 P1 新建多文件代码时，写成 `import { ExpenseRecord } from "./types/expense"` 立刻报 `TS1484` 或 `TS2835` 错？
- **根因解析**：这是本仓库 `tsconfig.base.json` 两条现代企业严格规范共同作用的结果：
  - `TS1484`（由 `verbatimModuleSyntax: true` 触发）：`ExpenseRecord` 是纯类型，必须写作 `import type { ExpenseRecord } ...`，不能和普通运行时值混着导入；
  - `TS2835`（由 `moduleResolution: "NodeNext"` 触发，报错关键词：`Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './types/expense.js'?`；若编译器未找到目标文件建议时则会报 `TS2834`）：在 Node.js 现代 ESM 模式下，相对路径导入必须带上最终目标扩展名 `.js`。
- **一步步修复法**：
  1. 把纯类型导入单独拆成 `import type { ExpenseRecord } from "./types/expense.js";`；
  2. 函数或常量导入写成 `import { formatAmount } from "./types/expense.js";`；
  3. 记住小口诀：**“文件实名为 `.ts`，相对导入写 `.js`；只借类型加 `type`，`tsc`、`tsx` 都认它！”**

---

## 8. 阶梯式自测练习

> 请先合上参考答案独立思考并动手推理，再点击折叠面板逐条核对原理解析！

### 第一关：基础概念辨析（2 题）

**题 1**：不运行代码，仅凭“小集合可以放进大集合，大集合不能直接塞进小集合”的法则，判断下面 4 行赋值语句在 TypeScript 严格模式下哪些**通过**、哪些**编译报错**？

```ts
type Status = "draft" | "published";

const a = "draft";
let b = "draft";
const c: unknown = "draft";

const test1: Status = a;   // 第 1 处：？
const test2: Status = b;   // 第 2 处：？
const test3: Status = c;   // 第 3 处：？
const test4: unknown = a;  // 第 4 处：？
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`test1` **通过**、`test2` **报错**、`test3` **报错**、`test4` **通过**。
- **原理解析**：
  1. `a` 由 `const` 声明，推导为单元素字面量类型 `"draft"`，它是 `"draft" | "published"` 的子集 → **通过**。
  2. `b` 由 `let` 声明且无标注，被自动拓宽为无限集合 `string`，大集合不能直接赋给小集合 `Status` → **报错（`TS2322`）**。
  3. `c` 的类型是全集 `unknown`，未做类型收窄前不能直接赋给更小的 `Status` → **报错（`TS2322`）**。
  4. `unknown` 是包含一切值的顶层全集，任何类型的子集都可以安全放进 `unknown` → **通过**。

</details>

**题 2**：已知以下 3 个类型定义，请判断 `type X = A & B` 和 `type Y = number & boolean` 分别代表什么？给 `X` 赋值 `{ name: "小王" }` 会发生什么？

```ts
type A = { name: string };
type B = { age: number };
type X = A & B;
type Y = number & boolean;
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - `X` 是对象交叉类型，要求合法对象**必须同时具备 `name: string` 和 `age: number` 两个必填属性**；
  - `Y` 化简为空集 **`never`**（因为不存在既是数字又是布尔值的值）；
  - 给 `X` 赋值 `{ name: "小王" }` 会触发 **`TS2322` 编译报错**（缺少类型 `B` 中必填的属性 `age`）。
- **原理解析**：交叉类型 `&` 在集合论里始终是“且（同时满足两边约束）”关系：对象同时满足两套字段要求时，合法集合变小但每个成员必须填齐所有字段；互斥原始值同时满足两边时没有任何成员符合条件，因此退化为空集 `never`。

</details>

### 第二关：火眼金睛排错与 AI 代码审查（2 题）

**题 3（排错题）**：下面函数希望支持用数字（折扣金额）或字符串（折扣码）生成提示文案，但 `tsc --noEmit` 在第 2 行直接报 `TS2339`。请指出原因并给出正确修复代码：

```ts
function renderDiscount(discount: number | string): string {
  return `本次优惠：${discount.toFixed(2)}`; // 第 2 行报错 TS2339
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题原因**：`discount` 是联合类型 `number | string`，其中 `string` 并没有 `.toFixed()` 方法，在未做类型收窄前直接调用数字专属方法会被 TS 拦截。
- **推荐修复写法**（先用 `typeof` 分流收窄）：
```ts
function renderDiscount(discount: number | string): string {
  if (typeof discount === "number") {
    return `本次立减：¥${discount.toFixed(2)}`;
  }
  return `本次优惠码：${discount.trim().toUpperCase()}`;
}
```

</details>

**题 4（AI 代码审查实战）**：假设你请 AI 帮 P1 写一个“解析外部输入金额（单位：元）并转为整数分”的辅助函数，AI 给出了下面这段看似简洁的代码。请扮演挑剔的代码审查官，找出其中 **2 处严重类型/安全隐患**，并用今天学过的 `unknown` + `typeof` 改写为安全版本：

```ts
// AI 生成的问题代码（切勿直接抄入项目！）
function parseAmountToCents(rawYuan: any): number {
  const value = rawYuan;
  return Math.round(value * 100);
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **抓出的 2 处隐患**：
  1. **参数滥用 `: any` 且向下游传染**：`rawYuan: any` 彻底关掉了编译期安检，并把 `value` 一同传染成 `any`；
  2. **缺乏运行时材质校验导致静默 `NaN` 污染账单**：一旦调用者误传了 `"abc"` 或 `undefined`，`value * 100` 不会抛错，而是静默算出 `NaN` 并污染整个记账报表！
- **推荐安全改写写法**（用 `unknown` 拦截非法输入，并利用 `Number.isFinite` 排除 `NaN`/`Infinity`）：
```ts
function parseAmountToCents(rawYuan: unknown): number {
  if (typeof rawYuan !== "number" || !Number.isFinite(rawYuan)) {
    throw new Error("金额必须是合法数字");
  }
  return Math.round(rawYuan * 100);
}
```
> 说明：前面的 `!` 是逻辑非运算符，表示“取反 / 不是”；`Number.isFinite(x)` 是 JS 内置函数，用来确认一个数字是有限的正常数值（不是 `NaN` 也不是无穷大）；`Math.round(x)` 用来对小数四舍五入取整，防止类似 `19.9 * 100 = 1989.9999999999998` 的小数误差！

</details>

### 第三关：独立动手拓展题（1 题）

**题 5（P1 实战小演练）**：请你亲手对刚建好的 `projects/p1-cli-expense-tracker` 做一次微改动，直观感受字面量联合在真实项目中的演进方式：
1. 打开 `projects/p1-cli-expense-tracker/src/types/expense.ts`，先**不要**修改 `ExpenseCategory`，直接打开 `src/index.ts`，尝试在 `sampleRecords` 数组末尾临时追加第 4 条记录，其中 `category` 写成 `"medical"`（医疗消费），金额 `12800` 分，币种 `"CNY"`，备注 `normalizeRawNote("  感冒药  ")`；
2. 保存后运行 `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck`——亲眼观察 TypeScript 立刻报 `TS2322`，拦住了尚未登记的新分类 `"medical"`；
3. 接着打开 `src/types/expense.ts`，在 `ExpenseCategory` 联合类型中正式补充 `| "medical"` 并保存，重新依次运行 `typecheck` 和 `start`，确认终端成功打印出 4 条账单记录（含 `-¥128.00 | 备注：感冒药`）；
4. **实验收尾**：为了与下节课 `L06` 的起点代码保持完全一致，验收完后请把刚才临时新增的 `| "medical"` 和第 4 条账单还原并保存，再跑一次 `pnpm run verify:all` 确认全部绿灯！

<details>
<summary>点击展开参考思路与实现示例</summary>

- **第 1 步改完 `src/index.ts` 未改类型时的报错现象**：`Type '"medical"' is not assignable to type 'ExpenseCategory'.`（`TS2322`），证明业务枚举白名单正在保护全项目。
- **第 3 步临时修改后的关键片段**：
```ts
// projects/p1-cli-expense-tracker/src/types/expense.ts 中临时增加
export type ExpenseCategory =
  | "food"
  | "transport"
  | "housing"
  | "entertainment"
  | "study"
  | "medical"
  | "other";
```
```ts
// projects/p1-cli-expense-tracker/src/index.ts 的 sampleRecords 中临时追加第 4 条
  {
    id: "REC-004",
    createdAt: "2026-12-12",
    kind: "expense",
    category: "medical",
    amountCents: 12800,
    currency: "CNY",
    note: normalizeRawNote("  感冒药  "),
  },
```
- 验收完毕记得还原两处文件，确保 `pnpm run verify:all` 全绿！

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **类型就是合法值的集合**：记住从窄到宽的阶梯 `never → 字面量 → 字面量联合(|) → 基础类型 → unknown`，小集合能安全进大集合，反向会被拦住。
2. **`const` 锁单值，`let` 会拓宽**：需要把 `let` 变量限定在几个精确选项里时，务必手动标上字面量联合类型（如 `let method: PaymentMethod = "wechat"`）。
3. **联合 `|` 先拆箱再用，交叉 `&` 两边都得满足**：处理 `string | number` 前必须先 `typeof` 收窄；对象 `A & B` 之所以字段变多，是因为候选对象必须同时满足两套字段契约。
4. **宁用 `unknown` 写两行 `if`，绝不写 `any` 毁掉安检**：`any` 会像病毒一样传染下游变量并在运行期爆出 `TypeError`；随意用 `as` 类型断言同样不会做任何运行时校验。
5. **现代多文件 TS 口诀**：纯类型用 `import type`，`NodeNext` 相对路径写 `.js`，财务金额用整数“分”存。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 类型即值的集合（Types as Sets） | 每个类型都是“所有合法值组成的白名单集合”，小集合可安全赋给大集合 |
| 字面量类型（Literal Type） | 只允许取某一个精确具体值（如 `"food"`）的 1 人 VIP 专属类型 |
| 类型推导与类型拓宽（Type Inference / Widening） | TS 按初始值自动猜类型；`let` 未标注时会自动从字面量放宽为宽泛基础类型 |
| 联合类型（Union Type, `\|`） | 用 `\|` 表达“或”关系（并集），取多个集合的合集；使用前只能调共有能力 |
| 类型收窄（Type Narrowing） | 编译器顺着 `if (typeof ...)` 等分支把宽泛集合逐步缩小为确定具体类型 |
| 交叉类型（Intersection Type, `&`） | 用 `&` 表达“且”关系（交集），对象交叉需填齐两边全部字段，互斥原始值交叉得 `never` |
| 空集类型（`never`） | 不包含任何合法值的空集合（如 `string & number`），任何具体值都无法放进它 |
| 顶层安全类型（`unknown`） | 包含一切值的安全“全集”，什么都能先收进来，但必须先过安检收窄再操作 |
| 任意类型逃生舱（`any`）与隐式 `any` | 彻底关闭静态安检且向下游传染的危险开关；函数参数漏标类型会触发隐式 `any` 报错 |
| 类型断言（Type Assertion, `as`） | 强令编译器闭嘴相信某类型的声明，只管编译期不管运行时真实校验 |
| 结构化类型系统（Structural Type System） | 只看对象是否具备所需字段结构来判断是否属于该类型，不要求显式名字继承 |
| 导出 / 仅类型导入 / `NodeNext` 后缀（`export` / `import type` / `.js`） | `export` 对外共享；`import type` 专借编译期类型；`NodeNext` 相对导入按编译目标写 `.js` |

### 本课 AI 辅助开发守则（阶段一：新手期 · 审查 AI 代码里的 `any` 偷懒）
在 Phase 1，你开始接触真实的 TypeScript 类型报错，而 AI 助手在急着帮你“消除红线”时，**最常犯的偷懒恶习就是偷偷塞入 `: any`、`as any` 或粗暴的 `as TargetType`**！从今天开始，建立你的**第一道 AI 代码安检关**：

- **推荐这样用 AI（绿灯行为）**：
  - 每次看到 AI 回复里出现 `any` 或 `as `，立刻亮红牌并复制下面这条审查提示词打回去：
    > “我正在学习 TypeScript（Phase 1 第 5 课：类型即集合与 `unknown`）。我注意到你刚才的示例代码里使用了 `any` / `as` 断言，这会绕过严格类型检查。请**严禁使用 `any`、`as` 和 `@ts-ignore`**，改用 `unknown` 搭配 `typeof` 类型收窄，或者用精确的字面量联合类型重写一遍，并向我解释为什么这样写更安全。”
  - 自己写完 P1 的类型定义后，也可以把 `src/types/expense.ts` 贴给 AI，只问它：“有没有哪些字段我标成了过于宽泛的 `string`，其实更适合收紧成字面量联合？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 遇到 `TS2322` / `TS18046` 报错时直接对 AI 说“帮我改到不报错就行”（极易诱发 AI 用 `any` 糊弄过关）；
  - ❌ 未经检查就直接把 AI 给出的包含 `: any` 的代码粘贴进 `projects/p1-cli-expense-tracker`。

### 下节预告
今天我们为 P1 记账引擎立好了第一版强类型数据骨架，但还留着三个悬念：**什么时候该用 `interface` 而不是 `type`？怎么在编译期防止别的函数偷偷篡改一条已经记好的账单对象（回想 `L04` 的内存“隔山打牛”！）？怎么用 `map` / `filter` / `reduce` 优雅地按分类汇总每月消费而绝不破坏原数组？**

下一课 **`L06`：函数、对象契约与“不可变数据”思维**，我们将把这些核心利器全部装进 P1，正式实现记账引擎的增删查与按分类统计纯函数！我们下节课见！
