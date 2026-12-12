# Step 1 单课深度分析文档：`L08` - `泛型不是玄学：从“类型参数”到约束与常用工具类型`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L08` / `lessons/phase-01-ts-core/L08-generics-constraints-and-utility-types/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker` |
| **前序依赖课程** | `L05`（类型即值的集合、字面量联合、`unknown` 与严禁 `any`）、`L06`（`interface`、`readonly`、可选属性 `?`、`exactOptionalPropertyTypes`、数组高阶方法与 `noUncheckedIndexedAccess`）、`L07`（类型收窄、可辨识联合、`assertNever` 与 `Result<T, E>` 泛型占位符预览） |
| **本课明确不讲（Scope Out）** | ① 分布式条件类型（`T extends U ? X : Y`）、`infer` 类型提取、映射修饰符移除（`-readonly` / `-?`）与递归类型 `DeepReadonly`（均留到 **`L09`** 专题拆解）；② 泛型 React UI 组件（如 `DataTable<T>`，留到 **`L15`**）；③ `class` 泛型与装饰器（留到 **Phase 4 NestJS**）；④ 运行时外部 JSON 校验与 Zod（留到 **`L10`**）；⑤ 协变/逆变（Variance）形式化类型论术语（避免制造不必要的新手心理负担） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用“带占位符的饼干模具”和“函数值参数 vs 类型参数”的双通道直觉，向别人说清**泛型（Generics）**为什么既能消除重复代码，又比 `unknown`（丢类型）和 `any`（关安检）更安全。
2. 能独立编写带**类型参数（`<T>`）**、**泛型约束（`T extends ...`）**与 **`keyof` 索引访问类型（`T[K]`）**的泛型函数与泛型接口，并能利用编译器自动推导省去多余尖括号。
3. 能熟练在真实业务中使用 5 大高频内置**工具类型（Utility Types）**：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`，并能读懂并手写简化版 `MyPick` 与更防呆的强约束版 `MyOmit`。
4. 能在 `projects/p1-cli-expense-tracker` 中抽象零业务耦合的通用泛型集合工具模块（`filterItems`、`paginateItems`、`groupBy`），并用 `Partial`/`Pick`/`Record` 消除重复类型声明，完整通过 `typecheck` 与运行验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：类型参数直觉<br/>泛型函数与泛型接口 &lt;T&gt;"] --> K2["核心点 2：泛型约束 extends<br/>给模具设定最低准入门槛"]
  K2 --> K3["核心点 3：keyof 与索引访问 T[K]<br/>把对象键名收编为类型白名单"]
  K3 --> K4["核心点 4：高频内置工具类型<br/>Partial / Pick / Omit / Record / ReturnType"]
  K4 --> K5["核心点 5：手写 MyPick / MyOmit<br/>极简映射遍历与强约束防拼错"]
  K5 --> K6["项目落地：P1 通用泛型集合工具<br/>filterItems / paginateItems / groupBy"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 泛型函数、泛型接口与类型实参自动推导（对比复制粘贴、`unknown`、`any`） | `L2 抽象模型` | 痛点反例 + 饼干模具类比 + 双通道参数图解（值参数 vs 类型参数） | `是（L08-D01）` |
| 2 | 泛型约束（`T extends { readonly id: string }`）与“为何无约束时不能乱读属性” | `L3 反直觉陷阱` | 集合子集直觉 + 改错实验（删去 `extends` 立刻触发 `TS2339`） | `是（L08-D01）` |
| 3 | `keyof T`、受约束双泛型 `<T, K extends keyof T>` 与索引访问类型 `T[K]` | `L3 反直觉陷阱` | 键名自动提取白名单类比 + 改错实验（拼错键名触发 `TS2345`） | `是（L08-D01）` |
| 4 | 五大高频内置工具类型：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`（以及 `typeof` 在类型位取函数类型） | `L2 抽象模型` | 合同复印加工厂类比 + 场景对照表 + 改错实验（`Record` 漏键报 `TS2741`） | `是（L08-D02）` |
| 5 | 手写简化版 `MyPick` 与强约束 `MyOmit`（极简映射遍历 `[P in K]` 预览 + 内置 `Omit` 拼写盲区揭秘） | `L3 反直觉陷阱` | 逐字符拆解 2 行源码 + 改错实验（`MyOmit` 拦截拼错键 `TS2344` vs 官方 `Omit` 放行） | `是（L08-D02）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：看见尖括号 `<T>` 就发懵，以为 `T` 是某种神秘的新数据类型或运行时变量
- **错误直觉**：很多初学者误以为 `T` 是 TypeScript 内置的特殊关键词（像 `string`/`number` 一样），或者以为运行时真的会有一个叫 `T` 的变量在内存里传来传去；看到 `<T, K>`、`<TData, TError>` 多个字母时直接大脑宕机。
- **高频卡壳场景**：写函数时不知道 `<T>` 该放哪里（放函数名后面还是括号里？），调用时纠结每次是不是都得手动敲 `wrapValue<string>("hello")`，甚至试图在函数体里写 `console.log(T)`。
- **生活化类比**：把普通函数想象成一台**“给原料做加工的普通机器”**，圆括号 `(...)` 传的是**运行时原料（值参数）**；而泛型函数是一台**“可换模具的万能成型机”**，尖括号 `<T>` 传的是**编译期模具规格（类型参数）**——`T` 只是“Type（类型）”的习惯简写，就像数学里的未知数 `x`，你叫它 `<Item>` 或 `<TData>` 效果完全一样，而且大多数时候你把原料往圆括号里一放，TS 会自动量出它的规格并帮你选好模具（类型参数推导）。
- **类比边界提醒**：工厂模具是真实存在的金属铁块；而 TypeScript 的 `<T>` 像 `L02` 学过的其他类型标注一样，**只存在于编译期安检阶段**，代码运行前会被彻底擦除，运行时内存里不存在任何叫 `T` 的东西，因此绝不能在运行时写 `typeof T` 或 `console.log(T)`。

### 盲区 2：以为“泛型约束 `T extends X`”是“面向对象继承”，且不理解为什么没加约束就不能读 `item.id`
- **错误直觉**：看到 `extends` 英文词，容易联想到 `L06` 接口继承或别的语言里的“类继承”；写泛型函数 `function getId<T>(item: T)` 时，觉得“我调用时明明会传带 `id` 的对象啊，为什么函数体里读 `item.id` 就红线报 `TS2339`？”
- **高频卡壳场景**：在泛型函数体内尝试读取 `item.id` 或 `value.length` 触发 `TS2339`，慌乱之下把参数改成 `any` 来消红线。
- **生活化类比**：把泛型约束 `T extends { readonly id: string }` 理解为**“模具入料口的最低安检门槛”**，对照 `L05`“类型是值的集合”，`extends` 在这里读作**“必须是……的子集（至少具备这些结构）”**。如果你没装门槛，调用方完全可能往函数里塞一个数字 `42` 或 `null`，编译器为了保护安全，在函数体里绝不允许你假设 `T` 一定有 `.id`；一旦挂上 `T extends { readonly id: string }` 门槛，既拦住了不合规格的 `42`，又把 `item` 的所有其他额外字段（比如 `title`、`amountCents`）原封不动保留给返回值！
- **类比边界提醒**：注意区分两处 `extends` 的语境——`interface A extends B` 是在**拼装扩充新合同**；而 `<T extends B>` 是在**限制类型参数 `T` 的合法取值范围**（只要结构满足 `B` 的最小要求即可，不需要原对象显式写 `extends`）。

### 盲区 3：分不清运行时 `typeof` 与类型位 `typeof`，以及把 `Omit` 当成绝对不会拼错字段的“防错神盾”
- **错误直觉**：① 看到 `ReturnType<typeof createSummary>` 时大惑不解：“`L02` 不是说 `typeof` 是运行时返回 `"string"`/`"function"` 的运算符吗？怎么塞进尖括号里了？”② 以为内置 `Omit<User, "passwrod">` 像 `Pick` 一样会帮自己检查字段名有没有拼错。
- **高频卡壳场景**：用 `ReturnType<createSummary>` 直接传函数值名报 `TS2749: 'createSummary' refers to a value, but is being used as a type here`；或者重构删改字段名后，`Omit<User, "oldFieldName">` 依然绿灯通过，导致敏感字段意外泄露。
- **生活化类比**：
  - `typeof` 就像英文里同一个词在不同房间有不同职责：站在**代码执行区（值空间）**时，它是运行时材质检测仪（吐出 `"string"` 等文字）；站在**类型标注区（类型空间，如 `type X = ...` 或 `<...>` 内）**时，它是编译器专用的“类型提取照相机”，负责把某个现成变量或函数的静态类型签名拍下来。
  - `Omit` 和 `Pick` 就像“黑名单剔除”与“白名单摘抄”：官方标准库为了兼容极少数动态对象场景，把 `Omit<T, K>` 的黑名单 `K` 放宽成了几乎任何键名都能写（`keyof any`），哪怕你把黑名单里的名字拼错了，剔除完原封不动保留敏感字段它也不会提醒！而自己包一层带 `K extends keyof T` 约束的 `MyOmit` 就能立刻拦截拼错。
- **类比边界提醒**：类型空间的 `typeof` 绝不会出现在最终编译出的 JS 代码里，也不会在运行时执行目标函数；它只在编译期读取你写好的静态函数签名。

### 盲区 4：以为工具类型（`Partial`、`Pick`、`Omit`）会在运行时自动帮你删掉或复制对象属性
- **错误直觉**：写了 `const publicUser: Omit<UserAccount, "passwordHash"> = fullUser;` 后，以为 TypeScript 在运行时已经贴心地把 `passwordHash` 字段从对象里删掉了，直接拿 `JSON.stringify(publicUser)` 发给前端或打印日志，酿成敏感信息泄露事故！
- **高频卡壳场景**：把完整数据库记录赋给 `Pick` 或 `Omit` 类型变量，运行时打印对象发现敏感字段赫然还在。
- **生活化类比**：`Pick`/`Omit` 类型标注就像**给一份厚档案袋贴上一张“仅允许阅读第 1–3 页”的封条（编译期视图契约）**，它能阻止你的 TS 代码去读 `publicUser.passwordHash`，但**不会自动拿剪刀把第 4 页撕掉**！要真正剔除运行时敏感字段，必须靠 JS 代码亲手构造只包含公开字段的新对象。
- **类比边界提醒**：这是 `L02`“类型擦除”原则在工具类型上的直接延伸——所有工具类型都是 100% 编译期类型变换，零运行时开销，也零运行时数据清洗能力。

---

## 5. 最小化独立 Demo 详细规划

### Demo 1：`demos/L08-D01-generics-and-constraints/`
- **包名**：`@ts-expert/demo-l08-d01-generics-and-constraints`
- **单一教学目标**：通过 3 组递进极简实验，看透泛型函数/接口如何保留精确类型、`extends` 约束如何为模具设立安全准入门槛、以及 `<T, K extends keyof T>` 如何实现零拼错属性读取。
- **剥离的噪音与预计规模**：剥离记账业务与 CLI 交互，仅用简短的 `BookItem` / `MemberItem` 演示；核心源码 `src/index.ts` 预计 **95–110 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L08`
- **预期输出结构**：
  - `=== 实验 1：为什么需要泛型？保留精确类型 vs unknown 丢失类型 ===`（演示泛型 `wrapInBox<T>` 自动推导与 `PageResult<T>` 泛型容器接口）
  - `=== 实验 2：泛型约束 extends——给模具装上最低准入门槛 ===`（演示 `findById<T extends { readonly id: string }>` 同时服务书籍列表与会员列表，且返回值保留完整字段类型）
  - `=== 实验 3：keyof 与索引访问类型 T[K]——零拼错动态取值 ===`（演示 `getProperty<T, K extends keyof T>(obj: T, key: K): T[K]` 返回精确属性类型）
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（删掉 `extends` 约束）**：
    - **实验动作**：把 `findById<T extends { readonly id: string }>` 改成无约束的 `findById<T>`，保存后运行 `typecheck`。
    - **预期触发**：在 `item.id === targetId` 处触发 `TS2339: Property 'id' does not exist on type 'T'`。
    - **教学领悟**：没有约束时 `T` 可能是任意类型（哪怕是 `number`），编译器拒绝盲目访问 `.id`；`extends` 是告诉编译器“进入本函数的类型至少必须包含 `id: string`”。
  - **实验 B（传入对象上不存在的键名）**：
    - **实验动作**：把 `getProperty(book, "title")` 中的 `"title"` 故意拼错成 `"titl"`，保存后运行 `typecheck`。
    - **预期触发**：触发 `TS2345: Argument of type '"titl"' is not assignable to parameter of type '"id" | "title" | "priceCents"'`。
    - **教学领悟**：`keyof BookItem` 会自动把接口的全部键名变成字面量联合白名单；一旦字段改名或手误拼错，编译期瞬间亮红灯。

### Demo 2：`demos/L08-D02-utility-types-and-my-pick-omit/`
- **包名**：`@ts-expert/demo-l08-d02-utility-types-and-my-pick-omit`
- **单一教学目标**：通过 1 份 `UserAccount` 契约串讲 5 大高频内置工具类型（`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`），并手写极简版 `MyPick` 与强约束 `MyOmit`，同时揭示类型擦除下“工具类型不会自动清洗运行时敏感字段”的真相。
- **剥离的噪音与预计规模**：不引入数据库或 HTTP，仅用内存 `UserAccount` 对象演示类型派生、键全覆盖字典与极简手写实现；核心源码 `src/index.ts` 预计 **95–115 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L08`
- **预期输出结构**：
  - `=== 实验 1：Partial / Pick / Omit 零复制派生业务契约 ===`（演示更新补丁 `Partial`、公开卡片 `Pick`、剔除敏感字段 `Omit` 与显式运行时构造脱敏对象）
  - `=== 实验 2：Record 强制全覆盖字典与 ReturnType 零手写提取 ===`（演示 `Record<UserRole, string>` 映射表 + `ReturnType<typeof buildUserSummary>` 自动跟随函数返回值）
  - `=== 实验 3：揭开黑盒——手写 3 行 MyPick 与强约束 MyOmit ===`（对比手写 `MyPick` / `MyOmit` 产出完全等价的类型安全契约，并演示 `MyOmit` 相对内置 `Omit` 的防拼错优势）
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（破坏 `Record` 的全键覆盖）**：
    - **实验动作**：在 `ROLE_LABELS: Record<UserRole, string>` 中故意删掉 `viewer: "只读成员",` 一行，保存后运行 `typecheck`。
    - **预期触发**：触发 `TS2741: Property 'viewer' is missing in type '{ admin: string; member: string; }' but required in type 'Record<UserRole, string>'`。
    - **教学领悟**：用 `Record<联合类型, 值类型>` 写映射表，比手写 `if-else` 更简洁，且新增角色时编译器会自动逼你补全映射，绝不遗漏。
  - **实验 B（对比 `MyOmit` 与内置 `Omit` 对拼错键名的反应）**：
    - **实验动作**：把 `type SafePublicUser = MyOmit<UserAccount, "passwordHash">;` 中的 `"passwordHash"` 故意拼错成 `"passwordHsh"`，保存后运行 `typecheck`。
    - **预期触发**：触发 `TS2344: Type '"passwordHsh"' does not satisfy the constraint 'keyof UserAccount'`（同时在正文/README 中对照指出：若用官方 `Omit<UserAccount, "passwordHsh">`，编译居然直接放行，敏感字段 `passwordHash` 会原封不动留在类型里！）。
    - **教学领悟**：真正理解 `K extends keyof T` 约束的工程价值，以及“读懂工具类型源码后你就能写出比默认工具更严谨的企业级辅助类型”。

---

## 6. 实战项目增量规划（Phase 1：`projects/p1-cli-expense-tracker`）

- **目标项目**：`projects/p1-cli-expense-tracker/`
- **增量定位**：严格对齐 `curriculum-roadmap.md` 的 L08 规划——“抽象 P1 的通用过滤/分页/分组泛型工具函数”，并用本课工具类型（`Partial` / `Pick` / `Record`）消除 P1 领域类型的重复定义与硬编码映射，同时与 `L07` 的 `Result<T, E>`、`CliCommand`、`assertNever` 无缝衔接。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p1-cli-expense-tracker/src/utils/collection.ts` — 零业务耦合的通用泛型集合工具模块：
    - `PaginationOptions` 接口与 `PageResult<T>` 泛型分页结果接口；
    - `PaginationError` 可辨识联合错误（`INVALID_PAGE` / `INVALID_PAGE_SIZE`）；
    - `filterItems<T>(items: readonly T[], predicate: (item: T) => boolean): readonly T[]`；
    - `paginateItems<T>(items: readonly T[], options: PaginationOptions): Result<PageResult<T>, PaginationError>`（正整数页码与每页条数校验，基于 `.slice()` 不可变切片）；
    - `groupBy<T, K extends string>(items: readonly T[], selectKey: (item: T) => K): Partial<Record<K, readonly T[]>>`（基于 `Object.hasOwn` 防原型键误判，不可变分组返回只读字典）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/types/expense.ts` — 用本课工具类型升级领域契约：
    - 用 `Record<ExpenseCategory, string>` 新增 `EXPENSE_CATEGORY_LABELS` 全分类中文标签字典（新增分类漏填标签直接编译报错）；
    - 用 `Partial<Pick<ExpensePayload, "kind" | "category" | "currency">>` 配合接口继承重构 `ExpenseFilter`（消除与 `ExpensePayload` 的重复字段声明，保持完全向后兼容）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/types/result.ts` — 将 `PaginationError` 并入 `LedgerError`（或扩展错误格式化），并在 `formatLedgerError` 中补齐对应 `case` 分支（`assertNever` 自动校验零遗漏）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/services/expense-ledger.ts` — 让 `queryExpenses` 底层复用泛型 `filterItems`，并新增 `paginateExpenses`（组合 `queryExpenses` + `paginateItems`）与 `groupExpensesByCategory`（组合 `groupBy`）两个纯函数。
  - `[修改]` `projects/p1-cli-expense-tracker/src/types/command.ts` & `src/services/command-dispatcher.ts` — 在 `CliCommand` / `CommandSuccess` 中新增 `paginate`（分页查询账单）与 `group`（按分类分组浏览账单）两条强类型命令，由 `executeCommand` 穷尽分发。
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts` & `README.md` — 在演示命令队列中新增分页浏览（含合法第 1/2 页 + 越界空页 + 非法 `page: 0` 错误拦截）与按分类分组展示（使用 `EXPENSE_CATEGORY_LABELS` 渲染中文分类名），更新 `README.md` 进度说明。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 0 报错退出码 `0`
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start` → 清晰输出新增、筛选、汇总、删除、分页（第 1 页/第 2 页）、按分类中文标签分组以及全部非法边界拦截结果（含 `INVALID_PAGE`）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 以下清单已逐条核对 [docs/glossary.md](../../../docs/glossary.md)（目前 116 条，覆盖 L01–L07），确保全部为本课首次正式系统讲授的新术语（`L07` 仅做过 `Result<T, E>` 的“泛型占位符预览”，本课正式系统定义泛型相关概念）。

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :---: | :--- |
| 泛型与类型参数（Generics / Type Parameter） | 第 3.1 节 | 写在尖括号 `<T>` 里的“类型占位符”，让一个函数或接口像可换模具的机器一样按需适配不同数据类型 |
| 类型实参推导（Type Argument Inference） | 第 3.1 节 | 调用泛型函数时不用手动写尖括号，编译器根据你传入的值参数自动反推出 `<T>` 具体是什么类型 |
| 泛型接口 / 泛型容器（Generic Interface） | 第 3.1 节 | 带类型参数的 `interface` 模板（如 `PageResult<T>`），用来包装任意类型的统一数据结构 |
| 泛型约束（Generic Constraint, `extends`） | 第 3.2 节 | 写在 `<T extends 某形状>` 里的准入门槛，规定传入的类型参数至少必须具备某些字段或属于某个集合 |
| 键名查询运算符（`keyof` Operator） | 第 3.3 节 | 提取一个对象类型所有属性名、并自动拼成字面量联合类型（如 `"id" \| "title"`）的编译期运算符 |
| 索引访问类型（Indexed Access Type, `T[K]`） | 第 3.3 节 | 在类型层面写作 `对象类型[键类型]`（如 `BookItem["priceCents"]` 或 `T[K]`），用来查出对应属性的值类型 |
| 工具类型（Utility Types） | 第 3.4 节 | TypeScript 官方内置的一组“现成类型加工模具”，用于基于已有类型快速派生出新类型而无需重复抄写 |
| 部分可选与全必填工具（`Partial<T>` / `Required<T>` / `Readonly<T>`） | 第 3.4 节 | 分别把类型 `T` 的所有顶层属性批量变成可选 `?`、必填或只读 `readonly` 的内置工具类型（均为浅层变换） |
| 摘抄与剔除工具（`Pick<T, K>` / `Omit<T, K>`） | 第 3.4 节 | `Pick` 按白名单从 `T` 中挑出指定字段；`Omit` 按黑名单从 `T` 中剔除指定字段（注意官方 `Omit` 不校验 `K` 拼写） |
| 键值对字典类型（`Record<K, V>`） | 第 3.4 节 | 规定对象“所有键必须来自 `K`、所有值都为 `V`”的字典契约；当 `K` 是字面量联合时，会强制检查一个键都不能漏 |
| 返回值提取与类型位 `typeof`（`ReturnType<T>` / Type-space `typeof`） | 第 3.4 节 | 类型空间 `typeof fn` 提取函数的静态签名，`ReturnType<...>` 再从中取出它的返回值类型，免去手工重复同步 |
| 简单映射遍历与 `Exclude` 预览（Mapped Type `[P in K]` / `Exclude<T, U>`） | 第 3.5 节 | `[P in K]: T[P]` 像编译期小循环，把联合键 `K` 里的每个键名 `P` 依次抄成新对象属性；`Exclude` 用于从联合中剔除成员（原理见 `L09`） |
| 谓词函数与分页切片（Predicate Function / `Array.prototype.slice`） | 第 6 节 | 谓词函数指返回 `boolean` 的条件判断回调；`arr.slice(start, end)` 无副作用截取数组子区间（含头不含尾，绝不改原数组） |
| 自有属性检测（`Object.hasOwn`） | 第 6 节 | ES2022/ES2023 内置方法，用于安全检查某个键是不是对象自身直接拥有的属性，避免误读原型链上自带的 `toString` 等同名方法 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张核心 Mermaid 图）**：
  1. **图解 1（`flowchart LR`）**：泛型函数的“双通道传参”机制图——上方为**编译期类型通道**（尖括号 `<T>` / 自动推导 → 经 `extends` 安检门槛 → 锁定输入与返回值精确类型 → 运行前擦除），下方为**运行时数据通道**（圆括号实参值 → 函数体真实逻辑 → 返回值），彻底打通新手对 `<T>` 与 `(...)` 的心智隔离。
  2. **图解 2（`flowchart TD`）**：五大常用工具类型决策树——“想基于现有接口 `User` 派生新契约，该选哪个工具？”（全变可选 → `Partial`；白名单选几个字段 → `Pick`；黑名单去几个字段 → `Omit`/`MyOmit`；按枚举建全覆盖映射表 → `Record`；同步某函数返回类型 → `ReturnType<typeof fn>`）。
- **高频报错 FAQ 预判（4 条）**：
  1. `TS2339: Property 'id' does not exist on type 'T'`（泛型函数内访问属性但未加 `extends` 约束）
  2. `TS2749: '...' refers to a value, but is being used as a type here`（把函数值直接塞进 `ReturnType<fn>` 忘了加类型位 `typeof`）
  3. `TS2345` / `TS2344`（使用 `keyof` 或 `MyOmit` 时传入拼错键名，以及与 `noUncheckedIndexedAccess` / `Partial<Record<K, V>>` 查表得 `undefined` 时的判空处理）
  4. 运行时敏感字段泄露坑（误以为 `Omit<User, "passwordHash">` 会在运行时帮自己删掉属性，打印 JSON 时依然泄露）
- **阶梯式自测考点**：
  - **基础概念题（2 题）**：① 对比用 `any`、用 `unknown`、用泛型 `<T>` 写 `getFirstItem` 函数的本质区别；② 为什么 `Omit<User, "passwordHash">` 不会在运行时自动删除 `passwordHash`，生产代码该怎么配合处理？
  - **排错/读代码题（2 题）**：① 找出一段漏写 `extends` 约束且漏写类型位 `typeof` 的泛型/工具类型代码里的 2 处编译报错并修复；② 给定 `MyOmit` vs 内置 `Omit` 传入拼错键名的代码，判断谁会报错、报错码是什么以及为什么。
  - **动手拓展题（1 题）**：基于 `projects/p1-cli-expense-tracker/src/utils/collection.ts` 的设计风格，独立编写一个通用的泛型 `pluckField<T, K extends keyof T>(items: readonly T[], key: K): readonly T[K][]` 或按币种分组的调用练习，并用 `tsc --noEmit` 验证类型自动推导结果。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段一·新手期）：
  - **绿灯**：把看不懂的复杂泛型报错或第三方库函数签名贴给 AI，要求用“值参数 vs 类型参数”拆解每一步类型是怎么推导出来的；自己写完泛型函数后让 AI 检查“是否存在多余的手动类型参数或可以用 `Pick`/`Partial`/`Record` 简化的重复类型”。
  - **红灯**：严禁为了躲避泛型约束报错让 AI 往代码里塞 `any` 或 `as unknown as T` 强转；严禁照抄 AI 一口气堆出来的 3 层嵌套条件类型“炫技泛型”（下节 `L09` 会专门讲识别 AI 过度类型体操的红线）。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个 Demo，共 4 组 Break-It Lab）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
