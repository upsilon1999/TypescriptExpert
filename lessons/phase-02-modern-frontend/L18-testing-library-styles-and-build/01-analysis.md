# Step 1 单课深度分析文档：`L18` - 前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收）

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构`（Phase 2 收官与 P2 正式结项验收） |
| **课号与目录** | `L18` / `lessons/phase-02-modern-frontend/L18-testing-library-styles-and-build/` |
| **建议学习时长** | `75–90 分钟`（含 2 个最小化独立 Demo 演练 + P2 图表/测试升级与结项验收） |
| **难度等级** | `★★★★☆`（核心测试哲学与构建规范清晰易懂，重点在于扭转“测内部实现”与“盲配环境变量/动态类名”的错误直觉） |
| **关联实战项目** | `projects/p2-habit-dashboard-web`（本课完成核心打卡流程 Testing Library 组件测试、`/insights` 交互式 SVG 数据图表升级、Vite 环境变量与分包构建规范，并正式完成 **P2 验收**） |
| **前序依赖课程** | `L10`（Zod 运行时边界校验）、`L11`（Vitest AAA 测试三段式、边界测试、反永真测试与依赖参数注入）、`L12`（React 声明式 UI、Vite 生产构建、Tailwind CSS v4、ARIA 无障碍属性）、`L16`（React Hook Form + Zod 表单与无障碍关联）、`L17`（React Router v7 嵌套路由、TanStack Query 缓存与 `HabitRepository` 异步仓库注入） |
| **本课明确不讲（Scope Out）** | 1. **真实浏览器跨页面 E2E 自动化测试（Playwright）与完整测试金字塔**：留待 `L38` 专题展开；<br/>2. **前端深度性能剖析（React Profiler、虚拟列表、Core Web Vitals / Lighthouse）**：留待 `L37` / `L39` 专题展开；<br/>3. **后端真实 HTTP 服务搭建、Docker 容器化与 CI/CD 流水线**：后端从 `L19` 启航，Docker/CI 在 `L40` 落地；<br/>4. **重型商业图表库深度定制（如 ECharts/Recharts 复杂插件生态）**：本课在 P2 中使用零冗余依赖、强类型且完全无障碍的语义化 SVG 图表直击数据可视化本质，避免被重型图表库 API 细节冲淡测试与构建主线。 |

---

## 2. 学习目标（可验证动作，5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **说清测试哲学差异**：能用人话解释为什么组件测试要“模拟真实用户看得见、点得到的行为（`getByRole` / `getByLabelText` + `userEvent`）”，而不是依赖易碎的 CSS 类名或组件内部 state 名称；
2. **精准选用 RTL 三大查询家族与异步断言**：能根据同步必在（`getBy*`）、断言不存在（`queryBy*`）与异步等待出现（`findBy*` / `waitFor`）正确编写零 `sleep`、零脆弱的 React Testing Library 组件测试，并通过接口依赖注入 / Mock 覆盖成功与 500 故障路径；
3. **建立 Tailwind v4 样式防呆与设计令牌规范**：能说清为什么动态拼接类名（``bg-${tone}-500``）在生产打包时会静默丢失样式，并能使用 `@theme` 设计令牌与静态 `Record<Tone, string>` 查表法写出编译期穷尽的安全样式；
4. **守住 Vite 前端环境变量与生产构建防线**：能区分 `VITE_` 公开客户端变量与严禁泄露给浏览器的后端机密，能用 Zod 校验 `import.meta.env`，并能配置 `React.lazy` + `<Suspense>` 路由懒加载与 `manualChunks` 审视生产打包体积；
5. **完成 P2 项目结项验收**：能独立运行 `projects/p2-habit-dashboard-web` 的全量 `typecheck`、`test`（含 Testing Library 打卡主链路与图表交互测试）与 `build`，确认零报错、零 `any` 且产物拆包清晰，正式通过 P2 验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：面向用户行为的测试哲学<br/>Testing Library 查询优先级与 userEvent"] --> K2["核心点 2：异步交互与接口 Mock 隔离<br/>findBy* / waitFor / 依赖注入替身与 MSW 思路"]
  K2 --> K3["核心点 3：Tailwind CSS v4 样式工程规范<br/>@theme 设计令牌与静态类名扫描红线"]
  K3 --> K4["核心点 4：Vite 环境变量安全与构建分包<br/>VITE_ 前缀边界 + Zod 校验 + React.lazy / manualChunks"]
  K4 --> K5["核心点 5：P2 数据图表升级与综合结项验收<br/>无障碍 SVG 图表 + 端到端打卡流程组件测试"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | Testing Library 面向用户行为哲学、查询优先级（`getByRole`/`getByLabelText`）与 `userEvent` | `L2 抽象模型` | 生活类比（神秘顾客体验 vs 拆微波炉查焊点）+ 查询优先级决策树 Mermaid 图 + 独立 Demo + 改错实验 | **是**（`L18-D01`） |
| 2 | 同步/异步查询三大家族（`getBy`/`queryBy`/`findBy`）与无 `sleep` 异步接口 Mock（注入替身 vs MSW 对比） | `L3 反直觉陷阱` | 对比反例（手写 `sleep(20)` 与 `getByRole` 测异步）+ 独立 Demo + 改错实验 | **是**（`L18-D01`） |
| 3 | Tailwind CSS v4 `@theme` 设计令牌与静态类名扫描陷阱（动态拼串丢样式） | `L3 反直觉陷阱` | 生活类比（查词典印传单）+ 静态扫描对照实验 + 编译期 `Record` 穷尽改错实验 | **是**（`L18-D02`） |
| 4 | Vite `VITE_` 环境变量泄露边界、Zod 启动校验与 `React.lazy` / `manualChunks` 分包体积预算 | `L2 抽象模型` / `L3 反直觉陷阱` | 生活类比（商场橱窗价签 vs 保险柜密码）+ 构建流 Mermaid 图 + 独立 Demo + 改错实验 | **是**（`L18-D02`） |
| 5 | 语义化无障碍 SVG 数据图表与 P2 结项验收门禁 | `L1 基础事实` / `L2 抽象模型` | 落入 `projects/p2-habit-dashboard-web` 升级 `/insights` 图表页、补齐核心流程测试与验收脚本 | 否（直接集成至 P2 项目） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“写组件测试就是要检查 `useState` 内部变量或靠 `.btn-primary` CSS 类名找元素”
- **错误直觉**：很多新手刚学完 React 状态管理，写测试时第一反应是“怎么把组件里的 `count` 变量取出来断言？”，或者用 `container.querySelector(".bg-indigo-600")` 找按钮。结果设计师一改颜色类名或程序员把 `useState` 重构成 `useReducer`，功能明明完全正常，测试却全线爆红（假红灯）；反过来，按钮被误写成了不可键盘聚焦的 `<div>`，靠类名找元素的测试却依然全绿（假绿灯）。
- **高频卡壳场景**：不理解为什么 Testing Library 故意不暴露组件内部 state，也不明白 `getByRole("button", { name: "立即打卡" })` 里的 `"button"` 和 `name` 从哪来（把 `name` 误以为是 HTML `name="..."` 属性，而不是屏幕阅读器读出来的**无障碍名称**）。
- **生活化类比**：餐厅请“神秘顾客”验收菜品——顾客只管看菜单（标签/角色）、点菜（`userEvent` 点击输入）、尝味道和看小票（屏幕上呈现的文字和状态），绝不钻进后厨规定厨师必须用铁锅还是不锈钢锅（组件内部 state 或 CSS 类名）。
- **类比边界提醒**：神秘顾客只看最终上桌结果，但在软件工程里我们仍需要为纯算法/Reducer 保留 `L11` 的单元测试（好比食材入库质检），Testing Library 负责的是“整道菜端上桌的用户交互层验收”，两者互补而非互相取代。

### 盲区 2：分不清 `getBy*`、`queryBy*`、`findBy*` 与 `fireEvent`/`userEvent`，异步测试靠狂加 `setTimeout(50)` 碰运气
- **错误直觉**：觉得三套查询 API 名字太像随便选一个就行；或者测完点击提交后，直接写同步的 `expect(screen.getByText("保存成功")).toBeInTheDocument()`，一报错就急着包一层 `await sleep(100)`，导致测试在本机偶尔过、换台慢电脑随机失败（Flaky Test）。
- **高频卡壳场景**：① 断言“错误横幅已消失”时写了 `expect(screen.getByRole("alert")).not.toBeInTheDocument()`——结果 `getByRole` 找不到元素时**当场直接抛异常**，压根走不到 `.not`；② 直接写 `fireEvent.change(input, { target: { value: "晨跑" } })` 跳过了浏览器真实焦点、按键与禁态检查，即使输入框被 `disabled` 了 `fireEvent` 也能强行塞值。
- **生活化类比**：去快递驿站找包裹：`getBy*` 是“我确定包裹就在货架上，找不到当场报警”；`queryBy*` 是“帮我确认货架上已经没有这个包裹了，找不到就安静告诉我 `null`”；`findBy*` 是“快递车正在路上，请你站在门口等它卸货出现（默认最多等 1 秒，一到立刻收货，绝不死等）”。
- **类比边界提醒**：`findBy*` 内部靠定时轮询（`waitFor`）监听 DOM 变化，若测试中启用了 Vitest 假时钟（Fake Timers）需显式推进时钟，不能当成真正挂在操作系统底层的阻塞等待。

### 盲区 3：以为 Tailwind CSS 会在浏览器里动态算样式，于是手写 ``className={`bg-${color}-500`}``
- **错误直觉**：觉得 JS 模板字符串运行时拼出来的就是 `"bg-emerald-500"`，浏览器拿到这个类名自然应该变绿，为什么页面上一片空白没有任何背景色？
- **高频卡壳场景**：开发时刚好另一个组件写过 `bg-emerald-500`，凑巧生效了；一换个没出现过的颜色（如 `bg-amber-500`）或删除了旧组件，上线打包后样式突然神秘消失，排查半天不知所措。
- **生活化类比**：Tailwind 打包工具像一家“只按你书稿里完整印出来的单词来制作字模”的印刷厂——打包前它不会运行你的 JS 代码，只会用肉眼扫一遍源码纯文本，看到完整单词 `bg-emerald-500` 才把这条 CSS 规则印进生产样式表；如果你只写了残缺碎片 ``bg-${tone}-500``，印刷厂根本不知道你要印什么颜色，成品 CSS 里压根就没有这条规则！
- **类比边界提醒**：Tailwind v4 扫描的是源码文件中的完整文本标记（Token），它不要求这个类名一定直接写在 `className` 里——只要你在静态映射表 `const STYLES = { ok: "bg-emerald-500" }` 里把完整类名拼全写死，扫描器就能 100% 精准识别。

### 盲区 4：以为 `.env` 里的所有密钥放在前端项目根目录就是安全的，随便在前端代码读环境变量
- **错误直觉**：以为 `.env` 文件是“隐藏配置文件”，把数据库密码或第三方付费 API 密钥加上 `VITE_` 前缀塞进前端项目，觉得用户看不到源代码就安全了。
- **高频卡壳场景**：① 忘记加 `VITE_` 前缀导致 `import.meta.env.API_URL` 永远是 `undefined`，拼出 `"undefined/habits"` 静默发错请求；② 反向踩安全大雷——把后端私密密钥加了 `VITE_` 前缀，结果 Vite 打包时直接把它明文静态替换写进了 `dist/assets/index-xxx.js`，任何用户按 `F12` 看源码一秒偷走！
- **生活化类比**：浏览器里跑的前端 JS 产物就像**贴在商场透明橱窗外面的海报**——你用 `VITE_` 前缀标记的内容，等于主动批准印刷厂把文字印在海报上给全世界的路人看（适合放店名、公开接口地址）；而银行卡密码、数据库密码只能锁在**商场背后的保险柜（Phase 3 后端服务器）**里，绝不能印上橱窗海报！
- **类比边界提醒**：Vite 隐藏非 `VITE_` 前缀变量只是防止你不小心把服务器变量打包进浏览器，绝不意味着前端本地仓库 `.env` 文件里的机密可以提交到 Git；真正需要鉴权保密的第三方调用，必须在后端代理完成（`L20`/`L23`）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 覆盖本课全部 `L2/L3` 核心机制，均保持极简、零外网依赖、100% 确定性输出，且自带真实可复现的 Break-It Lab。

### Demo 1：`demos/L18-D01-testing-library-user-behavior/`
- **包名**：`@ts-expert/demo-l18-d01-testing-library-user-behavior`
- **单一教学目标**：通过 1 个极简习惯打卡提交小表单，完整演示 **Testing Library 面向用户行为的查询优先级（`getByLabelText`/`getByRole`/`queryByRole`/`findByRole`）+ `userEvent` 真实交互 + 异步接口 Mock 成功与 500 故障测试**。
- **剥离的噪音与预计规模**：
  - 剥离路由、TanStack Query、Tailwind、localStorage 与弹窗，仅保留 1 个极简 React 表单组件 `src/check-in-form.tsx`（约 70 行）+ 1 份 Vitest Testing Library 测试套件 `src/check-in-form.test.tsx`（约 85 行）+ 1 个确定性命令行概览脚本 `src/index.ts`（约 25 行）。
- **核心验证脚本**：`pnpm run verify:lesson -- L18`（自动依次执行 `typecheck` → `test` → `start`）。
- **预期输出结构**：
  - `test`：4 条语义清晰的 Testing Library 测试用例全部通过（① 拒绝空输入并呈现无障碍 `role="alert"`；② `userEvent.type` + `click` 提交期间按钮 `disabled` 防重，随后异步 `findByRole("status")` 展示成功回执；③ Mock 接口抛 500 失败后展示告警且保留用户输入方便重试；④ `queryByRole("alert")` 验证修正提交后错误横幅彻底消失）。
  - `start`：打印 `=== L18-D01：Testing Library 查询优先级与三大家族速查 ===` 及推荐运行 `test` 指引。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（抓出无障碍退化）**：将 `src/check-in-form.tsx` 中 `<label htmlFor="habit-title-input">` 的 `htmlFor` 删掉（或改错 ID），运行 `pnpm --filter @ts-expert/demo-l18-d01-testing-library-user-behavior run test`。
    - **预期触发**：Vitest 红灯报错，Testing Library 明确提示 `TestingLibraryElementError: Found a label with the text of: 习惯名称, however no form control was found associated to that label`。
    - **教学领悟**：面向用户的语义查询天然兼任“无障碍质检员”，比 `.input-title` CSS 类名测试更有价值。
  - **实验 2（同步 `getBy` 误测异步更新）**：将 `src/check-in-form.test.tsx` 中等待异步成功提示的 `await screen.findByRole("status")` 改成同步的 `screen.getByRole("status")`，重跑 `test`。
    - **预期触发**：立刻报 `TestingLibraryElementError: Unable to find an accessible element with the role "status"`，并附带当前 DOM 快照显示按钮还处于“提交中...”。
    - **教学领悟**：彻底分清 `getBy`（同步必在）、`queryBy`（断言不存在）与 `findBy`（异步等待）的分工，彻底戒掉手写 `sleep`。

### Demo 2：`demos/L18-D02-vite-env-and-tailwind-guard/`
- **包名**：`@ts-expert/demo-l18-d02-vite-env-and-tailwind-guard`
- **单一教学目标**：用零浏览器噪音的纯 TypeScript 实验室，直观证明 **Vite `VITE_` 环境变量白名单 + Zod 启动校验防线**、**Tailwind CSS 静态类名扫描陷阱（动态拼串丢样式 vs `Record` 静态映射）** 以及 **生产构建分包体积预算体检**。
- **剥离的噪音与预计规模**：
  - 剥离完整 Vite 服务器与打包磁盘 I/O，单文件 `src/index.ts`（约 115 行），仅依赖 `zod`。
- **核心验证脚本**：`pnpm run verify:lesson -- L18`（执行 `typecheck` → `start`）。
- **预期输出结构**：
  - `=== 实验 1：Vite 环境变量安全边界与 Zod 启动校验 ===`（展示自动剥离非 `VITE_` 机密 `DATABASE_URL`、合法配置解析成功、缺必填/非法 URL 启动拦截清单）
  - `=== 实验 2：Tailwind CSS 静态类名扫描陷阱 vs Record 静态映射 ===`（展示动态拼串源码被扫描器漏检 `0` 条样式 vs 静态查表 `100%` 命中全部 3 个状态样式）
  - `=== 实验 3：生产打包分包与首屏体积预算体检 ===`（展示未拆包巨型单 Chunk 超预算告警 vs 拆分 `vendor` + 路由懒加载 `insights` 后首屏达标）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（Zod 拦截错误前端环境变量）**：把 `src/index.ts` 中合法环境变量样本里的 `VITE_API_BASE_URL` 改为 `"api-without-protocol"` 或删掉 `VITE_APP_TITLE`，重跑 `start`。
    - **预期触发**：实验 1 的合法校验立刻转为失败并打印明确的 Zod 中文校验错误路径，把线上 `"undefined/habits"` 扼杀在启动第 0 秒。
  - **实验 2（Tailwind 静态映射表编译期穷尽防呆）**：给 `type BadgeTone = "success" | "warning" | "neutral"` 新增一个 `"danger"` 却漏改 `BADGE_TONE_CLASSES: Readonly<Record<BadgeTone, string>>`，运行 `typecheck`。
    - **预期触发**：`tsc --noEmit` 立刻触发 `TS2741: Property 'danger' is missing in type ...`。
    - **教学领悟**：用静态 `Record` 映射表替代字符串动态拼接，同时赢得“Tailwind 100% 扫描生成 CSS”与“TS 编译期防漏写样式”双重红利。

---

## 6. 实战项目增量规划（P2 升级与正式结项验收）

- **目标项目**：`projects/p2-habit-dashboard-web/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p2-habit-dashboard-web/package.json` — 新增开发依赖 `@testing-library/react`、`@testing-library/user-event`、`@testing-library/jest-dom`（供 Testing Library 面向用户行为组件测试使用）
  - `[新增]` `projects/p2-habit-dashboard-web/vitest.config.ts` — 注册 `src/test/setup.ts` 测试初始化文件（统一挂载 `@testing-library/jest-dom/vitest` 断言扩展与 `afterEach(cleanup)` 自动清场）
  - `[新增]` `projects/p2-habit-dashboard-web/src/test/setup.ts` — Testing Library 断言扩展与自动卸载清场配置
  - `[修改]` `projects/p2-habit-dashboard-web/tsconfig.json` — 将 `vitest.config.ts` 纳入严格类型检查范围（保持继承 `../../tsconfig.base.json`，零放宽）
  - `[新增]` `projects/p2-habit-dashboard-web/src/vite-env.d.ts` — 声明 Vite 客户端 `ImportMetaEnv` 强类型接口
  - `[新增]` `projects/p2-habit-dashboard-web/src/config/env.ts` & `src/config/env.test.ts` — 基于 Zod 的前端环境变量解析与安全默认值模块（支持 `VITE_APP_TITLE`、`VITE_DEFAULT_DELAY_MS`，拒绝泄露非 `VITE_` 变量）及边界单测
  - `[修改]` `projects/p2-habit-dashboard-web/src/index.css` — 落地 Tailwind CSS v4 `@theme` 语义化设计令牌与 `@layer base` 键盘焦点可见环规范
  - `[修改]` `projects/p2-habit-dashboard-web/vite.config.ts` — 配置生产构建 `build.rollupOptions.output.manualChunks`（分离 `react-vendor` 与 `data-vendor`）与合理 `chunkSizeWarningLimit`，实现清晰可审视的打包产物分层
  - `[新增]` `projects/p2-habit-dashboard-web/src/components/insights/HabitInsightsCharts.tsx` & `HabitInsightsCharts.test.tsx` — 零冗余依赖、强类型、无障碍语义化 SVG 数据图表组件（① 按分类达成率交互柱状图，支持点击分类筛选高亮；② 习惯连胜天数横向条形排行榜，防 0 天/空列表除零）与 Testing Library 交互单测
  - `[修改]` `projects/p2-habit-dashboard-web/src/pages/InsightsPage.tsx` — 接入 `HabitInsightsCharts`，实现分类柱状图交互高亮联动明细卡片
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` & `src/main.tsx` — 对 `/insights` 非首屏重图表页面应用 `React.lazy` + `<Suspense>` 路由级代码分割（Code Splitting），并在 `main.tsx` 中通过 `clientEnv` 读取配置参数
  - `[新增]` `projects/p2-habit-dashboard-web/src/flows/habit-checkin-flow.test.tsx` — 基于 Testing Library + `userEvent` 编写面向真实用户行为的核心打卡、表单创建、500 回滚、路由跳转 `/insights` 图表互动、以及 `HabitDetailPage`/`InsightsPage` 加载态 DOM 属性断言完整集成测试套件（清偿 L17 交接备忘项 1）
  - `[修改]` `projects/p2-habit-dashboard-web/src/queries/habit-queries.test.tsx` — 补充 `useHabitDetailQuery` `initialDataUpdatedAt` 真实时间戳继承边界测试（清偿 L17 交接备忘项 2）
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 更新为 **P2 正式结项验收版**工程手册（架构全景、环境变量规范、全量测试与生产构建分包验收指南）
- **项目级验收命令与预期结果**：
  1. `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` → 退出码 `0`（0 报错）
  2. `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` → 全部测试套件（原有 10 套 + 本课新增 `env` / `HabitInsightsCharts` / `habit-checkin-flow` 等）100% 绿灯
  3. `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` → 生产构建成功，终端输出清晰展示 `react-vendor`、`data-vendor` 与懒加载 `InsightsPage` 独立分包及 Gzip 体积
  4. `pnpm run verify:all` → 全仓库全部 Demo + P1 + P2 回归校验全绿

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| React Testing Library 与实现细节（RTL / Implementation Details） | 第 2 节 / 第 3.1 节 | 倡导按真实用户视角测试界面行为的 React 官方生态测试库；实现细节指用户看不见的内部 state 名字、私有函数或 CSS 类名 |
| 查询三大家族与 `screen`（`getBy*` / `queryBy*` / `findBy*` / `screen`） | 第 3.1 节 | `screen` 代表整张渲染出来的页面；`getBy` 同步必找、`queryBy` 查不存在返回 `null`、`findBy` 异步等待出现 |
| 查询优先级、无障碍名称与局部范围（Query Priority / Accessible Name / `getByRole` / `getByLabelText` / `within`） | 第 3.1 节 | 优先按按钮/文本框等角色与屏幕上读出的无障碍名称定位元素；`within(el)` 把查找范围缩小到单张卡片内部 |
| 用户事件模拟器与底层事件派发（`userEvent` / `userEvent.setup()` / `fireEvent`） | 第 3.1 节 | `userEvent` 完整模拟人类聚焦、逐字敲击与禁用拦截的真实浏览器行为；`fireEvent` 仅单发底层事件，测试交互优先用 `userEvent` |
| DOM 语义断言匹配器（`@testing-library/jest-dom` / `toBeInTheDocument` / `toBeDisabled` / `toHaveTextContent` / `toHaveAttribute`） | 第 3.1 节 | 扩展 Vitest `expect()` 的 DOM 专用人话断言包，直接检查元素是否在页面中、是否禁用或包含某文字与属性 |
| 异步等待、测试清场与脆弱测试（`waitFor` / `cleanup` / Flaky Test） | 第 3.2 节 | `waitFor` 轮询重试直到异步断言成立；`cleanup` 每条用例后自动卸载 DOM 防污染；时好时坏靠 `sleep` 碰运气的测试叫脆弱测试 |
| 接口拦截库与测试替身（MSW — Mock Service Worker / Test Double / `vi.spyOn`） | 第 3.2 节 | MSW 在网络层拦截真实 `fetch` 返回模拟响应；测试替身指单测中替换真实仓库的假实现；`vi.spyOn` 监听方法调用次数与参数 |
| 设计令牌、Tailwind `@theme` 与静态类名扫描（Design Token / `@theme` / CSS Custom Property `--*` / Static Class Scanning / `@layer base` / `:focus-visible`） | 第 3.3 节 | 用 `--color-*` 变量统一管理品牌色和间距的设计变量称设计令牌；Tailwind 打包前纯文本扫描完整类名，禁止动态拼串 |
| Vite 客户端环境变量与类型声明（`import.meta.env` / `VITE_` Prefix / `.env` / `vite-env.d.ts` / `ImportMetaEnv`） | 第 3.4 节 | Vite 只把 `VITE_` 开头的公开配置注入浏览器 `import.meta.env`；在 `vite-env.d.ts` 声明类型并用 Zod 校验防 `undefined` 拼错地址 |
| 代码分割、懒加载与构建分包（Code Splitting / `React.lazy` / `<Suspense>` / Chunk / `manualChunks` / Rollup / Gzip / Bundle Budget） | 第 3.4 节 | 把大型前端 JS 拆成多块按需加载的小文件（Chunk），`React.lazy`+`<Suspense>` 实现路由懒加载，`manualChunks` 独立缓存第三方库，用 Gzip 体积设预算门禁 |
| 可缩放矢量图形（SVG — Scalable Vector Graphics / `<svg>` / `<rect>` / `<text>` / `viewBox`） | 第 6 节 | 用数学坐标标签画出的放大永不模糊的网页图形（矩形 `<rect>`、文字 `<text>`、`viewBox` 画布坐标系），原生支持 React 渲染与无障碍朗读 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张）**：
  1. `flowchart TD` — **Testing Library 查询方式与三大家族决策树**（先问“同步必在 / 断言不存在 / 异步等待” → 再按 `getByRole` → `getByLabelText` → `getByText` → `getByTestId` 降级选择）
  2. `flowchart LR` — **Vite 生产构建管线与安全/样式双防线**（`.env` 经 `VITE_` 白名单过滤 + Zod 校验、TSX 源码经 Tailwind 静态类名扫描 + Rollup `manualChunks` / `React.lazy` 拆包 → 输出 `dist/` 产物）
  3. `flowchart LR` — **Phase 2 实战项目 P2（HabitFlow）结项全景架构图**（UI 交互层 → 路由与懒加载层 → TanStack Query 缓存层 → `HabitRepository` 契约层 → 自动化测试与构建质量门禁）
- **高频报错 FAQ 预判（4 条）**：
  1. `TestingLibraryElementError: Found multiple elements with the role "button"`（页面有多个同名按钮，未结合 `{ name }` 或 `within(card)` 缩小范围）
  2. `expect(...).toBeInTheDocument is not a function`（漏引 `@testing-library/jest-dom/vitest` 或未在 `vitest.config.ts` 注册 `setupFiles`）
  3. Tailwind 动态拼接类名（``bg-${color}-500``）在开发/构建后神秘不生效
  4. `import.meta.env.API_URL` 永远为 `undefined`（漏写 `VITE_` 前缀）或误把后端秘钥带 `VITE_` 打进生产包
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① `getByRole` / `queryByRole` / `findByRole` 适用场景精准辨析；② 为什么不能把数据库密钥加 `VITE_` 前缀放在前端 `.env` 中，以及为什么禁止动态拼接 Tailwind 类名
  - 排错/读代码题（2 题）：① 找出一段混用 `fireEvent`、`querySelector(".btn")`、漏 `await` `findByText` 与 `sleep(50)` 的脆弱测试的 4 处缺陷并改写；② 诊断为什么新增一个习惯徽章色调后按钮背景在生产环境变成透明
  - 动手拓展题（1 题）：为 P2 新增一条面向用户的 Testing Library 集成测试——覆盖“编辑习惯配置并动态新增 1 个提醒时段 → 提交保存 → 刷新详情页验证新提醒时段展示”完整闭环
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期，并平稳衔接阶段三 Spec 思维）：
  - **绿灯实践**：按 **“先由人写清业务规格 + 组件 Props/ARIA 契约 + 边界用例清单 → 再让 AI 生成页面与 Testing Library 测试 → 人工按反永真测试与查询优先级清单逐行审查”** 协作；
  - **红灯禁令**：严禁让 AI 靠给所有元素狂塞 `data-testid` 敷衍测试，严禁合并把所有断言写成 `toBeTruthy()` 或靠 `setTimeout` 蒙混过关的 AI 脆弱测试，严禁让 AI 生成 `bg-${x}-500` 动态拼接类名。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（实际 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L18-D01`、`L18-D02`）与具体动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
