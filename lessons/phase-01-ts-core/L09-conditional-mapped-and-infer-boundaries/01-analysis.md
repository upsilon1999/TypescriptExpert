# Step 1 单课深度分析文档：`L09` - `类型体操的底层原理：条件类型、映射类型与 infer 实用边界`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L09` / `lessons/phase-01-ts-core/L09-conditional-mapped-and-infer-boundaries/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker` |
| **前序依赖课程** | `L05`（类型即值的集合、`never` 空集、`unknown`、字面量与联合类型）、`L06`（`readonly` 浅层只读与不可变数据）、`L07`（可辨识联合与 `Result<T, E>`）、`L08`（泛型 `<T>`、`extends` 约束、`keyof`、索引访问 `T[K]`、五大常用工具类型、`[P in K]` 简单映射与 `Exclude` 预览） |
| **本课明确不讲（Scope Out）** | 1. `Promise` 的运行时事件循环、微任务队列与 `async/await` 异步编程（留给 `L10`，本课拆解 `Awaited<T>` 时仅把 `Promise<T>` 当作预习的泛型包装盒）；<br/>2. 外部 JSON 运行时校验与 Zod（留给 `L10`）；<br/>3. 炫技型图灵完备类型体操（如纯类型四则运算、SQL 字符串解析器、深路径 `"a.b[0].c"` 递归解析），本课明确将其列为企业业务代码禁区；<br/>4. Vitest 自动化单元测试编写（留给 `L11`）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **看透条件类型与自动分发机制**：能用“编译期类型分拣机”直觉手写简化版 `MyExclude<T, U>` 与 `MyExtract<T, U>`，并说清裸类型参数 `T extends U` 为何会自动拆开联合逐个检测，以及何时用 `[T] extends [U]` 关闭分发。
2. **驾驭映射类型修饰符与递归只读**：能使用 `+readonly` / `-readonly` / `+?` / `-?` 精准增删属性修饰符，并手写可正确保护嵌套对象、数组与函数的 `DeepReadonly<T>`。
3. **掌握 `infer` 局部变量提取技巧**：能看懂并用 `infer` 手写 `MyReturnType<T>`、`ElementOf<T>` 与递归拆壳版 `MyAwaited<T>`，彻底破除内置工具类型的黑盒感。
4. **守住企业级“类型复杂度停手红线”并落地 P1**：能一眼识别过度炫技（含 AI 生成）的不可读复杂泛型并将其重构为清晰扁平的派生工具，在 `projects/p1-cli-expense-tracker` 中完成报表模块的清晰类型派生工具与 `report` 命令集成，通过严格类型检查与运行验证。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：条件类型与分布式分发<br/>T extends U ? X : Y 与 MyExclude"] --> K2["核心点 2：映射类型修饰符与递归<br/>-readonly / -? / 键重映射与 DeepReadonly"]
  K2 --> K3["核心点 3：infer 编译期拆箱提取<br/>MyReturnType / ElementOf / MyAwaited"]
  K3 --> K4["核心点 4：企业工程停手红线<br/>炫技体操反例 vs 扁平可读派生"]
  K4 --> K5["核心点 5：P1 报表类型派生实战<br/>type-utils / report / report 命令"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 条件类型（`T extends U ? X : Y`）与分布式条件类型（Distributive Conditional Types）及 `[T] extends [U]` 关分发 | `L3 反直觉陷阱` | 物流分拣机类比 + Mermaid 分发拆箱图 + 手写 `MyExclude` + 改错实验 | `是`（`D01`） |
| 2 | 映射类型修饰符（`+readonly`/`-readonly`/`+?`/`-?`）、同态映射与递归 `DeepReadonly<T>` | `L2 抽象模型` | 批量贴标机/撕标机类比 + 浅只读 vs 深只读对比 + 改错实验 | `是`（`D01`） |
| 3 | `infer` 类型推断占位符：拆解 `MyReturnType<T>`、`ElementOf<T>` 与递归 `MyAwaited<T>` | `L3 反直觉陷阱` | 快递单掏字段模板类比 + `Promise<T>` 包装盒预习说明 + 改错实验 | `是`（`D01`） |
| 4 | 企业工程红线：过度类型体操可读性灾难 vs 扁平语义派生（含识别 AI 炫技泛型） | `L3 反直觉陷阱` | 瑞士军刀 vs 专用工具类比 + 同需求正反报错实测对比 + 改错实验 | `是`（`D02`） |
| 5 | 键名过滤派生（`KeysOfValueType<T, V>`）与 `Result` 成功/错误类型提取落地 P1 报表模块 | `L2 抽象模型` | P1 报表数据流图 + 增量代码逐段拆解 + 终端运行验收 | `否`（直落 `P1`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：分不清“运行时三元 `? :`”与“编译期条件类型 `T extends U ? X : Y`”，更看不懂联合类型为何会自动拆开逐个判断
- **错误直觉**：把 `T extends U ? X : Y` 误以为会在代码运行时做 `if` 判断；或者以为把联合类型 `"a" | "b" | "c"` 塞进 `Exclude<T, "b">` 时，TS 是拿整个 `"a" | "b" | "c"` 去跟 `"b"` 做一次整体对比（从而疑惑为什么结果不是全灭而是精准留下了 `"a" | "c"`）。
- **高频卡壳场景**：写出 `type IsStringUnion<T> = T extends string ? "yes" : "no"`，传入 `string | number` 后本想得到单一的 `"no"`，结果竟然得到了 `"yes" | "no"`，完全摸不着头脑。
- **生活化类比**：把**分布式条件类型**比作机场行李分拣传送带——当你把一袋混装的联合包裹（`"a" | "b" | "c"`）倒上传送带（裸类型参数 `T`）时，分拣机会先把每个包裹拆开逐个过 X 光检测，再把每件过检后的结果重新装回结果袋里；而把 `T` 放进方括号元组 `[T] extends [U]`，就像用打包箱把整袋包裹封箱捆成一整件去过检，不再逐个拆散。
- **类比边界提醒**：真实物流分拣发生在运行期间且耗时；TS 条件类型与分发 100% 发生在编译期静态推导，运行前会被彻底擦除，且**仅当条件左侧是“裸类型参数 `T`”时才会触发自动分发**（一旦被包成 `[T]`、`T[]` 或不是泛型参数而是直接写死联合字面量，分发行为就会改变）。

### 盲区 2：以为 `Readonly<T>` 就能锁死整个嵌套对象，或写递归 `DeepReadonly<T>` 时忘记放行函数导致函数无法调用
- **错误直觉**：学完 `L08` 知道有 `Readonly<T>`，但觉得“给外层套了 `Readonly` 里面就安全了”；或者尝试手写递归映射类型时，直接判断 `T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T`，没意识到在 JS/TS 中**函数也属于 `object`**，结果把方法属性映射成了不可调用的空对象 `{}`！
- **高频卡壳场景**：写完 `DeepReadonly` 后试图把带回调函数的配置对象塞进去，调用 `config.onNotify()` 时突然报 `TS2349`（此表达式不可调用）。
- **生活化类比**：`Readonly<T>` 像是只在快递大纸箱外面贴了一圈封条（拆开里面的小盒子依然能乱动）；`DeepReadonly<T>` 像是海关拆箱把大箱、中箱、小盒层层全贴上只读封条，但遇到里面装的“电动小机器（函数）”时必须识别并原样放行，不能拿封条把机器开关糊死。
- **类比边界提醒**：无论 `Readonly<T>` 还是 `DeepReadonly<T>` 都仍是**纯编译期封条**，绝不会像 `Object.freeze` 那样在运行时修改内存属性描述符；同时还要注意递归不能无限兜圈子，必须遇到原始值或函数就停手（递归终止条件）。

### 盲区 3：看到 `infer R` 就发懵，不知道 `R` 从哪冒出来的、为什么不需要在尖括号 `<...>` 里声明
- **错误直觉**：习惯了泛型必须先在 `<T, R>` 里声明才能用，一看到 `T extends (...args: never[]) => infer R ? R : never`，立刻困惑：“`R` 又没在前面定义，是不是语法写错了？`infer` 到底是个函数还是关键字？”
- **高频卡壳场景**：把 `infer R` 误写到条件类型的 `false` 分支（冒号后面）或普通接口属性里，触发 `TS1338`（`'infer' declarations are only permitted in the 'extends' clause of a conditional type.`）。
- **生活化类比**：把 `infer R` 比作快递单上的“局部掏空取字框”——你先拿一张带镂空窗口的模板卡（`(...args: never[]) => [镂空窗口 R]`）去比对真实类型 `T`；如果格式对得上（进入 `?` 真分支），透过窗口露出来的那块类型文字就自动记作临时变量 `R` 供真分支使用；如果根本对不上（进入 `:` 假分支），窗口里啥也没匹配到，自然也就没有 `R`。
- **类比边界提醒**：`infer` 只能在条件类型的 `extends` 子句右侧书写，且捕获到的 `R` 只能在 `?` 后的真分支里使用；它不是运行时正则提取，也不改变函数或 `Promise` 的真实执行逻辑。

### 盲区 4：学了条件类型和 `infer` 后容易陷入“类型体操炫技陷阱”，或照单全收 AI 生成的 40 行晦涩嵌套泛型
- **错误直觉**：觉得“资深工程师的代码就应该写满多层嵌套 `? :`、单字母泛型和玄学类型推演，这样才显得专业”；看到 AI 生成的一大坨类型体操代码，虽然自己看不懂但见它暂时没报红就直接复制进项目。
- **高频卡壳场景**：两周后业务字段改了一个名字，编译器吐出 15 行层层嵌套的匿名类型对比报错，整个团队盯着屏幕看十分钟都定位不到真正改错的字段。
- **生活化类比**：基础工具类型和清晰小派生像是厨房里顺手的菜刀、削皮刀（拿起来就知道怎么用、坏了一秒能看出哪断了）；过度类型体操像是强行把微波炉、电钻和榨汁机焊成一台 20 个按钮的“全能神机”——演示时很酷，真要做饭时按错一个键连哪里冒烟都找不到。
- **类比边界提醒**：不是一概禁止条件类型、映射类型和 `infer`——开源基础库（如 Zod、Prisma、TanStack Query）为了给成千上万调用方提供无缝自动推导，底层确实需要精细类型工程；**红线在于“普通业务代码”与“抽象收益/报错可读性权衡”**：当类型复杂度超过它帮你节省的维护成本时，立刻停手！

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。本课共规划 **2 个最小化独立 Demo**，总计 **4 组实测 Break-It Lab**。

### Demo 1：`demos/L09-D01-conditional-mapped-and-infer/`
- **包名**：`@ts-expert/demo-l09-d01-conditional-mapped-and-infer`
- **单一教学目标**：剥离一切业务噪音，在 95–115 行内用 3 组递进实验彻底拆穿条件类型（分发 vs 关分发与 `MyExclude`）、映射修饰符（`-readonly`/`-?` 与递归 `DeepReadonly`）、`infer`（`MyReturnType`/`ElementOf`/`MyAwaited`）三大底层原理。
- **剥离的噪音与预计规模**：不引入记账命令、文件 I/O 或第三方库，仅用最直观的告警级别字面量、嵌套应用配置对象与简短同步/异步包装函数；核心源码 `src/index.ts` 预计约 100–115 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L09`
- **预期输出结构**：
  - `=== 实验 1：条件类型与分布式分发（MyExclude 与 [T] 关分发） ===`
  - `=== 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly ===`
  - `=== 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited） ===`
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（亲证 `DeepReadonly` 锁死深层嵌套）**：
    - **实验动作**：在 `实验 2` 末尾尝试修改已声明为 `DeepReadonly<AppConfig>` 的深层嵌套属性（如取消注释或新增 `lockedConfig.retry.maxAttempts = 99;` 与 `lockedConfig.endpoints[0] = "http://evil";`）。
    - **预期触发**：编译期立即报错（`TS2540` Cannot assign to `'maxAttempts'` because it is a read-only property；以及数组索引只读报错 `TS2542`）。
    - **教学领悟**：亲眼验证递归映射类型把浅层 `Readonly` 管不到的子对象和子数组彻底锁死，且顶层附带的回调函数仍可正常调用。
  - **实验 B（亲证 `[T] extends [U]` 与裸 `T` 分发的本质差异，或 `infer` 放错位置拦截）**：
    - **实验动作**：在 `实验 1` 中将 `type IsStrictString<T> = [T] extends [string] ? "yes" : "no";` 临时去掉方括号改为 `T extends string ? "yes" : "no"`，并给变量 `const strictCheck: IsStrictString<string | number> = "no";` 保持赋值 `"no"` 或尝试改给只接收 `"no"` 的位置（更直接：将 `const strictCheck: "no" = ...` 赋值为 `IsStrictString<string | number>` 类型变量，去掉方括号后结果变成 `"yes" | "no"` 无法赋给 `"no"`，立刻触发 `TS2322`！）。
    - **预期触发**：`TS2322`（`Type '"yes" | "no"' is not assignable to type '"no"'`）。
    - **教学领悟**：秒懂“裸泛型参数 `T` 会触发自动分发，加方括号元组 `[T]` 可关闭分发做整体判断”的反直觉机制。

### Demo 2：`demos/L09-D02-type-gymnastics-redline/`
- **包名**：`@ts-expert/demo-l09-d02-type-gymnastics-redline`
- **单一教学目标**：用同一份报表字段筛选与只读派生需求，正反对照“4 层嵌套炫技类型体操”与“扁平清晰的语义派生工具”，实测并直观对比两者的可读性与编译报错友好度，确立企业停手红线。
- **剥离的噪音与预计规模**：使用极简 4 字段指标对象 `SalesSnapshot`，同文件分“反例：过度炫技体操（带注释标注痛点）”与“正例：清晰扁平派生（`KeysOfValueType` + 显式命名契约）”，预计约 85–105 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L09`
- **预期输出结构**：
  - `=== 实验 1：反例（过度嵌套类型体操）虽然能跑，但心智负担极高 ===`
  - `=== 实验 2：正例（扁平语义派生工具）同等功能、报错直指字段名 ===`
  - `=== 实验 3：企业级“类型复杂度 3 条停手红线”自检清单 ===`
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（对比报错可读性：给过度炫技版传入非数字字段 `"region"`）**：
    - **实验动作**：将调用反例函数 `readOverEngineeredMetric(snapshot, "revenueCents")` 临时改成 `"region"` 并运行 `typecheck`。
    - **预期触发**：触发 `TS2345`，报错直接暴露晦涩难懂的嵌套条件/映射表达式，让人一眼摸不清究竟允许传哪些字段。
    - **教学领悟**：切身体会为什么中大型企业 Code Review 会直接打回“虽然能编过但报错像天书”的类型体操（包括 AI 生成的复杂泛型）。
  - **实验 B（对比报错可读性：给清晰正例版同样传入非数字字段 `"region"`）**：
    - **实验动作**：将调用正例函数 `readCleanMetric(snapshot, "revenueCents")` 临时改成 `"region"` 并运行 `typecheck`。
    - **预期触发**：触发极其清爽直白的 `TS2345`：`Argument of type '"region"' is not assignable to parameter of type '"revenueCents" | "orderCount" | "refundCents"'`。
    - **教学领悟**：优秀的类型工程不是比谁写得更绕，而是让调用方和未来的自己在报错时 3 秒就能看懂怎么改！

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p1-cli-expense-tracker/`
- **设计原则**：严格遵守本课确立的“企业停手红线”——只封装真正服务 P1 报表模块、每个不超过 10 行、语义直白且报错清晰的类型派生工具，绝不提前引入 `L10` 的 `fs/promises` / `Zod` 或 `L11` 的 `Vitest`。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p1-cli-expense-tracker/src/types/type-utils.ts` — 零业务耦合的通用清晰类型派生工具：
    - `DeepReadonly<T>`（递归锁定嵌套对象与数组，同时完整放行函数类型）；
    - `KeysOfValueType<T, V>`（筛选对象中所有值类型为 `V` 的键名联合）；
    - `ExtractOkValue<R>` 与 `ExtractErrValue<R>`（用分布式条件类型 + `infer` 从 `Result<T, E>` 单一真相源提取成功值与错误类型）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/types/report.ts` — 记账报表契约模块：
    - 用 `KeysOfValueType<CurrencyTotals, number>` 派生 `NumericMetricKey`；
    - 用 `Readonly<Record<NumericMetricKey, string>>` 强制全覆盖指标中文名 `METRIC_LABELS`；
    - 定义 `MetricHighlight`、`LedgerReportData`，并通过 `DeepReadonly<LedgerReportData>` 导出对外深层只读契约 `FrozenLedgerReport`。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/report-generator.ts` — 报表生成纯函数模块：
    - 实现 `pickNumericMetric(totals, key)`（基于 `NumericMetricKey` 类型安全读取任意金额指标）；
    - 实现 `buildLedgerReport(records, currency)`（聚合收支总览、主支出分类、分类明细与指标高亮清单，对外返回 `FrozenLedgerReport` 深层只读快照）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/types/command.ts` — 新增 `ReportCommand`（`type: "report"`）并加入 `CliCommand` 与 `CommandSuccess` 联合；新增基于条件类型 `Extract` 的 `CommandSuccessByType<TType>` 派生工具。
  - `[修改]` `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` — 在 `executeCommand` 中补齐 `case "report"` 分支（`assertNever` 保障穷尽）。
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts` & `README.md` — 新增 `report` 渲染分支并在命令队列执行 CNY / USD 两份报表生成与预览，更新 `README.md` 进度说明。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 0 报错退出（退出码 `0`）；
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start` → 完整输出原有命令流 + 新增 `CNY` 与 `USD` 账单深度报表（含各指标中文名、最高支出分类与明细）及全部边界拦截结果。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 类型体操（Type Gymnastics） | 第 2 节 | 仅靠 TypeScript 类型语法组合出复杂编译期类型推演与变换的俗称；适度可减少重复，过度则毁坏可读性 |
| 条件类型（Conditional Type, `T extends U ? X : Y`） | 第 3.1 节 | 写在类型位置的编译期“如果……那么……否则……”分支判断，按集合包含关系动态决定产出的新类型 |
| 分布式条件类型（Distributive Conditional Type） | 第 3.1 节 | 当条件类型左侧是裸类型参数且传入联合类型时，编译器自动把联合成员逐个拆开检测再把结果重新并起来的机制 |
| 元组（Tuple Type, `[A, B]`） | 第 3.1 节 | 长度固定、每个位置分别规定具体类型的特殊数组类型（如 `[string, number]`）；用 `[T]` 包裹裸参数可关闭条件类型分发 |
| 映射类型修饰符（Mapped Type Modifiers: `+readonly`/`-readonly`/`+?`/`-?`） | 第 3.2 节 | 写在映射类型 `[K in keyof T]` 属性前后的加号/减号开关，用来批量给属性加上或移除 `readonly` 与可选 `?` |
| 同态映射类型（Homomorphic Mapped Type） | 第 3.2 节 | 直接基于 `[K in keyof T]` 遍历原类型键名生成的映射类型，会自动保留原属性的可选与只读特征，并对数组/元组保持结构 |
| 递归类型（Recursive Type）与 `DeepReadonly<T>` | 第 3.2 节 | 类型定义中按终止条件调用自身以逐层处理嵌套结构的写法；`DeepReadonly` 用于将多层嵌套对象和数组全部锁为编译期只读 |
| `infer` 关键词（Type Inference in Conditional Types） | 第 3.3 节 | 只能写在条件类型 `extends` 子句中的临时类型占位符，用来从函数、数组、包裹盒内部“掏出”局部类型供真分支使用 |
| `Extract<T, U>`（内置保留联合工具类型） | 第 3.1 节 | 与 `Exclude` 相反的官方条件类型工具，专门从联合类型 `T` 中只保留能赋给 `U` 的子成员 |
| `Awaited<T>` 与 `Promise<T>` 预览 | 第 3.3 节 | `Promise<T>` 是代表未来异步结果的包装盒（运行时机制详见 `L10`）；`Awaited<T>` 是递归拆掉一层或多层 `Promise` 外壳取出内部结果类型的官方工具 |
| 类型键重映射（Key Remapping via `as`）与模板字面量类型（Template Literal Type）预览 | 第 3.4 节 | 映射类型中用 `[K in keyof T as ...]` 在编译期改名或过滤键名，模板字面量类型用反引号拼出新字符串字面量类型（如 `` `get${Capitalize<K>}` ``）；业务中应克制使用 |
| 函数参数逆变与 `never[]` 通用函数约束（Contravariance / `(...args: never[]) => unknown`） | 第 3.2 / 5.1 节 | 在 TS 严格模式下，函数参数位置“越窄越通用”，因此用 `(...args: never[]) => unknown` 可无需 `any` 匹配任意签名的函数类型 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张 Mermaid）**：
  1. `flowchart TD`（第 3.1 节）：**分布式条件类型拆箱与 `[T]` 封箱对照图**——直观展示 `MyExclude<"info" | "warn" | "error", "info">` 如何拆成 3 条支路逐个过检并汇合，以及加 `[T]` 后为何整体作为一件过检。
  2. `flowchart LR`（第 3.3 / 5 节）：**`infer` 模式匹配拆箱 + `DeepReadonly` 递归分叉决策图**——清晰标明“遇函数放行 → 遇对象/数组递归加 `readonly` → 遇原始值终止”的完整路径。
- **高频报错 FAQ 预判（4 条）**：
  1. `TS1338`: `'infer' declarations are only permitted in the 'extends' clause of a conditional type.`（把 `infer` 写到普通 `type` 或假分支里）
  2. `TS2540` / `TS2542`: 修改 `DeepReadonly<T>` 深层属性或数组元素时报错，以及反过来忘记放行函数导致调用报 `TS2349`（This expression is not callable）
  3. 分布式条件类型意外吐出联合结果（如 `IsString<string | number>` 得到 `"yes" | "no"` 而非单一 `"no"`）与 `never` 传入分布式条件类型直接产出 `never` 的经典反直觉坑
  4. `TS2589`: `Type instantiation is excessively deep and possibly infinite.`（手写递归类型漏写终止条件或过度嵌套导致编译器递归深度熔断）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 分布式条件类型何时自动分发、传入 `never` 会发生什么、如何用 `[T]` 关闭分发；② 为什么 `DeepReadonly<T>` 必须先把函数类型排在 `T extends object` 之前处理？
  - 排错/读代码题（2 题）：① 给出一段把 `infer` 写错位置的条件类型及缺少 `T extends object` 函数守卫的递归类型，要求定位错因与修复；② 给出一段带 `KeysOfValueType<T, number>` 的代码，手动推演最终产出的精确字面量联合类型。
  - 动手拓展题（1 题）：手写并验证一个安全清晰的泛型工具类型 **`NullableKeys<T>`**（或 **`UnwrapArrayOrSelf<T>`**：若 `T` 是数组 `readonly (infer U)[]` 则取出元素类型 `U`，否则原样返回 `T`），要求零 `any`、最多 1 层条件类型并给出至少 3 组编译期用例。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 新手期与 `curriculum-roadmap.md`）：
  - **绿灯用法**：把开源库或项目里看不懂的复杂工具类型（如 `ReturnType`、`Awaited`）贴给 AI，要求它**“用具体业务类型代入，按步骤像演算草稿纸一样展开每一步推导过程”**；或在写完自定义派生类型后让 AI 检查“这段类型有没有违反 2 层嵌套红线，能不能拆得更直白”。
  - **红灯禁令**：严禁直接复制 AI 顺手炫技写出来的多层嵌套条件类型、单字母晦涩泛型或为了消红线塞进的 `(...args: any[]) => any`！遇到 AI 给出的复杂类型体操，必须要求它按企业停手红线重构为扁平命名类型或普通 `interface`。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识（对 `Promise<T>` 做了预习定位，运行时异步留给 `L10`）
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L09-D01`、`L09-D02`）与共 4 组动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
