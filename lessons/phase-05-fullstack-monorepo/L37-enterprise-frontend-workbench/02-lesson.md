# `L37`：中大型前端工作台架构：权限路由、状态切分与渲染性能治理（P5 验收）

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化`（Phase 5 收官 & `P5` 正式结项验收） | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L13](../../phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/02-lesson.md)、[L15](../../phase-02-modern-frontend/L15-enterprise-component-architecture/02-lesson.md)、[L17](../../phase-02-modern-frontend/L17-routing-and-server-state/02-lesson.md)、[L18](../../phase-02-modern-frontend/L18-testing-library-styles-and-build/02-lesson.md)、[L32](../L32-pnpm-monorepo-and-shared-contracts/02-lesson.md)–[L36](../L36-concurrency-idempotency-and-sse/02-lesson.md) | **关联 Demo**：`demos/L37-D01-permission-routes-and-url-state/`、`demos/L37-D02-virtual-list-and-render-budget/` | **关联项目**：`projects/p5-teamflow-saas`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 基于共享契约包 `WORKSPACE_ROLE_PERMISSIONS` 设计“路由级守卫 + 按钮级裁剪”双层前端权限门控，并清晰阐明“前端隐藏是体验优化，后端鉴权才是安全底线”。
- [ ] 将中大型工作台的混乱数据清晰切分为“服务端状态 / URL 状态 / 全局客户端状态 / 局部 UI 状态”四层，并用 `URLSearchParams` 作为筛选与详情抽屉深链接的唯一真相源（含恶意参数白名单安全回退）。
- [ ] 复现 1 万条任务列表的渲染卡顿，用固定行高虚拟列表（Windowing + `overscan`）与状态下沉（State Colocation）将其治理为恒定 $O(1)$ 节点挂载与零无辜重渲染，并结合路由级懒加载守住 `250 KB` 首屏体积预算。
- [ ] 在 `projects/p5-teamflow-saas` 中完成看板视图、虚拟列表视图、详情抽屉与权限配置页，通过全栈结项验收套件，正式验收交付 **P5 旗舰全栈项目**。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认 `P5` 前序架构处于健康状态：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries
```

> **如果你是第一次看到某个专业名词**：别慌！本课所有首次出现的新术语都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么中大型工作台上线半年就会“越用越卡、越改越乱”？

到了 `L36`，`TeamFlow` 的后端与数据协同已经非常稳健：多租户隔离、6 态 FSM、OpenAPI 强类型 SDK、幂等与乐观锁、SSE 实时推流一应俱全。可当产品经理把前端工作台扩展到 **看板视图 + 万级列表视图 + 详情抽屉 + 权限配置页** 时，团队立刻撞上了四堵墙：

1. **权限白屏与越权惊魂**：普通成员（`member`）把同事发的 `/w/acme-eng/settings/permissions` 链接贴进地址栏，页面要么直接白屏报错，要么竟然把“修改成员角色”的表单画了出来；
2. **筛选条件一刷新全丢**：产品经理花 3 分钟筛出“状态=已阻塞 + 优先级=高 + 关键词=支付”并点开了 `TF-0042` 详情抽屉，想把链接发到群里让开发看——结果同事点开只看到空荡荡的默认看板，按一下 `F5` 连自己也全重置了；
3. **1 万条工单卡死浏览器**：大客户导入 10,000 条历史工单，列表页直接 `tasks.map(...)` 全量塞进 DOM，浏览器主线程瞬间卡死 3 秒；更要命的是，在搜索框里每敲一个字母，顶层大状态一变，10,000 行组件全部跟着重新执行一次！
4. **首屏 JS 越滚越大**：把极少打开的“权限配置”“审计导出”全同步打进首屏主包，普通访客每次打开看板都要多下载几百 KB 用不到的代码。

今天我们就用企业级前端工作台的四把手术刀——**权限路由、四类状态切分（URL 真相源）、虚拟列表与状态下沉、路由懒加载预算**——彻底解决这四大顽疾，并完成 `P5` 的正式结项验收！

---

## 3. 核心概念精讲

### 3.1 权限路由守卫与按钮级权限裁剪

> **新术语解释**：
> - **权限路由守卫（Permission Route Guard）** —— 在进入某个页面路由前，按当前工作区权限矩阵做门禁核验的拦截层；无权访问时显式返回 `403` 友好提示页，绝不静默白屏。
> - **按钮级权限裁剪（Action-Level Permission Gating）** —— 根据当前角色权限动态隐藏或禁用页面内的操作按钮（如只读访客 `viewer` 看不到“新建工单”“归档”按钮）。

**生活化类比**：前端路由守卫和隐藏按钮，就像**写字楼大厅的“非员工禁止入内”指示牌，以及普通访客电梯不亮顶层金库按钮**——它是为了引导正常用户、避免点完报错的糟糕体验；而后端接口的 `WorkspaceMembershipService` 与租户上下文校验，才是**金库门口刷指纹的钢门**。哪怕有人绕过电梯按钮直接爬楼梯（用 `curl` 或浏览器开发者工具发 HTTP 请求），没有后端权限依然会被硬生生拦在 `403`。

> **类比边界提醒**：前端权限门控并非“毫无意义”。配合路由级代码分割（Lazy Loading），把管理页拆成独立分包并在守卫放行后才加载，还能避免把管理端业务代码白白发给普通访客、减轻首屏负担；但架构上**永远不能**把前端隐藏当作安全防线。

### 3.2 前端四类状态切分与 `URLSearchParams` 筛选真相源

> **新术语解释**：
> - **四类状态切分（Four-Way Frontend State Partitioning）** —— 将前端数据按来源和生命周期清晰拆成四层治理，严禁全部揉进同一个全局 Store：
>   1. **服务端状态（Server State）**：工单列表、成员列表、实时 SSE 增量（归 TanStack Query / `TaskBoardRealtimeSync` 管）；
>   2. **URL 状态（URL State）**：筛选条件、视图切换、详情抽屉深链接（归浏览器地址栏 `URLSearchParams` 管）；
>   3. **全局客户端状态（Global Client State）**：当前激活工作区、当前登录身份、主题语言（归轻量 Context 管）；
>   4. **局部 UI 状态（Local UI State）**：搜索框正在输入的未提交草稿、下拉菜单展开态、弹窗内部表单草稿（归最小叶组件 `useState` 管）。
> - **URL 筛选真相源（URL SearchParams as SSOT）** —— 把筛选条件直接读写在地址栏查询参数（如 `?status=blocked&priority=high&q=支付`）中，让“刷新不丢、分享链接即复现、浏览器前进后退自然回溯”成为免费附赠的能力。
> - **详情抽屉深链接（Detail Drawer Deep Linking）** —— 用 `?taskId=TF-0042` 控制右侧详情抽屉开关，同事点开链接即可直达同一张工单详情。

```mermaid
flowchart LR
  URL["URL 状态 (URLSearchParams)<br/>?status=blocked&q=支付&taskId=TF-0042"] --> W["工作台视图投影<br/>看板 / 虚拟列表 / 详情抽屉"]
  SRV["服务端状态<br/>SDK + TaskBoardRealtimeSync (SSE)"] --> W
  AUTH["全局客户端状态<br/>当前工作区 + 角色权限矩阵"] --> GUARD["权限路由守卫 & 按钮裁剪"] --> W
  LOCAL["局部 UI 状态 (下沉到叶组件)<br/>输入框打字草稿 / 悬停态"] -.->|按回车或防抖后提交| URL
```

**生活化类比**：管理工作台状态就像管理一座图书馆——**馆藏书目**归服务端管；**索书号（架位+页码）**写在网址 URL 上，抄给同事就能翻到同一页；**借阅证与馆内灯光**是全局客户端状态；而你手里涂改的**便签草稿**只放自己桌上（局部 UI 状态），绝不贴到全馆公告栏里。

> **类比边界提醒**：不是所有数据都该进 URL！密码、Token、几百字的长表单未提交草稿、鼠标 `hover` 状态绝不能塞进地址栏——否则既泄露敏感信息，又会污染浏览器历史记录。同时，**地址栏属于不可信外部输入边界**，任何人都能手动把 `?status=blocked` 改成 `?status=HACKED`，因此解析 `URLSearchParams` 时必须做白名单校验与安全回退，严禁裸写 `as TaskStatus`！

### 3.3 虚拟列表、状态下沉与 React Profiler 性能治理

> **新术语解释**：
> - **虚拟列表与窗口化渲染（Virtual List / Windowing）** —— 当列表有 10,000 条数据时，不把 10,000 个 DOM 节点全部挂到页面上，而是只渲染当前屏幕视口可见的十几行，并靠容器总高度（`totalHeightPx`）与顶部偏移（`offsetTopPx`）模拟完整滚动条。
> - **缓冲区超扫行数（Overscan Buffer）** —— 在可视区域上下额外多渲染的几行（如上下各 3 行），用于吸收快速拖动滚动条时的绘制延迟、避免边缘白屏闪烁。
> - **渲染性能分析器与火焰图（React Profiler & Flamegraph）** —— React DevTools 提供的性能采样器，用火焰图颜色与宽度直指“某次按键或点击到底触发了哪些组件重渲染、各耗时几毫秒”。
> - **状态下沉与重渲染隔离（State Colocation & Re-render Isolation）** —— 把仅被局部控件消费的高频状态（如搜索框打字草稿）从顶层组件下移到独立子组件，避免一次按键引爆整棵列表树重渲染。

```mermaid
flowchart TD
  TOTAL["外层滚动容器总高度<br/>totalHeightPx = 10,000 × 56px = 560,000px"] --> TOP["上方空白占位<br/>offsetTopPx = startIndex × 56px"]
  TOP --> WIN["真实挂载的可视窗口 + Overscan<br/>仅渲染 ~16 个 DOM 节点 (O(1))"]
  WIN --> BOT["下方空白占位<br/>paddingBottomPx = totalHeightPx - offsetTopPx - visibleCount × 56px"]
```

**生活化类比**：
- **虚拟列表**就像**老式电影胶片放映机**：整卷胶片有 10,000 格（内存数组很轻），但银幕窗口一次只照亮 10 格，外加前后各 3 格预备胶片（`overscan`）。放映机靠 `totalHeightPx` 这根总轨道让观众感觉自己在平滑滚动整卷电影，绝不会把 10,000 格同时铺在 100 米长的墙上。
- **状态下沉**就像**给大楼装分户电闸**：把所有房间的灯都接在总闸上，你在书房按一下开关，整栋楼 10,000 户都跟着闪一下（顶层 Store 存搜索草稿引发重渲染雪崩）；装分户开关后，书房打字只影响书房自己，列表纹丝不动。

> **类比边界提醒**：固定行高虚拟列表的计算复杂度是严格 $O(1)$，但前提是每行高度一致（如 `56px`）；若业务需要每行内容自由折行导致行高不固定，生产中可引入 `@tanstack/react-virtual` 维护实测高度表 + 前缀和二分查找（$O(\log N)$），但核心的窗口切片与高度守恒数学原理完全一致。

---

## 4. 最小化独立 Demo 演练

> 为了剥离浏览器与构建工具胶水噪音，我们将本课最核心的两组机制拆成了 2 个零外部依赖、100% 确定性的独立 Demo。

### 4.1 Demo 1：权限路由守卫与 `URLSearchParams` 筛选真相源实验室

- **所在目录**：`demos/L37-D01-permission-routes-and-url-state/`
- **本 Demo 只讲透一件事**：角色权限矩阵如何同时驱动路由守卫、按钮裁剪与后端兜底，以及 `URLSearchParams` 如何实现深链接双向同步与恶意参数白名单安全回退。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run typecheck
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run test
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：路由级权限守卫（同一路由，不同角色） ===
  [viewer] -> 403 角色 viewer 缺少 member:manage_role 权限，禁止进入 permissions
  [member] -> 403 角色 member 缺少 member:manage_role 权限，禁止进入 permissions
  [admin ] -> 403 角色 admin 缺少 member:manage_role 权限，禁止进入 permissions
  [owner ] -> 200 放行 (permissions)

=== 实验 2：按钮级权限裁剪 vs 后端独立兜底 ===
  [viewer] 可见按钮: (仅只读查看)
  [member] 可见按钮: 新建工单
  [owner ] 可见按钮: 新建工单 / 归档工单 / 成员权限配置
  [绕过UI直调] member 直接 curl 改角色 -> { status: 403, message: '后端硬拦截：403 权限不足（即使绕过前端按钮也无法越权）' }

=== 实验 3：URLSearchParams 筛选/抽屉深链接与恶意参数安全回退 ===
  正常深链解析: {"view":"list","status":"blocked","q":"支付","taskId":"TF-0042"}
  回写规范化 URL: ?view=list&status=blocked&q=%E6%94%AF%E4%BB%98&taskId=TF-0042
  恶意篡改 URL 解析（安全回退）: {"view":"board","status":"all","q":"超时","taskId":null}
  回写净化后 URL: ?q=%E8%B6%85%E6%97%B6
```

#### 第 2 步：核心代码拆解（零跳步）
打开 `demos/L37-D01-permission-routes-and-url-state/src/index.ts`，重点看两段护栏：

```ts
/** 编译期穷尽锁死 4 种角色的权限矩阵（漏写任一角色立刻报 TS2741） */
export const ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, readonly Permission[]>> = {
  owner: ["task:read", "task:create", "task:archive", "member:manage_role"],
  admin: ["task:read", "task:create", "task:archive"],
  member: ["task:read", "task:create"],
  viewer: ["task:read"],
};
```

```ts
/** 3) URLSearchParams 作为筛选与详情抽屉的唯一真相源（地址栏属外部输入，必须白名单校验） */
export function parseFilterFromSearchParams(rawQuery: string): WorkbenchUrlState {
  const params = new URLSearchParams(rawQuery);
  const rawView = params.get("view");
  const rawStatus = params.get("status");
  const rawQ = (params.get("q") ?? "").trim().slice(0, 40);
  const rawTaskId = params.get("taskId");

  return {
    view: rawView !== null && VALID_VIEWS.has(rawView) ? (rawView as ViewMode) : "board",
    status: rawStatus !== null && VALID_STATUSES.has(rawStatus) ? (rawStatus as TaskStatusFilter) : "all",
    q: rawQ,
    taskId: rawTaskId !== null && TASK_ID_PATTERN.test(rawTaskId) ? rawTaskId : null,
  };
}
```

- **第 9–14 行**：外层用 `Readonly<Record<WorkspaceRole, ...>>` 强制穷尽覆盖全部 4 种角色，保证权限矩阵不会因漏配而出现运行时 `undefined`。
- **第 80–91 行**：面对 `?view=evil&status=HACKED&taskId=../../etc/passwd` 这种被篡改的地址栏，白名单 `VALID_VIEWS`、`VALID_STATUSES` 与 `TASK_ID_PATTERN` 将非法值自动回退为 `"board"` / `"all"` / `null`，绝不把脏数据放进界面。

#### 第 3 步：动手改错实验（Break-It Lab）
- **实验 A（编译期穷尽校验）**：打开 `demos/L37-D01-permission-routes-and-url-state/src/index.ts` 第 `13` 行，临时注释掉 `viewer: ["task:read"],`，运行 `pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run typecheck`，你会立刻看到真实编译报错：
  ```text
  src/index.ts(9,14): error TS2741: Property 'viewer' is missing in type '{ owner: ...; admin: ...; member: ...; }' but required in type 'Readonly<Record<WorkspaceRole, readonly Permission[]>>'.
  ```
  **启示**：权限矩阵用 `Record<Role, ...>` 锁死，未来新增角色时编译器会逼你同步配置所有权限点。做完记得还原第 `13` 行！
- **实验 B（运行期 URL 越界穿透）**：打开 `src/index.ts` 第 `88` 行，把 `status` 白名单校验临时改为 `status: (rawStatus ?? "all") as TaskStatusFilter,`，运行 `pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run test`，单测立刻红灯：
  ```text
  AssertionError: expected { view: 'board', …(3) } to deeply equal { view: 'board', status: 'all', …(2) }
  -   "status": "all",
  +   "status": "HACKED",
  ```
  **启示**：`as` 断言在运行时被彻底擦除，无法阻挡恶意 URL 参数！做完记得还原第 `88` 行并重跑 `test` 确认全绿。

---

### 4.2 Demo 2：1 万条虚拟列表、状态下沉与首屏分包预算实验室

- **所在目录**：`demos/L37-D02-virtual-list-and-render-budget/`
- **本 Demo 只讲透一件事**：用精确数学指标对照 10,000 条全量渲染 vs 虚拟滚动、顶层大状态雪崩 vs 状态下沉隔离、以及同步打包 vs 路由懒加载首屏预算。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run typecheck
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run test
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run start
```

**预期输出：**

```text
=== 实验 1：10,000 条工单全量渲染 vs 虚拟列表（视口 560px / 行高 56px / overscan 3） ===
  全量渲染 DOM 行节点数: 10000（首屏直接阻塞主线程排版）
  虚拟列表 [顶部 scrollTop=0]      挂载行数: 13 (索引 0..12), offsetTop=0px, totalHeight=560000px
  虚拟列表 [中段 scrollTop=280000] 挂载行数: 16 (索引 4997..5012), offsetTop=279832px, paddingBottom=279272px

=== 实验 2：React Profiler 视角 — 连续输入 5 个搜索字符的重渲染对比 ===
  [反例] 顶层大状态存搜索草稿 -> 累计组件渲染次数: 50005
  [正例] 搜索草稿状态下沉隔离 -> 搜索框渲染: 5 次, 列表行重渲染: 0 次

=== 实验 3：路由级懒加载代码分割与首屏预算体检（预算 <= 250 KB） ===
  全量打入主包: 540 KB -> 超出预算!
  路由懒加载首屏: 180 KB (瘦身 66.7%) -> 预算达标: true
  用户点击权限设置页后按需加载模块: PermissionsSettingsModule
```

#### 第 2 步：核心代码拆解（零跳步）
打开 `demos/L37-D02-virtual-list-and-render-budget/src/index.ts`，看清虚拟窗口的 5 行核心公式：

```ts
  const maxScrollTop = Math.max(0, totalHeightPx - viewportHeightPx);
  const clampedScrollTop = Math.min(Math.max(0, input.scrollTopPx), maxScrollTop);
  const rawStart = Math.floor(clampedScrollTop / itemHeightPx);
  const visibleRows = Math.ceil(viewportHeightPx / itemHeightPx);

  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(totalCount, rawStart + visibleRows + overscan);
  const visibleCount = endIndex - startIndex;
  const offsetTopPx = startIndex * itemHeightPx;
  const paddingBottomPx = totalHeightPx - offsetTopPx - visibleCount * itemHeightPx;
```

- 注意高度守恒恒等式：`offsetTopPx + visibleCount * itemHeightPx + paddingBottomPx === totalHeightPx`。在中段 `scrollTop=280000` 时，`279832 + 16 * 56 + 279272 = 560000`，滚动条总长度一像素不差，但页面上只挂了 `16` 个真实 DOM 节点！

#### 第 3 步：动手改错实验（Break-It Lab）
- **实验 A（虚拟列表滚动条高度塌陷）**：打开 `demos/L37-D02-virtual-list-and-render-budget/src/index.ts` 第 `43` 行，把 `totalHeightPx` 改为 `totalHeightPx: visibleCount * itemHeightPx`，运行 `pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run test`，立刻触发失败：
  ```text
  AssertionError: expected 560000 to be 896 // Object.is equality
  - 896
  + 560000
  ```
  **启示**：少了全量总高撑起滚动容器，1 万条列表的滚动条瞬间塌陷成 `896px` 彻底无法滚动。做完记得还原第 `43` 行！
- **实验 B（漏设路由懒加载导致首屏超预算）**：打开 `src/index.ts` 第 `79` 行，将 `settings-permissions` 的 `lazy: true` 改为 `lazy: false`，运行 `test` 立刻拦截：
  ```text
  AssertionError: expected 340 to be 180 // Object.is equality
  - 180
  + 340
  ```
  **启示**：一个低频管理页面同步打进主包就会把首屏体积推高到 `340 KB`（远超 `250 KB` 预算）。做完记得改回 `lazy: true` 并重跑 `test` 确认全绿！

---

## 5. 底层原理剖析：如何把本课架构无缝接入 React 19 / React Router v7 生产工作台？

你可能会问：“我们在 `apps/web` 里把路由守卫、URL 解析、虚拟窗口引擎和四大视图模型都写成纯 TypeScript 模块，真正挂到 React 19 页面里时该怎么衔接？”

这正是中大型前端团队推崇的 **“薄 UI 壳 + 厚纯函数架构层”** 模式：
1. **权限路由守卫接 React Router v7**：在路由配置里写一个 `<PermissionRouteGuard>` 包装组件，把 `useLocation().pathname` 与当前工作区 `role` 传给 `evaluateWorkbenchRoute(pathname, role)`；返回 `allowed: false` 时直接渲染 `<Forbidden403Page reason={result.reason} />`，返回 `allowed: true` 时再渲染 `<Suspense fallback={<Skeleton />}><LazyPermissionsPage /></Suspense>`。这样无权用户连管理页面的 JS 分包都不会下载！
2. **URL 状态接 `useSearchParams()`**：组件里不再另建 `useState` 存筛选条件，而是直接 `const [searchParams, setSearchParams] = useSearchParams()`，用 `parseWorkbenchSearchParams(searchParams.toString())` 派生只读 `filter`；修改筛选或打开详情抽屉时，把新状态用 `serializeWorkbenchSearchParams(next)` 写回 `setSearchParams`，单向数据流彻底消灭“双真相源”死循环。
3. **虚拟列表接容器 `onScroll`**：外层定高滚动容器 `style={{ height: viewportHeightPx, overflowY: "auto" }}` 监听 `onScroll` 更新 `scrollTopPx`，内部撑高盒 `style={{ height: window.totalHeightPx, position: "relative" }}` 中只遍历 `visibleRows` 渲染十几行（每行 `style={{ position: "absolute", top: row.topPx, height: 56 }}`）。
4. **用 React Profiler 做实证调优**：打开浏览器 React DevTools 的 **Profiler** 面板，勾选 *Record why each component rendered*，在搜索框打 5 个字再点停止。如果你看到整个列表子树亮起一片黄色并提示 *Parent component rendered*，不要急着到处套 `React.memo`，优先把输入框的 `draftText` 状态**下沉**到独立的 `<SearchInput />` 组件里，重测一次你会看到列表子树直接变灰（0 次重渲染）！

---

## 6. 实战项目集成与 `P5` 正式结项验收（`projects/p5-teamflow-saas/`）

本课为 `TeamFlow SaaS` 补齐了最后一块拼图——中大型前端工作台架构，并新增端到端全栈结项验收套件，正式完成 **Phase 5 & P5 旗舰项目结项验收**！

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/workbench/route-guard.ts` | 声明式工作台路由表、基于共享 `WORKSPACE_ROLE_PERMISSIONS` 的路由级权限守卫（显式 `403`/`404`）、导航裁剪与 `250 KB` 首屏分包预算体检 |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/workbench/url-filter-state.ts` | `URLSearchParams` 双向解析与规范化序列化，白名单校验 `status`/`priority`/`taskId`，杜绝恶意 URL 崩溃 |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/workbench/virtual-list.ts` | 固定行高 $O(1)$ 虚拟窗口计算引擎 `computeVirtualWindow` 与切片器 `sliceVirtualWindow` |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/workbench/workbench-views.ts` | 看板视图、万级虚拟列表视图、详情抽屉深链接（含 `ETag` 与 409 冲突横幅）及权限配置工作台（含唯一 `owner` 锁定保护） |
| `新增` | `projects/p5-teamflow-saas/apps/web/src/workbench/workbench.test.ts` | 4 组完整前端工作台单元测试 |
| `修改` | `projects/p5-teamflow-saas/apps/web/src/index.ts` | 导出前端工作台全部模块与强类型定义 |
| `新增` | `projects/p5-teamflow-saas/tests/p5-fullstack-acceptance.test.ts` | **P5 正式结项端到端全栈验收套件**：一站式串联 L32–L37 全部核心机制 |
| `修改` | `projects/p5-teamflow-saas/package.json` & `tsconfig.json` | 升级 `verify:p5` 与 `test`，纳入根包类型检查与全栈端到端验收套件 |
| `修改` | `projects/p5-teamflow-saas/AGENTS.md` & `README.md` | 新增第 6 节前端工作台架构与性能红线，并将 `README.md` 升级为 P5 结项验收版 |

### P5 端到端全栈闭环架构图

```mermaid
flowchart LR
  SC["packages/shared-contracts<br/>6态FSM / 权限矩阵 / OpenAPI 3.1 / SSE帧"]
  API["apps/api<br/>TaskEntity / AsyncLocalStorage多租户 / 幂等 / 乐观锁 / SSE Broker"]
  WEB["apps/web<br/>强类型SDK / SSE同步器 / 权限路由 / URL状态 / 虚拟列表 / 四大视图"]
  E2E["tests/p5-fullstack-acceptance.test.ts<br/>L32-L37 全链路端到端结项验收"]

  API --> SC
  WEB --> SC
  E2E -.->|边界门禁零违规| API
  E2E -.->|边界门禁零违规| WEB
```

### 项目级结项验收命令
在仓库根目录运行一键验收脚本：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

**实测验收结果**：
- Monorepo 架构边界门禁通过（3 个子包拓扑：`@ts-expert/p5-shared-contracts -> @ts-expert/p5-api -> @ts-expert/p5-web`，0 违规）；
- 三包 + 根全栈验收包 `typecheck` 全部零错误通过；
- 共 **11 套 44 条**自动化单元测试与全栈端到端结项验收测试 100% 全绿！

---

## 7. 高频报错与踩坑 FAQ

### Q1：直接写 `searchParams.get("status") as TaskStatus`，用户手动改了地址栏 `?status=hack` 导致列表空白或标签显示 `undefined` 怎么办？
- **根因解析**：TypeScript 的 `as` 类型断言只在编译期起作用，编译后会被彻底擦除。地址栏是用户可以任意手改的外部不可信输入边界。
- **一步步修复法**：
  1. 用共享契约里的 `new Set<string>(TaskStatusSchema.options)` 建立运行时白名单集合；
  2. 只有当 `rawStatus !== null && VALID_STATUS_SET.has(rawStatus)` 为真时才采用该值，否则安全回退 `"all"`；
  3. 同步为 `taskId` 配置正则校验（如 `/^TF-\d{4,}$/`），拦住路径穿越或乱码参数。

### Q2：给 1 万条列表的每一行都包了 `React.memo`，为什么首次打开页面依然卡死 2 秒？
- **根因解析**：`React.memo` 只能减少“**后续更新**时的重复渲染”，对**首次挂载（Mount）**完全无能为力。浏览器一次创建并排版 10,000 个真实 DOM 节点本身就会阻塞主线程数秒。
- **一步步修复法**：
  1. 超过 200 行的表格/列表不要靠 `React.memo` 硬扛，优先改用分页或虚拟列表（`computeVirtualWindow`）把真实挂载 DOM 数压到 15–20 个；
  2. 确认虚拟列表的外层容器设置了固定高度与 `overflow-y: auto`，且 `totalHeightPx = totalCount * itemHeightPx`。

### Q3：已经用了 `URLSearchParams` 存筛选条件，为什么又在组件里建了 `useState` 抄一份并用 `useEffect` 互相拷贝，结果点浏览器“后退”按钮没反应？
- **根因解析**：这就是典型的**双真相源（Dual Source of Truth）反模式**。当你点浏览器后退时，URL 变了但本地 `useState` 还停在旧值，`useEffect` 甚至会把旧值反向写回 URL 覆盖掉后退操作。
- **一步步修复法**：
  1. 彻底删掉冗余的筛选 `useState` 和同步 `useEffect`；
  2. 渲染时直接从 `searchParams` 纯函数派生 `filter`；
  3. 仅把“输入框里正在敲的未提交草稿”作为局部 `useState` 下沉在搜索框组件内，按下回车或防抖结束时再写回 URL。

### Q4：前端权限配置页已经把普通 `member` 的“修改角色”按钮隐藏了，为什么安全审查依然不给通过？
- **根因解析**：前端代码跑在用户的浏览器里，攻击者可以打开 DevTools 修改内存、或者直接用 `curl` 携带自己的合法 JWT 调用后端改角色接口。隐藏按钮只挡得住鼠标，挡不住 HTTP 请求。
- **一步步修复法**：
  1. 明确双层职责：前端 `evaluateWorkbenchRoute` + 按钮裁剪只管体验与代码分包；
  2. 后端 `WorkspaceMembershipService` 与路由层必须独立读取 `AsyncLocalStorage` 可信租户上下文，校验 `hasWorkspacePermission(tenant.role, "member:manage_role")` 并守护“至少保留 1 位 `owner`”不变量。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手写出答案，再点开折叠面板核对原理解析！

### 第一关：基础概念辨析（2 题）

**题 1**：在 `TeamFlow` 工作台中，下面 4 份数据分别应该归属四类状态中的哪一类？
① 当前工作区从接口拉回并经 SSE 同步的工单数组；② 用户选中的“状态=阻塞 + 打开 `TF-0018` 详情抽屉”；③ 当前激活的工作区 `slug` 与语言偏好；④ 搜索框里用户刚敲了两个字还没按回车确认的草稿文本。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：① 服务端状态；② URL 状态（`URLSearchParams`）；③ 全局客户端状态；④ 局部 UI 状态（下沉在搜索框叶组件内）。
- **原理解析**：服务端数据会过期且需多端协同；筛选与抽屉需要“刷新不丢、链接可分享”；工作区与语言影响全局导航与多语言目录；打字草稿变化频率极高且仅搜索框自己关心，下沉可彻底避免触发列表重渲染。

</details>

**题 2**：为什么说“路由级懒加载（Lazy Loading）配合权限路由守卫”比“全量打包后再用 `if` 隐藏组件”在性能和安全两方面都更合理？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：性能上，普通 `viewer`/`member` 永远不会下载 150 KB+ 的权限配置页分包，首屏 JS 体积更轻；安全体感上，未授权用户不会把管理端静态页面代码顺手拉到浏览器里，且配合显式 `403` 守卫页避免白屏。但切记：真正的数据与写操作安全底线依然由后端鉴权守住。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 生成的工作台代码片段，请找出其中的 **2 处严重架构缺陷**：

```ts
export function WorkbenchPage(props: { rawSearch: string; tasks: readonly string[] }) {
  const params = new URLSearchParams(props.rawSearch);
  const status = (params.get("status") ?? "all") as "all" | "todo" | "done";
  // 把搜索框草稿放在最顶层大状态中，每次按键触发整棵 WorkbenchPage 与 10,000 行重新计算
  const draftKeyword = "";
  return { status, draftKeyword, renderedRows: props.tasks.map((t) => `Row:${t}`) };
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处严重缺陷**：
  1. **盲信地址栏参数做 `as` 强转**：`params.get("status") as ...` 在运行时零校验，篡改 URL 为 `?status=HACKED` 会直接污染状态。应使用白名单 `Set.has()` 校验并安全回退 `"all"`。
  2. **顶层草稿状态 + 万级列表全量 `.map()`**：高频打字草稿放在顶层会导致每次按键引发下方 10,000 行全部无辜重渲染；且未做虚拟列表窗口化，首次挂载即塞入 10,000 个节点阻塞主线程。应将搜索草稿下沉到独立叶组件，列表改走 `computeVirtualWindow` + `sliceVirtualWindow`。

</details>

**题 4**：下面这段虚拟列表窗口计算函数藏着 **2 处数学 Bug**，请指出它们会导致什么线上现象并修复：

```ts
export function buggyWindow(totalCount: number, itemHeight: number, viewportHeight: number, scrollTop: number) {
  const startIndex = Math.floor(scrollTop / itemHeight) - 3;
  const endIndex = startIndex + Math.ceil(viewportHeight / itemHeight) + 6;
  const visibleCount = endIndex - startIndex;
  return {
    totalHeightPx: visibleCount * itemHeight,
    startIndex,
    endIndex,
    offsetTopPx: startIndex * itemHeight,
  };
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **2 处数学 Bug**：
  1. **`startIndex` / `endIndex` 未做 `[0, totalCount]` 边界钳制**：当 `scrollTop = 0` 时 `startIndex` 会变成负数 `-3`，导致 `offsetTopPx = -168px` 与数组越界；滚到最底部时 `endIndex` 会超过 `totalCount`。
  2. **`totalHeightPx` 错算成了 `visibleCount * itemHeight`**：导致滚动条总高塌陷成可视区域高度，用户根本无法向下滚动查看后续几千条数据。正确应为 `totalCount * itemHeight`，且同时输出 `paddingBottomPx = totalHeightPx - offsetTopPx - visibleCount * itemHeight`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p5-teamflow-saas/apps/web/src/workbench/route-guard.ts` 的设计基础上，思考并写出如何新增一条只允许 `owner` 与 `admin` 访问的懒加载路由 `/w/:slug/audit-export`（所需权限 `"member:invite"`，估算体积 `180 KB`），并验证它不会突破 `250 KB` 的首屏同步包体预算。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 扩展 `WorkbenchRouteId` 联合类型加入 `"audit-export"`；
  2. 在 `WORKBENCH_ROUTE_REGISTRY` 中新增条目，将 `lazy` 设为 `true`（不计入首屏同步包体 `initialLazyKb`），`requiredAnyPermissions` 设为 `["member:invite"]`；
  3. 编写单元测试断言：`member`/`viewer` 返回 `403`，`admin`/`owner` 放行且 `lazy: true`，同时 `evaluateWorkbenchBundleBudget(250).withinBudget` 依然为 `true`（`initialLazyKb` 仍保持 `165 KB`）。

```ts
// 新增路由条目示意（加入到 WORKBENCH_ROUTE_REGISTRY）
{
  routeId: "audit-export",
  subpath: "audit-export",
  navLabel: "审计导出",
  requiredAnyPermissions: ["member:invite"],
  lazy: true,
  estimatedSizeKb: 180,
  loadModule: async () => "TeamflowAuditExportView",
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **双层权限各司其职**：前端路由守卫（显式 `403` 防白屏）与按钮裁剪只负责体验和代码分包，后端租户与权限校验永远是不可绕过的安全底线。
2. **四类状态绝不混锅**：服务端数据、URL 筛选/抽屉深链、全局客户端态、局部 UI 草稿各回各家；地址栏是不可信外部边界，必须白名单校验回退。
3. **万级列表靠窗口化，卡顿排查靠实测**：`computeVirtualWindow` 用 $O(1)$ 挂载 + 总高守恒解决万级首屏挂载瓶颈；状态下沉与 React Profiler 根治按键重渲染雪崩；低频管理路由强制懒加载守住首屏预算。
4. **恭喜 `P5` 正式结项验收**：从 Monorepo 边界门禁、轻量 DDD 6 态 FSM、多租户隔离、OpenAPI 强类型 SDK、幂等/乐观锁/SSE，到今天的前端工作台架构，你已经完整构建出一套中大型企业级 SaaS 全栈系统的核心骨架！

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 权限路由守卫（Permission Route Guard） | 进入页面前按权限矩阵做门禁检查，无权时显式呈现 `403` 提示页而非白屏 |
| 按钮级权限裁剪（Action-Level Permission Gating） | 按角色动态隐藏或禁用无权操作按钮，优化体验但绝不替代后端鉴权 |
| 四类状态切分（Four-Way Frontend State Partitioning） | 将前端数据清晰拆为服务端、URL、全局客户端、局部 UI 四层独立治理 |
| URL 筛选真相源（URL SearchParams as SSOT） | 把筛选条件与视图存在地址栏查询参数中，实现刷新不丢与链接直达复现 |
| 详情抽屉深链接（Detail Drawer Deep Linking） | 用 `?taskId=TF-XXXX` 驱动详情抽屉开关，分享链接即可直达同一工单详情 |
| 虚拟列表与窗口化渲染（Virtual List / Windowing） | 万级数据只挂载可视区少量 DOM 节点，靠总高占位与偏移实现 $O(1)$ 流畅滚动 |
| 缓冲区超扫行数（Overscan Buffer） | 可视窗口上下额外预渲染的缓冲行数，吸收快速滚动延迟、防止边缘白屏闪烁 |
| 渲染性能分析器与火焰图（React Profiler & Flamegraph） | 采样组件渲染耗时与原因的定位工具，先实测定位热点再做针对性优化 |
| 状态下沉与重渲染隔离（State Colocation & Re-render Isolation） | 把高频局部草稿从顶层下移到叶组件，杜绝一次输入引爆整棵列表树重渲染 |

### 本课 AI 辅助开发守则（阶段三：企业实战期 · 前端工作台架构与性能 Review）
AI 写中大型前端页面时最容易偷懒：把接口数据、筛选词、草稿全塞进一个大 `useState`/Context，用 `useEffect` 互相拷贝 URL 参数，或者直接拿 `.map()` 渲染 1 万条表格。使用 AI 时请遵守以下规范：

- **推荐这样用 AI（可直接复制的前端工作台 Spec Prompt）**：
  > “请在 `projects/p5-teamflow-saas/apps/web` 中为新增的工作台页面先输出《四类状态归属表与权限路由 Spec》，再写代码：① 明确该路由所需 `WorkspacePermission`、无权时的 `403` 降级表现以及是否设为 `lazy: true` 守住 `250 KB` 首屏预算；② 明确哪些参数写入 `URLSearchParams` 并给出白名单校验与非法回退规则，严禁再用 `useState`+`useEffect` 抄副本；③ 说明超过 200 行的列表如何接入 `computeVirtualWindow` 且将高频输入草稿下沉到叶组件；④ 实现后必须通过 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5`。”
- **本课严禁这样用 AI**：
  - ❌ 让 AI 用 `searchParams.get("status") as TaskStatus` 跳过地址栏参数的运行时白名单校验；
  - ❌ 让 AI 在未运行 Profiler 定位热点前，盲目给几十个组件无脑套 `React.memo` / `useMemo`；
  - ❌ 因为前端路由守卫藏了按钮，就让 AI 删掉后端接口的角色权限校验。

### 下节预告
至此，**Phase 5 与旗舰全栈项目 `P5`（TeamFlow SaaS）圆满收官**！从下一课开始，我们将迈入课程的终极冲刺阶段——**Phase 6：企业级质量保障、性能排查、云原生交付与 AI 协作工程化**。下一课 **`L38`：自动化测试金字塔与 Playwright 全栈 E2E 实战**，我们将走出离线内存测试，真正启动真实浏览器与全栈链路，用 Playwright 打造抗脆弱、可录像回放的自动化端到端回归护城河！
