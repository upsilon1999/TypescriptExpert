# `L17`：路由架构与服务端状态：React Router v7 + TanStack Query

> **所属阶段**：`Phase 2 - 现代前端工程开发与组件架构` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L10 异步与运行时边界](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L12 React 第一性原理](../L12-browser-and-react-first-principles/02-lesson.md)、[L13 状态与不可变更新](../L13-state-mindset-and-immutable-updates/02-lesson.md)、[L14 副作用与自定义 Hook](../L14-effects-and-custom-hooks/02-lesson.md)、[L15 企业级组件架构](../L15-enterprise-component-architecture/02-lesson.md)、[L16 复杂表单工程](../L16-complex-forms-rhf-and-zod/02-lesson.md)
> **关联 Demo**：`demos/L17-D01-react-router-nested-layout/`、`demos/L17-D02-tanstack-query-optimistic-rollback/` | **关联项目**：`projects/p2-habit-dashboard-web`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话讲清“客户端 UI 状态”与“服务端状态”的 4 个核心分水岭，说明为什么多页面应用不应再用 `useEffect` + 全局 `useState` 手搓异步数据拉取。
- [ ] 使用 React Router v7 的 `BrowserRouter` / `MemoryRouter`、`Routes`、`Route`、`<Outlet />`、`<NavLink>`、`useParams` 与 `useNavigate` 搭建嵌套布局多页应用，实现切换页面外壳不重挂载、动态参数安全收窄及 404 兜底页。
- [ ] 配置 TanStack Query v5 的 `QueryClient` 与统一查询键工厂（`habitKeys`），准确区分 `staleTime` 与 `gcTime`、`isPending` 与 `isFetching`，并手写完整的乐观更新 + 失败自动回滚闭环（`onMutate` → `onError` → `onSettled`）。
- [ ] 将实战项目 `projects/p2-habit-dashboard-web` 升级为“异步 `HabitRepository` 接口层 + TanStack Query 缓存与乐观更新 + 多页面嵌套路由（`/`、`/habits/:habitId`、`/insights`、`*`）”，并通过 `typecheck`、全部 Vitest 测试与 `vite build`。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认上一课的 P2 工程及基础环境处于健康状态：

```powershell
node -v
pnpm -v
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会在当场用大白话和生活例子解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课（`L16`）结束后，我们的 `HabitFlow` 面板已经能新建、编辑、打卡、筛选和保存习惯了。不过产品经理今天提了两个真实企业需求：

1. **多页面拆分**：别把所有东西挤在一个巨型页面里了！用户希望顶栏能切到独立的“今日看板（`/`）”和“数据洞察（`/insights`）”，点击某条习惯的“详情”后打开一个能直接复制网址分享给自己的独立页面（`/habits/habit-morning-run`），输错网址时要有礼貌的 404 提示。
2. **接入异步数据源**：以后数据要从远端后端服务器拉取（有网络延迟、会偶发报错超时），用户点击“打卡”希望**手指一落瞬间变绿**（而不是干等 1 秒转圈），万一网络断了还能**自动退回原样**并弹出重试提醒。

如果硬着头皮用以前学的 `useState` + `useEffect` + 原生 `<a href>` 来拼，立刻会连环踩进 **4 个经典泥坑**：

- **泥坑 1（硬刷新清空内存）**：写了原生 `<a href="/insights">`，每点一次导航，浏览器都会整页发白重新加载，所有 React 内存状态瞬间清零。
- **泥坑 2（重复请求与白屏转圈）**：顶部进度条需要习惯列表，看板主页需要习惯列表，洞察页也需要习惯列表——如果在每个页面各写一个 `useEffect(() => fetch(...))`，同一时刻会发出重复请求；而且从看板切到洞察再切回看板，每次都要重新白屏转圈。
- **泥坑 3（跨页面缓存陈旧撕裂）**：用户在 `/habits/habit-morning-run` 详情页把习惯打完卡，点返回回到 `/`，首页居然还显示着 1 分钟前缓存的旧进度！
- **泥坑 4（假成功“幽灵打卡”）**：为了界面不卡，你在点击时先 `setHabits(...)` 把勾打上了，结果后台接口抛了个 `500`（服务端内部错误）没存进去，屏幕却一直显示“已完成”，用户刷新网页才发现打卡全丢！

今天要学的两大现代前端基石——**React Router v7** 与 **TanStack Query v5**——正是为了从架构底层一举根除这 4 大泥坑。

---

## 3. 核心概念精讲

### 3.1 客户端路由与嵌套布局（React Router v7）

> **新术语解释**：
> - **网址路径（URL / Pathname）与客户端路由（Client-Side Routing）**：网址（URL，Uniform Resource Locator，统一资源定位符）中域名后面的路径部分叫 **Pathname**（如 `/habits/h-1`）。**客户端路由**是指在单页应用（SPA）里，由 JavaScript 拦截点击、修改浏览器地址栏，并让 React 按当前路径切换对应组件树，全程**不向服务器重新下载整张网页、不刷白屏幕**。
> - **React Router v7 路由核心组件（`BrowserRouter` / `MemoryRouter` / `Routes` / `Route`）**：React 生态最主流的路由库。`BrowserRouter` 绑定真实浏览器地址栏；`MemoryRouter` 把路径历史保存在内存数组里（专用于单元测试和无浏览器环境）；`<Routes>` 像总调度台，根据当前路径在内部挑选最匹配的一条 `<Route path="..." element={...} />` 渲染。
> - **嵌套布局、子路由出口与索引路由（Nested Layout / `<Outlet />` / `index` Route）**：把外层顶栏/导航写成一个父级 `<Route element={<DashboardLayout />}>`，子页面写成它的嵌套子 `<Route>`。父组件里放一个 **`<Outlet />`** 标签充当“动态展厅窗口”，React Router 会把当前命中的子页面自动填进 `<Outlet />` 里；带 **`index`** 属性的子路由表示“路径刚好停在父路由本身（如 `/`）时默认展示的子页”。
> - **导航链接与编程式导航（`<Link>` / `<NavLink>` / `isActive` / `end` / `useNavigate`）**：`<Link to="...">` 是不会刷新整页的路由超链接；`<NavLink>` 是增强版 `<Link>`，它的 `className` 可接收回调函数 `({ isActive }) => ...` 自动判断当前是否处于激活高亮态（对根路径 `/` 加 **`end`** 属性可防止它把 `/insights` 也误判成激活）；**`useNavigate()`** 返回导航函数 `navigate("/habits/h-1")`，用于在按钮点击、表单提交后通过代码主动跳转。
> - **动态路由参数、位置钩子与通配兜底路由（Dynamic Route Parameter `:param` / `useParams` / `useLocation` / Wildcard `*` / 404）**：路由路径里以冒号开头的片段（如 `habits/:habitId`）叫**动态路由参数**，可匹配任意 ID，组件内通过 **`useParams<{ habitId: string }>()`** 读取（在严格模式下字段值仍可能为 `undefined`）；**`useLocation()`** 返回当前路由位置对象（可读取 `location.pathname`）；**`path="*"`** 叫通配兜底路由，专门接住所有未匹配的错误网址并展示 **404**（HTTP 规范中表示“资源未找到”的状态码）友好引导页。

**生活化类比（固定商场大厅 + 可切换展厅）**：
- 传统多页网站的 `<a href>` 像“逛完 A 店就走出整栋大楼、重新排队安检，再走进 B 大楼”——每次切换都推倒重来；
- React Router 的嵌套 Layout 像“留在同一座商场的固定大厅（顶栏导航 `DashboardLayout` 始终纹丝不动），只是大厅正中央的主展厅幕布（`<Outlet />`）瞬间切换成了不同主题展区”。

```mermaid
flowchart TD
  Router["BrowserRouter / MemoryRouter<br/>(监听地址栏或内存路径)"]
  Routes["Routes 调度台"]
  Layout["父路由 path='/'<br/>DashboardLayout (顶栏 + NavLink 始终保活)"]
  Outlet["&lt;Outlet /&gt; 子路由展示窗口"]

  P1["index -&gt; DashboardPage<br/>(今日看板 /)"]
  P2["path='habits/:habitId' -&gt; HabitDetailPage<br/>(动态详情 /habits/h-1)"]
  P3["path='insights' -&gt; InsightsPage<br/>(数据洞察 /insights)"]
  P4["path='*' -&gt; NotFoundPage<br/>(404 兜底 /任意未知路径)"]

  Router --> Routes --> Layout --> Outlet
  Outlet --> P1
  Outlet --> P2
  Outlet --> P3
  Outlet --> P4
```

> **类比边界提醒**：商场大厅在你切换展厅时绝不会重新建造，但在浏览器里如果用户**手动按 `F5` 刷新**或在地址栏直接敲 `/habits/habit-morning-run` 回车（这种直接通过完整网址直达深层页面的访问叫**深链，Deep Link**），浏览器依然会先向静态文件服务器请求 `/habits/habit-morning-run`。因此生产部署 SPA 时，服务器必须配置回退规则把所有非静态资源路径都返回同一份 `index.html`，我们将在第 5.1 节详细拆解。

---

### 3.2 核心分水岭：客户端状态 vs 服务端状态

> **新术语解释**：
> - **客户端状态（Client State）**：完全诞生并存活在当前浏览器内存里、同步可读可写、只有当前用户这一端能改的数据。例如：弹窗开没开、筛选关键词、卡片还是表格视图、布局是舒适还是紧凑。
> - **服务端状态（Server State）**：真正的所有权住在远端服务器或持久化存储里、必须通过异步网络/IO 获取、拿到手里那一刻起就随时可能过时、且多个页面/组件可能同时依赖它的共享数据。例如：习惯列表、单条习惯记录、团队成员清单。

**生活化类比（自己桌上的草稿纸 vs 银行远端账本的复印件）**：
- **客户端状态**像**你自己桌上的便利贴**：你亲手写、亲手擦，绝对同步、没人背着你偷偷修改；用 React 的 `useState` / `useReducer` / `Context` 管就恰到好处。
- **服务端状态**像**你从银行柜台打出来的一张余额复印件**：你手里的只是打印那一秒的“本地缓存快照”，随时可能因为你在手机端或另一张页面操作而过时；它要解决的根本不是“怎么在组件里存一个变量”，而是**异步加载、失败重试、跨组件请求去重、缓存保鲜、后台静默更新、失效刷新与乐观回滚**。

| 对比维度 | 客户端 UI 状态（Client State） | 服务端状态（Server State） |
| :--- | :--- | :--- |
| **唯一真相源在哪？** | 当前浏览器内存 | 远端后端数据库 / 异步持久化仓库 |
| **读写方式** | 同步、瞬间完成、不会网络报错 | 异步（`Promise`）、有延迟、随时可能超时/500 |
| **典型例子（以 P2 为例）** | 筛选栏关键词、表单弹窗开关、卡片/表格视图 | 习惯列表 `habits`、单条习惯详情 `habit` |
| **推荐管理工具** | `useState` / `useReducer` / 拆包 `Context` | **TanStack Query v5** |

> **类比边界提醒**：本课 `P2` 还没搭建 Phase 3 的真实 Node.js 后端，我们用一个带异步接口的本地 `HabitRepository` 模拟远端仓库。即便底层暂时存在 `localStorage`，在架构上它依然属于“组件之外的异步外部真相源”，用 TanStack Query 托管后，未来换成真实 `fetch("/api/habits")` 时页面代码几乎一行不用改。

---

### 3.3 TanStack Query v5 缓存机制：`QueryClient`、`queryKey` 与 `staleTime` vs `gcTime`

> **新术语解释**：
> - **TanStack Query（前称 React Query）**：现代 React 处理服务端异步数据缓存、去重与同步的行业事实标准库（当前锁定 v5 版本）。
> - **`QueryClient` 与 `<QueryClientProvider>`**：`QueryClient` 是整个应用的“中央缓存大仓库”，保存所有接口的缓存快照与订阅关系；`<QueryClientProvider client={queryClient}>` 通过 React Context 把这座仓库共享给整棵组件树。
> - **`queryKey` 与查询键工厂（Query Key Factory）**：`queryKey` 是贴在每份缓存上的“唯一门牌号数组”（例如 `["habits", "list"]`、`["habits", "detail", "h-1"]`）。把所有门牌号集中定义在一个只读工厂对象（如 `habitKeys`）里叫 **Query Key Factory**，彻底杜绝在不同文件里手敲字符串把 `"habits"` 拼成 `"habit"` 的惨剧。
> - **`useQuery` 与查询函数（`queryFn`）**：用于声明式拉取服务端数据的核心 Hook，接收对象参数 `{ queryKey, queryFn, staleTime, gcTime, enabled, initialData }`。其中 **`queryFn`** 是返回 `Promise` 的异步取数函数；**`enabled`** 布尔开关控制条件就绪前暂停发请求；**`initialData`** 可在已知列表缓存或静态预览时直接预填首帧数据；**`retry`** 控制请求失败后自动重试次数（单元测试中常设为 `false` 以便立刻观察失败态）。
> - **查询状态标记（`isPending` / `isFetching` / `isError` / `refetch`）**：
>   - `isPending`：当前这份 `queryKey` **还没有任何缓存数据**（首次白板加载，适合展示骨架屏）；
>   - `isFetching`：只要后台有请求正在路上就是 `true`（包括首次加载和“有旧缓存时的后台静默刷新”）；
>   - `isError` + `error`：查询失败标记与错误对象；`refetch()` 用于“点击重新加载”手动触发重试。
> - **新鲜期（`staleTime`）与垃圾回收保留期（`gcTime`）**：
>   - `staleTime`（默认 `0` 毫秒）：数据拉回来后多久之内算**新鲜（`fresh`）**。新鲜期内，任意组件挂载读取同 `queryKey` 都会**零网络请求直接秒拿缓存**；超时后标记为**陈旧（`stale`）**。
>   - `gcTime`（Garbage Collection Time，默认 `5 分钟`，旧版 v4 曾叫 `cacheTime`）：当页面上**最后一个订阅该 `queryKey` 的组件卸载**（变为 `inactive` 非活跃态）后，缓存还能在内存里保留多久才被彻底清理回收。

**生活化类比（便利店冰柜里的鲜牛奶）**：
- **`staleTime`** = 牛奶盒上的“最佳赏味期”。还在赏味期内（`fresh`），新顾客（新挂载的组件）来拿直接递给他，绝不再打电话找工厂进货；一旦过了赏味期（`stale`），店员**不会把牛奶直接倒进下水道让顾客空手而归**，而是**先把冰柜里现有这瓶递给你喝着（界面立刻秒开，不白屏！）**，同时在后台悄悄向工厂补一瓶最新鲜的换上（这就是行业著名的 **Stale-While-Revalidate，先展示陈旧缓存、后台静默更新**策略）。
- **`gcTime`** = “全店连一个关注这款牛奶的顾客都没有了，店员再多留 5 分钟，5 分钟内要是有人回来买还能秒拿，超过 5 分钟就从冰柜彻底下架腾地方”。

```mermaid
stateDiagram-v2
  [*] --> Fetching: 首次挂载 useQuery (isPending=true, isFetching=true)
  Fetching --> Fresh: 请求成功写入缓存 (staleTime 倒计时开始)
  Fetching --> Error: 请求失败且重试耗尽 (isError=true)
  Error --> Fetching: 用户点击 refetch() 重试

  Fresh --> Stale: 超过 staleTime (变为陈旧，数据仍保留可秒显)
  Stale --> BackgroundFetching: 再次挂载或 invalidateQueries (先显旧值, isFetching=true)
  BackgroundFetching --> Fresh: 后台刷新成功，无缝替换新快照

  Fresh --> Inactive: 最后一个订阅组件卸载 (gcTime 倒计时开始)
  Stale --> Inactive: 最后一个订阅组件卸载 (gcTime 倒计时开始)
  Inactive --> Stale: gcTime 到期前有组件重新订阅 (复用缓存)
  Inactive --> [*]: gcTime 到期，垃圾回收清除内存
```

> **类比边界提醒**：现实里过期的牛奶会变质，但网页里短时间陈旧的习惯列表先展示半秒再被后台静默刷新，能极大消除切页闪烁感。唯独在余额支付、抢票库存这类高敏场景，应缩短 `staleTime` 并在写操作后立刻触发刷新。

---

### 3.4 变更操作（`useMutation`）、失效刷新与乐观更新 3 步回滚闭环

> **新术语解释**：
> - **变更操作（Mutation / `useMutation` / `mutationFn` / `mutate` / `mutateAsync` / `reset`）**：凡是会**修改服务端数据**的动作（新增、编辑、打卡、暂停、删除），统称 Mutation。用 `useMutation({ mutationFn, onMutate, onSuccess, onError, onSettled })` 管理：`mutate(变量)` 触发执行（错误由 `onError` 和 `mutation.error` 接管，不会在控制台爆未捕获 Promise 异常）；`mutateAsync(变量)` 返回 `Promise` 供需要手动 `await` 的场景使用；`mutation.reset()` 用于清空错误横幅状态。
> - **缓存失效刷新（`invalidateQueries`）**：通过 `useQueryClient()` 拿到全局 `queryClient` 后，调用 `queryClient.invalidateQueries({ queryKey: habitKeys.all })`，就能按**前缀匹配**把所有以 `["habits"]` 开头的列表和详情缓存一次性标脏并通知活跃页面自动重拉最新数据。
> - **乐观更新与失败回滚（Optimistic Update / Rollback / `onMutate` / `cancelQueries` / `getQueryData` / `setQueryData` / `onError` / `onSettled`）**：
>   - **乐观更新**：假设网络十有八九会成功，不等接口返回，在用户点击瞬间（0ms）就直接修改本地缓存让界面立刻响应；
>   - **完整企业级 3 步舞步（缺一不可）**：
>     1. **`onMutate`（发请求前）**：① `await queryClient.cancelQueries(...)` 叫停正在路上的旧查询（防旧回包晚到一巴掌拍翻乐观值）；② `queryClient.getQueryData(...)` 拍照留存旧快照；③ `queryClient.setQueryData(...)` 写入乐观新状态，并把旧快照作为 `context` 返回；
>     2. **`onError`（请求失败时）**：取出 `onMutate` 返回的 `context.previous`，用 `queryClient.setQueryData(...)` 把界面无损**回滚（Rollback）**回原样，并向用户提示失败原因；
>     3. **`onSettled`（无论成功还是失败，收尾阶段）**：调用 `queryClient.invalidateQueries(...)` 向真相源做一次最终校准对齐。

**生活化类比（手机转账的铅笔临时便签 + 拍照留底）**：
点击“打卡”就像发出一笔业务指令：为了让你 0 毫秒就能看到反馈，前台先拿铅笔把账本改好（`setQueryData`），但动笔前必须先叫停别人正在抄写的旧对账单（`cancelQueries`），并且给原账本拍张照留底（`getQueryData`）。如果银行后台返回 `500` 记账失败，立刻擦掉铅笔字按照片恢复原状（`onError` 回滚）；最后无论成功失败，都要和总行核对一次正式总账（`onSettled` + `invalidateQueries`）。

```mermaid
sequenceDiagram
  actor User as 用户
  participant UI as React 组件
  participant QC as QueryClient 缓存仓库
  participant API as 异步 Repository / 后端接口

  User->>UI: 点击“打卡”按钮
  UI->>QC: 1. onMutate: await cancelQueries(["habits"])
  UI->>QC: 2. onMutate: previous = getQueryData(["habits"])
  UI->>QC: 3. onMutate: setQueryData(["habits"], 乐观新状态)
  QC-->>UI: 0ms 立刻重渲染（徽章与列表瞬间变绿）
  UI->>API: 4. mutationFn: 发出异步打卡请求

  alt 请求成功 (200 OK)
    API-->>UI: 返回权威最新 HabitItem
  else 网络故障 / 服务端报错 (500 Error)
    API--xUI: 抛出 Error("500 模拟网络繁忙")
    UI->>QC: 5. onError: setQueryData(["habits"], context.previous)
    QC-->>UI: 自动回滚恢复原状 + 渲染 role="alert" 报错提示
  end

  UI->>QC: 6. onSettled: invalidateQueries(["habits"])
  QC->>API: 后台拉取权威快照完成最终对齐
```

> **类比边界提醒**：并不是所有表单或按钮都要做乐观更新！像**打卡、点赞、收藏、暂停/恢复**这种高频、规则确定、前端能精准预判结果的小动作，最适合乐观更新；而像**创建新习惯（需要服务端生成正式 ID 与字段校验）、扣款下单、提交审批**这类操作，应老老实实走 `onSuccess` 更新缓存 + `invalidateQueries` 的稳妥路线。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务代码干扰，我们把本课最核心的两大机制拆成了 2 个完全离线、100% 确定性的最小化独立 Demo（均用 `jsdom` + React 19 在命令行秒跑），每个 Demo 都配了 2 组动手改错实验！

### 4.1 Demo 1：React Router v7 嵌套布局、动态参数与 404 兜底实验室

- **所在目录**：`demos/L17-D01-react-router-nested-layout/`
- **本 Demo 只讲透一件事**：证明“父级 `AppLayout` 借助 `<Outlet />` 切换 5 次路由时外壳累计挂载次数永远为 `1`、`<NavLink>` 自动切换高亮、`useParams` 安全收窄空态以及通配 `*` 兜底 404”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run typecheck
pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text

=== 实验 1：初始命中根路由 /（共享 Layout 首次挂载） ===
当前路径: /
高亮导航: 今日看板
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 看板列表（共 2 项）：晨跑 30 分钟 / 精读 TS 文档

=== 实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活） ===
当前路径: /habits/h-1
高亮导航: 晨跑详情
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 习惯详情：晨跑 30 分钟（已连续 12 天）

=== 实验 3：访问不存在的 /habits/h-999（动态参数空态兜底） ===
当前路径: /habits/h-999
高亮导航: 无效详情
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 未找到编号为 h-999 的习惯 | 返回看板

=== 实验 4：访问未知路径 /unknown-page（通配路由 * 404 兜底） ===
当前路径: /unknown-page
高亮导航: 未知路径
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 404 页面走丢了 | 回到首页

=== 实验 5：点击编程式导航 useNavigate('/') 返回首页 ===
当前路径: /
高亮导航: 今日看板
Layout 累计挂载次数: 1
子路由内容 (<Outlet />): 看板列表（共 2 项）：晨跑 30 分钟 / 精读 TS 文档
```

#### 第 2 步：逐段拆解完整源码（零跳步）
先看第 1–44 行（`demos/L17-D01-react-router-nested-layout/src/index.tsx`）：初始化虚拟 DOM 环境并编写共享父级外壳 `AppLayout`：

```tsx
// demos/L17-D01-react-router-nested-layout/src/index.tsx（第 1–44 行）
import { JSDOM } from "jsdom";
import { act, useEffect, type ReactElement } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "HTMLElement", dom.window.HTMLElement);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const { MemoryRouter, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams } =
  await import("react-router");

const HABITS = [
  { id: "h-1", title: "晨跑 30 分钟", streakDays: 12 },
  { id: "h-2", title: "精读 TS 文档", streakDays: 5 },
] as const;

let layoutMountCount = 0;

function AppLayout(): ReactElement {
  const { pathname } = useLocation();
  useEffect(() => {
    layoutMountCount += 1;
  }, []);
  const navCls = ({ isActive }: { readonly isActive: boolean }): string => (isActive ? "active" : "idle");

  return (
    <div>
      <header>
        <span data-path>{pathname}</span>
        <nav>
          <NavLink to="/" end data-link="home" className={navCls}>今日看板</NavLink>
          <NavLink to="/habits/h-1" data-link="h1" className={navCls}>晨跑详情</NavLink>
          <NavLink to="/habits/h-999" data-link="missing" className={navCls}>无效详情</NavLink>
          <NavLink to="/unknown-page" data-link="404" className={navCls}>未知路径</NavLink>
        </nav>
      </header>
      <main data-outlet>
        <Outlet />
      </main>
    </div>
  );
}
```

- **第 11–12 行（为什么用顶层动态导入 `await import(...)`？）**：ES 模块里写在文件最顶部的静态 `import` 会被引擎提前优先加载；而在 Node.js 命令行里跑 `jsdom` 虚拟浏览器实验时，必须**先把 `dom.window` 和 `document` 挂到 `globalThis` 上**，再用**动态导入（Dynamic `import()`）**按顺序加载 `react-router`（Demo 2 同理加载 `@tanstack/react-query`），防止前端库在初始化瞬间误判当前没有浏览器环境。
- **第 23–25 行**：空依赖 `useEffect(..., [])` 仅在 `AppLayout` 首次挂载时把 `layoutMountCount` 加 `1`。后续无论我们点击导航切换多少个页面，你会亲眼看到它始终停在 `1`——这就是嵌套布局“外壳保活不重挂”的铁证。
- **第 33 行**：给根路径 `<NavLink to="/" end ...>` 加上 `end` 属性非常关键！如果不加 `end`，由于所有路径都以 `/` 开头，访问 `/habits/h-1` 时“今日看板”也会跟着亮起来。
- **第 40 行**：`<Outlet />` 是父布局挖给子路由的展示窗口。

接着看第 46–120 行（`demos/L17-D01-react-router-nested-layout/src/index.tsx`）：三个子页面组件、嵌套路由表与 5 步无刷新跳转验证：

```tsx
// demos/L17-D01-react-router-nested-layout/src/index.tsx（第 46–120 行）
function BoardPage(): ReactElement {
  return <section>看板列表（共 {HABITS.length} 项）：{HABITS.map((h) => h.title).join(" / ")}</section>;
}
function HabitDetailPage(): ReactElement {
  const { habitId } = useParams<{ habitId: string }>();
  const navigate = useNavigate();
  const habit = habitId === undefined ? undefined : HABITS.find((item) => item.id === habitId);

  if (habit === undefined) {
    return (
      <section>
        未找到编号为 {habitId ?? "(空)"} 的习惯 |{" "}
        <button type="button" data-back onClick={() => void navigate("/")}>返回看板</button>
      </section>
    );
  }
  return <section>习惯详情：{habit.title}（已连续 {habit.streakDays} 天）</section>;
}
function NotFoundPage(): ReactElement {
  const navigate = useNavigate();
  return (
    <section>
      404 页面走丢了 | <button type="button" data-back onClick={() => void navigate("/")}>回到首页</button>
    </section>
  );
}

const found = dom.window.document.getElementById("root");
if (found === null) throw new Error("未找到 #root 容器");
const rootEl: HTMLElement = found;
const root = createRoot(rootEl);

function printSnapshot(title: string): void {
  const activeLinks = Array.from(rootEl.querySelectorAll("a.active")).map((el) => el.textContent);
  console.log(`\n=== ${title} ===`);
  console.log(`当前路径: ${rootEl.querySelector("[data-path]")?.textContent ?? ""}`);
  console.log(`高亮导航: ${activeLinks.length > 0 ? activeLinks.join(", ") : "(无)"}`);
  console.log(`Layout 累计挂载次数: ${layoutMountCount}`);
  console.log(`子路由内容 (<Outlet />): ${rootEl.querySelector("[data-outlet]")?.textContent ?? "(空)"}`);
}

function clickLink(selector: string): void {
  const target = rootEl.querySelector<HTMLElement>(selector);
  if (target === null) throw new Error(`未找到元素: ${selector}`);
  act(() => {
    target.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  });
}

act(() => {
  root.render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<BoardPage />} />
          <Route path="habits/:habitId" element={<HabitDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
});

printSnapshot("实验 1：初始命中根路由 /（共享 Layout 首次挂载）");
clickLink('[data-link="h1"]');
printSnapshot("实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活）");
clickLink('[data-link="missing"]');
printSnapshot("实验 3：访问不存在的 /habits/h-999（动态参数空态兜底）");
clickLink('[data-link="404"]');
printSnapshot("实验 4：访问未知路径 /unknown-page（通配路由 * 404 兜底）");
clickLink("[data-back]");
printSnapshot("实验 5：点击编程式导航 useNavigate('/') 返回首页");

act(() => root.unmount());
dom.window.close();
```

- **第 50–61 行**：`useParams<{ habitId: string }>()` 返回对象的字段在类型上是 `string | undefined`，因此必须显式判空并在找不到对应记录时渲染友好空态 + 返回按钮。
- **第 91 行**：`new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })` 模拟真实的鼠标左键点击（`button: 0` 代表鼠标左键、`cancelable: true` 允许 React Router 调用 `event.preventDefault()` 拦截默认页面跳转），React Router 内部会校验这些鼠标事件属性才放行客户端导航。
- **第 99–103 行**：子路由路径写相对路径 `"habits/:habitId"`（不带前导斜杠），会自动拼接在父路由 `"/"` 之下。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：注释掉 `<Outlet />`，亲眼见证子页面静默消失**
1. 打开 `demos/L17-D01-react-router-nested-layout/src/index.tsx` 第 `40` 行，将 `<Outlet />` 临时改为 `{/* <Outlet /> */}`。
2. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l17-d01-react-router-nested-layout run start
   ```
3. **你会观察到的真实异常与报错关键词**：
   ```text
   === 实验 1：初始命中根路由 /（共享 Layout 首次挂载） ===
   当前路径: /
   高亮导航: 今日看板
   Layout 累计挂载次数: 1
   子路由内容 (<Outlet />): 
   ...
   Error: 未找到元素: [data-back]
   ```
4. **背后启示**：少写 `<Outlet />` 时 TypeScript 一声不吭，顶栏和地址栏照常工作，但整片子页面区域永远空白！这是新手配完嵌套路由最常抓狂的头号隐形坑。
5. **还原代码**：恢复第 `40` 行 `<Outlet />`。

**实验 2：把路由占位符 `:habitId` 错写成 `:id`，观察参数名失配**
1. 打开 `demos/L17-D01-react-router-nested-layout/src/index.tsx` 第 `101` 行，将 `path="habits/:habitId"` 临时改成 `path="habits/:id"`。
2. 再次运行 `start`，你会看到实验 2 输出变为：
   ```text
   === 实验 2：点击 <NavLink> 跳转 /habits/h-1（动态参数与外壳保活） ===
   当前路径: /habits/h-1
   高亮导航: 晨跑详情
   Layout 累计挂载次数: 1
   子路由内容 (<Outlet />): 未找到编号为 (空) 的习惯 | 返回看板
   ```
3. **背后启示**：`useParams<{ habitId: string }>()` 的泛型只是给编译器的口头声明，运行时 React Router 只认路由字符串里的冒号名字！养成“永远把路由参数当成可能为空、做好空态兜底”的习惯能救命。
4. **还原代码**：将第 `101` 行改回 `path="habits/:habitId"`，重跑 `typecheck` 与 `start` 确认恢复全绿。

---

### 4.2 Demo 2：TanStack Query 请求去重、乐观更新与失败自动回滚实验室

- **所在目录**：`demos/L17-D02-tanstack-query-optimistic-rollback/`
- **本 Demo 只讲透一件事**：零外网模拟确定性异步 API，一次性演练 ① 双组件订阅同一 `queryKey` 自动合并成 1 次请求；② 正常点击打卡 0ms 乐观更新；③ 接口模拟 `500` 失败时 `onError` 自动回滚快照防止“幽灵打卡”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run typecheck
pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：双组件订阅同一 queryKey（请求去重 + 共享缓存） ===
[挂载瞬间] 徽章=加载中... | 主面板=首次加载中... | 报错=无 | 后端真实连胜=4天
[加载完成] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=4天
累计发起 fetchHabitApi 次数: 1（2 个组件共享 1 次请求）

=== 实验 2：乐观更新成功路径（0ms 秒变 → 后端确认校准） ===
[点击后 5ms（接口仍在途）] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=无 | 后端真实连胜=4天
[后端确认并校准后] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=无 | 后端真实连胜=5天

=== 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===
[点击后 5ms（乐观预览）] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=5天
[后端抛 500 回滚后] 徽章=今日已达成 | 主面板=晨跑 30 分钟 | 状态: 已完成 | 连胜: 5 天 | 报错=错误提示: 500 模拟网络繁忙，保存失败 | 后端真实连胜=5天
```

盯紧实验 2 和实验 3 里“点击后 5ms（接口仍在途）”那一行：
- 实验 2 点击后仅过了 `5ms`（后端 `toggleHabitApi` 还要等 `20ms` 才完成，此时 `后端真实连胜=4天`），但 **顶部的 `HeaderBadge` 徽章和主面板居然同时瞬间变成了“今日已达成 · 连胜 5 天”**！因为它们共享同一份 `QueryClient` 缓存！
- 实验 3 打开 `shouldFailNext = true` 模拟后端抛 `500`：点击后 `5ms` 界面先乐观预览为“待打卡 · 4 天”；`20ms` 后后端报错拒绝保存，**`onError` 瞬间把两个组件同步回滚回“今日已达成 · 5 天”**，并在主面板渲染 `role="alert"` 报错提示！

#### 第 2 步：逐段拆解完整源码（零跳步）
先看第 1–48 行（`demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx`）：搭建 `jsdom`、定义 `habitKeys` 查询键工厂与确定性 Mock 异步 API：

```tsx
// demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx（第 1–48 行）
import { JSDOM } from "jsdom";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "HTMLElement", dom.window.HTMLElement);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } =
  await import("@tanstack/react-query");

interface HabitSnapshot {
  readonly id: string;
  readonly title: string;
  readonly completedToday: boolean;
  readonly streakDays: number;
}

const habitKeys = { all: ["habits"] as const };
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const nextHabitState = (prev: HabitSnapshot): HabitSnapshot => ({
  ...prev,
  completedToday: !prev.completedToday,
  streakDays: prev.completedToday ? Math.max(0, prev.streakDays - 1) : prev.streakDays + 1,
});

// 确定性本地 Mock 后端（零外网依赖）
let serverHabit: HabitSnapshot = { id: "h-1", title: "晨跑 30 分钟", completedToday: false, streakDays: 4 };
let fetchCount = 0;
let shouldFailNext = false;

async function fetchHabitApi(): Promise<HabitSnapshot> {
  fetchCount += 1;
  await sleep(15);
  return { ...serverHabit };
}

async function toggleHabitApi(): Promise<HabitSnapshot> {
  await sleep(20);
  if (shouldFailNext) {
    shouldFailNext = false;
    throw new Error("500 模拟网络繁忙，保存失败");
  }
  serverHabit = nextHabitState(serverHabit);
  return { ...serverHabit };
}
```

接着看第 50–116 行（`demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx`）：双组件缓存共享、`useMutation` 乐观更新三步闭环与 3 组对照实验：

```tsx
// demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx（第 50–116 行）
function HeaderBadge(): ReactElement {
  const { data } = useQuery({ queryKey: habitKeys.all, queryFn: fetchHabitApi, staleTime: 30_000 });
  return <span data-badge>{data === undefined ? "加载中..." : data.completedToday ? "今日已达成" : "待打卡"}</span>;
}
function HabitPanel(): ReactElement {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: habitKeys.all, queryFn: fetchHabitApi, staleTime: 30_000 });

  const mutation = useMutation({
    mutationFn: toggleHabitApi,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: habitKeys.all });
      const previous = queryClient.getQueryData<HabitSnapshot>(habitKeys.all);
      if (previous !== undefined) queryClient.setQueryData(habitKeys.all, nextHabitState(previous));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(habitKeys.all, context.previous);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });

  if (isPending || data === undefined) return <p data-status>首次加载中...</p>;
  return (
    <div>
      <p data-status>{data.title} | 状态: {data.completedToday ? "已完成" : "未完成"} | 连胜: {data.streakDays} 天</p>
      <button type="button" data-toggle onClick={() => mutation.mutate()}>切换打卡</button>
      {mutation.isError && <p role="alert">错误提示: {mutation.error.message}</p>}
    </div>
  );
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const found = dom.window.document.getElementById("root");
if (found === null) throw new Error("未找到 #root 容器");
const rootEl: HTMLElement = found;
const root = createRoot(rootEl);

const readUi = (label: string): void =>
  console.log(
    `[${label}] 徽章=${rootEl.querySelector("[data-badge]")?.textContent ?? ""} | 主面板=${rootEl.querySelector("[data-status]")?.textContent ?? ""} | 报错=${rootEl.querySelector('[role="alert"]')?.textContent ?? "无"} | 后端真实连胜=${serverHabit.streakDays}天`,
  );
const flush = async (ms: number): Promise<void> => act(async () => void (await sleep(ms)));
act(() => root.render(<QueryClientProvider client={queryClient}><HeaderBadge /><HabitPanel /></QueryClientProvider>));

console.log("=== 实验 1：双组件订阅同一 queryKey（请求去重 + 共享缓存） ===");
readUi("挂载瞬间");
await flush(35);
readUi("加载完成");
console.log(`累计发起 fetchHabitApi 次数: ${fetchCount}（2 个组件共享 1 次请求）`);

console.log("\n=== 实验 2：乐观更新成功路径（0ms 秒变 → 后端确认校准） ===");
await act(async () => { rootEl.querySelector<HTMLButtonElement>("[data-toggle]")?.click(); await sleep(5); });
readUi("点击后 5ms（接口仍在途）");
await flush(50);
readUi("后端确认并校准后");

console.log("\n=== 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===");
shouldFailNext = true;
await act(async () => { rootEl.querySelector<HTMLButtonElement>("[data-toggle]")?.click(); await sleep(5); });
readUi("点击后 5ms（乐观预览）");
await flush(50);
readUi("后端抛 500 回滚后");

queryClient.clear();
act(() => root.unmount());
dom.window.close();
```

- **第 60–65 行**：`onMutate` 返回 `{ previous }`，TanStack Query 会把它的返回值类型自动推导并注入给 `onError` 的第 3 个参数 `context`，全程零 `any`！
- **第 69 行**：`onSettled` 无论成功还是失败都会执行 `invalidateQueries`，保证本地缓存最终一定向后端真相源靠拢。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：注释掉 `onError` 回滚与 `onSettled` 刷新，亲眼目睹“幽灵打卡”事故**
1. 打开 `demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx` 第 `66–69` 行，将 `onError` 与 `onSettled` 临时注释掉。
2. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l17-d02-tanstack-query-optimistic-rollback run start
   ```
3. **你会看到的真实异常输出关键词**：
   ```text
   === 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===
   [点击后 5ms（乐观预览）] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=无 | 后端真实连胜=5天
   [后端抛 500 回滚后] 徽章=待打卡 | 主面板=晨跑 30 分钟 | 状态: 未完成 | 连胜: 4 天 | 报错=错误提示: 500 模拟网络繁忙，保存失败 | 后端真实连胜=5天
   ```
4. **背后启示**：后端明明拒绝了请求（`后端真实连胜=5天`），前端界面却永久卡在了错误状态（`未完成 | 连胜: 4 天`）！这就是缺少 `onError` 快照回滚的致命数据撕裂。
5. **还原代码**：取消第 `66–69` 行注释恢复原样。

**实验 2：摘掉 `<QueryClientProvider>` 外壳，验证上下文哨兵拦截**
1. 打开 `demos/L17-D02-tanstack-query-optimistic-rollback/src/index.tsx` 第 `93` 行，临时把 `<QueryClientProvider client={queryClient}>...</QueryClientProvider>` 去掉，直接写成 `act(() => root.render(<><HeaderBadge /><HabitPanel /></>));`。
2. 运行 `start`，立刻会看到真实运行时报错：
   ```text
   Error: No QueryClient set, use QueryClientProvider to set one
   ```
3. **背后启示**：TanStack Query 底层用的正是我们在 `L15` 学过的 React Context 哨兵模式。编写任何使用 `useQuery`/`useMutation` 的组件单元测试时，都必须用独立的新 `QueryClient` 包裹测试组件，既防报错又防用例之间缓存互相串味。
4. **还原代码**：改回第 `93` 行原样，执行 `pnpm run verify:lesson -- L17` 确认两个 Demo 全部全绿！

---

## 5. 底层原理剖析（知其所以然）

### 5.1 客户端路由的底层驱动：History API 与 SPA Fallback 真相

> **新术语解释**：
> - **浏览器历史接口（History API / `history.pushState`）**：浏览器原生提供给 JS 的历史栈操作接口，调用 `window.history.pushState(null, "", "/insights")` 可以直接把地址栏改成 `/insights` 并记入后退历史，**却完全不触发网页刷新**。
> - **单页路由回退（SPA Fallback）**：线上静态文件服务器（如 Nginx、Vercel、Cloudflare Pages）收到浏览器直接访问 `/habits/h-1` 的请求时，因为硬盘上并没有叫 `habits/h-1.html` 的真实文件，必须统一把请求“回退”指向根目录的 `index.html`，让浏览器加载 React Router 后由前端匹配页面。

`BrowserRouter` 的底层并不神秘，核心就做了 3 件事：
1. 你点击 `<Link to="/insights">` 时，它拦截 `click` 事件并调用 `event.preventDefault()` 阻止浏览器整页刷新；
2. 它调用 `window.history.pushState(...)` 把地址栏更新为 `/insights`；
3. 它把最新路径写入内部 React Context，触发 `<Routes>` 重新匹配组件树并把 `<Outlet />` 切换为 `<InsightsPage />`；同时监听浏览器的 `popstate` 事件，让你按浏览器“前进/后退”按钮时也能同步切换视图。

这也是为什么 Vite 开发服务器（`pnpm dev`）默认已经帮我们配好了 SPA Fallback，但在 `L40` 容器化上线 Nginx 时，你必须亲手配上一句 `try_files $uri /index.html;`——否则用户一刷新详情页就会吃浏览器原生 404！

### 5.2 TanStack Query 底层如何实现请求去重与跨组件秒同步？

在 `L17-D02` 中，`HeaderBadge` 和 `HabitPanel` 毫无父子传参关系，为什么只发了 1 次请求、而且点一下按钮两边同时变？

> **新术语解释**：
> - **哈希表与 `Map<K, V>`（Hash Table / `Map`）**：JavaScript 内置的高速键值字典容器，按“键（Key）”瞬间查到对应“值（Value）”，不会受普通对象原型链键（如 `toString`）干扰。
> - **查询观察者（`QueryObserver`）**：TanStack Query 每次在组件里调用 `useQuery` 时挂载到对应缓存条目上的“订阅监听器”，负责在缓存更新时精准通知组件重渲染。

1. **确定性序列化键（Deterministic Key Hashing）**：`QueryClient` 内部维护一张 `Map<string, Query>` 哈希表。它会把 `queryKey` 数组（如 `["habits", "list"]`）确定性地序列化成唯一字符串键 `["habits","list"]`（连对象字段顺序都会排序归一化）。
2. **订阅者模式（`QueryObserver`）**：每次组件调用 `useQuery`，都会给这张表里对应门牌号的 `Query` 挂上一个订阅者（`QueryObserver`）。
   - 如果门牌号下**已经有正在途中的 Promise**（`HeaderBadge` 1 毫秒前刚发起），`HabitPanel` 就直接搭顺风车订阅同一个 Promise，绝不发第 2 个请求——这就是**并发请求去重（Request Deduplication）**！
   - 当 `mutation` 调用 `queryClient.setQueryData(habitKeys.lists(), ...)` 时，`Query` 会通知**所有挂在这个门牌号下的订阅者**立刻触发重渲染，所以顶栏徽章、看板卡片、表格行瞬间同步！

### 5.3 异步 Error/Retry 防线与 React Error Boundary 边界分工

> **新术语解释**：
> - **错误边界与降级视图（Error Boundary / Fallback UI / Retry）**：在 React 里专门捕获子组件渲染期抛出异常、防止整棵页面变成惨白屏幕，并改渲染友好兜底界面（Fallback UI）与重试按钮（Retry）的容错机制。

企业级前端必须分清**两类故障**，用对应防线各司其职：
1. **异步请求与写操作故障**（网络断开、`503` 服务不可用、`500` 服务端内部错误）：它们发生在异步 Promise 里，**不会被常规渲染错误边界捕获**，必须通过 TanStack Query 的 `isPending`（加载占位）、`isError` + `refetch()`（一键重试面板）以及 `mutation.error` + `onError` 回滚横幅优雅承接。
2. **渲染期未预期同步异常**（例如第三方组件渲染突然抛错）：由 React 的 Error Boundary（或 React Router 数据路由的 `errorElement`）托底拦截，避免局部小故障拖垮整站。

---

## 6. 实战项目集成（`projects/p2-habit-dashboard-web`）

现在我们把 `projects/p2-habit-dashboard-web` 从“单页 + `useLocalStorage` 同步状态”全面升级为企业级多页面异步缓存架构！

### 第 0 步：确认项目依赖已安装
本课在 `projects/p2-habit-dashboard-web/package.json` 的 `dependencies` 中新增了两个锁定技术栈依赖：
- `"react-router": "^7.5.0"`
- `"@tanstack/react-query": "^5.71.0"`

如果你是手工一步步跟着复现，在仓库根目录执行：
```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web add react-router@^7.5.0 @tanstack/react-query@^5.71.0
```
（仓库内 `package.json` 与 `pnpm-lock.yaml` 已同步更新，直接 `pnpm install` 即可就绪。）

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p2-habit-dashboard-web/package.json` | 新增 `react-router`（v7）与 `@tanstack/react-query`（v5）依赖 |
| `新增` | `projects/p2-habit-dashboard-web/src/api/habit-repository.ts` | 定义异步 `HabitRepository` 接口与复用 `habit-reducer`/`habit-storage-guard` 的本地异步实现 |
| `新增` | `projects/p2-habit-dashboard-web/src/api/habit-repository.test.ts` | 异步增删改查（**CRUD**：Create 创建 / Read 读取 / Update 更新 / Delete 删除）、暂停拒绝打卡、损坏存储告警降级与重置测试 |
| `新增` | `projects/p2-habit-dashboard-web/src/queries/habit-queries.ts` | 统一 `habitKeys` 工厂、`createAppQueryClient`、`useHabitsQuery`/`useHabitDetailQuery` 与带乐观回滚的 Mutations |
| `新增` | `projects/p2-habit-dashboard-web/src/queries/habit-queries.test.tsx` | 验证双组件共享缓存去重与打卡失败自动回滚 |
| `新增` | `projects/p2-habit-dashboard-web/src/queries/HabitRepositoryContext.tsx` | 复用 `L15` 哨兵 Context 注入 `HabitRepository`，避免沿路由逐层透传 |
| `新增` | `projects/p2-habit-dashboard-web/src/layouts/DashboardLayout.tsx` | 共享顶栏、主导航 `<NavLink>`（今日看板 / 数据洞察）、偏好工具栏与 `<Outlet />` |
| `新增` | `projects/p2-habit-dashboard-web/src/pages/DashboardPage.tsx` | 根路由 `/` 看板页：Loading/Error 重试防线、统计卡、客户端筛选、双视图与表单弹窗 |
| `新增` | `projects/p2-habit-dashboard-web/src/pages/HabitDetailPage.tsx` | 动态详情页 `/habits/:habitId`：命中列表缓存秒开、乐观打卡/暂停/编辑与缺失 ID 空态兜底 |
| `新增` | `projects/p2-habit-dashboard-web/src/pages/InsightsPage.tsx` | 数据洞察页 `/insights`：复用共享缓存零重复请求展示分类完成度与频率分布 |
| `新增` | `projects/p2-habit-dashboard-web/src/pages/NotFoundPage.tsx` | 通配路由 `*` 404 友好兜底页面 |
| `修改` | `projects/p2-habit-dashboard-web/src/components/DashboardHeader.tsx` | 新增 `navigation?: ReactNode` 组合插槽与 `isSyncing` 后台同步微标 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.tsx` | 顶层装配 `QueryClientProvider` + `HabitRepositoryProvider` + `DashboardPreferencesProvider` + 嵌套 `<Routes>` |
| `修改` | `projects/p2-habit-dashboard-web/src/main.tsx` | 浏览器入口传入 `delayMs={80}`，启动 `pnpm dev` 可直观观察异步加载与 0ms 乐观打卡 |
| `修改` | `projects/p2-habit-dashboard-web/src/App.test.tsx` | 完整回归 `L12–L16` 能力并新增 `L17` 多页路由、缓存共享、加载重试与 500 乐观回滚测试 |
| `修改` | `projects/p2-habit-dashboard-web/README.md` | 更新路由表与最新目录结构说明 |

### 关键实现步骤与代码解析

#### 步骤 1：面向接口抽象异步仓库层（Repository Pattern）

> **新术语解释**：
> - **仓库模式（Repository Pattern / Async Repository）** —— 在页面组件与底层存储/网络之间加一层统一的异步契约接口（`HabitRepository`），把“数据存在 `localStorage` 还是远端后端接口”彻底藏在接口后面。
> - **REST API（Representational State Transfer API）** —— 现代 Web 后端最主流的 HTTP 接口设计风格，用清晰的资源路径（如 `/api/habits`）搭配标准请求动作（查、增、改、删）读写服务端数据（我们将在 Phase 3 亲手实现）。

看 `projects/p2-habit-dashboard-web/src/api/habit-repository.ts`（第 1–38 行契约定义）：

```ts
// projects/p2-habit-dashboard-web/src/api/habit-repository.ts（第 1–38 行）
import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  DEFAULT_HABIT_FILTERS,
  habitBoardReducer,
  type HabitBoardAction,
  type HabitBoardState,
} from "../state/habit-reducer";
import {
  HABIT_BOARD_STORAGE_KEY,
  isHabitBoardState,
  isHabitItem,
} from "../state/habit-storage-guard";
import type { HabitItem } from "../types/habit";

/**
 * 异步习惯数据仓库契约（Repository Pattern）：
 * 页面与 TanStack Query Hooks 只依赖本接口，而不直接耦合 localStorage 或具体 fetch URL。
 * 未来接入 Phase 3/5 真实 REST API 时，仅需新增一个基于 fetch 的实现即可无缝替换。
 */
export interface HabitRepository {
  listHabits(): Promise<readonly HabitItem[]>;
  getHabitById(habitId: string): Promise<HabitItem | null>;
  toggleCheckIn(habitId: string): Promise<HabitItem>;
  togglePause(habitId: string): Promise<HabitItem>;
  createHabit(payload: HabitConfigPayload): Promise<HabitItem>;
  updateHabit(habitId: string, payload: HabitConfigPayload): Promise<HabitItem>;
  resetHabits(): Promise<readonly HabitItem[]>;
  getStorageWarning(): string | null;
}

export interface LocalHabitRepositoryOptions {
  readonly initialHabits?: readonly HabitItem[];
  /** 本地持久化键名；传 null 时仅使用内存保存（便于只读预览与测试隔离） */
  readonly storageKey?: string | null;
  /** 模拟异步网络延迟毫秒数（浏览器默认可用 120ms，测试默认 0ms） */
  readonly delayMs?: number;
}
```

完整实现位于 `projects/p2-habit-dashboard-web/src/api/habit-repository.ts`（第 40–283 行，全文件共 283 行），它直接复用我们 `L13`/`L16` 写好的 `habitBoardReducer` 业务规则和 `isHabitBoardState` 运行时守卫——零逻辑重复，还向后兼容旧版 `localStorage` 存档格式！

#### 步骤 2：统一 `habitKeys` 工厂与乐观更新回滚 Hooks

看 `projects/p2-habit-dashboard-web/src/queries/habit-queries.ts`（第 1–181 行核心查询、新鲜度继承与复用型乐观更新回滚工厂）：

```ts
// projects/p2-habit-dashboard-web/src/queries/habit-queries.ts（第 1–181 行）
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { HabitRepository } from "../api/habit-repository";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  DEFAULT_HABIT_FILTERS,
  habitBoardReducer,
  type HabitBoardAction,
} from "../state/habit-reducer";
import type { HabitItem } from "../types/habit";

/**
 * 统一 Query Key Factory（查询键工厂）：
 * 杜绝在各页面手敲字符串 ["habits"] 引发拼错漏刷新的经典隐患。
 */
export const habitKeys = {
  all: ["habits"] as const,
  lists: () => [...habitKeys.all, "list"] as const,
  detail: (habitId: string) => [...habitKeys.all, "detail", habitId] as const,
};

export function createAppQueryClient(retry: boolean | number = 1): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function applyOptimisticListAction(
  current: readonly HabitItem[],
  action: HabitBoardAction,
): readonly HabitItem[] {
  return habitBoardReducer(
    { habits: current, filters: DEFAULT_HABIT_FILTERS },
    action,
  ).habits;
}

export function useHabitsQuery(repository: HabitRepository) {
  return useQuery({
    queryKey: habitKeys.lists(),
    queryFn: () => repository.listHabits(),
  });
}

export function useHabitDetailQuery(
  repository: HabitRepository,
  habitId: string | undefined,
) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: habitKeys.detail(habitId ?? "__missing__"),
    enabled: habitId !== undefined && habitId.trim().length > 0,
    queryFn: () => {
      if (habitId === undefined) {
        return Promise.resolve(null);
      }
      return repository.getHabitById(habitId);
    },
    initialData: () => {
      if (habitId === undefined) {
        return undefined;
      }
      const list = queryClient.getQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
      );
      return list?.find((item) => item.id === habitId);
    },
    // 继承列表缓存的真实拉取时间戳，避免把旧列表数据误算成刚拉回来的全新数据
    initialDataUpdatedAt: () =>
      queryClient.getQueryState(habitKeys.lists())?.dataUpdatedAt,
  });
}

interface OptimisticRollbackContext {
  readonly previousList: readonly HabitItem[] | undefined;
  readonly previousDetail: HabitItem | null | undefined;
}

/**
 * 复用型乐观更新 Mutation 内部工厂（完整 3 步快照回滚闭环）：
 * 1. onMutate：先 cancelQueries 防旧查询覆盖，备份 list 与 detail 快照，立即写入乐观新状态；
 *    注意仅当详情缓存原本存在时才同步更新 detail，防止失败回滚后在未挂载详情键上残留脏数据；
 * 2. onError：任一失败时按快照无损回滚 list 与 detail；
 * 3. onSettled：触发 invalidateQueries(["habits"]) 与真相源最终校准。
 */
function useOptimisticHabitMutation(
  mutationFn: (habitId: string) => Promise<HabitItem>,
  buildAction: (habitId: string) => HabitBoardAction,
) {
  const queryClient = useQueryClient();

  return useMutation<HabitItem, Error, string, OptimisticRollbackContext>({
    mutationFn,
    onMutate: async (habitId) => {
      await queryClient.cancelQueries({ queryKey: habitKeys.all });

      const previousList = queryClient.getQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
      );
      const previousDetail = queryClient.getQueryData<HabitItem | null>(
        habitKeys.detail(habitId),
      );
      const action = buildAction(habitId);

      if (previousList !== undefined) {
        const nextList = applyOptimisticListAction(previousList, action);
        queryClient.setQueryData<readonly HabitItem[]>(
          habitKeys.lists(),
          nextList,
        );
        if (previousDetail !== undefined) {
          const optimisticItem = nextList.find((item) => item.id === habitId);
          if (optimisticItem !== undefined) {
            queryClient.setQueryData<HabitItem | null>(
              habitKeys.detail(habitId),
              optimisticItem,
            );
          }
        }
      } else if (previousDetail !== undefined && previousDetail !== null) {
        const [optimisticDetail] = applyOptimisticListAction(
          [previousDetail],
          action,
        );
        if (optimisticDetail !== undefined) {
          queryClient.setQueryData<HabitItem | null>(
            habitKeys.detail(habitId),
            optimisticDetail,
          );
        }
      }

      return { previousList, previousDetail };
    },
    onError: (_error, habitId, context) => {
      if (context === undefined) {
        return;
      }
      if (context.previousList !== undefined) {
        queryClient.setQueryData(habitKeys.lists(), context.previousList);
      }
      if (context.previousDetail !== undefined) {
        queryClient.setQueryData(
          habitKeys.detail(habitId),
          context.previousDetail,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}

export function useToggleCheckInMutation(repository: HabitRepository) {
  return useOptimisticHabitMutation(
    (habitId) => repository.toggleCheckIn(habitId),
    (habitId) => ({ type: "TOGGLE_CHECK_IN", habitId }),
  );
}

export function useTogglePauseMutation(repository: HabitRepository) {
  return useOptimisticHabitMutation(
    (habitId) => repository.togglePause(habitId),
    (habitId) => ({ type: "TOGGLE_PAUSE", habitId }),
  );
}
```

注意看上面这段代码中 **3 处极其老练的企业级细节**：
1. **`initialDataUpdatedAt` 配合 `queryClient.getQueryState(...)`**：当从列表缓存预热详情页时，通过 `initialDataUpdatedAt` 把列表缓存的真实拉取时间戳继承给详情页，防止 25 秒前拉过的旧列表数据被误当成“刚刚 0 秒拉回来的全新数据”而白白延长保鲜期！
2. **仅在详情缓存原本存在时（`if (previousDetail !== undefined)`）才同步乐观改写 `habitKeys.detail(habitId)`**：如果用户从未打开过详情页，直接在看板点打卡并遇到 `500` 失败，这样就不会在未挂载的详情缓存键上凭空残留一条失败后的“幽灵脏数据”；而若用户正在或曾访问过详情页，则顶栏徽章、列表页和详情页三处一起 0ms 响应、失败时一起完美回滚！
3. **复用 `useOptimisticHabitMutation` 内部工厂**：把打卡与暂停的乐观回滚 3 步闭环抽成共享内部 Hook，消除重复样板代码；文件第 183–240 行（全文件共 240 行）包含基于 `onSuccess`（写操作成功后立即同步更新缓存并触发失效刷新）实现的 `useCreateHabitMutation`、`useUpdateHabitMutation` 与 `useResetHabitsMutation`，请直接打开仓库文件对照阅读。

#### 步骤 3：嵌套布局 `DashboardLayout` 与顶层装配 `App.tsx`

看 `projects/p2-habit-dashboard-web/src/layouts/DashboardLayout.tsx`（第 72–124 行核心外壳，全文件共 124 行）：它自己调用 `useHabitsQuery(repository)` 直接复用列表缓存（零重复请求），并用 `<NavLink>` 切换 `/` 与 `/insights`，中间留出 `<Outlet />`：

```tsx
// projects/p2-habit-dashboard-web/src/layouts/DashboardLayout.tsx（第 72–124 行）
/**
 * 嵌套路由共享布局外壳（Layout Route）：
 * 1. 切换 /、/habits/:habitId、/insights、* 时顶栏与导航保持挂载不闪烁；
 * 2. 通过 useHabitsQuery 共享同一份 habitKeys.lists() 缓存，零重复请求实时同步顶栏进度；
 * 3. <Outlet /> 作为子路由动态展示窗口。
 */
export function DashboardLayout({ snapshotDate }: DashboardLayoutProps) {
  const { density } = useDashboardPreferencesState();
  const repository = useHabitRepository();
  const habitsQuery = useHabitsQuery(repository);
  const summary = computeDashboardSummary(habitsQuery.data ?? []);

  const navLinkClass = ({ isActive }: { readonly isActive: boolean }): string =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div
      data-layout-density={density}
      className="min-h-screen bg-slate-50 text-slate-900"
    >
      <DashboardHeader
        appName="HabitFlow 习惯追踪面板"
        snapshotDate={snapshotDate}
        completedTodayCount={summary.completedTodayCount}
        activeHabitsCount={summary.activeHabits}
        isSyncing={habitsQuery.isFetching && !habitsQuery.isPending}
        actions={<PreferencesToolbar />}
        navigation={
          <>
            <NavLink to="/" end data-nav-link="dashboard" className={navLinkClass}>
              今日看板
            </NavLink>
            <NavLink
              to="/insights"
              data-nav-link="insights"
              className={navLinkClass}
            >
              数据洞察
            </NavLink>
          </>
        }
      />

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
```

最后看瘦身后的顶层装配文件 `projects/p2-habit-dashboard-web/src/App.tsx`（完整 121 行源码）：

```tsx
// projects/p2-habit-dashboard-web/src/App.tsx（完整源码，第 1–121 行）
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { BrowserRouter, MemoryRouter, Route, Routes } from "react-router";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "./api/habit-repository";
import { DashboardPreferencesProvider } from "./context/DashboardPreferencesContext";
import { SNAPSHOT_DATE } from "./data/mock-habits";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { HabitDetailPage } from "./pages/HabitDetailPage";
import { InsightsPage } from "./pages/InsightsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { HabitRepositoryProvider } from "./queries/HabitRepositoryContext";
import { createAppQueryClient, habitKeys } from "./queries/habit-queries";
import { HABIT_BOARD_STORAGE_KEY } from "./state/habit-storage-guard";
import type { HabitItem } from "./types/habit";

export interface AppProps {
  /** 静态快照预览数据；传入后自动预热初始缓存并默认关闭持久化 */
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
  /** 本地持久化键名；传 null 时禁用 localStorage，便于测试隔离 */
  readonly storageKey?: string | null;
  /** 异步网络延迟毫秒数（浏览器入口可传入 80ms 体验真实加载态，默认 0ms） */
  readonly delayMs?: number;
  /** 依赖注入：允许外部或单元测试替换为自定义异步 Repository（如模拟 500 故障） */
  readonly repository?: HabitRepository;
  /** 依赖注入：允许单元测试传入独立 QueryClient 隔离缓存 */
  readonly queryClient?: QueryClient;
  /** 传入后使用 MemoryRouter（适用于测试与服务端静态渲染）；未传则使用 BrowserRouter */
  readonly initialEntries?: readonly string[];
}

function RouterShell({
  initialEntries,
  children,
}: {
  readonly initialEntries?: readonly string[] | undefined;
  readonly children: ReactNode;
}) {
  if (initialEntries !== undefined || typeof window === "undefined") {
    return (
      <MemoryRouter initialEntries={[...(initialEntries ?? ["/"])]}>
        {children}
      </MemoryRouter>
    );
  }
  return <BrowserRouter>{children}</BrowserRouter>;
}

/**
 * HabitFlow 应用根装配组件（L17 升级版）：
 * 组合 QueryClientProvider（服务端状态）+ HabitRepositoryProvider（异步仓库接口）
 * + DashboardPreferencesProvider（客户端 UI 偏好）+ React Router v7 嵌套路由表。
 */
export function App({
  habits,
  snapshotDate = SNAPSHOT_DATE,
  storageKey,
  delayMs = 0,
  repository: injectedRepository,
  queryClient: injectedQueryClient,
  initialEntries,
}: AppProps) {
  const resolvedStorageKey =
    storageKey !== undefined
      ? storageKey
      : habits === undefined
        ? HABIT_BOARD_STORAGE_KEY
        : null;

  const [fallbackRepository] = useState<HabitRepository>(() =>
    createLocalHabitRepository({
      ...(habits !== undefined ? { initialHabits: habits } : {}),
      storageKey: resolvedStorageKey,
      delayMs,
    }),
  );
  const activeRepository = injectedRepository ?? fallbackRepository;

  const [fallbackQueryClient] = useState<QueryClient>(() => {
    const client = createAppQueryClient(false);
    // 若调用方显式传入静态 habits 快照（例如 renderToStaticMarkup 预览），预填充缓存以支持同步首帧渲染
    if (habits !== undefined) {
      client.setQueryData<readonly HabitItem[]>(habitKeys.lists(), habits);
    }
    return client;
  });
  const activeQueryClient = injectedQueryClient ?? fallbackQueryClient;

  return (
    <QueryClientProvider client={activeQueryClient}>
      <HabitRepositoryProvider repository={activeRepository}>
        <DashboardPreferencesProvider>
          <RouterShell initialEntries={initialEntries}>
            <Routes>
              <Route
                path="/"
                element={<DashboardLayout snapshotDate={snapshotDate} />}
              >
                <Route
                  index
                  element={
                    <DashboardPage
                      canResetStorage={resolvedStorageKey !== null}
                    />
                  }
                />
                <Route path="habits/:habitId" element={<HabitDetailPage />} />
                <Route path="insights" element={<InsightsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </RouterShell>
        </DashboardPreferencesProvider>
      </HabitRepositoryProvider>
    </QueryClientProvider>
  );
}
```

### 项目级验收命令

在仓库根目录依次执行类型检查、全部 10 套 Vitest 测试与 Vite 生产构建：

```powershell
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck
pnpm --filter @ts-expert/p2-habit-dashboard-web run test
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

预期全部退出码为 `0`（10 个测试文件共 51 条用例全绿，`vite build` 顺利产出 `dist/`）。同时你也可以运行 `pnpm --filter @ts-expert/p2-habit-dashboard-web run dev` 打开浏览器，亲手点击“今日看板 / 数据洞察 / 详情”切换多页路由并感受 0ms 乐观打卡！

---

## 7. 高频报错与踩坑 FAQ

### Q1：报错 `Error: No QueryClient set, use QueryClientProvider to set one`
- **根因解析**：组件里调用了 `useQuery`、`useMutation` 或 `useQueryClient`，但它的外层没有包裹 `<QueryClientProvider client={queryClient}>`——这在单独写组件单元测试时尤其高发。
- **一步步修复法**：
  1. 在应用入口（如 `App.tsx`）最外层包上 `<QueryClientProvider client={queryClient}>`（注意不要在每次重渲染时 `new QueryClient()`，应用 `useState(() => new QueryClient())` 或模块单例稳定引用，否则每次渲染都会清空全部缓存！）；
  2. 在每个 Vitest 测试用例里创建独立的 `createAppQueryClient(false)` 并套上 `<QueryClientProvider>`，测试结束调用 `queryClient.clear()` 防止缓存污染下一条用例。

### Q2：报错 `Error: useRoutes() may be used only in the context of a <Router> component`
- **根因解析**：你在 `<BrowserRouter>` 或 `<MemoryRouter>` 外面直接渲染了 `<Routes>`，或者在 `App` 顶层（`Router` 外面）直接调用了 `useNavigate()` / `useLocation()`。
- **一步步修复法**：
  1. 确保 `<BrowserRouter>`（浏览器端）或 `<MemoryRouter>`（测试端）位于所有 `<Routes>`、`<Link>` 和路由 Hook 的**外层**；
  2. 如果顶层组件自身想用 `useNavigate()`，把 `<Router>` 提到更外层的壳组件（如 `main.tsx` 或外层 `App`），把业务内容抽成内层组件。

### Q3：地址栏路径变了、顶栏导航也高亮了，但页面主体一片空白（或详情页总是显示“未找到习惯”）
- **根因解析**：三个高频元凶：① 父级 Layout 组件忘了写 `<Outlet />`；② 子路由 `path` 写成了不匹配父路径的绝对路径（例如父路由是 `/dashboard`，子路由误写成 `/detail` 而不是相对路径 `detail`）；③ 动态路由占位符名称（如 `path="habits/:id"`）与组件里 `useParams<{ habitId: string }>()` 解构的字段名拼写不一致，导致参数永远拿到 `undefined` 而落入空态。
- **一步步修复法**：
  1. 打开父级 Layout 组件（如 `DashboardLayout.tsx`），检查是否明确渲染了 `<Outlet />`；
  2. 检查 `<Route>` 嵌套结构，确认默认首页写了 `index`，子路由优先写不带前导 `/` 的相对路径（如 `path="habits/:habitId"`）；
  3. 逐字核对路由表里的 `:habitId` 与详情组件里的 `useParams<{ habitId: string }>()` 字段名完全一致。

### Q4：写操作成功了但页面没刷新，或接口报错 500 后界面卡在“假成功”
- **根因解析**：① 不同地方手写 `queryKey` 拼写不一致（比如列表用 `["habits"]`，刷新误写 `["habit"]`），导致 `invalidateQueries` 根本没命中；② 做了乐观更新却漏写了 `onError` 快照恢复或 `onSettled` 校准；③ 把 `useQuery` 返回的 `data` 又抄进本地 `useState` 里，导致缓存更新后本地副本纹丝不动。
- **一步步修复法**：
  1. 强制建立统一的 `habitKeys` Query Key Factory，禁止在页面里手写散装字符串数组；
  2. 写乐观更新时逐条核对 3 件套：`onMutate`（`cancelQueries` + `getQueryData` + `setQueryData`）→ `onError`（恢复快照）→ `onSettled`（`invalidateQueries`）；
  3. 删掉抄存服务端数据的冗余 `useState`，直接从 `query.data` 派生渲染。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请将下面 4 份状态分别归类为 **客户端 UI 状态（Client State）** 或 **服务端状态（Server State）**，并说明各自应该用什么工具管理：
1. 当前习惯详情页 `/habits/h-1` 对应的习惯记录；
2. 习惯表单弹窗是否打开（`isFormModalOpen`）；
3. 顶部导航切换的布局密度（`"comfortable"` / `"compact"`）；
4. 看板与洞察页共同展示的全部习惯列表。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - **服务端状态（交给 TanStack Query）**：第 1 项（单条习惯详情）与第 4 项（全部习惯列表）；
  - **客户端 UI 状态（交给 React `useState` / 拆包 `Context`）**：第 2 项（弹窗开关用局部 `useState`）与第 3 项（全局外观密度用 `DashboardPreferencesContext`）。
- **原理解析**：第 1、4 项的真相源在外部异步仓库/服务端，需要异步加载、缓存共享、失效刷新与乐观回滚；第 2、3 项只在当前浏览器内存生效、同步可控，强行塞进 TanStack Query 反而画蛇添足。

</details>

**题 2**：某查询配置了 `staleTime: 30_000`（30 秒）、`gcTime: 300_000`（5 分钟）。用户在第 0 秒打开看板拉取到数据，第 10 秒切去洞察页，第 45 秒切回看板。请问：第 45 秒切回看板的瞬间，用户会看到白屏 Loading 吗？后台会发请求吗？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**不会看到白屏 Loading**（`isPending === false`），界面会瞬间展示已有缓存；但**后台会静默发一次刷新请求**（`isFetching === true`），等新数据回来后无缝替换。
- **原理解析**：第 45 秒已经超过 `staleTime`（30 秒），数据变为 `stale`（陈旧），所以组件重新挂载时会触发后台静默重拉；但它远未超过 `gcTime`（5 分钟），缓存还在内存冰柜里没被回收，因此遵循 Stale-While-Revalidate 立即展示旧缓存，杜绝闪白屏。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 `useMutation` 代码试图给“标记打卡”做乐观更新，里面藏着 **3 处严重工程隐患**，请逐一指出位置、后果与改法：

```tsx
const mutation = useMutation({
  mutationFn: (habitId: string) => repository.toggleCheckIn(habitId),
  onMutate: (habitId) => {
    const prev = queryClient.getQueryData<readonly HabitItem[]>(["habits", "list"]);
    if (prev !== undefined) {
      queryClient.setQueryData(["habits", "list"], toggleInList(prev, habitId));
    }
  },
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: ["habit"] });
  },
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处隐患逐条拆解**：
  1. **漏掉 `await queryClient.cancelQueries({ queryKey: habitKeys.all })`**：如果点击前正好有一条旧列表查询还在网络路上，旧回包晚 50ms 到达就会把刚乐观更新好的界面盖回旧状态；
  2. **没有返回快照 `return { prev }`，且完全缺失 `onError` 回滚**：一旦后端返回 500 报错，缓存和界面会永远卡在“假打卡成功”的幽灵状态；
  3. **硬编码 `queryKey` 拼写错位，且只在 `onSuccess` 刷新**：`onSuccess` 把 `"habits"` 拼成了 `"habit"` 导致缓存永不失效，且应当放在 `onSettled` 里统一使用 `habitKeys.all` 做最终校准。
- **推荐修复写法**：
```tsx
const mutation = useMutation({
  mutationFn: (habitId: string) => repository.toggleCheckIn(habitId),
  onMutate: async (habitId) => {
    await queryClient.cancelQueries({ queryKey: habitKeys.all });
    const previousList = queryClient.getQueryData<readonly HabitItem[]>(habitKeys.lists());
    if (previousList !== undefined) {
      queryClient.setQueryData(habitKeys.lists(), toggleInList(previousList, habitId));
    }
    return { previousList };
  },
  onError: (_err, _habitId, context) => {
    if (context?.previousList !== undefined) {
      queryClient.setQueryData(habitKeys.lists(), context.previousList);
    }
  },
  onSettled: () => {
    void queryClient.invalidateQueries({ queryKey: habitKeys.all });
  },
});
```

</details>

**题 4**：一位同学在 `DashboardLayout` 里把导航写成了 `<a href="/insights">数据洞察</a>`，结果点击后虽然地址栏真的变成了 `/insights` 且看到了洞察页，但控制台里发现：之前缓存好的 5 条习惯又重新发了一次请求，连用户刚切好的“紧凑密度”也重置回了“舒适”。为什么？怎么修？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **根因解析**：原生 `<a href="/insights">` 会触发浏览器的传统整页导航——卸载当前整张网页的 JS 执行上下文、重新向服务器请求页面并从零执行 `main.tsx`。这会导致 `QueryClient` 内存缓存、`DashboardPreferencesContext` 状态与 `DashboardLayout` 外壳全部销毁重建。
- **修复方法**：将原生 `<a href="/insights">` 替换为 React Router 的 `<NavLink to="/insights">`（或 `<Link to="/insights">`），走 `History API` 客户端无刷新跳转。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请为 `projects/p2-habit-dashboard-web` 设计并实现“**删除习惯（带乐观移除 + 失败自动恢复）**”能力：
- 要求：
  1. 在 `HabitRepository` 接口中思考新增 `deleteHabit(habitId: string): Promise<void>` 方法签名；
  2. 写出带完整 3 步乐观回滚（`cancelQueries` + 备份列表快照 + `setQueryData` 过滤移除该项 + `onError` 还原快照 + `onSettled` `invalidateQueries`）的 `useDeleteHabitMutation(repository)` Hook；
  3. 要求 0 `any`、符合 `exactOptionalPropertyTypes` 严格类型约束。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 先定义清晰接口契约 `deleteHabit(habitId: string): Promise<void>`；
  2. 乐观移除本质是用 `.filter((item) => item.id !== habitId)` 生成不可变新数组写入 `habitKeys.lists()`，同时暂存 `previousList` 与 `previousDetail`；
  3. 如果服务端抛错（例如权限不足或网络断开），在 `onError` 把整条记录原封不动插回原位置；无论成败都在 `onSettled` 校准列表缓存。
- **参考实现**：
```ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { habitKeys } from "./habit-queries";
import type { HabitItem } from "../types/habit";

export interface DeletableHabitRepository {
  deleteHabit(habitId: string): Promise<void>;
}

interface DeleteRollbackContext {
  readonly previousList: readonly HabitItem[] | undefined;
  readonly previousDetail: HabitItem | null | undefined;
}

export function useDeleteHabitMutation(repository: DeletableHabitRepository) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string, DeleteRollbackContext>({
    mutationFn: (habitId) => repository.deleteHabit(habitId),
    onMutate: async (habitId) => {
      await queryClient.cancelQueries({ queryKey: habitKeys.all });

      const previousList = queryClient.getQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
      );
      const previousDetail = queryClient.getQueryData<HabitItem | null>(
        habitKeys.detail(habitId),
      );

      if (previousList !== undefined) {
        queryClient.setQueryData<readonly HabitItem[]>(
          habitKeys.lists(),
          previousList.filter((item) => item.id !== habitId),
        );
      }
      // 仅当详情缓存原本存在时才乐观置空，避免未访问详情页却删除失败时在缓存中残留 null 脏条目
      if (previousDetail !== undefined) {
        queryClient.setQueryData<HabitItem | null>(
          habitKeys.detail(habitId),
          null,
        );
      }

      return { previousList, previousDetail };
    },
    onError: (_error, habitId, context) => {
      if (context === undefined) {
        return;
      }
      if (context.previousList !== undefined) {
        queryClient.setQueryData(habitKeys.lists(), context.previousList);
      }
      if (context.previousDetail !== undefined) {
        queryClient.setQueryData(habitKeys.detail(habitId), context.previousDetail);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **多页不刷屏靠嵌套路由**：外层 Layout 固定外壳 + `<Outlet />` 切换子路由 + `<NavLink>` 管导航高亮 + `*` 兜底 404，杜绝内部跳转乱用原生 `<a href>`。
2. **状态先分清国籍再选工具**：浏览器独占 UI 态留在 `useState`/`Context`，远端异步数据全交给 TanStack Query，绝不把 `query.data` 再抄进 `useState`。
3. **`staleTime` 管保鲜、`gcTime` 管回收**：陈旧缓存先秒显、后台静默更新（Stale-While-Revalidate），统一用 Query Key Factory 彻底消灭键名拼错。
4. **乐观更新三件套缺一不可**：`onMutate`（取消在途查询 + 拍快照 + 0ms 改缓存）→ `onError`（失败无损回滚）→ `onSettled`（`invalidateQueries` 对齐真相源）。
5. **面向异步 Repository 接口编程**：把读写实现隔离在接口后面，不仅让单元测试毫秒级注入 500 故障，也为未来平滑切到真实后端 REST API 铺好路。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 客户端路由、History API 与 SPA 回退（Client-Side Routing / `history.pushState` / SPA Fallback / Deep Link） | 用 JS 改地址栏并切换 React 组件树而不刷新整页；深链刷新需服务器把未知路径回退给 `index.html` |
| React Router v7 路由核心组件（`BrowserRouter` / `MemoryRouter` / `Routes` / `Route`） | 分别监听真实地址栏或内存路径的路由器，以及匹配 URL 渲染对应页面的路由声明表 |
| 嵌套布局、子路由出口与索引路由（Nested Layout / `<Outlet />` / `index` Route） | 多页共享同一外层顶栏壳子，`<Outlet />` 是子路由展示窗口，`index` 指定默认子页 |
| 导航链接、位置钩子与编程式导航（`<Link>` / `<NavLink>` / `isActive` / `end` / `useLocation` / `useNavigate`） | 无刷新跳转链接（`NavLink` 自动判断高亮，根路径需加 `end`）、读取当前路径与代码主动跳转 Hook |
| 动态路由参数与通配兜底路由（Dynamic Route Parameter `:param` / `useParams` / Wildcard `*` / 404） | 冒号占位匹配详情 ID 并用 `useParams()` 判空读取；`*` 兜底接住未知路径展示 404 引导页 |
| 客户端状态与服务端状态（Client State vs Server State） | 客户端状态由浏览器独占同步可靠；服务端状态在远端异步获取、易过时且需缓存同步 |
| TanStack Query、`QueryClient`、`useQueryClient`、`queryKey` 与查询键工厂（Query Key Factory） | React 服务端缓存标准库；`QueryClient` 为中央仓库，`useQueryClient` 取出实例，`queryKey` 是缓存门牌号，集中工厂防拼错 |
| `staleTime`、`gcTime`、`useQuery`、`initialDataUpdatedAt`、`getQueryState` 与查询态（`isPending` / `isFetching` / `isError` / `refetch` / Stale-While-Revalidate） | `staleTime` 管保鲜免请求，`gcTime` 管无人订阅后回收，`initialDataUpdatedAt` 继承旧缓存真实时间戳；陈旧缓存先秒显同时后台静默刷新 |
| `useMutation`、`onSuccess`、缓存失效与乐观更新回滚（Mutation / `invalidateQueries` / Optimistic Update / `onMutate` / `cancelQueries` / `getQueryData` / `setQueryData` / `onError` / `onSettled`） | 专管异步写操作；`onSuccess` 成功后同步缓存，乐观更新配齐取消在途查询、快照留底、失败回滚与收尾失效校准 |
| 异步仓库模式、CRUD 与 REST API（Repository Pattern / Async Repository / CRUD / REST API） | 将数据增删改查（CRUD）抽成统一异步接口层，解耦 UI 页面与 `localStorage` 或未来标准 HTTP 资源接口（REST API）实现 |
| 错误边界、降级视图与 HTTP 故障码（Error Boundary / Fallback UI / Retry / HTTP `500` / `503`） | 拦截异常防止白屏并展示兜底提示与重试按钮；`500` 为服务端内部错、`503` 为服务暂不可用 |
| 哈希表、观察者订阅与动态导入（`Map<K, V>` / `QueryObserver` / Dynamic `import()` / `Parameters<T>`） | `Map` 按键秒查键值表、`QueryObserver` 订阅缓存通知重渲染、`await import(...)` 按执行顺序异步加载模块、`Parameters<T>` 提取函数参数元组 |
| 鼠标事件模拟与 `URL`/`Pathname`（`MouseEvent` / `button: 0` / `cancelable` / Request Deduplication） | 网址中路径部分叫 `pathname`；测试路由链接点击需派发左键可取消冒泡的 `MouseEvent`；同键并发合并称请求去重 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：严查 AI 过时版本幻觉与伪乐观更新）

AI 写 React 路由和数据请求代码时，由于训练语料混杂了大量旧版教程，极容易踩中 **6 个经典版本漂移与架构坑**。你可以先自己画出路由树、`HabitRepository` 接口和 `habitKeys` 工厂，再让 AI 辅助生成页面样板，并用下面这份对抗审查 Prompt 逐项把关：

- **推荐这样用 AI（绿灯行为 · 路由与服务端状态审查 Prompt 模板）**：
  > “我已经定义了本模块的 `HabitRepository` 接口与 `habitKeys` 查询键工厂：`[贴出接口与 habitKeys]`。请审查下面这段 React Router v7 与 TanStack Query v5 代码：`[贴出代码]`，逐项核查以下 6 条红线并指出具体行号：① 是否混用了过时的旧版 API（例如 React Router v5 的 `<Switch>`/`useHistory`，或 TanStack Query v4 的 `cacheTime` 替代 `gcTime`、位置参数 `useQuery(key, fn)` 替代对象参数）？② 内部导航是否误用了原生 `<a href>` 导致整页刷新，或嵌套父 Layout 漏写了 `<Outlet />`？③ 是否还在用 `useEffect` + `useState` 手搓接口请求，或把 `useQuery` 的 `data` 又抄进本地 `useState` 制造双真相源？④ 乐观更新是否配齐了 `await cancelQueries`、`getQueryData` 保存快照、`onError` 回滚以及 `onSettled` `invalidateQueries`，且不会在原本不存在的详情缓存键上残留脏数据？⑤ 动态路由参数 `useParams()` 是否做了判空与查无记录兜底，单测是否每个用例使用独立 `QueryClient`？⑥ 详情页用列表缓存预热 `initialData` 时是否同步传了 `initialDataUpdatedAt`，且自定义 UI 原语（如 `<Card>`）的 `data-*` 属性是否经显式约定的 `dataAttributes` 透传而非静默丢失？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 不分清客户端状态与服务端状态，直接让 AI 把所有状态一把梭塞进全局 Context 或 `useEffect`；
  - ❌ 看到 AI 写完 `setQueryData` 乐观更新却没写 `onError` 回滚，直接照单全收合并代码；
  - ❌ 不核对仓库已安装版本，盲目复制 AI 编造的 `react-router-dom` 旧版配置或不存在的 TanStack Query 参数。

### 下节预告
现在的 `HabitFlow`（P2）已经拥有完整的多页面嵌套路由、异步数据仓库、TanStack Query 缓存与 0ms 乐观更新回滚防线！不过我们至今写组件测试还在手写 `querySelector` 和 `dispatchEvent`，页面数据洞察页也还等着升级更直观的图表展示，而且我们还没审视生产构建产物（Bundle）的体积与环境变量规范。

下一课 **`L18`：前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收）**，我们将引入面向真实用户行为的 **Testing Library** 测试哲学，补全核心打卡流程组件测试与数据可视化升级，并正式完成 **实战项目 P2 结项验收**！下节课见！
