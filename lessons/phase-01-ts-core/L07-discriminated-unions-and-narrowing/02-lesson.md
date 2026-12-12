# `L07`：可辨识联合与类型收窄：把非法状态消灭在编译期

> **所属阶段**：`Phase 01 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`70–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L02 编译期 vs 运行时](../../phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/02-lesson.md)、[L03 断点调试与调用栈](../../phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md)、[L05 类型即集合与联合交叉](../L05-types-as-sets-unions-intersections/02-lesson.md)、[L06 对象契约与不可变数据](../L06-functions-contracts-and-immutability/02-lesson.md) | **关联 Demo**：`demos/L07-D01-type-narrowing-and-guards/`、`demos/L07-D02-discriminated-unions-and-never/` | **关联项目**：`projects/p1-cli-expense-tracker`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清 TypeScript **控制流分析（CFA）**如何追踪类型变化，并能正确选用 `typeof`、精确判空、`in`、`Array.isArray` 与**自定义类型守卫（`x is T`）**安全收窄联合类型与 `unknown`。
- [ ] 一眼识破“多个布尔开关 + 一堆可选字段”拼凑出非法状态的隐患，并改写为带统一判别字段的**可辨识联合（Discriminated Union）**。
- [ ] 熟练使用 `switch...case` 配合 `assertNever(value: never)` 落地**穷尽性检查（Exhaustiveness Check）**，让未来新增状态时所有漏改分支自动在编译期报错。
- [ ] 在实战项目 **P1 记账引擎** 中引入 `Result<T, E>` 统一结果模型与 `CliCommand` 命令分发器，告别隐式 `throw` 暗雷并通过严格类型检查与运行验收。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认前序环境与 P1 项目基线正常：

```powershell
pnpm run verify:lesson -- L06
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

先来看两起在真实业务开发里几乎每周都会上演的线上翻车现场：

**翻车现场 1：一张“既支付成功、又支付失败”的幽灵订单**
假如我们要给电商订单的支付状态写一个 `interface`，新手（甚至不少老手）本能会这样写：

```ts
interface FragilePayment {
  readonly orderId: string;
  readonly isPaid: boolean;
  readonly isFailed: boolean;
  readonly paidAt?: string;
  readonly failReason?: string;
}
```

看起来好像很省事？但只要某位同事写错了一行代码，拼出下面这个荒谬对象：

```ts
const impossiblePayment: FragilePayment = {
  orderId: "ORD-BUG-001",
  isPaid: true,
  isFailed: true,
  failReason: "银行卡余额不足",
};
```

你猜 TypeScript 会拦住它吗？**不会！一行红线都不会报！** 因为在编译器眼里，`isPaid` 是布尔、`isFailed` 是布尔、`paidAt` 可以不填，全部合规——于是“既已支付成功、又提示余额不足、还没有支付时间”的怪胎数据就堂而皇之地通过了安检，上线后把财务报表搅得一团糟。

**翻车现场 2：藏在函数签名背后的 `throw` 暗雷**
回想上一课 `L06` 我们写的 `addExpense(records, payload, meta): readonly ExpenseRecord[]`。只看这行函数签名，调用它的人根本看不出它可能会因为负数金额或重复编号而 `throw new Error(...)`！一旦同事忘了套 `try...catch`，程序在用户敲错金额的瞬间就会直接崩溃退出。

怎么才能让**非法的状态组合根本通不过编译**，同时把**“可能失败”明明白白写进返回类型**，而且在未来加新状态、新命令时让编译器**自动找出全仓库每一处漏改的代码**？答案就是今天的主角：**类型收窄**、**可辨识联合**与 **`never` 穷尽性检查**！

---

## 3. 核心概念精讲

### 3.1 控制流分析（CFA）与内置收窄工具箱

在 `L05` 我们已经见过 `if (typeof x === "string")` 能把联合类型变窄。这背后真正在干活的“大脑”叫做控制流分析。

> **新术语解释**：**控制流分析（Control Flow Analysis, CFA）** —— TypeScript 编译器顺着你的 `if`、`else`、`return`、`switch` 等代码执行路线，像查户口一样自动追踪“代码走到这一行时，这个变量此刻还可能是什么类型”的静态推理引擎。

把它想象成**机场安检分流通道**：一名旅客刚进大厅时身份很宽泛（`number | string | null | undefined`）。
- 经过第 1 道门：`if (x === undefined || x === null) return ...` —— 空值已经被提前请出去了，剩下继续往前走的人，集合里自动删掉了 `null` 和 `undefined`；
- 经过第 2 道门：`if (typeof x === "string") return ...` —— 字符串也被分流走了；
- 走到大厅尽头时，即便你**没再写任何 `if`**，安检大脑也能 100% 推理出：留到这里的 `x` 只能是 `number`！

```mermaid
flowchart TD
  S0["入口变量 discountInput<br/>类型：number | string | null | undefined"]
  G1{"discountInput === undefined<br/>或 discountInput === null ?"}
  R1["提前 return 未设置折扣<br/>（过滤掉 null 与 undefined）"]
  S1["继续向下执行<br/>剩余类型：number | string"]
  G2{"typeof discountInput === 'string' ?"}
  R2["按字符串清洗并 return 折扣码<br/>（过滤掉 string）"]
  S2["到达终点：控制流自动收窄为 number<br/>安全执行 (discountInput / 100).toFixed(2)"]

  S0 --> G1
  G1 -- 是 --> R1
  G1 -- 否 --> S1
  S1 --> G2
  G2 -- 是 --> R2
  G2 -- 否 --> S2
```

在日常 TypeScript 开发中，除了 `L02`/`L03` 见过的 `typeof` 和 `instanceof`，你最常配合控制流分析使用的还有下面 **3 个内置收窄工具**（以及一个新手极易中招的坑）：

#### 工具 1：精确判空 vs 真值收窄（千万小心 `0` 和 `""`！）

> **新术语解释**：**真值与假值（Truthy / Falsy）** —— JavaScript 在 `if (x)` 这类条件括号里，会自动把非布尔值当成真或假来判断。语言规定有且仅有 **`false`、`0`、`-0`、`0n`（大整数类型 `BigInt` 的零）、`""`（空字符串）、`null`、`undefined`、`NaN`** 这几个值是**假值（Falsy）**，其余所有值（包括空数组 `[]` 和空对象 `{}`）都是**真值（Truthy）**。

如果偷懒写 `if (!discountCents)` 来判断“用户有没有填折扣金额”，一旦遇到 `0`（0 元免单折扣），`!0` 竟然会算出 `true`，把合法的 `0` 误判成“未填写”！

> **生活类比与类比边界提醒**：真值判断就像商场里的**声控灯走廊**——安静站着不动的人（`0` 或 `""`）明明就在走廊里，却被声控开关当成“没人”直接关了灯；而写成 `x === undefined || x === null` 就像**刷实名门禁卡**，绝不误杀。**类比边界**：JS 里哪些算“假值”是语言规范死记硬背写死的名单，空盒子 `[]` 和 `{}` 在 JS 里反而是真值（Truthy），和日常直觉里的“空就算没有”不同。

#### 工具 2：`in` 运算符区分不同的对象类型

> **新术语解释**：**`in` 运算符收窄（`in` Operator Narrowing）** —— 写作 `"属性名" in 对象`，在运行时检查对象上是否存在这个属性键；当面对 `EmailNotice | SmsNotice` 这种对象联合时，TypeScript 能顺着 `if ("phone" in notice)` 自动把变量收窄到拥有 `phone` 的分支。

因为 `typeof` 对所有普通对象都只返回 `"object"`，完全分不清邮件对象和短信对象，此时 `"phone" in notice` 就是最顺手的区分手段。

#### 工具 3：`Array.isArray` 精准识别数组

> **新术语解释**：**数组材质检测（`Array.isArray`）** —— 挂在 `Array` 名下的官方内置判断工具函数，用来在运行时准确判断某个值到底是不是数组（返回 `true` 或 `false`）。

为什么不能用 `typeof` 判断数组？因为在 JavaScript 里，`typeof ["TypeScript"]` 的结果竟然是 `"object"`！它根本分不清普通对象和数组。所以只要想区分单值和数组（例如 `string | string[]`），一律使用 `Array.isArray(input)`。

> **架构师进阶小贴士**：在 TypeScript 标准库里，`Array.isArray` 对普通数组联合（如 `string | string[]`）能同时把 `if` 分支收窄为 `string[]`、`else` 分支收窄为 `string`；但如果你的参数写成 `string | readonly string[]`，因为标准库中 `Array.isArray` 签名偏向可变数组，在 `else` 分支里不会自动把 `readonly string[]` 排除掉。此时只需要**先判断 `if (typeof input === "string")`**，剩余分支自然就会干净地收窄成 `readonly string[]`！

---

### 3.2 自定义类型守卫（`x is T`）与“绝不盖假章”铁律

当我们需要多次检查一个来自外部的 `unknown` 数据是不是合法优惠券 `{ code: string; discountCents: number }` 时，自然会想把那堆 `if` 抽成一个辅助函数 `isCouponPayload(raw: unknown)`。

但如果按普通函数的写法把返回值写成 `: boolean`：

```ts
function isCouponPayload(raw: unknown): boolean {
  // 就算里面把字段检查得再仔细...
}
```

一旦你在外面写 `if (isCouponPayload(candidate)) { console.log(candidate.code); }`，编译器立刻无情报错：`TS18046: 'candidate' is of type 'unknown'`！

原因并不难理解：**TypeScript 的控制流分析为了编译速度和模块边界清晰，不会跨过普通函数调用去偷看函数内部写了什么 `if`。** 返回 `boolean` 只相当于质检员口头喊了一句“通过”，外面安检门并不知道“通过意味着这箱货到底是什么型号”。

要让外部调用者享受类型收窄，必须把返回类型写成**类型谓词**：

> **新术语解释**：**自定义类型守卫与类型谓词（Custom Type Guard / Type Predicate, `x is T`）** —— 把函数返回类型从普通的 `boolean` 写成 **`参数名 is 目标类型`**（例如 `raw is CouponPayload`）的特殊校验函数。它向编译器立下军令状：“只要我在运行时返回 `true`，你就放心把外面的这个参数当成 `CouponPayload` 来对待！”

现代 TypeScript（5.8）写自定义类型守卫甚至**完全不需要用 `as` 类型断言**：只要在函数里先写 `if (typeof raw !== "object" || raw === null) return false;`，再写 `if (!("code" in raw) || !("discountCents" in raw)) return false;`，编译器就已经允许你安全读取 `raw.code` 和 `raw.discountCents` 并逐一用 `typeof` 核验材质！

> **类比边界提醒（高危！）**：类型谓词就像质检员亲手盖上的“带型号合格章”——**TypeScript 编译器会无条件信任这枚章，而不会替你核实函数体里的 `if` 逻辑有没有偷工减料！** 如果你把 `isCouponPayload` 的函数体错误地写成 `return true;`，编译期照样全绿，运行期一读属性就会直接炸出 `TypeError`。因此：**每写一个 `x is T` 守卫，必须逐行核对每个必填属性与材质校验都真写到位，绝不盖假章！**

---

### 3.3 可辨识联合：让非法状态在编译期根本拼不出来

回到开头的电商支付痛点。就算学会了 `in` 运算符，如果支付单有 4 种甚至 8 种状态，靠 `if ("paidAt" in p)` 东凑西拼依然极难维护，而且挡不住有人把两种状态的字段混进同一个对象。

企业级 TypeScript 解决这类问题的核心武器，叫做**可辨识联合**：

> **新术语解释**：
> - **可辨识联合与判别字段（Discriminated Union / Discriminant）** —— 把一个业务对象的多种互斥形态拆成多个独立接口，并要求每个接口都包含一个**名字相同、但取值是互不相同的字面量类型**的“身份标签字段”（例如 `status: "pending"` / `"paid"` / `"failed"` / `"refunded"`），最后用 `|` 联合成一个总类型。那个统一的标签字段就叫**判别字段（Discriminant）**。
> - **非法状态不可表达原则（Make Illegal States Unrepresentable）** —— 源自高可靠软件工程的核心建模理念：与其写几十行 `if` 在运行时费力检查“是不是既成功又失败”，不如直接设计互斥的类型结构，让荒谬的数据组合在代码阶段连编译都过不去。
> - **状态机直觉（State Machine）** —— 把一个业务对象（如支付单、审批单）在生命周期中可能处于的所有合法形态，整理成有限张彼此互斥的“状态卡片”的建模方法（完整的流转矩阵有限状态机 FSM，即 Finite State Machine，将在 `L33` 深入展开）。

把“大杂烩接口”改造成 4 张互斥身份卡片后，世界瞬间清净了：

```mermaid
stateDiagram-v2
  [*] --> Pending: 创建支付单
  Pending --> Paid: 扣款成功
  Pending --> Failed: 扣款失败/超时
  Paid --> Refunded: 发起全额退款

  state "PendingPayment\nstatus: 'pending'\n必填: expiresAt" as Pending
  state "PaidPayment\nstatus: 'paid'\n必填: paidAt, transactionId" as Paid
  state "FailedPayment\nstatus: 'failed'\n必填: reason" as Failed
  state "RefundedPayment\nstatus: 'refunded'\n必填: refundedAt, refundAmountCents" as Refunded

  note right of Paid
    互斥卡片铁律：
    同一瞬间只能持有 1 张卡片！
    给 pending 混入 paidAt 会直接触发 TS2353，
    从编译期消灭“既成功又失败”的怪胎数据。
  end note
```

> **生活类比与类比边界提醒**：以前的大对象接口像一张**“可以同时勾选‘待支付’‘已支付’和‘失败’的多选表格”**，填表人手滑全勾了表格也照收；而可辨识联合就像一叠**互斥的彩色身份卡片**——你手里此刻要么拿着蓝卡（待支付，上面只有截止时间），要么拿着绿卡（已支付，上面必有交易号和支付时间），物理上根本拼不出“既成功又失败”的卡！
> **类比边界**：可辨识联合只能守住**我们自己代码里构造和传递的数据（编译期）**；如果数据来自外部 JSON 文件或网络请求（例如后续 `L19` 要学的 HTTP 网页通信请求），由于 `L02` 讲过的类型擦除，仍必须在入口处做运行时校验（自定义守卫或 `L10` 的 Zod）。

---

### 3.4 `switch...case` 与 `never` 穷尽性检查

有了可辨识联合的 4 张互斥卡片，接下来就要写代码按 `state.status` 分别处理它们。面对 3 条以上的等值分支，比起一长串 `if...else if...else if`，更清晰的标准语法是 `switch...case`：

> **新术语解释**：
> - **多路分支语句（`switch...case`）与穿透拦截（`noFallthroughCasesInSwitch`）** —— `switch (表达式)` 把表达式的值与下面每个 `case` 标签逐一精确比对，命中哪条就执行哪条代码；每个非空 `case` 末尾必须用 `return` 返回结果或用 `break`（意为“收工跳出 `switch`”）结束，否则代码会像漏水一样继续往下掉进下一个 `case`！本仓库 `tsconfig.base.json` 开启了 **`noFallthroughCasesInSwitch: true`**，漏写 `break`/`return` 会立刻编译报错（`TS7029`）。
> - **隐式漏返回检查（`noImplicitReturns`）** —— `tsconfig.base.json` 开启的另一道严格护栏：只要一个函数里**部分分支写了 `return`**，编译器就强制要求其余所有可能执行路径也必须明确 `return`，防止漏写分支后悄悄吐出 `undefined`（触发 `TS7030`）。
> - **穷尽性检查（Exhaustiveness Check）与 `assertNever`** —— 在 `switch` 的 `default`（“兜底默认分支”）里，把当前变量传给一个参数类型为 `never` 的守卫函数 `assertNever(state, context)`。回想 `L05`：`never` 是**空集**，没有任何具体值能赋给它！

为什么传给 `never` 就能自动防漏写分支？看下面这张物流分拣滑道图就能一秒顿悟：

```mermaid
flowchart TD
  IN["进入 switch (state.status)<br/>待分拣集合：pending | paid | failed | refunded"]
  C1["case 'pending' 捡走 PendingPayment"]
  C2["case 'paid' 捡走 PaidPayment"]
  C3["case 'failed' 捡走 FailedPayment"]
  C4["case 'refunded' 捡走 RefundedPayment"]
  OK_DEF["到达 default 出口<br/>剩余集合为空集：never"]
  OK_PASS["传给 assertNever(state: never)<br/>✅ never 可以赋给 never，编译通过！"]

  NEW["若未来新增第 5 态 'cancelled'<br/>却忘了加 case 'cancelled'"]
  ERR_DEF["到达 default 出口<br/>剩余集合非空：CancelledPayment"]
  ERR_FAIL["传给 assertNever(state: never)<br/>❌ 编译期立刻亮红灯 TS2345 强制补齐！"]

  IN --> C1 --> C2 --> C3 --> C4 --> OK_DEF --> OK_PASS
  C4 -. 新增状态未处理 .-> NEW --> ERR_DEF --> ERR_FAIL
```

> **生活类比与类比边界提醒**：`assertNever` 就像分拣滑道最底部的**“只允许接空气的警报筐”**。只要前面把所有已知包裹全都分拣完毕，掉进警报筐的就只有空气（`never`），一切安静通过；只要哪天业务加了一种新包裹却漏建了分拣口，新包裹一滚进筐里，编译期安检员立刻拉响红灯！
> **类比边界**：① 函数体内的 `throw new Error(... JSON.stringify(value))`（其中 `JSON.stringify` 是 JS 内置方法，把对象转成可读的 JSON 字符串方便排查）负责充当运行时最后一道防线，以防外部未经校验的脏数据强行绕过类型系统闯进来；② 当函数返回类型为 `void`（如只负责打印日志的 `printAuditBadge`）时，`noImplicitReturns` 帮不上忙，此时唯有 `assertNever` 能 100% 锁死穷尽检查！

---

## 4. 最小化独立 Demo 演练

> 接下来我们通过 2 个剥离了一切业务噪音的最小化独立 Demo，亲手运行并亲手把代码改坏，眼见为实验证每一条机制。

### 4.1 Demo 1：类型收窄工具箱与自定义类型守卫实验室

- **所在目录**：`demos/L07-D01-type-narrowing-and-guards/`
- **本 Demo 只讲透一件事**：演练 `typeof`、精确判空 vs 真值误杀 `0`、`in`、`Array.isArray` 与自定义类型谓词 `x is T` 的真实收窄效果。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck
pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ===
错误真值判断传入 0 : 未设置折扣
精确判空传入 0     : 立减 ¥0.00
精确判空传入 null  : 未设置折扣
精确判空传入字符串 : 折扣码：VIP50

=== 实验 2：in 运算符按独有属性区分对象联合 ===
[邮件通道] 发送主题《月度账单已生成》到 dev@example.com
[短信通道] 发送模板 SMS_VERIFY_01 到 13800001234

=== 实验 3：Array.isArray 精准区分单值与数组 ===
typeof 数组的结果是 : object
单标签输入归一化   : typescript
多标签输入归一化   : react, nodejs

=== 实验 4：自定义类型守卫（x is T）把 unknown 验明正身 ===
 -> 合法优惠券 SAVE20（减免 ¥20.00）
 -> 合法优惠券 FREE0（减免 ¥0.00）
 -> 拦截非法数据：不符合 CouponPayload 结构
 -> 拦截非法数据：不符合 CouponPayload 结构
 -> 拦截非法数据：不符合 CouponPayload 结构
```

#### 第 2 步：逐段拆解代码（零跳步，完整 116 行）
打开 `demos/L07-D01-type-narrowing-and-guards/src/index.ts`，分两段对照精读：

**前半段（第 1–58 行）：内置收窄工具箱（精确判空、`typeof`、`in`、`Array.isArray`）**

```ts
// demos/L07-D01-type-narrowing-and-guards/src/index.ts (第 1–58 行)
// L07-D01：控制流分析、内置收窄工具箱与自定义类型守卫实验室

// --- 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ---
function formatDiscountBuggy(discountCents: number | undefined): string {
  // ❌ 危险写法：0 也是假值（Falsy），会被 !discountCents 误当成“未填写”
  if (!discountCents) {
    return "未设置折扣";
  }
  return `立减 ¥${(discountCents / 100).toFixed(2)}`;
}

function formatDiscountSafe(discountInput: number | string | null | undefined): string {
  // ✅ 精确判空：只拦住 undefined 与 null，绝不误杀 0 元免单
  if (discountInput === undefined || discountInput === null) {
    return "未设置折扣";
  }
  if (typeof discountInput === "string") {
    const trimmed = discountInput.trim();
    if (trimmed === "") {
      return "未设置折扣";
    }
    return `折扣码：${trimmed.toUpperCase()}`;
  }
  // 经过上面两次收窄，控制流分析确定此处 discountInput 必然只剩 number
  return `立减 ¥${(discountInput / 100).toFixed(2)}`;
}

// --- 实验 2：in 运算符按独有属性区分对象联合 ---
interface EmailNotice {
  readonly email: string;
  readonly subject: string;
}

interface SmsNotice {
  readonly phone: string;
  readonly templateCode: string;
}

type UserNotice = EmailNotice | SmsNotice;

function formatNotice(notice: UserNotice): string {
  // 只有在 "phone" in notice 成立后，编译器才确信 notice 是 SmsNotice
  if ("phone" in notice) {
    return `[短信通道] 发送模板 ${notice.templateCode} 到 ${notice.phone}`;
  }
  // 排除 SmsNotice 后，此处自动收窄为 EmailNotice
  return `[邮件通道] 发送主题《${notice.subject}》到 ${notice.email}`;
}

// --- 实验 3：Array.isArray 精准区分单值与数组 ---
function normalizeTags(input: string | string[]): readonly string[] {
  // 注意：typeof ["TypeScript"] 的结果是 "object"，分不清数组和普通对象，必须用 Array.isArray
  if (Array.isArray(input)) {
    return input.map((tag) => tag.trim().toLowerCase());
  }
  return [input.trim().toLowerCase()];
}
```

- **第 4–26 行**：对比 `formatDiscountBuggy(0)` 输出“未设置折扣”与 `formatDiscountSafe(0)` 正确输出“立减 ¥0.00”，直观感受精确判空 `=== undefined || === null` 的必要性。
- **第 41–48 行**：`EmailNotice` 与 `SmsNotice` 没有共同判别字段，利用 `if ("phone" in notice)` 即可把 `notice` 一分为二，且第 47 行自动收窄成 `EmailNotice`，无需再写 `else`。
- **第 51–57 行**：`Array.isArray(input)` 成立时 `input` 是 `string[]`，直接 `.map(...)` 批量清洗；不成立时自动收窄为 `string`，包装成单元素数组返回（控制台日志里的“归一化”，通俗讲就是把大小写、首尾空格各不相同的杂乱输入统一整理成同一种规范格式）。

**后半段（第 59–116 行）：自定义类型守卫（`raw is CouponPayload`）与实验驱动**

```ts
// demos/L07-D01-type-narrowing-and-guards/src/index.ts (第 59–116 行)
// --- 实验 4：自定义类型守卫（类型谓词 x is T）把 unknown 验明正身 ---
interface CouponPayload {
  readonly code: string;
  readonly discountCents: number;
}

// 返回类型写 raw is CouponPayload（类型谓词），才能把收窄结论传递到调用处
function isCouponPayload(raw: unknown): raw is CouponPayload {
  if (typeof raw !== "object" || raw === null) {
    return false;
  }
  if (!("code" in raw) || !("discountCents" in raw)) {
    return false;
  }
  return (
    typeof raw.code === "string" &&
    raw.code.trim() !== "" &&
    typeof raw.discountCents === "number" &&
    Number.isInteger(raw.discountCents) &&
    raw.discountCents >= 0
  );
}

function summarizeUnknownCoupon(candidate: unknown): string {
  if (isCouponPayload(candidate)) {
    // 守卫返回 true 后，candidate 已安全收窄为 CouponPayload
    return `合法优惠券 ${candidate.code}（减免 ¥${(candidate.discountCents / 100).toFixed(2)}）`;
  }
  return "拦截非法数据：不符合 CouponPayload 结构";
}

console.log("=== 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ===");
console.log("错误真值判断传入 0 :", formatDiscountBuggy(0));
console.log("精确判空传入 0     :", formatDiscountSafe(0));
console.log("精确判空传入 null  :", formatDiscountSafe(null));
console.log("精确判空传入字符串 :", formatDiscountSafe("  vip50  "));

console.log("\n=== 实验 2：in 运算符按独有属性区分对象联合 ===");
console.log(formatNotice({ email: "dev@example.com", subject: "月度账单已生成" }));
console.log(formatNotice({ phone: "13800001234", templateCode: "SMS_VERIFY_01" }));

console.log("\n=== 实验 3：Array.isArray 精准区分单值与数组 ===");
console.log("typeof 数组的结果是 :", typeof ["TypeScript"]);
console.log("单标签输入归一化   :", normalizeTags("  TypeScript  ").join(", "));
console.log("多标签输入归一化   :", normalizeTags(["  React ", " NodeJS "]).join(", "));

console.log("\n=== 实验 4：自定义类型守卫（x is T）把 unknown 验明正身 ===");
const rawSamples: readonly unknown[] = [
  { code: "SAVE20", discountCents: 2000 },
  { code: "FREE0", discountCents: 0 },
  null,
  { code: "BAD", discountCents: -100 },
  { code: "MISSING_AMOUNT" },
];

for (const sample of rawSamples) {
  console.log(" ->", summarizeUnknownCoupon(sample));
}
```

- **第 66–80 行**：仔细看 `isCouponPayload` 的三道安检门：① 排除非对象和 `null`（还记得 `L04` 吗？`typeof null === "object"`，所以必须顺手写 `raw === null`！在更严格的企业级纯对象守卫里，通常还会顺手加上 `|| Array.isArray(raw)` 一起拦住数组，防止带扩展属性的数组混进纯对象分支）；② 用 `in` 核查两个必填键是否真实存在；③ 用 `typeof`、`trim()`、`Number.isInteger` 核验字段材质与非负整数约束，全程零 `as` 强转！

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1A：把类型谓词 `raw is CouponPayload` 退化成普通 `boolean`**
1. 打开 `demos/L07-D01-type-narrowing-and-guards/src/index.ts`，找到第 `66` 行：
   `function isCouponPayload(raw: unknown): raw is CouponPayload {`
2. 把它临时改成：
   `function isCouponPayload(raw: unknown): boolean {`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(60,11): error TS6196: 'CouponPayload' is declared but never used.
   src/index.ts(85,21): error TS18046: 'candidate' is of type 'unknown'.
   src/index.ts(85,44): error TS18046: 'candidate' is of type 'unknown'.
   ```
5. **人话翻译与底层启示**：哪怕函数体里的校验逻辑一字未改，一旦返回值退化为 `boolean`，编译器就不会跨函数把收窄结果传给外部，`candidate` 依然是未拆封的 `unknown`，因此第 85 行访问 `.code` 和 `.discountCents` 全部触发 `TS18046`！至于最上面顺带冒出的 `TS6196: 'CouponPayload' is declared but never used.`，是因为仓库在 `tsconfig.base.json` 里开启了 `noUnusedLocals: true`（不允许声明了却没用上的局部变量或类型），当你把返回值改成 `boolean` 后，整个文件没人再引用 `CouponPayload`，编译器便顺手发出了闲置提醒。
6. **实验收尾**：把第 `66` 行改回 `raw is CouponPayload`，再跑一次 `typecheck` 确认恢复全绿。

**实验 1B：在 `in` 收窄前直接访问对象的独有字段**
1. 在 `formatNotice` 函数体首行（第 `42` 行注释之前）临时插入一行：`console.log(notice.phone);`（如果你插在注释下方、`if` 语句紧上方，报错行号会显示为第 `43` 行，背后原理完全相同）
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l07-d01-type-narrowing-and-guards run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(42,22): error TS2339: Property 'phone' does not exist on type 'UserNotice'.
     Property 'phone' does not exist on type 'EmailNotice'.
   ```
4. **人话翻译与底层启示**：在还没经过 `"phone" in notice` 安检门之前，`notice` 可能是没有 `phone` 的 `EmailNotice`，编译器提前拦下了潜在的 `undefined` 读取。
5. **实验收尾**：删掉这行 `console.log(notice.phone);`，再跑 `typecheck` 确认通过。

---

### 4.2 Demo 2：可辨识联合与 `never` 穷尽性检查实验室（支付单状态机）

- **所在目录**：`demos/L07-D02-discriminated-unions-and-never/`
- **本 Demo 只讲透一件事**：亲手对比“布尔标志位放行非法状态”与“可辨识联合 + `switch` + `assertNever` 穷尽性检查”，并亲眼见证新增状态时两处 `switch` 同时亮红灯报警。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck
pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：反面教材——布尔标志位放行自相矛盾的非法状态 ===
荒谬对象竟通过编译：orderId=ORD-BUG-001, isPaid=true, isFailed=true, paidAt=undefined, failReason=银行卡余额不足

=== 实验 2：可辨识联合——互斥状态卡片精准渲染（零冗余判空） ===
  [ORD-101] 待支付（截止时间：2026-12-12 22:00）
  [ORD-102] 已支付（交易号：TXN-889901，时间：2026-12-12 21:30）
  [ORD-103] 支付失败（原因：单笔支付超过限额）
  [ORD-104] 已退款 ¥128.00（时间：2026-12-12 21:45）

=== 实验 3：void 分发函数 + never 穷尽检查审计输出 ===
  [AUDIT] ORD-101 -> WAIT
  [AUDIT] ORD-102 -> OK (TXN-889901)
  [AUDIT] ORD-103 -> FAIL (单笔支付超过限额)
  [AUDIT] ORD-104 -> REFUND (12800 分)
```

#### 第 2 步：逐段拆解代码（零跳步，完整 110 行）
打开 `demos/L07-D02-discriminated-unions-and-never/src/index.ts`，分两段精读：

**前半段（第 1–53 行）：反面教材 vs 4 张互斥状态卡片与 `assertNever` 守卫**

```ts
// demos/L07-D02-discriminated-unions-and-never/src/index.ts (第 1–53 行)
// L07-D02：可辨识联合与 never 穷尽性检查实验室（支付单状态机）

// --- 实验 1：反面教材——布尔标志位 + 可选字段允许拼出荒谬的非法状态 ---
interface FragilePayment {
  readonly orderId: string;
  readonly isPaid: boolean;
  readonly isFailed: boolean;
  readonly paidAt?: string;
  readonly failReason?: string;
}

// 下面这个对象“既支付成功又支付失败、还没填支付时间”，但 TS 编译器完全放行！
const impossiblePayment: FragilePayment = {
  orderId: "ORD-BUG-001",
  isPaid: true,
  isFailed: true,
  failReason: "银行卡余额不足",
};

// --- 实验 2：正解——可辨识联合（Discriminated Union）让非法状态不可表达 ---
interface PendingPayment {
  readonly status: "pending";
  readonly orderId: string;
  readonly expiresAt: string;
}

interface PaidPayment {
  readonly status: "paid";
  readonly orderId: string;
  readonly paidAt: string;
  readonly transactionId: string;
}

interface FailedPayment {
  readonly status: "failed";
  readonly orderId: string;
  readonly reason: string;
}

interface RefundedPayment {
  readonly status: "refunded";
  readonly orderId: string;
  readonly refundedAt: string;
  readonly refundAmountCents: number;
}

// 判别字段（Discriminant）为 status：同一瞬间只能合法处于以下 4 张互斥卡片之一
type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment;

// 穷尽性检查守卫：只接受空集 never；新增状态若漏改 switch，此处立刻报 TS2345
function assertNever(value: never, context: string): never {
  throw new Error(`[${context}] 遇到未处理的未知状态：${JSON.stringify(value)}`);
}
```

**后半段（第 55–110 行）：返回值与 `void` 两套 `switch` 穷尽检查演示**

```ts
// demos/L07-D02-discriminated-unions-and-never/src/index.ts (第 55–110 行)
function describePayment(state: PaymentState): string {
  switch (state.status) {
    case "pending":
      return `[${state.orderId}] 待支付（截止时间：${state.expiresAt}）`;
    case "paid":
      return `[${state.orderId}] 已支付（交易号：${state.transactionId}，时间：${state.paidAt}）`;
    case "failed":
      return `[${state.orderId}] 支付失败（原因：${state.reason}）`;
    case "refunded":
      return `[${state.orderId}] 已退款 ¥${(state.refundAmountCents / 100).toFixed(2)}（时间：${state.refundedAt}）`;
    default:
      return assertNever(state, "describePayment");
  }
}

// --- 实验 3：无返回值（void）的 switch 同样依赖 assertNever 锁死穷尽检查 ---
function printAuditBadge(state: PaymentState): void {
  switch (state.status) {
    case "pending":
      console.log(`  [AUDIT] ${state.orderId} -> WAIT`);
      break;
    case "paid":
      console.log(`  [AUDIT] ${state.orderId} -> OK (${state.transactionId})`);
      break;
    case "failed":
      console.log(`  [AUDIT] ${state.orderId} -> FAIL (${state.reason})`);
      break;
    case "refunded":
      console.log(`  [AUDIT] ${state.orderId} -> REFUND (${state.refundAmountCents} 分)`);
      break;
    default:
      assertNever(state, "printAuditBadge");
  }
}

console.log("=== 实验 1：反面教材——布尔标志位放行自相矛盾的非法状态 ===");
console.log(
  `荒谬对象竟通过编译：orderId=${impossiblePayment.orderId}, isPaid=${impossiblePayment.isPaid}, isFailed=${impossiblePayment.isFailed}, paidAt=${String(impossiblePayment.paidAt)}, failReason=${impossiblePayment.failReason}`,
);

const paymentSamples: readonly PaymentState[] = [
  { status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00" },
  { status: "paid", orderId: "ORD-102", paidAt: "2026-12-12 21:30", transactionId: "TXN-889901" },
  { status: "failed", orderId: "ORD-103", reason: "单笔支付超过限额" },
  { status: "refunded", orderId: "ORD-104", refundedAt: "2026-12-12 21:45", refundAmountCents: 12800 },
];

console.log("\n=== 实验 2：可辨识联合——互斥状态卡片精准渲染（零冗余判空） ===");
for (const payment of paymentSamples) {
  console.log(" ", describePayment(payment));
}

console.log("\n=== 实验 3：void 分发函数 + never 穷尽检查审计输出 ===");
for (const payment of paymentSamples) {
  printAuditBadge(payment);
}
```

- **第 56–67 行**：注意看在 `case "paid":` 里面，我们直接读取 `state.transactionId` 和 `state.paidAt`，**一行多余的 `if (state.paidAt !== undefined)` 都不用写**！因为只要 `state.status === "paid"`，这两个字段就铁定存在且是 `string`。
- **第 71–88 行**：`printAuditBadge` 返回 `void`（不返回数据，只打印日志），因此每个 `case` 用 `break;` 收工防止穿透，并在 `default:` 依然调用 `assertNever(state, "printAuditBadge")`。
- **第 92 行小细节**：`String(impossiblePayment.paidAt)` 调用的是 JavaScript 内置的显式转文字函数 `String(...)`，用来把可能是 `undefined` 的值安全转成字符串文本打印出来，避免在模板字符串里遗漏空值提示。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 2A：向 `PaymentState` 新增一种状态，感受全仓库自动报警的快感**
1. 打开 `demos/L07-D02-discriminated-unions-and-never/src/index.ts`，找到第 `48` 行：
   `type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment;`
2. 假装产品经理临时加了第 5 种“已取消”状态，把它临时改成：
   `type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment | { readonly status: "cancelled"; readonly cancelledBy: string };`
3. 先不改任何 `switch`，直接运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(66,26): error TS2345: Argument of type '{ readonly status: "cancelled"; readonly cancelledBy: string; }' is not assignable to parameter of type 'never'.
   src/index.ts(86,19): error TS2345: Argument of type '{ readonly status: "cancelled"; readonly cancelledBy: string; }' is not assignable to parameter of type 'never'.
   ```
5. **人话翻译与底层启示**：看那两行精准到列号的红灯！无论是返回 `string` 的 `describePayment`（第 66 行），还是返回 `void` 的 `printAuditBadge`（第 86 行），编译器在一秒内把全仓库所有漏处理 `"cancelled"` 状态的角落全部点名揪了出来！在中大型企业项目里，一个核心状态常分散在十几个文件里——有了 `assertNever`，你再也不用靠记忆力祈祷自己没漏改某个文件。
6. **实验收尾**：把第 `48` 行还原回原来的 4 种状态，再跑一次 `typecheck` 确认恢复全绿。

**实验 2B：试图给“待支付”卡片硬塞一个“支付时间”字段**
1. 找到第 `96` 行：
   `{ status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00" },`
2. 临时在末尾多塞一个 `paidAt: "2026-12-12"`：
   `{ status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00", paidAt: "2026-12-12" },`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(96,75): error TS2353: Object literal may only specify known properties, and 'paidAt' does not exist in type 'PendingPayment'.
   ```
5. **人话翻译与底层启示**：同样是拼凑荒谬状态，实验 1 的 `FragilePayment` 毫无阻拦，而可辨识联合一眼就认出 `status: "pending"` 对应的是 `PendingPayment`，直接把混进来的 `paidAt` 挡在了编译期门外！
6. **实验收尾**：删掉临时添加的 `, paidAt: "2026-12-12"`，重跑 `typecheck` 确认全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

很多初学者会好奇：TypeScript 到底是怎么做到在写代码时就猜出每一行的精确类型的？这里有 **3 个底层真相**，想透了你就真正拿到了高级 TS 工程师的入场券：

### 5.1 编译期做集合运算，运行时全靠真实 JS 表达式
在编译期，`tsc` 会把你写的函数翻译成一张由“判断节点”和“语句块”组成的有向路线图（控制流图）。每经过一个 `if` 或 `case`，编译器就在做 `L05` 学过的**数学集合减法**：
- 入口集合是 $S_0 = \{\text{Pending}, \text{Paid}, \text{Failed}, \text{Refunded}\}$；
- 经过 `case "pending":` 后，落到后续分支的集合变成 $S_1 = S_0 \setminus \{\text{Pending}\}$；
- 依次减完 4 张卡片，到达 `default:` 时剩余集合为 $S_4 = \varnothing$，即 `never`！
- **符号人话读法**：上面数学式子里的 `\` 读作“从集合里剔除掉”，`∅` 读作“一个成员都不剩的空集”。

但记住 `L02` 的**类型擦除**铁律：编译成 JavaScript 交给 Node.js 运行时，`interface`、`type PaymentState`、`: raw is CouponPayload` 和 `never` **全部都会蒸发得一干二净**！真正留在运行时替你干活的，是纯 JavaScript 的 `typeof`、`in`、`Array.isArray`、`===` 和 `switch (state.status)`。因此，类型收窄不是什么运行时魔法，而是**“运行时真实分支条件”与“编译期静态集合推理”的默契合奏**。

### 5.2 为什么判别字段必须是“单元素字面量”，不能写成宽泛的 `string`？
假设你手滑把 `PendingPayment` 和 `PaidPayment` 的 `status` 都写成了 `readonly status: string`：
- 此时两张卡片的 `status` 集合都是“全体字符串”，彼此完全重叠！
- 当你写 `case "pending":` 时，编译器无法从“全体字符串”里判定 `PaidPayment` 就一定不是 `"pending"`，于是联合类型根本切不开，收窄彻底失效。
- 只有把判别字段锁死为**互不相交的字面量类型**（如 `"pending"`、`"paid"`，或布尔字面量 `true` / `false`，或数字字面量 `200` / `404`），`===` 判断才能把集合干净地一刀切开！

### 5.3 企业级工程权衡：什么时候用 `Result<T, E>`，什么时候依然用 `throw`？
在把 P1 的 `addExpense` 从 `throw` 升级成 `Result` 之前，先记住中大型企业团队的黄金区分线：

| 错误性质 | 典型业务例子 | 推荐处理机制 | 原因 |
| :--- | :--- | :--- | :--- |
| **可预期的业务校验失败** | 用户输入负数金额、账单编号重复、删除不存在的 `id`、登录密码错、余额不足 | **返回可辨识联合 `Result<T, E>`** | 失败是正常业务流的一部分，必须写进函数返回类型，逼着调用方用 `if (!result.ok)` 显式处理 |
| **不可恢复的程序缺陷 / 极端系统异常** | `assertNever` 收到理论上不可能出现的值、磁盘损坏、内存耗尽、配置缺失无法启动 | **主动 `throw new Error(...)`** | 这属于代码 Bug 或基础设施崩溃，不应让每层业务代码都去兜底，应立刻拉响警报并记录堆栈 |

---

## 6. 实战项目集成（`projects/p1-cli-expense-tracker/`）

现在，我们把本课的两大杀手锏正式装配进实战项目 **P1：CLI 个人记账与预算分析引擎**，一举解决 `L06` 末尾留下的“隐式 `throw` 暗雷”与“缺少统一命令入口”两大痛点！

在看代码之前，先认识今天 P1 引入的最后 2 个新术语：

> **新术语解释**：
> - **结果类型模式（Result Pattern / `Result<T, E>`）与泛型占位符预览** —— 用一个带 `ok: true` / `ok: false` 判别字段的可辨识联合，把“操作成功带回的数据”和“操作失败带回的结构化错误”统一起来的返回值模式。**关于尖括号 `<T, E>`**：它们就像标准合同模板里的两个空白括号——`T` 填成功时装的数据类型，`E` 填失败时装的错误类型（比如 `Result<readonly ExpenseRecord[], LedgerError>` 表示“成功返回只读账单数组，失败返回账本错误”）。这套“带类型占位符的模具”叫做**泛型（Generics）**，下一课 **`L08`** 我们会专门拆透它，今天你只需要会往两个括号里填具体类型就够了！
> - **命令分发器（Command Dispatcher）** —— 接收一张强类型“命令卡片”（`CliCommand`），在内部通过 `switch (command.type)` 把不同命令精准路由给对应业务纯函数执行的统一中枢。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p1-cli-expense-tracker/src/types/result.ts` | 定义 `Result<T, E>`、`LedgerError` 5 态错误可辨识联合、`assertNever` 与 `formatLedgerError` |
| `新增` | `projects/p1-cli-expense-tracker/src/types/command.ts` | 定义 5 态 CLI 命令可辨识联合 `CliCommand` 与对应成功输出联合 `CommandSuccess` |
| `修改` | `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` | 将 `addExpense` 与 `removeExpenseById` 升级为显式返回 `Result<readonly ExpenseRecord[], LedgerError>`（删除不存在 `id` 时不再静默跳过，而是返回 `RECORD_NOT_FOUND`） |
| `新增` | `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` | 实现无副作用 CLI 命令分发纯函数 `executeCommand`，用 `switch (command.type)` + `assertNever` 保证零遗漏 |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` | 改用 `executeCommand` 驱动全部 5 类合法命令与 3 类边界错误拦截，全程零 `try...catch` |
| `修改` | `projects/p1-cli-expense-tracker/README.md` | 更新项目演进进度说明至 `L07` |

### 关键实现步骤与代码解析

#### 第 1 步：新增统一结果与错误模型（`src/types/result.ts`，完整 49 行）

```ts
// projects/p1-cli-expense-tracker/src/types/result.ts
// 通用可辨识结果模型（Result Pattern）：
// 尖括号里的 T（成功数据）与 E（错误详情）是类型填空占位符（详见 L08 泛型专题）
export interface OkResult<T> {
  readonly ok: true;
  readonly value: T;
}

export interface ErrResult<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = OkResult<T> | ErrResult<E>;

// 账本核心业务错误的可辨识联合（判别字段为 code）
export type LedgerError =
  | { readonly code: "EMPTY_ID" }
  | { readonly code: "EMPTY_DATE" }
  | { readonly code: "INVALID_AMOUNT"; readonly received: number }
  | { readonly code: "DUPLICATE_ID"; readonly id: string }
  | { readonly code: "RECORD_NOT_FOUND"; readonly id: string };

/**
 * 穷尽性检查守卫：仅接受空集类型 never。
 * 若联合类型新增分支但 switch 漏处理，编译期立即触发 TS2345。
 */
export function assertNever(value: never, context: string): never {
  throw new Error(`[${context}] 遇到未处理的未知分支：${JSON.stringify(value)}`);
}

/**
 * 将结构化 LedgerError 格式化为面向终端用户的中文错误说明
 */
export function formatLedgerError(error: LedgerError): string {
  switch (error.code) {
    case "EMPTY_ID":
      return "账单编号（id）不能为空";
    case "EMPTY_DATE":
      return "记账日期（createdAt）不能为空";
    case "INVALID_AMOUNT":
      return `金额（amountCents）必须为正整数“分”，当前收到：${error.received}`;
    case "DUPLICATE_ID":
      return `账单编号重复，已存在 id=${error.id}`;
    case "RECORD_NOT_FOUND":
      return `未找到目标账单，无法操作 id=${error.id}`;
    default:
      return assertNever(error, "formatLedgerError");
  }
}
```

- **设计亮点**：注意看 `LedgerError` 本身也是一个可辨识联合！比如金额非法时附带 `received: number`，编号重复时附带 `id: string`，不仅打印提示友好，未来在 `L11` 写单元测试时，还可以精准断言 `result.error.code === "INVALID_AMOUNT"`，再也不用脆弱地拿中文报错字符串做模糊匹配！

#### 第 2 步：新增 CLI 命令与成功输出可辨识联合（`src/types/command.ts`，完整 72 行）

```ts
// projects/p1-cli-expense-tracker/src/types/command.ts
import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "./expense.js";

// CLI 命令可辨识联合（判别字段为 type）：每种命令只携带自己必需的合法字段
export interface AddExpenseCommand {
  readonly type: "add";
  readonly payload: ExpensePayload;
  readonly meta: RecordMeta;
}

export interface RemoveExpenseCommand {
  readonly type: "remove";
  readonly id: string;
}

export interface ListExpensesCommand {
  readonly type: "list";
  readonly filter?: ExpenseFilter;
}

export interface SummaryByCategoryCommand {
  readonly type: "summary";
  readonly currency: CurrencyCode;
  readonly kind?: TransactionKind;
}

export interface CalculateTotalsCommand {
  readonly type: "totals";
  readonly currency: CurrencyCode;
}

export type CliCommand =
  | AddExpenseCommand
  | RemoveExpenseCommand
  | ListExpensesCommand
  | SummaryByCategoryCommand
  | CalculateTotalsCommand;

// 命令执行成功后的结构化输出（同样以 type 作为判别字段，方便终端按命令渲染）
export type CommandSuccess =
  | {
      readonly type: "add";
      readonly records: readonly ExpenseRecord[];
      readonly addedId: string;
    }
  | {
      readonly type: "remove";
      readonly records: readonly ExpenseRecord[];
      readonly removedId: string;
    }
  | {
      readonly type: "list";
      readonly records: readonly ExpenseRecord[];
    }
  | {
      readonly type: "summary";
      readonly currency: CurrencyCode;
      readonly kind: TransactionKind;
      readonly summaries: readonly CategorySummary[];
    }
  | {
      readonly type: "totals";
      readonly totals: CurrencyTotals;
    };
```

- **设计亮点**：删除命令 `RemoveExpenseCommand` 只需要 `{ type: "remove", id: string }`，绝不会被迫填金额；汇总命令 `CalculateTotalsCommand` 只需要 `{ type: "totals", currency: CurrencyCode }`，绝不会混进账单备注——每条命令都是严丝合缝的独立卡片！

#### 第 3 步：升级记账核心纯函数为显式 `Result` 返回（`src/services/expense-ledger.ts` 第 1–88 行替换）

在原 `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` 中，保持下方 `queryExpenses`、`summarizeByCategory`、`calculateTotals` 三个只读纯函数完全不变，仅将顶部导入与 `addExpense`、`removeExpenseById` 替换为下面经实测的 `Result` 版本：

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 1–88 行，其余三个只读查询函数保持 L06 原样)
import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "../types/expense.js";
import { ALL_EXPENSE_CATEGORIES, normalizeRawNote } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";

/**
 * 按编号查找单条账单记录（只读遍历，找不到时返回 undefined）
 */
export function findExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): ExpenseRecord | undefined {
  return records.find((record) => record.id === id);
}

/**
 * 不可变新增账单纯函数：校验入参后返回显式 Result，绝不隐式抛异常或修改原数组
 */
export function addExpense(
  records: readonly ExpenseRecord[],
  payload: ExpensePayload,
  meta: RecordMeta,
): Result<readonly ExpenseRecord[], LedgerError> {
  const trimmedId = meta.id.trim();
  const trimmedDate = meta.createdAt.trim();

  if (trimmedId === "") {
    return { ok: false, error: { code: "EMPTY_ID" } };
  }
  if (trimmedDate === "") {
    return { ok: false, error: { code: "EMPTY_DATE" } };
  }
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_AMOUNT", received: payload.amountCents },
    };
  }
  if (findExpenseById(records, trimmedId) !== undefined) {
    return {
      ok: false,
      error: { code: "DUPLICATE_ID", id: trimmedId },
    };
  }

  const nextRecord: ExpenseRecord = {
    id: trimmedId,
    createdAt: trimmedDate,
    kind: payload.kind,
    category: payload.category,
    amountCents: payload.amountCents,
    currency: payload.currency,
    note: normalizeRawNote(payload.note),
  };

  return { ok: true, value: [...records, nextRecord] };
}

/**
 * 不可变删除账单纯函数：目标 id 不存在时显式返回 RECORD_NOT_FOUND 错误
 */
export function removeExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): Result<readonly ExpenseRecord[], LedgerError> {
  const trimmedId = id.trim();
  if (trimmedId === "") {
    return { ok: false, error: { code: "EMPTY_ID" } };
  }
  if (findExpenseById(records, trimmedId) === undefined) {
    return {
      ok: false,
      error: { code: "RECORD_NOT_FOUND", id: trimmedId },
    };
  }
  return {
    ok: true,
    value: records.filter((record) => record.id !== trimmedId),
  };
}
```

#### 第 4 步：新增 CLI 穷尽命令分发器（`src/services/command-dispatcher.ts`，完整 86 行）

```ts
// projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts
import type { CliCommand, CommandSuccess } from "../types/command.js";
import type { ExpenseRecord } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";
import { assertNever } from "../types/result.js";
import {
  addExpense,
  calculateTotals,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./expense-ledger.js";

/**
 * CLI 命令统一分发纯函数：
 * 依据 command.type 可辨识联合路由到对应业务函数，并用 assertNever 保证编译期零遗漏。
 */
export function executeCommand(
  records: readonly ExpenseRecord[],
  command: CliCommand,
): Result<CommandSuccess, LedgerError> {
  switch (command.type) {
    case "add": {
      const addResult = addExpense(records, command.payload, command.meta);
      if (!addResult.ok) {
        return addResult;
      }
      return {
        ok: true,
        value: {
          type: "add",
          records: addResult.value,
          addedId: command.meta.id.trim(),
        },
      };
    }
    case "remove": {
      const removeResult = removeExpenseById(records, command.id);
      if (!removeResult.ok) {
        return removeResult;
      }
      return {
        ok: true,
        value: {
          type: "remove",
          records: removeResult.value,
          removedId: command.id.trim(),
        },
      };
    }
    case "list": {
      const matched = queryExpenses(records, command.filter);
      return {
        ok: true,
        value: {
          type: "list",
          records: matched,
        },
      };
    }
    case "summary": {
      const targetKind = command.kind ?? "expense";
      const summaries = summarizeByCategory(records, command.currency, targetKind);
      return {
        ok: true,
        value: {
          type: "summary",
          currency: command.currency,
          kind: targetKind,
          summaries,
        },
      };
    }
    case "totals": {
      const totals = calculateTotals(records, command.currency);
      return {
        ok: true,
        value: {
          type: "totals",
          totals,
        },
      };
    }
    default:
      return assertNever(command, "executeCommand");
  }
}
```

- **看第 23–34 行（特别是第 24–26 行早退与第 31 行读取 `addResult.value`）**：因为 `addResult` 是 `Result<readonly ExpenseRecord[], LedgerError>`，当我们判断 `if (!addResult.ok)` 后，编译器立刻把 `addResult` 收窄为 `ErrResult<LedgerError>`，直接 `return addResult` 透传错误；往下走到第 31 行时 `addResult` 自动收窄为 `OkResult<readonly ExpenseRecord[]>`，安全读取 `addResult.value`！（提示：第 32 与第 46 行的 `.trim()` 目前与 `expense-ledger.ts` 保持一致；未来项目演进时若 ID 清洗规则变复杂，可收口到一个共享辅助函数统一维护。）
- **看每个 `case` 外层的花括号 `{ ... }`**（如 `case "add": { ... }`）：这是专业工程好习惯——为每个 `case` 划出独立块级作用域（还记得 `L04` 的块级作用域吗？），避免不同 `case` 里的局部变量重名互相打架。

#### 第 5 步：升级项目入口串联全链路（`src/index.ts`，完整 165 行分两段展示）

**前半段（第 1–48 行）：打印辅助函数与 `CommandSuccess` 穷尽渲染**

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 1–48 行)
import type { CliCommand, CommandSuccess } from "./types/command.js";
import type { ExpenseRecord } from "./types/expense.js";
import { formatAmount, normalizeRawNote } from "./types/expense.js";
import { assertNever, formatLedgerError } from "./types/result.js";
import { executeCommand } from "./services/command-dispatcher.js";

function printRecords(records: readonly ExpenseRecord[]): void {
  for (const record of records) {
    let sign = "-";
    if (record.kind === "income") {
      sign = "+";
    }
    const formattedMoney = formatAmount(record.amountCents, record.currency);
    console.log(
      `  [${record.id}] ${record.createdAt} | ${record.kind} | ${record.category} | ${sign}${formattedMoney} | 备注：${record.note}`,
    );
  }
  console.log(`  小计：共 ${records.length} 条记录`);
}

function renderSuccess(output: CommandSuccess): void {
  switch (output.type) {
    case "add":
      console.log(`  [成功] 已新增账单 ${output.addedId}，当前共 ${output.records.length} 条记录`);
      break;
    case "remove":
      console.log(`  [成功] 已删除账单 ${output.removedId}，当前剩余 ${output.records.length} 条记录`);
      break;
    case "list":
      printRecords(output.records);
      break;
    case "summary":
      console.log(`  [${output.currency} · ${output.kind} 分类降序统计]`);
      for (const item of output.summaries) {
        console.log(
          `    分类 ${item.category} | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, output.currency)}`,
        );
      }
      break;
    case "totals":
      console.log(
        `  [${output.totals.currency} 收支总览] 收入 ${formatAmount(output.totals.totalIncomeCents, output.totals.currency)} | 支出 ${formatAmount(output.totals.totalExpenseCents, output.totals.currency)} | 净结余 ${formatAmount(output.totals.netBalanceCents, output.totals.currency)}`,
      );
      break;
    default:
      assertNever(output, "renderSuccess");
  }
}
```

**后半段（第 50–165 行）：驱动 12 条命令（含 3 条非法边界拦截）**

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 50–165 行)
console.log("=== P1 CLI 个人记账与预算分析引擎（L07 Result 模型与命令分发器） ===");

const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawNote2: unknown = null;

// 按顺序构造一组强类型 CLI 命令（含合法业务流与 3 条刻意构造的非法边界命令）
const commandQueue: readonly CliCommand[] = [
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 3850,
      currency: "CNY",
      note: normalizeRawNote(rawNote1),
    },
    meta: { id: "REC-001", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "study",
      amountCents: 1990,
      currency: "USD",
      note: normalizeRawNote(rawNote2),
    },
    meta: { id: "REC-002", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "income",
      category: "other",
      amountCents: 50000,
      currency: "CNY",
      note: "周末技术分享稿费",
    },
    meta: { id: "REC-003", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 6150,
      currency: "CNY",
      note: "晚间牛肉面聚餐",
    },
    meta: { id: "REC-004", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "transport",
      amountCents: 2400,
      currency: "CNY",
      note: "地铁通勤充值",
    },
    meta: { id: "REC-005", createdAt: "2026-12-12" },
  },
  // 合法查询、统计与汇总命令
  {
    type: "list",
    filter: { kind: "expense", category: "food", currency: "CNY" },
  },
  { type: "summary", currency: "CNY" },
  { type: "totals", currency: "CNY" },
  // 合法删除命令
  { type: "remove", id: "REC-005" },
  // 边界测试 1：非法负数金额
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "other",
      amountCents: -500,
      currency: "CNY",
      note: "测试负数金额",
    },
    meta: { id: "REC-BAD", createdAt: "2026-12-12" },
  },
  // 边界测试 2：重复账单编号
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 1200,
      currency: "CNY",
      note: "重复编号测试",
    },
    meta: { id: "REC-001", createdAt: "2026-12-12" },
  },
  // 边界测试 3：删除不存在的账单编号
  { type: "remove", id: "REC-999" },
];

let currentLedger: readonly ExpenseRecord[] = [];

for (const command of commandQueue) {
  const result = executeCommand(currentLedger, command);
  if (!result.ok) {
    console.log(`  [拦截:${result.error.code}] ${formatLedgerError(result.error)}`);
    continue;
  }

  // 仅当新增或删除命令成功时，用返回的新快照替换当前账本引用（旧快照保持不可变）
  if (result.value.type === "add" || result.value.type === "remove") {
    currentLedger = result.value.records;
  }
  renderSuccess(result.value);
}

console.log(`\n最终账本记录数：${currentLedger.length} 条（全程零 try...catch，全部错误经 Result 收窄）`);
```

- **看第 155 行 `continue;`**：在循环里，`continue` 的意思是“本轮到这里直接跳过剩下的代码，立刻进入下一轮循环”。当 `result.ok` 为 `false` 时，打印拦截信息后直接 `continue` 跳到下一条命令，下方第 159–162 行就被控制流自动收窄成 `OkResult<CommandSuccess>`！

### 项目级验收命令与预期输出

在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== P1 CLI 个人记账与预算分析引擎（L07 Result 模型与命令分发器） ===
  [成功] 已新增账单 REC-001，当前共 1 条记录
  [成功] 已新增账单 REC-002，当前共 2 条记录
  [成功] 已新增账单 REC-003，当前共 3 条记录
  [成功] 已新增账单 REC-004，当前共 4 条记录
  [成功] 已新增账单 REC-005，当前共 5 条记录
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
  [CNY · expense 分类降序统计]
    分类 food | 笔数：2 | 合计：¥100.00
    分类 transport | 笔数：1 | 合计：¥24.00
  [CNY 收支总览] 收入 ¥500.00 | 支出 ¥124.00 | 净结余 ¥376.00
  [成功] 已删除账单 REC-005，当前剩余 4 条记录
  [拦截:INVALID_AMOUNT] 金额（amountCents）必须为正整数“分”，当前收到：-500
  [拦截:DUPLICATE_ID] 账单编号重复，已存在 id=REC-001
  [拦截:RECORD_NOT_FOUND] 未找到目标账单，无法操作 id=REC-999

最终账本记录数：4 条（全程零 try...catch，全部错误经 Result 收窄）
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：报错 `TS2339: Property 'paidAt' does not exist on type 'PaymentState'`
- **根因解析**：在读取 `state.paidAt` 之前，你还没有通过 `if (state.status === "paid")` 或 `switch (state.status)` 的 `case "paid":` 向编译器证明当前对象就是 `PaidPayment`。在联合类型尚未收窄前，编译器只允许读取所有成员共有的字段（如 `orderId` 和 `status`）。
- **一步步修复法**：
  1. 先写 `if (state.status === "paid") { ... }` 或在 `switch (state.status)` 中进入 `case "paid":`；
  2. 把对 `state.paidAt`、`state.transactionId` 的访问移入该分支内部；
  3. 切勿偷懒用 `(state as PaidPayment).paidAt` 强转，那样会把未付款订单的 `undefined` 带进运行期！

### Q2：明明写了校验函数 `if (isCouponPayload(x))`，里面还是报 `TS18046: 'x' is of type 'unknown'`
- **根因解析**：把自定义校验函数的返回类型写成了普通的 `: boolean`（甚至省略返回类型让 TS 自动推导成了 `boolean`）。普通布尔函数不会把内部检查结果同步给外部的控制流分析。
- **一步步修复法**：
  1. 将函数签名中的 `: boolean` 改为类型谓词 `: raw is CouponPayload`（注意 `raw` 必须与参数名一字不差）；
  2. 认真逐行检查函数体内是否确实校验了 `typeof raw === "object" && raw !== null`、每个必填键是否用 `in` 存在、每个字段的运行时材质是否匹配，杜绝“盖假章”。

### Q3：改完业务状态后冒出一堆 `TS2345: Argument of type '...' is not assignable to parameter of type 'never'`
- **根因解析**：**别慌，这是一条“救命喜报”而不是灾难！** 说明你刚刚往可辨识联合里新增了一种新状态（或新命令/新错误码），而报错指向的每一个 `assertNever(...)` 位置，都是还没补齐对应 `case` 分支的 `switch` 语句。
- **一步步修复法**：
  1. 顺着 `tsc --noEmit` 列出的文件名和行号逐个跳转；
  2. 在对应的 `switch` 中补齐新状态的 `case` 处理逻辑；
  3. **绝对不要**为了消红线去删掉 `assertNever` 或改写 `default: return ""`！

### Q4：写 `switch` 时报 `TS7029: Fallthrough case in switch`、`TS2366` 或 `TS7030`
- **根因解析**：
  - `TS7029` 是 `tsconfig.base.json` 的 `noFallthroughCasesInSwitch: true` 在保护你：某个非空 `case` 既没写 `return` 也没写 `break`，导致执行完当前分支后会意外滑落执行下一个 `case` 的代码！
  - `TS2366`（`Function lacks ending return statement and return type does not include 'undefined'`）是当你**显式声明了不包含 `undefined` 的返回类型**（如 `: string`），却存在某条漏写 `return` 的路线时，由严格类型检查直接触发的报错；
  - `TS7030`（`Not all code paths return a value`）则是由 `noImplicitReturns: true` 专属触发的护栏：哪怕你**省略了显式返回类型标注**（或返回类型允许 `undefined`），只要函数里部分分支写了 `return` 而另一条路线忘了写 `return`，它都会立刻红灯拦截。
- **一步步修复法**：
  1. 有返回值的 `switch`，每个 `case` 直接用 `return ...;` 结束；
  2. 返回 `void` 的 `switch`，每个非空 `case` 末尾补齐 `break;`；
  3. 末尾一律加上 `default: return assertNever(x, "函数名");`（`void` 函数则写 `default: assertNever(x, "函数名");`）。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：为什么在设计订单、支付或异步请求状态时，中大型企业规范强烈要求用“可辨识联合（如 `status: "loading" | "success" | "error"`）”，而不是用“一个包含 `isLoading: boolean`、`data?: Data`、`errorMessage?: string` 的大接口”？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为“多个布尔开关 + 可选字段”的大接口允许同时构造出互相矛盾的非法组合（例如 `isLoading: true` 且同时带有 `errorMessage`，或 `isLoading: false` 却既没 `data` 也没 `errorMessage`），并且调用方读 `data` 时被迫满屏写冗余判空；而可辨识联合把每种状态拆成互斥卡片，做到**非法状态不可表达**，在判别字段收窄后各分支专属字段天然必填，还能结合 `assertNever` 在未来新增状态时自动检查全仓遗漏。

</details>

**题 2**：下面两段判空代码分别传入数字 `0` 和 `null` 时，各自会返回什么？为什么？

```ts
// 写法 A
function checkA(val: number | null): string {
  if (!val) {
    return "空";
  }
  return `有值:${val}`;
}

// 写法 B
function checkB(val: number | null): string {
  if (val === null) {
    return "空";
  }
  return `有值:${val}`;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - `checkA(0)` 返回 `"空"`（误杀！），`checkA(null)` 返回 `"空"`；
  - `checkB(0)` 返回 `"有值:0"`（正确），`checkB(null)` 返回 `"空"`。
- **原理解析**：`0` 属于 JavaScript 规定的假值（Falsy），`!0` 为 `true`，所以真值收窄会误杀合法数字 `0`。处理可能包含 `0` 或 `""` 的业务字段时，必须用精确判空 `=== null` / `=== undefined`。顺便记住：`typeof null` 是 `"object"`，所以判 `null` 一定要写 `=== null` 而不是依赖 `typeof`。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 `unknown` 校验代码藏着 **2 大类严重问题**（编译期报错 + 运行期“假章”隐患），请指出它们并给出正确写法：

```ts
interface UserProfile {
  readonly name: string;
  readonly age: number;
}

function isUserProfile(raw: unknown): boolean {
  if (typeof raw === "object") {
    return "name" in raw;
  }
  return false;
}

function greet(input: unknown): string {
  if (isUserProfile(input)) {
    return `你好，${input.name}（${input.age} 岁）`;
  }
  return "匿名访客";
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题 1（编译报错，共两处）**：
  1. 第 8 行 `"name" in raw` 会报错（`TS18047: 'raw' is possibly 'null'`），因为 `typeof null === "object"`，没有先排除 `raw === null`；
  2. 第 6 行返回值写成了 `: boolean` 而不是类型谓词 `: raw is UserProfile`，导致第 15 行 `input.name` 与 `input.age` 触发 `TS18046: 'input' is of type 'unknown'`。
- **问题 2（严重“盖假章”运行时隐患）**：函数里根本没检查 `raw.name` 是不是 `string`，也完全漏掉了对 `age` 属性是否存在且为 `number` 的校验！哪怕改成了 `raw is UserProfile`，传入 `{ name: 123 }` 也会被放行并在运行期出现脏数据。
- **推荐修复写法**：
```ts
function isUserProfile(raw: unknown): raw is UserProfile {
  if (typeof raw !== "object" || raw === null) {
    return false;
  }
  if (!("name" in raw) || !("age" in raw)) {
    return false;
  }
  return (
    typeof raw.name === "string" &&
    raw.name.trim() !== "" &&
    typeof raw.age === "number" &&
    Number.isInteger(raw.age) &&
    raw.age >= 0
  );
}
```

</details>

**题 4**：如果往下面这个可辨识联合 `AuthState` 中新增第 3 种状态 `{ readonly status: "expired"; readonly expiredAt: string }`，但不改动 `getBadgeText`，运行 `tsc --noEmit` 时哪一行会报什么错误码？该如何修复？

```ts
type AuthState =
  | { readonly status: "guest" }
  | { readonly status: "logged_in"; readonly username: string };

function assertNever(value: never): never {
  throw new Error(`未知状态: ${JSON.stringify(value)}`);
}

function getBadgeText(auth: AuthState): string {
  switch (auth.status) {
    case "guest":
      return "游客";
    case "logged_in":
      return `用户：${auth.username}`;
    default:
      return assertNever(auth);
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`default:` 下的 `return assertNever(auth);` 会立刻报 **`TS2345`**（`Argument of type '{ readonly status: "expired"; readonly expiredAt: string; }' is not assignable to parameter of type 'never'`）。
- **修复方式**：在 `switch (auth.status)` 内新增 `case "expired": return \`登录已过期（${auth.expiredAt}）\`;`，此时到达 `default:` 的类型重新归零为 `never`，编译即恢复通过。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在本地练习（或临时在 `projects/p1-cli-expense-tracker` 中试做并在验收后自行决定是否还原）为 P1 记账引擎新增第 6 种 CLI 命令——**按编号查找单条账单 `type: "find"`**：
1. 在 `src/types/command.ts` 中新增 `FindExpenseCommand`（`{ readonly type: "find"; readonly id: string }`）并加入 `CliCommand`；同时在 `CommandSuccess` 中新增 `{ readonly type: "find"; readonly record: ExpenseRecord }`；
2. 此时立刻运行 `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck`，亲眼观察 `executeCommand` 与 `renderSuccess` 两处 `assertNever` 如何精准亮红灯为你导航！
3. 按红灯指引补齐 `executeCommand`（调用 `findExpenseById`，找不到时返回 `{ ok: false, error: { code: "RECORD_NOT_FOUND", id: trimmedId } }`，空 `id` 返回 `EMPTY_ID`）与 `renderSuccess` 中的 `case "find"` 分支，最后重跑 `typecheck` 确认 0 报错！

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 先改类型契约（`CliCommand` + `CommandSuccess`）；
  2. 立刻跑 `tsc --noEmit`，把编译器当成“待办任务清单”，精准定位到 `command-dispatcher.ts` 和 `index.ts` 两处 `TS2345`；
  3. 逐处补齐 `case "find"` 分支，`id` 为空返回 `EMPTY_ID`，找不到返回 `RECORD_NOT_FOUND`，找到返回 `{ ok: true, value: { type: "find", record: found } }`。
- **关键增量参考代码**：
```ts
// 1. 在 src/types/command.ts 中新增并并入 CliCommand / CommandSuccess：
export interface FindExpenseCommand {
  readonly type: "find";
  readonly id: string;
}

// 2. 在 src/services/command-dispatcher.ts 的 switch (command.type) 中新增分支（顶部同步导入 findExpenseById）：
    case "find": {
      const trimmedId = command.id.trim();
      if (trimmedId === "") {
        return { ok: false, error: { code: "EMPTY_ID" } };
      }
      const found = findExpenseById(records, trimmedId);
      if (found === undefined) {
        return {
          ok: false,
          error: { code: "RECORD_NOT_FOUND", id: trimmedId },
        };
      }
      return {
        ok: true,
        value: {
          type: "find",
          record: found,
        },
      };
    }

// 3. 在 src/index.ts 的 renderSuccess(output) 的 switch (output.type) 中新增分支：
    case "find":
      printRecords([output.record]);
      break;
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **收窄靠控制流，判空别偷懒**：`typeof`、`in`、`Array.isArray` 与精确判空（`=== undefined || === null`）能帮编译器精准缩窄集合；警惕真值判断误杀 `0` 和 `""`，警惕 `typeof null === "object"`。
2. **跨函数收窄必须写类型谓词 `x is T`，且绝不盖假章**：普通 `boolean` 函数不传递收窄信息；写 `raw is Target` 时必须逐一核查每个必填属性与材质，不能偷懒。
3. **用可辨识联合让非法状态在编译期根本拼不出来**：用互斥的字面量判别字段（如 `status`、`type`、`ok`、`code`）拆开状态卡片，彻底告别“布尔开关大杂烩 + 满屏冗余判空”。
4. **`switch` + `assertNever(value: never)` 是企业级重构安全网**：未来不管新增什么状态或命令，所有漏改的 `switch`（包括 `void` 函数）都会在编译期立刻亮红灯 `TS2345`。
5. **可预期业务失败用 `Result<T, E>`，不可恢复崩溃才用 `throw`**：把可能失败写进函数返回类型签名，调用方再也不会因为漏写 `try...catch` 而把程序跑崩。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 控制流分析（Control Flow Analysis, CFA） | TS 编译器顺着 `if`/`return`/`switch` 路线自动推导变量剩余类型的静态推理大脑 |
| 真值与假值（Truthy / Falsy） | JS 在 `if (x)` 中把 `false`/`0`/`""`/`null`/`undefined`/`NaN` 等视作假，其余（含 `[]`/`{}`）视作真 |
| `in` 运算符收窄（`in` Operator Narrowing） | 用 `"属性名" in obj` 检查属性是否存在，帮助 TS 收窄对象联合类型 |
| 数组材质检测（`Array.isArray`） | 运行时精准判断一个值是不是数组的标准方法（弥补 `typeof [] === "object"` 的不足） |
| 自定义类型守卫与类型谓词（`x is T`） | 返回类型写成 `参数 is 目标类型` 的校验函数，返回 `true` 时向外部传递收窄结论（绝不可盖假章） |
| 可辨识联合与判别字段（Discriminated Union） | 每个分支对象都带同名、互斥字面量标签字段的联合类型，用来互斥建模并精准收窄 |
| 非法状态不可表达原则 | 通过互斥类型结构让自相矛盾的数据组合在编译期根本写不出来，从源头消灭整类 Bug |
| 状态机直觉（State Machine） | 把业务对象生命周期中的所有合法形态整理为有限张互斥卡片的建模直觉（`L33` 深入 FSM） |
| `switch...case` 与 `noFallthroughCasesInSwitch` | 多路等值分支语句；严格模式强制每个非空 `case` 以 `return`/`break` 结束，拦截穿透 |
| 隐式漏返回检查（`noImplicitReturns`） | TS 严格选项：只要函数部分路径写了 `return`，就强制其余所有路径也明确 `return`（漏写报 `TS7030`） |
| 穷尽性检查（Exhaustiveness Check）与 `assertNever` | 在 `default` 将剩余值传给只收 `never` 的函数，漏写任意分支立即在编译期报 `TS2345` |
| 结果类型模式（`Result<T, E>`）与泛型占位符预览 | 用 `ok: true \| false` 显式返回成功值或错误的可辨识联合；`<T, E>` 是双空类型模板预览（`L08` 详讲） |
| 命令分发器（Command Dispatcher） | 按命令判别字段 `type` 将请求路由到对应业务处理纯函数的统一入口 |

### 本课 AI 辅助学习/开发守则（阶段一：新手期 · 用 AI 找边界用例，靠 `never` 穷尽检查兜底）

在业务建模时，新手最容易漏想现实世界里的极端状态（例如支付里的“部分退款”“超时取消”）。这正是新手期善用 AI 的绝佳切入点——**让 AI 帮你想边界，再靠 TypeScript 的 `assertNever` 强制你把每条边界稳稳落地**！

- **推荐这样用 AI（绿灯行为）**：
  - 自己先画好可辨识联合卡片（如 `CliCommand` 或 `PaymentState`），再复制下面这条提示词请 AI 当“边界用例挑刺官”：
    > “我正在学习 TypeScript（Phase 1 第 7 课：可辨识联合与类型收窄）。这是我设计的业务状态可辨识联合：`[贴出你的联合类型]`。请**不要直接帮我重写完整业务函数**，而是：① 列出 3–5 个我可能遗漏的现实边界场景或非法字段组合；② 指出我现有的字段设计里有没有哪处其实应该拆成独立状态分支。”
  - 遇到 `TS2345`（`assertNever` 报错）时，按报错行号自己动手补齐每个 `case`。
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 看到 `assertNever` 报 `TS2345` 时，让 AI 用 `default: return ""` 或 `as PaidPayment` 强转把红灯糊弄过去——那相当于在起火时把烟雾报警器的电池抠掉！
  - ❌ 直接复制粘贴 AI 生成的 `x is Target` 自定义类型守卫却不逐行核验函数体内的运行时检查逻辑（AI 极易漏写 `raw !== null` 或漏查个别属性类型）。

### 下节预告
今天我们在 P1 里初次尝鲜写下了 `Result<T, E>` 的尖括号双空模板，已经切身感受到“把类型当参数传进去”的威力！

但问题随之而来：接下来我们要给 P1 写通用的**按条件过滤、分页、按任意字段分组**等工具函数——难道每遇到一种新数组类型，都要把一模一样的逻辑复制粘贴写十遍吗？下一课 **`L08`：泛型不是玄学：从“类型参数”到约束与常用工具类型**，我们将彻底揭开尖括号 `<T>` 的面纱，用“带占位符的饼干模具”直觉吃透泛型函数、`extends` 约束、`keyof` 以及 `Partial` / `Pick` / `Omit` / `Record` / `ReturnType` 这些中大型企业天天都在用的工具类型！我们下节课见！
