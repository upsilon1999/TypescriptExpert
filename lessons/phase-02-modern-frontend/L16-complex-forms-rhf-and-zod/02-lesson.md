# `L16`：复杂表单工程：React Hook Form + Zod 强类型校验

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[`L07` 可辨识联合与类型收窄](../../phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)、[`L10` 异步与 Zod 运行时边界](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[`L13` 状态心智模型与 `useReducer`](../L13-state-mindset-and-immutable-updates/02-lesson.md)、[`L14` `useEffect` 与 `useRef`](../L14-effects-and-custom-hooks/02-lesson.md)、[`L15` 通用 UI 原语与 `Modal`](../L15-enterprise-component-architecture/02-lesson.md)
> **关联 Demo**：[`demos/L16-D01-rhf-zod-linked-validation`](../../../demos/L16-D01-rhf-zod-linked-validation/README.md)、[`demos/L16-D02-dynamic-field-array`](../../../demos/L16-D02-dynamic-field-array/README.md)
> **关联项目**：[`projects/p2-habit-dashboard-web`](../../../projects/p2-habit-dashboard-web/README.md)

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 能用渲染次数对比数据讲清**受控表单（Controlled Form）**与**非受控表单（Uncontrolled Form）**的本质差异，明白为什么中大型多字段表单首选 React Hook Form。
- [ ] 能用 `useForm` + `register` + `zodResolver` 将 Zod Schema 作为**表单校验规则与 TypeScript 静态类型的单一真相源**，实现单字段校验、`valueAsNumber` 数字处理与 `.superRefine` 跨字段联动校验。
- [ ] 能用 `useFieldArray` 管理动态增删的对象数组字段，深刻理解为什么必须使用 `key={field.id}` 而不是数组下标 `key={index}`，并能落地跨行查重校验。
- [ ] 能为表单配齐标准无障碍属性（`<form noValidate>`、`<label htmlFor>`、`aria-invalid`、`aria-describedby`、`role="alert"`、`<fieldset>`/`<legend>`），并复用 `L15` 的 `Modal` 原语为 `P2` 落地完整的“新建 / 编辑习惯”复杂配置表单。

### 课前 1 分钟环境检查
在仓库根目录打开终端，确认前序 `L15` 校验与 `P2` 依赖已就绪：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
```

预期输出 Node `>= 22.14.0`、pnpm `>= 10.0.0`，且 `typecheck` 无报错返回。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会在当段用大白话讲透，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课我们给 `HabitFlow` 做好了精致的 `Modal` 弹窗和通用 UI 原语，现在产品经理提了一个极其真实的日常需求：**“给用户加一个新建/编辑习惯表单，包含习惯名称、说明、分类、打卡频率（每日 / 仅工作日 / 自定义）、每周目标天数，还能动态添加最多 3 个每日提醒时段。”**

如果你直接沿用 `L13` 写单搜索框的惯性，用纯 `useState` 硬写这个表单，很快就会遭遇 **4 重连环车祸**：

1. **全表单卡顿重渲染**：为了管 6 个字段加动态数组，你一口气写了 6 个 `useState` 和 6 个 `onChange`；用户在“习惯名称”里每敲 1 个字母，整个弹窗连带下方几十行提醒时段和下拉选项跟着全量重跑一遍。
2. **校验规则与类型“两张皮”**：你手写了十几行 `if (title.trim().length < 2)`、`if (frequency === "daily" && days !== 7)` 散落在提交函数里；产品改了一条规则，你改了 `if` 却忘了改 TypeScript 接口，或者漏了判空把 `<input type="number">` 吐出的字符串 `"5"` 当数字传进状态层。
3. **动态数组删一行全乱套**：点击删除第 1 个提醒时段时，如果你顺手写了 `key={index}`，剩下几行的输入框或局部状态立刻错位“张冠李戴”。
4. **浏览器原生气泡截胡与弹窗残留脏数据**：没关闭浏览器原生校验气泡导致各浏览器提示五花八门；先点“编辑晨跑”关闭后，再点“新建习惯”，表单里居然还残留着“晨跑 30 分钟”！

中大型企业前端团队早就用 **`React Hook Form + Zod`** 彻底终结了这 4 类泥潭。今天我们从底层机制到实战落地，一次性吃透这套行业标准方案！

---

## 3. 核心概念精讲

### 3.1 受控表单 vs 非受控表单：为什么敲一个字不该重画整张表？

> **新术语解释**：
> - **受控表单（Controlled Form）与非受控表单（Uncontrolled Form）**——在 `L13` 我们学过受控输入框：把输入值存进 React 的 `useState`，通过 `value` + `onChange` 让 React 接管每一次击键，这就叫**受控表单**；而**非受控表单**则是把输入的日常草稿直接交给浏览器原生 DOM 节点自己保管，React 不在每次击键时插手重渲染，只在校验或提交时顺着 `ref`（`L14` 学过的 DOM 引用盒子）一次性把值读出来。
> - **表单标签（`<form>`）、输入占位提示（`placeholder`）、多行文本框（`<textarea>`）与提交按钮（`type="submit"`）**——`<form>` 是 HTML 用来把一组输入框与提交动作打包成完整表单的语义容器；`placeholder` 是输入框为空时显示的浅色引导文字；`<textarea rows={2}>` 是支持回车换行的多行文本输入框（`rows` 指定默认显示行数）；放在 `<form>` 内的 `<button type="submit">` 点击（或在单行输入框按回车）会自动触发表单提交事件（回忆 `L13`：普通功能按钮一律显式标 `type="button"` 防止误触提交）。

我们用生活场景对比两者的工作方式：
- **受控表单（`useState`）** 就像你手写一份 20 栏的入职申请表，旁边站着一位极度紧张的秘书——**你每写一个笔画，秘书就把整张纸抽走重新复印一份，再塞回你手里让你写下一笔**。只有一个搜索框时还好，表单一旦有几十个格子，页面就会明显掉帧。
- **非受控表单（React Hook Form）** 就像考场发给你一张完整的纸质答题卡——**允许你安安静静地把所有填空题写在纸面（真实 DOM）上，监考老师全程不打扰你；直到你点击“交卷”（提交）或触发检查规则时，老师才按每个题号的挂钩编号（`ref`）一口气把整张卷子的答案收走批改**。

```mermaid
flowchart LR
  subgraph S1["受控表单 (useState 模式)"]
    A1["用户敲 1 个字母"] --> A2["触发 onChange -> setState"] --> A3["整棵表单组件重新渲染"] --> A4["把新 value 写回 DOM"]
  end

  subgraph S2["非受控表单 (React Hook Form 模式)"]
    B1["用户敲 1 个字母"] --> B2["浏览器原生 DOM 自己保存草稿<br/>(组件 0 次多余重渲染)"]
    B3["点击提交 / 触发校验"] --> B4["RHF 顺着 ref 采集值并送入 Zod"] --> B5["仅在 errors 变化时局部刷新提示"]
  end
```

> **类比边界提醒**：非受控表单并不是“永远绝不重渲染”！当出现下面两种真实需求时，React Hook Form 依然会精准触发渲染：① 某个字段的校验错误从无到有（或修复消红）时，需要刷新错误文案；② 你明确要求某个字段联动改变界面（例如切换“打卡频率”后实时更换下方提示语），此时用 `useWatch` 只订阅那一个字段变化，而不会让其它无关输入框陪跑。

---

### 3.2 React Hook Form + `zodResolver`：把 Zod 变成表单的单一真相源

> **新术语解释**：
> - **React Hook Form（简称 RHF）与 `useForm`**——现代 React 生态最主流的企业级表单库，底层依托非受控 `ref` 订阅实现极低重渲染开销；`useForm<T>()` 是用来初始化一套表单实例的核心 Hook，返回字段注册器、提交包装器、表单状态与重置工具。
> - **字段注册（`register`）、提交流程包装器（`handleSubmit`）、表单状态（`formState`）与表单重置（`reset`）**——`register("title")` 返回 `{ name, ref, onChange, onBlur }` 属性包，用 JSX 属性展开 `{...register("title")}` 贴到输入框上就把 DOM 挂接给了 RHF；`handleSubmit(onValid)` 包装在 `<form onSubmit={...}>` 上，自动拦截原生页面刷新、运行校验，**仅在全部校验通过时**把清洗后的强类型数据交给你的 `onValid` 回调；`formState` 暴露 `errors`（各字段错误对象）、`isSubmitting`（是否正在提交）、`isDirty`（是否被用户修改过）；`reset(nextValues)` 用于一键重置整个表单值与报错状态。
> - **校验解析器（Validation Resolver）与 `zodResolver`**——RHF 本身不捆绑特定校验库，而是通过 `@hookform/resolvers/zod` 提供的适配桥梁 `zodResolver(schema)` 把你在 `L10` 学过的 Zod Schema 接入 RHF，把 Zod 的报错自动翻译并挂到对应的 `formState.errors.<字段>` 上。
> - **字段路径类型（`Path<T>` 与 `FieldValues`）**——RHF 内置的泛型约束，把 `register(...)` 和 `errors` 允许填写的字段名严格锁死在表单类型 `T`（通常由 `z.infer<typeof schema>` 自动反推）的合法路径白名单中；只要你拼错一个字母，TypeScript 编译期立刻报 `TS2345`。
> - **跨字段联动校验（Cross-Field Validation）与 `z.ZodIssueCode.custom`**——单个字段校验只能看自己（如密码不少于 6 位），而需要同时比较两个或多个字段（如确认密码必须等于密码、每日模式天数必须等于 7）的规则叫跨字段联动校验；在 Zod `.superRefine((data, ctx) => ...)` 中调用 `ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["字段名"], message: "..." })`，即可把自定义错误精准挂到指定输入框下方。

把以上积木拼在一起，就形成了一套**编译期 + 运行时无缝咬合的单一真相源闭环**：

1. **只写一份 Zod Schema**：定义好所有单字段规则（如 `.trim().min(2)`、`z.enum(...)`）与跨字段规则（`.superRefine(...)`）；
2. **静态类型自动反推**：`type RegisterFormValues = z.infer<typeof registerSchema>`；
3. **接入 `useForm<RegisterFormValues>({ resolver: zodResolver(registerSchema), defaultValues: ... })`**：
   - 写 `{...register("nickname")}` 时享受自动补全与拼写检查；
   - 点击提交时 `handleSubmit(onValid)` 保证进入 `onValid(data)` 的 `data` 既在编译期是 `RegisterFormValues`，又在运行时 100% 通过了 Zod 严格安检！

> **一个极其重要、新手常困惑的 Zod 规则（呼应 `L10`）**：`z.object({...}).superRefine(...)` 外层的跨字段联动，**只有在内层所有单字段都合法通过后才会执行**！这样设计是为了避免用户还没填完基础字段时，页面同时被单字段错和跨字段错双重刷屏。一会儿我们在 `L16-D01` 实验 2 里就能亲眼见证这个两阶段拦截过程。

---

### 3.3 数字输入陷阱（`valueAsNumber`）与局部联动（`useWatch` / `setValue`）

> **新术语解释**：
> - **数字值转换选项（`valueAsNumber`）与输入/输出类型（`z.input` / `z.output` / `z.coerce`）**——浏览器 `<input type="number">` 在 DOM 里本质存的依然是字符串（例如 `"5"`）；给 `register("weeklyGoal", { valueAsNumber: true })` 开启此选项后，RHF 会在采集阶段读取原生数字值，把 `"5"` 转成真正的数字 `5`，把清空后的空白框转成 `NaN`（可写作 `Number.NaN`）。另外，当 Zod Schema 含类型强制转换（如 `z.coerce.number()` 允许先收 `unknown`/字符串再强转数字）时，进入 Schema 前的**输入类型 `z.input<typeof S>`** 会与校验后的**输出类型 `z.output<typeof S>`（即 `z.infer`）**不一致，容易在严格 TS 下与 `useForm<T>` 产生类型冲突。
> - **局部字段监听（`useWatch` / `watch`）、编程设值（`setValue` / `getValues`）与受控桥接器（`Controller`）**——`watch("field")` 在顶层调用会触发整个表单组件重渲染，而 `useWatch({ control, name: "field" })` 能把监听隔离在当前需要联动的局部组件范围，其中 `control` 是 `useForm()` 返回的内部控制句柄；`getValues("field")` 按需静默读取当前最新值而不引发重渲染；`setValue("field", val, { shouldValidate: true })` 以代码方式主动改写某字段并可选立刻复验；如果表单里嵌入了不暴露原生 `ref` 的第三方自定义受控控件，可用 RHF 的 `<Controller>` 做桥接。
> - **`satisfies` 运算符与 `z.enum`**——`satisfies` 是 TypeScript 的“只体检不拓宽”约束运算符（例如 `const LIST = ["daily", "weekdays", "custom"] as const satisfies readonly HabitFrequency[]`）：它既让编译器核对数组里的每一项都严格属于 `HabitFrequency`，又完整保留 `as const` 的精确字面量元组类型，以便直接传给 Zod 的枚举校验器 **`z.enum(...)`**（校验输入必须命中指定字符串白名单之一）。

这里有一条帮你省下无数排查时间的**企业级严格模式最佳实践**：

| 处理 `<input type="number">` 的方案 | 填 `"6"` 时送进 Zod 的值 | 清空输入框时送进 Zod 的值 | TS 严格模式类型体验 | 推荐度 |
| :--- | :---: | :---: | :--- | :---: |
| ❌ 裸写 `register("days")` + `z.number()` | `"6"`（字符串，直接校验失败！） | `""`（字符串） | 类型看着像对，运行必挂 | 绝对避免 |
| ⚠️ `z.coerce.number()` | `"6"` → 强转 `6` | `""` → **被 JS 偷偷转成 `0`！** | `z.input` 与 `z.output` 不同，易触发 `zodResolver` 泛型报错 | 慎用（空串变 `0` 极易埋坑） |
| ✅ `register("days", { valueAsNumber: true })` + `z.number({ invalid_type_error: "..." })` | `6`（真 `number`） | `NaN` → 被 `invalid_type_error` 友好中文拦截！ | **`z.input` 与 `z.output` 均为 `number`，完美零冲突** | **强烈推荐（本课锁定）** |

> **类比边界提醒**：把 `valueAsNumber: true` 想象成在邮局柜台装了一台自动点钞机——纸上写着 `"6"` 就吐出真正的数字 `6`，格子空白就亮红灯报 `NaN` 让 Zod 输出“每周目标必须填写有效数字”，绝不会像 `z.coerce.number()` 那样把空白当成 `0` 蒙混过关！但要注意，`valueAsNumber` 仅对原生 `<input type="number">` / `<input type="range">` 有效，普通文本金额带千分位逗号（如 `"1,200"`）仍需自行解析清洗。

---

### 3.4 动态字段数组（`useFieldArray`）与为什么严禁写 `key={index}`

> **新术语解释**：
> - **动态字段数组（`useFieldArray` / `fields` / `append` / `remove` / `field.id`）**——RHF 专用于管理表单里可动态增删列表项（如多条提醒时段、多条教育经历）的 Hook。传入 `{ control, name: "reminders" }` 后返回：`fields`（当前所有行数组，RHF 自动为每行注入稳定唯一键 **`field.id`**）、`append(item)`（末尾追加一行）、`remove(index)`（删除指定下标行）。**硬性规定**：① 数组每一项必须是**对象**（如 `{ time: string }`），不能是裸 `string[]`，否则无法挂载 `field.id`；② 渲染列表时必须写 **`key={field.id}`**，严禁写 `key={index}`！

为什么 `key={index}` 在动态数组表单里是一颗隐蔽巨雷？

想象游乐园排队检票：如果你按位置喊“第 0 号、第 1 号、第 2 号”，并在 0 号手里贴了一张专属标签“入队标签#07:30”，1 号贴了“入队标签#12:00”，2 号贴了“入队标签#21:00”。
当队首的 0 号（`07:30`）退出队伍（`remove(0)`）后：
- 如果 React 靠 **`key={index}`** 认人，React 会对比前后两份名单：“原来有 `key=0, 1, 2`，现在有 `key=0, 1`——哦，只是把最后面的 `key=2` 删了，前面 `key=0` 和 `key=1` 的旧组件实例都还在！”于是旧的 `key=0` 组件带着“入队标签#07:30”的局部状态活了下来，生生套在了如今排第一的 `12:00` 身上！
- 而如果 React 靠 **`key={field.id}`** 认人，每个人在入队时都戴了终身唯一的游乐园手环编号；0 号退队时，React 精准卸载 0 号手环对应的整个 DOM 与状态，剩下的 `12:00` 和 `21:00` 原封不动严丝合缝！

> **类比边界提醒**：`field.id` 只是 RHF 在前端内存里随机派发的“临时游乐园手环号”，**只用于 React 渲染 `key` 和生成该行关联的无障碍 ID**；当你把表单提交给业务状态或后端数据库时，应按业务模型映射成干净的数据（例如 P2 中把 `{ time: "07:30" }[]` 映射成 `reminderTimes: ["07:30"]`），不要把临时 `field.id` 当成永久数据库主键存盘。

---

### 3.5 表单无障碍（a11y）标准契约与原生校验接管

> **新术语解释**：
> - **表单无障碍与原生校验接管（Form Accessibility / a11y / `noValidate` / `aria-invalid` / `aria-describedby` / `<fieldset>` / `<legend>`）**——
>   - **`<form noValidate>`**：显式关闭浏览器各异的原生气泡拦截，把 100% 的校验控制权与错误展示统一交给 React Hook Form + Zod（不会影响移动端 `<input type="number">` 弹出数字键盘）；
>   - **`aria-invalid={errors.field !== undefined}`**：告诉屏幕阅读器与自动化测试工具“当前输入框正处于校验不通过状态”；
>   - **`aria-describedby="err-field"`**：在输入框和对应 `<p id="err-field" role="alert">` 错误节点之间拉起语义连线，盲人用户聚焦该框时读屏器会自动朗读具体错误原因（`role="alert"` 会在错误出现瞬间主动播报）；
>   - **`<fieldset>` 与 `<legend>`**：HTML 标准表单分组标签——`<fieldset>` 把一组相关动态字段（如“提醒时段列表”）圈成逻辑区块，`<legend>` 作为该区块的无障碍标题。

记住企业级表单每个字段的 **4 件套标准配装**：
1. `<label htmlFor={id}>` 绑定输入框 `id`（点击标签文字就能自动聚焦输入框）；
2. 输入框自身标注 `aria-invalid` 与 `aria-describedby`；
3. 错误提示使用 `<p id={errorId} role="alert">{error.message}</p>`；
4. 最外层 `<form noValidate onSubmit={handleSubmit(onValid)}>` 统一收口提交。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的样式和业务代码干扰，我们把本课最核心的两大机制拆成了 2 个完全离线、100% 确定性的 React 19 + `jsdom` 独立 Demo。请依次运行、逐段对照源码并亲手完成全部 4 组改错实验！

### 4.1 Demo 1：受控 vs React Hook Form 渲染对照与 Zod 联动校验

- **所在目录**：`demos/L16-D01-rhf-zod-linked-validation/`
- **本 Demo 只讲透一件事**：亲眼验证“连续击键 5 次时受控 `useState` 表单多渲染 5 次，而 RHF 非受控表单多渲染 0 次”，并完整走通 `zodResolver` 单字段拦截 → `.superRefine` 跨字段密码一致拦截 → `aria-invalid`/`aria-describedby` 无障碍核验 → `valueAsNumber` 强类型提交。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run typecheck
pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：连续击键 5 次的渲染增量对照（受控 useState vs 非受控 RHF） ===
受控表单击键期间新增渲染: 5 次（累计 6 次）
RHF 表单击键期间新增渲染: 0 次（累计 2 次，零多余重渲染）

=== 实验 2：单字段拦截 -> 跨字段 .superRefine 联动与无障碍绑定 ===
第 1 次拦截（单字段规则）-> err-nickname: 昵称至少 2 个字符 | err-goal: 每周目标必须填写有效数字
第 2 次拦截（跨字段联动）-> err-confirm: 两次输入的密码不一致
confirmPassword 无障碍绑定 -> aria-invalid=true, aria-describedby=err-confirm

=== 实验 3：修正输入后一次通过并输出强类型数据 ===
提交结果 -> {"nickname":"林晓","weeklyGoal":6,"password":"Secret123","confirmPassword":"Secret123"}
运行时类型核验 -> typeof weeklyGoal = "number"（由 valueAsNumber + Zod 守住）
```

> **观察细节**：细心的同学会发现实验 1 里 RHF 在击键前“累计 2 次”、击键期间“新增 0 次”。这是因为 `useForm` 在首次挂载后的 `useEffect` 里完成了 1 次内部表单订阅初始化；一旦挂载完毕，无论你在输入框里连续敲 5 个字还是 500 个字，RHF 表单的新增渲染次数稳稳停在 **`0 次`**！

#### 第 2 步：逐段拆解代码（零跳步）

先看离线 DOM 引导文件 `demos/L16-D01-rhf-zod-linked-validation/src/setup-dom.ts`（注意：**为什么必须单独拆出这个小文件并在 `index.tsx` 第一行导入？** 因为 `react-hook-form` 在模块首次加载时会检查全局 `window`/`document`/`HTMLElement` 来判断当前是不是浏览器环境；在 ESM 中静态 `import` 会按书写顺序先于当前文件正文执行，因此把 `setup-dom.ts` 放第一行导入，就能确保 `react-hook-form` 加载时已经看到完整的 `jsdom` 浏览器环境！）：

```ts
// demos/L16-D01-rhf-zod-linked-validation/src/setup-dom.ts
import { JSDOM } from "jsdom";

// 必须在导入 react-hook-form 前挂好 window / document，避免 RHF 在模块加载期误判为非浏览器环境
const dom = new JSDOM("<!doctype html><html><body></body></html>");
for (const key of [
  "window",
  "document",
  "Node",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLFormElement",
  "Event",
] as const) {
  Reflect.set(globalThis, key, key === "window" ? dom.window : dom.window[key]);
}
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const valueSetter = Object.getOwnPropertyDescriptor(
  dom.window.HTMLInputElement.prototype,
  "value",
)?.set;

export function typeValue(input: HTMLInputElement, next: string): void {
  valueSetter?.call(input, next);
  input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}

export function requireEl<T extends Element>(parent: ParentNode, selector: string): T {
  const el = parent.querySelector<T>(selector);
  if (el === null) {
    throw new Error(`未找到预期 DOM 节点：${selector}`);
  }
  return el;
}
```

> **小工具拆解**：`Element` 是浏览器 DOM 元素的通用基类，`ParentNode` 表示拥有子节点且支持 `querySelector` 查询的父级容器（如 `document` 或 `<div>`），`HTMLFormElement` 是 `<form>` 标签的专属 DOM 类型，`Event` 是浏览器原生事件构造器（后文用 `new Event("submit", { bubbles: true, cancelable: true })` 模拟可冒泡、可被 `preventDefault` 拦截的真实表单提交事件）；`requireEl` 封装了显式 `if (el === null) throw` 判空，彻底消灭非空断言 `!`。

接着看核心实验源码 `demos/L16-D01-rhf-zod-linked-validation/src/index.tsx`（完整 117 行）：

```tsx
// demos/L16-D01-rhf-zod-linked-validation/src/index.tsx
import { requireEl, typeValue } from "./setup-dom.js";
import { zodResolver } from "@hookform/resolvers/zod";
import { act, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { useForm } from "react-hook-form";
import { z } from "zod";

// 1. 单一真相源 Zod Schema：单字段规则 + 数字整数范围 + 跨字段密码一致联动校验
const registerSchema = z
  .object({
    nickname: z.string().trim().min(2, "昵称至少 2 个字符"),
    weeklyGoal: z
      .number({ invalid_type_error: "每周目标必须填写有效数字" })
      .int("每周目标必须为整数")
      .min(1, "每周至少 1 天")
      .max(7, "每周最多 7 天"),
    password: z.string().min(6, "密码至少 6 位"),
    confirmPassword: z.string().min(1, "请再次输入确认密码"),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "两次输入的密码不一致" });
    }
  });
type RegisterFormValues = z.infer<typeof registerSchema>;

// 2. 对照组：传统受控 useState 表单（每敲一字都触发整个组件重渲染）
function ControlledMiniForm({ onRender }: { readonly onRender: () => void }): ReactElement {
  onRender();
  const [nickname, setNickname] = useState("");
  return <input id="ctrl-nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />;
}

// 3. 推荐组：React Hook Form 非受控 register + zodResolver + 无障碍错误绑定
function RhfZodRegisterForm({
  onRender,
  onValid,
}: {
  readonly onRender: () => void;
  readonly onValid: (data: RegisterFormValues) => void;
}): ReactElement {
  onRender();
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { nickname: "", weeklyGoal: 5, password: "", confirmPassword: "" },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      <label htmlFor="rhf-nickname">昵称</label>
      <input id="rhf-nickname" aria-invalid={errors.nickname !== undefined} aria-describedby={errors.nickname ? "err-nickname" : undefined} {...register("nickname")} />
      {errors.nickname !== undefined && <p id="err-nickname" role="alert">{errors.nickname.message}</p>}

      <label htmlFor="rhf-goal">每周目标</label>
      <input id="rhf-goal" type="number" aria-invalid={errors.weeklyGoal !== undefined} aria-describedby={errors.weeklyGoal ? "err-goal" : undefined} {...register("weeklyGoal", { valueAsNumber: true })} />
      {errors.weeklyGoal !== undefined && <p id="err-goal" role="alert">{errors.weeklyGoal.message}</p>}

      <label htmlFor="rhf-password">密码</label>
      <input id="rhf-password" type="password" {...register("password")} />
      {errors.password !== undefined && <p id="err-password" role="alert">{errors.password.message}</p>}

      <label htmlFor="rhf-confirm">确认密码</label>
      <input id="rhf-confirm" type="password" aria-invalid={errors.confirmPassword !== undefined} aria-describedby={errors.confirmPassword ? "err-confirm" : undefined} {...register("confirmPassword")} />
      {errors.confirmPassword !== undefined && <p id="err-confirm" role="alert">{errors.confirmPassword.message}</p>}
      <button type="submit">提交注册</button>
    </form>
  );
}

async function run(): Promise<void> {
  let ctrlRenders = 0;
  let rhfRenders = 0;
  const submitted: RegisterFormValues[] = [];
  const box = document.createElement("div");
  document.body.appendChild(box);
  const root = createRoot(box);
  act(() => {
    root.render(
      <div>
        <ControlledMiniForm onRender={() => { ctrlRenders += 1; }} />
        <RhfZodRegisterForm onRender={() => { rhfRenders += 1; }} onValid={(d) => submitted.push(d)} />
      </div>,
    );
  });

  const [ctrlBefore, rhfBefore] = [ctrlRenders, rhfRenders];
  const ctrlInput = requireEl<HTMLInputElement>(box, "#ctrl-nickname");
  const rhfInput = requireEl<HTMLInputElement>(box, "#rhf-nickname");
  for (const text of ["A", "Al", "Ali", "Alic", "Alice"]) {
    act(() => { typeValue(ctrlInput, text); typeValue(rhfInput, text); });
  }
  console.log("=== 实验 1：连续击键 5 次的渲染增量对照（受控 useState vs 非受控 RHF） ===");
  console.log(`受控表单击键期间新增渲染: ${ctrlRenders - ctrlBefore} 次（累计 ${ctrlRenders} 次）`);
  console.log(`RHF 表单击键期间新增渲染: ${rhfRenders - rhfBefore} 次（累计 ${rhfRenders} 次，零多余重渲染）`);

  const goalInput = requireEl<HTMLInputElement>(box, "#rhf-goal");
  const pwdInput = requireEl<HTMLInputElement>(box, "#rhf-password");
  const confirmInput = requireEl<HTMLInputElement>(box, "#rhf-confirm");
  const form = requireEl<HTMLFormElement>(box, "form");
  const submitForm = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

  console.log("\n=== 实验 2：单字段拦截 -> 跨字段 .superRefine 联动与无障碍绑定 ===");
  await act(async () => { typeValue(rhfInput, " "); typeValue(goalInput, ""); typeValue(pwdInput, "Secret123"); typeValue(confirmInput, "Other999"); submitForm(); });
  console.log("第 1 次拦截（单字段规则）->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => `${e.id}: ${e.textContent}`).join(" | "));
  await act(async () => { typeValue(rhfInput, "  林晓  "); typeValue(goalInput, "6"); submitForm(); });
  console.log("第 2 次拦截（跨字段联动）->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => `${e.id}: ${e.textContent}`).join(" | "));
  console.log(`confirmPassword 无障碍绑定 -> aria-invalid=${confirmInput.getAttribute("aria-invalid")}, aria-describedby=${confirmInput.getAttribute("aria-describedby")}`);

  await act(async () => { typeValue(confirmInput, "Secret123"); submitForm(); });
  console.log("\n=== 实验 3：修正输入后一次通过并输出强类型数据 ===");
  console.log("提交结果 ->", JSON.stringify(submitted[0]));
  console.log(`运行时类型核验 -> typeof weeklyGoal = "${typeof submitted[0]?.weeklyGoal}"（由 valueAsNumber + Zod 守住）`);
  act(() => { root.unmount(); });
  box.remove();
}

void run();
```

- **第 9–25 行在做什么**：一份 `registerSchema` 同时包办了单字段去空白、数字整数范围与 `.superRefine` 跨字段密码一致检查，再通过 `z.infer` 零重复导出 `RegisterFormValues`。
- **第 55 行为什么加 `{ valueAsNumber: true }`**：确保清空数字框时 RHF 传出 `NaN` 而不是 `""`，触发 `invalid_type_error` 给出友好中文提示；填 `"6"` 时传出真正数字 `6`。
- **第 59 与 63 行 `type="password"`**：HTML 原生密码输入框类型，输入时自动显示圆点掩码遮挡明文；
- **第 103–109 行为什么用了 `await act(async () => ...)`**：因为 RHF 的 `handleSubmit` 内部调用 `resolver` 是异步微任务（`Promise`），必须用异步 `act` 等待校验完成并把最新 `errors` 提交到 DOM；第 107 行的 `.getAttribute("aria-invalid")` 则是 DOM 元素内置方法，用来按属性名读取 HTML 标签上当前的字符串属性值（未设置时返回 `null`）。
- **第 103–104 与 105–106 行的两段拦截**：第 1 次提交时 `nickname` 和 `weeklyGoal` 不合法，Zod 先拦下这两个单字段错；第 2 次把它们修合法后，Zod 立刻进入 `.superRefine` 抓出两次密码不一致并点亮 `confirmPassword` 的 `aria-invalid="true"`！

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

##### 改错实验 A（编译期）：故意拼错 `register` 字段名
1. 打开 `demos/L16-D01-rhf-zod-linked-validation/src/index.tsx` 第 `63` 行；
2. 将 `{...register("confirmPassword")}` 临时改成 `{...register("confirmPwd")}`；
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(63,182): error TS2345: Argument of type '"confirmPwd"' is not assignable to parameter of type '"nickname" | "weeklyGoal" | "password" | "confirmPassword"'.
   ```
5. **人话翻译与底层启示**：因为 `useForm<RegisterFormValues>` 与 Zod Schema 共享单一真相源，编译器把 `register` 允许的字段名直接收窄成 4 个精确字面量的联合白名单；拼错字段名在敲代码瞬间就被拦死。
6. **实验收尾**：改回 `"confirmPassword"`，重跑 `typecheck` 确认恢复无报错。

##### 改错实验 B（运行时）：删掉 `.superRefine` 跨字段联动校验
1. 打开 `demos/L16-D01-rhf-zod-linked-validation/src/index.tsx` 第 `19–24` 行；
2. 把第 `19` 行的 `})` 改成 `});`，并将第 `20–24` 行的 `.superRefine(...)` 暂时注释掉；
3. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run start
   ```
4. **你会看到的真实运行异变**：
   ```text
   第 2 次拦截（跨字段联动）-> 
   confirmPassword 无障碍绑定 -> aria-invalid=false, aria-describedby=null

   === 实验 3：修正输入后一次通过并输出强类型数据 ===
   提交结果 -> {"nickname":"林晓","weeklyGoal":6,"password":"Secret123","confirmPassword":"Other999"}
   ```
5. **人话翻译与底层启示**：密码 `"Secret123"` 和确认密码 `"Other999"` 各自单独看都满足长度规则，撤掉 `.superRefine` 后，**两次完全不同的密码竟然直接提交成功了！** 这正是跨字段不变量必须写进 Schema 而不是指望单字段校验的原因。
6. **实验收尾**：取消注释还原 `.superRefine`，重跑 `start` 确认恢复拦截。

---

### 4.2 Demo 2：`useFieldArray` 动态字段数组与 `key={field.id}` 防错位实验

- **所在目录**：`demos/L16-D02-dynamic-field-array/`
- **本 Demo 只讲透一件事**：亲眼复现动态数组删除第 0 行时，`key={index}` 如何把第 0 行的旧标签错贴到第 1 行身上，而 `key={field.id}` 如何保持严丝合缝，并用 `.superRefine` 实现跨行去重校验。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run typecheck
pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：反例 key={index} — 删除第 0 行后，旧标签错贴在新行上！ ===
删第 0 行(07:30)后剩余 2 行 -> [入队标签#07:30 -> 输入框值="12:00"] | [入队标签#12:00 -> 输入框值="21:00"]

=== 实验 2：正解 key={field.id} — 删除第 0 行后严丝合缝 + 跨行查重校验 ===
删第 0 行(07:30)后剩余 2 行 -> [入队标签#12:00 -> 输入框值="12:00"] | [入队标签#21:00 -> 输入框值="21:00"]
填入重复 08:00 提交拦截 -> 时段 08:00 重复
修正为 20:30 后合法提交 -> {"reminders":[{"time":"08:00"},{"time":"20:30"}]}
```

看看实验 1 那行刺眼的错位结果：删掉了 `07:30` 之后，明明输入框已经是 `"12:00"`，头上却赫然顶着 **`入队标签#07:30`**！这就是 `key={index}` 欺骗 React 复用错位组件实例的铁证。换成 `key={field.id}` 后，标签和输入框瞬间 100% 严丝合缝！

#### 第 2 步：逐段拆解代码（零跳步）
`demos/L16-D02-dynamic-field-array/src/setup-dom.ts` 与 Demo 1 完全一致，下面直接对照核心源码 `demos/L16-D02-dynamic-field-array/src/index.tsx`（完整 114 行）：

```tsx
// demos/L16-D02-dynamic-field-array/src/index.tsx
import { requireEl, typeValue } from "./setup-dom.js";
import { zodResolver } from "@hookform/resolvers/zod";
import { act, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

// 1. 动态提醒时段数组 Schema：单行 HH:MM 格式 + 1~3 条限制 + 跨行查重
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const reminderListSchema = z.object({
  reminders: z
    .array(z.object({ time: z.string().regex(TIME_RE, "请按 HH:MM 格式填写（如 08:30）") }))
    .min(1, "至少保留 1 个提醒时段")
    .max(3, "最多设置 3 个提醒时段")
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      for (const [idx, item] of items.entries()) {
        if (seen.has(item.time)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [idx, "time"], message: `时段 ${item.time} 重复` });
        }
        seen.add(item.time);
      }
    }),
});
type ReminderFormValues = z.infer<typeof reminderListSchema>;

// 2. 带局部备注状态的单行子组件：父级若错用 key={index}，删首行会把旧标签错贴到下一行！
interface ReminderRowProps {
  readonly index: number;
  readonly initialLabel: string;
  readonly registerProps: ReturnType<ReturnType<typeof useForm<ReminderFormValues>>["register"]>;
  readonly errorText: string | undefined;
  readonly onRemove: () => void;
}
function ReminderRow({ index, initialLabel, registerProps, errorText, onRemove }: ReminderRowProps): ReactElement {
  const [rowTag] = useState(initialLabel);
  return (
    <div data-row={index}>
      <span data-tag="true">{rowTag}</span>
      <input data-time-input={index} {...registerProps} />
      <button type="button" data-remove={index} onClick={onRemove}>删除</button>
      {errorText !== undefined && <span role="alert">{errorText}</span>}
    </div>
  );
}

function ReminderArrayForm({
  keyStrategy,
  onValid,
}: {
  readonly keyStrategy: "index" | "fieldId";
  readonly onValid: (data: ReminderFormValues) => void;
}): ReactElement {
  const { control, register, handleSubmit, formState: { errors } } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderListSchema),
    defaultValues: { reminders: [{ time: "07:30" }, { time: "12:00" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "reminders" });

  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      {fields.map((field, index) => (
        <ReminderRow
          key={keyStrategy === "fieldId" ? field.id : index}
          index={index}
          initialLabel={`入队标签#${field.time}`}
          registerProps={register(`reminders.${index}.time`)}
          errorText={errors.reminders?.[index]?.time?.message}
          onRemove={() => remove(index)}
        />
      ))}
      <button type="button" data-add="true" onClick={() => append({ time: "21:00" })}>新增时段</button>
      <button type="submit">保存提醒</button>
    </form>
  );
}

async function runStrategy(title: string, keyStrategy: "index" | "fieldId"): Promise<void> {
  console.log(`\n=== ${title} ===`);
  const submitted: ReminderFormValues[] = [];
  const box = document.createElement("div");
  document.body.appendChild(box);
  const root = createRoot(box);
  act(() => { root.render(<ReminderArrayForm keyStrategy={keyStrategy} onValid={(d) => submitted.push(d)} />); });
  act(() => { requireEl<HTMLButtonElement>(box, '[data-add="true"]').click(); });
  act(() => { requireEl<HTMLButtonElement>(box, '[data-remove="0"]').click(); });

  const rows = Array.from(box.querySelectorAll("[data-row]")).map((row) => {
    const tag = row.querySelector('[data-tag="true"]')?.textContent ?? "";
    const val = row.querySelector<HTMLInputElement>("input")?.value ?? "";
    return `[${tag} -> 输入框值="${val}"]`;
  });
  console.log("删第 0 行(07:30)后剩余 2 行 ->", rows.join(" | "));

  if (keyStrategy === "fieldId") {
    const firstInput = requireEl<HTMLInputElement>(box, '[data-time-input="0"]');
    const secondInput = requireEl<HTMLInputElement>(box, '[data-time-input="1"]');
    const form = requireEl<HTMLFormElement>(box, "form");
    const submitForm = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await act(async () => { typeValue(firstInput, "08:00"); typeValue(secondInput, "08:00"); submitForm(); });
    console.log("填入重复 08:00 提交拦截 ->", Array.from(box.querySelectorAll('[role="alert"]')).map((e) => e.textContent).join(" | "));
    await act(async () => { typeValue(secondInput, "20:30"); submitForm(); });
    console.log("修正为 20:30 后合法提交 ->", JSON.stringify(submitted[0]));
  }
  act(() => { root.unmount(); });
  box.remove();
}

async function run(): Promise<void> {
  await runStrategy("实验 1：反例 key={index} — 删除第 0 行后，旧标签错贴在新行上！", "index");
  await runStrategy("实验 2：正解 key={field.id} — 删除第 0 行后严丝合缝 + 跨行查重校验", "fieldId");
}

void run();
```

- **第 12 行为什么把每项包成 `z.object({ time: ... })`**：满足 `useFieldArray` 的对象项要求，使每行可安全注入稳定唯一键 `field.id`。
- **第 19 行 `path: [idx, "time"]`**：在数组级 `.superRefine` 中，路径 `[idx, "time"]` 会被 `zodResolver` 自动映射到 `errors.reminders?.[idx]?.time`，精准只给重复的那一行标红！
- **第 64 行与第 67–68 行分工**：渲染 React 列表身份的 **`key` 必须用 `field.id`**；而绑定 RHF 字段路径与读取错误数组下标时，依然使用 **`reminders.${index}.time`** 和 **`errors.reminders?.[index]`**！千万别把这两个位置搞混。

#### 第 3 步：动手改错实验（Break-It Lab，2 组）

##### 改错实验 A（编译期）：给 `append` 传入拼错键名的对象
1. 打开 `demos/L16-D02-dynamic-field-array/src/index.tsx` 第 `72` 行；
2. 将 `append({ time: "21:00" })` 临时改成 `append({ hour: "21:00" })`；
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.tsx(72,69): error TS2353: Object literal may only specify known properties, and 'hour' does not exist in type '{ time: string; } | { time: string; }[]'.
   ```
5. **人话翻译与底层启示**：`useFieldArray` 顺着 `control` 自动继承了数组元素类型 `{ time: string }`，任何拼错键名或漏字段的新增操作都会在编译期当场拦截。
6. **实验收尾**：改回 `{ time: "21:00" }` 并重跑 `typecheck`。

##### 改错实验 B（运行时）：注释掉数组查重 `.superRefine`
1. 打开 `demos/L16-D02-dynamic-field-array/src/index.tsx` 第 `14–23` 行；
2. 在第 `14` 行 `.max(3, "最多设置 3 个提醒时段")` 末尾补上逗号 `,`，并临时注释掉第 `15–23` 行的 `.superRefine(...)` 代码块；
3. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l16-d02-dynamic-field-array run start
   ```
4. **你会看到的真实运行异变**：
   ```text
   填入重复 08:00 提交拦截 -> 
   修正为 20:30 后合法提交 -> {"reminders":[{"time":"08:00"},{"time":"08:00"}]}
   ```
5. **人话翻译与底层启示**：每行单看都符合 `HH:MM` 格式，但少了数组级 `.superRefine`，重复的两个 `"08:00"` 提醒就会毫无阻拦地落入业务状态，导致同一分钟连弹两条通知。
6. **实验收尾**：删掉第 `14` 行末尾临时逗号并取消注释恢复 `.superRefine`，重跑 `start` 确认恢复拦截。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 `handleSubmit` 点击提交后的完整生命周期

很多人觉得 React Hook Form 像黑盒魔法：“明明我没写 `useState`，为什么点提交时它能一口气把全部输入收集齐、报错标红、还能在改错后立刻自动消红？”

我们把 `handleSubmit(onValid)` 内部按步骤拆开，其实只做了 5 件朴实无华的事：

```mermaid
flowchart TD
  S1["1. 触发 submit 事件<br/>handleSubmit 自动调用 event.preventDefault() 阻止页面整页刷新"]
  S2["2. 顺着 register 登记的 ref 字典<br/>逐项读取真实 DOM 值 (并按 valueAsNumber 转换数字)"]
  S3["3. 将原始值对象送入 zodResolver(schema)<br/>先跑单字段校验，全过后再跑 .superRefine 跨字段校验"]
  S4{"Zod 校验是否全部通过?"}
  S5["失败分支: 把 issues 映射写入 formState.errors<br/>自动把焦点移向第 1 个出错输入框 + 仅触发 1 次局部刷新"]
  S6["成功分支: 清空旧 errors<br/>把 Zod 清洗后的强类型 data 交给 onValid(data)"]

  S1 --> S2 --> S3 --> S4
  S4 -- 否 --> S5
  S4 -- 是 --> S6
```

### 5.2 校验时机策略（`mode` 与 `reValidateMode`）的用户体验（UX）心理学

> **新术语解释**：**表单提交模式与校验时机（Validation Mode：`mode` / `reValidateMode`）与用户体验（UX，User Experience）**——用户操作软件时的顺手程度与心理感受叫**用户体验（UX）**；`useForm({ mode, reValidateMode })` 用来控制两件事：① **`mode`**（首次报错时机，默认 **`"onSubmit"`**，可选 `"onBlur"` 失焦即验或 `"onChange"` 每敲一字即验）；② **`reValidateMode`**（首次报错之后何时重新校验以消除红字，默认 **`"onChange"`**）。

为什么企业级表单默认推荐 **`mode: "onSubmit"` + `reValidateMode: "onChange"`**（也叫“晚报早消”策略）？
- **首次提交前不打扰**：用户刚在密码框敲下第 1 个字母 `"S"` 时，如果立刻弹出刺眼红字“密码至少 6 位！”，体验极差；等到用户点提交（或失焦 `"onBlur"`）再统一温柔提示；
- **报错后改对秒消红**：一旦首次提交触发了错误，RHF 会自动切换为 `reValidateMode: "onChange"`——用户把错误字段改对的那一瞬间，红字立刻消失，提供即时的正向反馈！

### 5.3 代理对象（`Proxy`）按需订阅优化：`formState` 为什么按需解构才省性能？

> **新术语解释**：**代理对象（`Proxy`）与 `get` 读取拦截**——`Proxy` 是 JavaScript 内置的对象“前台总机”包装器：把原始对象放进总机后面，每当外部代码读取任意属性（比如读 `formState.errors`），总机就会触发内置的 `get` 拦截器，先悄悄记下“这个组件读取过 `errors`”，再把真实值递出去。

正因 React Hook Form 用 **`Proxy`** 包裹了 `formState`：
- 如果你在组件里只解构了 `const { formState: { errors } } = useForm()`，总机只记录了组件读过 `errors`，RHF 就**只订阅 `errors` 变化**，用户敲字导致 `isDirty` 从 `false` 变 `true` 时也不会多渲染；
- 反之，如果你为了省事写了 `const { formState } = useForm()` 并把整个 `formState` 传进 `console.log(formState)`，总机的 `get` 拦截器会逐个触发读取所有内部字段，导致订阅全量状态并引发多余重渲染。记住：**永远按需精准解构 `formState` 里的字段！**

---

## 6. 实战项目集成（`projects/p2-habit-dashboard-web/`）

现在我们把今天学到的全部工程能力，无缝融合进实战项目 **`HabitFlow` 习惯追踪面板**！

### 本课依赖新增与改动文件清单

本课在 `projects/p2-habit-dashboard-web/package.json` 中新增锁定技术栈的 3 个表单核心依赖（与 `P1` 统一锁定 `zod@^3.24.2`）：
- `react-hook-form@^7.55.0`
- `@hookform/resolvers@^5.0.1`
- `zod@^3.24.2`

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p2-habit-dashboard-web/package.json` | 新增 `react-hook-form`、`@hookform/resolvers`、`zod` 依赖 |
| `修改` | `projects/p2-habit-dashboard-web/src/types/habit.ts` | 新增 `HabitFrequency`、中文标签表与向后兼容的可选 `frequency`/`reminderTimes` 及解析辅助器 |
| `新增` | `projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.ts` | 习惯表单单一真相源 Zod Schema（单字段 + `.superRefine` 跨字段联动 + 双向映射函数） |
| `新增` | `projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.test.ts` | Schema 全边界、跨字段联动与存储守卫向后兼容测试（5 条） |
| `修改` | `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` | 新增 `CREATE_HABIT` 与 `UPDATE_HABIT` 可辨识联合动作，不可变增改且保留打卡进度 |
| `修改` | `projects/p2-habit-dashboard-web/src/state/habit-reducer.test.ts` | 补充 `CREATE_HABIT` / `UPDATE_HABIT` 及重复/未知 ID Bailout 单元测试 |
| `修改` | `projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts` | 升级 `isHabitItem` 运行时守卫，严格核验新增的 `frequency` 与 `reminderTimes` 并兼容旧存档 |
| `修改` | `projects/p2-habit-dashboard-web/src/data/mock-habits.ts` | 为 `INITIAL_HABITS` 补齐默认 `frequency` 与 `reminderTimes` |
| `新增` | `projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx` | 复用 `L15` `Modal` 原语打造的 RHF + Zod 无障碍“新建 / 编辑习惯”复杂配置表单 |
| `新增` | `projects/p2-habit-dashboard-web/src/components/HabitFormModal.test.tsx` | 覆盖单/跨字段拦截、频率联动、动态数组查重与编辑/新建切换 `reset` 测试（3 条） |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 更新阶段标识至 `L16` |
| `修改` | `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` | 展示频率徽章与提醒时段，新增可选 `onEdit` 编辑按钮 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` | 用可辨识联合管理 `formModal` 状态，接入新建/编辑入口、详情弹窗展示与弹窗期快捷键隔离 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 保留 `L12–L15` 全部 17 条测试，新增 `L16` 新建落盘、编辑同步提醒时段与表单弹窗期 `/`·`Esc` 隔离 3 条集成测试 |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 同步更新目录结构与 Phase 2 演进路线图 |

### 关键实现步骤与代码解析（零跳步）

#### 步骤 1：向后兼容扩展领域类型与单一真相源 Schema

为什么要把 `HabitItem` 上的 `frequency` 和 `reminderTimes` 定义为**可选属性（`?`）**，并在 `habit-storage-guard.ts` 中允许旧存档省略它们？
因为在真实企业迭代中，老用户浏览器 `localStorage` 里早已存着上一版本（`L14`/`L15`）写入的习惯数据！如果粗暴把新字段设为必填且不兼容旧数据，老用户一刷新页面就会触发存档损坏告警。借助可选字段 + `resolveHabitFrequency` / `resolveHabitReminderTimes` 兜底函数，既无缝兼容老存档，又对新写入的数据做 100% 严格校验。

1. **`projects/p2-habit-dashboard-web/src/types/habit.ts`**（完整源码）：

```ts
// projects/p2-habit-dashboard-web/src/types/habit.ts
export type HabitCategory = "health" | "learning" | "focus" | "mindfulness";

export type HabitStatus = "active" | "completed" | "paused";

export type HabitFrequency = "daily" | "weekdays" | "custom";

/**
 * 单条习惯领域契约（L12 采用扁平快照建模；
 * 当 status === "paused" 时，统计与展示层统一以暂停为最高优先级；
 * L16 向后兼容新增 frequency 与 reminderTimes 配置字段）。
 */
export interface HabitItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly category: HabitCategory;
  readonly status: HabitStatus;
  readonly completedToday: boolean;
  readonly streakDays: number;
  readonly targetDaysPerWeek: number;
  readonly completedDaysThisWeek: number;
  readonly frequency?: HabitFrequency;
  readonly reminderTimes?: readonly string[];
}

export interface DashboardSummary {
  readonly totalHabits: number;
  readonly activeHabits: number;
  readonly completedTodayCount: number;
  readonly completionRatePercent: number;
  readonly longestStreakDays: number;
}

export const HABIT_CATEGORY_LABELS: Readonly<Record<HabitCategory, string>> = {
  health: "健康体能",
  learning: "技术精进",
  focus: "深度专注",
  mindfulness: "身心平衡",
};

export const HABIT_STATUS_LABELS: Readonly<Record<HabitStatus, string>> = {
  active: "进行中",
  completed: "今日达成",
  paused: "已暂停",
};

export const HABIT_FREQUENCY_LABELS: Readonly<Record<HabitFrequency, string>> = {
  daily: "每日坚持",
  weekdays: "仅工作日",
  custom: "自定义每周",
};

export function resolveHabitFrequency(habit: HabitItem): HabitFrequency {
  if (habit.frequency !== undefined) {
    return habit.frequency;
  }
  if (habit.targetDaysPerWeek >= 7) {
    return "daily";
  }
  return "custom";
}

export function resolveHabitReminderTimes(habit: HabitItem): readonly string[] {
  return habit.reminderTimes ?? [];
}
```

2. **`projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.ts`**（完整源码，注意看 `as const satisfies` 锁死枚举、`.superRefine` 守护三条跨字段不变量，以及表单层 `{ time: string }[]` 与领域层 `readonly string[]` 的清晰双向映射）：

```ts
// projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.ts
import { z } from "zod";
import {
  resolveHabitFrequency,
  resolveHabitReminderTimes,
  type HabitCategory,
  type HabitFrequency,
  type HabitItem,
} from "../types/habit";

export const REMINDER_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MAX_REMINDER_TIMES = 3;

const HABIT_CATEGORY_VALUES = [
  "health",
  "learning",
  "focus",
  "mindfulness",
] as const satisfies readonly HabitCategory[];

const HABIT_FREQUENCY_VALUES = [
  "daily",
  "weekdays",
  "custom",
] as const satisfies readonly HabitFrequency[];

export const reminderEntrySchema = z.object({
  time: z
    .string()
    .trim()
    .regex(REMINDER_TIME_REGEX, "请使用 24 小时制 HH:MM 格式（如 07:30）"),
});

/**
 * 习惯创建与编辑表单的唯一真相源 Zod Schema：
 * 1. 单字段规则：标题去空白 2~40 字、说明 <= 120 字、目标天数 1~7 整数、提醒时段 0~3 条且符合 HH:MM；
 * 2. 跨字段联动规则（.superRefine）：
 *    - frequency === "daily" 时，targetDaysPerWeek 必须等于 7；
 *    - frequency === "weekdays" 时，targetDaysPerWeek 不得超过 5；
 *    - reminders 数组内不允许出现重复的提醒时段。
 */
export const habitFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "习惯名称至少 2 个字符")
      .max(40, "习惯名称最多 40 个字符"),
    description: z
      .string()
      .trim()
      .max(120, "习惯说明最多 120 个字符"),
    category: z.enum(HABIT_CATEGORY_VALUES, {
      errorMap: () => ({ message: "请选择合法的习惯分类" }),
    }),
    frequency: z.enum(HABIT_FREQUENCY_VALUES, {
      errorMap: () => ({ message: "请选择合法的打卡频率" }),
    }),
    targetDaysPerWeek: z
      .number({ invalid_type_error: "每周目标天数必须填写有效数字" })
      .int("每周目标天数必须为整数")
      .min(1, "每周目标至少 1 天")
      .max(7, "每周目标最多 7 天"),
    reminders: z
      .array(reminderEntrySchema)
      .max(MAX_REMINDER_TIMES, `最多添加 ${MAX_REMINDER_TIMES} 个提醒时段`),
  })
  .superRefine((data, ctx) => {
    if (data.frequency === "daily" && data.targetDaysPerWeek !== 7) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetDaysPerWeek"],
        message: "每日坚持模式下，每周目标天数必须为 7 天",
      });
    }

    if (data.frequency === "weekdays" && data.targetDaysPerWeek > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetDaysPerWeek"],
        message: "仅工作日模式下，每周目标天数不能超过 5 天",
      });
    }

    const seenTimes = new Set<string>();
    for (const [index, entry] of data.reminders.entries()) {
      if (seenTimes.has(entry.time)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reminders", index, "time"],
          message: `提醒时段 ${entry.time} 已存在，请勿重复添加`,
        });
      }
      seenTimes.add(entry.time);
    }
  });

export type HabitFormValues = z.infer<typeof habitFormSchema>;

/** 提交给 Reducer 的领域配置载荷（与表单临时字段解耦） */
export interface HabitConfigPayload {
  readonly title: string;
  readonly description: string;
  readonly category: HabitCategory;
  readonly frequency: HabitFrequency;
  readonly targetDaysPerWeek: number;
  readonly reminderTimes: readonly string[];
}

export const DEFAULT_HABIT_FORM_VALUES: HabitFormValues = {
  title: "",
  description: "",
  category: "learning",
  frequency: "weekdays",
  targetDaysPerWeek: 5,
  reminders: [{ time: "08:30" }],
};

export function habitItemToFormValues(habit: HabitItem): HabitFormValues {
  return {
    title: habit.title,
    description: habit.description,
    category: habit.category,
    frequency: resolveHabitFrequency(habit),
    targetDaysPerWeek: habit.targetDaysPerWeek,
    reminders: resolveHabitReminderTimes(habit).map((time) => ({ time })),
  };
}

export function formValuesToHabitPayload(
  values: HabitFormValues,
): HabitConfigPayload {
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    frequency: values.frequency,
    targetDaysPerWeek: values.targetDaysPerWeek,
    reminderTimes: values.reminders.map((entry) => entry.time),
  };
}
```

#### 步骤 2：在 Reducer 与存储守卫中落实不可变增改与运行时防线

在 `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` 的 `HabitBoardAction` 联合中新增 `CREATE_HABIT` 与 `UPDATE_HABIT`（注意编辑已有习惯时只更新配置字段，**原封不动保留 `streakDays`、`completedToday`、`completedDaysThisWeek` 与 `status`**，防止用户改个标题把 14 天连胜清零！）：

```ts
// projects/p2-habit-dashboard-web/src/state/habit-reducer.ts（第 141–187 行新增动作分支）
    case "CREATE_HABIT": {
      if (state.habits.some((item) => item.id === action.habitId)) {
        return state;
      }
      const newHabit: HabitItem = {
        id: action.habitId,
        title: action.payload.title,
        description: action.payload.description,
        category: action.payload.category,
        status: "active",
        completedToday: false,
        streakDays: 0,
        targetDaysPerWeek: action.payload.targetDaysPerWeek,
        completedDaysThisWeek: 0,
        frequency: action.payload.frequency,
        reminderTimes: [...action.payload.reminderTimes],
      };

      return {
        ...state,
        habits: [newHabit, ...state.habits],
      };
    }

    case "UPDATE_HABIT": {
      const target = state.habits.find((item) => item.id === action.habitId);
      if (target === undefined) {
        return state;
      }

      const nextHabits = state.habits.map((item) => {
        if (item.id !== action.habitId) {
          return item;
        }
        return {
          ...item,
          title: action.payload.title,
          description: action.payload.description,
          category: action.payload.category,
          frequency: action.payload.frequency,
          targetDaysPerWeek: action.payload.targetDaysPerWeek,
          reminderTimes: [...action.payload.reminderTimes],
        };
      });

      return { ...state, habits: nextHabits };
    }
```

同时在 `projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts` 中复用 `REMINDER_TIME_REGEX` 与 `MAX_REMINDER_TIMES` 校验可选新字段，并叠加 `isConsistentFrequencyTarget` 核验频率与每周目标天数的跨字段一致性，确保 `localStorage` 中即使混入非法频率 `"monthly"`、`daily` 却配 `3` 天或重复/错格式提醒时段也能被拦截：

```ts
// projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts（第 55–96 行新增可选字段守卫）
function isOptionalHabitFrequency(
  value: unknown,
): value is HabitFrequency | undefined {
  return (
    value === undefined ||
    (typeof value === "string" && VALID_FREQUENCIES.has(value))
  );
}

function isConsistentFrequencyTarget(
  frequency: HabitFrequency | undefined,
  targetDaysPerWeek: number,
): boolean {
  if (frequency === "daily") {
    return targetDaysPerWeek === 7;
  }
  if (frequency === "weekdays") {
    return targetDaysPerWeek >= 1 && targetDaysPerWeek <= 5;
  }
  return true;
}

function isOptionalReminderTimes(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  if (!Array.isArray(value) || value.length > MAX_REMINDER_TIMES) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (
      typeof item !== "string" ||
      !REMINDER_TIME_REGEX.test(item) ||
      seen.has(item)
    ) {
      return false;
    }
    seen.add(item);
  }
  return true;
}
```

#### 步骤 3：复用 `L15` `Modal` 原语落地 `HabitFormModal.tsx`

请逐段品读 `projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx` 中 4 处最体现企业级水准的细节：
1. **复用 `L15` `Modal`**：直接复用遮罩点击关闭、`Escape` 关闭、`role="dialog"` 与 `aria-labelledby`，不写重复弹窗代码；
2. **`useEffect` + `reset(...)` 防模式切换脏残留**：因为 RHF 内部表单草稿住在 React 渲染之外的外部可变存储里，每次弹窗打开或切换新建/编辑目标时调用 `reset(...)`，就能彻底清除上次遗留的输入与红字；
3. **`useWatch` 局部监听频率 + `setValue` 友好联动**：切换频率为 `daily` 自动把目标天数填成 `7`，切换为 `weekdays` 时自动收敛超过 `5` 的值，同时保留手动编辑能力让 `.superRefine` 兜底；
4. **`<fieldset>` + `<legend>` + `key={field.id}` + 完整 `aria-invalid`/`aria-describedby`/`role="alert"`**（包含数组级根错误 **`errors.reminders?.root?.message`**——在 React Hook Form 中，单行输入错挂在 `errors.reminders[index].time` 上，而针对整个数组本身的校验报错如超出 `.max(3)` 则统一挂在 `errors.reminders.root` 上）。

完整源码（已落盘至 `projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx`，共 418 行；先展示第 1–138 行核心 Hook 编排段，再展示第 140–418 行完整表单 JSX 段）：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx（第 1–138 行：契约、Hooks 与联动逻辑）
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useEffect,
  useId,
  type ChangeEvent,
  type ReactElement,
} from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  DEFAULT_HABIT_FORM_VALUES,
  formValuesToHabitPayload,
  habitFormSchema,
  habitItemToFormValues,
  MAX_REMINDER_TIMES,
  type HabitConfigPayload,
  type HabitFormValues,
} from "../schemas/habit-form-schema";
import {
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCY_LABELS,
  type HabitCategory,
  type HabitFrequency,
  type HabitItem,
} from "../types/habit";
import { Modal } from "./ui/Modal";

export interface HabitFormModalProps {
  readonly isOpen: boolean;
  readonly mode: "create" | "edit";
  readonly initialHabit: HabitItem | null;
  readonly onClose: () => void;
  readonly onSubmitHabit: (payload: HabitConfigPayload) => void;
}

const CATEGORY_ORDER: readonly HabitCategory[] = [
  "health",
  "learning",
  "focus",
  "mindfulness",
];

const FREQUENCY_ORDER: readonly HabitFrequency[] = [
  "daily",
  "weekdays",
  "custom",
];

const FREQUENCY_HINTS: Readonly<Record<HabitFrequency, string>> = {
  daily: "每日坚持模式下，每周目标天数须为 7 天。",
  weekdays: "仅工作日模式下，每周目标天数范围 1–5 天。",
  custom: "自定义模式下，可自由设置每周 1–7 天目标。",
};

const SUGGESTED_TIMES: readonly string[] = ["08:30", "13:00", "21:00"];

/**
 * 复用 L15 Modal 原语构建的“新建 / 编辑习惯”复杂配置表单：
 * - 非受控 React Hook Form + zodResolver 单一真相源；
 * - useWatch 精准监听 frequency 实现局部联动提示与目标天数同步；
 * - useFieldArray 管理动态提醒时段（严守 key={field.id}）；
 * - 完整无障碍属性：noValidate / htmlFor / aria-invalid / aria-describedby / role="alert" / fieldset。
 */
export function HabitFormModal({
  isOpen,
  mode,
  initialHabit,
  onClose,
  onSubmitHabit,
}: HabitFormModalProps): ReactElement {
  const idPrefix = useId();
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-description`;
  const categoryId = `${idPrefix}-category`;
  const frequencyId = `${idPrefix}-frequency`;
  const targetDaysId = `${idPrefix}-target-days`;

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: DEFAULT_HABIT_FORM_VALUES,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "reminders",
  });

  const selectedFrequency = useWatch({ control, name: "frequency" });

  // 弹窗打开或切换编辑目标时，将 RHF 内部非受控表单状态同步为对应初始值，杜绝残留脏数据
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    reset(
      mode === "edit" && initialHabit !== null
        ? habitItemToFormValues(initialHabit)
        : DEFAULT_HABIT_FORM_VALUES,
    );
  }, [isOpen, mode, initialHabit, reset]);

  const handleFrequencyChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ): void => {
    const nextFreq = event.target.value;
    if (nextFreq === "daily") {
      setValue("targetDaysPerWeek", 7, { shouldValidate: true });
    } else if (
      nextFreq === "weekdays" &&
      getValues("targetDaysPerWeek") > 5
    ) {
      setValue("targetDaysPerWeek", 5, { shouldValidate: true });
    }
  };

  const handleAddReminder = (): void => {
    if (fields.length >= MAX_REMINDER_TIMES) {
      return;
    }
    const existing = new Set(
      getValues("reminders").map((entry) => entry.time.trim()),
    );
    const nextTime =
      SUGGESTED_TIMES.find((slot) => !existing.has(slot)) ?? "18:00";
    append({ time: nextTime });
  };

  const handleValidSubmit = (values: HabitFormValues): void => {
    onSubmitHabit(formValuesToHabitPayload(values));
    onClose();
  };
```

紧接下方的完整无障碍表单渲染段（`HabitFormModal.tsx` 第 140–418 行）：

```tsx
// projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx（第 140–418 行：完整表单视图）
  return (
    <Modal
      isOpen={isOpen}
      title={mode === "edit" ? "编辑习惯配置" : "新建习惯"}
      onClose={onClose}
    >
      <form
        noValidate
        data-habit-form="true"
        onSubmit={handleSubmit(handleValidSubmit)}
        className="space-y-4"
      >
        <div>
          <label
            htmlFor={titleId}
            className="block text-xs font-semibold text-slate-700"
          >
            习惯名称 <span className="text-rose-500">*</span>
          </label>
          <input
            id={titleId}
            type="text"
            placeholder="例如：每日深度阅读 30 分钟"
            aria-invalid={errors.title !== undefined}
            aria-describedby={
              errors.title !== undefined ? `${titleId}-error` : undefined
            }
            {...register("title")}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {errors.title !== undefined && (
            <p
              id={`${titleId}-error`}
              role="alert"
              className="mt-1 text-xs font-medium text-rose-600"
            >
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={descId}
            className="block text-xs font-semibold text-slate-700"
          >
            习惯说明（选填，最多 120 字）
          </label>
          <textarea
            id={descId}
            rows={2}
            placeholder="写下你的执行场景或最小启动动作"
            aria-invalid={errors.description !== undefined}
            aria-describedby={
              errors.description !== undefined ? `${descId}-error` : undefined
            }
            {...register("description")}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {errors.description !== undefined && (
            <p
              id={`${descId}-error`}
              role="alert"
              className="mt-1 text-xs font-medium text-rose-600"
            >
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor={categoryId}
              className="block text-xs font-semibold text-slate-700"
            >
              所属分类
            </label>
            <select
              id={categoryId}
              aria-invalid={errors.category !== undefined}
              aria-describedby={
                errors.category !== undefined ? `${categoryId}-error` : undefined
              }
              {...register("category")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {CATEGORY_ORDER.map((category) => (
                <option key={category} value={category}>
                  {HABIT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
            {errors.category !== undefined && (
              <p
                id={`${categoryId}-error`}
                role="alert"
                className="mt-1 text-xs font-medium text-rose-600"
              >
                {errors.category.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={frequencyId}
              className="block text-xs font-semibold text-slate-700"
            >
              打卡频率
            </label>
            <select
              id={frequencyId}
              aria-invalid={errors.frequency !== undefined}
              aria-describedby={
                errors.frequency !== undefined
                  ? `${frequencyId}-error`
                  : undefined
              }
              {...register("frequency", { onChange: handleFrequencyChange })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {FREQUENCY_ORDER.map((freq) => (
                <option key={freq} value={freq}>
                  {HABIT_FREQUENCY_LABELS[freq]}
                </option>
              ))}
            </select>
            {errors.frequency !== undefined && (
              <p
                id={`${frequencyId}-error`}
                role="alert"
                className="mt-1 text-xs font-medium text-rose-600"
              >
                {errors.frequency.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={targetDaysId}
              className="block text-xs font-semibold text-slate-700"
            >
              每周目标（天）
            </label>
            <input
              id={targetDaysId}
              type="number"
              min={1}
              max={7}
              aria-invalid={errors.targetDaysPerWeek !== undefined}
              aria-describedby={
                errors.targetDaysPerWeek !== undefined
                  ? `${targetDaysId}-error`
                  : `${targetDaysId}-hint`
              }
              {...register("targetDaysPerWeek", { valueAsNumber: true })}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <p id={`${targetDaysId}-hint`} className="text-xs text-slate-500">
          {FREQUENCY_HINTS[selectedFrequency]}
        </p>

        {errors.targetDaysPerWeek !== undefined && (
          <p
            id={`${targetDaysId}-error`}
            role="alert"
            className="text-xs font-medium text-rose-600"
          >
            {errors.targetDaysPerWeek.message}
          </p>
        )}

        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-xs font-semibold text-slate-700">
              提醒时段（可选，最多 {MAX_REMINDER_TIMES} 个）
            </legend>
            <button
              type="button"
              data-action="add-reminder"
              disabled={fields.length >= MAX_REMINDER_TIMES}
              onClick={handleAddReminder}
              className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              + 添加时段
            </button>
          </div>

          {fields.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              暂未设置提醒时段，需要时可点击右上角添加。
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {fields.map((field, index) => {
                const inputId = `${idPrefix}-reminder-${field.id}`;
                const errorId = `${inputId}-error`;
                const rowError = errors.reminders?.[index]?.time;

                return (
                  <div key={field.id} data-reminder-row={index}>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={inputId}
                        className="w-16 shrink-0 text-xs text-slate-600"
                      >
                        时段 {index + 1}
                      </label>
                      <input
                        id={inputId}
                        type="text"
                        placeholder="HH:MM（如 08:30）"
                        data-reminder-input={index}
                        aria-invalid={rowError !== undefined}
                        aria-describedby={
                          rowError !== undefined ? errorId : undefined
                        }
                        {...register(`reminders.${index}.time`)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        data-action="remove-reminder"
                        data-remove-index={index}
                        onClick={() => remove(index)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        删除
                      </button>
                    </div>
                    {rowError !== undefined && (
                      <p
                        id={errorId}
                        role="alert"
                        className="mt-1 pl-18 text-xs font-medium text-rose-600"
                      >
                        {rowError.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {errors.reminders?.root?.message !== undefined && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
              {errors.reminders.root.message}
            </p>
          )}
        </fieldset>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            data-action="cancel-habit-form"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="submit"
            data-action="submit-habit-form"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {mode === "edit" ? "保存修改" : "创建习惯"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
```

#### 步骤 4：在 `App.tsx` 中用可辨识联合接入弹窗与快捷键隔离

在 `projects/p2-habit-dashboard-web/src/App.tsx` 中，我们用 `L07` 的可辨识联合管理表单弹窗状态，并用浏览器标准 `globalThis.crypto.randomUUID()` 派发新习惯 ID（当极老环境不存在 `randomUUID` 时，兜底用 **`Date.now()`** 读取当前毫秒时间戳，再拼接 **`Math.random().toString(36).slice(2, 8)`**——把 `0` 到 `1` 之间的随机小数转为 36 进制字母数字串并截取 6 位防重）；在 `handleSubmitHabitForm` 中用 `switch (formModal.mode)` 显式收窄三种状态（`"closed"` 直接忽略、`"edit"` 派发更新、`"create"` 派发新增），同时把 `isAnyModalOpen` 传给 `HabitFilterBar` 的 `disableShortcuts`，并在底部挂载 `<HabitFormModal />`，保证表单弹窗打开期间按 `/` 不会抢走输入焦点，按 `Esc` 也不会误清外层筛选！

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 48–68 行、第 147–203 行、第 355–365 行与第 568–574 行核心集成片段）
type HabitFormModalState =
  | { readonly mode: "closed" }
  | { readonly mode: "create" }
  | { readonly mode: "edit"; readonly habitId: string };

function generateHabitId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `habit-${globalThis.crypto.randomUUID()}`;
  }
  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// 在 HabitDashboardContent 内部（第 147–203 行）：
  const [formModal, setFormModal] = useState<HabitFormModalState>({
    mode: "closed",
  });
  const editingHabit =
    formModal.mode === "edit"
      ? (boardState.habits.find((item) => item.id === formModal.habitId) ??
        null)
      : null;
  const isFormModalOpen =
    formModal.mode === "create" ||
    (formModal.mode === "edit" && editingHabit !== null);
  const isAnyModalOpen = inspectedHabit !== null || isFormModalOpen;

  const handleSubmitHabitForm = useCallback(
    (payload: HabitConfigPayload): void => {
      switch (formModal.mode) {
        case "closed":
          return;
        case "edit":
          dispatch({
            type: "UPDATE_HABIT",
            habitId: formModal.habitId,
            payload,
          });
          return;
        case "create":
          dispatch({
            type: "CREATE_HABIT",
            habitId: generateHabitId(),
            payload,
          });
          return;
      }
    },
    [dispatch, formModal],
  );

// 弹窗打开期间暂停筛选栏 "/" 与 "Esc" 快捷键（第 355–360 行）：
        <HabitFilterBar
          filters={boardState.filters}
          matchedCount={filteredHabits.length}
          totalCount={boardState.habits.length}
          hasActiveFilter={activeFilterFlag}
          disableShortcuts={isAnyModalOpen}
          /* 其余筛选回调与 L15 保持一致 */
        />

// 挂载复用 L15 Modal 原语的表单弹窗（第 568–574 行）：
      <HabitFormModal
        isOpen={isFormModalOpen}
        mode={formModal.mode === "edit" ? "edit" : "create"}
        initialHabit={editingHabit}
        onClose={() => setFormModal({ mode: "closed" })}
        onSubmitHabit={handleSubmitHabitForm}
      />
```

> **测试辅助补充**：在新增的 `habit-form-schema.test.ts`、`habit-reducer.test.ts` 与 `HabitFormModal.test.tsx` 中，我们用到了 Vitest 的两个常用断言：`toMatchObject(...)`（核对对象包含指定字段子集）与 `not.toHaveBeenCalled()`（核对回调函数一次都未被误调用）。

#### 步骤 5：项目级验收命令与真实结果

在仓库根目录依次执行以下 4 条校验命令：

```powershell
# 1. 校验 L16 两个最小化独立 Demo
pnpm run verify:lesson -- L16

# 2. 对 P2 执行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 3. 运行 P2 全部 8 套自动化测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 4. 执行 Vite 生产环境打包构建
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

真实运行结果摘要：
- `verify:lesson -- L16`：2 个独立 Demo 包全部通过结构检查、`any` 红线扫描、`typecheck` 与 `start`；
- `p2-habit-dashboard-web` `typecheck`：0 报错；
- `p2-habit-dashboard-web` `test`：**8 个测试文件、51 条测试全部通过**（涵盖 `habit-form-schema.test.ts` 5 条、`habit-reducer.test.ts` 7 条、`HabitFormModal.test.tsx` 3 条、`App.test.tsx` 20 条及前序 4 套全部回归测试）；
- `p2-habit-dashboard-web` `build`：Vite 6 成功产出 `dist/index.html`、`dist/assets/*.css` 与 `dist/assets/*.js`。

---

## 7. 高频报错与踩坑 FAQ

### Q1：`<input type="number">` 明明填了合法数字 `5`，提交却报 `Expected number, received string`（或者把输入框清空后冒出英文 `Expected number, received nan`）？
- **根因解析**：浏览器原生 `<input>` 的 `value` 永远是字符串，未加 `{ valueAsNumber: true }` 时 RHF 会把 `"5"` 原样送给 `z.number()`；加上 `{ valueAsNumber: true }` 后，清空输入框会产出 `NaN`，而 Zod 默认把 `NaN` 判定为非法数字并输出英文默认报错。
- **一步步修复法**：
  1. 在注册数字输入框时务必加上选项：`{...register("targetDaysPerWeek", { valueAsNumber: true })}`；
  2. 在 Zod Schema 中显式定制中文 `invalid_type_error`：`z.number({ invalid_type_error: "每周目标天数必须填写有效数字" }).int().min(1).max(7)`；
  3. 切忌盲目用 `z.coerce.number()` 敷衍，因为它会把空字符串 `""` 悄悄强转成合法数字 `0`，且容易导致 `z.input` 与 `z.output` 类型不匹配。

### Q2：明明配好了 `zodResolver`，点击提交按钮却弹出浏览器原生小气泡，或者整个网页直接刷新了？
- **根因解析**：两种典型原因：① `<form>` 上漏写了 **`noValidate`**，导致输入框上的 `min`/`max`/`required` 属性被浏览器原生校验抢先截胡，根本没走到 `handleSubmit`；② 把提交回调直接写成了 `onSubmit={onValid}` 而漏包 `handleSubmit(onValid)`，没调用 `event.preventDefault()` 导致浏览器按传统表单刷新整页。
- **一步步修复法**：
  1. 确认 `<form>` 必须写成 `<form noValidate onSubmit={handleSubmit(onValid)}>`；
  2. 确认弹窗里的“取消”“添加时段”“删除”等非提交按钮全部显式写上 `type="button"`，只有真正的主提交按钮写 `type="submit"`。

### Q3：把 `string[]` 传给 `useFieldArray` 时 TypeScript 报红，或者删除动态列表第 0 行后剩下几行状态全错位？
- **根因解析**：`useFieldArray` 需要给每一行注入唯一的 `field.id`，原始字符串无法挂对象属性，因此 RHF 在类型层面就强制要求动态数组元素必须是对象（如 `{ time: string }`）；而渲染列表时如果习惯性写成 `key={index}`，删首行后 React 会误判下标相同的旧 DOM/组件实例可以复用，引发状态错位。
- **一步步修复法**：
  1. 在表单 Schema 中把数组元素定义为对象数组：`z.array(z.object({ time: z.string() }))`，提交给业务层时再 `.map((e) => e.time)` 转回干净的 `string[]`；
  2. 渲染列表时牢记分工：**`key={field.id}`**，而 `register` 与错误读取用 **`index`**（`register(\`reminders.${index}.time\`)`、`errors.reminders?.[index]?.time`）。

### Q4：复用同一个 `HabitFormModal` 先点“编辑晨跑”关掉，再点“新建习惯”打开，表单里竟然还残留着“晨跑 30 分钟”和上次的红字报错？
- **根因解析**：`useForm({ defaultValues })` 里的 `defaultValues` **只在组件首次挂载时读取一次**！当 `Modal` 只是通过 `isOpen={false}` 隐藏或切换了 `initialHabit` 属性而 `HabitFormModal` 实例并未卸载时，RHF 内部非受控存储里依然留着上一轮的数据和 `errors`。
- **一步步修复法**：
  1. 像我们在 `HabitFormModal.tsx` 第 98–107 行那样，在 `useEffect` 中监听 `[isOpen, mode, initialHabit, reset]`，每次弹窗打开时主动调用 `reset(目标初始值)`；
  2. 或者由父组件仅在打开时条件挂载表单内部子组件（并给不同编辑目标挂不同 `key`，如 `key={formModal.mode === "edit" ? formModal.habitId : "create"}`），让 React 自动销毁重建干净表单实例。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：一个包含 25 个输入框的后台配置表单，其中只有第 4 个字段“计费方式（按月 / 按年）”切换时，才需要动态隐藏或显示第 5 个字段“年付折扣码”。下面哪种写法最符合 React Hook Form 性能最佳实践？为什么？
- A. 给 25 个字段全写 `useState` + `onChange`；
- B. 用 `useForm` 管理全部 25 个字段，并在表单最顶层写 `const allValues = watch()` 监听整个表单；
- C. 用 `useForm` 管理全部 25 个字段，只用 `useWatch({ control, name: "billingCycle" })` 精准订阅“计费方式”这 1 个字段。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**C**。
- **原理解析**：
  - **A** 是传统受控表单，任意 1 个框每敲 1 个字母都会让全部 25 个字段重渲染；
  - **B** 踩了新手高频性能坑：不传参数调用顶层 `watch()` 等同于订阅**所有 25 个字段**的每次击键，几乎把 RHF 退化回了全量受控表单；
  - **C** 仅通过 `useWatch` 订阅 `"billingCycle"` 这 1 个字段，用户在其它 24 个输入框打字时保持零多余重渲染，唯有切换计费方式时才局部刷新显示折扣码。

</details>

**题 2**：有人说：“既然前端已经用 Zod Schema 把表单校验得滴水不漏，而且 `<form>` 上也加了 `noValidate` 和 `aria-invalid`，那后端接口就不用再校验这些字段了吧？”这句话对吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**完全错误！**
- **原理解析**：
  1. **前端校验的目标是用户体验（即时提示、防误操作）与无障碍支持**，它运行在用户自己的浏览器里，任何人都可以打开开发者工具、用命令行发网络请求的工具（如 `curl`，Phase 3 会进一步使用）或脚本绕过前端表单直接向后端发恶意 JSON；
  2. **后端校验才是真正的安全防线**！所有穿越网络抵达后端的数据都属于不可信外部输入（`L10` 运行时边界原则），后端必须用 Zod 重新校验一遍；
  3. 用 Zod 写前端表单的另一大隐藏红利，正是到了 Phase 5 Monorepo 阶段，我们可以把同一份 Zod Schema 放进共享契约包，前后端**写一份规则、两头共同生效**！

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 RHF + Zod 表单代码里藏着 **3 处经典 Bug**（涉及数字解析、受控覆盖与动态数组 `key`），请逐一揪出并给出修复版：

```tsx
// 文件名：PlanForm.tsx
const planSchema = z.object({
  seats: z.number().int().min(1),
  tags: z.array(z.object({ name: z.string().min(1) })),
});
type PlanFormValues = z.infer<typeof planSchema>;

export function PlanForm({ onSave }: { readonly onSave: (v: PlanFormValues) => void }) {
  const [seatsPreview, setSeatsPreview] = useState("1");
  const { control, register, handleSubmit } = useForm<PlanFormValues>({
    resolver: zodResolver(planSchema),
    defaultValues: { seats: 1, tags: [{ name: "核心" }] },
  });
  const { fields, remove } = useFieldArray({ control, name: "tags" });

  return (
    <form onSubmit={handleSubmit(onSave)}>
      <input
        type="number"
        value={seatsPreview}
        {...register("seats")}
        onChange={(e) => setSeatsPreview(e.target.value)}
      />
      {fields.map((field, index) => (
        <div key={index}>
          <input {...register(`tags.${index}.name`)} />
          <button type="button" onClick={() => remove(index)}>删</button>
        </div>
      ))}
      <button type="submit">保存</button>
    </form>
  );
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处问题位置与原因**：
  1. **受控 `value`/`onChange` 覆盖破坏了 `register("seats")`**：同时写 `value={seatsPreview}`、`{...register("seats")}` 和后面的 `onChange={...}`，后面的 `onChange` 直接覆盖了 `register` 返回的 `onChange`，导致 RHF 收不到输入更新，且强行变回受控并制造冗余 `useState`；
  2. **缺少 `{ valueAsNumber: true }` 与 `<form noValidate>`**：`<input type="number">` 提交时会产出字符串 `"1"` 被 `z.number()` 拦死，且漏写 `noValidate` 会被浏览器原生气泡截胡；
  3. **动态数组错用 `key={index}`**：应改为 `key={field.id}` 防止删行后状态错位。
- **推荐修复写法**：
```tsx
export function PlanForm({ onSave }: { readonly onSave: (v: PlanFormValues) => void }) {
  const { control, register, handleSubmit } = useForm<PlanFormValues>({
    resolver: zodResolver(planSchema),
    defaultValues: { seats: 1, tags: [{ name: "核心" }] },
  });
  const { fields, remove } = useFieldArray({ control, name: "tags" });

  return (
    <form noValidate onSubmit={handleSubmit(onSave)}>
      <input type="number" {...register("seats", { valueAsNumber: true })} />
      {fields.map((field, index) => (
        <div key={field.id}>
          <input {...register(`tags.${index}.name`)} />
          <button type="button" onClick={() => remove(index)}>删</button>
        </div>
      ))}
      <button type="submit">保存</button>
    </form>
  );
}
```

</details>

**题 4**：下面这段跨字段校验试图拦截“结束日期早于开始日期”，但实际运行时却出现两个怪象：① 报错没有显示在 `endDate` 输入框下方；② 弹窗从编辑 A 切换到新建时，旧日期依然残留在框里。请指出根因并修复：

```ts
const rangeSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "结束日期不能早于开始日期",
      });
    }
  });
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处根因**：
  1. `ctx.addIssue(...)` **漏写了 `path: ["endDate"]`**！不写 `path` 时错误会挂在表单根路径上，`errors.endDate` 依然是 `undefined`，所以 `endDate` 输入框下方完全看不到报错；
  2. 复用弹窗切换编辑/新建目标时，忘了在 `useEffect` 中调用 `reset(nextValues)`（或给表单子组件设置不同的 `key` 触发重新挂载），导致 RHF 沿用了首次挂载的旧值。
- **推荐修复写法**：
```ts
const rangeSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "格式应为 YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "格式应为 YYYY-MM-DD"),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "结束日期不能早于开始日期",
      });
    }
  });
// 并在弹窗组件打开或初始值变化时同步调用 reset(nextDefaultValues)
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请尝试为 `habit-form-schema.ts` 增加一条真实业务规则——**“每条提醒时段可以附带一个可选简短备注 `label`（最多 12 字），且当某个提醒时段设置在凌晨 `00:00–05:59` 区间时，必须填写非空备注说明原因（例如‘早班机’/‘值夜班’），否则在该行 `label` 字段报错提示！”**
验收要求：
1. 写出严格类型化的 Zod Schema 片段（零 `any`）；
2. 写出至少 2 条 Vitest 单测：一条验证凌晨时段未填备注时精准在 `["reminders", index, "label"]` 报错，另一条验证补填备注或改回 `08:30` 时校验通过。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `reminderEntrySchema` 对象中增加 `label: z.string().trim().max(12, "备注最多 12 个字符")`；
  2. 在 `reminders` 数组（或外层 `.superRefine`）中解析小时数 `Number(entry.time.slice(0, 2))`；
  3. 若小时 `< 6` 且 `entry.label.length === 0`，调用 `ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reminders", index, "label"], message: "..." })`。
- **参考实现**：
```ts
import { describe, expect, it } from "vitest";
import { z } from "zod";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const extendedReminderSchema = z
  .object({
    reminders: z.array(
      z.object({
        time: z.string().trim().regex(TIME_RE, "格式应为 HH:MM"),
        label: z.string().trim().max(12, "备注最多 12 个字符"),
      }),
    ),
  })
  .superRefine((data, ctx) => {
    for (const [index, entry] of data.reminders.entries()) {
      const hour = Number(entry.time.slice(0, 2));
      if (hour < 6 && entry.label.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reminders", index, "label"],
          message: "凌晨 00:00–05:59 的提醒请填写简短备注说明",
        });
      }
    }
  });

describe("凌晨提醒时段联动备注校验", () => {
  it("凌晨时段未填备注时应精准在对应行的 label 路径报错", () => {
    const res = extendedReminderSchema.safeParse({
      reminders: [
        { time: "08:30", label: "" },
        { time: "04:30", label: "   " },
      ],
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0]).toMatchObject({
        path: ["reminders", 1, "label"],
        message: "凌晨 00:00–05:59 的提醒请填写简短备注说明",
      });
    }
  });

  it("凌晨时段补填备注或改回常规白天时段后应通过校验", () => {
    const res = extendedReminderSchema.safeParse({
      reminders: [
        { time: "08:30", label: "" },
        { time: "04:30", label: "早起赶高铁" },
      ],
    });
    expect(res.success).toBe(true);
  });
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **复杂表单选非受控 RHF**：让浏览器 DOM 保管日常击键草稿，只在校验或提交时顺 `ref` 采集，用 `useWatch` 做局部联动，彻底消灭每敲一字全表重渲染。
2. **Zod Schema 是唯一真相源**：单字段规则 + `valueAsNumber` 数字转换 + `.superRefine` 跨字段联动全写在一份 Schema 里，静态类型由 `z.infer` 自动导出，杜绝校验逻辑与接口类型“两张皮”。
3. **动态数组牢记对象项 + `key={field.id}`**：`useFieldArray` 每一项必须是对象，渲染 `key` 必须用 `field.id`，`register` 与 `errors` 路径才用 `index`。
4. **表单无障碍与重置缺一不可**：`<form noValidate>`、`htmlFor`、`aria-invalid`、`aria-describedby`、`role="alert"`、`<fieldset>`/`<legend>` 是企业表单标配；复用弹窗切换新建/编辑务必调用 `reset()` 清场。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 非受控表单与受控表单（Uncontrolled Form vs Controlled Form） | 受控由 `useState` 逐字接管重渲染；非受控让原生 DOM 暂存草稿，仅校验/提交时顺 `ref` 采集 |
| React Hook Form 与 `useForm` | 基于非受控 `ref` 的主流 React 企业级表单库；`useForm<T>()` 初始化整套表单状态机 |
| `register` / `handleSubmit` / `formState` / `reset` | 挂接 DOM 输入框、包装校验提交流程、暴露错误/提交态与一键重置默认值的核心工具组 |
| 校验解析器与 `zodResolver`（Validation Resolver / `@hookform/resolvers/zod`） | 衔接 RHF 与 Zod 的适配桥梁，自动将 Zod 校验错误映射到各字段 `formState.errors` |
| 字段路径类型（`Path<T>` / `FieldValues`） | RHF 内置泛型约束，把 `register`/`errors` 键名锁死在表单类型合法路径白名单内防拼错 |
| 跨字段联动校验与 `z.ZodIssueCode.custom` | 在 `.superRefine` 中同时核验多个字段不变量，并通过 `ctx.addIssue({ path })` 精准挂错 |
| `valueAsNumber` / `z.input` / `z.output` / `z.coerce` / `Number.NaN` | 采集阶段把数字输入框文本转为数字（空框转 `NaN`）；区分 Schema 输入与输出类型避免冲突 |
| `useWatch` / `watch` / `control` / `setValue` / `getValues` / `Controller` | 局部精准订阅、内部句柄、代码联动改值、按需静默取值与自定义受控组件桥接器 |
| `useFieldArray` / `fields` / `append` / `remove` / `field.id` / `errors.<array>.root` | 动态增删对象数组字段的 RHF Hook，强制用稳定键 `field.id` 作 `key` 防删行错位；数组级超限错误挂在 `errors.<数组名>.root` |
| 表单无障碍与表单标签（`noValidate` / `aria-invalid` / `aria-describedby` / `<form>` / `<textarea>` / `<fieldset>` / `<legend>` / `placeholder` / `type="submit"` / `type="password"`） | 接管浏览器原生气泡、语义连线报错提示与屏幕阅读器、掩码密码框与分组说明区块的标准 HTML/ARIA 规范 |
| 表单校验时机与用户体验（Validation Mode：`mode` / `reValidateMode` / UX） | 控制首次报错时机（默认 `onSubmit`）与报错后改对即消红时机（默认 `onChange`）的用户体验策略开关 |
| 代理对象与读取拦截（`Proxy` / `get` Trap） | JS 内置的对象“前台总机”包装器，RHF 用它监听 `formState` 的属性读取从而只订阅用到的字段 |
| `satisfies` / `z.enum` / `Element` / `ParentNode` / `HTMLFormElement` / `Event` / `.getAttribute()` / `crypto.randomUUID` / `Date.now` / `Math.random().toString(36)` / `toMatchObject` / `not.toHaveBeenCalled` | 只体检不拓宽运算符、Zod 白名单枚举、DOM 查询/属性读取/表单事件工具、浏览器唯一 ID 与时间戳/36 进制随机兜底、Vitest 断言 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：Schema 契约先行，6 点严审 AI 表单代码）

表单代码样板很多，非常适合在**自己先定好业务规则与 Zod Schema 之后**让 AI 辅助生成 JSX 骨架和边界单测——但 AI 写表单时有 6 个高频坏习惯（退回满屏 `useState`、漏 `noValidate`、忘写 `valueAsNumber`、在 `useFieldArray` 写 `key={index}`、忘记弹窗 `reset`、测试标题写得天花乱坠但测试体漏了对应断言）。请用下面的审查 Prompt 守住工程防线：

- **推荐这样用 AI（绿灯行为 · 表单审查 Prompt 模板）**：
  > “我已经手写完成了本次表单的 Zod Schema（单一真相源）与业务规则清单：`[贴出 Zod Schema]`。请帮我审查下面这段 React Hook Form 表单组件与测试代码：`[贴出代码]`，逐项核查以下 6 条红线并指出具体行号：① 是否混用了多余的 `useState` / 顶层无参 `watch()` 破坏非受控性能，或用受控 `value` 覆盖了 `register`？② `<input type="number">` 是否配合 `valueAsNumber: true` + `z.number({ invalid_type_error })`，且 `<form>` 是否声明了 `noValidate`？③ `useFieldArray` 列表渲染是否严格使用 `key={field.id}` 而非 `key={index}`？④ 每个字段是否配齐 `<label htmlFor>`、`aria-invalid`、`aria-describedby` 与 `role="alert"`？⑤ 复用弹窗切换新建/编辑时是否调用了 `reset()` 清场，且单测是否覆盖了非法提交不触发 `onSubmit`、跨字段联动拦截与重复数组项拦截？⑥ 逐条对照每条测试的标题承诺与测试体操作/断言，确认没有‘标题宣称测了提醒时段或持久化但测试体压根没改没测’的半空壳测试。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 没先自己写清 Zod Schema 与跨字段不变量，就让 AI 一把梭生成毫无校验的裸表单；
  - ❌ 放任 AI 在遇到 `zodResolver` 或 `register` 报错时随手写 `as any`、`z.any()` 或关闭严格类型检查；
  - ❌ 接受 AI 用 `useEffect` 手动同步每个输入框的错误字符串，而不是交给 `zodResolver` 统一管理。

### 下节预告
现在的 `HabitFlow` 已经能丝滑地新建、编辑、打卡、筛选、切换双视图并本地保存习惯了！不过它目前还是“所有内容挤在同一页、数据只在本地浏览器里转圈”。如果用户想要独立的“今日看板页”“习惯详情路由页”“统计分析页”，而且数据要从异步后端接口拉取、支持缓存刷新、Loading 态、错误重试以及点击打卡瞬间响应的**乐观更新**，该怎么架构？

下一课 **`L17`：路由架构与服务端状态：React Router v7 + TanStack Query**，我们将彻底拆解“为什么服务端数据不该塞进全局 `useState`”，带你把 P2 升级为多页面路由 + 异步缓存的现代企业级前端架构！下节课见！
