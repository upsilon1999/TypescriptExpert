# Step 1 单课深度分析文档：`L07` - 可辨识联合与类型收窄：把非法状态消灭在编译期

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 01 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L07` / `lessons/phase-01-ts-core/L07-discriminated-unions-and-narrowing/` |
| **建议学习时长** | `70–90 分钟` |
| **难度等级** | `★★★☆☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker` |
| **前序依赖课程** | `L02`（编译期与运行时、`typeof`、`type`）、`L03`（`if...else`、`instanceof`、`throw new Error`）、`L05`（类型即集合、字面量类型、联合类型 `\|`、`unknown`、`never` 空集概念、`as` 风险）、`L06`（`interface`、`readonly`、纯函数与 P1 记账服务现状） |
| **本课明确不讲（Scope Out）** | ① 泛型函数定义、泛型约束 `extends`、`keyof` 与 `Partial`/`Pick`/`Omit` 工具类型（留待 **`L08`** 系统展开；本课仅在 P1 引入 `Result<T, E>` 类型别名时用“双空合同模板”两句话温和铺垫尖括号占位符用法）；② 条件类型、映射类型与 `infer`（留待 **`L09`**）；③ 外部 JSON 文件的 Zod 运行时 Schema 自动校验（留待 **`L10`**）；④ 表驱动的完整有限状态机（FSM）合法流转约束矩阵（留待 **`L33`**，本课仅用可辨识联合解决“单一时刻的非法字段组合”与“分支漏写”） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能向别人说清 TypeScript **控制流分析（CFA）**的工作方式，并能按场景正确选用 `typeof`、真值判断、`in`、`Array.isArray` 与**自定义类型守卫（`x is T`）**安全收窄联合类型与 `unknown`。
2. 能识别“一堆布尔标志位 + 可选字段（如 `isLoading` / `isPaid` / `errorMessage?`）”拼出非法组合状态的工程隐患，并将其重构为带**判别字段（Discriminant）**的**可辨识联合（Discriminated Union）**。
3. 能在 `switch...case` 中结合 `assertNever(value: never)` 落地**穷尽性检查（Exhaustiveness Check）**，亲手验证“新增一种状态后，所有漏改的 `switch` 自动亮红灯”的编译期防呆保护。
4. 能在实战项目 `projects/p1-cli-expense-tracker` 中引入可辨识联合版 `Result<T, E>` 与 `CliCommand` 命令分发器，把 `addExpense`/`removeExpenseById` 从隐式 `throw` 升级为显式结果返回，并全绿通过 `typecheck` 与 `start` 验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：控制流分析与内置收窄工具箱<br/>typeof / 真值 / in / Array.isArray"] --> K2["核心点 2：自定义类型守卫<br/>类型谓词 x is T 与撒谎风险"]
  K2 --> K3["核心点 3：可辨识联合建模<br/>消灭“布尔标志位 + 可选字段”非法组合"]
  K3 --> K4["核心点 4：switch 与 never 穷尽性检查<br/>新增状态自动编译报错防漏写"]
  K4 --> K5["核心点 5：工程落地 P1<br/>Result 结果模型 + CLI 命令分发器"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 控制流分析（CFA）与内置类型收窄（`typeof` / 真值收窄 / `in` / `Array.isArray`） | `L2 抽象模型` | 机场安检分流类比 + Mermaid 流程图 + `L07-D01` 实验与改错 | `是（L07-D01）` |
| 2 | 自定义类型守卫（类型谓词 `value is Target`）及其“编译器信任但运行时不代查”陷阱 | `L3 反直觉陷阱` | 质检员盖章类比（盖假章照样放行漏洞） + `L07-D01` 实测与改错 | `是（L07-D01）` |
| 3 | 可辨识联合（Discriminated Unions）与“让非法状态不可表达”建模思维 | `L2 抽象模型` | 杂乱勾选表单 vs 互斥状态卡片对比 + Mermaid 状态图 + `L07-D02` | `是（L07-D02）` |
| 4 | `switch...case`、`noFallthroughCasesInSwitch`、`noImplicitReturns` 与 `never` 穷尽性检查 | `L3 反直觉陷阱` | 快递分拣滑道 + 底部“不可能掉落的警报筐”类比 + `L07-D02` 改错实验 | `是（L07-D02）` |
| 5 | 实战升级 P1：`Result<T, E>` 可辨识结果模型、结构化 `LedgerError` 与 `CliCommand` 命令分发器 | `L2 抽象模型` | 渐进重构对比（隐式 `throw` vs 显式 `Result`）+ P1 全链路跑通 | `否（直接落入 projects/p1）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为 `if (x)` 真值收窄能安全处理所有类型，结果把 `0` 和 `""` 误判成“没传值”
- **错误直觉**：看到教材里写 `if (input)` 判断值是否存在，就顺手拿去判断金额 `if (amount)` 或用户输入备注 `if (note)`，以为只要传了数字或字符串就一定走 `if` 分支。
- **高频卡壳场景**：写账单或折扣判断时，`0` 元免单明明是合法数字，却被 `if (amount)` 判成假值跳进了“未填写金额”分支；或者在 `typeof value === "object"` 收窄时忘了 `null` 也是 `"object"`，导致编译器依然拦着不让读属性（`TS18047: 'value' is possibly 'null'`）。
- **生活化类比**：真值判断就像商场“有动静才亮灯的声控走廊”——安静站着不动的人（`0`、空字符串 `""`）虽然确实在走廊里，却被声控开关当成“没人”直接关了灯；而精确判空（`value !== undefined && value !== null`）就像刷实名门禁卡，绝不误杀。
- **类比边界提醒**：JS 里被当成“假值（Falsy）”的成员是语言规范写死的有限清单（`false`、`0`、`-0`、`0n`、`""`、`null`、`undefined`、`NaN`），除此之外（包括空数组 `[]` 和空对象 `{}`）统统是“真值（Truthy）”，与人类日常直觉里的“空盒子算没有”并不完全一致。

### 盲区 2：以为只要写了普通函数返回 `boolean`（如 `function isCard(x): boolean`），TS 就会自动帮外部收窄类型
- **错误直觉**：觉得既然我在 `if (isCard(payment))` 里已经判断过返回 `true` 了，TS 那么聪明肯定知道 `payment` 已经是 `CardPayment` 了。
- **高频卡壳场景**：把原本写在 `if` 里的检查抽成一个独立辅助函数后，一调用立刻报 `TS2339: Property '...' does not exist on type '...'`，学员完全懵圈：“我刚刚在外面写明明能过，抽成函数怎么就不认了？”
- **生活化类比**：TypeScript 编译器的控制流分析默认“不跨函数门缝偷看内部实现”。返回 `boolean` 的普通函数就像检验员只喊了一句“通过！”，却没在合格证上写明“这箱货被检验成了什么型号”；而把返回类型写成**类型谓词** `payment is CardPayment`，就等于检验员亲手盖上带型号的合格章，外面的安检门才会放行。
- **类比边界提醒**：这个“盖章”机制同时隐藏着巨大风险——TypeScript **不会替你核查函数体内的判断逻辑是否写对了**！如果你在 `isCard` 里偷懒直接 `return true`，TS 也会轻信你的章并在运行时引发崩溃；所以类型谓词本质上是对编译器的“严肃承诺”，绝不能乱盖假章。

### 盲区 3：习惯用“一个大对象 + 多个布尔开关 + 一堆可选 `?` 字段”表达状态，导致非法状态满天飞且满屏判空
- **错误直觉**：设计支付单或异步请求状态时，本能地写成一个大接口：`{ isLoading: boolean; isPaid: boolean; paidAt?: string; failReason?: string }`，觉得“一个接口包打天下最省事”。
- **高频卡壳场景**：① 写业务代码时，就算已经判断了 `if (payment.isPaid)`，编译器依然认为 `payment.paidAt` 可能是 `undefined`，逼着到处写冗余判空或冲动乱用 `as string`；② 某天同事不小心构造出 `{ isLoading: false, isPaid: true, failReason: "余额不足" }` 这种“既支付成功又支付失败”的荒谬数据，TS 居然一声不吭全部放行！
- **生活化类比**：把所有状态塞进一个大对象，就像一张“可以同时勾选‘待付款’‘已支付’和‘已退款’的多选表格”，填表人手滑全勾了表格也收；而**可辨识联合**就像一叠**互斥的彩色身份卡片**——你手里同一瞬间只能拿“蓝卡（待支付）”或“绿卡（已支付，卡面上必填支付时间与交易号）”或“红卡（已失败，卡面上必填失败原因）”，物理上根本拼不出“既成功又失败”的怪胎卡片！
- **类比边界提醒**：可辨识联合只能在**编译期**锁死你代码里自己构造的数据形态，无法阻止从硬盘 JSON 文件或网络发来的外部脏数据（那些运行时边界数据仍需靠 `L10` 的 Zod 来拦门）。

### 盲区 4：不理解 `never` 为什么能用来做“穷尽性检查”，觉得给一个函数传 `never` 是多此一举
- **错误直觉**：`L05` 刚学过“`never` 是空集，没有任何值能赋给它”，看到 `default: return assertNever(payment)` 时满脑子问号：“既然没有任何值能传进去，写这行代码有什么意义？去掉 `default` 不一样跑吗？”
- **高频卡壳场景**：项目里最初只有 3 种支付状态，写 `switch` 时没写 `assertNever`。两个月后业务新增第 4 种状态 `"cancelled"`，分散在 5 个文件里的 `switch` 漏改了 2 处，结果代码照常通过编译，上线后订单直接掉进未处理分支导致资金展示错乱。
- **生活化类比**：`switch` 就像物流中心的自动分拣滑道：每一种已知包裹（`"pending"`、`"paid"`、`"failed"`、`"refunded"`）都在前面被各自的分支捡走了；如果所有情况都处理干净了，滑到最底部 `default` 出口的剩余包裹集合必然是空的（`never`）——底部的 `assertNever` 就像一只**“只允许接空气的警报筐”**。只要哪天新增了一种包裹却忘了加分拣口，这个新包裹就会滚进警报筐，编译期安检员立刻拉响红灯报错（`TS2345`），逼你一个不漏地补齐分支！
- **类比边界提醒**：`assertNever` 既是编译期的类型警报器，也会在函数体内 `throw new Error(...)` 留一道运行时最后防线（防止万一有外部未经校验的脏数据强行溜进来）；此外，开启 `tsconfig.base.json` 里的 `noImplicitReturns: true` 也能帮有返回值的函数抓漏分支，但遇到无返回值（`void`）的 `switch` 或手写了宽松 `default` 时，唯有 `assertNever` 才能提供 100% 牢靠的穷尽保障。

---

## 5. 最小化独立 Demo 详细规划

> 本课拆出 **2 个**高内聚、单一职责、零业务噪音的最小化独立 Demo，代码均控制在 70–115 行之间，循序渐进攻克“收窄工具箱 + 自定义守卫”与“可辨识联合 + `never` 穷尽检查”。

### Demo 1：`demos/L07-D01-type-narrowing-and-guards/`
- **包名**：`@ts-expert/demo-l07-d01-type-narrowing-and-guards`
- **单一教学目标**：直观演练 TypeScript 控制流分析如何通过 `typeof`、精确判空（对比真值收窄误杀 `0`）、`in`、`Array.isArray` 与**自定义类型守卫（`x is T`）**，将宽泛联合类型与 `unknown` 逐步安全收窄。
- **剥离的噪音与预计规模**：不涉及支付状态机、不涉及文件系统或 CLI；纯内存数据演示 4 组短小对照实验，核心源码 `src/index.ts` 预计约 **95–110 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L07`
- **预期输出结构**：
  - `=== 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ===`（对比宽松真值判空 vs `!== undefined` 精确判空处理 `0` 元免单）
  - `=== 实验 2：in 运算符按独有属性区分对象联合 ===`（区分 `EmailNotice` 与 `SmsNotice`）
  - `=== 实验 3：Array.isArray 与 typeof 组合处理多态入参 ===`（兼容单个标签 `string` 或标签列表 `readonly string[]`）
  - `=== 实验 4：自定义类型守卫（x is T）把 unknown 验明正身 ===`（用 `isCouponPayload` 守卫清洗来自外部的合法与非法未知数据）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1A（去掉类型谓词退化为 `boolean`）**：
    - **实验动作**：把 `isCouponPayload(raw: unknown): raw is CouponPayload` 的返回值标注改为 `: boolean`，运行 `typecheck`。
    - **预期触发**：下游访问 `candidate.code` 与 `candidate.discountCents` 时立刻报 `TS18046`（`'candidate' is of type 'unknown'`）。
    - **教学领悟**：彻底明白“普通 `boolean` 函数不向外部传递类型收窄结论，必须写 `raw is CouponPayload` 类型谓词才有效”。
  - **实验 1B（`in` 收窄前直接访问独有属性）**：
    - **实验动作**：在 `formatNotice(notice: EmailNotice | SmsNotice)` 中，故意在 `if ("phone" in notice)` 之前直接读取 `notice.phone`，运行 `typecheck`。
    - **预期触发**：立刻报 `TS2339`（`Property 'phone' does not exist on type 'EmailNotice | SmsNotice'`）。
    - **教学领悟**：亲眼验证联合对象在未用 `in` 或判别字段收窄前，编译器严禁读取仅属于某一分支的独有字段。

### Demo 2：`demos/L07-D02-discriminated-unions-and-never/`
- **包名**：`@ts-expert/demo-l07-d02-discriminated-unions-and-never`
- **单一教学目标**：用极简“支付单状态机”对比“布尔标志位大杂烩的非法状态漏洞” vs “可辨识联合（`status` 判别字段）+ `switch` + `assertNever` 编译期穷尽性检查”。
- **剥离的噪音与预计规模**：不涉及真实支付网关或数据库；纯内存构建 4 种支付状态（`"pending"` / `"paid"` / `"failed"` / `"refunded"`）并格式化状态文案 + 计算已实付金额，核心源码 `src/index.ts` 预计约 **95–110 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L07`
- **预期输出结构**：
  - `=== 实验 1：反面教材——布尔标志位允许拼出“既成功又失败”的荒谬状态 ===`（演示 `FragilePayment` 合法过审却逻辑矛盾）
  - `=== 实验 2：可辨识联合——每种状态只携带属于自己的合法字段 ===`（遍历 4 种合法 `PaymentState` 打印精确文案，无需任何多余判空）
  - `=== 实验 3：never 穷尽性检查——无返回值副作用分发同样零遗漏 ===`（展示 `printAuditBadge(state): void` 借助 `assertNever` 锁死全部 4 条分支）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 2A（往联合类型新增状态，体验编译期自动报警）**：
    - **实验动作**：在 `PaymentState` 联合类型中新增第 5 个分支 `| { readonly status: "cancelled"; readonly cancelledBy: string }`，不改 `describePayment` 和 `printAuditBadge`，立刻运行 `typecheck`。
    - **预期触发**：两处 `default: return assertNever(state)` 同时亮红灯报 `TS2345`（`Argument of type '{ readonly status: "cancelled"; readonly cancelledBy: string; }' is not assignable to parameter of type 'never'`）。
    - **教学领悟**：震撼体会企业级工程的“重构安全网”——只要有 `assertNever`，未来加任何新业务状态，编译器都会精准列出全仓库每一个漏处理的角落。
  - **实验 2B（尝试拼凑非法字段组合）**：
    - **实验动作**：把一条 `status: "pending"` 的记录强行多写一个 `paidAt: "2026-12-12"` 字段，或把 `status: "paid"` 里的 `paidAt` 删掉，运行 `typecheck`。
    - **预期触发**：多写字段报 `TS2353`（对象字面量只能指定已知属性），漏写必填字段报 `TS2322` / `TS2741`。
    - **教学领悟**：眼见为实理解“把非法状态消灭在编译期”不是口号，而是靠互斥分支契约把怪胎数据挡在代码运行前。

---

## 6. 实战项目增量规划（Phase 1：`projects/p1-cli-expense-tracker`）

- **目标项目**：`projects/p1-cli-expense-tracker/`
- **承接上下文**：`L06` 中 `addExpense` 靠 `throw new Error(...)` 拒绝非法输入，调用方从签名看不出可能失败，且 `removeExpenseById` 删不存在的编号时静默成功；本课用**可辨识联合**彻底升级 P1 的结果模型与命令分发架构。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p1-cli-expense-tracker/src/types/result.ts` — 定义通用可辨识结果类型 `Result<T, E>`（`{ readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }`）、结构化业务错误可辨识联合 `LedgerError`（`EMPTY_ID`、`EMPTY_DATE`、`INVALID_AMOUNT`、`DUPLICATE_ID`、`RECORD_NOT_FOUND`）、`assertNever` 穷尽检查辅助函数，以及 `formatLedgerError(error: LedgerError): string`（用 `switch (error.code)` + `assertNever` 把错误结构渲染成友好中文提示）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/types/command.ts` — 定义 CLI 命令可辨识联合 `CliCommand`（`type: "add" | "remove" | "list" | "summary" | "totals"`）以及分发结果数据联合 `CommandSuccess`（同样按 `type` 判别，携带不同命令对应的精确结果快照与统计输出）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` — 将 `addExpense` 与 `removeExpenseById` 升级为返回 `Result<readonly ExpenseRecord[], LedgerError>`（不再隐式 `throw`，删除不存在的 `id` 时显式返回 `RECORD_NOT_FOUND` 错误）；其余只读纯查询/统计函数保持清晰简洁。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` — 实现无副作用 CLI 命令分发纯函数 `executeCommand(records: readonly ExpenseRecord[], command: CliCommand): Result<CommandSuccess, LedgerError>`，内部用 `switch (command.type)` + `assertNever(command)` 实现 100% 编译期穷尽分发。
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts` — 改为通过 `executeCommand` 依次驱动 `add`、`list`、`remove`、`summary`、`totals` 全部 5 类命令，并演示非法负数金额、重复编号、删除不存在编号三种错误分支如何通过 `result.ok` 优雅收窄、零 `try...catch` 处理。
  - `[修改]` `projects/p1-cli-expense-tracker/README.md` — 更新项目演进进度说明至 `L07`。
- **边界自查**：不引入 `L08` 的泛型函数工厂或工具类型（如 `Omit`/`Pick`），不引入 `L10` 的文件读写或 Zod，不引入 `L11` 的 Vitest（保持 `package.json` 脚本简洁，仅 `typecheck` 与 `start`）。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 退出码 `0`，零报错
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start` → 退出码 `0`，完整打印 5 类 CLI 命令成功输出与 3 类结构化错误拦截提示

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 控制流分析（Control Flow Analysis, CFA） | 第 3.1 节 | TypeScript 编译器顺着 `if`/`else`/`return`/`switch` 等代码执行路线，自动追踪每个位置上变量“此刻还可能是哪些类型”的推理引擎 |
| 真值与假值（Truthy / Falsy） | 第 3.1 节 | JavaScript 在 `if (x)` 条件位置把任意值自动转成真或假的规则：`false`、`0`、`""`、`null`、`undefined`、`NaN` 等为假值，其余（含 `[]`、`{}`）均为真值 |
| `in` 运算符收窄（`in` Operator Narrowing） | 第 3.1 节 | 写作 `"字段名" in obj`，在运行时检查对象是否拥有该属性名，并帮助 TS 在编译期把对象联合收窄到包含该字段的分支 |
| 数组材质检测（`Array.isArray`） | 第 3.1 节 | JavaScript 内置的标准判断方法，用来准确识别一个值在运行时是不是数组（弥补 `typeof [] === "object"` 分不清数组与普通对象的缺陷） |
| 自定义类型守卫与类型谓词（Custom Type Guard / Type Predicate, `x is T`） | 第 3.2 节 | 返回类型写作 `参数名 is 目标类型` 的校验函数；一旦函数返回 `true`，编译器就信任并把调用处该参数收窄为目标类型 |
| 可辨识联合与判别字段（Discriminated Union / Discriminant） | 第 3.3 节 | 每个分支对象都带有一个同名、且取互斥字面量值的“标签字段”（如 `status: "pending" \| "paid"`）的联合类型，用来一眼区分分支形态 |
| 非法状态不可表达原则（Make Illegal States Unrepresentable） | 第 3.3 节 | 通过设计互斥的类型结构，让业务上荒谬的字段组合（如“既成功又失败”）根本无法通过 TS 编译，从源头消灭整类 Bug |
| 状态机直觉（State Machine） | 第 3.3 节 | 把一个业务对象（如支付单、订单）生命周期中可能处于的所有合法形态画成有限张独立卡片的建模方式（复杂流转表将在 `L33` 深入） |
| 多路分支语句（`switch...case`）与穿透拦截（`noFallthroughCasesInSwitch`） | 第 3.4 节 | 按一个固定判别值逐一匹配多个分支的控制语句；`noFallthroughCasesInSwitch` 强制每个非空 `case` 必须用 `return`/`break` 结束，防止滑进下一分支 |
| 隐式漏返回检查（`noImplicitReturns`） | 第 3.4 节 | TS 严格编译选项：要求声明了返回值的函数在所有可能执行路径上都必须明确 `return`，防止漏写分支静默返回 `undefined` |
| 穷尽性检查（Exhaustiveness Check）与 `assertNever` | 第 3.4 节 | 在 `switch` 的 `default` 分支把剩余值传给只收 `never` 参数的函数；只要所有分支都处理完则顺利过审，一旦漏写任意分支立即报编译错误 |
| 结果类型模式（Result Pattern / `Result<T, E>`）与泛型占位符预览 | 第 6 节 | 用 `{ ok: true, value } \| { ok: false, error }` 显式表达操作成功或失败的可辨识联合模式；尖括号 `<T, E>` 是把成功/失败类型当填空参数传入的模板预览（`L08` 系统展开） |
| 命令分发器（Command Dispatcher） | 第 6 节 | 接收强类型命令对象，根据命令的判别字段 `type` 将请求路由到对应业务处理逻辑的统一入口函数 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张）**：
  1. **控制流分析（CFA）类型收窄漏斗图**（`flowchart TD`）：展示一个宽泛的 `string | number | undefined` 如何经过 `=== undefined` 早退 → `typeof === "string"` → 剩余必然是 `number` 的集合逐层收缩过程。
  2. **支付状态机可辨识联合互斥卡片图**（`stateDiagram-v2`）：清晰呈现 `pending`、`paid`、`failed`、`refunded` 4 种互斥合法状态节点、各自独有字段以及被编译期禁止的“非法叠加状态”。
  3. **`switch` + `assertNever` 穷尽性检查分拣机制图**（`flowchart TD`）：直观对比“4 个分支全覆盖 → `default` 处类型为 `never` → 通过编译”与“新增 `cancelled` 漏改 `switch` → `default` 处残留 `cancelled` → `TS2345` 报警拦停”两条路径。
- **高频报错 FAQ 预判（4 条）**：
  1. `TS2339: Property 'paidAt' does not exist on type 'PaymentState'`（未先判断判别字段 `status` 就直接读某分支独有属性，或把判别字段拆出来先存变量导致旧版直觉混乱）。
  2. `TS18046: 'raw' is of type 'unknown'`（写了普通返回 `boolean` 的校验函数忘了改成 `raw is Target` 类型谓词）。
  3. `TS2345: Argument of type '...' is not assignable to parameter of type 'never'`（新增联合分支后 `assertNever` 触发的“救命红灯”，教学员把这条报错当喜讯而不是灾难，并按步骤补齐缺失 `case`）。
  4. `TS7029: Fallthrough case in switch` 与 `TS2366` / `TS7030`（写 `switch` 时在 `case` 里既没 `return` 也没 `break`，被 `noFallthroughCasesInSwitch` 拦下；或漏写分支被 `noImplicitReturns` 拦下）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 辨析为什么用可辨识联合替代“布尔标志位 + 可选字段”；② 辨析真值收窄 `if (value)` 误杀 `0` / `""` 以及 `typeof null === "object"` 的常见陷阱。
  - 排错/读代码题（2 题）：① 指出一个“自定义类型守卫写成 `: boolean` 且函数体有撒谎漏洞”的代码为何报错或埋雷；② 预测给可辨识联合新增一个 `case` 后，带 `assertNever` 的 `switch` 会报什么错以及如何修复。
  - 动手拓展题（1 题）：在 P1 中构思并试写一个新命令 `type: "find"`（按 `id` 查找单条账单并返回 `Result`），体验在 `CliCommand` 中新增分支后，`executeCommand` 的 `assertNever` 如何精准引导自己一步步补齐实现。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段一：新手期 + `curriculum-roadmap.md`）：
  - **绿灯行为**：① 自己先设计好可辨识联合的所有分支，再请 AI 当“边界挑刺官”帮你头脑风暴是否漏了某种现实业务状态（如退款、取消、超时）和极端边界用例；② 把新状态加入联合后，依靠 TS 编译器 + `assertNever` 穷尽检查作为确定性兜底安全网逐处补齐，绝不靠人脑死记！
  - **红灯禁令**：① 严禁让 AI 用 `default: return ""` 或 `as PaymentPaid` 强转来“消掉 `assertNever` 报错”（那等于亲手拆掉烟雾报警器）；② 严禁直接复制 AI 写的未核验类型谓词（`x is T`），必须逐行人工审查函数体内是否真把每个必填字段和材质都检查到位。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识（已显式界定 `Result<T, E>` 尖括号预览与 `L08` 泛型的教学边界）
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了错误直觉、卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L07-D01` 与 `L07-D02`）与共 4 组动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
