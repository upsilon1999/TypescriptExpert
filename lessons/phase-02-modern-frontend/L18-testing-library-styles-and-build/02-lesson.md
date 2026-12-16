# `L18`：前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收）

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构`（Phase 2 收官 & P2 正式结项验收） | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L10](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L11](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)、[L12](../L12-browser-and-react-first-principles/02-lesson.md)、[L16](../L16-complex-forms-rhf-and-zod/02-lesson.md)、[L17](../L17-routing-and-server-state/02-lesson.md) | **关联 Demo**：`demos/L18-D01-testing-library-user-behavior`、`demos/L18-D02-vite-env-and-tailwind-guard` | **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **用人话讲清面向用户行为的测试哲学**：说清为什么组件测试要按真实用户的视角（`getByRole` / `getByLabelText` + `userEvent`）验证交互，而不是绑定易碎的 CSS 类名或组件内部状态名；
- [ ] **熟练驾驭 Testing Library 三大查询家族与异步断言**：精准区分 `getBy*`、`queryBy*`、`findBy*` 与 `waitFor`，编写零 `sleep`、覆盖成功与 500 故障回滚的稳健组件测试；
- [ ] **避开 Tailwind CSS 静态类名扫描与样式失控陷阱**：能用 `@theme` 设计令牌、`@layer base` 焦点可见环和静态 `Record<Tone, string>` 映射表杜绝动态拼接类名在生产构建中神秘消失；
- [ ] **守住 Vite 环境变量安全红线与生产分包规范**：分清 `VITE_` 公开配置与严禁泄露给浏览器的后端密钥，用 Zod 校验 `import.meta.env`，并用 `React.lazy` + `manualChunks` 审视生产打包体积；
- [ ] **独立完成实战项目 P2（HabitFlow）正式结项验收**：升级 `/insights` 无障碍交互式 SVG 数据图表页，补全核心打卡流程 Testing Library 组件测试，并让 `typecheck`、`test` 与 `vite build` 全部通过。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与前序 `L17` / `P2` 状态正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

假设经过 `L12`–`L17` 的努力，你终于写好了功能完备的 `HabitFlow` 习惯追踪面板，准备打包上线给全公司同事使用。就在上线前一周，你连踩了 3 个中大型前端团队几乎每周都会上演的真实惨案：

1. **惨案一（脆弱测试拖垮迭代）**：测试里写满了 `container.querySelector(".bg-indigo-600")` 和硬编码 `await sleep(20)`。设计师只是把按钮颜色从紫色改成了蓝色，或者你把 `/insights` 页面改成按需懒加载，**核心功能明明毫发无损，测试却瞬间全线飘红**；更糟糕的是，一位同事不小心把 `<button>` 改成了不可键盘聚焦的 `<div onClick>`，靠类名找元素的旧测试居然还亮着刺眼的假绿灯！
2. **惨案二（上线后样式神秘蒸发）**：你在开发时为了图省事，给徽章写了 ``className={`bg-${tone}-500`}``。本地凑巧碰上别处写过同类颜色似乎没问题，一打包上线，警告色徽章突然变成了透明隐形文字，排查两小时才发现生成的 CSS 文件里压根没这条样式。
3. **惨案三（前端打包泄露密钥 + 巨型单包卡死首屏）**：同事在 `.env` 里随手给测试密钥加上了 `VITE_` 前缀，结果上线后被用户按 `F12` 在浏览器 JS 源码里一眼看光；同时因为所有图表、路由和第三方库全挤在一个主包里，用户只看首页也要下载整包代码，并且改一行文案就让浏览器把 React 缓存全量作废重下。

写得出功能只是前端工程的前半场；**让代码敢重构、样式不丢包、配置不泄密、构建可验收**，才是把“玩具页面”变成“企业级前端交付物”的最后一道质量防线。今天我们就逐一筑牢这 4 道防线，并为 **实战项目 P2** 正式结项验收！

---

## 3. 核心概念精讲

### 3.1 面向用户行为的组件测试：React Testing Library 与查询优先级

> **新术语解释**：
> - **React Testing Library（简称 RTL）与实现细节（Implementation Details）** —— RTL 是 React 官方生态最主流的组件测试库，它的核心格言只有一句话：“**你的测试越接近真实用户使用软件的方式，它给你的信心就越高**”。所谓**实现细节**，是指普通用户根本看不见、也不关心的内部写法（例如内部变量叫 `count` 还是 `total`、用的是 `useState` 还是 `useReducer`、样式类名叫 `.btn-primary` 还是 `bg-indigo-600`）。
> - **`screen` 与查询方法三大家族（`getBy*` / `queryBy*` / `findBy*`，以及查找多个元素的 `AllBy*`）** —— `screen` 代表当前渲染出来的整张测试页面；在它上面找元素按时机分为三大家族：`getBy*` 同步查找（找不到立刻报错）、`queryBy*` 同步查找（找不到安静返回 `null`，专用于断言“元素不在屏幕上”）、`findBy*` 异步等待查找（返回 `Promise`，会在超时前持续等元素出现，彻底取代硬编码 `sleep`）。
> - **查询优先级（Query Priority）、无障碍名称（Accessible Name）与局部范围（`within`）** —— RTL 建议按“真实用户识别界面的方式”由高到低查找元素：首选按交互角色与屏幕可读名字找（`getByRole("button", { name: "今日打卡" })`），其中 `name` 是按钮文字或 `aria-label` 计算出的**无障碍名称**（不是 HTML 的 `name="..."` 属性！）；其次按表单标签找（`getByLabelText("习惯名称")`）；再其次按可见文案找（`getByText`）；只有在实在没有语义时才降级用 `getByTestId`（对应专门贴在元素上的测试专用属性 `data-testid="..."`）。当页面上有好几张卡片都有“今日打卡”按钮时，用 `within(card)` 可以把查找范围精准缩小到这一张卡片内部。
> - **用户事件模拟器（`userEvent` / `userEvent.setup()`）与底层事件派发（`fireEvent`）** —— `userEvent` 是配套的真实交互模拟库，先调用 `const user = userEvent.setup()` 创建一位“虚拟用户”，再执行 `await user.type(...)`、`await user.clear(...)`、`await user.click(...)`，它会忠实模拟真实浏览器的聚焦、逐字按键、禁用态拦截（按钮 `disabled` 时点击无效）；而底层的 `fireEvent` 只是硬生生塞入单个 DOM 事件，连禁用输入框都能强行塞值，容易制造假绿灯，因此测试用户交互应首选 `userEvent`。
> - **DOM 语义断言匹配器（`@testing-library/jest-dom`）** —— 给 Vitest `expect()` 扩展人话 DOM 断言的插件包，例如 `toBeInTheDocument()`（存在于页面中）、`toBeDisabled()` / `toBeEnabled()`（禁用/可用）、`toHaveTextContent(...)`（包含文字）、`toHaveValue(...)`（输入框当前值）、`toHaveAttribute(...)`（属性等于指定值）。

**生活化类比（神秘顾客 vs 拆炉查焊点）**：
请一位**神秘顾客**验收餐厅，顾客只管看菜单（`getByRole` / `getByLabelText`）、点菜（`userEvent.click`）、尝口味和核对账单（`expect(...).toHaveTextContent`）。只要菜品上桌色香味俱全，后厨今天把铁锅换成了不锈钢锅（重构内部实现），神秘顾客照样打满分；可一旦菜单上标错了价、或者大门锁死了（无障碍损坏、按钮点不了），神秘顾客立刻拉警报！

> **类比边界提醒**：神秘顾客（RTL 组件测试）验收的是“端上桌的整套交互体验”，但它不能替代后厨的食材质检——像复杂日期计算、纯函数 Reducer、Zod Schema 规则这些无界面算法，我们依然要保留 `L11` 学过的纯单元测试，两者各司其职、绝不互相取代。

面对 RTL 琳琅满目的查询方法，新手只需要记住下面这张**两步决策树**：

```mermaid
flowchart TD
  S["我要在测试里查一个元素"] --> T{"步骤 1：元素此刻的时机是什么？"}
  T -- "此刻必须已在屏幕上" --> G["选 getBy* / getAllBy*<br/>（找不到立刻报错）"]
  T -- "我要断言它已消失/不存在" --> Q["选 queryBy* / queryAllBy*<br/>（找不到返回 null，配 .not.toBeInTheDocument）"]
  T -- "要等异步请求或懒加载后才出现" --> F["选 await findBy* / findAllBy*<br/>（自动轮询等待，彻底告别 sleep）"]

  G --> P
  Q --> P
  F --> P

  P{"步骤 2：按什么特征找？（查询优先级从高到低）"}
  P --> P1["1. *ByRole（按钮/链接/标题/弹窗/告警 + 无障碍 name）"]
  P1 --> P2["2. *ByLabelText（绑定了 htmlFor 的表单输入框）"]
  P2 --> P3["3. *ByText（普通可见段落/徽章文字）"]
  P3 --> P4["4. *ByTestId（无语义兜底，严禁滥用）"]
```

### 3.2 异步测试防脆弱、清理隔离与接口 Mock 策略

> **新术语解释**：
> - **异步等待（`waitFor`）、测试清场（`cleanup`）与脆弱测试（Flaky Test）** —— `waitFor(() => expect(...))` 会在短时间内自动反复执行你的断言直到成功或超时（`findBy*` 底层就是 `waitFor` + `getBy*` 的语法糖）；`cleanup()` 负责在每条测试用例结束后自动卸载挂载在 `document.body` 上的组件树，防止上一条测试的残留按钮污染下一条测试；像硬写 `await sleep(20)` 那样在快电脑上能过、换台慢电脑或重构懒加载就随机报错的测试，在工程里叫**脆弱测试（Flaky Test）**。
> - **测试替身（Test Double）、监听桩（`vi.spyOn`）与接口拦截库（MSW — Mock Service Worker）** —— 在测试里用来替换真实网络或数据库的假实现统称**测试替身**；Vitest 的 `vi.spyOn(obj, "method")` 可在原对象方法上挂接监听器，核查调用次数与入参。此外，如果项目组件直接调用原生 `fetch("/api/...")` 或第三方网络请求库而没有抽离 `Repository` 接口层，企业常用 **MSW（Mock Service Worker）** 在网络边界统一拦截 HTTP 请求并返回模拟 JSON，两种方案的对比如下：

| 维度 | 依赖注入测试替身（如 P2 的 `HabitRepository`） | 网络层拦截（MSW — Mock Service Worker） |
| :--- | :--- | :--- |
| **适用场景** | 像 P2 这样已经抽离了 `HabitRepository` 异步接口层的架构 | 组件或前端请求模块内部直接发起真实 `fetch` 等 HTTP 网络请求 |
| **优点** | 零网络栈启动开销、毫秒级执行、TypeScript 编译期强制核对替身方法签名与参数类型 | 贴近真实 HTTP 状态码与请求头（将在 `L19` 详解）的序列化流程，甚至可在浏览器开发模式复用 Mock |
| **核心共同原则** | **严禁 Mock 组件内部的 `useState` 或子组件实现**；只在最外层的“数据边界”替换替身，确保整条 UI + Router + TanStack Query 链路真实运行 | 同左 |

> **为什么 P2 刚才的真实踩坑恰好证明了 `sleep` 的脆弱性？**
> 在本课准备把 P2 的 `/insights` 升级成 `React.lazy` 路由懒加载时，`L17` 旧测试 `App.test.tsx` 里原本有一行 `await flushAsync(20)`（硬等 20ms）。结果首次动态加载模块花了约 30ms，旧测试立刻因为差了 10 毫秒而报错！把那一行换成 `await waitFor(...)` 后，测试立刻稳如磐石——不管电脑快慢，模块一加载完立刻通过，既不白等也不误报。

### 3.3 Tailwind CSS v4 样式工程规范：设计令牌与静态扫描红线

> **新术语解释**：
> - **设计令牌（Design Token）、Tailwind `@theme` 与 CSS 自定义属性（CSS Custom Property，`--*`）** —— 把整个产品共用的品牌主色、背景色、圆角等视觉变量起好语义名字（如 `--color-brand-primary: #4f46e5`）集中管理，这些统一命名的视觉变量就是**设计令牌**（底层语法是浏览器原生的 `--xxx` CSS 自定义属性）。在 Tailwind CSS v4 中，只需在 `src/index.css` 里写一个 `@theme { ... }` 块，Tailwind 就会自动把这些令牌同时注册为工具类（如 `bg-brand-primary`）与原生 CSS 变量。
> - **基础样式层（`@layer base`）与键盘焦点可见环（`:focus-visible`）** —— `@layer base` 用于在 Tailwind 中安全定制全局基础样式而不覆盖工具类优先级；`:focus-visible` 是浏览器提供的智能伪类，**只在用户用键盘 `Tab` 导航时显示高亮焦点外框**，普通鼠标点击不会出现丑陋黑框，一举兼顾视觉清爽与无障碍体验。
> - **静态类名扫描（Static Class Scanning）** —— Tailwind 构建时**不会运行你的 JavaScript/TypeScript 代码**，而是像扫描纯文本一样在源码文件中搜索完整的工具类单词（例如 `bg-emerald-500`），只把扫描到的类名真正打包进最终 CSS 文件里。

**生活化类比（印刷厂按原稿单词铸字模）**：
把 Tailwind 打包器想象成一家**只按你书稿里完整印出来的单词来铸造铅字模**的印刷厂：
- 如果你写静态映射表 `const BADGE_STYLES = { success: "bg-emerald-500" }`，印刷厂一眼就能在书稿里扫到完整单词 `bg-emerald-500`，乖乖把它印进生产 CSS；
- 如果你偷懒写动态字符串拼接 ``className={`bg-${tone}-500`}``，书稿里只有残缺碎片 `bg-` 和 `-500`，印刷厂压根不知道运行期 `tone` 会变成什么，于是根本不会生成 `bg-emerald-500` 这条样式，页面上线直接“透明隐形”！

> **类比边界提醒**：Tailwind 扫描的是整个源码文件的纯文本词元（Token），并不要求类名一定要直接写在 JSX `className="..."` 字面量里；只要在任何被扫描的 `.ts`/`.tsx` 文件中用完整字符串字面量声明（例如 `Readonly<Record<BadgeTone, string>>`），扫描器就能 100% 精准识别，同时还能顺带获得 TypeScript 编译期穷尽检查红利！

### 3.4 Vite 环境变量安全红线与生产分包构建规范

> **新术语解释**：
> - **Vite 环境变量（`import.meta.env`）、`VITE_` 前缀、`.env` / `.env.local` 与类型声明文件（`vite-env.d.ts` / `ImportMetaEnv`）** —— `.env`（以及不提交到 Git 的本机私密覆盖文件 `.env.local`）是存放项目环境配置键值对的文本文件。出于安全隔离，Vite **默认只把 `VITE_` 开头的变量**注入浏览器端的 `import.meta.env` 对象；任何不带 `VITE_` 前缀的变量（如 `DATABASE_URL`、`JWT_SECRET`）都会被挡在浏览器之外。在 `src/vite-env.d.ts` 中写 `/// <reference types="vite/client" />`（TS 三斜杠类型引用指令）并扩展 `interface ImportMetaEnv`，即可让编辑器拥有智能提示；但切记：**`ImportMetaEnv` 只是编译期提示，仍必须配合 Zod 做启动期运行时校验**，防患于未然。
> - **代码分割（Code Splitting）、路由懒加载（`React.lazy` + `<Suspense>`）、分块（Chunk）、Rollup、`manualChunks`、Gzip 与体积预算（Bundle Budget）** —— **Rollup** 是 Vite 生产构建底层使用的打包引擎。如果把全部业务页面和第三方库揉进同一个大文件，首屏加载极慢且一改业务代码就破坏整包缓存。**代码分割**就是把大包拆成多个按需加载的小块（**Chunk**）：
>   1. 用 `React.lazy(() => import("./pages/InsightsPage"))` 配合 `<Suspense fallback={...}>` 把非首屏页面（如数据图表页）拆成独立懒加载块，用户点进该路由时才下载；
>   2. 在 `vite.config.ts` 中配置 `build.rollupOptions.output.manualChunks`（以及 `chunkSizeWarningLimit` 告警阈值），把长期不变的底层大库（如 React 家族 `react-vendor`、数据/表单库 `data-vendor`）拆出来独立长期缓存；
>   3. 审视体积时不仅看原始大小，更要盯住服务器压缩传输后的 **Gzip** 大小，并为首屏关键资源设立明确的**体积预算（Bundle Budget）**红线。

**生活化类比（商场橱窗海报 vs 后台保险柜）**：
浏览器里运行的 JS 打包产物就像**贴在商场透明玻璃橱窗外的宣传海报**——凡是你在配置里加了 `VITE_` 前缀的内容，等于签字同意印刷厂把它明文印在海报上供全球路人围观（只适合放应用标题、公开后端 API 地址、公开功能开关）。而数据库密码、短信平台私钥、支付签名密钥必须锁在**商场背后的保险柜（Phase 3 后端服务器）**里，绝对禁止加 `VITE_` 印上前端海报！

> **类比边界提醒**：Vite 拒绝把非 `VITE_` 变量注入浏览器，只能防止“无意打包泄露”，并不意味着前端仓库里就可以把真实后端密钥提交进 Git；所有真实后端秘钥都应该只在后端运行环境中配置并通过后端接口代理访问（将在 `L20` / `L23` 展开）。

```mermaid
flowchart LR
  ENV[".env / 环境变量<br/>VITE_APP_TITLE + DATABASE_URL"] --> FILTER["1. VITE_ 白名单过滤<br/>自动剥离非 VITE_ 机密"]
  FILTER --> ZOD["2. Zod 启动校验<br/>parseClientEnv() 拦截缺值/非法值"]

  SRC["TSX 源码与 CSS<br/>@theme + Record 静态映射 + React.lazy"] --> TW["3. Tailwind 静态扫描<br/>按完整类名生成精简 CSS"]
  SRC --> ROLLUP["4. Vite / Rollup 分包<br/>manualChunks + 路由懒加载"]

  ZOD --> DIST["dist/ 生产交付产物<br/>react-vendor + data-vendor<br/>+ index + lazy InsightsPage"]
  TW --> DIST
  ROLLUP --> DIST
```

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务代码干扰，我们把本课最核心的两大质量防线拆成了 2 个最小化独立 Demo：一个专攻 Testing Library 面向用户行为的组件测试，一个专攻 Vite 环境变量安全 + Tailwind 静态扫描 + 分包预算体检。

### 4.1 Demo 1：Testing Library 面向用户行为组件测试实验室

- **所在目录**：`demos/L18-D01-testing-library-user-behavior/`
- **本 Demo 只讲透一件事**：剥离路由、样式与复杂状态，仅用 1 个极简习惯打卡表单演练 **Testing Library 语义查询优先级（`getByRole` / `getByLabelText` / `queryByRole` / `findByRole`）+ `userEvent` 真实交互 + 异步接口 Mock 成败闭环（零 `sleep`）**。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run typecheck
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test
pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run start
```

**预期输出（你的终端应看到完全一致的结果）：**

运行 `test` 时（耗时数字会因机器性能略有不同）：

```text
 ✓ src/check-in-form.test.tsx (3 tests)

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

运行 `start` 时：

```text
=== L18-D01：Testing Library 查询优先级与三大家族速查 ===
查询优先级（从高到低）：getByRole > getByLabelText > getByText > getByTestId
- getBy* | 同步 | 找不到时：立即抛错 | 场景：断言元素此刻必在屏幕上
- queryBy* | 同步 | 找不到时：返回 null | 场景：配合 .not.toBeInTheDocument() 断言不存在
- findBy* | 异步 Promise | 找不到时：超时抛错 | 场景：等待异步请求完成后元素出现（取代 sleep）
提示：本 Demo 的 3 条完整用户行为组件测试位于 src/check-in-form.test.tsx，执行 test 脚本即可实测。
```

#### 第 2 步：逐段拆解代码（零跳步）

先看被测组件 `demos/L18-D01-testing-library-user-behavior/src/check-in-form.tsx`（共 87 行，完整源码）：

```tsx
// demos/L18-D01-testing-library-user-behavior/src/check-in-form.tsx
import { useState, type FormEvent } from "react";

export interface QuickCheckInPayload {
  readonly title: string;
  readonly minutes: number;
}

export interface QuickCheckInFormProps {
  readonly onSubmitCheckIn: (payload: QuickCheckInPayload) => Promise<void>;
}

/**
 * 极简习惯打卡表单（剥离路由、样式与复杂状态，专供 Testing Library 用户行为测试演练）：
 * 严格使用 <label htmlFor>、原生 <button>、role="alert" 与 role="status" 表达无障碍语义。
 */
export function QuickCheckInForm({ onSubmitCheckIn }: QuickCheckInFormProps) {
  const [title, setTitle] = useState("");
  const [minutesText, setMinutesText] = useState("25");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const parsedMinutes = Number(minutesText);

    if (trimmedTitle.length === 0) {
      setStatusMessage(null);
      setErrorMessage("请填写习惯名称（至少 1 个字）");
      return;
    }
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 1 || parsedMinutes > 180) {
      setStatusMessage(null);
      setErrorMessage("专注分钟数必须为 1 到 180 的整数");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await onSubmitCheckIn({ title: trimmedTitle, minutes: parsedMinutes });
      setTitle("");
      setStatusMessage(`已记录打卡：${trimmedTitle}（${parsedMinutes} 分钟）`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setErrorMessage(`提交失败：${reason}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form aria-label="快速习惯打卡" noValidate onSubmit={(e) => void handleSubmit(e)}>
      <div>
        <label htmlFor="habit-title-input">习惯名称</label>
        <input
          id="habit-title-input"
          type="text"
          value={title}
          disabled={isSubmitting}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="habit-minutes-input">专注分钟</label>
        <input
          id="habit-minutes-input"
          type="number"
          value={minutesText}
          disabled={isSubmitting}
          onChange={(e) => setMinutesText(e.target.value)}
        />
      </div>

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "提交中..." : "提交打卡"}
      </button>

      {errorMessage !== null && <p role="alert">{errorMessage}</p>}
      {statusMessage !== null && <p role="status">{statusMessage}</p>}
    </form>
  );
}
```

- **第 23 行 `FormEvent<HTMLFormElement>`**：React 为 `<form onSubmit>` 提供的强类型表单提交事件，调用 `event.preventDefault()` 拦截浏览器默认整页提交刷新。
- **第 39–52 行**：异步提交期间置 `isSubmitting = true` 禁用按钮防双击重复提交；成功才清空标题，**失败时保留用户输入**并走 `finally` 恢复按钮可点击，让用户不必重打。
- **第 56–85 行**：所有交互元素都使用标准无障碍标签（`<label htmlFor>`、原生 `<button>`、第 83–84 行的 `role="alert"` 与 `role="status"`），这既服务屏幕阅读器，又让 Testing Library 测试完全不需要任何 CSS 类名或 `data-testid`。

再看核心测试文件 `demos/L18-D01-testing-library-user-behavior/src/check-in-form.test.tsx`（共 100 行，完整源码）：

```tsx
// demos/L18-D01-testing-library-user-behavior/src/check-in-form.test.tsx
// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickCheckInForm, type QuickCheckInPayload } from "./check-in-form.js";

function createDeferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
} {
  let resolveFn: () => void = () => undefined;
  let rejectFn: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return { promise, resolve: resolveFn, reject: rejectFn };
}

describe("L18-D01：面向用户行为的 Testing Library 组件测试实验室", () => {
  afterEach(() => {
    cleanup();
  });

  it("空标题直接提交时，应拦住异步请求并呈现无障碍错误提示（role=alert）", async () => {
    const user = userEvent.setup();
    const submitMock = vi.fn<(payload: QuickCheckInPayload) => Promise<void>>();

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "请填写习惯名称（至少 1 个字）",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(submitMock).not.toHaveBeenCalled();
  });

  it("用户输入合法内容并提交后，应在请求途中禁用按钮防重，完成后异步展示成功回执", async () => {
    const user = userEvent.setup();
    const deferred = createDeferred();
    const submitMock = vi
      .fn<(payload: QuickCheckInPayload) => Promise<void>>()
      .mockReturnValue(deferred.promise);

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.type(screen.getByLabelText("习惯名称"), "晨跑 30 分钟");
    const minutesInput = screen.getByLabelText("专注分钟");
    await user.clear(minutesInput);
    await user.type(minutesInput, "30");
    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    // 请求在途：按钮禁用且切换为“提交中...”，防止用户双击重复提交
    const loadingButton = screen.getByRole("button", { name: "提交中..." });
    expect(loadingButton).toBeDisabled();
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock).toHaveBeenCalledWith({
      title: "晨跑 30 分钟",
      minutes: 30,
    });

    // 模拟异步接口返回成功：用 findByRole 等待 UI 更新（零 sleep！）
    deferred.resolve();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "已记录打卡：晨跑 30 分钟（30 分钟）",
    );
    expect(screen.getByLabelText("习惯名称")).toHaveValue("");
    expect(screen.getByRole("button", { name: "提交打卡" })).toBeEnabled();
  });

  it("异步接口模拟 500 故障时应展示错误提示并保留输入内容，重试成功后告警消失", async () => {
    const user = userEvent.setup();
    const submitMock = vi
      .fn<(payload: QuickCheckInPayload) => Promise<void>>()
      .mockRejectedValueOnce(new Error("500 服务端暂时不可用"))
      .mockResolvedValueOnce(undefined);

    render(<QuickCheckInForm onSubmitCheckIn={submitMock} />);

    await user.type(screen.getByLabelText("习惯名称"), "精读 TS 文档");
    await user.click(screen.getByRole("button", { name: "提交打卡" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "提交失败：500 服务端暂时不可用",
    );
    // 保留用户输入，避免用户白打一遍
    expect(screen.getByLabelText("习惯名称")).toHaveValue("精读 TS 文档");

    // 点击重试后成功，告警被清除
    await user.click(screen.getByRole("button", { name: "提交打卡" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "已记录打卡：精读 TS 文档（25 分钟）",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
```

- **第 2–4 行**：引入 `@testing-library/jest-dom/vitest` 注册 DOM 语义断言；使用具名导入 `import { userEvent } from "@testing-library/user-event"` 完美兼容 `NodeNext` 与 `Bundler` 两种模块解析模式。
- **第 8–20 行 `createDeferred()`（延迟对象 Deferred）**：构造一个把 `{ promise, resolve, reject }` 控制手柄暴露给测试代码的工具——配合第 45–47 行的 `.mockReturnValue(deferred.promise)`（固定让模拟函数返回这个悬停中的 Promise），我们能 100% 确定性地暂停在“提交中...”状态检查 `expect(loadingButton).toBeDisabled()`，完全不需要靠 `setTimeout(50)` 猜时序。
- **第 78–80 行 `.mockRejectedValueOnce` 与 `.mockResolvedValueOnce`**：分别规定模拟异步函数“第 1 次调用时故意失败抛出 500 错、第 2 次重试调用时返回成功”，用来精准复现故障恢复闭环。
- **第 38 行 vs 第 68 行**：断言“成功提示此刻不存在”必须用 `queryByRole("status")`；断言“放行 Promise 后异步出现成功提示”必须用 `await screen.findByRole("status")`。

#### 第 3 步：动手改错实验（Break-It Lab）

> 光看绿灯容易以为一切理所当然。下面亲手把代码改坏两次，看看 Testing Library 如何同时替你守住**无障碍质量**与**异步时序**！

**实验 A：故意破坏 `<label>` 的 `htmlFor` 绑定**
1. 打开 `demos/L18-D01-testing-library-user-behavior/src/check-in-form.tsx`，找到第 `58` 行：
   `<label htmlFor="habit-title-input">习惯名称</label>`
2. 临时删掉 `htmlFor`，改成：
   `<label>习惯名称</label>`
3. 重新运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test
   ```
4. **你会看到的真实报错关键词**：
   ```text
   TestingLibraryElementError: Found a label with the text of: 习惯名称, however no form control was found associated to that label. Make sure you're using the "for" attribute or "aria-labelledby" attribute correctly.
   ```
5. **人话翻译与底层启示**：如果用 `querySelector("#habit-title-input")` 写测试，这种无障碍退化会被静默放过；而 `getByLabelText("习惯名称")` 模拟屏幕阅读器与用户点击标签自动聚焦的行为，**一眼揪出断连的表单控件**！
6. **实验收尾**：改回 `<label htmlFor="habit-title-input">习惯名称</label>`，重跑 `test` 确认恢复 3 条全绿。

**实验 B：故意把异步等待 `await screen.findByRole` 错写成同步 `screen.getByRole`**
1. 打开 `demos/L18-D01-testing-library-user-behavior/src/check-in-form.test.tsx`，找到第 `68` 行：
   `expect(await screen.findByRole("status")).toHaveTextContent(`
2. 临时改成同步查询：
   `expect(screen.getByRole("status")).toHaveTextContent(`
3. 重新运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test
   ```
4. **你会看到的真实报错关键词**：
   ```text
   TestingLibraryElementError: Unable to find an accessible element with the role "status"
   ...
     button:
     Name "提交中...":
     <button disabled="" type="submit" />
   ```
5. **人话翻译与底层启示**：`deferred.resolve()` 刚触发的一瞬间，React 组件的 `try/finally` 状态更新还在微任务队列排队，页面上按钮甚至还显示着 `"提交中..."`。同步 `getByRole` 当场扑空，而 `await findByRole` 会自动轮询等待 DOM 刷新完成，**零 `sleep` 就能彻底消灭时序竞态**。
6. **实验收尾**：改回 `expect(await screen.findByRole("status")).toHaveTextContent(`，重跑 `test` 确认恢复全绿。

---

### 4.2 Demo 2：Vite 环境变量边界与 Tailwind 静态扫描实验室

- **所在目录**：`demos/L18-D02-vite-env-and-tailwind-guard/`
- **本 Demo 只讲透一件事**：用纯 TypeScript 演示 **Vite `VITE_` 环境变量白名单 + Zod 启动校验**、**Tailwind CSS 静态类名扫描陷阱 vs `Record` 静态映射** 以及 **生产分包首屏体积预算检查**。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run typecheck
pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：Vite 环境变量安全边界与 Zod 启动校验 ===
合法配置解析结果: {"ok":true,"env":{"VITE_APP_TITLE":"HabitFlow 习惯追踪面板","VITE_API_BASE_URL":"https://api.habitflow.example/v1","VITE_DEFAULT_DELAY_MS":120},"strippedKeys":["DATABASE_URL","JWT_SECRET"]}
非法配置启动拦截: {"ok":false,"errors":["VITE_APP_TITLE: VITE_APP_TITLE 不能为空","VITE_API_BASE_URL: VITE_API_BASE_URL 必须是合法的 http/https 地址","VITE_DEFAULT_DELAY_MS: VITE_DEFAULT_DELAY_MS 必须是 0~5000 的整数毫秒"],"strippedKeys":[]}

=== 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 查表 ===
反例（动态拼串源码）可被 Tailwind 扫描生成的背景类: []
正例（Record 静态表）可被 Tailwind 扫描生成的背景类: ["bg-emerald-500","bg-amber-500","bg-slate-200"]

=== 实验 3：生产打包分包与首屏体积预算体检 ===
未拆包单主包 -> 首屏加载=235KB (预算<=180KB) | 懒加载=0KB | 判定=OVER_BUDGET
manualChunks + React.lazy 拆包 -> 首屏加载=134KB (预算<=180KB) | 懒加载=18KB | 判定=PASS
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L18-D02-vite-env-and-tailwind-guard/src/index.ts`（共 120 行，完整源码）：

```ts
// demos/L18-D02-vite-env-and-tailwind-guard/src/index.ts
import { z } from "zod";

// 实验 1：Vite 前端环境变量安全边界（VITE_ 白名单 + Zod 启动校验）
const CLIENT_ENV_SCHEMA = z.object({
  VITE_APP_TITLE: z.string().trim().min(1, "VITE_APP_TITLE 不能为空"),
  VITE_API_BASE_URL: z
    .string()
    .url("VITE_API_BASE_URL 必须是合法的 http/https 地址")
    .refine((raw) => {
      const protocol = new URL(raw).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "VITE_API_BASE_URL 必须是合法的 http/https 地址"),
  VITE_DEFAULT_DELAY_MS: z
    .string()
    .optional()
    .transform((raw) => (raw === undefined || raw.trim() === "" ? 80 : Number(raw)))
    .refine(
      (num) => Number.isInteger(num) && num >= 0 && num <= 5000,
      "VITE_DEFAULT_DELAY_MS 必须是 0~5000 的整数毫秒",
    ),
});

type ClientEnv = z.infer<typeof CLIENT_ENV_SCHEMA>;
type EnvParseResult =
  | { readonly ok: true; readonly env: ClientEnv; readonly strippedKeys: readonly string[] }
  | { readonly ok: false; readonly errors: readonly string[]; readonly strippedKeys: readonly string[] };

function parseViteClientEnv(rawEnv: Readonly<Record<string, unknown>>): EnvParseResult {
  const publicEntries: Record<string, unknown> = {};
  const strippedKeys: string[] = [];

  for (const [key, value] of Object.entries(rawEnv)) {
    if (key.startsWith("VITE_")) {
      publicEntries[key] = value;
    } else {
      strippedKeys.push(key);
    }
  }

  const parsed = CLIENT_ENV_SCHEMA.safeParse(publicEntries);
  if (!parsed.success) {
    const errors = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`,
    );
    return { ok: false, errors, strippedKeys };
  }
  return { ok: true, env: parsed.data, strippedKeys };
}

console.log("=== 实验 1：Vite 环境变量安全边界与 Zod 启动校验 ===");
const validResult = parseViteClientEnv({
  VITE_APP_TITLE: "HabitFlow 习惯追踪面板",
  VITE_API_BASE_URL: "https://api.habitflow.example/v1",
  VITE_DEFAULT_DELAY_MS: "120",
  DATABASE_URL: "postgres://admin:secret@db.internal:5432/prod",
  JWT_SECRET: "super-secret-server-key",
});
console.log("合法配置解析结果:", JSON.stringify(validResult));

const brokenResult = parseViteClientEnv({
  VITE_APP_TITLE: "   ",
  VITE_API_BASE_URL: "javascript:alert(1)",
  VITE_DEFAULT_DELAY_MS: "-50",
});
console.log("非法配置启动拦截:", JSON.stringify(brokenResult));

// 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 静态映射
type BadgeTone = "success" | "warning" | "neutral";

const BADGE_TONE_CLASSES: Readonly<Record<BadgeTone, string>> = {
  success: "bg-emerald-500 text-white",
  warning: "bg-amber-500 text-white",
  neutral: "bg-slate-200 text-slate-800",
};

const EXPECTED_BG_CLASSES = ["bg-emerald-500", "bg-amber-500", "bg-slate-200"] as const;

function scanStaticCssTokens(sourceCode: string, expected: readonly string[]): readonly string[] {
  return expected.filter((token) => sourceCode.includes(token));
}

const dynamicBadSource = 'const cls = `bg-${tone}-500 text-white`;';
const staticGoodSource = Object.values(BADGE_TONE_CLASSES).join(" ");

console.log("\n=== 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 查表 ===");
console.log(
  "反例（动态拼串源码）可被 Tailwind 扫描生成的背景类:",
  JSON.stringify(scanStaticCssTokens(dynamicBadSource, EXPECTED_BG_CLASSES)),
);
console.log(
  "正例（Record 静态表）可被 Tailwind 扫描生成的背景类:",
  JSON.stringify(scanStaticCssTokens(staticGoodSource, EXPECTED_BG_CLASSES)),
);

// 实验 3：生产打包分包与首屏体积预算体检（Bundle Budget）
interface ChunkMetric {
  readonly name: string;
  readonly gzipKb: number;
  readonly isInitial: boolean;
}

const INITIAL_BUDGET_KB = 180;

function auditInitialBudget(label: string, chunks: readonly ChunkMetric[]): void {
  const initialKb = chunks.filter((c) => c.isInitial).reduce((sum, c) => sum + c.gzipKb, 0);
  const lazyKb = chunks.filter((c) => !c.isInitial).reduce((sum, c) => sum + c.gzipKb, 0);
  const status = initialKb <= INITIAL_BUDGET_KB ? "PASS" : "OVER_BUDGET";
  console.log(
    `${label} -> 首屏加载=${initialKb}KB (预算<=${INITIAL_BUDGET_KB}KB) | 懒加载=${lazyKb}KB | 判定=${status}`,
  );
}

console.log("\n=== 实验 3：生产打包分包与首屏体积预算体检 ===");
auditInitialBudget("未拆包单主包", [{ name: "index.js", gzipKb: 235, isInitial: true }]);
auditInitialBudget("manualChunks + React.lazy 拆包", [
  { name: "react-vendor.js", gzipKb: 62, isInitial: true },
  { name: "data-vendor.js", gzipKb: 48, isInitial: true },
  { name: "index.js", gzipKb: 24, isInitial: true },
  { name: "InsightsPage.js (lazy)", gzipKb: 18, isInitial: false },
]);
```

- **第 6–20 行 Zod 链式校验方法**：`.url()` 校验字符串符合基础网址结构；`.refine(规则函数, 错误提示)` 用于追加自定义布尔校验（这里顺手用内置 `new URL(raw).protocol` 锁死仅允许 `http:` 或 `https:`，把 `javascript:alert(1)` 这类危险协议一并拦截！）；`.transform(转换函数)` 在校验通过后把原始字符串转换成数字（如 `"120"` 转 `120`，空值兜底 `80`）。
- **第 32–38 行与第 83 行常用内置工具方法**：`Object.entries(obj)` 把对象拆成 `[键, 值]` 数组方便循环遍历；`key.startsWith("VITE_")` 判断字符串是否以 `"VITE_"` 开头，从而把 `DATABASE_URL`、`JWT_SECRET` 剥离并记入 `strippedKeys`；第 83 行 `Object.values(obj)` 则直接取出映射表的所有样式字符串值。
- **第 70–74 行**：`BADGE_TONE_CLASSES` 用 `Readonly<Record<BadgeTone, string>>` 把所有完整类名静静写在源码里——Tailwind 打包扫描器 100% 命中，且任何新增状态漏配样式都会在编译期立刻报警。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A：故意填错接口地址环境变量，看 Zod 启动即拦截**
1. 打开 `demos/L18-D02-vite-env-and-tailwind-guard/src/index.ts`，找到第 `53` 行：
   `VITE_API_BASE_URL: "https://api.habitflow.example/v1",`
2. 临时改成危险协议或非法地址：
   `VITE_API_BASE_URL: "javascript:alert(1)",`
3. 重新运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run start
   ```
4. **你会看到的真实输出关键词**：
   ```text
   合法配置解析结果: {"ok":false,"errors":["VITE_API_BASE_URL: VITE_API_BASE_URL 必须是合法的 http/https 地址"],"strippedKeys":["DATABASE_URL","JWT_SECRET"]}
   ```
5. **人话翻译与底层启示**：环境变量在运行时只是不可信字符串，启动时过一遍 Zod `.url()` + `http:`/`https:` 协议白名单校验，能把漏配地址和危险协议挡在启动第 0 秒，绝不放任应用带病上线。
6. **实验收尾**：还原为 `"https://api.habitflow.example/v1"`，重跑 `start` 确认恢复 `"ok":true`。

**实验 B：给 `BadgeTone` 新增 `"danger"` 却漏改样式表，观察编译期穷尽拦截**
1. 打开 `demos/L18-D02-vite-env-and-tailwind-guard/src/index.ts`，找到第 `68` 行：
   `type BadgeTone = "success" | "warning" | "neutral";`
2. 临时新增一个 `"danger"` 分支：
   `type BadgeTone = "success" | "warning" | "neutral" | "danger";`
3. 运行严格类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l18-d02-vite-env-and-tailwind-guard run typecheck
   ```
4. **你会看到的真实 TS 报错关键词**：
   ```text
   src/index.ts(70,7): error TS2741: Property 'danger' is missing in type '{ success: string; warning: string; neutral: string; }' but required in type 'Readonly<Record<BadgeTone, string>>'.
   ```
5. **人话翻译与底层启示**：静态 `Record` 样式表不仅解决 Tailwind 静态扫描漏样式的问题，更顺手用 TypeScript 锁死了所有业务状态的视觉兜底！
6. **实验收尾**：删回 `"danger"`，重跑 `typecheck` 确认恢复 0 报错。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **Testing Library 的 `getByRole` 与 `findBy*` 底层到底怎么工作的？**
   - 当你调用 `screen.getByRole("button", { name: "今日打卡" })` 时，底层 `@testing-library/dom` 会遍历当前 DOM 树，严格按照 **W3C（万维网联盟，制定 HTML 与无障碍规范的国际标准组织）** 的 ARIA 规范推算每个元素的**隐式角色**（例如 `<button>` 默认角色就是 `button`，`<a href>` 默认角色是 `link`，`<input type="text">` 是 `textbox`，`<h1~h6>` 是 `heading`）以及它的**无障碍名称**（综合 `aria-label`、`aria-labelledby`、关联的 `<label htmlFor>` 与内部可见文本）。这就是为什么把 `<button>` 乱写成 `<div>`、或删掉 `htmlFor` 会当场被测试揪出来。
   - 当你调用 `await screen.findByRole("status")` 时，底层会启动 `waitFor`：它在内部挂载一个浏览器标准的 DOM 变动监听器（`MutationObserver`）再叠加短间隔重试定时器，只要页面发生任何 DOM 变更就立刻重跑一次 `getByRole("status")`；一旦找到立即结束等待并返回元素（往往只要几毫秒），若超过默认 1000ms 仍未出现才把完整的 DOM 快照连同所有可用角色清单打印报错——所以它既比固定 `sleep(200)` 快得多，又彻底不惧环境快慢波动。
2. **Vite 打包时对 `import.meta.env` 和 `React.lazy(() => import(...))` 做了什么？**
   - **静态文本替换**：执行 `vite build` 时，Vite 会把源码里的 `import.meta.env.VITE_APP_TITLE` 在编译期直接替换成对应的字符串常量（并把所有未带 `VITE_` 前缀的机器环境变量全部丢弃），因此任何写了 `VITE_` 的值都会以明文形式固化在最终 JS 文件里。
   - **动态 `import()` 切块与文件名内容哈希**：Rollup 在解析代码语法树时，只要遇到 `lazy(() => import("./pages/InsightsPage"))`，就会自动把 `InsightsPage` 及其独有依赖（如 `HabitInsightsCharts`）切成一个独立的 JS 文件（如 `InsightsPage-Yg-fqDnD.js`），并结合 `manualChunks` 规则把 React 与数据层第三方库拆成 `react-vendor-*.js` 和 `data-vendor-*.js`。文件名中间那串 8 位字符是基于文件内容的哈希指纹——只要 React 版本没升级，你天天发版改业务代码，用户的浏览器都能直接命中 `react-vendor` 的永久强缓存，零流量重下！
3. **为什么 SVG 很适合做强类型轻量数据图表？**
   - **可缩放矢量图形（SVG — Scalable Vector Graphics）** 是一套原生内置在浏览器里的 **XML（用成对尖括号标签描述结构化数据的标记语言）** 矢量绘图标签（如 `<svg viewBox="0 0 420 185">` 定义逻辑画布坐标系，`<rect>` 画柱条，`<line>` 画坐标轴，`<text>` 写数值，`<g>` 分组控制透明度）。因为 SVG 本身就是 DOM 节点，React 可以像渲染 `<div>` 一样直接用 `.map()` 声明式渲染它，不仅零额外第三方图表库体积、任意屏幕缩放永不模糊，还能直接加 `role="img"` 与 `aria-label` 被 Testing Library 和屏幕阅读器精准识别！

---

## 6. 实战项目集成与 P2 正式结项验收（`projects/p2-habit-dashboard-web/`）

> 本节为 **Phase 2 实战项目 P2（HabitFlow）收官升级**：我们将补齐 Tailwind `@theme` 设计令牌、Zod 环境变量启动防线、Rollup 分包与路由懒加载、无障碍交互式 SVG 数据图表页，以及面向真实用户行为的 Testing Library 核心打卡流程测试，同时彻底清偿 `L17` 留下的全部测试边界清单。

### P2 结项全景架构图

```mermaid
flowchart LR
  subgraph UI["UI 交互与样式层 (React 19 + Tailwind v4)"]
    P1["DashboardPage (/)<br/>卡片/表格双视图 + 表单弹窗"]
    P2["HabitDetailPage (/habits/:id)<br/>动态详情 + 乐观打卡联动"]
    P3["LazyInsightsPage (/insights)<br/>React.lazy + 无障碍 SVG 图表"]
  end

  subgraph STATE["状态与路由层"]
    ROUTER["React Router v7<br/>DashboardLayout + Outlet"]
    CTX["DashboardPreferencesContext<br/>拆包客户端偏好"]
    TQ["TanStack Query v5<br/>habitKeys + 乐观更新回滚"]
  end

  subgraph DATA["契约与配置防线"]
    REPO["HabitRepository 异步接口<br/>LocalStorage + 运行时守卫"]
    ENV["src/config/env.ts<br/>VITE_ 白名单 + Zod 启动校验"]
  end

  subgraph GATE["L18 质量防线与构建门禁"]
    RTL["13 套 64 条 Vitest + RTL<br/>userEvent 面向用户流程测试"]
    BUILD["Vite + Rollup 分包<br/>react-vendor / data-vendor / lazy chunk"]
  end

  UI --> STATE
  TQ --> REPO
  ENV --> UI
  GATE -. "验收护航" .-> UI
  GATE -. "验收护航" .-> STATE
  GATE -. "验收护航" .-> DATA
```

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p2-habit-dashboard-web/package.json` | 新增 `@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom` 开发依赖 |
| `新增` | `projects/p2-habit-dashboard-web/vitest.config.ts` | 通过 `setupFiles` 统一加载测试初始化脚本 |
| `新增` | `projects/p2-habit-dashboard-web/src/test/setup.ts` | 注册 `@testing-library/jest-dom/vitest` 断言扩展并在每条用例后自动 `cleanup()` |
| `修改` | `projects/p2-habit-dashboard-web/tsconfig.json` | 将 `vitest.config.ts` 纳入严格类型检查范围 |
| `新增` | `projects/p2-habit-dashboard-web/src/vite-env.d.ts` | 声明 `ImportMetaEnv` 强类型前端公开变量接口 |
| `新增` | `projects/p2-habit-dashboard-web/src/config/env.ts` & `env.test.ts` | `VITE_` 白名单 + Zod 环境变量启动校验器与 4 条边界单测 |
| `修改` | `projects/p2-habit-dashboard-web/src/index.css` | 落地 Tailwind v4 `@theme` 设计令牌与 `@layer base` 键盘 `:focus-visible` 焦点环 |
| `修改` | `projects/p2-habit-dashboard-web/vite.config.ts` | 配置 `manualChunks` 拆分 `react-vendor`、`data-vendor` 及 `chunkSizeWarningLimit` |
| `新增` | `projects/p2-habit-dashboard-web/src/components/insights/HabitInsightsCharts.tsx` & `.test.tsx` | 强类型无障碍交互式 SVG 柱状图与连胜排行条形图及 3 条 Testing Library 交互单测 |
| `修改` | `projects/p2-habit-dashboard-web/src/pages/InsightsPage.tsx` | 接入 `HabitInsightsCharts`，实现点击分类柱条高亮联动过滤分类统计明细 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` & `src/main.tsx` | 对 `InsightsPage` 应用 `React.lazy` + `<Suspense>` 路由懒加载；在 `main.tsx` 接入 `getClientEnv()` |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 更新顶栏版本标识为 P2 现代前端工程架构验收版（L18） |
| `新增` | `projects/p2-habit-dashboard-web/src/flows/habit-checkin-flow.test.tsx` | 5 条面向真实用户行为的 Testing Library + `userEvent` 端到端前端交互测试（含打卡/暂停/表单/图表联动/500 回滚与详情/洞察加载态 DOM 属性断言） |
| `修改` | `projects/p2-habit-dashboard-web/src/queries/habit-queries.test.tsx` | 补充 `useHabitDetailQuery` `initialDataUpdatedAt` 真实时间戳继承边界测试 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 将原易受懒加载波动影响的 `flushAsync` 升级为 `waitFor` 稳健等待 |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 更新为 P2 正式结项验收版工程文档 |

### 关键实现步骤与代码解析

#### 步骤 1：Vite 环境变量防线、入口挂载与生产分包配置
先看 `projects/p2-habit-dashboard-web/src/config/env.ts`（全文件 60 行），它只采集 `VITE_` 前缀键并把原始 `unknown` 值直接交由 Zod 严格校验（哪怕误传 `null` 或非字符串脏值也会当场拒绝，绝不静默强转成 `"null"`）：

```ts
// projects/p2-habit-dashboard-web/src/config/env.ts
import { z } from "zod";

const CLIENT_ENV_SCHEMA = z.object({
  VITE_APP_TITLE: z
    .string({ invalid_type_error: "VITE_APP_TITLE 必须是字符串" })
    .optional()
    .transform((raw) => {
      const trimmed = raw?.trim() ?? "";
      return trimmed.length > 0 ? trimmed : "HabitFlow 习惯追踪面板";
    }),
  VITE_DEFAULT_DELAY_MS: z
    .string({ invalid_type_error: "VITE_DEFAULT_DELAY_MS 必须是数字字符串" })
    .optional()
    .transform((raw) => {
      const trimmed = raw?.trim() ?? "";
      return trimmed.length === 0 ? 80 : Number(trimmed);
    })
    .refine(
      (value) => Number.isInteger(value) && value >= 0 && value <= 5000,
      "VITE_DEFAULT_DELAY_MS 必须是 0 到 5000 之间的整数毫秒",
    ),
});

export interface ClientEnv {
  readonly appTitle: string;
  readonly defaultDelayMs: number;
}

/**
 * 前端环境变量安全解析器（L18）：
 * 仅白名单采集 VITE_ 前缀键（自动忽略任何后端敏感键），并将原始 unknown 值交给 Zod 严格校验。
 */
export function parseClientEnv(
  rawEnv: Readonly<Record<string, unknown>>,
): ClientEnv {
  const publicEntries: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(rawEnv)) {
    if (key.startsWith("VITE_")) {
      publicEntries[key] = value;
    }
  }

  const parsed = CLIENT_ENV_SCHEMA.safeParse(publicEntries);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("；");
    throw new Error(`前端环境变量配置无效，拒绝启动：${details}`);
  }

  return {
    appTitle: parsed.data.VITE_APP_TITLE,
    defaultDelayMs: parsed.data.VITE_DEFAULT_DELAY_MS,
  };
}

export function getClientEnv(): ClientEnv {
  return parseClientEnv(import.meta.env);
}
```

接着在应用浏览器入口 `projects/p2-habit-dashboard-web/src/main.tsx`（全文件 19 行）读取校验后的 `clientEnv`：第 8 行通过浏览器内置属性 **`document.title`** 动态设置标签页标题，第 17 行把 `defaultDelayMs` 注入 `<App />` 取代硬编码数字：

```tsx
// projects/p2-habit-dashboard-web/src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { getClientEnv } from "./config/env";
import "./index.css";

const clientEnv = getClientEnv();
document.title = clientEnv.appTitle;

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("未在 index.html 中找到挂载节点 #root，无法启动应用");
}

createRoot(rootElement).render(
  <StrictMode>
    <App delayMs={clientEnv.defaultDelayMs} />
  </StrictMode>,
);
```

再看 `projects/p2-habit-dashboard-web/vite.config.ts`（全文件 33 行）如何将第三方稳定库与业务代码分离，注意使用 `.replaceAll("\\", "/")` 把 Windows 反斜杠路径统一归一化为正斜杠，确保跨平台分包规则一致命中：

```ts
// projects/p2-habit-dashboard-web/vite.config.ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 350,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replaceAll("\\", "/");
          if (
            normalized.includes("node_modules/react/") ||
            normalized.includes("node_modules/react-dom/") ||
            normalized.includes("node_modules/react-router/")
          ) {
            return "react-vendor";
          }
          if (
            normalized.includes("node_modules/@tanstack/react-query/") ||
            normalized.includes("node_modules/react-hook-form/") ||
            normalized.includes("node_modules/@hookform/resolvers/") ||
            normalized.includes("node_modules/zod/")
          ) {
            return "data-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
```

同时我们在 `projects/p2-habit-dashboard-web/src/index.css`（全文件 23 行）沉淀了 Tailwind v4 设计令牌与全局键盘焦点环（其中第 19 行的 CSS **`:is(...)`** 伪类可把多个标签选择器合并简写，避免重复写五遍 `:focus-visible`）：

```css
/* projects/p2-habit-dashboard-web/src/index.css */
@import "tailwindcss";

/**
 * Tailwind CSS v4 语义化设计令牌（Design Tokens）：
 * 统一沉淀品牌主色与画布底色，避免业务组件散落硬编码色值。
 */
@theme {
  --color-brand-primary: #4f46e5;
  --color-brand-primary-hover: #4338ca;
  --color-surface-canvas: #f8fafc;
}

@layer base {
  body {
    background-color: var(--color-surface-canvas);
  }

  /* 统一键盘 Tab 焦点可见环，兼顾鼠标点击简洁与键盘无障碍可用性 */
  :is(a, button, input, select, textarea):focus-visible {
    outline: 2px solid var(--color-brand-primary);
    outline-offset: 2px;
  }
}
```

#### 步骤 2：无障碍交互式 SVG 数据图表与路由懒加载
在 `projects/p2-habit-dashboard-web/src/components/insights/HabitInsightsCharts.tsx` 中，我们把图表数据聚合抽离为两个零副作用纯函数（`computeCategoryChartData` 与 `computeStreakLeaderboard`，全文件共 301 行，下面展示核心纯函数与静态配色表第 1–85 行）：

```tsx
// projects/p2-habit-dashboard-web/src/components/insights/HabitInsightsCharts.tsx（第 1–85 行）
import {
  HABIT_CATEGORY_LABELS,
  type HabitCategory,
  type HabitItem,
} from "../../types/habit";
import { Card } from "../ui/Card";

export const INSIGHT_CATEGORY_ORDER: readonly HabitCategory[] = [
  "health",
  "learning",
  "focus",
  "mindfulness",
];

const CATEGORY_BAR_FILL: Readonly<Record<HabitCategory, string>> = {
  health: "#10b981",
  learning: "#4f46e5",
  focus: "#f59e0b",
  mindfulness: "#0ea5e9",
};

export interface CategoryCompletionDatum {
  readonly category: HabitCategory;
  readonly label: string;
  readonly totalCount: number;
  readonly activeCount: number;
  readonly completedCount: number;
  readonly ratePercent: number;
}

export interface StreakLeaderboardDatum {
  readonly id: string;
  readonly title: string;
  readonly category: HabitCategory;
  readonly streakDays: number;
  readonly barWidthPercent: number;
}

export function computeCategoryChartData(
  habits: readonly HabitItem[],
): readonly CategoryCompletionDatum[] {
  return INSIGHT_CATEGORY_ORDER.map((category) => {
    const items = habits.filter((h) => h.category === category);
    const activeItems = items.filter((h) => h.status !== "paused");
    const completedCount = activeItems.filter((h) => h.completedToday).length;
    const ratePercent =
      activeItems.length === 0
        ? 0
        : Math.round((completedCount / activeItems.length) * 100);

    return {
      category,
      label: HABIT_CATEGORY_LABELS[category],
      totalCount: items.length,
      activeCount: activeItems.length,
      completedCount,
      ratePercent,
    };
  });
}

export function computeStreakLeaderboard(
  habits: readonly HabitItem[],
  limit = 5,
): readonly StreakLeaderboardDatum[] {
  const sorted = habits
    .toSorted((a, b) => b.streakDays - a.streakDays)
    .slice(0, limit);
  const maxStreak = sorted.reduce(
    (max, item) => (item.streakDays > max ? item.streakDays : max),
    0,
  );
  const denominator = Math.max(1, maxStreak);

  return sorted.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    streakDays: item.streakDays,
    barWidthPercent:
      item.streakDays <= 0
        ? 0
        : Math.round((item.streakDays / denominator) * 100),
  }));
}
```

而在 `projects/p2-habit-dashboard-web/src/App.tsx`（全文件 148 行）中，我们用 `React.lazy` + `<Suspense>` 将整个 `InsightsPage`（含 SVG 图表）切为按需加载路由（第 20–28 行定义懒加载组件，第 122–139 行挂载 `<Suspense>` 过渡兜底）：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 20–28 行）
/**
 * 路由级代码分割（Code Splitting，L18）：
 * 将非首屏的数据图表洞察页拆分为独立懒加载 Chunk，减小首页初始加载体积。
 */
const LazyInsightsPage = lazy(() =>
  import("./pages/InsightsPage").then((module) => ({
    default: module.InsightsPage,
  })),
);
```

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（第 122–139 行）
                <Route
                  path="insights"
                  element={
                    <Suspense
                      fallback={
                        <Card
                          role="status"
                          dataAttributes={{ "data-loading-state": "route-chunk" }}
                          className="p-8 text-center text-sm text-slate-500"
                        >
                          正在按需加载数据洞察图表模块...
                        </Card>
                      }
                    >
                      <LazyInsightsPage />
                    </Suspense>
                  }
                />
```

> **为什么 `.then((module) => ({ default: module.InsightsPage }))` 多了这一步转换？**
> 因为我们全仓库遵循 `L11` 的具名导出规范（`export function InsightsPage()`），而 React 官方 `React.lazy()` 的契约要求动态导入的 Promise 解析出 `{ default: Component }` 对象。用这一行小桥接，既保留了具名导出对 IDE 重构与 Tree-Shaking 的友好，又零摩擦享受了 `React.lazy` 懒加载！

#### 步骤 3：测试全局初始化配置与面向用户行为的核心打卡流程测试

在 Demo 1 里，每个测试文件顶部都要手动写一遍 `import "@testing-library/jest-dom/vitest"` 和 `afterEach(() => cleanup())`。到了中大型项目 P2 中，我们通过 `projects/p2-habit-dashboard-web/vitest.config.ts`（全文件 7 行）的 `setupFiles` 选项统一注册 `src/test/setup.ts`（全文件 10 行），让项目内所有测试文件开机即享 DOM 语义断言与自动清场：

```ts
// projects/p2-habit-dashboard-web/vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./src/test/setup.ts"],
  },
});
```

```ts
// projects/p2-habit-dashboard-web/src/test/setup.ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// 在 jsdom 测试环境中每条用例结束后自动卸载残留组件树，彻底杜绝跨用例 DOM 串味
afterEach(() => {
  if (typeof document !== "undefined") {
    cleanup();
  }
});
```

对比 `L13`–`L17` 写过的原生 `querySelector` 与 `dispatchEvent`，看看 `projects/p2-habit-dashboard-web/src/flows/habit-checkin-flow.test.tsx`（第 1–99 行，完整 5 条测试位于该文件第 1–197 行）有多清爽可读：

```tsx
// projects/p2-habit-dashboard-web/src/flows/habit-checkin-flow.test.tsx（第 1–99 行）
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "../api/habit-repository";
import { App } from "../App";
import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitItem } from "../types/habit";

function createDeferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
} {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

function getHabitCardByHeading(title: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const article = heading.closest("article");
  if (article === null) {
    throw new Error(`未找到标题为「${title}」对应的习惯卡片 <article>`);
  }
  return article;
}

describe("P2 习惯追踪面板 — L18 面向用户行为的 Testing Library 核心流程测试", () => {
  it("用户完成今日打卡与撤销，以及暂停与恢复追踪时，卡片按钮态与统计进度应实时联动", async () => {
    const user = userEvent.setup();
    render(<App storageKey={null} initialEntries={["/"]} />);

    await screen.findByRole("heading", { name: "番茄钟深度专注 2 组" });

    // 1. 通过卡片语义边界定位“今日打卡”按钮并点击，完成率 50% -> 75%
    const deepWorkCard = getHabitCardByHeading("番茄钟深度专注 2 组");
    await user.click(within(deepWorkCard).getByRole("button", { name: "今日打卡" }));

    expect(
      await within(deepWorkCard).findByRole("button", { name: "撤销今日打卡" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("75%")).toBeInTheDocument();

    // 2. 点击撤销打卡，回到 50%
    await user.click(
      within(deepWorkCard).getByRole("button", { name: "撤销今日打卡" }),
    );
    expect(
      await within(deepWorkCard).findByRole("button", { name: "今日打卡" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("50%")).toBeInTheDocument();

    // 3. 暂停习惯后打卡按钮变为禁用，恢复后重新启用
    await user.click(within(deepWorkCard).getByRole("button", { name: "暂停" }));
    expect(
      await within(deepWorkCard).findByRole("button", { name: "暂停中不可打卡" }),
    ).toBeDisabled();

    await user.click(
      within(deepWorkCard).getByRole("button", { name: "恢复追踪" }),
    );
    expect(
      await within(deepWorkCard).findByRole("button", { name: "今日打卡" }),
    ).toBeEnabled();
  });

  it("用户打开新建表单时应先拦截空提交，填写合法内容提交后新习惯立刻出现在列表中", async () => {
    const user = userEvent.setup();
    render(<App storageKey={null} initialEntries={["/"]} />);

    await screen.findByRole("heading", { name: "我的习惯清单" });
    await user.click(screen.getByRole("button", { name: "+ 新建习惯" }));

    const dialog = screen.getByRole("dialog", { name: "新建习惯" });

    // 空标题直接点“创建习惯”，应弹出无障碍告警且弹窗不关闭
    await user.click(within(dialog).getByRole("button", { name: "创建习惯" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "习惯名称至少 2 个字",
    );

    // 按 <label> 语义填写名称与说明并提交
    await user.type(within(dialog).getByLabelText(/习惯名称/), "晚间复盘 15 分钟");
    await user.type(
      within(dialog).getByLabelText(/习惯说明/),
      "每天睡前整理 3 条收获与明日优先级",
    );
    await user.click(within(dialog).getByRole("button", { name: "创建习惯" }));

    expect(
      await screen.findByRole("heading", { name: "晚间复盘 15 分钟" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
```

- **第 26 行 `heading.closest("article")`**（`closest()` 是标准 DOM 元素方法，从当前元素一路向上查找最近的匹配祖先标签）：先按真实用户读到的标题找到 `<h3>`，再顺势定位它所在的那一张语义卡片 `<article>`，之后全程用 `within(deepWorkCard)` 在卡片内精准点按钮，**哪怕以后我们彻底改写 Tailwind 类名或调整内部状态结构，这组测试依然稳如泰山**！

### P2 项目级结项验收命令与实测结果

在仓库根目录依次执行 P2 全部 3 道结项验收门禁：

```powershell
# 1. TypeScript 严格模式静态检查（0 报错、0 违规 any）
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 2. 全量 13 套共 64 条 Vitest + Testing Library 自动化测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 3. Vite 生产构建与 Rollup 分包产物体积验收
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

**实测验收输出摘要（构建耗时与文件哈希后缀会因机器性能或微小改动略有差异）**：

```text
 Test Files  13 passed (13)
      Tests  64 passed (64)
```

```text
dist/index.html                         0.65 kB │ gzip:  0.41 kB
dist/assets/index-F636jom_.css         22.50 kB │ gzip:  5.14 kB
dist/assets/InsightsPage-Yg-fqDnD.js    7.22 kB │ gzip:  2.74 kB
dist/assets/index-BzZ0otdI.js          57.05 kB │ gzip: 16.81 kB
dist/assets/data-vendor-BpvHo9HG.js   142.75 kB │ gzip: 40.68 kB
dist/assets/react-vendor-CXvSYb6I.js  263.91 kB │ gzip: 83.74 kB
✓ built in 806ms
```

**解读这张构建成绩单**：
- 业务代码主包 `index-*.js` 经过 Gzip 压缩后仅有 **16.81 kB**，样式表 `index-*.css` 仅 **5.14 kB**；
- 图表洞察页 `InsightsPage-*.js`（2.74 kB gzip）已彻底独立拆出，首屏未访问时不消耗任何流量；
- `react-vendor`（83.74 kB gzip）与 `data-vendor`（40.68 kB gzip）各自独立缓存，发版改业务代码不会连累第三方大库失效！
- **恭喜你！实战项目 P2（`HabitFlow`）全部 7 课能力矩阵已全部落地并正式通过结项验收（`ACCEPTED`）！**

---

## 7. 高频报错与踩坑 FAQ

### Q1：报错 `TestingLibraryElementError: Found multiple elements with the role "button"`
- **根因解析**：页面上有多个 `<button>`（例如 5 张习惯卡片上各有 1 个“今日打卡”按钮），但你只写了 `screen.getByRole("button")` 或 `screen.getByRole("button", { name: "今日打卡" })`，没有限定是哪一张卡片。
- **一步步修复法**：
  1. 先加 `{ name: "具体按钮文字" }` 缩小到具体文案的按钮；
  2. 如果同名按钮仍有多张卡片共用，先通过卡片唯一标题定位所属卡片容器 `const card = screen.getByRole("heading", { name: "番茄钟深度专注 2 组" }).closest("article")`，再用 `within(card).getByRole("button", { name: "今日打卡" })` 精准锁定。

### Q2：报错 `TypeError: expect(...).toBeInTheDocument is not a function`
- **根因解析**：`toBeInTheDocument`、`toBeDisabled`、`toHaveAttribute` 等并不是 Vitest 内置断言，而是来自 `@testing-library/jest-dom` 扩展包；你忘记在测试文件或 `vitest.config.ts` 的 `setupFiles` 里加载它。
- **一步步修复法**：
  1. 确认已安装 `@testing-library/jest-dom` 开发依赖；
  2. 在 `src/test/setup.ts` 顶部加入 `import "@testing-library/jest-dom/vitest";`（注意后缀是 `/vitest`，不是裸包名），并在 `vitest.config.ts` 的 `test.setupFiles` 中注册该文件。

### Q3：写了 ``className={`bg-${color}-500`}``，浏览器里元素却完全没有背景色
- **根因解析**：Tailwind CSS 在构建阶段靠纯文本静态扫描源码提取完整工具类名称，它不会执行 JS 模板字符串拼接，因此产物 CSS 里根本没有生成对应背景类。
- **一步步修复法**：
  1. 彻底删掉动态类名字符串拼接；
  2. 定义受限的字面量联合类型（如 `type BadgeTone = "success" | "warning" | "neutral"`），并编写静态查表常量 `const BADGE_CLASSES: Readonly<Record<BadgeTone, string>> = { ... }`，把每一个完整类名明文写全。

### Q4：`import.meta.env.API_URL` 永远读出 `undefined`，或者不小心把后端秘钥带进了打包产物
- **根因解析**：Vite 出于浏览器安全隔离，默认**只暴露以 `VITE_` 开头的环境变量**；未加前缀的变量不会被注入前端。反过来，如果你给敏感密钥强行加上 `VITE_` 前缀，Vite 打包时会直接把它明文静态写进 `dist/assets/*.js`，任何用户都能通过开发者工具看到。
- **一步步修复法**：
  1. 凡是前端需要读取的**公开配置**（如站点标题、公开 API 域名），统一使用 `VITE_` 前缀，在 `src/vite-env.d.ts` 声明类型并用 `src/config/env.ts` 的 Zod 校验器在启动期解析；
  2. 凡是数据库密码、第三方私钥、签名密钥，一律绝不放进前端，留到 Phase 3 后端服务器环境变量中安全保管并由后端代发请求。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请为以下 3 个组件测试场景，分别选择最恰当的 Testing Library 查询家族（`getBy*` / `queryBy*` / `findBy*`）并说明理由：
1. 刚 `render(<App />)` 渲染完静态表单后，立刻找页面上必存在的“提交”按钮；
2. 点击告警横幅的“我知道了”按钮后，断言 `role="alert"` 已经从 DOM 中消失；
3. 点击“保存配置”触发异步接口后，等待 30ms 后屏幕上才出现的“保存成功”提示。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. `screen.getByRole("button", { name: "提交" })`；
  2. `expect(screen.queryByRole("alert")).not.toBeInTheDocument()`；
  3. `await screen.findByText("保存成功")`（或 `await screen.findByRole("status")`）。
- **原理解析**：`getBy*` 同步必找，适合断言此刻必然存在的元素；场景 2 若误用 `getByRole` 会在找不到时直接抛错炸掉测试，根本执行不到 `.not`，必须用找不到返回 `null` 的 `queryBy*`；场景 3 涉及异步状态提交，必须用内置 `waitFor` 轮询机制的 `await findBy*`，避免手写脆弱的 `sleep`。

</details>

**题 2**：某位新同事在前端 `.env` 文件里新增了 `VITE_OPENAI_API_KEY="sk-live-123456"`，并说“`.env` 文件我加进了 **`.gitignore`**（告诉 Git 版本控制工具哪些本地文件绝不要提交上传的忽略清单），没上传代码仓库，所以很安全”。这句话错在哪里？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**完全错误，属于严重安全漏洞！**
- **原理解析**：`.gitignore` 只能防止密钥泄露到 Git 仓库；但只要变量名带了 `VITE_` 前缀并在前端代码中被读取，Vite 执行 `vite build` 打包部署到线上服务器时，会把这串 `sk-live-123456` **原封不动静态替换为明文字符串**写进发给每个访客浏览器的 JS 文件里。任何人打开浏览器开发者工具（F12）里的 **`Network`（网络请求）** 或 **`Sources`（页面源码）** 面板，3 秒就能偷走密钥刷爆账单。敏感 API 调用必须经由后端服务中转。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段测试代码藏着 **4 处典型脆弱测试与反模式隐患**（注：`toBeTruthy()` 只检查结果在 JS 里是不是非空“真值”，却不核对具体文案内容），请先不运行，逐一指出并改写为稳健的 Testing Library 写法：

```tsx
it("提交打卡表单", async () => {
  const { container } = render(<QuickCheckInForm onSubmitCheckIn={mockSubmit} />);
  const input = container.querySelector(".title-input")!;
  fireEvent.change(input, { target: { value: "晨跑" } });
  fireEvent.click(container.querySelector("button")!);
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.getByRole("status")).toBeTruthy();
  expect(screen.getByRole("alert")).toBeNull();
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **4 处隐患拆解**：
  1. **依赖易碎实现细节 + 非空断言 `!`**：`container.querySelector(".title-input")!` 绑定了 CSS 类名，一旦样式重构就假红灯，且漏检 `<label>` 无障碍绑定；
  2. **用 `fireEvent` 代替 `userEvent`**：跳过了真实浏览器的聚焦、按键与 `disabled` 禁用校验；
  3. **硬编码 `setTimeout(50)` + 空壳断言 `toBeTruthy()`**：既属于脆弱测试，又没有校验实际展示的成功文案内容；
  4. **用 `getByRole("alert")` 断言不存在**：找不到元素时 `getByRole` 当场抛错，永远走不到 `.toBeNull()`，必须改用 `queryByRole("alert")`。
- **推荐修复写法**：
```tsx
it("提交打卡表单后应展示成功回执且无错误告警", async () => {
  const user = userEvent.setup();
  render(<QuickCheckInForm onSubmitCheckIn={mockSubmit} />);

  await user.type(screen.getByLabelText("习惯名称"), "晨跑");
  await user.click(screen.getByRole("button", { name: "提交打卡" }));

  expect(await screen.findByRole("status")).toHaveTextContent("已记录打卡：晨跑");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
```

</details>

**题 4**：请看下面这段 Tailwind 状态徽章组件代码，为什么它在测试环境看似正常，上线构建后 `status="paused"` 时徽章却变成了透明无底色？怎么用 TypeScript 彻底杜绝？

```tsx
type Status = "active" | "paused";
const COLOR_MAP: Record<Status, string> = { active: "indigo", paused: "rose" };

export function StatusPill({ status }: { readonly status: Status }) {
  return <span className={`bg-${COLOR_MAP[status]}-500 text-white`}>{status}</span>;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题原因**：`bg-${COLOR_MAP[status]}-500` 是运行时动态拼接字符串，Tailwind 构建期静态文本扫描器在源码里找不到完整的 `"bg-rose-500"` 词元，因此最终打包出的 CSS 中不包含 `.bg-rose-500` 规则，导致渲染后底色消失。
- **推荐修复写法**：在静态映射表中直接写完整 Tailwind 类名字面量，并用 `Readonly<Record<Status, string>>` 保证编译期穷尽：
```tsx
type Status = "active" | "paused";

const STATUS_PILL_CLASSES: Readonly<Record<Status, string>> = {
  active: "bg-indigo-500 text-white",
  paused: "bg-rose-500 text-white",
};

export function StatusPill({ status }: { readonly status: Status }) {
  return <span className={STATUS_PILL_CLASSES[status]}>{status}</span>;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p2-habit-dashboard-web/src/flows/habit-checkin-flow.test.tsx` 的思路基础上，独立编写一条**完全面向用户行为（零 `querySelector`、零 `sleep`）的 Testing Library 集成测试**：
- **验收路径**：
  1. 在首页点击“晨跑 30 分钟”卡片中的“编辑”按钮，打开 `role="dialog"` 编辑弹窗；
  2. 修改习惯名称为 `"晨跑 45 分钟（进阶）"`，点击“+ 添加时段”按钮并输入新的提醒时间 `"18:30"`；
  3. 点击“保存修改”提交，断言弹窗关闭且卡片展示新标题与 `"18:30"` 提醒时段。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 复用 `getHabitCardByHeading("晨跑 30 分钟")` + `within(card).getByRole("button", { name: "编辑" })` 打开编辑弹窗；
  2. 在 `dialog` 范围内用 `user.clear` + `user.type` 修改标题；
  3. 点击 `"+ 添加时段"` 按钮后，“晨跑 30 分钟”原本已有 1 个提醒时段，因此新追加的行标签正好是 `"时段 2"`——直接用符合查询优先级的 `within(dialog).getByLabelText("时段 2")` 精准定位并填写 `"18:30"`，点击“保存修改”后用 `await screen.findByRole("heading", { name: "晨跑 45 分钟（进阶）" })` 验证落盘渲染。
- **参考实现**：
```tsx
it("用户可编辑已有习惯标题并动态追加提醒时段后保存生效", async () => {
  const user = userEvent.setup();
  render(<App storageKey={null} initialEntries={["/"]} />);

  await screen.findByRole("heading", { name: "晨跑 30 分钟" });
  const runCard = getHabitCardByHeading("晨跑 30 分钟");
  await user.click(within(runCard).getByRole("button", { name: "编辑" }));

  const dialog = screen.getByRole("dialog", { name: "编辑习惯配置" });
  const titleInput = within(dialog).getByLabelText(/习惯名称/);
  await user.clear(titleInput);
  await user.type(titleInput, "晨跑 45 分钟（进阶）");

  await user.click(within(dialog).getByRole("button", { name: "+ 添加时段" }));
  const secondReminderInput = within(dialog).getByLabelText("时段 2");
  await user.clear(secondReminderInput);
  await user.type(secondReminderInput, "18:30");

  await user.click(within(dialog).getByRole("button", { name: "保存修改" }));

  expect(
    await screen.findByRole("heading", { name: "晨跑 45 分钟（进阶）" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText(/18:30/)).toBeInTheDocument();
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **像用户一样测试，而不是像编译器一样查内部细节**：首选 `getByRole` / `getByLabelText` + `userEvent`，既不怕样式与内部状态重构，又顺手守住无障碍防线。
2. **三大家族各司其职，彻底戒掉 `sleep`**：同步必在用 `getBy*`，断言消失用 `queryBy*`，异步出现用 `await findBy*` / `waitFor`。
3. **Tailwind 类名必须静态可扫描**：用 `@theme` 管设计令牌、用 `Readonly<Record<Tone, string>>` 管状态配色，严禁 ``bg-${x}-500`` 拼串。
4. **前端没有秘密，构建要看分包成绩单**：`VITE_` 只放公开配置且必过 Zod 启动校验；善用 `React.lazy` + `manualChunks` 守住首屏体积预算与长效缓存。
5. **P2 正式收官**：你已经独立走通了 React 19 + TypeScript 严格模式 + 表单 + 路由 + 缓存 + 乐观回滚 + SVG 图表 + Testing Library + Vite 生产分包的完整现代前端工程链路！

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| React Testing Library 与实现细节（RTL / Implementation Details） | 模拟真实用户操作验证 UI 行为的测试库；拒绝绑定内部 state 名或 CSS 类名等用户看不见的实现细节 |
| `screen` 与查询三大家族（`getBy*` / `queryBy*` / `findBy*` / `AllBy*`） | `screen` 代表整张测试页；`getBy` 同步必找、`queryBy` 查不存在返回 `null`、`findBy` 异步等待出现 |
| 查询优先级、无障碍名称、局部范围与测试专用属性（Query Priority / Accessible Name / `getByRole` / `getByLabelText` / `within` / `data-testid` / `getByTestId`） | 优先按角色与无障碍可读名称找元素（`Role > LabelText > Text > TestId`）；`within` 缩小查找范围到单张卡片；`data-testid` 为无语义兜底属性 |
| 用户事件模拟器与底层事件派发（`userEvent` / `userEvent.setup()` / `fireEvent`） | `userEvent` 忠实模拟真实聚焦、逐字输入与禁用拦截；优先用它替代容易制造假绿灯的底层 `fireEvent` |
| DOM 语义断言匹配器与真值断言（`@testing-library/jest-dom` / `toBeInTheDocument` / `toBeDisabled` / `toBeEnabled` / `toHaveTextContent` / `toHaveValue` / `toHaveAttribute` / `toBeTruthy`） | 为 Vitest `expect()` 提供元素在场、禁用态、文本、表单值与属性的人话断言扩展；警惕只判“真值”的空壳 `toBeTruthy()` |
| 异步等待、测试清场与脆弱测试（`waitFor` / `cleanup` / `setupFiles` / `MutationObserver` / Flaky Test） | `waitFor` 借 `MutationObserver` 与轮询稳健等待异步更新；`cleanup` 防用例串味；靠 `sleep` 碰运气的测试叫脆弱测试 |
| 接口拦截库、测试替身与延迟对象（MSW — Mock Service Worker / Test Double / Deferred / `vi.spyOn` / `mockReturnValue` / `mockRejectedValueOnce` / `mockResolvedValueOnce`） | 测试替身替换外层数据边界（MSW 在网络层拦截真实 `fetch`）；延迟对象精确控制异步在途暂停态以测禁用防重 |
| 设计令牌、Tailwind `@theme`、`@layer base`、`:focus-visible`、`:is(...)` 与静态类名扫描 | `@theme` 定义 `--*` 设计令牌，`:is(...)` 简写多标签选择器配 `:focus-visible` 统一键盘焦点环；Tailwind 打包前纯文本扫描完整类名，禁止动态拼串 |
| Vite 客户端环境变量、`.gitignore` 与 Zod 转换校验（`import.meta.env` / `VITE_` / `.env` / `.env.local` / `.gitignore` / `vite-env.d.ts` / `ImportMetaEnv` / `.url()` / `.transform()` / `.refine()`） | Vite 仅把 `VITE_` 公开变量静态替换进前端包（`.gitignore` 管 Git 忽略却挡不住前端打包明文）；须经 `ImportMetaEnv` 声明 + Zod `.url()`/`.transform()`/`.refine()` 启动校验 |
| 代码分割、懒加载与构建分包（Code Splitting / `React.lazy` / `<Suspense>` / Chunk / `manualChunks` / `chunkSizeWarningLimit` / Rollup / Gzip / Bundle Budget） | 用 `React.lazy` 懒加载非首屏路由、用 `manualChunks` 分离稳定依赖库，并盯住 Gzip 压缩后体积预算 |
| 可缩放矢量图形、Web 标准与常用 JS/DOM 工具（SVG / XML / W3C / `<svg>` / `<rect>` / `<line>` / `<text>` / `<g>` / `viewBox` / `FormEvent` / `closest()` / `document.title` / `Object.entries` / `Object.values` / `.startsWith()` / `.replaceAll()`） | W3C 规范下的原生 XML 矢量绘图标签（支持 `role="img"` 无障碍）；`closest()` 向上找祖先、`document.title` 改页签标题、`Object.entries`/`Object.values`/`.startsWith()`/`.replaceAll()` 处理配置与路径 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期收官：按“规格 + 契约”驱动 AI 生成页面与测试）

从 `L18` 起，你已经具备了初中级现代前端工程师的完整判断力！面对新页面或新测试需求，**不要只扔给 AI 一句“帮我写个图表页顺便写点测试”**，而应按下面的“规格 + 契约先行”模板约束 AI，再逐行审查它的产出：

- **推荐这样用 AI（绿灯行为 · 规格驱动组件与 Testing Library 测试生成 Prompt 模板）**：
  > “请基于以下业务规格与强类型 Props/无障碍契约，生成 React 19 组件和对应的 Vitest + Testing Library 测试：
  > - **Props 与数据契约**：`[贴出接口定义与只读类型]`
  > - **无障碍与交互规格**：`[写明关键按钮文案、<label> 文本、role="img"/role="alert"/role="status" 预期]`
  > - **硬性质量红线**：
  >   1. 严禁出现 `: any`、`as any` 或非空断言 `!`；
  >   2. Tailwind 样式严禁动态拼串（如 ``bg-${x}-500``），多状态样式必须用 `Readonly<Record<..., string>>` 静态映射；
  >   3. 测试代码必须使用 `@testing-library/react` + `userEvent.setup()`，优先用 `getByRole` / `getByLabelText` / `findBy*`，**严禁**用 CSS 类名 `querySelector`、**严禁**滥用 `data-testid`、**严禁**写固定 `setTimeout`/`sleep`、**严禁**写只测 `toBeTruthy()` 的空壳永真测试；
  >   4. 必须同时覆盖正常交互、空数据/除零边界与接口抛 500 失败回显路径。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 让 AI 为了图省事给每个 `<div>` 狂塞 `data-testid="box-1"` 再用 `getByTestId` 敷衍测试；
  - ❌ 看到 AI 测试里塞了 `await new Promise(r => setTimeout(r, 200))` 或用 `fireEvent` 绕过 `disabled` 校验，不加修改直接合并；
  - ❌ 直接复制 AI 在前端 `.env` 里建议的 `VITE_SECRET_KEY` 写法而不核查前端安全边界。

### 下节预告（🎉 Phase 2 圆满收官 → 开启 Phase 3 后端征程！）
热烈祝贺你完成了整个 **Phase 2（`L12`–`L18`）现代前端工程架构**并成功验收 **P2 `HabitFlow` 习惯追踪面板**！到现在为止，我们的 `HabitRepository` 虽然已经长成了异步接口的模样，但底层数据依然只存在用户自己的浏览器 `localStorage` 里——换台电脑数据就没了，也无法把真正敏感的密码和业务密钥安全锁在后台。

下一课 **`L19`：看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器**，我们将正式推开 **Phase 3（后端底层原理与轻量级 API 工程）** 的大门！不用任何黑盒框架，亲手用 60 行原生 `node:http` 揭开 HTTP 报文、状态码、请求流（Stream）与幂等性的真相，为打造 **实战项目 P3（书签与知识标签 REST API 服务）** 夯实底层根基！下节课见！
