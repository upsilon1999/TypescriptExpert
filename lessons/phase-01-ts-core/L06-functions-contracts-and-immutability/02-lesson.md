# `L06`：函数、对象契约与“不可变数据”思维

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L04：内存、值/引用与作用域](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)、[L05：类型是值的集合](../../phase-01-ts-core/L05-types-as-sets-unions-intersections/02-lesson.md) | **关联 Demo**：`demos/L06-D01-readonly-and-contracts`、`demos/L06-D02-array-pipeline-immutability` | **关联项目**：`projects/p1-cli-expense-tracker`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **清晰区分 `interface` 与 `type`**：在编写业务代码时，能果断按工程规范用 `interface` + `extends` 组合对象契约、用 `type` 定义字面量联合与函数类型签名，不再纠结混用。
- [ ] **驾驭严格可选属性边界**：说清仓库中 `exactOptionalPropertyTypes` 为什么不允许给可选属性显式传 `undefined`，并能独立看懂与修复 `TS2375` 报错。
- [ ] **用 `readonly` 与纯函数消灭“隔山打牛”**：给对象属性和数组参数加上 `readonly` / `readonly T[]` 编译期锁，分清编译期浅只读与运行时 `Object.freeze` 浅冻结的区别，并用展开运算符 `...` 实现不可变更新。
- [ ] **用声明式数组流水线落地 P1 核心服务**：熟练写出箭头函数回调，使用 `filter`、`map`、`reduce`、`find`、`toSorted` 在 `projects/p1-cli-expense-tracker` 中完成记账增删查、正整数金额守卫与按分类统计纯函数。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认上一课 `L05` 与 `P1` 骨架保持健康：

```powershell
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm run verify:lesson -- L05
```

只要第一条命令静默通过（无报错输出）、第二条命令末尾输出 `✅ 全部校验通过！`，就可以正式进入今天的课程。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

回想一下你在 `L04` 见过的“隔山打牛”事故，再想象一个在真实记账软件里每天都在发生的翻车现场：

假设你在 P1 记账引擎里存了一份用户的原始账单列表 `ledger`。今天你写了两个看似很乖的小函数：
1. `getTopExpenses(records)`：为了打印“消费金额排行榜”，函数里顺手写了一句 `records.sort(...)`；
2. `applyUserSettings(defaults, patch)`：用户只想把“是否显示货币符号”改成 `false`，没有修改主题，结果你传了个 `{ theme: undefined, showCurrencySymbol: false }` 进去做 `{ ...defaults, ...patch }`。

结果运行完这两个函数，诡异的灾难发生了：
- 你根本没打算改原始账单列表，但 `ledger` 里的记账顺序被 `.sort()` **悄悄原地打乱了**，按时间顺序展示的账单页瞬间错乱；
- 默认深色主题 `"dark"` 被那个显式写出来的 `theme: undefined` **活生生覆盖抹成了 `undefined`**！

靠人脑时刻记着“千万别改传入的数组、千万别手滑传 `undefined`”，在几万行代码的团队项目里根本靠不住。今天，我们就给 TypeScript 装上三把硬核工程安全锁：
1. **对象与函数契约（`interface` / 可选与默认参数 / `exactOptionalPropertyTypes`）**；
2. **不可变数据与 `readonly` 编译期锁**；
3. **零副作用数组声明式流水线（`filter` / `map` / `reduce` / `find` / `toSorted`）**。

---

## 3. 核心概念精讲

### 3.1 对象与函数契约：`interface` vs `type`、箭头函数、回调与可选/默认参数

#### 先认识 `interface` 与 `extends`

> **新术语解释**：**接口与接口继承（`interface` / `extends`）** —— `interface` 是 TypeScript 专门用来规定“一个对象必须长什么样、有哪些字段”的蓝图语法；`extends` 表示“继承”，可以把一个或多个已有接口的全部字段直接合并扩展到一个新接口里。

在 `L05` 里，我们用 `type` 搭配 `&`（交叉类型）写出了 `ExpenseRecord`：
```ts
// L05 的写法（完全合法）
type ExpenseRecord = RecordMeta & ExpensePayload;
```
到了 `L06`，用 `interface` 和 `extends` 也可以写出等价的对象契约：
```ts
// L06 的接口继承写法
interface RecordMeta {
  readonly id: string;
  readonly createdAt: string;
}

interface ExpensePayload {
  readonly kind: TransactionKind;
  readonly amountCents: number;
}

// 用 extends 同时继承两个接口的全部字段
interface ExpenseRecord extends RecordMeta, ExpensePayload {}
```

很多初学者看到这里就会犯迷糊：**`interface` 和 `type` 都能定义对象，我到底该用哪一个？**

- **生活化类比**：
  - 把 `interface` 想成**“标准纸质合同模板”**——专门用来约定对象有哪些条款字段，而且能通过 `extends` 直接在老合同后面续签补充条款；
  - 把 `type` 想成**“万能贴纸标签”**——既能给对象起别名，也能给多选白名单（联合类型 `|`，如 `"expense" | "income"`）、单个固定暗号（字面量）甚至函数规格贴标签。**纸质合同（`interface`）写不了多选联合类型**，强行写 `interface Kind = "expense" | "income"` 会直接报语法错误！

照着下面这张企业团队通用的选型决策树，3 秒就能做出决定：

```mermaid
flowchart TD
  Q1{"要定义的是联合(|)、字面量、<br/>交叉(&)或函数签名吗？"}
  Q2{"要描述一个对象的字段契约<br/>（且可能通过 extends 扩展）吗？"}
  USE_TYPE["统一使用 type"]
  USE_IFACE["优先使用 interface"]

  Q1 -- "是（interface 写不了）" --> USE_TYPE
  Q1 -- "否" --> Q2
  Q2 -- "是（契约清晰、报错可读）" --> USE_IFACE
  Q2 -- "否（如数组/简单别名）" --> USE_TYPE
```

> **类比边界提醒**：在 TypeScript 底层的**结构化类型系统**里，只要两个对象具备相同的字段结构，用 `interface` 定义的类型和用 `type` 定义的类型可以互相赋值。本教程采用企业主流约定：**对象形状优先用 `interface`，联合、交叉、字面量与函数签名统一用 `type`**；另外 `interface` 允许同名重复声明自动合并，但新手期请勿使用同名合并魔法，避免代码分散难查。

#### 再看现代函数的三大常用写法：箭头函数、函数类型签名、可选与默认参数

> **新术语解释**：
> - **箭头函数（Arrow Function, `=>`）** —— 用 `(参数) => 表达式` 写成的简洁函数语法，像把普通 `function` 压缩成一行小卡片。如果箭头右边不写花括号 `{}`，表达式的计算结果会**自动作为返回值**；如果写了花括号 `{ ... }`，就必须自己写 `return`。
> - **函数类型签名（Function Type Signature）** —— 形如 `(amountCents: number) => string` 的类型写法，专门用来描述“这个函数收什么类型的参数、吐什么类型的返回值”。
> - **回调函数（Callback Function）** —— 不是你自己立刻调用，而是像“操作卡片”一样作为参数递给另一个函数、由对方在内部逐条代为调用的函数。
> - **可选参数（`?`）与默认参数（`=`）** —— 参数名后面加 `?` 表示调用时可以不传（函数里它可能是 `undefined`）；参数后面写 `= 默认值` 表示调用时如果不传，自动用默认值兜底。

看一组一眼看懂的迷你对照：

```ts
// 1. 箭头函数：单行省略花括号时，自动返回计算结果
const double = (n: number): number => n * 2;

// 2. 函数类型签名：用 type 给“接收一条数字、返回布尔值”的判断规则起名
type NumberRule = (value: number) => boolean;

// 3. 回调函数：把判断规则 rule 当参数传进去，由外层函数决定何时调用它
function countMatches(numbers: readonly number[], rule: NumberRule): number {
  let count = 0;
  for (const n of numbers) {
    if (rule(n)) {
      count = count + 1;
    }
  }
  return count;
}

// 4. 默认参数：第 2 个参数不传时自动默认使用 "expense"
function describeDirection(amount: number, kind: "expense" | "income" = "expense"): string {
  if (kind === "income") {
    return `收入 +${amount}`;
  }
  return `支出 -${amount}`;
}
```

这里有一个新手高频细节要记牢：**可选参数和默认参数通常写在必填参数的后面**，如果写 `const fn = (x: number) => { x * 2; }` 却忘了在花括号里写 `return`，函数就会默认返回 `undefined`！

---

### 3.2 严格可选属性边界：`exactOptionalPropertyTypes` 到底在防什么？

在定义筛选条件或修改配置的接口时，我们经常在字段后面加上 `?`（可选属性）：

```ts
interface DisplayConfigPatch {
  readonly theme?: "light" | "dark";
  readonly showCurrencySymbol?: boolean;
}
```

> **新术语解释**：**精确可选属性检查（`exactOptionalPropertyTypes`）** —— TypeScript 的一项高阶严格编译选项（本仓库 `tsconfig.base.json` 已全局开启）。它强制把**“对象里根本没写这个属性键”**与**“写了这个属性键，但把值显式设成了 `undefined`”**严格区分成两回事。

很多同学第一眼会疑惑：“我不写 `theme` 的时候，读 `patch.theme` 拿到的不也是 `undefined` 吗？凭什么不让我写 `{ theme: undefined }`？”

- **生活化类比**：去酒店前台填入住登记表，“是否需要加床”是选填栏。
  - **省略不写这一栏**（`{ showCurrencySymbol: false }`）＝ “这部分别管，沿用默认安排”；
  - **工整地在格子里填上 `undefined`（空）**（`{ theme: undefined, showCurrencySymbol: false }`）＝ “请把原本安排好的主题字段用 `undefined` 强行涂掉！”
  一旦你在代码里做对象合并 `const finalConfig = { ...defaultConfig, ...userPatch }`，显式存在的键 `theme: undefined` 就会把 `defaultConfig.theme` 里好端端的 `"dark"` **活生生覆盖成 `undefined`**！

开启 `exactOptionalPropertyTypes: true` 后：
- ✅ 合法：`{ showCurrencySymbol: false }`（真的省略了 `theme` 键）
- ❌ 拦截：`{ theme: undefined, showCurrencySymbol: false }`（编译期直接抛 `TS2375` 拦下！）
- 若业务确实需要显式传入 `undefined`，必须在接口中明写 `readonly theme?: "light" | "dark" | undefined;` 主动表态。

> **类比边界提醒**：不管有没有开启 `exactOptionalPropertyTypes`，当你用 `patch.theme` 去读取一个被省略的可选属性时，JS 运行时读出来的值**依然是 `undefined`**。该选项守卫的是“对象里到底有没有带上这个键”，而不是改变属性读取的结果值。

---

### 3.3 不可变数据思维：纯函数、`readonly` 契约锁与编译期 vs 运行时冻结

在 `L04` 我们吃过亏：`const` 只锁住了变量标签不能换新钥匙，**完全拦不住别人顺着钥匙冲进堆内存把对象属性改花，或者把数组 `.push()` 塞脏**！

要彻底根治“隔山打牛”的隐蔽副作用，企业级 TypeScript 与现代 React 工程都奉行两大铁律：

> **新术语解释**：
> - **纯函数（Pure Function）** —— 满足两条铁律的函数：① 只要输入相同，输出就永远一模一样；② **零副作用**，绝不偷偷修改传入的对象、数组或任何外部变量。
> - **不可变数据（Immutability）** —— 当数据需要更新时，**绝不原地涂改旧对象或旧数组**，而是保留旧快照不动，用展开运算符 `{ ...old, ... }` 或 `[...old, newItem]` 生成一份带着新变化的全新副本。
> - **只读修饰符（`readonly` / `readonly T[]`）** —— 贴在对象属性或数组类型前面的 TypeScript 编译期保护锁。加上后，编译器会直接禁止对属性重新赋值，也会禁止对数组调用 `.push()`、`.pop()`、`.splice()`、`.sort()` 等原地改写方法。
> - **运行时浅冻结（`Object.freeze` / `Object.isFrozen`）** —— JavaScript 内置的运行时方法，`Object.freeze(obj)` 在代码真正运行期间把对象第一层属性彻底锁死（现代 ES 模块默认严格模式下强行改写会直接抛出 `TypeError`），`Object.isFrozen(obj)` 用来检查对象是否已处于冻结状态。

- **生活化类比**：把纯函数与不可变数据想成**“正规公证处影印改稿”**——你把一份原始合同交给工作人员，对方绝不会拿红笔直接在你的原件上乱划，而是先复印一份新稿，在新稿上修改盖章后交给你；你的旧合同（旧快照）永远干干净净，随时可以回溯比对。而 `readonly` 就是贴在原件文件夹上的**“仅限查阅，禁止涂改”安检封条**。

下面这张内存快照对比图，让你一眼看清“原地修改”和“不可变更新”的本质差异：

```mermaid
flowchart LR
  subgraph BAD["反例：原地修改（隔山打牛）"]
    V1["变量 ledgerV1"] -->|"同一把钥匙"| H1["堆内存数组 [REC-001]<br/>被 .push 原地改坏成 [REC-001, REC-002]"]
    V2["变量 ledgerV2"] -->|"同一把钥匙"| H1
  end

  subgraph GOOD["正解：不可变纯函数更新（快照独立）"]
    G1["变量 ledgerV1 (readonly)"] -->|"旧钥匙"| HG1["旧堆数组 [REC-001]<br/>（完好无损）"]
    G2["变量 ledgerV2 (readonly)"] -->|"新钥匙"| HG2["新堆数组 [REC-001, REC-002]<br/>（全新独立数组）"]
  end
```

> **类比边界提醒**：`readonly` 有两个必须记清的边界：① 它属于**编译期检查**，转成 JS 运行前会被类型擦除，运行时零性能损耗，但也拦不住绕过 TS 的纯 JS 代码；② 它默认是**浅层只读**——如果一个对象属性写成 `readonly items: string[]`，只锁住了 `box.items = ...` 不能换新数组，却锁不住 `box.items.push(...)`！必须内外双层都写成 `readonly items: readonly string[]` 才能彻底锁死。同样，运行时 `Object.freeze()` 也只做第一层浅冻结。

---

### 3.4 无副作用数组加工流水线：声明式 `filter` / `map` / `reduce` / `find` / `toSorted`

当我们把函数参数都锁成 `readonly ExpenseRecord[]` 之后，`.push()` 和 `.sort()` 都被编译器禁用了。那怎么筛选账单、算分类总额、按金额排序呢？答案就是**声明式数组高阶方法流水线**！

> **新术语解释**：
> - **声明式与命令式编程（Declarative vs Imperative）** —— **命令式**就像你亲自下场写 `for` 循环、手动建空数组、手动 `push`、手动维护累加下标；**声明式**则是你像厂长一样，直接声明“先筛什么 → 再转什么 → 最后算什么”，把重复的循环细节交给标准流水线方法完成。
> - **数组高阶方法（`filter` / `map` / `reduce` / `find` / `toSorted`）** —— 接收回调函数、绝不修改原数组并产出新结果的 5 个黄金工具：
>   1. `filter((item) => 条件)`：**安检筛子**，只留下让条件返回 `true` 的元素，返回新数组；
>   2. `map((item) => 新形态)`：**一对一加工台**，把每个元素转换成新值，输入 N 条必产出等长 N 条新数组；
>   3. `reduce((累计器, 当前项) => 新累计值, 初始值)`：**滚雪球汇总器**，从初始值（如 `0`）起步，逐项滚动合算成单个总值；
>   4. `find((item) => 条件)`：**单条雷达**，返回第一条命中条件的元素；找不到时返回 `undefined`（因此返回类型天然带 `| undefined`）；
>   5. `toSorted((a, b) => 差值)`：**ES2023 安全排序**（**ES2023** 即 JavaScript 在 2023 年发布的官方语言标准版本，Node.js 22 原生自带，本仓库已在 `tsconfig.base.json` 中开启支持），返回排好序的**全新数组**，彻底替代会原地破坏原数组的危险 `.sort()`！

看一张三段式流水线数据流图，感受它有多清爽：

```mermaid
flowchart LR
  SRC["原始只读数组<br/>readonly OrderItem[] (4 条)"]
  F["工位 1：.filter(item => item.inStock)<br/>筛出有货商品 → 新数组 (3 条)"]
  M["工位 2：.map(item => 展示标签)<br/>一对一转文案 → string[] (3 条)"]
  R["工位 3：.reduce((sum, item) => sum + item.priceCents, 0)<br/>从 0 滚雪球求和 → number (28200)"]

  SRC -->|"绝不修改原数组"| F
  F --> M
  F --> R
```

> **类比边界提醒**：虽然 `filter`/`map`/`reduce` 本身不会破坏原数组，但如果你故意在回调函数里写副作用（比如顺手去改外部变量或改原对象属性），JavaScript 引擎并不会自动拦你。只有把 **`readonly` 参数锁 + 不可变纯函数 + 声明式高阶方法** 组合在一起，才能形成真正的无副作用护城河。

> **小工具语法速查（本课代码中会用到，先混个脸熟）**：
> - `&&` 表示“并且（逻辑与）”，左右两边同时为真才成立；`!` 表示“取反（逻辑非）”，把 `true` 变 `false`、把 `false` 变 `true`；
> - `Math.round(x)` 四舍五入取整，`Math.abs(x)` 取绝对值，`Number.isInteger(x)` 判断是否为整数；
> - `str.toLowerCase()` 把英文字母全转小写，`str.includes(sub)` 判断字符串是否包含某段子文本。

---

## 4. 最小化独立 Demo 演练

> 为了不被记账业务细节分散注意力，我们先通过 2 个极简独立 Demo 亲手跑出结果，并用 4 组“动手改错实验”直面 TypeScript 的真实报错！

### 4.1 Demo 1：对象契约、`readonly` 不可变锁与 `exactOptionalPropertyTypes` 实验室

- **所在目录**：`demos/L06-D01-readonly-and-contracts/`
- **本 Demo 只讲透一件事**：验证 `interface` 继承、`readonly`（对象与数组）防篡改、`exactOptionalPropertyTypes` 护住默认配置，以及编译期浅锁 vs 运行时 `Object.freeze` 的真实边界。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck
pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：interface 继承与纯函数不可变更新 ===
原商品价格（分）: 29900
折后新商品价格（分）: 23920
是否为同一个对象引用: false

=== 实验 2：readonly 数组守卫与非破坏性追加 ===
原标签数组: 办公, 外设
追加后新数组: 办公, 外设, 热销

=== 实验 3：exactOptionalPropertyTypes 防护默认配置 ===
合并前默认主题: dark
合并后最终配置: theme=dark, showCurrencySymbol=false

=== 实验 4：readonly 编译期浅锁 vs Object.freeze 运行时浅冻结 ===
仅外层 readonly 的数组仍被 push 改写: A, 意外混入
双层只读原盒保持不变: A
双层只读新盒: A, 安全新增
Object.freeze 是否冻结第一层: true
运行时浅冻结拦住篡改: TypeError - Cannot assign to read only property 'label' of object '#<Object>'
```

#### 第 2 步：逐段拆解代码（完整 113 行，零跳步）

打开 `demos/L06-D01-readonly-and-contracts/src/index.ts`，我们按 4 组实验逐段拆解：

**片段 A（第 1–42 行）：`interface` 继承、纯函数展开更新与 `readonly` 数组追加**

```ts
// demos/L06-D01-readonly-and-contracts/src/index.ts (第 1–42 行)
// 1. 使用 interface + extends + readonly 建立不可变对象契约
interface EntityMeta {
  readonly id: string;
}

interface ProductPayload {
  readonly name: string;
  readonly priceCents: number;
}

interface Product extends EntityMeta, ProductPayload {}

// 纯函数：不修改原 product 对象，而是用展开运算符返回新对象
function applyDiscount(product: Product, discountPercent: number): Product {
  const discountedCents = Math.round((product.priceCents * (100 - discountPercent)) / 100);
  return {
    ...product,
    priceCents: discountedCents,
  };
}

console.log("=== 实验 1：interface 继承与纯函数不可变更新 ===");
const keyboard: Product = {
  id: "SKU-101",
  name: "机械键盘",
  priceCents: 29900,
};
const saleKeyboard = applyDiscount(keyboard, 20);
console.log("原商品价格（分）:", keyboard.priceCents);
console.log("折后新商品价格（分）:", saleKeyboard.priceCents);
console.log("是否为同一个对象引用:", keyboard === saleKeyboard);

// 2. readonly 数组守卫：禁止原地 push/pop/splice，只能产出新数组
function addTag(tags: readonly string[], newTag: string): readonly string[] {
  return [...tags, newTag];
}

console.log("\n=== 实验 2：readonly 数组守卫与非破坏性追加 ===");
const originalTags: readonly string[] = ["办公", "外设"];
const nextTags = addTag(originalTags, "热销");
console.log("原标签数组:", originalTags.join(", "));
console.log("追加后新数组:", nextTags.join(", "));
```

- **第 11 行**：`interface Product extends EntityMeta, ProductPayload {}` 把两个接口的所有 `readonly` 字段一次继承组合起来。
- **第 14–20 行**：`applyDiscount` 用 `{ ...product, priceCents: discountedCents }` 产出新对象，后面相同的字段名 `priceCents` 会覆盖展开出来的旧值；原对象 `keyboard` 纹丝不动，`keyboard === saleKeyboard` 打印 `false`（此处作为极简 Demo 省去了折扣区间校验，完整入参守卫详见第 6 节 P1 实战项目）。
- **第 34–36 行**：`addTag` 入参声明为 `readonly string[]`，函数体内用 `[...tags, newTag]` 产出新数组，原数组 `originalTags` 保持两项不变。

**片段 B（第 44–76 行）：`exactOptionalPropertyTypes` 保护默认配置合并**

```ts
// demos/L06-D01-readonly-and-contracts/src/index.ts (第 44–76 行)
// 3. exactOptionalPropertyTypes：区分“省略不传”与“显式传 undefined”
interface DisplayConfig {
  readonly theme: "light" | "dark";
  readonly showCurrencySymbol: boolean;
}

interface DisplayConfigPatch {
  readonly theme?: "light" | "dark";
  readonly showCurrencySymbol?: boolean;
}

function mergeDisplayConfig(
  defaults: DisplayConfig,
  patch: DisplayConfigPatch,
): DisplayConfig {
  return {
    ...defaults,
    ...patch,
  };
}

console.log("\n=== 实验 3：exactOptionalPropertyTypes 防护默认配置 ===");
const defaultConfig: DisplayConfig = {
  theme: "dark",
  showCurrencySymbol: true,
};
// 仅传入需要覆盖的字段，省略 theme 以保留默认值
const userPatch: DisplayConfigPatch = {
  showCurrencySymbol: false,
};
const finalConfig = mergeDisplayConfig(defaultConfig, userPatch);
console.log("合并前默认主题:", defaultConfig.theme);
console.log("合并后最终配置:", `theme=${finalConfig.theme}, showCurrencySymbol=${finalConfig.showCurrencySymbol}`);
```

- **第 59–62 行**：展开合并 `{ ...defaults, ...patch }` 之所以能安全返回 `DisplayConfig` 且不把 `theme` 覆盖坏，全靠 `exactOptionalPropertyTypes: true` 在编译期保证了 `userPatch` 里绝不会藏着 `theme: undefined`！

**片段 C（第 78–113 行）：编译期浅锁的真实边界 vs 运行时 `Object.freeze`**

```ts
// demos/L06-D01-readonly-and-contracts/src/index.ts (第 78–113 行)
// 4. readonly 编译期浅锁 vs Object.freeze 运行时浅冻结
interface ShallowLockedBox {
  readonly title: string;
  // 注意：这里仅锁住了 items 属性本身不能换绑，数组内部依然可变！
  readonly items: string[];
}

interface DeeplyLockedBox {
  readonly title: string;
  // 外层属性 + 内层数组双双加上 readonly，才是真正的双层编译期锁定
  readonly items: readonly string[];
}

console.log("\n=== 实验 4：readonly 编译期浅锁 vs Object.freeze 运行时浅冻结 ===");
const shallowBox: ShallowLockedBox = { title: "浅锁盒", items: ["A"] };
shallowBox.items.push("意外混入");
console.log("仅外层 readonly 的数组仍被 push 改写:", shallowBox.items.join(", "));

const deepBox: DeeplyLockedBox = { title: "双层只读盒", items: ["A"] };
const updatedDeepBox: DeeplyLockedBox = {
  ...deepBox,
  items: [...deepBox.items, "安全新增"],
};
console.log("双层只读原盒保持不变:", deepBox.items.join(", "));
console.log("双层只读新盒:", updatedDeepBox.items.join(", "));

const runtimeCard = { label: "初始标签" };
Object.freeze(runtimeCard);
console.log("Object.freeze 是否冻结第一层:", Object.isFrozen(runtimeCard));
try {
  runtimeCard.label = "强行涂改";
} catch (error) {
  if (error instanceof TypeError) {
    console.log("运行时浅冻结拦住篡改:", error.name, "-", error.message);
  }
}
```

- **第 92–94 行**：亲眼见证“浅锁陷阱”——`shallowBox.items` 虽然标了 `readonly`，但它的类型是可变的 `string[]`，所以 `.push("意外混入")` 编译直接放行！
- **第 96–102 行**：把内层数组也改成 `readonly string[]`（`DeeplyLockedBox`），再用展开运算符更新，原盒才算真正安全。
- **第 104–113 行**：`Object.freeze(runtimeCard)` 在**运行时**锁死了第一层属性；第 108 行故意强改时，Node.js 在 ESM 严格模式下立刻抛出 `TypeError` 并被 `try...catch` 捕获（小提示：这里故意没有把 `Object.freeze` 的返回值赋给新变量，让 `runtimeCard` 保留可变类型以通过编译期检查，专门把拦截效果留到运行时演示给你看）。

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

> 光看绿灯代码容易产生“我会了”的错觉，现在亲手把两处代码改错，看看 TypeScript 到底怎么拦你！

**改错实验 A：故意在纯函数里原地篡改 `readonly` 属性**
1. 打开 `demos/L06-D01-readonly-and-contracts/src/index.ts`，在第 `14` 行 `applyDiscount` 函数体内、`const discountedCents` 上方临时新增一行：
   ```ts
   product.priceCents = 0;
   ```
2. 在仓库根目录运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(15,11): error TS2540: Cannot assign to 'priceCents' because it is a read-only property.
   ```
4. **人话翻译与底层启示**：`TS2540` 直译就是“不能给 `priceCents` 赋值，因为它是只读属性”。不用等代码跑到线上才发现商品原价被改成了 0，保存后跑一遍 `tsc --noEmit` 就能当场抓住！
5. **实验收尾**：删掉新增的那一行，重跑 `typecheck` 确认恢复零报错。

**改错实验 B：故意给严格可选属性显式传入 `undefined`**
1. 打开 `demos/L06-D01-readonly-and-contracts/src/index.ts`，将第 `71–73` 行的 `userPatch` 临时改为：
   ```ts
   const userPatch: DisplayConfigPatch = {
     theme: undefined,
     showCurrencySymbol: false,
   };
   ```
2. 重新运行 `typecheck`：
   ```powershell
   pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(71,7): error TS2375: Type '{ theme: undefined; showCurrencySymbol: false; }' is not assignable to type 'DisplayConfigPatch' with 'exactOptionalPropertyTypes: true'. Consider adding 'undefined' to the types of the target's properties.
     Types of property 'theme' are incompatible.
       Type 'undefined' is not assignable to type '"light" | "dark"'.
   ```
4. **人话翻译与底层启示**：报错直接点名了 `exactOptionalPropertyTypes: true`——想要“不改主题”，请直接省略 `theme` 键，不要画蛇添足写 `theme: undefined` 把默认值覆盖掉！
5. **实验收尾**：删掉 `theme: undefined,` 一行，重跑 `typecheck` 恢复全绿。

---

### 4.2 Demo 2：数组无副作用流水线（`filter`/`map`/`reduce`/`find`/`toSorted`）实验室

- **所在目录**：`demos/L06-D02-array-pipeline-immutability/`
- **本 Demo 只讲透一件事**：掌握三段式无副作用数组流水线与 `find` 判空收窄，并亲眼对比 `.sort()` 原地篡改事故与 `.toSorted()` 安全排序。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck
pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：filter + map + reduce 声明式三段流水线 ===
原清单条数（保持不变）: 4
有货商品条数: 3
展示标签: TypeScript 手册(¥68.00) | 静音鼠标(¥129.00) | 笔记本支架(¥85.00)
有货商品总价: ¥282.00

=== 实验 2：find 精准查找与 undefined 安全收窄 ===
查询 ITEM-02: 找到商品：静音鼠标（¥129.00）
查询 ITEM-99: 未找到编号为 ITEM-99 的商品

=== 实验 3：原地 .sort() 污染原数组 vs ES2023 .toSorted() 安全排序 ===
调用 .sort() 后的原数组（已遭原地篡改！）: 10, 20, 30
badSorted 与原数组是否指向同一块内存: true
调用 .toSorted() 后的原数组（完好无损）: 30, 10, 20
safeSorted 新排序结果: 10, 20, 30
safeSorted 与原数组是否指向同一块内存: false
```

#### 第 2 步：逐段拆解代码（完整 57 行，零跳步）

打开 `demos/L06-D02-array-pipeline-immutability/src/index.ts`：

```ts
// demos/L06-D02-array-pipeline-immutability/src/index.ts (第 1–57 行)
interface OrderItem {
  readonly id: string;
  readonly title: string;
  readonly priceCents: number;
  readonly inStock: boolean;
}

const sampleItems: readonly OrderItem[] = [
  { id: "ITEM-01", title: "TypeScript 手册", priceCents: 6800, inStock: true },
  { id: "ITEM-02", title: "静音鼠标", priceCents: 12900, inStock: true },
  { id: "ITEM-03", title: "限量键帽", priceCents: 9900, inStock: false },
  { id: "ITEM-04", title: "笔记本支架", priceCents: 8500, inStock: true },
];

console.log("=== 实验 1：filter + map + reduce 声明式三段流水线 ===");
// 工位 1：filter 筛出有货商品（产出全新数组，绝不删改 sampleItems）
const inStockItems = sampleItems.filter((item) => item.inStock);

// 工位 2：map 一对一加工成展示文案（输入 3 条，必产出 3 条）
const priceLabels = inStockItems.map(
  (item) => `${item.title}(¥${(item.priceCents / 100).toFixed(2)})`,
);

// 工位 3：reduce 从初始值 0 开始滚雪球累加总金额（分）
const totalCents = inStockItems.reduce((sum, item) => sum + item.priceCents, 0);

console.log("原清单条数（保持不变）:", sampleItems.length);
console.log("有货商品条数:", inStockItems.length);
console.log("展示标签:", priceLabels.join(" | "));
console.log("有货商品总价:", `¥${(totalCents / 100).toFixed(2)}`);

console.log("\n=== 实验 2：find 精准查找与 undefined 安全收窄 ===");
function describeItemById(items: readonly OrderItem[], targetId: string): string {
  const found = items.find((item) => item.id === targetId);
  // find 找不到时会返回 undefined，必须先收窄判空，绝不直接读 found.title
  if (found === undefined) {
    return `未找到编号为 ${targetId} 的商品`;
  }
  return `找到商品：${found.title}（¥${(found.priceCents / 100).toFixed(2)}）`;
}

console.log("查询 ITEM-02:", describeItemById(sampleItems, "ITEM-02"));
console.log("查询 ITEM-99:", describeItemById(sampleItems, "ITEM-99"));

console.log("\n=== 实验 3：原地 .sort() 污染原数组 vs ES2023 .toSorted() 安全排序 ===");
// 反例：普通可变数组直接调用 .sort()，会悄悄篡改原数组顺序！
const mutableRanks: number[] = [30, 10, 20];
const badSorted = mutableRanks.sort((a, b) => a - b);
console.log("调用 .sort() 后的原数组（已遭原地篡改！）:", mutableRanks.join(", "));
console.log("badSorted 与原数组是否指向同一块内存:", badSorted === mutableRanks);

// 正解：readonly 数组配合 ES2023 非破坏性 .toSorted()，产出新数组且原数组完好无损
const readonlyRanks: readonly number[] = [30, 10, 20];
const safeSorted = readonlyRanks.toSorted((a, b) => a - b);
console.log("调用 .toSorted() 后的原数组（完好无损）:", readonlyRanks.join(", "));
console.log("safeSorted 新排序结果:", safeSorted.join(", "));
console.log("safeSorted 与原数组是否指向同一块内存:", safeSorted === readonlyRanks);
```

- **第 17–25 行**：仔细追踪 `reduce` 的每一步滚动过程：
  - 起步：`sum = 0`（就是逗号后面的初始值 `0`）
  - 第 1 轮：`0 + 6800 → 6800`
  - 第 2 轮：`6800 + 12900 → 19700`
  - 第 3 轮：`19700 + 8500 → 28200`（最终吐出 `28200` 分，即 `¥282.00`）
- **第 34–39 行**：`items.find(...)` 的返回类型是 `OrderItem | undefined`，我们在第 36 行先用 `if (found === undefined)` 提前返回，第 39 行 TypeScript 就通过**类型收窄**确认 `found` 必然是 `OrderItem`，安全放行 `found.title`！
- **第 47–57 行**：注意排序比较函数 `(a, b) => a - b` 的含义：结果为负数时 `a` 排在 `b` 前面（从小到大升序）；如果写成 `(a, b) => b - a` 就是从大到小降序。看输出就知道：`.sort()` 让 `badSorted === mutableRanks` 成了 `true`（把原数组当场改乱），而 `.toSorted()` 返回全新数组（`false`），原数组 `[30, 10, 20]` 毫发无损！

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

**改错实验 A：在 `readonly` 数组上误用原地 `.sort()`**
1. 打开 `demos/L06-D02-array-pipeline-immutability/src/index.ts`，将第 `54` 行改为：
   ```ts
   const safeSorted = readonlyRanks.sort((a, b) => a - b);
   ```
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(54,34): error TS2339: Property 'sort' does not exist on type 'readonly number[]'.
   src/index.ts(54,40): error TS7006: Parameter 'a' implicitly has an 'any' type.
   src/index.ts(54,43): error TS7006: Parameter 'b' implicitly has an 'any' type.
   ```
4. **人话翻译与底层启示**：因为 `readonly number[]` 压根不提供会原地篡改数组的 `.sort()` 方法，编译器立刻报 `TS2339`（顺带因为 `.sort` 找不到，导致后面的参数 `a`/`b` 推导不出类型而连带报 `TS7006`）。以后只要函数参数标了 `readonly`，再也不用担心误调 `.push()` / `.splice()` / `.sort()` 酿成大祸！
5. **实验收尾**：把 `.sort` 改回 `.toSorted`，重跑 `typecheck` 恢复通过。

**改错实验 B：跳过 `find` 的 `undefined` 判空直接读属性**
1. 打开 `demos/L06-D02-array-pipeline-immutability/src/index.ts`，暂时删掉第 `35–38` 行（注释与整个 `if (found === undefined) { ... }` 分支），让函数暂时变成：
   ```ts
   function describeItemById(items: readonly OrderItem[], targetId: string): string {
     const found = items.find((item) => item.id === targetId);
     return `找到商品：${found.title}（¥${(found.priceCents / 100).toFixed(2)}）`;
   }
   ```
2. 重新运行 `typecheck`：
   ```powershell
   pnpm --filter @ts-expert/demo-l06-d02-array-pipeline-immutability run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(35,18): error TS18048: 'found' is possibly 'undefined'.
   src/index.ts(35,35): error TS18048: 'found' is possibly 'undefined'.
   ```
4. **人话翻译与底层启示**：`TS18048` 提醒你“`found` 有可能是 `undefined`”。如果硬跑这段代码去查 `ITEM-99`，运行时读取 `undefined.title` 就会当场 `TypeError` 崩溃——编译器再次把线上闪退拦在了发车之前！
5. **实验收尾**：恢复第 `35–38` 行的判空分支，重跑 `typecheck` 确认恢复通过。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么每次 `[...records, nextRecord]` 造新数组，不会把内存撑爆？

这是很多同学学到“不可变数据”时最自然的担忧：**“如果我的记账本有 10,000 条记录，每次新增 1 条都要 `[...records, nextRecord]` 造一个新数组，电脑岂不是要把 10,000 个对象全复制一遍，慢到卡死？”**

串联 `L04` 学过的栈/堆内存模型，答案其实非常巧妙——这在工程里叫做**浅层结构共享**：
- 数组 `[...records, nextRecord]` 在堆内存中确实新建了一个数组容器，但里面装的**不是 10,000 个完整对象的本体拷贝**，而只是 **10,000 把轻巧的内存地址钥匙（引用）**，外加第 10,001 把新账单钥匙！
- 因为每一条旧账单 `ExpenseRecord` 本身已经贴了全字段 `readonly` 封条（谁也不会去涂改旧账单内容），新旧两个数组**安全共享这 10,000 个只读账单对象本体**，完全不需要深拷贝！复制 1 万把钥匙在 V8 引擎里耗时不到 1 毫秒，既保住了旧快照绝对不被破坏，又极省内存。这也是后面 Phase 2 学习 React 状态更新（`L13`）能兼顾安全与性能的底层基石！

### 5.2 编译期 `readonly` 与运行时 `Object.freeze` 各自管哪一摊？

把这两者的关系做成一张速查对照表，面试和写架构文档都会反复用到：

| 对比维度 | `const` | `readonly` / `readonly T[]` | `Object.freeze()` |
| :--- | :--- | :--- | :--- |
| **生效阶段** | 编译期 + 运行时 | **仅编译期**（运行前被类型擦除） | **运行时**（真正在引擎内给对象加锁） |
| **保护范围** | 只锁变量标签不能重新赋值 | 锁住对象属性赋值与数组破坏性方法（浅层） | 锁住对象第一层属性的增删改（浅层） |
| **性能开销** | 零额外开销 | **零运行时开销** | 有轻微运行时开销 |
| **企业推荐策略** | 默认所有变量优先用 `const` | **所有函数入参、状态模型默认标 `readonly`** | 仅在对外部不可信 JS 代码或全局常量配置表需要运行时强锁时按需使用 |

### 5.3 TypeScript 是怎么把 `.push()` 和 `.sort()` 从 `readonly T[]` 上“变没”的？

你可能会好奇：JavaScript 运行时根本没有“只读数组”这种特殊数组，为什么在 TypeScript 里只要写上 `readonly number[]`，`.push()` 和 `.sort()` 就立刻报 `TS2339` 不存在了呢？

真相很朴素：在 TypeScript 内置的标准类型定义库里，普通可变数组和 `readonly` 数组对应着两份不同的“内置方法清单契约”——
- 普通数组 `number[]` 的契约包含全部方法（读取方法 + `.push()`/`.pop()`/`.splice()`/`.sort()` 等原地改写方法）；
- 只读数组 `readonly number[]` 的契约**故意删掉了所有原地改写方法**，只保留 `.filter()`、`.map()`、`.reduce()`、`.find()`、`.toSorted()`、`.join()` 等安全无副作用方法！
这就是为什么“小集合可安全赋给大集合”的 `L05` 集合思想在这里依然生效：你可以把一个普通 `number[]` 放心传给接收 `readonly number[]` 的函数（我承诺只读不改，权限更克制），但反过来不能把 `readonly number[]` 交给要求可变 `number[]` 的函数（对方可能会偷改你的数组）。

---

## 6. 实战项目集成（`projects/p1-cli-expense-tracker/`）

现在，我们把今天学到的全部本领正式装进实战项目 **P1：CLI 个人记账与预算分析引擎**，并兑现我们在 `L05` 留下的承诺——**为 `amountCents` 加上正整数运行时守卫，并实现记账增删查与按分类统计纯函数**！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p1-cli-expense-tracker/src/types/expense.ts` | 保留联合类型为 `type`，将对象模型升级为 `interface` + `readonly`；新增 `ALL_EXPENSE_CATEGORIES`、`ExpenseFilter`、`CategorySummary`、`CurrencyTotals`；完善 `formatAmount` 对负结余的展示 |
| `新增` | `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` | 实现 6 个无副作用记账核心纯函数：`findExpenseById`、`addExpense`、`removeExpenseById`、`queryExpenses`、`summarizeByCategory`、`calculateTotals` |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` | 串联调用 6 大纯函数，演示快照不可变性验证、多条件筛选、单条查找、不可变删除、按分类降序统计、收支结余与非法负数金额拦截 |
| `修改` | `projects/p1-cli-expense-tracker/README.md` | 更新项目进度说明至 `L06` |

### 关键实现步骤与代码解析

#### 第 1 步：升级不可变领域契约（`src/types/expense.ts`，完整 87 行）

先看前半段（第 1–63 行，类型契约定义）：

```ts
// projects/p1-cli-expense-tracker/src/types/expense.ts (第 1–63 行)
// 1. 字面量联合类型：仅 type 可表达联合白名单，interface 无法定义联合类型
export type TransactionKind = "expense" | "income";

export type ExpenseCategory =
  | "food"
  | "transport"
  | "housing"
  | "entertainment"
  | "study"
  | "other";

export type CurrencyCode = "CNY" | "USD";

// 所有合法分类的只读白名单数组，供按分类统计纯函数遍历使用
export const ALL_EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  "food",
  "transport",
  "housing",
  "entertainment",
  "study",
  "other",
];

// 2. 对象契约优先用 interface + readonly：通过 extends 组合出不可变完整账单
export interface RecordMeta {
  readonly id: string;
  readonly createdAt: string;
}

export interface ExpensePayload {
  readonly kind: TransactionKind;
  readonly category: ExpenseCategory;
  // 企业级财务习惯：用正整数“分”存金额（例如 3850 代表 38.50 元），避免小数二进制精度误差
  readonly amountCents: number;
  readonly currency: CurrencyCode;
  readonly note: string;
}

// 接口多重继承：完整账单同时具备 RecordMeta 与 ExpensePayload 的全部只读字段
export interface ExpenseRecord extends RecordMeta, ExpensePayload {}

// 查询筛选条件契约：全字段可选且只读，配合 exactOptionalPropertyTypes 防止显式传入 undefined
export interface ExpenseFilter {
  readonly kind?: TransactionKind;
  readonly category?: ExpenseCategory;
  readonly currency?: CurrencyCode;
  readonly keyword?: string;
}

// 按分类统计的只读聚合结果契约
export interface CategorySummary {
  readonly category: ExpenseCategory;
  readonly count: number;
  readonly totalCents: number;
}

// 单币种收支结余汇总契约
export interface CurrencyTotals {
  readonly currency: CurrencyCode;
  readonly totalIncomeCents: number;
  readonly totalExpenseCents: number;
  readonly netBalanceCents: number;
}
```

再看后半段（第 65–87 行，工具函数）：

```ts
// projects/p1-cli-expense-tracker/src/types/expense.ts (第 65–87 行)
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

// 4. 根据币种字面量联合格式化金额展示（支持正负结余）
export function formatAmount(amountCents: number, currency: CurrencyCode): string {
  const majorUnits = (Math.abs(amountCents) / 100).toFixed(2);
  let symbol = "$";
  if (currency === "CNY") {
    symbol = "¥";
  }
  if (amountCents < 0) {
    return `-${symbol}${majorUnits}`;
  }
  return `${symbol}${majorUnits}`;
}
```

- **设计意图拆解**：
  - `TransactionKind`、`ExpenseCategory`、`CurrencyCode` 保持 `type`（因为 `interface` 无法写字面量联合）；
  - `RecordMeta`、`ExpensePayload`、`ExpenseRecord` 全部升级为全字段 `readonly` 的 `interface`，任何代码再也无法原地篡改一条已入账的记录；
  - `formatAmount` 用 `Math.abs(amountCents)` 取绝对值再前置负号，当未来出现支出大于收入的负结余时，会优雅展示 `-¥50.00`，不会拼出难看的 `¥-50.00`！

#### 第 2 步：新增记账核心纯函数服务（`src/services/expense-ledger.ts`，完整 157 行）

我们在 `projects/p1-cli-expense-tracker/src/services/` 下新建 `expense-ledger.ts`，专门承载纯业务逻辑，与 CLI 打印入口完全分开、互不牵扯（工程上常叫“解耦”）。按 3 段完整拆解：

**片段 A（第 1–70 行）：查找、不可变新增（含入参守卫）与不可变删除**

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 1–70 行)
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
 * 不可变新增账单纯函数：校验入参合法性后返回全新数组，绝不修改传入的 records
 */
export function addExpense(
  records: readonly ExpenseRecord[],
  payload: ExpensePayload,
  meta: RecordMeta,
): readonly ExpenseRecord[] {
  const trimmedId = meta.id.trim();
  const trimmedDate = meta.createdAt.trim();

  if (trimmedId === "") {
    throw new Error("账单编号（id）不能为空");
  }
  if (trimmedDate === "") {
    throw new Error("记账日期（createdAt）不能为空");
  }
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) {
    throw new Error(
      `金额（amountCents）必须为正整数“分”，当前收到：${payload.amountCents}`,
    );
  }
  if (findExpenseById(records, trimmedId) !== undefined) {
    throw new Error(`账单编号重复，已存在 id=${trimmedId}`);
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

  return [...records, nextRecord];
}

/**
 * 不可变删除账单纯函数：使用 filter 返回剔除目标 id 后的新数组
 */
export function removeExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): readonly ExpenseRecord[] {
  return records.filter((record) => record.id !== id);
}
```

- **第 34–47 行**：`addExpense` 守住了 4 道运行时防线：空 `id`、空日期、非正整数 `amountCents`（拦截负数、0、小数和 `NaN`；若在超大额金融清算场景下，企业还会进一步用 `Number.isSafeInteger` 防止超出 JS 安全整数上限）、重复 `id`，一旦违规立刻 `throw new Error(...)` 拒绝入账！
- **第 59 & 69 行**：新增用 `[...records, nextRecord]`，删除用 `records.filter((record) => record.id !== id)`，两个操作都返回**全新只读数组**，传入的原账本 `records` 丝毫不受影响。

**片段 B（第 72–102 行）：多条件可选筛选纯函数 `queryExpenses`**

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 72–102 行)
/**
 * 按可选多条件筛选账单（默认参数 filter = {}，不传筛选条件时返回全部浅副本）
 */
export function queryExpenses(
  records: readonly ExpenseRecord[],
  filter: ExpenseFilter = {},
): readonly ExpenseRecord[] {
  let normalizedKeyword = "";
  if (filter.keyword !== undefined) {
    normalizedKeyword = filter.keyword.trim().toLowerCase();
  }

  return records.filter((record) => {
    if (filter.kind !== undefined && record.kind !== filter.kind) {
      return false;
    }
    if (filter.category !== undefined && record.category !== filter.category) {
      return false;
    }
    if (filter.currency !== undefined && record.currency !== filter.currency) {
      return false;
    }
    if (
      normalizedKeyword !== "" &&
      !record.note.toLowerCase().includes(normalizedKeyword)
    ) {
      return false;
    }
    return true;
  });
}
```

- **第 77 行**：利用默认参数 `filter: ExpenseFilter = {}`，调用者既可以写 `queryExpenses(records, { category: "food" })`，也可以直接写 `queryExpenses(records)` 不传筛选对象！
- **第 84–101 行**：这种写法叫**“早退过滤模式”**——只要任何一个提供了的筛选条件不满足就立刻 `return false` 淘汰，全部过关才 `return true` 保留，逻辑清清楚楚，避免多层 `if` 套娃。

**片段 C（第 104–157 行）：按分类降序统计与收支结余汇总纯函数**

```ts
// projects/p1-cli-expense-tracker/src/services/expense-ledger.ts (第 104–157 行)
/**
 * 按分类汇总指定币种与收支方向的金额，并按总金额从高到低返回新数组
 */
export function summarizeByCategory(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
  kind: TransactionKind = "expense",
): readonly CategorySummary[] {
  const matchedRecords = records.filter(
    (record) => record.currency === currency && record.kind === kind,
  );

  return ALL_EXPENSE_CATEGORIES.map((category): CategorySummary => {
    const categoryRecords = matchedRecords.filter(
      (record) => record.category === category,
    );
    const totalCents = categoryRecords.reduce(
      (sum, record) => sum + record.amountCents,
      0,
    );
    return {
      category,
      count: categoryRecords.length,
      totalCents,
    };
  })
    .filter((summary) => summary.count > 0)
    .toSorted((a, b) => b.totalCents - a.totalCents);
}

/**
 * 计算指定币种的总收入、总支出与净结余
 */
export function calculateTotals(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): CurrencyTotals {
  const currencyRecords = records.filter((record) => record.currency === currency);

  const totalIncomeCents = currencyRecords
    .filter((record) => record.kind === "income")
    .reduce((sum, record) => sum + record.amountCents, 0);

  const totalExpenseCents = currencyRecords
    .filter((record) => record.kind === "expense")
    .reduce((sum, record) => sum + record.amountCents, 0);

  return {
    currency,
    totalIncomeCents,
    totalExpenseCents,
    netBalanceCents: totalIncomeCents - totalExpenseCents,
  };
}
```

- **第 112–131 行**：`summarizeByCategory` 把我们今天学的声明式流水线串成了一条丝滑的链条：
  1. 先用 `filter`（第 112–114 行）选出目标币种与收支方向（默认 `"expense"` 支出）的账单；
  2. 用 `ALL_EXPENSE_CATEGORIES.map(...)`（第 116–129 行）遍历每个合法分类，计算该分类的笔数与 `reduce` 累加金额；
  3. 用 `.filter((summary) => summary.count > 0)`（第 130 行）剔除 0 笔消费的空分类；
  4. 最后用 `.toSorted((a, b) => b.totalCents - a.totalCents)`（第 131 行）按总金额从高到低排序产出全新报表数组！
- **第 137–157 行**：`calculateTotals` 先用 `filter` 锁定指定币种的记录，再分别对 `"income"` 与 `"expense"` 执行 `filter` + `reduce(..., 0)` 算出总收入与总支出，最后用 `totalIncomeCents - totalExpenseCents` 返回不可变的 `CurrencyTotals` 结余对象。

#### 第 3 步：更新 CLI 演示入口（`src/index.ts`，完整 145 行）

我们按两段完整对照 `projects/p1-cli-expense-tracker/src/index.ts`：

**片段 A（第 1–91 行）：导入纯函数、构建快照 `ledgerV1` 与 `ledgerV2`**

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 1–91 行)
import type { ExpenseRecord } from "./types/expense.js";
import { formatAmount, normalizeRawNote } from "./types/expense.js";
import {
  addExpense,
  calculateTotals,
  findExpenseById,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./services/expense-ledger.js";

function printRecords(title: string, records: readonly ExpenseRecord[]): void {
  console.log(title);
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

// 1. 构建初始不可变账本快照（空数组起步，通过纯函数逐步追加）
const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawNote2: unknown = null;

let ledgerV1: readonly ExpenseRecord[] = [];
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "expense",
    category: "food",
    amountCents: 3850,
    currency: "CNY",
    note: normalizeRawNote(rawNote1),
  },
  { id: "REC-001", createdAt: "2026-12-12" },
);
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "expense",
    category: "study",
    amountCents: 1990,
    currency: "USD",
    note: normalizeRawNote(rawNote2),
  },
  { id: "REC-002", createdAt: "2026-12-12" },
);
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "income",
    category: "other",
    amountCents: 50000,
    currency: "CNY",
    note: "周末技术分享稿费",
  },
  { id: "REC-003", createdAt: "2026-12-12" },
);

// 2. 基于 ledgerV1 不可变新增两笔人民币支出，得到 ledgerV2（验证 ledgerV1 未被修改）
const ledgerV2 = addExpense(
  addExpense(
    ledgerV1,
    {
      kind: "expense",
      category: "food",
      amountCents: 6150,
      currency: "CNY",
      note: "晚间牛肉面聚餐",
    },
    { id: "REC-004", createdAt: "2026-12-12" },
  ),
  {
    kind: "expense",
    category: "transport",
    amountCents: 2400,
    currency: "CNY",
    note: "地铁通勤充值",
  },
  { id: "REC-005", createdAt: "2026-12-12" },
);

console.log("=== P1 CLI 个人记账与预算分析引擎（L06 不可变纯函数核心服务） ===");
console.log(`快照验证：ledgerV1 条数=${ledgerV1.length}，ledgerV2 条数=${ledgerV2.length}（旧快照完好无损）`);
```

**片段 B（第 92–145 行）：多条件筛选、单条查找、不可变删除、分类统计与非法金额拦截**

```ts
// projects/p1-cli-expense-tracker/src/index.ts (第 92–145 行)
// 3. 查询与筛选演示（省略未使用的可选筛选键，完全符合 exactOptionalPropertyTypes）
const cnyFoodExpenses = queryExpenses(ledgerV2, {
  kind: "expense",
  category: "food",
  currency: "CNY",
});
printRecords("\n--- 筛选结果：人民币（CNY）餐饮支出 ---", cnyFoodExpenses);

const foundRecord = findExpenseById(ledgerV2, "REC-004");
if (foundRecord !== undefined) {
  console.log(
    `单条精确查找 REC-004：${foundRecord.note}（${formatAmount(foundRecord.amountCents, foundRecord.currency)}）`,
  );
}

// 4. 不可变删除演示：删除 REC-005 得到 ledgerV3，验证 ledgerV2 仍保持 5 条
const ledgerV3 = removeExpenseById(ledgerV2, "REC-005");
console.log(
  `\n删除验证：删除 REC-005 后 ledgerV3 条数=${ledgerV3.length}，而原 ledgerV2 仍为 ${ledgerV2.length} 条`,
);

// 5. 按分类统计与币种收支结余汇总（使用 ledgerV2 全部 5 条记录）
console.log("\n--- 人民币（CNY）支出按分类降序统计 ---");
const cnySummaries = summarizeByCategory(ledgerV2, "CNY");
for (const item of cnySummaries) {
  console.log(
    `  分类 ${item.category} | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, "CNY")}`,
  );
}

const cnyTotals = calculateTotals(ledgerV2, "CNY");
console.log(
  `人民币收支总览：收入 ${formatAmount(cnyTotals.totalIncomeCents, "CNY")} | 支出 ${formatAmount(cnyTotals.totalExpenseCents, "CNY")} | 净结余 ${formatAmount(cnyTotals.netBalanceCents, "CNY")}`,
);

// 6. 运行时非法金额校验演示（负数将被 addExpense 主动拦截）
console.log("\n--- 运行时入参守卫验证 ---");
try {
  addExpense(
    ledgerV2,
    {
      kind: "expense",
      category: "other",
      amountCents: -500,
      currency: "CNY",
      note: "测试负数金额",
    },
    { id: "REC-BAD", createdAt: "2026-12-12" },
  );
} catch (error) {
  if (error instanceof Error) {
    console.log("成功拦截非法入参:", error.message);
  }
}
```

### 项目级验收命令与真实输出

在仓库根目录依次执行以下命令：

```powershell
# 1. 验收 P1 严格类型检查与运行输出
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start

# 2. 验收 L06 两个最小化 Demo 与全仓库回归健康度
pnpm run verify:lesson -- L06
pnpm run verify:all
```

运行 `p1-cli-expense-tracker` 的 `start` 脚本后，你的终端应输出与下面完全一致的结果：

```text
=== P1 CLI 个人记账与预算分析引擎（L06 不可变纯函数核心服务） ===
快照验证：ledgerV1 条数=3，ledgerV2 条数=5（旧快照完好无损）

--- 筛选结果：人民币（CNY）餐饮支出 ---
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
单条精确查找 REC-004：晚间牛肉面聚餐（¥61.50）

删除验证：删除 REC-005 后 ledgerV3 条数=4，而原 ledgerV2 仍为 5 条

--- 人民币（CNY）支出按分类降序统计 ---
  分类 food | 笔数：2 | 合计：¥100.00
  分类 transport | 笔数：1 | 合计：¥24.00
人民币收支总览：收入 ¥500.00 | 支出 ¥124.00 | 净结余 ¥376.00

--- 运行时入参守卫验证 ---
成功拦截非法入参: 金额（amountCents）必须为正整数“分”，当前收到：-500
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：给 `ExpenseFilter` 传 `{ category: "food", keyword: undefined }` 时报错 `TS2375: ... with 'exactOptionalPropertyTypes: true'`？
- **根因解析**：本仓库启用了 `exactOptionalPropertyTypes: true`，`keyword?: string` 只允许“不写 `keyword` 这个键”或“写一个 `string` 值”，**不允许显式把 `undefined` 写出来**，以防合并对象时把默认值覆写成 `undefined`。
- **一步步修复法**：
  1. 推荐做法：直接省略不需要的筛选键，只写 `{ category: "food" }`；
  2. 如果值来自一个可能为 `undefined` 的变量 `rawKeyword`，不要直接塞进字面量，而是先判断 `if (rawKeyword !== undefined)` 再决定是否带上该属性；
  3. 仅当业务明确需要接受显式 `undefined` 时，才在接口里显式标注 `readonly keyword?: string | undefined;`。

### Q2：函数参数写成 `records: readonly ExpenseRecord[]` 后，调用 `.push()` 或 `.sort()` 报错 `TS2339: Property 'push'/'sort' does not exist on type 'readonly ExpenseRecord[]'.`？
- **根因解析**：这不是数组坏了，而是 `readonly` 契约成功生效了！TypeScript 故意从只读数组契约中移除了 `.push()`、`.pop()`、`.splice()`、`.sort()`、`.reverse()` 等会原地破坏调用方数组的方法。
- **一步步修复法**：
  1. 追加元素：用 `[...records, newRecord]` 替代 `records.push(newRecord)`；
  2. 删除元素：用 `records.filter((r) => r.id !== targetId)` 替代 `records.splice(...)`；
  3. 排序展示：用 ES2023 非破坏性方法 `records.toSorted(...)` 替代 `records.sort(...)`；
  4. **切忌**为了图省事把参数上的 `readonly` 删掉！

### Q3：写完 `.map((item) => { item.title })` 后，发现结果全是一堆 `undefined` 或报类型错误？
- **根因解析**：这是箭头函数最经典的“花括号吞返回值”大坑！省略花括号时 `(item) => item.title` 会自动返回表达式的值；一旦在箭头右边加上了 `{ ... }`，TypeScript/JavaScript 就把它当成多行代码块，如果不手写 `return`，函数默认返回 `undefined`！
- **一步步修复法**：
  1. 单行表达式直接省略花括号：`items.map((item) => item.title)`；
  2. 如果要直接返回一个对象字面量，请用小括号把对象包起来：`items.map((item) => ({ id: item.id }))`（否则 `{}` 会被误认成函数体花括号）；
  3. 多行逻辑请老老实实写上 `return`。

### Q4：写 `records.reduce((sum, item) => sum + item.amountCents)` 时报错，或对空数组调用 `reduce` 直接抛运行时 `TypeError`？
- **根因解析**：你漏写了 `reduce` 的第 2 个参数——**初始值 `0`**！不传初始值时，`reduce` 会强行把数组的第 1 项（一个 `ExpenseRecord` 对象！）当成累加器 `sum`，导致对象加数字编译报错；而且如果遇到空数组 `[]`，不传初始值在运行时会直接抛出 `TypeError: Reduce of empty array with no initial value`。
- **一步步修复法**：
  1. 写数值求和 `reduce` 时，形成肌肉记忆：**永远在逗号后面显式补上初始值 `0`**，写作 `records.reduce((sum, item) => sum + item.amountCents, 0)`；
  2. 空数组传了初始值 `0` 后，会直接安静安全地返回 `0`，彻底消灭空账本崩溃隐患。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：关于 `interface`、`type` 与 `exactOptionalPropertyTypes`，以下哪种说法是**正确**的？
- A. `interface` 也可以用来定义联合类型，例如 `interface Status = "paid" | "pending"`。
- B. 开启 `exactOptionalPropertyTypes: true` 后，读取一个被省略的可选属性 `filter.keyword` 时会直接抛出运行时错误。
- C. 对象字段契约推荐优先用 `interface` + `extends`，而联合、字面量与函数类型签名必须用 `type`；在开启 `exactOptionalPropertyTypes` 时，省略可选键是合法的，但显式传入 `{ keyword: undefined }` 会触发 `TS2375` 编译拦截。
- D. 只要给变量用了 `const`，它指向的对象和数组就彻底不可变了，不需要再写 `readonly`。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**C**
- **原理解析**：
  - A 错：`interface` 专门用于描述对象等结构契约，无法表达联合类型 `|`，强行写会触发语法错误；
  - B 错：`exactOptionalPropertyTypes` 是编译期检查规则，控制的是“能否给可选属性显式赋值 `undefined`”，在运行时读取不存在的可选属性依然安全返回 `undefined`；
  - D 错：`const` 只锁变量绑定，不锁堆内存里的对象属性与数组元素，必须配合 `readonly` / `readonly T[]` 才能在编译期拦截原地修改。

</details>

**题 2**：为什么说 `readonly` 与 `Object.freeze()` 都是“浅层”的？如果一个对象接口里包含嵌套数组，该怎么在编译期彻底锁住它？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - 因为它们都**只锁住对象的第一层属性**，不会自动递归锁定嵌套在里面的子对象或子数组。
  - 例如 `interface Box { readonly tags: string[]; }` 只禁止 `box.tags = []` 重新换绑，但依然放行 `box.tags.push("x")` 原地修改数组内容。
  - 在编译期彻底锁住的方法是**逐层显式标上 `readonly`**：写成 `interface Box { readonly tags: readonly string[]; }`（到 `L09` 我们还会学能自动逐层加锁的高级工具类型 `DeepReadonly`）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段统计高额消费的代码里藏着 **2 处典型缺陷**，请先不运行，凭直觉找出它们在哪一行、会引发什么问题，并写出修复版本：

```ts
interface Bill {
  readonly title: string;
  readonly amountCents: number;
}

function getTopBillTitles(bills: Bill[]): string[] {
  const sorted = bills.sort((a, b) => b.amountCents - a.amountCents);
  return sorted.map((bill) => {
    bill.title;
  });
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **参数未加 `readonly` 且误用了原地 `.sort()`（第 6–7 行）**：`bills.sort(...)` 会**原地篡改调用方传入的 `bills` 原数组顺序**，造成“隔山打牛”副作用！
  2. **箭头函数加了 `{}` 却漏写了 `return`（第 8–10 行）**：`sorted.map((bill) => { bill.title; })` 没有返回值，导致 `.map(...)` 推导为 `void[]`（运行时全是 `undefined`），直接与声明的返回类型 `string[]` 冲突报 `TS2322`！
- **推荐修复写法**：
```ts
interface Bill {
  readonly title: string;
  readonly amountCents: number;
}

function getTopBillTitles(bills: readonly Bill[]): readonly string[] {
  return bills
    .toSorted((a, b) => b.amountCents - a.amountCents)
    .map((bill) => bill.title);
}
```

</details>

**题 4**：阅读下面基于 P1 `expense-ledger.ts` 纯函数的调用片段，请直接口算推断最后 3 行 `console.log` 分别输出多少：

```ts
const s0: readonly ExpenseRecord[] = [];
const s1 = addExpense(
  s0,
  { kind: "expense", category: "food", amountCents: 2000, currency: "CNY", note: "早餐" },
  { id: "R1", createdAt: "2026-12-12" },
);
const s2 = addExpense(
  s1,
  { kind: "expense", category: "study", amountCents: 5000, currency: "CNY", note: "买书" },
  { id: "R2", createdAt: "2026-12-12" },
);
const s3 = removeExpenseById(s2, "R1");

console.log(s0.length);
console.log(s1.length);
console.log(s2.length, s3.length);
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：依次输出 `0`、`1`、`2 1`。
- **原理解析**：`addExpense` 与 `removeExpenseById` 都是严格零副作用的不可变纯函数——每次调用都会产出全新数组快照，旧快照 `s0`、`s1`、`s2` 各自保持当时的完整状态，绝不会相互污染！

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在心里设计并在本地尝试实现一个新纯函数 `findLargestExpense`，把它加到你的练习副本或临时加到 `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` 中验证：
- **函数签名要求**：
  `export function findLargestExpense(records: readonly ExpenseRecord[], currency: CurrencyCode): ExpenseRecord | undefined`
- **业务规则**：
  1. 只统计 `record.currency === currency` **且** `record.kind === "expense"` 的支出记录（忽略收入与其他币种）；
  2. 如果没有任何匹配的支出记录，安全返回 `undefined`；
  3. 如果存在匹配支出，返回 `amountCents` 最大的那一条 `ExpenseRecord`；
  4. **绝对禁止修改传入的 `records` 原数组**，且通过 `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` 检查（验完若不想改动仓库进度可还原或保留供自己复习）。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. **共同第 1 步**：先用 `.filter()` 筛出目标币种的支出记录，避免把收入或其他币种混入比较；
  2. **方式一（排序取首项）**：用 `.toSorted((a, b) => b.amountCents - a.amountCents)` 按金额从大到小排好序，再按索引取第 0 项 `sortedExpenses[0]`（在 JavaScript/TypeScript 中，数组下标索引从 `0` 开始，第 `0` 项就是第 1 条；由于本仓库在 `tsconfig.base.json` 开启了**索引越界安全检查（`noUncheckedIndexedAccess: true`）**，编译器规定用 `[0]` 按下标取值的结果类型天然是 `ExpenseRecord | undefined`，空数组时会安全得到 `undefined`，正好与函数返回类型完美对齐！）；
  3. **方式二（一轮 `reduce` 打擂台，不排序）**：先用 `const first = expenses[0];` 取出第 1 条；若 `first === undefined` 说明没有支出记录，直接 `return undefined`；否则把 `first` 作为初始擂主传给 `reduce`，只从头到尾遍历一轮就能挑出最大账单，全程无需泛型语法！
- **参考实现（方式一：`filter` + `toSorted`，简洁直观）**：
```ts
export function findLargestExpense(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): ExpenseRecord | undefined {
  const sortedExpenses = records
    .filter((record) => record.currency === currency && record.kind === "expense")
    .toSorted((a, b) => b.amountCents - a.amountCents);

  return sortedExpenses[0];
}
```
- **参考实现（方式二：`filter` + `reduce`，只遍历一轮、不用排序）**：
```ts
export function findLargestExpense(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): ExpenseRecord | undefined {
  const expenses = records.filter(
    (record) => record.currency === currency && record.kind === "expense",
  );

  const first = expenses[0];
  if (first === undefined) {
    return undefined;
  }

  return expenses.reduce((largest, current) => {
    if (current.amountCents > largest.amountCents) {
      return current;
    }
    return largest;
  }, first);
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **`interface` 管对象契约，`type` 管联合、字面量与函数签名**：对象组合优先 `interface C extends A, B {}`，多选白名单只能用 `type`。
2. **严格可选属性不等于能传 `undefined`**：开启 `exactOptionalPropertyTypes` 后，想保留默认值请**省略该键**，绝不画蛇添足写 `key: undefined`。
3. **`readonly` 是消灭“隔山打牛”的编译期护盾**：函数入参对象与数组默认加 `readonly` / `readonly T[]`，遇到嵌套数组要内外双层都上锁；记住它仅在编译期生效、运行时会被擦除。
4. **用声明式流水线替代原地破坏**：告别 `.push()` / `.splice()` / `.sort()`，熟练使用 `[...arr, item]`、`filter`、`map`、`reduce`（必带初始值）、`find`（必判 `undefined`）与 ES2023 `.toSorted()`。
5. **纯函数天然好调试、好测试**：相同输入永远给出相同输出且零副作用，这也是 P1 后续编写自动化单元测试（`L11`）和 React 状态管理（`L13`）的根基。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 接口与接口继承（`interface` / `extends`） | 定义对象结构契约的蓝图语法，支持用 `extends` 叠加扩展已有接口字段 |
| 箭头函数（Arrow Function, `=>`） | `(参数) => 表达式` 的简洁函数写法；写了 `{}` 就必须显式写 `return` |
| 函数类型签名（Function Type Signature） | `(参数: 类型) => 返回类型`，用来规定函数的入参与出参规格 |
| 回调函数（Callback Function） | 作为参数传给另一个函数、由对方按需代为调用的“操作卡片”函数 |
| 可选 `?` 与默认参数 `=` | `?` 表示可省略不传；`= 默认值` 表示未传时自动采用兜底值 |
| 精确可选属性检查（`exactOptionalPropertyTypes`） | 严格区分“省略该键”与“显式赋 `undefined`”，防止展开合并覆盖默认值 |
| 纯函数（Pure Function） | 相同输入必得相同输出、且绝不偷偷修改入参或外部状态的零副作用函数 |
| 不可变数据（Immutability） | 不原地涂改旧对象/旧数组，而是基于旧快照生成全新副本的更新思维 |
| 只读修饰符（`readonly` / `readonly T[]`） | 编译期保护锁，禁止属性重赋值与数组 `.push()`/`.sort()` 等原地改写（默认浅层） |
| 运行时浅冻结（`Object.freeze` / `Object.isFrozen`） | JS 内置运行时锁定对象第一层属性的方法，ESM 严格模式下强改抛 `TypeError` |
| 数组高阶方法（`filter`/`map`/`reduce`/`find`/`toSorted`） | 接收回调、无副作用完成筛选/转换/汇总/查找/安全排序的数组流水线工具 |
| 声明式与命令式编程（Declarative vs Imperative） | 命令式手写循环步骤；声明式直接表达“筛→转→算”目标流水线 |
| JavaScript 2023 标准（`ES2023`） | JavaScript 2023 年发布的官方语言标准版本，原生提供 `.toSorted()` 等非破坏性数组新方法 |
| 索引越界安全检查（`noUncheckedIndexedAccess`） | TS 严格选项：按数组下标（从 `0` 开始）如 `arr[0]` 取值时，类型自动带上 `\| undefined` 防越界崩溃 |

### 本课 AI 辅助学习/开发守则（阶段一：新手期 · 严防 AI 偷偷写出原地修改副作用）

新手期让 AI 写数组处理或统计逻辑时，AI **极容易顺手写出 `records.push(...)`、`records.sort(...)` 或直接改写 `record.note = ...`**，而且还会顺手把参数里的 `readonly` 删掉来“消除报错”！请牢记本课人机协作红绿灯：

- **推荐这样用 AI（绿灯行为）**：
  - 自己先动手写完一个纯函数（例如拓展题里的 `findLargestExpense`），再把代码发给 AI 当你的“挑剔审查官”，复制下面这条提示词：
    > “我正在学习 TypeScript（Phase 1 第 6 课：对象契约与不可变数据）。下面是我自己写的纯函数：`[贴出你的函数]`。请**不要直接帮我重写完整答案**，而是逐行检查：① 我有没有不小心原地修改传入的对象或数组（例如误用 `.sort()`/`.push()`）；② 在 `strict` + `exactOptionalPropertyTypes: true` 下有没有潜在类型报错；③ 如果存在副作用或简化空间，请只给我 1–2 条改进线索。”
  - 遇到 `TS2375` 或 `TS2540` 看不懂时，粘贴完整报错请 AI 用生活例子解释根因。
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接把 P1 的 `expense-ledger.ts` 需求整段丢给 AI 生成后不看原理解析直接复制粘贴；
  - ❌ 看到 AI 为了让 `.sort()`/`.push()` 通过检查而把参数上的 `readonly` 偷偷删掉时，不加质疑地照单全收。

### 下节预告
今天我们的 P1 `addExpense` 已经能用 `throw new Error(...)` 拦住负数金额和重复编号，但你有没有发现一个隐蔽的工程痛点——**看 `addExpense` 的函数签名 `(...): readonly ExpenseRecord[]`，调用者根本看不出它可能会抛出异常！万一调用者忘了写 `try...catch`，程序就会在运行期直接崩溃。**

下一课 **`L07`：可辨识联合与类型收窄：把非法状态消灭在编译期**，我们将用 TypeScript 著名的**可辨识联合（Discriminated Unions）**与 **`never` 穷尽性检查**，为 P1 装上企业级 `Result<T, E>` 统一结果模型和 CLI 命令分发器，让“可能失败”明明白白写在类型签名里，少写一个分支直接编译报错！我们下节课见！
