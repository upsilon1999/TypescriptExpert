# Step 1 单课深度分析文档：`L16` - `复杂表单工程：React Hook Form + Zod 强类型校验`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L16` / `lessons/phase-02-modern-frontend/L16-complex-forms-rhf-and-zod/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p2-habit-dashboard-web`（HabitFlow 习惯追踪与数据可视化 Web 面板） |
| **前序依赖课程** | `L07`（可辨识联合与 `assertNever` 穷尽检查）、`L10`（Zod 运行时校验、`safeParse`、`.superRefine`、`z.infer` 与正则表达式）、`L13`（受控输入 `value`+`onChange`、渲染快照、不可变更新与 `useReducer`）、`L14`（`useRef` 操控真实 DOM、自定义 Hook）、`L15`（组合式 `Modal` 原语、泛型组件、`<label htmlFor>` 与 ARIA 无障碍属性基础） |
| **本课明确不讲（Scope Out）** | ① 异步调用真实后端接口提交表单、服务端缓存失效与乐观更新（留待 `L17` TanStack Query 专题）；② 前端多页面路由跳转与 URL 参数管理（留待 `L17` React Router v7 专题）；③ 使用 Testing Library `userEvent` / MSW 模拟网络层测试（留待 `L18` 前端质量防线专题）；④ 文件上传（`multipart/form-data`）、富文本编辑器与后端入参重复校验管道（留待 Phase 3–5 后端与全栈契约专题） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能结合渲染次数实测数据，向别人说清**受控表单（Controlled Form）**与**非受控表单（Uncontrolled Form）**的本质差异，以及为什么中大型复杂表单首选 React Hook Form。
2. 能在本地运行 `L16-D01` 与 `L16-D02` 两个独立 Demo，借助 `zodResolver` 将 Zod Schema 作为**表单校验规则与静态类型的单一真相源**，实现单字段、数字转换与跨字段联动校验（`.superRefine`），并亲手复现拼错字段名（`TS2345`）与错用数组下标 `index` 当 `key` 的陷阱。
3. 能使用 `useFieldArray` 实现动态字段数组的增删、唯一性查重与正确 `key={field.id}` 绑定，并能为表单错误配齐无障碍（a11y）标准属性（`<label htmlFor>`、`aria-invalid`、`aria-describedby`、`role="alert"`、`noValidate`）。
4. 能在实战项目 `projects/p2-habit-dashboard-web` 中复用 `L15` 的 `Modal` 原语，独立落地“新建 / 编辑习惯”复杂配置表单（含名称、说明、分类、频率、每周目标天数联动校验与动态提醒时段数组），并通过 `typecheck`、全部 Vitest 测试与 Vite 生产构建。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：受控 vs 非受控表单<br/>(useState 全量重渲染 vs ref 零干扰采集)"]
  K2["核心点 2：RHF + zodResolver 单一真相源<br/>(useForm / register / handleSubmit / 联动校验)"]
  K3["核心点 3：数字输入边界与类型一致<br/>(valueAsNumber 与 z.input / z.output 认知)"]
  K4["核心点 4：useFieldArray 动态字段数组<br/>(对象包装规范与 field.id 防错位)"]
  K5["核心点 5：表单无障碍 (a11y) 与 P2 集成<br/>(aria-invalid / aria-describedby / Modal 协同)"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 受控表单（`useState`）vs 非受控表单（DOM `ref` + RHF）的性能与状态归属差异 | `L2 抽象模型` | 生活类比（秘书逐字抄写 vs 纸质填表交卷）+ 渲染计数器实时对照 + Mermaid 数据流图 | `是`（`L16-D01` 实验 1） |
| 2 | `useForm` + `register` + `zodResolver` + `.superRefine` 跨字段联动校验与 `noValidate` | `L2 抽象模型` | 生活类比（统一安检规则书）+ 拼错字段名与删联动规则改错实验 | `是`（`L16-D01` 实验 2） |
| 3 | `<input type="number">` 的字符串本质、`valueAsNumber` 与 `z.input` / `z.output` 边界 | `L3 反直觉陷阱` | 表单值类型对照表 + 清空数字框产 `NaN` 拆解 + 严格 TS 类型校验说明 | `融入 L16-D01 / P2 实战` |
| 4 | `useFieldArray` 动态数组增删、对象项包装约束与 **`field.id` vs `index` 作 `key`** 的状态错位陷阱 | `L3 反直觉陷阱` | 生活类比（给排队的人发固定手环号 vs 按“第 1 个/第 2 个”喊位）+ 删首行错位对比实验 | `是`（`L16-D02`） |
| 5 | 表单无障碍（a11y）标准契约与复用 `Modal` 落地 P2 新建/编辑复杂表单 | `L1 基础事实` + `L2 抽象模型` | 无障碍属性连线图 + P2 全链路代码实测与自动化单测 | `否`（贯穿 Demo 与 P2 项目集成） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：误以为“在 React 里写输入框就必须配 `useState` + `value` + `onChange`”
- **错误直觉**：在 `L13` 刚学过搜索框受控写法后，学员会误以为表单里有 15 个字段就必须声明 15 个 `useState`（或者一个大 `formState` 对象），并在每次按键时 `setForm({ ...form, field: e.target.value })`，完全没意识到每敲一个字母都在驱动整棵表单组件树重新渲染。
- **高频卡壳场景**：当把一个写着 `register("title")` 的输入框同时又顺手写上 `value={title}` 时，输入框突然“敲不进字”或控制台弹出受控/非受控切换警告；或者在调试时奇怪“为什么我敲字时组件函数体里的 `console.log` 没打印？难道值没存下来？”
- **生活化类比**：**受控表单**像你一边手写简历，旁边一位秘书你每写一个笔画就把纸抽走重新复印一遍再递给你；**非受控表单（RHF）**像发给你一张完整纸质申请表，让你安心一口气把所有格子填在纸面（真实 DOM 自身）上，只在需要检查或点击“提交”交卷时，监考老师才凭每个格子的挂钩编号（`ref`）一次性把答案全部收走。
- **类比边界提醒**：并非所有字段都绝不重渲染——当某个字段需要**实时联动改变界面结构**（例如切换“频率”下拉框为 `daily` 时立刻改变目标天数提示或锁定说明）时，RHF 依然通过 `useWatch` / `watch` 只订阅那一个字段触发精确局部更新，或者在校验报错出现/消失时更新 `formState.errors` 触发局部渲染。

### 盲区 2：以为 HTML `<input type="number">` 读出来的天然就是 TypeScript `number`
- **错误直觉**：看到标签写着 `type="number"`，学员直觉认为提交给 Zod 的 `targetDaysPerWeek` 一定是数字类型，于是直接写 `register("targetDaysPerWeek")` 配 `z.number()`，结果提交时永远报“期望数字，却收到字符串”！
- **高频卡壳场景**：① 忘记加 `{ valueAsNumber: true }`，填了 `5` 却提交出 `"5"` 被 `z.number()` 拦死；② 加了 `{ valueAsNumber: true }` 后，用户把输入框删空，浏览器原生 `input.valueAsNumber` 会吐出 `NaN`（注意 `typeof NaN === "number"`，但 Zod 默认判定 `NaN` 为非法数字），若没配 `invalid_type_error`，页面会冒出英文原生错误 `"Expected number, received nan"` 吓懵用户。
- **生活化类比**：浏览器 DOM 里的所有 `<input>` 就像邮局的纸质填单框——不管格子上印着“请填数字”还是“请填日期”，纸上留下的本质都是**墨水字符（`string`）**。`valueAsNumber: true` 相当于请了一位拆信员，在交给 Zod 之前先把墨水字翻译成真正的数字；而格子一片空白时，拆信员只能盖章写上“算不出数字（`NaN`）”，由 Zod 友好提示“请输入有效数字”。
- **类比边界提醒**：`valueAsNumber` 是浏览器原生 `HTMLInputElement` 的能力，配合 `z.number({ invalid_type_error: "..." })` 能让 Zod 的输入类型（`z.input`）与输出类型（`z.output`）保持完全一致（都是 `number`），完美避开 `z.coerce.number()` 在 `useForm<T>` 中引发的输入输出类型冲突；但若遇到货币带逗号格式化等复杂文本，仍需使用自定义解析或受控包装（`Controller`）。

### 盲区 3：以为给 `<form>` 写好 Zod 校验就能顺手生效，结果被浏览器自带气泡截胡或报错无法读屏
- **错误直觉**：学员在表单里顺手写了 HTML 属性 `required`、`min={1}`、`type="email"`，或者没给 `<form>` 加 `noValidate`，点击提交时浏览器弹出风格各异的系统原生英文/中文小气泡，直接拦住了 `handleSubmit`，导致自己精心写的 Zod 中文错误提示根本没机会显示！
- **高频卡壳场景**：① 写了 `<input type="number" min={1} max={7} />` 却没在 `<form>` 上加 `noValidate`，测试输入 `9` 时浏览器拦截了原生 `submit` 事件，Zod 校验回调完全未触发；② 只在输入框下面放了一段 `<p className="text-red-500">{error.message}</p>`，没用 `aria-invalid` 和 `aria-describedby` 与输入框关联，屏幕阅读器与自动化无障碍检测根本不知道这条报错属于哪个框。
- **生活化类比**：浏览器原生校验像小区保安凭经验随口拦人，但每个小区（Chrome / Safari / Firefox）标准和话术都不一样；给 `<form>` 加上 `noValidate` 就像贴上“统一由大楼前台（Zod 校验器）核验登记”的告示，让所有校验都收敛到同一套可控、可测试、有统一提示的规则里。而 `aria-describedby` 就像在报错纸条和对应输入框之间拉一根红线，盲人辅助设备读到输入框时立刻知道“这个框填错了，具体原因是……”。
- **类比边界提醒**：`noValidate` 只关闭浏览器的弹窗拦阻，**不会**抹掉 `<input type="number">` 在手机端自动弹出数字键盘的体验优势，也**不会**替代后端校验——前端表单校验是为了给用户提供即时友好反馈，任何不可信请求抵达后端后仍须用同一套（或对应）Zod Schema 二次把关（Phase 3/5 展开）。

### 盲区 4：在 `useFieldArray` 动态数组里顺手写 `key={index}`，或试图直接建 `string[]` 数组
- **错误直觉**：学员在 `L12` 刚学会列表渲染，看到 `fields.map((field, index) => ...)` 时习惯性地写 `key={index}`；或者设计表单 Schema 时想直接写 `reminderTimes: z.array(z.string())` 传给 `useFieldArray`。
- **高频卡壳场景**：① 给 `useFieldArray` 传原始字符串数组 `string[]` 时，TypeScript 直接报类型不满足 `FieldArrayPath`（RHF 要求 `useFieldArray` 管理的每一项必须是对象，如 `{ time: string }`，才能安全注入内部唯一 `id`）；② 写 `key={index}` 后，用户有 3 条提醒（`07:30`、`12:00`、`21:00`），把第 0 条删掉后，React 以为“只是删了最后一行、前两行没换人”，结果非受控 DOM 里保留了旧行的焦点/草稿值，导致画面显示的值与 RHF 内部状态彻底错位！
- **生活化类比**：给动态增删的行贴 `key={index}` 就像冲着排队的人喊“第 1 个、第 2 个、第 3 个”——排头那个人走掉后，原来的 2 号突然变成了“第 1 个”，服务员手里的旧备忘录全贴错人头了；而 `useFieldArray` 自动生成的 `field.id` 就像给每个人入队时戴上**终身不变的游乐园手环编号**，谁走了剩下的人手环号完全不变，React 绝不会认错 DOM 节点。
- **类比边界提醒**：`field.id` 是 RHF 在内存中临时生成的稳定行标识，**仅用于渲染 `key`**；提交给业务层或持久化存储时，应按业务模型需要决定是否提取纯字段（例如 P2 中把 `{ time: "07:30" }[]` 映射回 `readonly string[]` 的 `reminderTimes`），切勿把临时生成的 `field.id` 当成数据库永久主键。

---

## 5. 最小化独立 Demo 详细规划

> 本课针对两类最核心、最易踩坑的机制，拆出 **2 个** 100% 离线确定性的 React 19 + `jsdom` 最小化独立 Demo（严格控制在 20–120 行，复用 `L13–L15` 成熟的 `jsdom` + `createRoot` + `act` 验证范式）。

### Demo 1：`demos/L16-D01-rhf-zod-linked-validation/`
- **包名**：`@ts-expert/demo-l16-d01-rhf-zod-linked-validation`
- **单一教学目标**：用渲染计数器直观对比“受控 `useState` 表单每次击键全量重渲染” vs “React Hook Form 非受控 `register` 零多余重渲染”，并演示 `zodResolver` 单一真相源、`valueAsNumber` 数字校验、`.superRefine` 跨字段联动（密码与确认密码一致）及 `aria-invalid` / `aria-describedby` / `role="alert"` 无障碍绑定。
- **剥离的噪音与预计规模**：剥离 Tailwind、Modal、路由、网络请求与 P2 业务字段，仅留两个极简表单组件（`ControlledMiniForm` 与 `RhfZodRegisterForm`）及确定性 `jsdom` 演练脚本；核心源码 `src/index.tsx` 预计 **110–118 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L16`（执行 `tsc --noEmit` + `tsx src/index.tsx` + `any` 红线扫描）
- **预期输出结构**：
  - `=== 实验 1：击键 5 次的渲染次数对照（受控 useState vs 非受控 RHF） ===`（受控渲染次数随击键线性飙升至 6 次；RHF 保持初始 1 次，零多余重渲染）
  - `=== 实验 2：非法输入 + 跨字段联动拦截与无障碍属性核验 ===`（提交空昵称 + 非整数目标 + 两次密码不一致，打印全部中文错误、确认 `aria-invalid="true"` 与 `aria-describedby` 精准指向 `role="alert"` 错误节点）
  - `=== 实验 3：修正输入后一次通过并输出强类型数据 ===`（打印经 Zod 验证后的强类型对象，含 `typeof weeklyGoal === "number"`）
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（编译期字段名防呆）**：在 `RhfZodRegisterForm` 中故意把 `register("confirmPassword")` 拼错为 `register("confirmPwd")`，运行 `pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run typecheck`，预期触发 **`TS2345`**（`"confirmPwd"` 无法赋给 `Path<RegisterFormValues>`）→ 领悟 `z.infer` + `useForm<T>` 将表单字段名锁死在单一真相源上，拼错即拦截。
  - **实验 B（运行时跨字段联动防线）**：临时注释掉 `registerSchema` 中的 `.superRefine(...)` 整段跨字段校验，运行 `pnpm --filter @ts-expert/demo-l16-d01-rhf-zod-linked-validation run start`，观察实验 2 中“密码 `Secret123` vs 确认密码 `Other999`”不再触发确认密码错误（修正其余字段后甚至能以不一致密码成功提交）→ 领悟单字段校验管不了跨字段业务不变量，必须用 `.superRefine` 显式守护。

### Demo 2：`demos/L16-D02-dynamic-field-array/`
- **包名**：`@ts-expert/demo-l16-d02-dynamic-field-array`
- **单一教学目标**：聚焦 `useFieldArray` 动态字段数组（增删提醒时段 `{ time: string }[]`），同时证明两件事：① 用 `key={index}` 删除首行时，非受控输入框 DOM 值与 RHF 数据发生肉眼可见的错位，而用 `key={field.id}` 100% 精准对齐；② 利用 Zod `.superRefine` 对动态数组执行跨项去重校验并将错误精准标到重复的那一行。
- **剥离的噪音与预计规模**：剥离一切非数组字段与样式，仅保留一个参数化的 `ReminderArrayForm`（接受 `keyStrategy: "fieldId" | "index"` 用于正反对比），核心源码 `src/index.tsx` 预计 **110–118 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L16`
- **预期输出结构**：
  - `=== 实验 1：反例 key={index} — 删除第 0 行后出现 DOM 错位 ===`（初始 2 行并追加第 3 行后修改各自输入，删除第 0 行，打印界面 DOM 真实显示的值与预期剩余行对比，直观暴露 `key={index}` 的非受控状态错乱/残留）
  - `=== 实验 2：正解 key={field.id} — 删除第 0 行后剩余行严丝合缝 ===`（同样步骤，删除第 0 行后剩余 DOM 输入框值与业务状态完全一致）
  - `=== 实验 3：动态数组跨项查重校验与合法提交 ===`（填入两个相同的 `"08:00"` 提交被 `.superRefine` 精准拦截到第 2 行报错；修正为 `"20:30"` 后提交成功并打印强类型数组）
- **动手改错实验（Break-It Lab）设计（2 组）**：
  - **实验 A（编译期数组项契约防呆）**：在 `append({ time: "21:00" })` 处故意漏写 `time` 或写错键名（如 `append({ hour: "21:00" })`），运行 `typecheck`，预期触发 **`TS2353`** / **`TS2345`** → 领悟 `useFieldArray` 自动继承了 `control` 的强类型数组元素契约。
  - **实验 B（运行时最小/最大条数与查重边界）**：临时把 `reminderListSchema` 中的重复时间检查注释掉（或去掉 `.max(3)` 上限检查），重跑 `start` 观察重复时段 `"08:00"` 被错误放行提交 → 领悟动态数组不仅要校验单行格式，更要校验集合级约束（条数上下限 + 跨行唯一性）。

---

## 6. 实战项目增量规划（`projects/p2-habit-dashboard-web/`）

- **目标项目**：`projects/p2-habit-dashboard-web/`
- **依赖新增**（均严格对齐 `project-spec.md` 第 4.2 节锁定技术栈，并复用 `P1` 已锁定的 `zod@^3.24.2`）：
  - `react-hook-form`（`^7.x`）
  - `@hookform/resolvers`（兼容 `zod@^3.24.2` 的稳定版）
  - `zod`（`^3.24.2`，与 `P1` 统一主次版本）
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p2-habit-dashboard-web/package.json` — 新增 `react-hook-form`、`@hookform/resolvers`、`zod` 依赖
  - `[修改]` `projects/p2-habit-dashboard-web/src/types/habit.ts` — 扩展 `HabitFrequency = "daily" | "weekdays" | "custom"`、`HABIT_FREQUENCY_LABELS` 字典，在 `HabitItem` 上向后兼容地新增可选只读字段 `readonly frequency?: HabitFrequency` 与 `readonly reminderTimes?: readonly string[]`，并提供纯函数辅助器 `resolveHabitFrequency` / `resolveHabitReminderTimes`
  - `[新增]` `projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.ts` — 表单单一真相源 Zod Schema（`habitFormSchema`、`HabitFormValues`、`habitItemToFormValues`、`formValuesToHabitPayload`）：校验标题（去空白 2–40 字）、说明（≤120 字）、分类、频率、每周目标天数（`1–7` 整数 + 跨字段联动：`daily` 必须为 `7` 天、`weekdays` 不得超过 `5` 天）、动态提醒时段数组（`{ time: string }[]`，0–3 条、24 小时制 `HH:MM` 格式 + `.superRefine` 禁止重复时段）
  - `[新增]` `projects/p2-habit-dashboard-web/src/schemas/habit-form-schema.test.ts` — 针对 `habitFormSchema` 全部分支与边界（空白标题、`NaN`/小数/越界天数、`daily`/`weekdays` 跨字段联动、非法时间格式、重复提醒时段、超 3 条上限、合法转换）的纯单元测试
  - `[修改]` `projects/p2-habit-dashboard-web/src/state/habit-reducer.ts` — 在 `HabitBoardAction` 可辨识联合中新增 `CREATE_HABIT` 与 `UPDATE_HABIT` 两个强类型动作（保留 `assertNever` 穷尽检查），支持不可变新增习惯与编辑已有习惯（编辑时保留打卡连胜/完成态/暂停态不丢失）
  - `[修改]` `projects/p2-habit-dashboard-web/src/state/habit-reducer.test.ts` — 补充 `CREATE_HABIT` 与 `UPDATE_HABIT`（含不存在 ID 返回原引用 Bailout）单测
  - `[修改]` `projects/p2-habit-dashboard-web/src/state/habit-storage-guard.ts` — 升级 `isHabitItem` 守卫：当 `frequency` 或 `reminderTimes` 存在时严格校验其合法枚举与 `HH:MM` 字符串数组（防脏存档绕过），省略时保持对 `L14`/`L15` 旧版 `localStorage` 存档的向后兼容
  - `[修改]` `projects/p2-habit-dashboard-web/src/data/mock-habits.ts` — 为 `INITIAL_HABITS` 补齐清晰的默认 `frequency` 与 `reminderTimes`，更新快照信息展示体验
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/HabitFormModal.tsx` — 复用 `L15` `Modal` 原语打造的“新建 / 编辑习惯”复杂配置表单组件（`useForm` + `zodResolver` + `useFieldArray` + `useWatch` 频率联动 + 完整 a11y 属性 + 弹窗重新打开/切换模式时 `reset` 同步初始值）
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/HabitFormModal.test.tsx` — 覆盖新建校验拦截、跨字段联动报错、动态增删提醒时段与重复时段报错、编辑模式回填与提交保存的组件级测试
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 阶段副标题更新至 `L16`
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/HabitCard.tsx` — 展示频率/提醒标签，新增可选 `onEdit?: (habitId: string) => void` 编辑按钮
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` — 用可辨识联合管理 `formModal` 状态（`closed` / `create` / `edit`），接入“+ 新建习惯”入口（含空列表引导入口）、卡片/表格/详情弹窗中的“编辑”入口，同步在 `HabitFormModal` 打开期间通过 `disableShortcuts` 暂停筛选栏 `/` 与 `Esc` 快捷键防冲突，并在详情弹窗展示频率与提醒时段
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — 保留 `L12–L15` 全部回归测试，新增 `L16` 端到端交互集成测试（点“新建习惯”填表提交后看板新增卡片且统计指标实时刷新、点击“编辑”修改频率与提醒时段并同步持久化至 `localStorage`、表单弹窗打开时按 `/` 与 `Esc` 不误触筛选栏）
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 同步更新目录结构、表单架构说明与 Phase 2 演进记录
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L16` → 2 个 Demo 包全部通过结构检查、`any` 扫描、`typecheck` 与 `start`
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` → 0 报错
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` → 8 套测试文件全部通过（原有 39 条全绿 + 新增 Schema/Reducer/FormModal/App 集成测试）
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` → Vite 6 生产构建成功
  - `pnpm run verify:all` → 全仓所有 Demo 与项目零回归通过

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已逐条对照 `docs/glossary.md`（当前累计 235 项，覆盖至 `L15`）：以下术语此前尚未系统登记，须在 `L16` 正文首次出现处给出人话解释并同步追加至 `docs/glossary.md`：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 非受控表单与受控表单（Uncontrolled Form vs Controlled Form） | 第 3.1 节 | 受控表单由 React `useState` 逐字接管每次输入并触发重渲染；非受控表单让浏览器原生 DOM 自己保存输入值，仅在需要或提交时通过 `ref` 读取 |
| React Hook Form（RHF）与 `useForm` | 第 3.2 节 | 基于非受控 `ref` 订阅机制的 React 主流企业级表单库；`useForm<T>()` 是初始化表单状态机、注册函数与提交流程的核心 Hook |
| 字段注册、提交流程包装器与表单状态（`register` / `handleSubmit` / `formState` / `reset`） | 第 3.2 节 | `register("name")` 把 DOM 输入框挂接到 RHF；`handleSubmit(onValid)` 拦截原生提交并仅在校验全绿时调用业务回调；`formState` 暴露 `errors`/`isDirty`/`isSubmitting`；`reset` 批量重置表单默认值 |
| 校验解析器与 `zodResolver`（Validation Resolver / `@hookform/resolvers/zod`） | 第 3.2 节 | 衔接 React Hook Form 与外部校验库（如 Zod）的适配桥梁，把 Zod 产出的校验错误自动映射回每个字段的 `formState.errors` |
| 字段路径类型（`Path<T>` / `FieldValues`） | 第 3.2 节 | React Hook Form 内置的泛型约束，将 `register`/`errors` 允许填写的字段名锁死在表单数据类型 `T` 的合法键路径白名单内，防止拼错字段名 |
| 跨字段联动校验与错误挂载路径（Cross-Field Validation / `path`） | 第 3.2 节 | 同时比较多个字段是否满足业务约束（如确认密码与密码一致、频率与目标天数匹配），并通过 `ctx.addIssue({ path: [...] })` 将报错精准挂到具体字段上 |
| 数字值转换选项与输入/输出类型（`valueAsNumber` / `z.input` / `z.output` / `z.coerce`） | 第 3.3 节 | `register(name, { valueAsNumber: true })` 在采集阶段把数字输入框文本转为数字（空白转 `NaN`）；`z.input` 是进入 Schema 前的原始类型，`z.output`（即 `z.infer`）是校验转换后的最终类型 |
| 局部字段监听与受控桥接（`watch` / `useWatch` / `setValue` / `Controller`） | 第 3.3 节 | `useWatch` 仅订阅指定字段变化以实现局部联动不牵连整表；`setValue` 以代码方式联动改写字段值；`Controller` 用于桥接不暴露原生 `ref` 的自定义受控组件 |
| 动态字段数组（`useFieldArray` / `fields` / `append` / `remove` / `field.id`） | 第 3.4 节 | 专管表单中可动态增删列表项的 RHF Hook，要求数组项为对象并自动注入稳定唯一键 `field.id`，严禁用数组下标 `index` 充当渲染 `key` |
| 表单无障碍与原生校验接管（Form Accessibility / a11y / `noValidate` / `aria-invalid` / `aria-describedby` / `<fieldset>` / `<legend>` / `<textarea>` / `<form>`） | 第 3.5 节 | `<form noValidate>` 关闭样式不可控的浏览器原生气泡交由 Zod 统一校验；`aria-invalid` 标记报错字段、`aria-describedby` 将输入框与 `role="alert"` 错误文本连线；`<fieldset>`/`<legend>` 分组说明动态区块；`<textarea>` 为多行文本输入框 |
| 表单提交模式与校验时机（Validation Mode：`onSubmit` / `onBlur` / `onChange` / `reValidateMode`） | 第 5 节 | 控制表单何时触发首次校验（如首次提交 `onSubmit` 避免用户刚敲 1 个字就满屏红字）以及出错后何时实时重验（默认 `onChange` 改对即消红）的策略开关 |
| DOM 值与事件测试辅助工具（`HTMLTextAreaElement` / `HTMLFormElement` / `requestSubmit` / `Event` / `crypto.randomUUID`） | 第 4 / 6 节 | 多行文本与表单 DOM 元素类型；`form.requestSubmit()` 按真实点击提交按钮路径触发表单提交事件（区别于跳过监听的 `form.submit()`）；浏览器标准 `crypto.randomUUID()` 生成唯一业务 ID |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张核心 Mermaid 图）**：
  1. **图解 1（`flowchart LR`）**：受控 `useState` 表单（每次击键都回流整棵组件树重渲染） vs React Hook Form 非受控架构（DOM 托管输入 + `ref` 订阅 + `zodResolver` 仅在校验状态变化时精准更新错误区）双轨对比图。
  2. **图解 2（`sequenceDiagram` 或 `flowchart TD`）**：`handleSubmit` 点击提交后的完整生命周期流水线（阻止默认页面刷新 → 采集 `ref` 原始值与 `valueAsNumber` 转换 → 送入 `zodResolver` 单字段与 `.superRefine` 跨字段校验 → 失败分支回填 `formState.errors` 与 `aria-invalid` / 成功分支交付强类型 `data` 给业务回调）。
- **高频报错 FAQ 预判（4 条）**：
  1. `<input type="number">` 填了合法数字 `5`，提交却报 `Expected number, received string`（或清空后冒出英文 `Expected number, received nan`）怎么办？
  2. 明明写了 `zodResolver`，点击提交按钮却弹出浏览器原生英文小气泡，或直接刷新了整个网页？
  3. 用 `useFieldArray` 绑定 `string[]` 时 TypeScript 报红，或删除第一行提醒时段后输入框内容全部错位？
  4. 复用同一个 `HabitFormModal` 先点“编辑习惯 A”再点“新建习惯”，弹窗里竟然残留着习惯 A 的旧内容（忘了在弹窗打开/目标变更时调用 `reset()`）？
- **阶梯式自测考点**：
  - **基础概念题（2 题）**：① 判断复杂后台多字段表单中，哪些场景适合非受控 RHF、哪些局部联动应使用 `useWatch` 而非顶层 `watch()`；② 辨析 `form.noValidate`、`aria-invalid`、`aria-describedby` 与后端二次校验的职责边界。
  - **排错/读代码题（2 题）**：① 揪出一段 RHF + Zod 代码中的 3 个经典 Bug（漏 `valueAsNumber: true`、把 `key={index}` 写进 `useFieldArray`、在 `<input>` 上同时写 `value` 覆盖 `register`）；② 诊断一段缺少 `.superRefine` 路径定位且忘写 `reset()` 的编辑表单代码。
  - **动手拓展题（1 题）**：为 `HabitFormModal` 增加一项真实的跨字段业务规则（例如新增“每日目标次数 `dailyTargetCount`”或“允许在自定义模式下给提醒时段添加备注标签并限制总长度”），写出对应 Zod Schema 扩展与至少 2 条覆盖正反边界的 Vitest 单测。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期：先写 Zod Schema 契约，再审表单安全与性能）：
  - 绿灯用法：自己先手写完业务规则清单与 Zod Schema（含 `.superRefine` 联动不变量），再让 AI 辅助补全无障碍表单样板与边界测试用例，最后用 5 点审查 Prompt 逐行核查 AI 是否退化成满屏 `useState`、漏写 `noValidate`、`key={index}`、`z.any()` 或 `as` 强转。
  - 红灯禁令：禁止让 AI 一把梭生成没有 Zod 校验的裸表单、禁止接受 `register(...) as any` 或用 `useEffect` 手动同步表单错误状态的反模式。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（已设计 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
