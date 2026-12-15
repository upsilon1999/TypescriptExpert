# Step 1 单课深度分析文档：`L17` - `路由架构与服务端状态：React Router v7 + TanStack Query`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 2 - 现代前端工程开发与组件架构` |
| **课号与目录** | `L17` / `lessons/phase-02-modern-frontend/L17-routing-and-server-state/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p2-habit-dashboard-web` |
| **前序依赖课程** | `L10`（Promise、`async/await` 与异步错误捕获）、`L12`（SPA 单页应用、声明式 UI 与组件树）、`L13`（不可变更新与状态派生）、`L14`（`useEffect` 竞态条件与清理机制）、`L15`（Context 拆包边界与组合插槽）、`L16`（React Hook Form + Zod 表单与 `HabitConfigPayload`） |
| **本课明确不讲（Scope Out）** | 1. React Router v7 的服务端渲染（SSR）/ Framework Mode 文件路由与服务端 `loader`/`action`（本教程前端锁定 Vite SPA 前后端分离路线，详见 `project-spec.md`）；<br/>2. Testing Library（`@testing-library/react` / `userEvent`）、MSW 网络拦截、可视化图表库与 Vite 打包分析（留待下一课 `L18` 专讲并完成 P2 验收）；<br/>3. 真实 HTTP 后端服务器与数据库接口编写（留待 Phase 3 `L19–L24`）；<br/>4. 多角色权限路由守卫与 URL SearchParams 驱动复杂工作台筛选（留待 Phase 5 `L37`）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **分清状态边界**：能用通俗语言说清“客户端 UI 状态（如视图模式、弹窗开关、筛选词）”与“服务端状态（如远程习惯列表、单条记录）”的 4 个核心区别，解释为什么把接口数据硬塞进 `useEffect` + 全局 `useState` 会引发重复请求、陈旧缓存与竞态覆盖。
2. **搭建嵌套客户端路由**：能使用 React Router v7 的 `BrowserRouter`/`MemoryRouter`、`Routes`、`Route`、`<Outlet />`、`<NavLink>` 与 `useParams`，实现切换页面不刷新浏览器、共享顶栏外壳不重挂载、动态参数安全收窄及 404 兜底路由。
3. **驾驭 TanStack Query 缓存与乐观更新**：能配置 `QueryClient`、设计统一 `queryKey` 工厂函数（Query Key Factory）、区分 `staleTime` 与 `gcTime`，并独立编写“点击即响应、失败自动回滚”的 `useMutation` 乐观更新三步闭环（`onMutate` → `onError` → `onSettled`）。
4. **落地异步数据层与多页面 P2**：能将 `projects/p2-habit-dashboard-web` 升级为“异步 `HabitRepository` 接口层 + TanStack Query 缓存与乐观更新 + React Router v7 多页面嵌套路由（`/` 看板页、`/habits/:habitId` 详情页、`/insights` 洞察页、`*` 404 页）”，并通过 `typecheck`、全部 Vitest 测试与 `vite build`。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：客户端路由与嵌套 Layout<br/>(Routes / Outlet / NavLink / useParams / 404)"]
  K2["核心点 2：客户端状态 vs 服务端状态<br/>(为什么不用 useEffect + useState 手搓拉数)"]
  K3["核心点 3：TanStack Query 缓存机制<br/>(QueryClient / queryKey / staleTime vs gcTime / useQuery)"]
  K4["核心点 4：变更、失效刷新与乐观更新<br/>(useMutation / invalidateQueries / onMutate 回滚闭环)"]
  K5["核心点 5：异步 Repository 抽象与错误/加载边界<br/>(面向接口解耦 + Loading/Error 重试防线)"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | SPA 客户端路由、嵌套 `<Outlet />`、`<NavLink>`、动态参数 `:habitId` 与 404 兜底 | `L2 抽象模型` | 商场固定中庭+换展厅类比 + 路由树 Mermaid 图 + 删 `<Outlet />` 改错实验 | `是 (L17-D01)` |
| 2 | 服务端状态与客户端状态的本质分水岭 | `L2 抽象模型` | 自己手里的草稿纸 vs 银行远程账本类比 + 对照表 | `否（融入正反痛点对照与 L17-D02）` |
| 3 | `QueryClient`、层次化 `queryKey`、`staleTime` vs `gcTime`、请求去重与后台静默刷新 | `L3 反直觉陷阱` | 便利店保鲜期 vs 货架下架清理类比 + 状态机图解 + 共享缓存实验 | `是 (L17-D02)` |
| 4 | `useMutation`、`invalidateQueries` 与乐观更新 3 步回滚（`onMutate`/`onError`/`onSettled`） | `L3 反直觉陷阱` | 快递先给“已揽收”回执、异常再冲红类比 + 时序图 + 漏回滚“幽灵打卡”改错实验 | `是 (L17-D02)` |
| 5 | 异步 `HabitRepository` 分层与 Loading/Error/Retry 防线 | `L2 抽象模型` | 电源插座标准接口类比 + P2 多页面异步工程实战 | `否（直接落地 P2 并配完整测试）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为切换网址（URL）就一定会向服务器重新下载整个网页，不理解 `<a href>` 与 `<Link to>` 的区别
- **错误直觉**：看到地址栏从 `/` 变成 `/insights`，以为浏览器一定像普通超链接一样向后台发了新请求并把整个页面刷白重来；于是自己在 React 里随手写 `<a href="/insights">`，结果发现内存里的状态、TanStack Query 缓存全被清空，页面还闪一下白屏。
- **高频卡壳场景**：① 用了原生 `<a>` 标签导致整页硬刷新；② 写了嵌套 `<Route element={<AppLayout />}>` 却忘了在 `AppLayout` 里放 `<Outlet />`，结果地址栏变了、导航栏还在，但中间内容区永远一片空白，完全不知道去哪排查。
- **生活化类比**：传统多页网站（`<a href>`）像“每换一家店就走出商场、重新买票安检再进新楼”；客户端路由（`<Link>` + `<Outlet />`）像“留在同一座商场的固定大厅（Layout），只是中间主展厅的布景（`<Outlet />`）瞬间切换”。
- **类比边界提醒**：商场大厅不会因为你“刷新整栋楼”而消失，但浏览器里一旦用户按 `F5` 硬刷新或在地址栏直接敲 `/habits/h-1` 回车，请求还是会先发给静态文件服务器——所以线上部署 SPA 时，服务器必须配置回退规则把未知路径都返回同一份 `index.html`（SPA Fallback），由前端 React Router 接手解析。

### 盲区 2：觉得“用 `useEffect` + `useState` 发请求不也能拿到数据吗？为什么要多学一个 TanStack Query？”
- **错误直觉**：觉得发个异步请求无非是 `const [data, setData] = useState([])` 加一个 `useEffect`，引入新库只是大厂过度设计。
- **高频卡壳场景**：当应用从单页变成多页路由（看板页 `/` + 详情页 `/habits/h-1` + 洞察页 `/insights`）后，新手手搓 `useEffect` 立刻连环翻车：① 从看板切到洞察再切回看板，每次都要白屏转圈重拉；② 顶部徽章和主体列表同时挂载，发出 2 份完全相同的重复请求；③ 在详情页打完卡返回看板，看板还显示过期的旧数据；④ 切页太快旧请求后返回，触发竞态覆盖（`L14` 的老熟人）；⑤ 每个页面都要复制粘贴 `loading`/`error`/`retry` 样板代码。
- **生活化类比**：客户端状态（弹窗是否打开、卡片还是表格视图）像**你自己桌上的便利贴**，只有你一个人改，永远是最新的；服务端状态（数据库里的习惯列表）像**银行远端账本的复印件**，你手里的只是某一秒的快照，随时可能被另一台设备或另一张页面改旧。TanStack Query 就是一个专业“账本同步管家”，帮你托管复印件缓存、合并重复查账、记录新鲜度、并在你改账后自动通知所有页面更新。
- **类比边界提醒**：TanStack Query 管的是**异步外部真相源的缓存**，绝不是让你把所有 `useState` 都扔掉——像弹窗开关、表单草稿、当前筛选关键词这类只在当前浏览器瞬间存在的客户端 UI 状态，依然必须用 React 的 `useState` / `useReducer` / `Context` 来管。

### 盲区 3：混淆 `staleTime`（新鲜期）与 `gcTime`（垃圾回收保留期），以为“数据过期了就会立刻从屏幕消失变空白”
- **错误直觉**：看到术语 `stale`（陈旧/过期）和 `gcTime`（旧版 v4 叫 `cacheTime`），以为 `staleTime: 0` 就意味着缓存立刻被删掉、每次切页面都要白屏转圈重来。
- **高频卡壳场景**：配置了 TanStack Query 却发现 `isPending` 没再变 `true`、但 `isFetching` 在后台闪动，或者调大 `gcTime` 却奇怪为什么一重新挂载还是发了请求。
- **生活化类比**：把缓存想象成便利店冰柜里的鲜牛奶——**`staleTime` 是“最佳赏味期”**：在保鲜期内（`fresh`），顾客来拿直接给，绝不再找工厂进货；一旦过了赏味期（`stale`），牛奶**并没有倒掉**，店员会先递给你喝着（界面立刻秒开，不白屏！），同时在后台悄悄打电话让工厂补一批新奶（`isFetching: true`）换上。**`gcTime` 才是“彻底没人买之后，隔多久从冰柜下架清空”**：只有当页面上没有任何组件还在订阅这个 `queryKey` 时才开始倒计时，倒计时结束才真正回收内存。
- **类比边界提醒**：牛奶过了赏味期如果变质不能喝，但前端“陈旧缓存先展示、后台静默更新”（Stale-While-Revalidate）是提升体验的刻意设计；唯独涉及极强时效性的场景（如支付余额、抢票余量），应显式缩短 `staleTime` 并在写操作后立刻 `invalidateQueries`。

### 盲区 4：做乐观更新时只管“先改界面爽一下”，忘记取消在途请求（`cancelQueries`）和失败回滚（`onError`）
- **错误直觉**：觉得乐观更新很简单，就是在点按钮时先 `setQueryData` 把勾打上，后台慢慢调接口就行。
- **高频卡壳场景**：① 忘记 `await queryClient.cancelQueries(...)`，结果之前还在路上的旧查询响应比打卡晚到 100 毫秒，一巴掌把刚打上的勾又覆盖回“未完成”；② 忘记在 `onMutate` 返回旧快照并在 `onError` 恢复，结果后端报 500 保存失败，用户的屏幕却永远显示“已打卡 +1”（**幽灵成功**），等刷新浏览器才发现打卡全丢；③ 忘记在 `onSettled` 调 `invalidateQueries`，导致前端推算的 `streakDays` 与后端权威计算值长期漂移。
- **生活化类比**：就像你在手机上给朋友转账，App 为了不让你干等 2 秒，立刻在账单里先贴了一张铅笔写的“已转出 ￥100”临时便签（`onMutate`）；同时必须先叫停旧对账单的抄写以免涂掉新便签（`cancelQueries`），并把旧余额拍照留底（快照 `context`）。如果银行后台返回“余额不足/网络断开”，App 必须立刻擦掉铅笔便签并按照片恢复原余额（`onError` 回滚）；无论成功失败，最后都要和银行对一次正式总账（`onSettled` + `invalidateQueries`）。
- **类比边界提醒**：真实业务中并非所有写操作都适合乐观更新——高确定性高频小操作（点赞、打卡、收藏、切换暂停）非常适合乐观更新；涉及资金扣款、实名认证、复杂服务端生成单号的操作应使用稳妥的“提交中禁用按钮 + 成功后刷新”（悲观更新）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用 `jsdom` + React 19 `createRoot`/`act`（延续 `L13–L16` 零外网、100% 确定性模式），单文件严格控制在 **20–120 行**，并在 `package.json` 显式声明所需依赖（`react-router` / `@tanstack/react-query`、`react`、`react-dom`、`jsdom`）。

### Demo 1：`demos/L17-D01-react-router-nested-layout/`
- **包名**：`@ts-expert/demo-l17-d01-react-router-nested-layout`
- **单一教学目标**：剥离所有网络请求与样式噪音，用 `MemoryRouter` + `<Routes>` + `<Route>` + `<Outlet />` + `<NavLink>` + `useParams` 证明“嵌套 Layout 在多页面跳转时外壳不重新挂载、动态参数安全收窄读取、以及未知路径自动落入 404 兜底页”。
- **剥离的噪音与预计规模**：零样式、零表单、零 TanStack Query、零异步请求；内存放 2 条迷你习惯记录，核心 `src/index.tsx` 预计 **105–118 行**（以 `tsx src/index.tsx` 启动）。
- **核心验证脚本**：`pnpm run verify:lesson -- L17`
- **预期输出结构**：
  - `=== 实验 1：初始命中根路由 /（共享 Layout 首次挂载） ===`（打印当前路径、活跃导航项、`layoutMountCount=1`、子页面列表）
  - `=== 实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活） ===`（打印 `layoutMountCount` 仍为 `1`、读取 `habitId="h-1"` 对应标题）
  - `=== 实验 3：访问不存在的习惯 /habits/h-999（参数收窄空态保护） ===`（打印安全兜底文案“未找到编号为 h-999 的习惯”，零白屏崩溃）
  - `=== 实验 4：访问未知路径 /unknown-page（通配路由 * 404 兜底） ===`（打印 404 视图及返回看板入口）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（漏写 `<Outlet />` 致子页面人间蒸发）**：
    - **实验动作**：在 `AppLayout` 中注释掉 `<Outlet />` 一行并运行 `pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start`。
    - **预期触发**：导航栏和外壳标题依然正常渲染，但所有实验中的 `<main>` 子页面内容全部变为空白字符串，程序完全不报编译错！
    - **教学领悟**：`<Outlet />` 是父路由交给子路由的“展示窗口”，漏写它不会触发 TS 报错，却会让整个子路由树静默消失。
  - **实验 2（动态路由参数名拼写错位）**：
    - **实验动作**：把路由表中的 `path="habits/:habitId"` 误改成 `path="habits/:id"`（而详情组件里仍然写 `useParams<{ habitId: string }>()`），运行 `start`。
    - **预期触发**：访问 `/habits/h-1` 时 `habitId` 在运行时变为 `undefined`，详情页命中空态分支而不是“晨跑 30 分钟”。
    - **教学领悟**：`useParams` 的泛型只是编译期提示（不会在运行时校验 URL 模板），路由占位符 `:habitId` 必须与 `useParams` 解构字段严格同名，且组件永远要把参数当 `string | undefined` 判空处理。

### Demo 2：`demos/L17-D02-tanstack-query-optimistic-rollback/`
- **包名**：`@ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback`
- **单一教学目标**：基于零外网的确定性本地异步 Mock API，用 TanStack Query v5 的 `QueryClient`、`useQuery` 与 `useMutation` 演练“同 `queryKey` 缓存共享去重、乐观更新点击 0ms 立即响应，以及服务端模拟 500 失败时自动回滚至旧快照”。
- **剥离的噪音与预计规模**：零路由、零表单、零 Tailwind；内建一个带可控延迟（20ms）与可控失败开关（`shouldFailNext`）的内存异步 API，核心 `src/index.tsx` 预计 **110–120 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L17`
- **预期输出结构**：
  - `=== 实验 1：两个组件共享同一 queryKey（缓存去重只发 1 次请求） ===`（打印顶部徽章与主列表同读缓存、`fetchCount=1`）
  - `=== 实验 2：乐观更新成功路径（0ms 秒变已完成 → 后端确认后对齐） ===`（打印点击后未等 API 返回前的即时 DOM 状态为“已完成 · 连胜 5 天”，等 API 与 `invalidateQueries` 完成后依然一致）
  - `=== 实验 3：接口模拟 500 失败（乐观先变 → onError 自动回滚防幽灵打卡） ===`（打印点击瞬间乐观切为未完成/已完成，20ms 后后端抛 `500 网络繁忙`，界面自动回滚回真实旧状态并渲染 `role="alert"` 错误提示）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（注释 `onError` 回滚制造“幽灵打卡”事故）**：
    - **实验动作**：注释掉 `onError` 中恢复 `context.previous` 的 `queryClient.setQueryData(...)` 以及 `onSettled` 中的 `invalidateQueries(...)`，重新运行 `start`。
    - **预期触发**：实验 3 中 Mock API 明确抛出 `500 模拟网络故障`，终端却显示界面死死停在“乐观改后的假状态”，与服务端真实状态彻底撕裂！
    - **教学领悟**：没有快照保存与 `onError` 回滚的“伪乐观更新”是严重数据一致性 Bug；完整乐观更新必须成套写齐 `cancelQueries` + `getQueryData` + `setQueryData` + `onError` 回滚 + `onSettled` 校准。
  - **实验 2（删掉 `QueryClientProvider` 观察缺失上下文护栏）**：
    - **实验动作**：在渲染处去掉最外层 `<QueryClientProvider client={queryClient}>` 直接渲染子组件，运行 `start`。
    - **预期触发**：React 立即抛出真实运行时错误，关键词含 `No QueryClient set, use QueryClientProvider to set one`。
    - **教学领悟**：TanStack Query 底层也是通过 React Context（`L15`）向整棵组件树注入单例 `QueryClient` 缓存仓库，每个独立测试也必须新建干净的 `QueryClient` 防跨用例缓存串味。

---

## 6. 实战项目增量规划（`projects/p2-habit-dashboard-web`）

- **目标项目**：`projects/p2-habit-dashboard-web`
- **依赖升级**：在 `projects/p2-habit-dashboard-web/package.json` 的 `dependencies` 中新增：
  - `react-router`（v7 最新稳定版）
  - `@tanstack/react-query`（v5 最新稳定版）
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p2-habit-dashboard-web/src/api/habit-repository.ts` — 定义面向接口的异步 `HabitRepository` 契约（`listHabits`、`getHabitById`、`toggleCheckIn`、`togglePause`、`createHabit`、`updateHabit`、`resetHabits`）及默认 `createLocalHabitRepository` 实现（复用 `habit-reducer.ts` 领域规则与 `habit-storage-guard.ts` 运行时校验，支持可配置异步延迟与错误注入便于演示加载/重试/回滚）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/api/habit-repository.test.ts` — 测试异步读写、损坏存储安全降级、乐观更新前后端数据一致性与故障模拟抛错。
  - `[新增]` `projects/p2-habit-dashboard-web/src/queries/habit-queries.ts` — 定义统一 `habitKeys` Query Key Factory、`createAppQueryClient()` 工厂、`useHabitsQuery`、`useHabitDetailQuery`，以及带**完整乐观更新 + 失败回滚 + `invalidateQueries`** 的 `useToggleCheckInMutation`、`useTogglePauseMutation`，与创建/编辑/重置 Mutation Hooks。
  - `[新增]` `projects/p2-habit-dashboard-web/src/queries/habit-queries.test.tsx` — 验证同 `queryKey` 缓存共享去重、打卡乐观更新成功以及后端失败时自动回滚回旧快照。
  - `[新增]` `projects/p2-habit-dashboard-web/src/layouts/DashboardLayout.tsx` — 嵌套路由共享外壳：承载升级后的 `DashboardHeader`、主导航 `<NavLink>`（`今日看板 /`、`数据洞察 /insights`）、偏好工具栏与 `<Outlet />` 子路由出口（并从共享 `useHabitsQuery` 实时读取顶栏进度，体现跨组件零重复请求缓存共享）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/pages/DashboardPage.tsx` — 根路由 `/` 习惯看板页：呈现异步 Loading 骨架、Error 重试面板、4 张核心统计卡、多维筛选栏（纯客户端状态）、卡片/表格双视图与 `HabitFormModal`（点击“详情”直接路由导航至 `/habits/:habitId`）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/pages/HabitDetailPage.tsx` — 动态路由 `/habits/:habitId` 独立详情页：使用 `useParams()` + `useHabitDetailQuery`，展示单条习惯完整档案、打卡/暂停/编辑配置、提醒时段与返回看板链接；未找到记录时展示清晰空态引导。
  - `[新增]` `projects/p2-habit-dashboard-web/src/pages/InsightsPage.tsx` — 数据洞察路由 `/insights`：复用 `useHabitsQuery` 缓存，按分类与打卡频率聚合展示完成率与分布进度条（为 `L18` 深化可视化图表预留干净路由结构）。
  - `[新增]` `projects/p2-habit-dashboard-web/src/pages/NotFoundPage.tsx` — 通配路由 `*` 404 兜底页，提供返回 `/` 入口。
  - `[修改]` `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` — 扩展可选 `navigation?: ReactNode` 插槽并更新副标题与版本阶段标语（`L17`）。
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.tsx` — 重构为顶层装配层：组合 `QueryClientProvider` + `DashboardPreferencesProvider` + `BrowserRouter`/`MemoryRouter`（支持通过 `initialEntries`、`repository`、`queryClient` Props 注入实现 100% 确定性测试）与 `<Routes>` 嵌套路由表。
  - `[修改]` `projects/p2-habit-dashboard-web/src/App.test.tsx` — 全面升级集成测试，覆盖嵌套路由导航（`/` ↔ `/habits/:habitId` ↔ `/insights` ↔ `*` 404）、异步加载与失败重试、乐观打卡与失败回滚提示、新建/编辑习惯表单提交及双视图切换。
  - `[修改]` `projects/p2-habit-dashboard-web/README.md` — 更新 `L17` 新增目录结构、路由表与异步缓存说明。
- **保留兼容说明**：现有 `use-local-storage.ts`、`use-keyboard-shortcut.ts`、`habit-reducer.ts`、`habit-storage-guard.ts`、`HabitFormModal.tsx`、`ui/*` 与其全部单元测试继续保留并全部通过。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` → 退出码 `0`
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` → 全部测试套件（预计 10 套 60+ 条测试）全绿
  - `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` → Vite 生产构建退出码 `0`

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 客户端路由与 History API（Client-Side Routing / `history.pushState` / SPA Fallback） | 第 3.1 节 | 在单页应用内用 JS 改地址栏并切换 React 组件树而不刷新整页的机制；硬刷新需服务器配置回退到 `index.html` |
| React Router v7 路由核心组件（`BrowserRouter` / `MemoryRouter` / `Routes` / `Route`） | 第 3.1 节 | 监听浏览器真实地址或内存地址（用于测试）的路由器容器，以及匹配当前 URL 并渲染对应页面的路由表声明组件 |
| 嵌套布局、子路由出口与索引路由（Nested Layout / `<Outlet />` / `index` Route） | 第 3.1 节 | 多个页面共用同一外层顶栏/侧边栏壳子，由父路由里的 `<Outlet />` 充当子页面的动态插槽，`index` 标记默认子页 |
| 导航链接与编程式导航（`<Link>` / `<NavLink>` / `isActive` / `useNavigate`） | 第 3.1 节 | 无刷新跳转链接（`NavLink` 额外提供 `isActive` 高亮态），以及在按钮提交或事件回调中用代码触发跳转的 `useNavigate` |
| 动态路由参数与通配兜底路由（Dynamic Route Param `:id` / `useParams` / Wildcard `*` / 404） | 第 3.1 节 | 用 `:habitId` 匹配同类详情页路径并用 `useParams()` 取出参数值；`*` 兜底接住所有未匹配 URL 展示友好 404 页 |
| 客户端状态与服务端状态（Client State vs Server State） | 第 3.2 节 | 客户端状态由浏览器独占且同步可靠（如弹窗开关）；服务端状态存储在远端、异步获取且随时可能过时 |
| TanStack Query、查询客户端与查询键（TanStack Query / `QueryClient` / `QueryClientProvider` / `queryKey` / Query Key Factory） | 第 3.3 节 | React 服务端状态缓存标准库；`QueryClient` 是全局缓存大仓库，`queryKey` 是每份缓存的唯一门牌号，工厂对象防手敲拼错 |
| 数据新鲜期、垃圾回收期与查询状态（`staleTime` / `gcTime` / `fresh` / `stale` / `isPending` / `isFetching` / `isError` / `refetch`） | 第 3.3 节 | `staleTime` 管缓存多久内免请求直接复用，`gcTime` 管无组件订阅后多久销毁内存；`isPending` 表示尚无任何缓存数据，`isFetching` 表示后台正在拉取 |
| 变更操作与缓存失效刷新（Mutation / `useMutation` / `mutate` / `mutateAsync` / `invalidateQueries`） | 第 3.4 节 | 专管增删改等写操作的 Hook；写完后调用 `invalidateQueries` 标记相关缓存失效并自动重拉对齐最新数据 |
| 乐观更新与失败回滚（Optimistic Update / Rollback / `onMutate` / `cancelQueries` / `getQueryData` / `setQueryData` / `onError` / `onSettled`） | 第 3.4 节 | 先假设写操作会成功立即改缓存让 UI 0ms 响应，同时保存旧快照；一旦失败在 `onError` 还原快照，最后在 `onSettled` 与服务端校准 |
| 异步仓库模式（Repository Pattern / Async Repository） | 第 6.1 节 | 把数据读写抽象成统一异步接口层，让页面与 Query Hooks 只依赖接口而不绑死 `localStorage` 或具体 `fetch` 细节 |
| 错误边界与降级视图（Error Boundary / Fallback UI / Retry） | 第 5.3 节 | 拦截异常防止整页白屏崩溃并渲染友好兜底界面与“重新加载”按钮的容错防线（含异步查询错误面板与渲染级错误边界概念） |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid）**：
  1. `flowchart TD` — **React Router v7 嵌套路由树与 `<Outlet />` 渲染映射图**（展示 `DashboardLayout` 固定外框如何通过 `<Outlet />` 在 `/`、`/habits/:habitId`、`/insights`、`*` 间无刷新切换）。
  2. `stateDiagram-v2` — **TanStack Query 单条缓存条目生命周期状态机**（展示 `fetching` → `fresh` → `stale` → `inactive` → `gcTime 到期回收` 以及后台 `Stale-While-Revalidate` 刷新闭环）。
  3. `sequenceDiagram` — **乐观更新成功与失败回滚全链路时序图**（精确刻画用户点击 → `onMutate`（`cancelQueries` + 快照 + `setQueryData` 0ms 渲染）→ 异步 Repository 成功或抛 500 → `onError` 回滚快照 → `onSettled` `invalidateQueries` 最终一致）。
- **高频报错 FAQ 预判（4 条）**：
  1. `No QueryClient set, use QueryClientProvider to set one`（忘记在根组件包 Provider 或单测没套独立 `QueryClientProvider`）
  2. `useRoutes() may be used only in the context of a <Router> component`（在 `BrowserRouter`/`MemoryRouter` 外层调用了路由 Hook 或 `<Routes>`）
  3. 路由切过去了、地址栏也变了，但子页面一片空白（漏写 `<Outlet />` 或路由路径写了错误的前导斜杠 `/`）
  4. 写操作成功后界面数据没更新，或乐观更新失败后变成“幽灵成功”（`queryKey` 拼写不一致、漏调 `invalidateQueries`、或漏写 `onError` 回滚快照）
- **阶梯式自测考点**：
  - 概念辨析题（2 题）：① 区分客户端状态 vs 服务端状态（4 个场景归类）；② 区分 `staleTime` 与 `gcTime`、`isPending` 与 `isFetching` 的真实行为。
  - 排错/读代码题（2 题）：① 找出一段存在“忘记 `cancelQueries` + 忘记 `onError` 回滚 + 拼错 `queryKey`”的 `useMutation` 代码里的 3 个线上隐患；② 诊断为什么用 `<a href="/insights">` 切换页面会导致状态全丢且顶栏闪白。
  - 动手拓展题（1 题）：为 P2 的 `HabitRepository` 与 `habit-queries.ts` 增加“删除习惯”异步方法 `deleteHabit(id)` 与带乐观移除和失败恢复的 `useDeleteHabitMutation`，并写出 Vitest 验证测试。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - 重点针对 AI 在路由与服务端状态上的 5 大高频坏习惯设计审查 Prompt：① 仍惯性用 `useEffect` + `useState` 手搓接口请求而不上 TanStack Query；② 混用 TanStack Query v4 过期 API（如把 `gcTime` 写成旧名 `cacheTime`，或把 `useQuery(key, fn)` 传位置参数而非对象参数）；③ 混用 React Router 旧版 v5 API（如 `<Switch>`、`useHistory`、`component={...}`）；④ 乐观更新漏写 `cancelQueries` 或 `onError` 回滚；⑤ 把服务端数据又复制一份塞进本地 `useState` 制造双真相源撕裂。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L17-D01`、`L17-D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
