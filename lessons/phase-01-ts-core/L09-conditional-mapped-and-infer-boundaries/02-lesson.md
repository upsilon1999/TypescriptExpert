# `L09`：类型体操的底层原理：条件类型、映射类型与 `infer` 实用边界

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L05](../L05-types-as-sets-unions-intersections/02-lesson.md)、[L06](../L06-functions-contracts-and-immutability/02-lesson.md)、[L07](../L07-discriminated-unions-and-narrowing/02-lesson.md)、[L08](../L08-generics-constraints-and-utility-types/02-lesson.md) | **关联 Demo**：`demos/L09-D01-conditional-mapped-and-infer`、`demos/L09-D02-type-gymnastics-redline` | **关联项目**：`projects/p1-cli-expense-tracker`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **看透条件类型与分布式分发**：能手写简化版 `MyExclude<T, U>` 与 `MyExtract<T, U>`，说清裸类型参数为何会自动拆开联合逐个检测，以及何时用元组 `[T] extends [U]` 关闭分发。
- [ ] **驾驭映射类型修饰符与递归只读**：能使用 `+readonly` / `-readonly` / `+?` / `-?` 批量增删属性修饰符，并手写能正确放行函数、锁死嵌套对象与数组的 `DeepReadonly<T>`。
- [ ] **掌握 `infer` 编译期拆箱技巧**：能用 `infer` 手写 `MyReturnType<T>`、`ElementOf<T>` 与递归拆壳版 `MyAwaited<T>`，彻底破除内置工具类型的黑盒神秘感。
- [ ] **守住企业级“类型复杂度停手红线”并落地 P1**：能一眼识别过度炫技（含 AI 生成）的不可读复杂泛型并重构为清晰扁平的类型派生，在 `projects/p1-cli-expense-tracker` 中交付报表模块类型派生工具与 `report` 命令。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认上一课环境与 P1 项目均处于健康状态：

```powershell
pnpm run verify:lesson -- L08
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
```

看到 `✅ 全部校验通过！` 且 `p1-cli-expense-tracker` 的 `typecheck` 零报错退出，即可开启本课。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课（`L08`）结束时，我们手里还留着三个没解开的真实痛点：

1. **只读封条贴不进内层**：给一份嵌套配置对象套上内置 `Readonly<AppConfig>` 后，顶层属性确实改不动了，但有人顺手敲了一行 `config.retry.maxAttempts = 999`，TypeScript 居然一声不吭放行了——因为 `Readonly<T>` 是浅层的！
2. **官方工具类型像黑盒魔术**：上节课我们手写 `MyOmit` 时借用了 `Exclude<keyof T, K>`，也用了 `ReturnType<typeof fn>`，但它们源码到底是怎么把联合里的某一项“剔除”掉、又是怎么从函数签名里把返回值“掏”出来的？
3. **看不懂、甚至被“炫技泛型”反噬**：很多同学翻开开源库源码，或者让 AI 帮忙写一个“自动提取对象里所有数字字段”的工具时，突然冒出 30 行层层嵌套的 `? :`、`infer` 和单字母泛型——代码虽然能编译通过，可一旦调用方传错了一个字段名，终端竟然只冷冰冰地报错：`Argument of type '"region"' is not assignable to parameter of type 'never'`，全团队对着屏幕看十分钟都不知道该改哪！

> **新术语解释**：**类型体操（Type Gymnastics）** —— 程序员对“仅靠 TypeScript 类型语法组合出复杂编译期类型推演与变换”的戏称。适度使用可以消除重复手写接口、实现自动同步；但过度炫技会让代码和报错像天书一样难以维护。

今天这一课，我们既要**亲手拆穿条件类型、映射类型和 `infer` 的底层原理**（让你再也不怕开源库源码），更要**建立中大型企业最看重的工程分寸感：知道什么时候该用，更知道什么时候必须停手！**

---

## 3. 核心概念精讲

### 3.1 条件类型与分布式条件类型：编译期的“物流分拣机”

先看一个直觉问题：上节课我们用过的 `Exclude<"debug" | "info" | "warn" | "error", "debug" | "info">`，怎么做到精准留下 `"warn" | "error"` 的？

在 TypeScript 源码库里，它的实现**竟然只有 1 行**：

```ts
type MyExclude<T, U> = T extends U ? never : T;
```

> **新术语解释**：
> - **条件类型（Conditional Type, `T extends U ? X : Y`）** —— 写在类型位置的编译期“如果……那么……否则……”判断。注意这里的 `extends` 不是“类继承”，而是 `L05` 学过的集合包含关系：**如果集合 `T` 可以安全归入集合 `U`（`T` 是 `U` 的子集），就产出类型 `X`，否则产出类型 `Y`**。
> - **分布式条件类型（Distributive Conditional Type）** —— 当条件类型 `extends` 左侧是一个**裸类型参数 `T`**（没有被数组、元组或对象包起来），且传入 `T` 的是一个联合类型（如 `A | B | C`）时，编译器会自动把联合拆成单个成员逐个送进条件分支，再把每个分支产出的结果重新合并成联合类型。
> - **元组（Tuple Type, `[A, B]`）** —— 长度固定、且每个下标位置分别限定具体类型的特殊数组类型（例如 `[string, number]` 表示“第 0 格必须是字符串，第 1 格必须是数字”）。在条件类型里，把裸参数包成单元素元组 `[T] extends [U]`，是关闭自动分发的标准开关。
> - **`Extract<T, U>`（内置联合保留工具类型）** —— 与 `Exclude` 正好相反的官方条件类型工具，写作 `T extends U ? T : never`，专门从联合类型 `T` 中只保留能归入 `U` 的成员。

如果这里第一眼觉得绕很正常，我们用**机场行李分拣传送带**来拆开看整个过程：

- **默认自动分发（裸 `T extends U`）**：就像你把一袋混装的 4 件行李 `"debug" | "info" | "warn" | "error"` 倒上分拣传送带，传送带会**逐件拆开**过 X 光机检测：
  1. `"debug"` 属于 `"debug" | "info"` 吗？是 → 丢进垃圾桶（空集 `never`）；
  2. `"info"` 属于 `"debug" | "info"` 吗？是 → 丢进垃圾桶（`never`）；
  3. `"warn"` 属于 `"debug" | "info"` 吗？否 → 原样保留 `"warn"`；
  4. `"error"` 属于 `"debug" | "info"` 吗？否 → 原样保留 `"error"`；
  5. 最后重新打包：`never | never | "warn" | "error"`。因为 `L05` 学过“任何集合并上空集 `never` 等于自己”，`never` 自动消失，最终精确产出 `"warn" | "error"`！
- **关闭分发（元组封箱 `[T] extends [U]`）**：假设你想问“类型 `T` **整体上**是不是纯 `string`？”。如果写成裸参数 `type IsString<T> = T extends string ? "yes" : "no"`，传入 `string | number` 时它会自动拆开分别判断，吐出 `"yes" | "no"`！这时只要在两边加上方括号做成单元素元组 `[T] extends [string]`，就等于把整袋行李塞进一个密封打包箱里**作为整体过检**——`[string | number]` 整体不能放进 `[string]`，于是干脆利落产出单一字面量 `"no"`！

```mermaid
flowchart TD
  IN1["输入联合类型<br/>'debug' | 'info' | 'warn' | 'error'"]
  subgraph DIST["路径 A：裸类型参数 T extends U（自动分发）"]
    direction TB
    D1["'debug' -> 命中 -> never"]
    D2["'info' -> 命中 -> never"]
    D3["'warn' -> 未命中 -> 'warn'"]
    D4["'error' -> 未命中 -> 'error'"]
    DM["重新合并并消除 never<br/>结果: 'warn' | 'error'"]
    D1 --> DM
    D2 --> DM
    D3 --> DM
    D4 --> DM
  end
  IN2["输入联合类型<br/>string | number"]
  subgraph TUPLE["路径 B：元组封箱 [T] extends [string]（关闭分发）"]
    direction TB
    T1["把 string | number 整体打包为 [string | number]"]
    T2["整体判断是否属于 [string] -> 否"]
    T3["直接输出单一结果: 'no'"]
    T1 --> T2 --> T3
  end
  IN1 --> D1
  IN1 --> D2
  IN1 --> D3
  IN1 --> D4
  IN2 --> T1
```

> **类比边界提醒**：现实里的传送带分拣发生在运行期间并且需要耗时；TypeScript 的条件类型和自动分发 **100% 发生在编译期静态计算**，代码跑起来之前就已经全部擦除干净，零运行时开销。另外记住：**只有 `extends` 左侧是“裸泛型参数 `T`”时才会自动分发**——如果你直接写死 `("a" | "b") extends "a" ? 1 : 2`（没有经过泛型参数），并不会触发分发。

---

### 3.2 映射类型修饰符与递归 `DeepReadonly<T>`：从“单层封条”到“整箱密封”

上节课我们在手写 `MyPick` 时已经见过最基础的映射循环 `[P in K]: T[P]`。现在我们再把它的两个隐藏开关打开：**属性修饰符**与**类型递归**。

> **新术语解释**：
> - **映射类型修饰符（Mapped Type Modifiers: `+readonly` / `-readonly` / `+?` / `-?`）** —— 写在映射类型 `[K in keyof T]` 属性前后的加号/减号开关：`+readonly`（可简写为 `readonly`）批量贴上只读锁，`-readonly` 批量撕掉只读锁；`+?`（可简写为 `?`）批量变可选，`-?` 批量去掉问号变成全部必填。
> - **同态映射类型（Homomorphic Mapped Type）** —— 只要映射类型的遍历范围直接写成 `[K in keyof T]`（紧贴泛型参数 `T`），TypeScript 就会默认**保留原对象上已有的只读/可选特征**，并且遇到数组或元组时自动保持数组/元组结构（不会把 `string[]` 变成奇怪的普通对象）。
> - **递归类型（Recursive Type）与 `DeepReadonly<T>`** —— 就像俄罗斯套娃一样，在类型定义内部按终止条件调用自身，逐层深入嵌套结构；`DeepReadonly<T>` 专门用于把多层嵌套的对象和数组从外到内全部贴上编译期只读锁。
> - **剩余参数（Rest Parameter, `...args`）与函数参数逆变（Contravariance）** —— `L04` 我们学过把 `...` 用在数组/对象里“摊开元素”（展开运算符）；把 `...args` 写在函数形参括号里时，它叫**剩余参数**，意思是“把调用方传入的任意个数参数统一收集成一个数组”。而在 TypeScript 严格模式下，为了在不碰禁用词 `any` 的前提下匹配任意签名的函数，标准写法是 `(...args: never[]) => unknown`（底层涉及函数参数逆变，我们将在第 5.2 节用人话讲透）。

先看两个 1 行修饰符工具（类似“贴标机”和“撕标机”）：

```ts
// -readonly 撕掉第一层所有只读标签（常用于模块内部构建局部草稿）
type MutableTopLevel<T> = { -readonly [K in keyof T]: T[K] };

// -? 去掉所有可选问号（这正是官方内置 Required<T> 的真实源码！）
type RequiredAll<T> = { [K in keyof T]-?: T[K] };
```

接着，怎么解决本课开头的痛点——把多层嵌套的配置对象 `AppConfig` 连同里面的 `retry` 子对象和 `endpoints` 数组一起锁死？

让我们一步步组装 `DeepReadonly<T>`：

```ts
type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
```

把这 5 行拆成三层海关安检规则来看，立刻豁然开朗：
1. **第 1 关（放行函数）**：`T extends (...args: never[]) => unknown ? T : ...`
   - 为什么要先把函数单独拎出来原样返回 `T`？因为在 JavaScript 和 TypeScript 里，**函数也属于 `object`**！如果不先放行函数，函数就会掉进第 2 关被遍历 `keyof T`（普通函数几乎没有自定义属性），结果变成一个空壳对象 `{}`，调用 `config.onAlert()` 时立刻爆 `TS2349`（不可调用）！
2. **第 2 关（逐层贴封条）**：`T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : ...`
   - 只要是普通对象或数组（同态映射会自动把 `string[]` 变成 `readonly string[]`），就给当前层每个键 `K` 贴上 `readonly`，并对值类型 `T[K]` 继续递归调用 `DeepReadonly<T[K]>`！
3. **第 3 关（原始值终止）**：`: T`
   - 当一路拆到 `string`、`number`、`boolean`、`undefined`、`null` 等原始类型时，不再满足 `extends object`，直接原样返回 `T`，递归安全停下！

> **类比边界提醒**：`DeepReadonly<T>` 像是海关拆箱给大箱、中箱、小盒全贴上纸质封条，遇到箱里的“电动小机器（函数）”则原样放行不糊死开关。但切记它依然是**纯编译期封条**——代码运行时封条全部擦除，不会像 `Object.freeze` 那样真的冻结内存对象；另外，这 5 行精简版主要面向普通数据对象、数组与回调函数，若后续业务涉及 `Date`、`Map`、`Set` 等内置可变容器对象，需要另加专门分支（如转为 `ReadonlyMap` / `ReadonlySet`）处理。

---

### 3.3 `infer` 编译期拆箱提取：拆解 `ReturnType`、`ElementOf` 与 `Awaited`

上节课我们用过官方工具 `ReturnType<typeof fn>`，也见过怎么从数组里取元素。那编译器怎么知道一个陌生函数的返回值类型、一个数组里装的元素类型、甚至两层包裹盒里的内容类型？答案全靠一个关键词——**`infer`**。

> **新术语解释**：
> - **`infer` 关键词（Type Inference in Conditional Types）** —— 只能写在条件类型 `extends` 子句右侧的“临时占位抓取符”。你写一个带 `infer R` 的结构模板去比对 `T`，一旦匹配成功（进入 `?` 真分支），`R` 就自动装进了被掏出来的那块局部类型。
> - **`Promise<T>`（异步结果包装盒 · 预览）与 `Awaited<T>`** —— 在 JavaScript/TypeScript 中，读取硬盘文件或请求网络不会瞬间拿到结果，而是先返回一个叫 `Promise<T>` 的“未来兑现包裹盒”，盒子里将来会装入类型为 `T` 的结果（它的运行时事件循环与 `async/await` 机制将在下一课 `L10` 彻底讲透，本课你只需把它当成和 `L08` 的 `DataBox<T>` 一样的单层泛型包装盒！）。而 `Awaited<T>` 是官方内置的递归拆壳工具，负责把 `Promise<string>` 甚至 `Promise<Promise<number>>` 剥到最里面的真实类型。

把 `infer` 想象成一张**带镂空取字窗口的模板卡**：你把这张卡盖在真实类型 `T` 上，如果外框对得上，透过窗口露出来的文字就记作临时变量 `R`（或 `U`、`Inner`），供 `?` 后面的真分支直接使用：

```ts
// 1. 掏出函数返回值类型（官方 ReturnType<T> 的核心原理）
type MyReturnType<T> = T extends (...args: never[]) => infer R ? R : never;

// 2. 掏出只读或普通数组的元素类型
type ElementOf<T> = T extends readonly (infer U)[] ? U : never;

// 3. 递归剥掉一层或多层 Promise 包装盒（官方 Awaited<T> 的核心原理）
type MyAwaited<T> = T extends Promise<infer Inner> ? MyAwaited<Inner> : T;
```

看看第 3 行 `MyAwaited<Promise<Promise<number>>>` 的推演轨迹：
- 第 1 轮：匹配 `Promise<infer Inner>` 成功，`Inner` 掏出 `Promise<number>` → 递归调用 `MyAwaited<Promise<number>>`；
- 第 2 轮：再次匹配 `Promise<infer Inner>` 成功，`Inner` 掏出 `number` → 递归调用 `MyAwaited<number>`；
- 第 3 轮：`number` 不再是 `Promise<...>` → 走假分支原样返回 `number`，拆箱完成！

```mermaid
flowchart LR
  subgraph INFER["infer 模板卡拆箱流程"]
    S1["输入类型 T"] --> S2{"是否匹配模板<br/>Promise(infer Inner) ?"}
    S2 -- "匹配成功 (掏出 Inner)" --> S3["继续递归 MyAwaited(Inner)"]
    S3 --> S2
    S2 -- "不再是 Promise" --> S4["直接返回最终内部类型 T"]
  end
  subgraph DEEP["DeepReadonly 递归分叉决策"]
    D1["输入类型 T"] --> D2{"是函数吗?<br/>(...args: never[]) => unknown"}
    D2 -- "是" --> D3["原样放行 T<br/>(保留可调用能力)"]
    D2 -- "否" --> D4{"是对象或数组吗?<br/>T extends object"}
    D4 -- "是" --> D5["加 readonly 并逐属性递归"]
    D4 -- "否 (原始值)" --> D6["递归终止返回 T"]
  end
```

> **类比边界提醒**：`infer` 只能出现在条件类型的 `extends` 子句中，并且捕获到的变量 `R` **只能在 `?` 后的真分支里使用**（一旦写到 `:` 假分支或普通接口里，编译器会直接报错 `TS1338`）。此外，`infer` 仅提取编译期类型，绝不会在运行时真的执行函数或等待异步完成。

---

### 3.4 企业工程停手红线：什么时候写类型派生，什么时候必须停手？

学会了条件类型、映射修饰符和 `infer` 后，很多人会忍不住“手痒”，甚至在看到 AI 写出 30 行神奇类型代码时拍手叫好。在 Demo 2 里我们还会见到两个高频出现在炫技代码中的语法，先提前认一下脸：

> **新术语解释**：
> - **键重映射（Key Remapping via `as`）** —— 在映射类型里写作 `[K in keyof T as 新键名]`，允许编译器在遍历原键名 `K` 时顺便给键改名，或者把重映射成 `never` 的键直接丢弃。
> - **模板字面量类型（Template Literal Type）与 `Capitalize<S>`** —— 把反引号拼字符串搬到类型位置（如 `` `get${Capitalize<K>}` ``），其中 `Capitalize<S>` 是 TS 内置字符串工具，把字面量首字母变成大写（例如 `"orderCount"` 变成 `"OrderCount"`）。

这些语法本身很强大，开源框架底层（如 Prisma、Zod、TanStack Query）为了给成千上万使用者提供丝滑推导确实会用到它们。**但在普通企业业务代码里，把条件类型、键重映射、模板字面量糊在一起往往是一场维护灾难！**

请把下面 **中大型企业“类型复杂度 3 条停手红线”** 牢记在心：
1. **红线 1（层数红线）**：条件类型或映射嵌套一旦超过 **2 层**，立刻停手——拆成 1–2 个起好中文注释的具名中间类型，或者老老实实写清晰的 `interface`。
2. **红线 2（报错体验红线）**：写完自定义工具类型后，**必须故意传错一次参数跑 `tsc --noEmit`**！如果报错吐出毫无头绪的 `parameter of type 'never'`，或者展开超过 3 行“匿名天书”，说明这个抽象已经伤害了团队效率，必须重构！
3. **红线 3（边界红线）**：类型系统只管**静态结构**，别试图用几十行类型体操去硬拗“字符串邮箱格式”“外部 JSON 字段校验”或“金额必须大于 0”——那些应该交给 `L10` 的 Zod 运行时校验与 `L11` 的单元测试！

---

## 4. 最小化独立 Demo 演练

> 为了避免被业务细节分散注意力，我们先在两个极简独立 Demo 里亲手运行、逐段看透原理，并完成 **4 组实测动手改错实验（Break-It Lab）**。

### 4.1 Demo 1：条件类型、映射类型修饰符与 `infer` 拆箱实验室

- **所在目录**：`demos/L09-D01-conditional-mapped-and-infer/`
- **本 Demo 只讲透一件事**：用 3 组干净实验验证 `MyExclude`/`[T]` 关分发、`-readonly`/`-?`/`DeepReadonly`（含函数放行），以及 `MyReturnType`/`ElementOf`/`MyAwaited`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck
pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：条件类型与分布式分发（MyExclude 与 [T] 关分发） ===
MyExclude 保留紧急级别: warn | error
MyExtract 提取交集级别: info
裸类型参数分发结果示例: yes | 元组封箱整体判断: no

=== 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly ===
服务名: ledger-worker | 最大重试: 3
主节点地址: https://api.example.local/v1
放行函数正常调用: [告警] 磁盘使用率达到 90%

=== 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited） ===
MyReturnType 提取会话: sess_9f2a (3600s)
ElementOf 提取数组元素类型: https://api.example.local/v1
MyAwaited 单层/双层拆箱: 单层 Promise 已拆箱为 string | 超时毫秒: 3000
```

#### 第 2 步：逐段拆解源码（零跳步）
打开 `demos/L09-D01-conditional-mapped-and-infer/src/index.ts`（完整 117 行，我们分 3 段逐行看透）：

**第 1 段（第 1–36 行）：分布式条件类型 vs `[T]` 元组封箱**

```ts
// demos/L09-D01-conditional-mapped-and-infer/src/index.ts (第 1–36 行)
// =============================================================================
// L09-D01：条件类型、映射类型修饰符与 infer 拆箱实验室
// 单一目标：剥离业务噪音，用 3 组递进实验拆穿 MyExclude / DeepReadonly / MyAwaited 原理
// =============================================================================

// -----------------------------------------------------------------------------
// 实验 1：条件类型与分布式分发（手写 MyExclude / MyExtract 与 [T] 关闭分发）
// -----------------------------------------------------------------------------
type AlertLevel = "debug" | "info" | "warn" | "error";

// 裸类型参数 T 放在 extends 左侧时，会自动拆开联合类型的每个成员逐个检测
type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;

type UrgentLevel = MyExclude<AlertLevel, "debug" | "info">; // "warn" | "error"
type InfoLevel = MyExtract<AlertLevel, "info" | "fatal">; // "info"

// 对比：裸类型参数（自动分发） vs 元组包裹 [T]（关闭分发，整体判断）
type IsStringDistributed<T> = T extends string ? "yes" : "no";
type IsStrictString<T> = [T] extends [string] ? "yes" : "no";

// 专门用于验证：关闭分发时参数类型严格为单一字面量 "no"，可直接返回给 ": 'no'"
function confirmStrictNo(flag: IsStrictString<string | number>): "no" {
  return flag;
}

const distributedCheck: IsStringDistributed<string | number> = "yes";
const assertStrictNo = confirmStrictNo("no");

const urgentSamples: readonly UrgentLevel[] = ["warn", "error"];
const infoSample: InfoLevel = "info";

console.log("=== 实验 1：条件类型与分布式分发（MyExclude 与 [T] 关分发） ===");
console.log("MyExclude 保留紧急级别:", urgentSamples.join(" | "));
console.log("MyExtract 提取交集级别:", infoSample);
console.log("裸类型参数分发结果示例:", distributedCheck, "| 元组封箱整体判断:", assertStrictNo);
```

- **看第 12–16 行**：`MyExclude` 留“不在 `U` 里的”，`MyExtract` 留“在 `U` 里的”——哪怕第二个参数多写了 `"fatal"`，`MyExtract` 也只会精准交出两者共有的 `"info"`。
- **看第 19–25 行**：`IsStringDistributed<string | number>` 因为自动分发，产出 `"yes" | "no"`；而 `IsStrictString<string | number>` 用 `[T] extends [string]` 关闭分发，严格产出 `"no"`，所以 `confirmStrictNo` 才能把参数 `flag` 无报错直接返回给 `: "no"`！

**第 2 段（第 38–86 行）：映射修饰符（`-readonly` / `-?`）与递归 `DeepReadonly`**

```ts
// demos/L09-D01-conditional-mapped-and-infer/src/index.ts (第 38–86 行)
// -----------------------------------------------------------------------------
// 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly
// -----------------------------------------------------------------------------
interface AppConfig {
  readonly serviceName: string;
  readonly retry: {
    maxAttempts: number;
    delayMs: number;
  };
  readonly endpoints: string[];
  readonly onAlert?: (message: string) => string;
}

// -readonly 批量撕掉第一层只读标签；-? 批量去掉可选问号变成全部必填
type MutableTopLevel<T> = { -readonly [K in keyof T]: T[K] };
type RequiredAll<T> = { [K in keyof T]-?: T[K] };

// 递归深层只读：先放行函数（函数也属于 object），再递归锁定对象与数组，原始值自然终止
type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

// 用 MutableTopLevel 构建局部草稿（演示 -readonly 允许修改第一层）
const draftHeader: MutableTopLevel<Pick<AppConfig, "serviceName">> = {
  serviceName: "ledger-draft",
};
draftHeader.serviceName = "ledger-worker";

// 用 RequiredAll 强制补齐可选回调（演示 -? 把可选字段变必填）
const requiredHook: RequiredAll<Pick<AppConfig, "onAlert">> = {
  onAlert: (message) => `[告警] ${message}`,
};

// 用 DeepReadonly 锁死整棵嵌套配置树（连内层 retry 与 endpoints 都不可篡改）
const lockedConfig: DeepReadonly<AppConfig> = {
  serviceName: draftHeader.serviceName,
  retry: { maxAttempts: 3, delayMs: 500 },
  endpoints: ["https://api.example.local/v1", "https://backup.example.local/v1"],
  onAlert: requiredHook.onAlert,
};

console.log("\n=== 实验 2：映射类型修饰符（-readonly / -?）与递归 DeepReadonly ===");
console.log("服务名:", lockedConfig.serviceName, "| 最大重试:", lockedConfig.retry.maxAttempts);
console.log("主节点地址:", lockedConfig.endpoints[0] ?? "无");
if (lockedConfig.onAlert !== undefined) {
  console.log("放行函数正常调用:", lockedConfig.onAlert("磁盘使用率达到 90%"));
}
```

- **看第 63–66 行**：`AppConfig["serviceName"]` 原本是 `readonly`，经 `MutableTopLevel` 用 `-readonly` 撕掉锁后，第 66 行就可以合法改写草稿。
- **看第 69–71 行**：`onAlert?` 原本可选，经 `RequiredAll` 用 `-?` 去掉问号后，不传就会立刻报缺失属性。
- **看第 74–86 行**：`lockedConfig` 被 `DeepReadonly<AppConfig>` 锁死，不仅嵌套的 `retry.maxAttempts` 和 `endpoints[0]` 无法改写，而且第 85 行的 `lockedConfig.onAlert(...)` 依然能正常调用！

**第 3 段（第 88–117 行）：`infer` 三连拆箱（`MyReturnType` / `ElementOf` / `MyAwaited`）**

```ts
// demos/L09-D01-conditional-mapped-and-infer/src/index.ts (第 88–117 行)
// -----------------------------------------------------------------------------
// 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited）
// -----------------------------------------------------------------------------
type MyReturnType<T> = T extends (...args: never[]) => infer R ? R : never;
type ElementOf<T> = T extends readonly (infer U)[] ? U : never;

// Promise<T> 是异步结果包装盒（运行时机制将于 L10 详解），此处递归剥掉任意层外包装
type MyAwaited<T> = T extends Promise<infer Inner> ? MyAwaited<Inner> : T;

function createSession() {
  return { token: "sess_9f2a", expiresInSeconds: 3600 };
}

type SessionSnapshot = MyReturnType<typeof createSession>;
type EndpointUrl = ElementOf<AppConfig["endpoints"]>;
type SingleUnwrapped = MyAwaited<Promise<string>>;
type DeepUnwrapped = MyAwaited<Promise<Promise<number>>>;

const currentSession: SessionSnapshot = createSession();
const firstEndpoint: EndpointUrl = lockedConfig.endpoints[0] ?? "https://fallback.local";
const noticeText: SingleUnwrapped = "单层 Promise 已拆箱为 string";
const retryTimeoutMs: DeepUnwrapped = 3000;

console.log("\n=== 实验 3：infer 拆箱提取（MyReturnType / ElementOf / 递归 MyAwaited） ===");
console.log(
  "MyReturnType 提取会话:",
  `${currentSession.token} (${currentSession.expiresInSeconds}s)`,
);
console.log("ElementOf 提取数组元素类型:", firstEndpoint);
console.log("MyAwaited 单层/双层拆箱:", noticeText, "| 超时毫秒:", retryTimeoutMs);
```

- **看第 101–109 行**：`SessionSnapshot` 自动跟 `createSession` 的返回值同步，`EndpointUrl` 自动从 `string[]` 里掏出 `string`，而 `MyAwaited` 无论是单层 `Promise<string>` 还是双层套娃 `Promise<Promise<number>>`，都能一路剥到最内层的 `string` 与 `number`！

#### 第 3 步：动手改错实验（Break-It Lab · 共 2 组）

##### 改错实验 1A：去掉 `[T]` 元组包裹，亲眼看自动分发触发
1. 打开 `demos/L09-D01-conditional-mapped-and-infer/src/index.ts`，找到第 `20` 行：
   `type IsStrictString<T> = [T] extends [string] ? "yes" : "no";`
2. 临时去掉两边的方括号，改成：
   `type IsStrictString<T> = T extends string ? "yes" : "no";`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(24,3): error TS2322: Type '"yes" | "no"' is not assignable to type '"no"'.
     Type '"yes"' is not assignable to type '"no"'.
   ```
5. **人话翻译与底层启示**：一去掉方括号，`T` 就变回裸类型参数，`string | number` 被分拣机拆成两半分别过检，算出联合 `"yes" | "no"`，自然塞不进只收 `"no"` 的返回值！记住：**需要整体判断联合类型时，务必用 `[T] extends [U]` 封箱关分发**。
6. **实验收尾**：改回 `[T] extends [string]`，重跑 `typecheck` 确认恢复 0 报错。

##### 改错实验 1B：尝试篡改 `DeepReadonly` 深层嵌套属性与数组
1. 打开 `demos/L09-D01-conditional-mapped-and-infer/src/index.ts`，在第 `79` 行 `};` 紧下方临时新增两行：
   ```ts
   lockedConfig.retry.maxAttempts = 99;
   lockedConfig.endpoints[0] = "https://evil.local";
   ```
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l09-d01-conditional-mapped-and-infer run typecheck
   ```
3. **你会看到的真实报错**：
   ```text
   src/index.ts(80,20): error TS2540: Cannot assign to 'maxAttempts' because it is a read-only property.
   src/index.ts(81,1): error TS2542: Index signature in type 'readonly string[]' only permits reading.
   ```
4. **人话翻译与底层启示**：浅层 `Readonly<AppConfig>` 压根拦不住这两行破坏操作，而 `DeepReadonly<AppConfig>` 用 **`TS2540`** 锁死了深层对象字段，又用 **`TS2542`** 锁死了深层数组下标！
5. **实验收尾**：删掉临时新增的两行代码，重跑 `typecheck` 确认恢复 0 报错。

---

### 4.2 Demo 2：企业工程红线 — 过度类型体操反例 vs 清晰扁平派生

- **所在目录**：`demos/L09-D02-type-gymnastics-redline/`
- **本 Demo 只讲透一件事**：同一份销售指标读取需求，正反对照两种类型设计，亲眼验证“为什么过度体操的报错会害惨全队”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck
pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：反例（过度嵌套类型体操）能运行，但阅读与报错成本极高 ===
过度体操版读取营收(分): 128500
模板字面量重映射调用: 42 单

=== 实验 2：正例（清晰可控的扁平派生）报错直观、同事 5 秒读懂 ===
总营收（分）: 128500
订单笔数: 42

=== 实验 3：企业级类型复杂度停手红线 ===
- 红线 1：条件类型嵌套超过 2 层，立刻拆出命名中间类型或改写为显式 interface
- 红线 2：故意传错参数后，若 tsc 报错吐出 never 或超过 3 行匿名展开，必须重构
- 红线 3：涉及外部 JSON 或动态业务数值校验，交由 Zod 运行时守卫（L10），别用类型硬拗
```

#### 第 2 步：逐段拆解源码（零跳步）
打开 `demos/L09-D02-type-gymnastics-redline/src/index.ts`（完整 94 行，我们按“反例 → 正例 → 红线”分成 3 段逐段拆解）：

**第 1 段（第 1–52 行）：示例数据与 2 类常见“过度类型体操”反例**

```ts
// demos/L09-D02-type-gymnastics-redline/src/index.ts (第 1–52 行)
// =============================================================================
// L09-D02：企业工程红线 — 过度类型体操反例 vs 清晰可控的扁平派生
// 单一目标：正反对比同一需求的两种类型写法，亲眼验证可读性与报错体验的天壤之别
// =============================================================================

interface SalesSnapshot {
  readonly region: string;
  readonly currency: "CNY" | "USD";
  readonly revenueCents: number;
  readonly orderCount: number;
  readonly refundCents: number;
}

const snapshot: SalesSnapshot = {
  region: "华东区",
  currency: "CNY",
  revenueCents: 128500,
  orderCount: 42,
  refundCents: 3500,
};

// -----------------------------------------------------------------------------
// 实验 1：反例（过度嵌套类型体操）—— 签名晦涩、IDE 补全失效、报错像天书
// -----------------------------------------------------------------------------
// ❌ 反面教材：把条件类型硬塞进第二个参数位置，既难读又让错误提示退化成无意义的 never
function readOverEngineeredMetric<T extends object, K extends keyof T>(
  data: T,
  key: T[K] extends number ? (K extends string ? K : never) : never,
): number {
  const value: unknown = data[key];
  return typeof value === "number" ? value : 0;
}

// ❌ 另一类常见炫技（AI 尤其爱写）：用模板字面量 + 键重映射强行凭空捏造方法名契约
type OverEngineeredGetters<T> = {
  [K in keyof T as K extends string
    ? T[K] extends number
      ? `get${Capitalize<K>}`
      : never
    : never]: () => T[K];
};

const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "revenueCents");
const getterBag: OverEngineeredGetters<SalesSnapshot> = {
  getRevenueCents: () => snapshot.revenueCents,
  getOrderCount: () => snapshot.orderCount,
  getRefundCents: () => snapshot.refundCents,
};

console.log("=== 实验 1：反例（过度嵌套类型体操）能运行，但阅读与报错成本极高 ===");
console.log("过度体操版读取营收(分):", overEngineeredRevenue);
console.log("模板字面量重映射调用:", getterBag.getOrderCount(), "单");
```

- **看第 26–32 行的反例**：把两层嵌套条件类型塞在 `key` 参数里后，不仅函数签名极难一眼读懂，连函数体内部读 `data[key]` 时编译器都无法直接确信它是 `number`（被迫还要写 `typeof value === "number"` 兜底），外部调用传错字段时报错更是直接塌缩成毫无提示意义的 `never`！
- **看第 35–41 行的反例**：AI 在回答问题时非常喜欢展示这种“模板字面量 + `as` 键重映射 + 两层嵌套条件类型”的炫技代码，短期看起来很酷，但只要字段名一改、调用处报错就会吐出一长串难读的匿名映射展开。

**第 2 段（第 54–80 行）：清晰可控的扁平派生正例（`KeysOfValueType` + 具名白名单）**

```ts
// demos/L09-D02-type-gymnastics-redline/src/index.ts (第 54–80 行)
// -----------------------------------------------------------------------------
// 实验 2：正例（扁平语义派生工具）—— 最多 1–2 层、报错直指合法字段白名单
// -----------------------------------------------------------------------------
// ✅ 推荐基建：仅 1 层映射 + 索引查询，语义一目了然
type KeysOfValueType<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T];

// ✅ 显式命名中间类型，让悬停提示与报错信息直接展示干净白名单
type SalesNumericKey = KeysOfValueType<SalesSnapshot, number>;

const METRIC_TITLES: Readonly<Record<SalesNumericKey, string>> = {
  revenueCents: "总营收（分）",
  orderCount: "订单笔数",
  refundCents: "退款金额（分）",
};

function readCleanMetric(data: SalesSnapshot, key: SalesNumericKey): number {
  return data[key];
}

const cleanRevenue = readCleanMetric(snapshot, "revenueCents");
const cleanOrders = readCleanMetric(snapshot, "orderCount");

console.log("\n=== 实验 2：正例（清晰可控的扁平派生）报错直观、同事 5 秒读懂 ===");
console.log(`${METRIC_TITLES.revenueCents}: ${cleanRevenue}`);
console.log(`${METRIC_TITLES.orderCount}: ${cleanOrders}`);
```

- **仔细看第 58–60 行的 `KeysOfValueType<T, V>`（今天最值得带进项目的实用积木）**：
  1. `[K in keyof T]-?` 逐个遍历 `SalesSnapshot` 的 5 个键，其中 **`-?` 非常关键**——如果原对象带有可选属性且这里漏写 `-?`，末尾通过 `[keyof T]` 取出所有属性值时，可选键会把多余的 `undefined` 泄漏进结果联合里；加上 `-?` 后，中间映射对象的每个键都强制必填，结果干净纯粹！
  2. 对每个键判断 `T[K] extends V ? K : never`——值类型满足 `number` 就记为它自己的键名字面量（例如 `revenueCents: "revenueCents"`），不满足就记为 `never`（例如 `region: never`）；
  3. 末尾接上 `[keyof T]` 取出所有属性值并自动抹掉 `never`，精确产出 `"revenueCents" | "orderCount" | "refundCents"`，且第 72 行 `return data[key];` 无需任何额外判断即可直接返回 `number`！

**第 3 段（第 82–94 行）：企业级 3 条停手红线清单**

```ts
// demos/L09-D02-type-gymnastics-redline/src/index.ts (第 82–94 行)
// -----------------------------------------------------------------------------
// 实验 3：企业级“类型复杂度 3 条停手红线”
// -----------------------------------------------------------------------------
const redlines: readonly string[] = [
  "红线 1：条件类型嵌套超过 2 层，立刻拆出命名中间类型或改写为显式 interface",
  "红线 2：故意传错参数后，若 tsc 报错吐出 never 或超过 3 行匿名展开，必须重构",
  "红线 3：涉及外部 JSON 或动态业务数值校验，交由 Zod 运行时守卫（L10），别用类型硬拗",
];

console.log("\n=== 实验 3：企业级类型复杂度停手红线 ===");
for (const line of redlines) {
  console.log(`- ${line}`);
}
```

- **把这 3 条当作写完每个自定义泛型后的出厂检验**：下面立刻在 Break-It Lab 中亲手实测红线 2 的正反报错差距！

#### 第 3 步：动手改错实验（Break-It Lab · 正反报错实测对比）

##### 改错实验 2A：给“过度体操版”传错字段 `"region"`
1. 打开 `demos/L09-D02-type-gymnastics-redline/src/index.ts`，找到第 `43` 行：
   `const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "revenueCents");`
2. 故意传入非数字字段 `"region"`：
   `const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "region");`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(43,66): error TS2345: Argument of type '"region"' is not assignable to parameter of type 'never'.
   ```
5. **人话翻译与痛点冲击**：编译器只吐出一个冷冰冰的 `parameter of type 'never'`！如果这不是你写的函数，你根本不知道第二个参数到底允许传什么值，连代码自动补全都给废了！
6. **还原代码**：把第 `43` 行改回 `"revenueCents"`，重跑 `typecheck` 恢复 0 报错。

##### 改错实验 2B：给“清晰扁平正例版”传同样错误的 `"region"`
1. 打开同一文件，找到第 `75` 行：
   `const cleanRevenue = readCleanMetric(snapshot, "revenueCents");`
2. 同样临时改成 `"region"`：
   `const cleanRevenue = readCleanMetric(snapshot, "region");`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l09-d02-type-gymnastics-redline run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(75,48): error TS2345: Argument of type '"region"' is not assignable to parameter of type 'SalesNumericKey'.
   ```
5. **人话翻译与底层启示**：报错直指语义清晰的具名类型 **`SalesNumericKey`**，鼠标悬停在它上面瞬间就能看到白名单 `"revenueCents" | "orderCount" | "refundCents"`，在编辑器里敲双引号也会自动弹出 3 个合法候选！**好类型工程的最高标准不是炫技，而是让报错 3 秒可读。**
6. **还原代码**：把第 `75` 行改回 `"revenueCents"`，重跑 `typecheck` 恢复 0 报错。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么“空集 `never`”送进分布式条件类型会直接吐出 `never`？

这是一个连不少工作两年的工程师都会栽跟头的反直觉现象：
假设有 `type Check<T> = T extends string ? "yes" : "no";`，请问 **`Check<never>`** 的结果是 `"yes"` 还是 `"no"`？

答案：**都不是！结果竟然是 `never`！**

用 `L05` 的集合心智来想就瞬间通透了：
- 分布式条件类型会把联合类型 `A | B` 拆成 `Check<A> | Check<B>`，本质上是**对联合里的每一个成员跑一次循环**；
- `never` 是**拥有 0 个元素的空联合**；
- 对 0 个元素的空列表跑一次“逐个加工并合并”的循环，循环体**一次都不会执行**，结果自然是 0 个元素的空联合 `never`！
- 只有当你加上元组封箱 `[T] extends [string] ? "yes" : "no"` 关闭分发后，`[never]` 变成了一个非空的单元素元组，此时才会真正进入分支比较（因为空集 `never` 是任何集合的子集，`[never] extends [string]` 为真，产出 `"yes"`）。

### 5.2 为什么 `(...args: never[]) => unknown` 不用 `any` 也能接住所有函数？

你可能已经注意到，无论是官方 `ReturnType` 文档里的 `(...args: any) => any`，还是网上教程，很多人为了写通用函数约束直接放了 `any`。但在我们本仓库严格规范里，严禁随意使用 `any`！那为什么 `(...args: never[]) => unknown` 能做到 **零 `any` 且 100% 匹配所有函数**？

用一个生活例子就能秒懂：
- **返回值位置（输出口）用 `unknown`**：任何具体返回值（`string`、`number`、`void`）都可以安全装进全集 `unknown` 里，所以返回值越宽越通用。
- **参数位置（输入口）用 `never[]`（逆变直觉）**：剩余参数 `...args: never[]` 的含义是向**每一个参数位置**都只提供空集 `never`（也就是绝不塞入任何可能与目标函数冲突的杂乱类型）。而空集 `never` 可以安全赋给任意具体参数类型（`string`、`number`、`boolean` 等），因此无论外面拿来 `(x: number) => void` 还是 `(a: string, b: boolean) => string`，都能逐位通过参数检查！这就是计算机类型论里常说的 **函数参数逆变（Contravariance）**，记住这个零 `any` 万能函数约束模板即可：**`(...args: never[]) => unknown`**。

### 5.3 手写 `MyAwaited<T>` vs 官方 `Awaited<T>` 的最后一块拼图

在 `L09-D01` 里我们用 1 行 `type MyAwaited<T> = T extends Promise<infer Inner> ? MyAwaited<Inner> : T;` 拆穿了多层 `Promise` 剥壳原理。

补充一点真实源码见闻：TypeScript 官方标准库里的 `Awaited<T>` 多考虑了兼容“自己手写带 `then` 方法的类似 Promise 对象（术语称 `PromiseLike` / `thenable`）”以及 `null`/`undefined` 边界，因此比我们多了几行判断；但它的**核心骨架依然是“条件类型 + `infer` 提取内部值 + 递归剥壳”**。至于 `Promise` 在运行时究竟如何进入“微任务队列”（JavaScript 引擎专门排队等待异步回调执行的高优先级任务队）并在事件循环中调度，我们留到下一课 **`L10`** 彻底掀开盖子！

---

## 6. 实战项目集成（`projects/p1-cli-expense-tracker/`）

现在我们把今天学到的 **清晰可控的类型派生工具** 正式落入 **P1 CLI 个人记账与预算分析引擎**，为它打造深层只读分析报表模块，全程严守 3 条企业停手红线（每个工具不超过 10 行、0 处 `any`、模块依赖严格单向无环）。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p1-cli-expense-tracker/src/types/type-utils.ts` | 零业务耦合、清晰可控的通用类型派生工具库：`DeepReadonly`、`KeysOfValueType`、`ExtractOkValue`、`ExtractErrValue` |
| `新增` | `projects/p1-cli-expense-tracker/src/types/report.ts` | 报表领域契约：用 `KeysOfValueType` 派生 `NumericMetricKey`、全覆盖中文标签 `METRIC_LABELS` 与深层只读 `FrozenLedgerReport` |
| `新增` | `projects/p1-cli-expense-tracker/src/services/report-generator.ts` | 报表生成纯函数：`pickNumericMetric` 与 `buildLedgerReport`（返回深层只读快照） |
| `修改` | `projects/p1-cli-expense-tracker/src/types/command.ts` | 新增 `ReportCommand`（`type: "report"`）、`CommandSuccess` 报表分支，以及基于 `Extract` 的 `CommandSuccessByType<TType>` |
| `修改` | `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` | 在 `executeCommand` 中补齐 `case "report"` 分支（`assertNever` 保障穷尽） |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` & `README.md` | 用 `ExtractOkValue`/`ExtractErrValue`/`CommandSuccessByType` 从单一真相源同步渲染与错误函数类型，新增 `CNY`/`USD` 报表命令演练并更新项目说明 |

### 关键实现步骤与代码解析

#### 第 1 步：新增清晰可控的通用类型派生库（`src/types/type-utils.ts`，完整 29 行）

```ts
// projects/p1-cli-expense-tracker/src/types/type-utils.ts
import type { ErrResult, OkResult } from "./result.js";

/**
 * 递归深层只读：
 * 优先放行函数（函数在 TypeScript 中也属于 object），再逐层将对象与数组锁定为编译期只读。
 */
export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

/**
 * 从对象类型 T 中筛选出所有属性值满足类型 V 的字段名联合（1 层映射 + 索引访问，清晰可控）。
 */
export type KeysOfValueType<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T];

/**
 * 借助分布式条件类型 + infer，从 Result<T, E> 联合中提取成功分支携带的数据类型 T。
 * 注意：必须匹配 OkResult<infer T> 而非宽泛 Result<infer T, unknown>，避免失败分支干扰推断。
 */
export type ExtractOkValue<R> = R extends OkResult<infer T> ? T : never;

/**
 * 借助分布式条件类型 + infer，从 Result<T, E> 联合中提取失败分支错误类型 E。
 */
export type ExtractErrValue<R> = R extends ErrResult<infer E> ? E : never;
```

- **资深架构师级细节（一定要看懂第 24 行！）**：为什么 `ExtractOkValue<R>` 必须匹配 `OkResult<infer T>`，而**不能**写成 `R extends Result<infer T, unknown> ? T : never`？
  - 因为 `Result<T, E>` 本身是一个联合 `OkResult<T> | ErrResult<E>`！当分布式条件类型把 `ErrResult<LedgerError>` 送进去检测时，它居然也能匹配 `Result<infer T, unknown>` 的后半截 `ErrResult<unknown>`，导致这一支没地方推断 `T` 从而吐出 `unknown`，最后把 `CommandSuccess | unknown` 吞并成废柴 `unknown`！
  - 而精确匹配 `OkResult<infer T>` 后，`ErrResult<LedgerError>` 直接进假分支变 `never` 消失，最终干干净净留下 `CommandSuccess`！这就是吃透分布式条件类型后立刻能派上用场的真功夫。

#### 第 2 步：新增报表契约模块（`src/types/report.ts`，完整 37 行）

```ts
// projects/p1-cli-expense-tracker/src/types/report.ts
import type { CategorySummary, CurrencyCode, CurrencyTotals } from "./expense.js";
import type { DeepReadonly, KeysOfValueType } from "./type-utils.js";

// 从 CurrencyTotals 自动派生所有数值指标键名："totalIncomeCents" | "totalExpenseCents" | "netBalanceCents"
export type NumericMetricKey = KeysOfValueType<CurrencyTotals, number>;

// 固定展示顺序的只读指标键白名单
export const REPORT_METRIC_KEYS: readonly NumericMetricKey[] = [
  "totalIncomeCents",
  "totalExpenseCents",
  "netBalanceCents",
];

// 用 Record<NumericMetricKey, string> 强制全覆盖中文标签：新增数字指标若漏写标签立刻触发 TS2741
export const METRIC_LABELS: Readonly<Record<NumericMetricKey, string>> = {
  totalIncomeCents: "总收入",
  totalExpenseCents: "总支出",
  netBalanceCents: "净结余",
};

export interface MetricHighlight {
  readonly key: NumericMetricKey;
  readonly label: string;
  readonly amountCents: number;
}

export interface LedgerReportData {
  readonly currency: CurrencyCode;
  readonly recordCount: number;
  readonly totals: CurrencyTotals;
  readonly topExpenseCategory: CategorySummary | undefined;
  readonly categoryBreakdown: readonly CategorySummary[];
  readonly metricHighlights: readonly MetricHighlight[];
}

// 对外暴露深层只读报表快照，连嵌套的 totals 与 categoryBreakdown 元素都受编译期保护
export type FrozenLedgerReport = DeepReadonly<LedgerReportData>;
```

- **看第 5–19 行**：只要未来 `CurrencyTotals` 多加了一个数字指标（比如 `budgetRemainingCents: number`），`NumericMetricKey` 自动跟着更新，`METRIC_LABELS` 会立刻触发 `TS2741` 提醒你补上中文名——真正实现单一真相源！
- **看第 31 行**：在开启 `exactOptionalPropertyTypes: true` 的严格模式下，`topExpenseCategory` 显式标注为 `CategorySummary | undefined`（而不是 `?:`），这样当某币种下暂无支出记录、`categoryBreakdown[0]` 为 `undefined` 时可以直接安全赋值，绝不踩 `TS2375`。

#### 第 3 步：新增纯函数报表生成服务（`src/services/report-generator.ts`，完整 48 行）

```ts
// projects/p1-cli-expense-tracker/src/services/report-generator.ts
import type { CurrencyCode, CurrencyTotals, ExpenseRecord } from "../types/expense.js";
import type {
  FrozenLedgerReport,
  MetricHighlight,
  NumericMetricKey,
} from "../types/report.js";
import { METRIC_LABELS, REPORT_METRIC_KEYS } from "../types/report.js";
import { calculateTotals, summarizeByCategory } from "./expense-ledger.js";

/**
 * 基于派生白名单 NumericMetricKey 安全读取任意金额指标（传入 "currency" 等非数字键直接编译报错）
 */
export function pickNumericMetric(
  totals: CurrencyTotals,
  key: NumericMetricKey,
): number {
  return totals[key];
}

/**
 * 为指定币种生成深层只读的记账分析报表快照（零副作用纯函数）
 */
export function buildLedgerReport(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): FrozenLedgerReport {
  const currencyRecords = records.filter((record) => record.currency === currency);
  const totals = calculateTotals(currencyRecords, currency);
  const categoryBreakdown = summarizeByCategory(currencyRecords, currency, "expense");
  const topExpenseCategory = categoryBreakdown[0];

  const metricHighlights: readonly MetricHighlight[] = REPORT_METRIC_KEYS.map(
    (key): MetricHighlight => ({
      key,
      label: METRIC_LABELS[key],
      amountCents: pickNumericMetric(totals, key),
    }),
  );

  return {
    currency,
    recordCount: currencyRecords.length,
    totals,
    topExpenseCategory,
    categoryBreakdown,
    metricHighlights,
  };
}
```

#### 第 4 步：扩展命令契约、分发器与入口渲染（精准增量说明）

1. **在 `projects/p1-cli-expense-tracker/src/types/command.ts` 中**（在 `L08` 完整版基础上做三处精准追加）：
   - 第 `13` 行新增导入 `import type { FrozenLedgerReport } from "./report.js";`；
   - 在 `GroupExpensesCommand` 下方（第 `54–67` 行）新增 `ReportCommand` 并合入 `CliCommand` 联合：
   ```ts
   // projects/p1-cli-expense-tracker/src/types/command.ts (第 54–67 行)
   export interface ReportCommand {
     readonly type: "report";
     readonly currency: CurrencyCode;
   }

   export type CliCommand =
     | AddExpenseCommand
     | RemoveExpenseCommand
     | ListExpensesCommand
     | SummaryByCategoryCommand
     | CalculateTotalsCommand
     | PaginateExpensesCommand
     | GroupExpensesCommand
     | ReportCommand;
   ```
   - 在 `CommandSuccess` 的 `"group"` 分支之后（第 `99–112` 行）追加 `"report"` 分支，并导出基于内置 `Extract` 的 `CommandSuccessByType`：
   ```ts
   // projects/p1-cli-expense-tracker/src/types/command.ts (第 99–112 行)
     | {
         readonly type: "group";
         readonly groups: Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>>;
       }
     | {
         readonly type: "report";
         readonly report: FrozenLedgerReport;
       };

   // 借助内置条件类型 Extract，按命令判别字面量精准提取单个成功输出分支
   export type CommandSuccessByType<TType extends CommandSuccess["type"]> = Extract<
     CommandSuccess,
     { readonly type: TType }
   >;
   ```

2. **在 `projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts` 中**：
   - 第 `14` 行新增 `import { buildLedgerReport } from "./report-generator.js";`；
   - 第 `113–122` 行（`default:` 之前）补齐 `case "report"` 分支：
   ```ts
   // projects/p1-cli-expense-tracker/src/services/command-dispatcher.ts (第 113–122 行)
       case "report": {
         const report = buildLedgerReport(records, command.currency);
         return {
           ok: true,
           value: {
             type: "report",
             report,
           },
         };
       }
   ```

3. **在 `projects/p1-cli-expense-tracker/src/index.ts` 中**（在 `L08` 完整版基础上按顺序完成 5 处精准改造）：
   - **改动 ①（第 `1–16` 行）**：替换顶部导入区，引入 `CommandSuccessByType`、`ExtractOkValue`、`ExtractErrValue`，直接从 `executeCommand` 的返回值单一真相源自动派生成功与失败类型：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 1–16 行)
   import type { CliCommand, CommandSuccessByType } from "./types/command.js";
   import type { ExpenseRecord } from "./types/expense.js";
   import {
     ALL_EXPENSE_CATEGORIES,
     EXPENSE_CATEGORY_LABELS,
     formatAmount,
     normalizeRawNote,
   } from "./types/expense.js";
   import { assertNever, formatLedgerError } from "./types/result.js";
   import type { ExtractErrValue, ExtractOkValue } from "./types/type-utils.js";
   import { executeCommand } from "./services/command-dispatcher.js";

   // 从 executeCommand 返回值自动派生成功与失败类型（单一真相源，无需重复手写签名）
   type DispatchedSuccess = ExtractOkValue<ReturnType<typeof executeCommand>>;
   type DispatchedError = ExtractErrValue<ReturnType<typeof executeCommand>>;
   type ReportCommandOutput = CommandSuccessByType<"report">;
   ```
   - **改动 ②（第 `32–54` 行）**：在 `printRecords` 下方新增 `renderReport` 与 `printDispatchedError` 两个完整辅助函数，并将紧接其后的 `renderSuccess` 函数签名（第 `54` 行）参数类型从 `CommandSuccess` 改为 `DispatchedSuccess`：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 32–52 行新增)
   function renderReport(output: ReportCommandOutput): void {
     const report = output.report;
     const highlightsText = report.metricHighlights
       .map((item) => `${item.label} ${formatAmount(item.amountCents, report.currency)}`)
       .join(" | ");
     console.log(
       `  [${report.currency} 深层只读分析报表] 有效记录 ${report.recordCount} 条 | ${highlightsText}`,
     );
     if (report.topExpenseCategory !== undefined) {
       const top = report.topExpenseCategory;
       console.log(
         `    最大支出分类：${EXPENSE_CATEGORY_LABELS[top.category]}（${top.category}）${formatAmount(top.totalCents, report.currency)}（共 ${top.count} 笔）`,
       );
     } else {
       console.log("    最大支出分类：暂无支出记录");
     }
   }

   function printDispatchedError(error: DispatchedError): void {
     console.log(`  [拦截:${error.code}] ${formatLedgerError(error)}`);
   }
   ```
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 54 行签名替换)
   function renderSuccess(output: DispatchedSuccess): void {
     // switch 内部原有 7 个 case 保持 L08 不变，在 default 前补充改动 ③
   }
   ```
   - **改动 ③（第 `96–104` 行）**：在 `renderSuccess` 的 `case "group"` 与 `default:` 之间追加 `case "report"`，并将紧下方第 `104` 行运行标题升级为 `L09`：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 96–104 行)
       case "report":
         renderReport(output);
         break;
       default:
         assertNever(output, "renderSuccess");
     }
   }

   console.log("=== P1 CLI 个人记账与预算分析引擎（L09 报表类型派生工具升级） ===");
   ```
   - **改动 ④（第 `179–183` 行）**：在 `commandQueue` 中找到 `{ type: "group" }`（**务必确认位于 `{ type: "remove", id: "REC-005" }` 之后、4 条非法边界测试之前**，否则还没删掉 `REC-005` 就会算出与下方验收结果不一致的 CNY 报表数字），紧随其后追加 `CNY` 与 `USD` 两条报表命令：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 179–183 行)
     // 合法按分类泛型分组与深层只读报表命令
     { type: "group" },
     { type: "report", currency: "CNY" },
     { type: "report", currency: "USD" },
   ```
   - **改动 ⑤（第 `215–227` 行）**：在主循环中，将原本失败分支里的 `console.log(...)` 替换为调用 `printDispatchedError(result.error)`：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 215–227 行)
   for (const command of commandQueue) {
     const result = executeCommand(currentLedger, command);
     if (!result.ok) {
       printDispatchedError(result.error);
       continue;
     }

     // 仅当新增或删除命令成功时，用返回的新快照替换当前账本引用（旧快照保持不可变）
     if (result.value.type === "add" || result.value.type === "remove") {
       currentLedger = result.value.records;
     }
     renderSuccess(result.value);
   }
   ```

### 项目级验收命令与预期结果

在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```

`typecheck` 零报错退出，`start` 在保留全部原有命令与 4 项非法边界拦截输出的同时，新增输出两份深层只读分析报表：

```text
  [CNY 深层只读分析报表] 有效记录 3 条 | 总收入 ¥500.00 | 总支出 ¥100.00 | 净结余 ¥400.00
    最大支出分类：餐饮美食（food）¥100.00（共 2 笔）
  [USD 深层只读分析报表] 有效记录 1 条 | 总收入 $0.00 | 总支出 $19.90 | 净结余 -$19.90
    最大支出分类：学习成长（study）$19.90（共 1 笔）
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：`error TS1338: 'infer' declarations are only permitted in the 'extends' clause of a conditional type.`
- **根因解析**：把 `infer R` 写到了条件类型的 `extends` 子句之外（例如写进了普通对象类型 `{ a: infer R }`，或者误写到了条件类型冒号 `:` 后面的假分支里）。
- **一步步修复法**：
  1. 检查 `infer` 所在位置，确认外层一定存在形如 `T extends 模板 ? 真分支 : 假分支` 的条件类型；
  2. 确保 `infer R` 只写在 `extends` 右侧的模板里，且变量 `R` 只在 `?` 后面的真分支里使用。

### Q2：手写 `DeepReadonly<T>` 后，调用对象里的方法突然报 `TS2349: This expression is not callable. Type '{}' has no call signatures.`
- **根因解析**：忘了在 `T extends object` 之前先放行函数类型！在 TypeScript 中函数也满足 `extends object`，落入 `{ readonly [K in keyof T]: ... }` 映射后，函数的调用签名会丢失，退化成空对象 `{}`。
- **一步步修复法**：
  1. 在 `DeepReadonly<T>` 的最前面加上函数放行分支：`T extends (...args: never[]) => unknown ? T : ...`；
  2. 如果你是在修改 `DeepReadonly` 对象内部字段或数组下标时遇到 `TS2540` / `TS2542`，那说明保护生效了——请改为返回新对象/新数组副本（不可变更新），不要试图原地改写。

### Q3：为什么 `IsString<string | number>` 算出来的不是 `"no"`，而是 `"yes" | "no"`？传入 `never` 怎么直接变 `never` 了？
- **根因解析**：因为条件类型左侧是裸类型参数 `T`，自动触发了**分布式条件类型**——联合类型会被拆开逐个分支求值再合并；而 `never` 是包含 0 个成员的空联合，遍历 0 次的结果直接是 `never`。
- **一步步修复法**：
  1. 如果你的本意是“把 `T` 当作一个整体判断是否等于或归属某个类型”，用单元素元组封箱关分发：把 `T extends U` 改成 **`[T] extends [U]`**；
  2. 如果你的本意就是对联合逐项筛选（像 `MyExclude`/`MyExtract`），保持裸类型参数 `T extends U` 即可。

### Q4：`error TS2589: Type instantiation is excessively deep and possibly infinite.`
- **根因解析**：手写递归类型（例如 `DeepReadonly`、`MyAwaited` 或嵌套多层路径拼接）时漏写了终止条件，或者嵌套层级过深，触发了 TypeScript 编译器内置的“防死循环深度熔断机制”。
- **一步步修复法**：
  1. 立刻检查递归分支的终止条件（例如 `MyAwaited` 在不再是 `Promise` 时必须返回 `T`；`DeepReadonly` 在非对象原始值时必须停止递归）；
  2. 如果业务类型本身不需要深层递归推导，果断按**企业停手红线 1** 删掉复杂递归，改用显式 `interface` 或最多 1–2 层扁平派生。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：已知下面两个工具类型：
```ts
type CheckA<T> = T extends string ? "yes" : "no";
type CheckB<T> = [T] extends [string] ? "yes" : "no";
```
请问以下 4 个类型分别求值成什么？
1. `CheckA<string | number>`
2. `CheckB<string | number>`
3. `CheckA<never>`
4. `CheckB<never>`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. `CheckA<string | number>` → **`"yes" | "no"`**
  2. `CheckB<string | number>` → **`"no"`**
  3. `CheckA<never>` → **`never`**
  4. `CheckB<never>` → **`"yes"`**
- **原理解析**：`CheckA` 使用裸类型参数 `T`，会触发自动分发，所以第 1 题拆成两个分支并集得 `"yes" | "no"`，第 3 题对 0 个元素的空联合 `never` 分发 0 次直接得 `never`。`CheckB` 用 `[T]` 封箱关闭了分发，因此第 2 题拿整体 `[string | number]` 判断得 `"no"`，第 4 题拿非空元组 `[never]` 判断（空集 `never` 是任何类型的子集）得 `"yes"`。

</details>

**题 2**：为什么本课实现的 `DeepReadonly<T>` 必须把 `T extends (...args: never[]) => unknown ? T` 写在 `T extends object` 的前面？如果调换顺序会发生什么后果？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为在 TypeScript 的类型系统里，**函数类型也属于 `object` 的子集**。
- **原理解析**：如果把 `T extends object` 写在前面，所有函数属性（如 `onAlert?: (msg: string) => string`）都会先命中 `T extends object` 分支，接着被 `{ readonly [K in keyof T]: ... }` 映射成一个丢掉了调用签名的空对象 `{}`，导致后续调用该函数时触发 `TS2349: This expression is not callable`。把函数分支排在最前面原样返回 `T`，就能既锁死所有嵌套数据又完好保留回调函数的可调用性。

</details>

### 第二关：火眼金睛排错与推演（2 题）

**题 3**：下面这段代码里藏着 **2 处严重问题**，请先不运行，指出它们分别错在哪里、会触发什么编译错误，并给出正确改法：

```ts
// 意图 1：提取对象中 data 属性的类型
type BadUnwrapData<T> = T extends { data: unknown } ? infer D : never;

// 意图 2：手写深层只读
type BadDeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: BadDeepReadonly<T[K]> }
  : T;
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题 1（`BadUnwrapData`）**：把 `infer D` 错写在了 `?` 后的真分支里，会立刻触发 **`TS1338`**（`'infer' declarations are only permitted in the 'extends' clause of a conditional type.`）。`infer D` 必须写在 `extends` 右侧的模板里去“掏字”，真分支里再使用 `D`。
- **问题 2（`BadDeepReadonly`）**：漏掉了函数放行分支，遇到包含方法或回调属性的对象时，方法会退化成 `{}`，调用时触发 **`TS2349`**。
- **推荐修复写法**：
```ts
type GoodUnwrapData<T> = T extends { readonly data: infer D } ? D : never;

type GoodDeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: GoodDeepReadonly<T[K]> }
    : T;
```

</details>

**题 4**：阅读下面关于 `Result<T, E>`（`OkResult<T> | ErrResult<E>`）的两段写法：
```ts
type WrongExtractOk<R> = R extends Result<infer T, unknown> ? T : never;
type RightExtractOk<R> = R extends OkResult<infer T> ? T : never;
```
请推演当传入 `Result<string, { code: "FAIL" }>` 时，`WrongExtractOk` 为什么会失效，而 `RightExtractOk` 为什么能精确得到 `string`？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`WrongExtractOk` 会退化成毫无用处的 **`unknown`**，而 `RightExtractOk` 能精确产出 **`string`**。
- **原理解析**：`Result<string, { code: "FAIL" }>` 展开后是 `OkResult<string> | ErrResult<{ code: "FAIL" }>`。
  1. 在 `WrongExtractOk` 中，分布式条件类型把两个分支分别拿去比对 `OkResult<infer T> | ErrResult<unknown>`：`OkResult<string>` 推导出 `T = string`，但 `ErrResult<{ code: "FAIL" }>` 也会命中后半截 `ErrResult<unknown>`，此时找不到任何约束 `T` 的线索，`T` 退化为 `unknown`；最终 `string | unknown` 合并成 `unknown`！
  2. 在 `RightExtractOk` 中，只匹配 `OkResult<infer T>`：`OkResult<string>` 推导出 `string`，`ErrResult<{ code: "FAIL" }>` 进假分支变成 `never`；最终 `string | never` 干净收口为 `string`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请遵守本课确立的“最多 1–2 层、零 `any`、报错清晰”企业红线，独立手写一个实用小工具类型 **`UnwrapArrayOrSelf<T>`**：
- **功能要求**：
  1. 如果传入的 `T` 是数组或只读数组（如 `string[]`、`readonly ExpenseRecord[]`），则提取其单个元素类型（`string`、`ExpenseRecord`）；
  2. 如果传入的 `T` 本身不是数组（如 `number`、`{ id: string }`），则原样返回 `T`；
  3. 严禁使用 `any`，只用 1 行条件类型 + `infer` 实现，并写出 3 组静态类型验证赋值。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 模板用 `readonly (infer U)[]`（因为普通可变数组 `T[]` 是只读数组 `readonly T[]` 的子集，所以写 `readonly (infer U)[]` 可以同时匹配 `string[]` 和 `readonly string[]`！）；
  2. 匹配成功返回 `U`，不匹配时按题意原样返回 `T`（而不是 `never`）。
- **完整参考实现**：
```ts
export type UnwrapArrayOrSelf<T> = T extends readonly (infer U)[] ? U : T;

// 3 组编译期验证：
const itemFromMutableArray: UnwrapArrayOrSelf<string[]> = "hello";
const itemFromReadonlyArray: UnwrapArrayOrSelf<readonly number[]> = 42;
const plainValue: UnwrapArrayOrSelf<{ readonly id: string }> = { id: "REC-001" };

console.log(itemFromMutableArray, itemFromReadonlyArray, plainValue.id);
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **条件类型是编译期的集合分拣机**：裸类型参数 `T extends U ? X : Y` 遇到联合会自动拆开逐个求值（遇到空集 `never` 直接得 `never`）；需要整体判断时，用单元素元组 `[T] extends [U]` 封箱关闭分发。
2. **映射修饰符与递归 `DeepReadonly<T>`**：`-readonly` / `-?` 可批量移除只读或可选标签；写递归 `DeepReadonly` 时**必须先把 `(...args: never[]) => unknown` 排在 `T extends object` 之前**，防止函数被抹成不可调用的 `{}`。
3. **`infer` 是 `extends` 子句里的镂空取字窗口**：用它可以 1 行拆穿 `ReturnType`、`ElementOf` 和多层嵌套 `Awaited` 的底层原理；对可辨识联合（如 `Result`）提取单分支时，务必精准匹配目标分支（`OkResult<infer T>`）。
4. **守住企业级 3 条停手红线**：条件嵌套不过 2 层、故意传错参数报错必须直指具体类型而非 `never` 天书、运行时动态规则交给 Zod 校验与单测而非硬拗类型体操。
5. **所有类型体操在运行前 100% 擦除**：它零运行开销，但也绝不能替代运行时的真实数据校验！

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 类型体操（Type Gymnastics） | 用 TS 类型语法组合复杂编译期推导的俗称；适度可减重复，过度则毁可读性 |
| 条件类型（`T extends U ? X : Y`） | 编译期按集合包含关系二选一产出新类型的“类型分拣机” |
| 分布式条件类型（Distributive Conditional Type） | 裸类型参数遇联合时自动逐项拆开过检再合并的机制；遇空集 `never` 直接产 `never` |
| 元组（Tuple Type, `[A, B]`） | 长度与每位类型都固定的特殊数组；用 `[T] extends [U]` 可关闭自动分发 |
| `Extract<T, U>` | 官方条件类型工具，从联合 `T` 中只保留能归入 `U` 的子成员（与 `Exclude` 相反） |
| 映射类型修饰符（`+readonly`/`-readonly`/`+?`/`-?`） | 写在映射类型里批量增删只读锁和可选问号的编译期开关 |
| 同态映射类型（Homomorphic Mapped Type） | 直接基于 `[K in keyof T]` 遍历键名的映射类型，自动保留原修饰符及数组/元组结构 |
| 递归类型与 `DeepReadonly<T>` | 按终止条件调用自身逐层处理嵌套结构的类型；`DeepReadonly` 锁死多层对象与数组并放行函数 |
| 剩余参数（`...args`）与函数参数逆变（`(...args: never[]) => unknown`） | `...args` 把形参收集为数组；用 `never[]` 作参数、 `unknown` 作返回值可零 `any` 匹配所有函数 |
| `infer` 关键词 | 仅能写在条件类型 `extends` 子句里的临时占位符，用于从函数/数组/包装盒掏出局部类型 |
| `Promise<T>` 预览与 `Awaited<T>` | `Promise<T>` 是代表未来异步结果的包装盒（运行时机制见 `L10`）；`Awaited<T>` 递归拆箱取出内部类型 |
| 键重映射（`as`）、模板字面量类型与 `Capitalize<S>` | 映射时用 `as` 改名/过滤键、用反引号拼接字面量类型并将首字母大写；业务代码应克制使用 |

### 本课 AI 辅助学习/开发守则（阶段一：新手期 · 识破 AI “炫技泛型”，坚持可读优先）

这一课是新手期最容易被 AI 带偏的分水岭——AI 非常喜欢在回答 TypeScript 问题时展示“高深莫测的多层嵌套条件类型”或顺手塞进 `(...args: any[]) => any`。请严格执行下面两条守则：

- **推荐这样用 AI（绿灯行为）**：
  - 遇到开源库或报错里看不懂的复杂工具类型，复制这条“草稿纸分步推演”提示词：
    > “我正在学习 TypeScript（Phase 1 第 9 课：条件类型、映射类型与 `infer`）。我看不懂下面这个类型定义：`[粘贴类型]`。请拿具体类型 `[例如：{ id: string; amount: number }]` 代入，**像演算草稿纸一样按第 1 步、第 2 步、第 3 步展开它的推导过程**，最后告诉我它是否适合直接放进业务代码，还是应该简化？”
  - 自己写完自定义类型工具后，先故意传错一次参数跑 `tsc --noEmit`，再把类型定义连同真实报错一起交给 AI 充当红线审查官：“请检查下面这段派生类型是否超过 2 层条件嵌套、有没有隐式 `any`，以及传错参数后的这条 `tsc` 报错是否清晰可读（有没有退化成 `never` 或多层匿名展开）。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接把 AI 生成的超过 2 层嵌套、带晦涩单字母泛型或复杂模板字面量键重映射的“类型体操”原样贴进项目——只要你自己 30 秒内讲不清它传错参数会报什么错，就必须要求 AI 重构成扁平具名类型或显式 `interface`；
  - ❌ 放任 AI 在写 `ReturnType`/`DeepReadonly` 类工具时用 `(...args: any[]) => any` 偷懒，请明确要求使用零 `any` 的 `(...args: never[]) => unknown`。

### 下节预告
今天我们在拆解 `MyAwaited<T>` 时提前认识了异步包装盒 `Promise<T>`，也反复强调了最重要的一条底线：**无论把条件类型、映射类型、`infer` 和 `DeepReadonly` 写得多完美，它们在代码跑起来之前都会被 100% 擦除！**

如果明天 P1 记账工具真的要从本地硬盘读取一个 `expenses.json` 文件，用户手滑把里面的 `amountCents` 改成了 `"abc"` 甚至删坏了括号——TypeScript 编译期完全拦不住！下一课 **`L10`：异步编程与运行时边界：Promise、`async/await` 与 Zod 校验**，我们将彻底揭开 JS 单线程事件循环与 `Promise` 的底层真相，并用 **Zod** 为 P1 打造真正坚不可摧的本地 JSON 读写与运行时防线！我们下节课见！
