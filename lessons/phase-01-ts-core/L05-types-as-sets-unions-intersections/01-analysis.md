# Step 1 单课深度分析文档：`L05` - 类型是值的集合：基础类型、字面量类型、联合与交叉

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L05` / `lessons/phase-01-ts-core/L05-types-as-sets-unions-intersections/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★☆☆☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker`（本课正式初始化 P1 工程骨架与领域基础类型） |
| **前序依赖课程** | `L01`（终端/pnpm/tsc/tsx 工具链）、`L02`（编译期静态检查 vs 运行时类型擦除、`type` 类型别名、`typeof` 基础用法）、`L03`（`try...catch`、`if...else`、`for...of`、`void`）、`L04`（原始值 vs 对象引用、`const` vs `let`、块级作用域） |
| **本课明确不讲（Scope Out）** | 1. `interface` vs `type` 选型、可选/只读属性（`?` / `readonly`）与数组高阶函数（`map/filter/reduce`）→ 留待 **`L06`**；<br/>2. 完整可辨识联合（Discriminated Unions）、`in` / 自定义类型守卫（`is`）与 `switch + never` 穷尽检查工程模式 → 留待 **`L07`**（本课仅从集合论视角认识 `never` 是空集，以及用最基础的 `typeof` 收窄 `unknown` 与基础联合类型）；<br/>3. 泛型 `<T>` 与 `Pick/Omit/Partial` 等工具类型 → 留待 **`L08`–`L09`**；<br/>4. 用 Zod 对 JSON 文件与外部输入做运行时 Schema 校验 → 留待 **`L10`**；<br/>5. ESM 模块系统深讲与 Vitest 完整单元测试套件 → 留待 **`L11`**（本课在 P1 多文件骨架中仅用人话点破 `import type` 与 `.js` 后缀规则，确保不卡壳）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **建立“类型 = 合法值的集合”第一性心智**：能画出从空集（`never`）→ 单值字面量类型 → 联合类型（`|`）→ 宽泛基础类型（`string`/`number`）→ 安全全集（`unknown`）的包容阶梯，并解释为什么 `const` 会推导出字面量类型而 `let` 会自动拓宽。
2. **用字面量类型、联合与交叉精确建模**：能用 `|`（并集）收敛业务枚举值拦截拼写错误，并用 `&`（交集）组合多个对象类型蓝图，能说清“为什么对象交叉 `&` 看起来属性变多了，在集合论里却依然是交集”。
3. **亲手验证 `unknown` 安全收窄 vs `any` 毒药传染**：能在本地运行两个最小化 Demo 并完成全部动手改错实验，亲眼读懂 `TS2322`、`TS2741`、`TS18046` 报错并养成“宁用 `unknown` 收窄，绝不写 `any`”的肌肉记忆。
4. **初始化实战项目 P1 并通过类型与运行双验收**：能独立理解并验证 `projects/p1-cli-expense-tracker` 的工程骨架、记账领域基础类型文件（`src/types/expense.ts`）与入口预览程序（`src/index.ts`），且能审查并改写 AI 生成代码中的隐式/显式 `any`。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：类型即集合<br/>从 never 到 unknown 的宽窄阶梯"]
  K2["核心点 2：类型推导 vs 显式标注<br/>const 字面量推导与 let 类型拓宽"]
  K3["核心点 3：字面量类型与联合类型 |<br/>并集放宽准入与共有成员法则"]
  K4["核心点 4：交叉类型 & 的集合真相<br/>原始值交集为 never vs 对象属性合并"]
  K5["核心点 5：unknown 安全门卫 vs any 毒药传染<br/>配合 typeof 收窄与审查 AI 的 any 偷懒"]
  K6["核心点 6：P1 实战骨架初始化<br/>领域基础类型建模与 import type 规范"]

  K1 --> K2 --> K3 --> K4 --> K5 --> K6
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 类型是合法值的集合（`never` / 字面量 / 联合 / 基础类型 / `unknown` 集合阶梯） | `L2 抽象模型` | “门禁白名单集合”生活类比 + Mermaid 集合包容层级图 | 是（融入 `D01`） |
| 2 | 类型推导（Type Inference）vs 显式标注、`const` 锁定字面量与 `let` 类型拓宽（Type Widening） | `L2 抽象模型` | “快递单自动填规格 vs 人工盖章”类比 + 代码对照 | 是（融入 `D01`） |
| 3 | 字面量类型（Literal Types）与联合类型（Union `\|`）、使用联合值的共有能力限制 | `L2 抽象模型` | “多币种/多支付方式通行证”类比 + `TS2322` 改错实验 | 是（`D01`） |
| 4 | 交叉类型（Intersection `&`）：为何 `string & number` 是 `never`，而对象 `A & B` 属性变多 | `L3 反直觉陷阱` | “招聘条件越叠加，候选人集合越小，但简历字段越全”类比 + Mermaid 图解 + `TS2741` 改错实验 | 是（`D01`） |
| 5 | `unknown`（安检门卫）vs `any`（拆除安检并传染下游）、`typeof` 简易收窄与审查 AI 偷懒代码 | `L3 反直觉陷阱` | “未拆封盲盒安检 vs 全厂免检假通行证”类比 + `TS18046` 与运行时 `TypeError` 双对照改错实验 | 是（`D02`） |
| 6 | P1 项目骨架初始化、记账领域类型定义、`import type` 与 NodeNext `.js` 导入约定 | `L1 基础事实` | P1 目录树 + 零跳步逐文件拆解 + `typecheck`/`start` 双验收 | 否（落入 `projects/p1-cli-expense-tracker`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把“类型”当成死记硬背的文字标签，看不懂“为什么具体字符串 `"food"` 也能当类型？”
- **错误直觉**：受前两课 `price: number`、`name: string` 影响，学员以为类型只有 `string`、`number`、`boolean` 这几个固定单词；第一次见到 `type Direction = "up" | "down"` 时，会困惑：“`"up"` 不是一个**值**吗？怎么写到冒号右边变成**类型**了？”
- **高频卡壳场景**：写 `let category = "food"` 后，尝试传给只接受 `"food" | "transport"` 的函数参数，结果报错 `Argument of type 'string' is not assignable to parameter of type '"food" | "transport"'`（`TS2345`），完全不明白“我明明赋的就是 `"food"`，TS 怎么说它是 `string`？”
- **生活化类比**：把类型想象成**“允许通过门禁的合法名单集合”**——`string` 是“全球所有汉字和英文组成的无限大名单”，而字面量类型 `"food"` 是“只写着 `food` 这一行字的 VIP 1 人专属名单”。用 `const` 声明时，TS 知道你以后绝不会改绑它，所以直接贴上“1 人专属名单”；用 `let` 声明时，TS 考虑到你下一行可能改成 `"hello"`，于是自动把名单拓宽成“所有字符串（`string`）”。
- **类比边界提醒**：集合名单只在**编译期**的 TypeScript 类型检查器里存在，用来做数学包含关系推理（小集合可以安全放进大集合，大集合不能直接塞进小集合）；到了运行时 JS 引擎里，`"food"` 依然只是一个普通字符串，名单概念会被彻底擦除。

### 盲区 2：交叉类型 `&` 的“文字直觉悖论”——明明叫“交集”，为什么两个对象用 `&` 连起来后属性反而变多了？
- **错误直觉**：学员用小学数学集合直觉去猜：`A & B` 既然叫交集，那 `{ id: string; name: string } & { name: string; price: number }` 是不是只剩下公共字段 `{ name: string }`？看到结果反而必须同时写齐 `id`、`name`、`price` 三个字段时，大脑瞬间死机，以为自己把 `|` 和 `&` 记反了。
- **高频卡壳场景**：写对象交叉类型时只填了其中一边对象的字段，触发 `TS2741` 报错；或者在需要“二者选其一”的字段上误写了 `&`（如 `string & number`），导致变量类型莫名其妙变成 `never`，填什么都报错。
- **生活化类比**：想象公司招全栈工程师：**集合 A** = “会写前端的人”（简历必须有 `frontendSkill`），**集合 B** = “会写后端的人”（简历必须有 `backendSkill`）。要求应聘者满足 **`A & B`（既会前端又会后端）** 时，符合条件的**人数集合明显变小了（真正的数学交集！）**，但每一个合格候选人手里必须同时具备**两边的全部技能属性（字段变多了）**！同理，想找一个“既是文字又是数字”的原始值（`string & number`），世上根本不存在，于是交集沦为 0 人的空集 `never`。
- **类比边界提醒**：当两个对象类型有**同名但类型冲突的属性**（例如一边要求 `id: string`，另一边要求 `id: number`）时，交叉后 `id` 会变成 `string & number` 即 `never`，整个对象就再也构造不出合法值（实操中应避免同名冲突属性直接交叉）。

### 盲区 3：面对联合类型 `string | number`，觉得“既然它可能是 string，为什么不让我直接调 `.toUpperCase()`？”
- **错误直觉**：学员心想：“我传进去的明明就是 `"hello"`，参数类型 `string | number` 里也包含 `string` 呀，为什么直接写 `input.toUpperCase()` 报 `TS2339: Property 'toUpperCase' does not exist on type 'string | number'`？”
- **高频卡壳场景**：把不同类型合进一个联合类型参数后，忘记先用 `if (typeof x === "string")` 分流，直接访问某一分支的专属方法，遇到 `TS2339` 后病急乱投医地把参数改成 `any`。
- **生活化类比**：假设一个包裹窗口同时接收“玻璃杯（可装水）”和“书籍（可翻页）”。在还没拆箱确认手里拿的是哪一种之前，你**只能做它们俩共同支持的操作**（比如称重、贴条形码）；想倒水之前，必须先确认“这是玻璃杯”（类型收窄），否则对着一本书倒水就会当场出事故。
- **类比边界提醒**：本课只用到最基础的 `typeof` 收窄（针对原始类型）；当联合类型里是多个不同结构的对象时，`typeof` 都会返回 `"object"`，那时就需要 `L07` 的“可辨识联合标签字段”来精准拆箱。

### 盲区 4：把 `any` 当成“万能消除红线快捷键”，误以为 `unknown` 和 `any` 差不多；同时在多文件 P1 项目中被 `import type` 与 `.js` 扩展名绊倒
- **错误直觉**：① 看到红色波浪线一焦虑，就顺手加上 `: any`，或者采纳 AI 给的 `: any` 修复建议，觉得“反正编译绿了，而且 `any` 和 `unknown` 不都是啥都能装吗？”；② 初建 P1 多文件目录，在 `src/index.ts` 导入 `./types/expense.ts` 时顺手写成 `import { ExpenseRecord } from "./types/expense"`，被严格模式 `verbatimModuleSyntax` 和 `NodeNext` 瞬间报 `TS1484` / `TS2834` 劝退。
- **高频卡壳场景**：① 一处 `any` 传染给后续变量导致 `.toFixed()` / `.toUpperCase()` 拼错或调错类型，编译零警告、运行直接 `TypeError` 崩溃；② P1 首次拆出多文件后，写相对路径导入忘记写 `.js` 后缀或忘记给纯类型加 `import type`。
- **生活化类比**：① `any` 是**“给危险品贴上全厂免检假通行证”**——不仅它自己绕过安检，连被它碰过的下游流水线也一起关掉警报；而 `unknown` 是**“未拆封的快递盲盒”**——什么都能先收进仓库，但想拿出来用之前，必须先过 X 光机（`typeof` 检查）验明正身。② `import type` 就像在快递单上盖章写明“**仅图纸，不含实体零件**”，方便类型擦除时干干净净删掉；而 NodeNext 要求写 `.js` 后缀，是因为 TS 编译器不会擅自改写你源码里的导入路径，它要求你直接按“编译后最终给 Node 运行时找的文件后缀”来写（`tsx` 运行器会自动帮你映射回对应的 `.ts` 源文件）。
- **类比边界提醒**：`unknown` 的编译期安检只保证“你代码里写过了判断逻辑”，如果外部 JSON 传进来的对象结构千变万化，光靠 `typeof` 不够用，届时在 `L10` 会用 `Zod` 在运行时做完整结构体检。

---

## 5. 最小化独立 Demo 详细规划

### Demo 1：`demos/L05-D01-sets-literals-unions-intersections/`
- **包名**：`@ts-expert/demo-l05-d01-sets-literals-unions`
- **单一教学目标**：用“类型 = 值的集合”一条主线，集中演示 `const` 字面量推导 vs `let` 拓宽、字面量联合类型（`|`）防拼错、联合类型的共有能力与 `typeof` 收窄、以及对象交叉类型（`&`）的属性叠加与原始值交叉为空集（`never`）。
- **剥离的噪音与预计规模**：不引入记账项目结构、文件系统或测试框架，单文件 `src/index.ts` 约 **85–105 行**，聚焦 4 个清晰分区实验。
- **核心验证脚本**：`pnpm run verify:lesson -- L05`
- **预期输出结构**：
  - `=== 实验 1：const 锁定字面量集合 vs let 自动拓宽 ===`
  - `=== 实验 2：字面量联合类型（|）把非法拼写挡在编译期 ===`
  - `=== 实验 3：联合类型（string | number）必须先收窄才能调用专属方法 ===`
  - `=== 实验 4：交叉类型（&）组合多套对象契约（集合缩小，字段齐全） ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（字面量联合拦截非法拼写）**：
    - **实验动作**：把实验 2 中 `const payMethod: PaymentMethod = "alipay";` 临时改成拼错的 `"aliPay"`（首字母/大小写错）或未登记的 `"bitcoin"` 并保存，运行 `typecheck`。
    - **预期触发**：`TS2322: Type '"aliPay"' is not assignable to type 'PaymentMethod'.`
    - **教学领悟**：宽泛 `string` 永远抓不住 `"aliPay"` 这种细微拼写错，而字面量联合把“合法值集合”收紧到精确白名单，保存瞬间就能被 `tsc` 抓获。
  - **实验 B（对象交叉 `&` 缺字段拦截）**：
    - **实验动作**：在实验 4 的 `const ticket: AuditedTicket = { ... }` 中临时注释掉 `createdBy: "小李",` 并保存，运行 `typecheck`。
    - **预期触发**：`TS2741: Property 'createdBy' is missing in type ... but required in type 'AuditInfo'.`
    - **教学领悟**：交叉类型 `TicketCore & AuditInfo` 要求值必须**同时属于两个集合**，缺了任意一边的一条字段都不算合格成员。

### Demo 2：`demos/L05-D02-unknown-vs-any-contagion/`
- **包名**：`@ts-expert/demo-l05-d02-unknown-vs-any`
- **单一教学目标**：正面实测对比 `any`（关闭类型安检 + 传染下游 + 运行时崩溃）与 `unknown`（安全全集 + 强制 `typeof` 收窄后再用），彻底建立“严禁随意 `any`”的工程敬畏。
- **剥离的噪音与预计规模**：单文件 `src/index.ts` 约 **70–90 行**。反例函数内仅在演示 `any` 的声明/参数处使用显式注释 `// @ts-expert-allow-any: 教学反例：演示 any 关闭安检并向下游传染`，运行时崩溃以 `try...catch` 捕获打印真实 `TypeError`，确保 `verify:lesson` 退出码为 `0` 且直观呈现线上惨案。
- **核心验证脚本**：`pnpm run verify:lesson -- L05`
- **预期输出结构**：
  - `=== 实验 1：any 毒药实况——关闭安检并传染下游，编译全绿但运行炸雷 ===`（传入数字 `2026` 却直接调用 `.trim().toUpperCase()`，打印捕获到的真实 `TypeError`）
  - `=== 实验 2：unknown 安全门卫——任何值都能收进来，但必须先过 typeof 安检才能操作 ===`（分别传入 `"  coffee  "`、`2026`、`null`，安全分支处理零崩溃）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（亲手体验 `unknown` 门卫拦截未安检操作）**：
    - **实验动作**：在安全函数 `formatSafeInput(rawInput: unknown)` 里，临时在 `if (typeof rawInput === "string")` 之前多写一行 `console.log(rawInput.toUpperCase());` 并保存，运行 `typecheck`。
    - **预期触发**：`TS18046: 'rawInput' is of type 'unknown'.`
    - **教学领悟**：`unknown` 不会替你乱猜类型，它死守“不验明正身绝不放行”的底线，迫使你写出安全的运行时分支代码。
  - **实验 B（目睹把 `unknown` 改成 `any` 后的虚假安全感）**：
    - **实验动作**：在 `formatSafeInput` 中临时将未安检的那一行保留并把参数改成 `rawInput: any // @ts-expert-allow-any: 临时实验`（演示后立即还原），先跑 `typecheck` 看到零报错，再跑 `start` 亲眼目睹处理数字 `2026` 时当场抛 `TypeError: rawInput.toUpperCase is not a function` 崩溃！
    - **教学领悟**：`any` 不是帮你“修好了 Bug”，而是把安检警报器的电池抠掉了，把炸弹原封不动留到了用户手机/服务器上爆炸。

---

## 6. 实战项目增量规划（P1 首次初始化）

- **目标项目**：`projects/p1-cli-expense-tracker/`（包名：`@ts-expert/p1-cli-expense-tracker`）
- **本课增量定位**：正式搭建 **P1：CLI 个人记账与预算分析引擎** 的最小工程骨架与**核心领域基础类型契约**（纯用 L05 已学到的基础类型、字面量类型、联合类型 `|`、交叉类型 `&` 与 `unknown` 安全解析，不提前偷跑 L06 `interface`/`readonly` 或 L07 可辨识联合）。
- **拟新增文件清单**：
  - `[新增]` `projects/p1-cli-expense-tracker/package.json` — 声明包名 `@ts-expert/p1-cli-expense-tracker`、ESM `"type": "module"`、`typecheck` 与 `start` 脚本
  - `[新增]` `projects/p1-cli-expense-tracker/tsconfig.json` — 继承 `../../tsconfig.base.json`，覆盖 `src/**/*.ts`
  - `[新增]` `projects/p1-cli-expense-tracker/README.md` — 介绍 P1 项目业务定位、L05–L11 演进清单及运行验收命令
  - `[新增]` `projects/p1-cli-expense-tracker/src/types/expense.ts` — 定义记账核心基础类型：
    - 字面量联合：`TransactionKind`（`"expense" | "income"`）、`ExpenseCategory`（`"food" | "transport" | "housing" | "entertainment" | "study" | "other"`）、`CurrencyCode`（`"CNY" | "USD"`）
    - 拆分再交叉组合：`RecordMeta`（`id`、`createdAt`）与 `ExpensePayload`（`kind`、`category`、`amountCents`、`currency`、`note`）通过 `&` 组合成完整账单类型 `ExpenseRecord = RecordMeta & ExpensePayload`（注：金额采用整数“分” `amountCents` 存储，顺带渗透避免浮点数精度坑的企业直觉）
    - 简易 `unknown` 安全解析辅助函数 `normalizeRawNote(raw: unknown): string`（用于示范外部原始备注必须经 `unknown` + `typeof` 清洗）
  - `[新增]` `projects/p1-cli-expense-tracker/src/index.ts` — 使用 `import type` 与 `.js` 后缀导入领域类型，构造 3 条强类型样本记账记录（含经 `normalizeRawNote` 清洗的外部备注）并格式化打印首版 CLI 账单预览清单，为 L06 接入纯函数增删查与分类统计打好地基。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck`（零报错，退出码 0）
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start`（清晰打印 3 条格式化账单记录与币种/金额预览，退出码 0）
  - `pnpm run verify:projects` 与 `pnpm run verify:all`（全部 Demo 与 P1 全部通过）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 类型即值的集合（Types as Sets） | 第 3.1 节 | 把每个 TypeScript 类型理解成“所有允许放入的合法值构成的集合”，小集合可安全放进大集合 |
| 字面量类型（Literal Type） | 第 3.1 节 | 只允许取某一个精确具体值（如 `"food"`、`200`、`true`）的单元素“VIP 专属类型” |
| 类型推导与类型拓宽（Type Inference / Type Widening） | 第 3.2 节 | TS 根据初始值自动猜出类型叫推导；`let` 变量因后续可改值而被自动放宽为宽泛基础类型叫拓宽 |
| 联合类型（Union Type, `\|`） | 第 3.3 节 | 用竖线 `\|` 连接多个类型表示“或”关系（并集），只要满足其中任意一种就允许通过 |
| 类型收窄（Type Narrowing） | 第 3.3 节 | 编译器顺着 `if (typeof ...)` 等条件分支，把宽泛类型逐步缩小为更确定具体类型的分析过程 |
| 交叉类型（Intersection Type, `&`） | 第 3.4 节 | 用 `&` 连接多个类型表示“且”关系（交集），值必须同时满足所有类型的全部约束条件 |
| 空集类型（`never`） | 第 3.1 / 3.4 节 | 不包含任何合法值的空集合类型（如 `string & number`），任何值都无法赋给它 |
| 顶层安全类型（`unknown`） | 第 3.5 节 | 包含所有合法值的安全“全集”类型，什么都能收进来，但必须先收窄验明正身后才能操作 |
| 任意类型逃生舱（`any`）与隐式 `any` | 第 3.5 节 | 彻底关闭当前变量静态类型检查且会传染下游的危险开关；未标类型且猜不出时触发的叫隐式 `any` |
| 类型断言（Type Assertion, `as`） | 第 3.5 节 | 程序员强制告诉编译器“别管了，听我的把它当成某类型”的声明，不执行任何运行时校验 |
| 仅类型导入（`import type`）与 `NodeNext` 扩展名 | 第 6.2 节 | `import type` 显式声明只引入编译期类型蓝图，擦除后不留痕迹；`NodeNext` 要求相对导入按编译后目标写 `.js` 后缀 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid）**：
  1. **图 1（`flowchart TB`）**：类型即集合的“宽窄包容阶梯图”（`never` 空集 → 字面量 `"food"` → 字面量联合 `"food" | "transport"` → 宽泛基础类型 `string` → 安全全集 `unknown`，标注“小集合可安全赋给大集合，反向被拦”）。
  2. **图 2（`flowchart LR`）**：交叉类型 `&` 的“招聘全栈条件”直观对比图（左侧原始值 `string & number → never`，右侧对象 `RecordMeta & ExpensePayload → 同时具备两组全部必填字段`）。
  3. **图 3（`flowchart LR`）**：`any` 毒药传染链路 vs `unknown` 安检门卫链路双轨对比图（清晰标出 `tsc` 检查点与 Node 运行时结果差异）。
- **高频报错 FAQ 预判（4 条）**：
  1. `TS2345` / `TS2322`：明明写着 `let cat = "food"`，传给 `ExpenseCategory` 却报错“不能把 `string` 赋给字面量联合”？（`let` 类型拓宽陷阱与修复法）
  2. `TS2339`：联合类型 `string | number` 上直接调用 `.toUpperCase()` 或 `.toFixed()` 报“属性不存在”？（共有能力法则与 `typeof` 收窄）
  3. `TS18046`：`'x' is of type 'unknown'`，怎么修才不沦落到写 `any`？（`typeof` 收窄与严禁随手 `as`）
  4. `TS1484` / `TS2834`：在 P1 多文件项目里导入类型时报错“必须使用 `import type`”或“相对路径需要 `.js` 扩展名”？（本仓库严格 `verbatimModuleSyntax` + `NodeNext` 规则一步修复法）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 判断 4 组“小集合 ↔ 大集合”赋值是否通过（含 `const` vs `let` 与 `never`/`unknown`）；② 判断对象交叉 `&` 与原始值交叉 `&` 的结果与缺字段表现。
  - 排错/读代码题（2 题）：① 找出一段联合类型漏做 `typeof` 收窄导致 `TS2339` 的代码并修复；② 审查一段模拟 AI 生成的带 `: any` 代码，指出其传染风险并改写成 `unknown` 安全版本。
  - 动手拓展题（1 题）：在 P1 `projects/p1-cli-expense-tracker/src/types/expense.ts` 基础上思考并本地临时演练新增一个 `"medical"` 医疗分类及一条新样本账单，运行 `typecheck` + `start` 验收后还原（或按指引验证字面量联合的扩展安全性）。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段一：新手期，并落盘 `curriculum-roadmap.md` L05 切入点）：
  - **主题**：**审查 AI 生成代码中的隐式/显式 `any`（新手第一道代码安检关）**。
  - 绿灯用法：当自己遇到 `TS2322` / `TS18046` 时，用报错诊断模板让 AI 解释集合包含关系，**绝不接受 AI 顺手给参数加上 `: any` 或 `as any` 糊弄过关**；拿到任何 AI 示例片段，养成先用 `Ctrl+F` 搜一遍 `any` 和 `as ` 的习惯。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（共 4 组），并规划了 P1 首次初始化增量
- [x] 本文件仅做分析设计，未越权编写正文或源码
