# Step 1 单课深度分析文档：`L06` - 函数、对象契约与“不可变数据”思维

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L06` / `lessons/phase-01-ts-core/L06-functions-contracts-and-immutability/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★☆☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker` |
| **前序依赖课程** | `L02`（函数参数/返回值、对象与属性、`type` 别名、编译期类型擦除）；`L03`（数组与 `for...of`、`if...else`、`throw new Error(...)`）；`L04`（栈/堆内存、对象引用“隔山打牛”副作用、`const` 不锁定对象内部、展开运算符 `...` 与浅深拷贝）；`L05`（字面量联合、交叉类型 `&`、结构化类型系统、`export`/`import type`/`NodeNext` `.js` 后缀、P1 `src/types/expense.ts` 基础类型） |
| **本课明确不讲（Scope Out）** | 可辨识联合与 `Result<T, E>` 统一结果模型、`never` 穷尽检查（`L07` 专讲）；泛型 `<T>` 与 `Readonly<T>` / `Partial<T>` / `Pick<T, K>` / `Record<K, V>` 工具类型（`L08` 专讲，本课严格不偷渡泛型语法）；递归深只读 `DeepReadonly<T>`（`L09` 专讲）；`async/await` 与 `Zod` 运行时 Schema 校验（`L10` 专讲）；Vitest 自动化单元测试套件（`L11` 专讲）；面向对象 `class` 与函数重载（`L11`/`L25` 按需展开） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能做出清晰的类型定义选型**：在写业务模型时，说清 `interface` 与 `type` 的核心差异，并按团队规范用 `interface` + `extends` 组合对象契约、用 `type` 定义联合/字面量/函数类型别名。
2. **能驾驭可选字段与严格配置**：解释 `exactOptionalPropertyTypes` 为何把“省略属性”与“显式赋值 `undefined`”区分开来，并能看懂和修复由此触发的 TS 编译报错。
3. **能用 `readonly` 阻断“隔山打牛”副作用**：给对象属性和数组参数加上 `readonly` / `readonly T[]` 锁，说清编译期浅只读与运行时 `Object.freeze` 的边界，并用展开运算符 `[...arr, item]` 等不可变写法产出新数据。
4. **能用声明式数组流水线落地 P1 核心业务**：熟练编写箭头函数回调，使用 `filter`、`map`、`reduce`、`find` 和 `toSorted` 在 `projects/p1-cli-expense-tracker` 中实现无副作用的记账增删查与按分类统计纯函数，且全部通过 `tsc --noEmit` 与真实运行验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：对象与函数契约<br/>interface vs type / 箭头函数 / 可选与默认参数"]
  K2["核心点 2：严格可选属性边界<br/>exactOptionalPropertyTypes 防 undefined 覆写"]
  K3["核心点 3：不可变数据与 readonly 锁<br/>纯函数 / readonly 属性与数组 / 编译期浅只读真相"]
  K4["核心点 4：无副作用数组高阶流水线<br/>filter / map / reduce / find / toSorted"]
  P1["实战落地：P1 记账核心纯函数服务<br/>增删查 + 金额正整数校验 + 按分类统计"]

  K1 --> K2 --> K3 --> K4 --> P1
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | `interface` vs `type` 选型、箭头函数、可选/默认参数与函数类型契约 | `L2 抽象模型` | 合同模板 vs 通用标签类比 + 选型决策对照表 | 是（融入 `D01`） |
| 2 | 可选属性 `?` 与 `exactOptionalPropertyTypes` 严格边界 | `L3 反直觉陷阱` | “不填表项” vs “写上空字盖掉默认值”类比 + `D01` 改错实验 | 是（`D01`） |
| 3 | 纯函数、不可变数据思维、`readonly`（对象/数组）及浅只读 vs `Object.freeze` | `L3 反直觉陷阱` | “只读展示柜/影印修改”类比 + Mermaid 内存快照对比图 + `D01` 改错实验 | 是（`D01`） |
| 4 | 无副作用数组高阶方法（`filter`/`map`/`reduce`/`find`/`toSorted`）与回调心智 | `L2 抽象模型` / `L3 反直觉陷阱` | 工厂流水线三工位类比 + Mermaid 数据流图 + `D02` 正反对比与改错实验 | 是（`D02`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：分不清 `interface` 和 `type`，要么到处纠结要么混着乱用
- **错误直觉**：觉得 `interface` 和 `type` 都能写 `{ id: string; name: string }`，所以“肯定有一个是旧语法、另一个是新语法”，或者以为 `interface` 也能定义联合类型（如 `interface Kind = "expense" | "income"`）。
- **高频卡壳场景**：尝试用 `interface` 写字面量联合时触发语法报错；或者看到 `L05` 用 `type A & B`、`L06` 用 `interface C extends A, B` 时疑惑到底该听哪一套。
- **生活化类比**：把 `interface` 想成**“标准纸质合同模板”**——专门用来规定对象有哪些条款字段，支持通过 `extends` 直接在旧合同上“续签附加条款”；把 `type` 想成**“万能贴纸标签”**——既能给合同起别名，也能给多选白名单（联合 `|`）、单个固定暗号（字面量）甚至函数规格贴名字。
- **类比边界提醒**：在 TypeScript 内部，当两者都只描述普通对象结构时，它们遵循相同的结构化类型检查规则（满足结构即可互赋）；主要工程差异在于 `interface` 不能表达联合/原始字面量且支持同名声明合并（初学者应避免利用同名合并搞隐式魔法），企业常见规范是“对象形状优先 `interface`，联合/交叉/函数/派生用 `type`”。

### 盲区 2：以为可选属性 `note?: string` 等价于可以显式传 `{ note: undefined }`
- **错误直觉**：看到字段后面带 `?`，觉得“反正直觉上不写的时候读出来也是 `undefined`，那我手动写 `note: undefined` 肯定一模一样吧”。
- **高频卡壳场景**：在本仓库（已开启 `"exactOptionalPropertyTypes": true`）中，写 `{ category: "food", keyword: undefined }` 传给 `ExpenseFilter` 时，突然遭遇 `TS2375` / `TS2322` 红色报错（提示开启了 `exactOptionalPropertyTypes`），完全看不懂为什么 `undefined` 不让传。
- **生活化类比**：去酒店前台办入住时，表格里“是否需要婴儿床”是选填项。**不写这一栏**（省略键）等于“按默认规则办，别动原本配置”；而**工整地在格子里写上“无/清空”**（显式写 `key: undefined`），如果后面做 `{ ...默认配置, ...用户提交 }` 合并时，这个显式 `undefined` 就会把好好的默认配置活生生覆盖抹掉！
- **类比边界提醒**：如果代码中读取一个被省略的可选属性（如 `filter.keyword`），在 JS 运行时读到的值仍然是 `undefined`；`exactOptionalPropertyTypes` 区分的是**对象字面量上到底存不存在这个属性键（`"keyword" in obj` 的真假）**，而不是改变读取结果的值。

### 盲区 3：以为给变量加了 `const`，或者给对象外层加了 `readonly`，数据就绝对不会被篡改
- **错误直觉**：① 刚学完 `L04` 仍习惯性以为 `const list = [...]` 能防修改；② 学完 `readonly` 后以为给外层对象加了 `readonly`，里面嵌套的子对象或子数组也会自动上锁；③ 以为 `readonly` 会在运行时也像防盗门一样拦住外部脏 JS 代码修改。
- **高频卡壳场景**：在函数里试图对 `readonly ExpenseRecord[]` 调用 `.push()` 或 `.sort()` 时报错 `TS2339: Property 'push' does not exist on type 'readonly ExpenseRecord[]'`，误以为“数组坏了”；或者修改 `readonly` 对象里的嵌套数组 `profile.tags.push("vip")` 时编译器没拦截，疑惑 `readonly` 为啥失效。
- **生活化类比**：`readonly` 像是贴在仓库玻璃柜门上的**“仅限查阅，禁止涂改”安检封条**——编译期 `tsc` 安检员看见谁伸手去改就会立刻吹哨拦下；但如果玻璃柜里还套着一个没贴封条的小抽屉（嵌套可变对象/数组），只贴外柜门封条是管不住小抽屉的！
- **类比边界提醒**：`readonly` 属于 TypeScript 编译期静态约束，编译成 JS 后会被**彻底擦除**，零运行时性能开销，也无法拦住绕过 TS 的纯 JS 运行时篡改；如需在运行时锁死对象第一层，需要 JS 内置的 `Object.freeze()`（但它同样默认只做第一层浅冻结）。

### 盲区 4：对 `map` / `filter` / `reduce` 的“函数当参数（回调）”和 `reduce` 累加器初始值一头雾水
- **错误直觉**：习惯了 `for...of` 一行行自己拿东西、往外部 `let total = 0` 里加；第一次看到 `items.filter((item) => ...)` 时，不明白“为什么小括号里套了个带箭头 `=>` 的函数、谁在调用它”；写 `reduce((acc, item) => ..., 0)` 时经常漏写第二个参数初始值 `0`，或忘了在回调里 `return` 新累加值。
- **高频卡壳场景**：① 箭头函数写了花括号 `{ ... }` 却忘记写 `return`，导致 `map` 全变成 `undefined[]` 或 `reduce` 返回类型报错；② 把 `.sort()`（会原地篡改原数组！）错当成无副作用方法用在 `readonly` 数组上触发 `TS2339`。
- **生活化类比**：把数组高阶方法想成**三段式透明水果加工流水线**：
  - `filter` = **质检筛网**（你只提供“合格标准”卡片，机器自动把每颗水果放上去过筛，吐出一筐新水果）；
  - `map` = **贴标/榨汁工位**（你只提供“每颗怎么加工”的操作卡，10 颗进必出 10 份成品，绝不毁掉原水果筐）；
  - `reduce` = **过秤打包工位**（手里拎着一个初始重量为 `0` 的空篮子 `acc`，每经过一颗水果就累加并把篮子递给下一站，最后交出总重）。
- **类比边界提醒**：流水线回调里如果你故意在里面写外部副作用（比如在 `map` 里顺手改原对象属性或 `push` 外部数组），JS 引擎并不会替你禁止，这会破坏声明式编程的纯洁性——所以**“纯函数 + `readonly` 契约 + 高阶方法”三者必须联手**才能真正防住副作用。

---

## 5. 最小化独立 Demo 详细规划

> 两个独立 Demo 均严格剥离 P1 复杂记账上下文，控制在 60–105 行核心代码内，各攻克一组 `L2/L3` 核心机制。

### Demo 1：`demos/L06-D01-readonly-and-contracts/`
- **包名**：`@ts-expert/demo-l06-d01-readonly-and-contracts`
- **单一教学目标**：用最精简的“商品价格牌与配置更新”场景，证明 `interface` 继承契约、`exactOptionalPropertyTypes` 防止 `undefined` 覆写默认值，以及 `readonly` 如何在编译期阻断对象与数组的原地篡改。
- **剥离的噪音与预计规模**：不引入记账多币种、分类统计或文件读写；纯单文件 `src/index.ts`，预计约 85–105 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L06`
- **预期输出结构**：
  - `=== 实验 1：interface 继承与纯函数不可变更新 ===`（展示原对象更新前后值未变，新对象拿到新价格）
  - `=== 实验 2：readonly 数组守卫与非破坏性追加 ===`（展示 `addTag` 返回新数组，原 `readonly string[]` 完好无损）
  - `=== 实验 3：exactOptionalPropertyTypes 防护默认配置 ===`（展示省略可选键时 `{ ...defaults, ...patch }` 正确保留默认值）
  - `=== 实验 4：readonly 编译期浅锁 vs Object.freeze 运行时浅冻结 ===`（展示嵌套可变子对象未被外层 `readonly` 保护的真相，对比全链路 `readonly` 设计）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（触发 `readonly` 写保护）**：在 `applyDiscount` 函数里新增一行 `product.priceCents = 0;`（或对 `readonly string[]` 调用 `tags.push("hack")`），运行 `pnpm --filter @ts-expert/demo-l06-d01-readonly-and-contracts run typecheck`；
    - **预期触发**：`TS2540: Cannot assign to 'priceCents' because it is a read-only property.`（若试 `tags.push` 则触发 `TS2339: Property 'push' does not exist on type 'readonly string[]'.`）
    - **教学领悟**：切身体会“不需要靠程序员自觉，编译器直接把原地篡改拦死在保存那一刻”。
  - **实验 B（触发 `exactOptionalPropertyTypes` 拦截）**：把配置补丁改成显式传 `{ theme: undefined }`，运行 `typecheck`；
    - **预期触发**：`TS2375` / `TS2322`（包含 `exactOptionalPropertyTypes` 提示关键词，Step 2 实测锁定准确错误码与文案）
    - **教学领悟**：彻底看清“没传这个键”和“显式传 `undefined`”在严格 TS 下的本质区别。

### Demo 2：`demos/L06-D02-array-pipeline-immutability/`
- **包名**：`@ts-expert/demo-l06-d02-array-pipeline-immutability`
- **单一教学目标**：通过“订单流水线统计”正反对比，讲清 `filter` / `map` / `reduce` / `find` / `toSorted` 如何组合完成无副作用数据转换，对比原地 `.sort()` 破坏原数组的典型事故。
- **剥离的噪音与预计规模**：不涉及 P1 记账领域与复杂校验，仅用 5 条极简商品条目演示数组变换；纯单文件 `src/index.ts`，预计约 80–100 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L06`
- **预期输出结构**：
  - `=== 实验 1：filter + map + reduce 声明式三段流水线 ===`（逐步打印筛选结果、格式化标签列表、总金额汇总，并校验原数组长度与首项不变）
  - `=== 实验 2：find 精准查找与 undefined 安全收窄 ===`（展示命中一条与未命中 `undefined` 两种情况的安全处理）
  - `=== 实验 3：危险原地 .sort() 污染原数组 vs 现代 ES2023 .toSorted() 安全排序 ===`（先演示普通可变数组调 `.sort()` 意外把原榜单顺序改乱，再用 `readonly` 数组 + `.toSorted()` 实现零副作用排序）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（在 `readonly` 数组上误用 `.sort()`）**：把 `toSorted(...)` 改成 `.sort(...)`，运行 `typecheck`；
    - **预期触发**：`TS2339: Property 'sort' does not exist on type 'readonly SampleItem[]'.`（Step 2 实测精确文案）
    - **教学领悟**：明白 `readonly T[]` 不只是防 `.push()`，还能自动替你拦截 `.sort()`、`.reverse()`、`.splice()` 等所有原地破坏性数组方法！
  - **实验 B（`find` 返回值忘判空直接读属性）**：跳过 `if (found !== undefined)` 直接读取 `found.name`，运行 `typecheck`；
    - **预期触发**：`TS18048: 'found' is possibly 'undefined'.`（Step 2 实测精确文案）
    - **教学领悟**：理解高阶查找方法为什么天然返回 `T | undefined`，以及严格空值检查如何防住线上崩溃。

---

## 6. 实战项目增量规划（P1：`projects/p1-cli-expense-tracker`）

- **目标项目**：`projects/p1-cli-expense-tracker/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p1-cli-expense-tracker/src/types/expense.ts`
    - 职责：保留 `TransactionKind`、`ExpenseCategory`、`CurrencyCode` 为字面量联合 `type`；导出分类白名单常量 `ALL_EXPENSE_CATEGORIES: readonly ExpenseCategory[]`；将 `RecordMeta`、`ExpensePayload` 升级为全字段 `readonly` 的 `interface`，并用 `export interface ExpenseRecord extends RecordMeta, ExpensePayload {}` 展示对象契约继承；新增 `ExpenseFilter`（可选只读字段，兼容 `exactOptionalPropertyTypes`）、`CategorySummary`、`CurrencyTotals` 接口；保留 `normalizeRawNote` 与 `formatAmount` 工具函数。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts`
    - 职责：实现 P1 记账引擎的 6 个核心无副作用纯函数：
      1. `addExpense(records: readonly ExpenseRecord[], payload: ExpensePayload, meta: RecordMeta): readonly ExpenseRecord[]`（含 `amountCents` 必须为正整数的运行时校验、非空 `id`/`createdAt` 校验、防重复 `id` 校验与 `note` 清洗，返回新数组 `[...records, nextRecord]`）
      2. `removeExpenseById(records: readonly ExpenseRecord[], id: string): readonly ExpenseRecord[]`（基于 `.filter()` 返回新数组）
      3. `findExpenseById(records: readonly ExpenseRecord[], id: string): ExpenseRecord | undefined`（基于 `.find()`）
      4. `queryExpenses(records: readonly ExpenseRecord[], filter?: ExpenseFilter): readonly ExpenseRecord[]`（按可选条件组合过滤，不修改原账本）
      5. `summarizeByCategory(records: readonly ExpenseRecord[], currency: CurrencyCode, kind?: TransactionKind): readonly CategorySummary[]`（基于 `filter` + `map` + `reduce` + `toSorted` 输出按金额降序的分类统计）
      6. `calculateTotals(records: readonly ExpenseRecord[], currency: CurrencyCode): CurrencyTotals`（基于 `filter` + `reduce` 汇总总收入、总支出与净结余）
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts`
    - 职责：使用新编写的纯函数演示完整记账工作流（初始化不可变账本 → 新增账单并验证旧账本快照未被修改 → 按条件筛选与单条查找 → 删除账单并验证快照独立 → 按分类降序统计与收支结余汇总 → 用 `try...catch` 实测拦截非法负数/小数 `amountCents` 输入）。
  - `[修改]` `projects/p1-cli-expense-tracker/README.md`
    - 职责：同步当前进度至 `L06`（记账增删查与按分类统计纯函数）。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 退出码 `0`（0 报错）
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start` → 退出码 `0`，清晰分区打印新增/查询/删除快照对比、按分类统计汇总表、收支净结余与非法金额拦截日志
  - `pnpm run verify:lesson -- L06` → 退出码 `0`（2 个新 Demo 全部通过结构检查、`any` 扫描、`typecheck`、`start`）
  - `pnpm run verify:all` → 退出码 `0`（全仓库 12 个 Demo + P1 全部通过）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 接口与接口继承（`interface` / `extends`） | 第 3.1 节 | 专门用来定义对象结构契约的蓝图语法，可通过 `extends` 在已有接口上叠加新字段 |
| 箭头函数（Arrow Function, `=>`） | 第 3.1 节 | 用 `(参数) => 表达式` 写成的简洁函数语法，最常用于数组变换的简短处理逻辑 |
| 函数类型签名（Function Type Signature） | 第 3.1 节 | 用 `(参数: 类型) => 返回类型` 描述“一个函数长什么样、收什么原料吐什么成品”的规格说明书 |
| 回调函数（Callback Function） | 第 3.1 节 | 作为参数递给另一个函数、由对方在合适时机逐项代为调用的函数（如传给 `filter` 的判断规则） |
| 可选属性、可选参数与默认参数（Optional Property / Parameter `?` & Default Parameter `=`） | 第 3.1 节 | 字段或参数后加 `?` 表示调用时可省略不写；参数后写 `= 默认值` 表示未传时自动采用兜底值 |
| 精确可选属性检查（`exactOptionalPropertyTypes`） | 第 3.2 节 | TS 严格编译选项：严格区分“省略不写该字段”与“显式把字段赋值为 `undefined`”，防止误覆盖默认值 |
| 纯函数（Pure Function） | 第 3.3 节 | 只要输入相同就必然吐出相同结果，且绝不偷偷修改入参或任何外部状态的“零副作用”函数 |
| 不可变数据（Immutability） | 第 3.3 节 | 更新数据时不原地涂改旧对象/旧数组，而是基于旧数据生成一份带新变化的全新副本的工程思维 |
| 只读修饰符（`readonly` / `readonly T[]`） | 第 3.3 节 | 贴在对象属性或数组类型前的编译期锁，禁止对其重新赋值或调用 `.push()`/`.sort()` 等原地修改方法 |
| 运行时浅冻结（`Object.freeze`） | 第 3.3 节 | JS 内置的运行时方法，用来锁死对象第一层属性使其在运行期间无法被修改（严格模式下修改会抛错） |
| 数组高阶方法（`filter` / `map` / `reduce` / `find` / `toSorted`） | 第 3.4 节 | 接收回调函数、自动遍历并产出全新结果而不破坏原数组的声明式数据处理工具集 |
| 声明式与命令式编程（Declarative vs Imperative） | 第 3.4 节 | 命令式手写每一步循环与临时变量操作过程；声明式直接表达“筛什么、转什么、算什么”的目标流水线 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张，覆盖原理与数据流）**：
  1. `flowchart TD`（第 3.1 节）：`interface` vs `type` 企业选型决策树（一看便知什么时候写 `interface`、什么时候写 `type`）。
  2. `flowchart LR`（第 3.3 节）：原地修改（破坏旧快照导致“隔山打牛”） vs 不可变纯函数更新（旧快照完好 + 新副本独立）的内存指向对比图。
  3. `flowchart LR`（第 3.4 节）：`records (readonly)` → `filter`（筛选） → `map`（投影） → `reduce`（汇总）三段式无副作用流水线数据形态演变图。
- **高频报错 FAQ 预判（4 条）**：
  1. 开启 `exactOptionalPropertyTypes` 后，给可选属性显式传 `undefined` 触发 `TS2375` / `TS2322`。
  2. 给 `readonly T[]` 参数调用 `.push()` 或 `.sort()` 触发 `TS2339: Property 'push'/'sort' does not exist on type 'readonly ...'`。
  3. 箭头函数体写了大括号 `{ ... }` 却忘记写 `return`，导致 `map`/`filter`/`reduce` 报错或结果全是 `undefined`。
  4. `reduce` 漏传初始值 `0`（或遇到空数组时）引发的类型推断混乱或运行时 `TypeError: Reduce of empty array with no initial value`。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① `interface` vs `type` 适用场景与 `exactOptionalPropertyTypes` 行为辨析；② `const`、`readonly` 与 `Object.freeze` 三层保护范围与浅拷贝局限辨析。
  - 排错/读代码题（2 题）：① 找出一段混用 `.sort()` 和省略 `return` 的数组统计代码中的 2 处隐蔽缺陷；② 阅读 `addExpense` 不可变快照代码，推断连续添加/删除后三个快照变量的长度与内容。
  - 动手拓展题（1 题）：为 P1 的 `src/services/expense-ledger.ts` 思考并演练实现一个纯函数 `findLargestExpense(records: readonly ExpenseRecord[], currency: CurrencyCode): ExpenseRecord | undefined`（仅统计 `kind === "expense"`，不修改原数组，空账本返回 `undefined`），含折叠完整参考实现与验收思路。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段一：新手期）：
  - 重点防范 AI 顺手写出“原地修改入参”（如在函数里偷偷调用 `records.push(...)`、`records.sort(...)` 或直接修改 `record.note = ...`）的隐蔽副作用写法；
  - 教给学员一套**“纯函数与不可变性自查提示词”**：自己先手写完一个 `filter`/`map`/`reduce` 或纯函数，再请 AI 担任挑剔审查官，只检查“有没有偷偷修改入参对象/数组、有没有在严格 `exactOptionalPropertyTypes` 下埋雷”，不让 AI 直接代写整段业务逻辑。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识（刻意剔除泛型与 `Record<K, V>` 等 `L08` 内容）
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了错误直觉、卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L06-D01` 与 `L06-D02`）与具体可验证的动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
