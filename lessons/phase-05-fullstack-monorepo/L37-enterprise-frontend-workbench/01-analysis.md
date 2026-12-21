# Step 1 单课深度分析文档：`L37` - `中大型前端工作台架构：权限路由、状态切分与渲染性能治理`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化`（Phase 5 收官 & `P5` 正式结项验收） |
| **课号与目录** | `L37` / `lessons/phase-05-fullstack-monorepo/L37-enterprise-frontend-workbench/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p5-teamflow-saas`（补全前端工作台架构与四大核心视图，并完成 **P5 旗舰全栈项目正式结项验收**） |
| **前序依赖课程** | `L13`（React 不可变状态与派生状态）、`L15`（Context 拆包与 `React.memo` 引用稳定性）、`L17`（客户端路由与客户端/服务端状态区分）、`L18`（`React.lazy` 代码分割与分包构建）、`L32`（pnpm Monorepo 边界门禁）、`L33`（共享 6 态 FSM 转移表）、`L34`（多租户 `WorkspaceRole` 与 `WORKSPACE_ROLE_PERMISSIONS` 权限矩阵）、`L35`（OpenAPI 强类型 SDK）、`L36`（`Idempotency-Key` 幂等、乐观锁冲突横幅与 `TaskBoardRealtimeSync` SSE 看板同步） |
| **本课明确不讲（Scope Out）** | 不讲 Playwright 真实浏览器端到端录制与 CI 矩阵（留给 `L38`）；不讲 Chrome DevTools Heap Snapshot 内存泄漏与 Node.js 事件循环 CPU Profiling（留给 `L39`）；不讲 Docker 多阶段镜像瘦身与 GitHub Actions 流水线（留给 `L40`）；不讲不等高动态测量虚拟列表（Dynamic Row Height Measurement + ResizeObserver，仅在类比与进阶边界中指出与固定行高虚拟列表的差异）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能说清并实现“路由级 + 按钮级”双层前端权限门控**：基于共享契约包 `WORKSPACE_ROLE_PERMISSIONS` 拦截无权路由（返回显式 `403` 守卫态而非白屏）并裁剪不可执行按钮，同时明确阐释“前端权限只是体验优化，后端校验才是安全底线”。
2. **能把中大型工作台的混乱状态按“四类状态”清晰切分，并用 `URLSearchParams` 作为筛选与详情抽屉的唯一真相源**：实现筛选条件、视图切换（`board`/`list`）与详情抽屉（`?taskId=TF-0001`）双向序列化、刷新不丢、分享深链即复现，且遇到恶意篡改 URL 参数时安全回退不崩溃。
3. **能复现 1 万条任务列表的渲染卡顿，并用虚拟列表（Windowing + `overscan`）与状态下沉（State Colocation）将其优化为恒定 $O(1)$ 节点数**：读懂 React Profiler 火焰图定位“输入一个字引发全表重渲染”的元凶，并用路由懒加载控制首屏 JS 体积预算。
4. **能在 `projects/p5-teamflow-saas` 中补全看板视图、虚拟列表视图、详情抽屉与权限配置页，运行 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` 与全栈验收测试套件，正式完成 P5 结项验收**。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：权限路由与按钮级裁剪<br/>共享 WORKSPACE_ROLE_PERMISSIONS 守卫 + 403 降级"] --> K2["核心点 2：前端四类状态切分<br/>服务端 / URL / 全局客户端 / 局部 UI"]
  K2 --> K3["核心点 3：URLSearchParams 筛选真相源<br/>深链接 / 双向同步 / 非法参数白名单回退"]
  K3 --> K4["核心点 4：虚拟列表与渲染性能治理<br/>1 万条 O(N) vs Windowing O(1) + 状态下沉 + Profiler"]
  K4 --> K5["核心点 5：路由懒加载与 P5 全栈验收<br/>首屏分包预算 + 看板/列表/抽屉/权限配置闭环"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 权限路由守卫与按钮级权限裁剪（前端体验层 vs 后端安全层） | `L2 抽象模型` | 写字楼门禁卡类比 + Mermaid 守卫流转图 + 改错实验 | `是`（`L37-D01`） |
| 2 | 前端四类状态切分与 `URLSearchParams` 筛选/抽屉深链接真相源 | `L2 抽象模型` | 图书馆索书号类比 + 状态归属决策表 + 改错实验 | `是`（`L37-D01`） |
| 3 | 1 万条列表渲染卡顿复现、固定行高虚拟列表（Windowing + `overscan`）与滚动占位守恒 | `L3 反直觉陷阱` | 电影胶片放映窗口类比 + 窗口坐标图 + 量化对比与改错实验 | `是`（`L37-D02`） |
| 4 | 状态提升过宽导致的重渲染雪崩（React Profiler 排查思路）与路由懒加载分包预算 | `L3 反直觉陷阱` | 大楼总电闸 vs 房间独立开关类比 + 渲染次数/包体量化对比 | `是`（`L37-D02`） |
| 5 | `TeamFlow` 四大工作台视图组装与 `P5` 全栈正式结项验收 | `L2 抽象模型` | `P5` 全栈架构闭环图 + 端到端集成验收测试 | `否`（直接落地 `projects/p5-teamflow-saas`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“前端菜单隐藏了按钮/拦截了路由，系统就安全了”
- **错误直觉**：很多新手觉得：“我已经在 React 路由守卫里把 `viewer` 拦在 `/settings/permissions` 外面，也隐藏了‘修改角色’按钮，用户根本点不到，后端不用再写权限判断了吧？”
- **高频卡壳场景**：前端测试全绿，但在安全评审或渗透测试中，测试人员打开 `curl` 或浏览器开发者工具直接向 `POST /api/v1/workspaces/acme-eng/members` 发请求，瞬间完成越权提权；或者反过来，前端直接把路由写死导致无权用户看到一片空白而不是友好的 `403` 提示页。
- **生活化类比**：前端隐藏按钮和路由守卫就像**商场的“非工作人员禁止入内”指示牌和普通电梯不亮顶层按钮**——它是为了不让正常顾客走错路、提升体验；而后端的 `WorkspaceMembershipService` 与租户上下文校验才是**金库门口刷指纹的钢门**。就算有人爬楼梯（直接发 HTTP 请求）绕过了电梯按钮，没有指纹依然进不去金库。
- **类比边界提醒**：前端路由守卫不只是“装饰”——配合代码分割（Lazy Loading），把管理后台页面拆成独立分包并在鉴权通过后才按需加载，还能避免把无关业务代码白白发给普通访客、减少首屏体积；但它永远不能替代后端鉴权。

### 盲区 2：把所有筛选条件、弹窗开关、接口数据全塞进一个“大全局 Store”或一堆 `useState`
- **错误直觉**：觉得“状态统一放全局 Context/Store 最省事，筛选关键词放 `useState` 最直观”，结果用户好不容易筛出“高优先级 + 阻塞中 + 打开了 TF-0042 抽屉”，按一下 `F5` 刷新全没了，把链接发给同事打开也只看到默认首页；更糟的是，搜索框每打一个字，全局 Store 换了新引用，导致页面上几千张工单卡片全部跟着无辜重渲染。
- **高频卡壳场景**：把 URL 参数和 `useState` 同时保存同一份筛选值（“双真相源”），写一堆 `useEffect` 互相拷贝，结果触发死循环或按浏览器“后退”键界面不跟着变；或者直接拿 `searchParams.get("status") as TaskStatus` 强转，别人手动改了地址栏 `?status=hack` 导致界面崩溃或查表得到 `undefined`。
- **生活化类比**：把四类状态分家，就像管理一座图书馆——**馆藏书目**是服务端状态（归 TanStack Query / SSE 管）；**索书号（架位+页码）**是 URL 状态（印在网址上，抄给同事就能翻到同一页）；**馆内灯光主题/当前登录借阅证**是全局客户端状态；而你手里正在翻的**草稿便签**是局部 UI 状态（放在自己桌上，别贴到全馆公告栏里）。
- **类比边界提醒**：并不是“什么状态都要塞进 URL”！像密码、临时未提交的几百字长表单草稿、鼠标悬停状态（hover）绝不能放进 URL——否则既泄露隐私，又会污染浏览器历史记录让用户按十次“后退”都退不出去。

### 盲区 3：以为“虚拟列表是把 1 万条 DOM 都建出来再用 `display: none` 藏起来”
- **错误直觉**：看到长列表滚起来很流畅，误以为浏览器只是把屏幕外的 9,980 条隐藏了；或者自己写虚拟列表时忘了算总高度占位（`offsetTopPx` / `totalHeightPx`），导致滚动条长度忽长忽短、一滚就跳回顶部。
- **高频卡壳场景**：在列表渲染 10,000 条工单时页面卡死 2–3 秒，盲目给每张卡片套 `React.memo` 却发现首屏挂载依然极慢——因为 `React.memo` 只能跳过“后续更新重渲染”，挡不住**首次把 10,000 个真实 DOM 节点塞进浏览器排版引擎**的巨大开销！另外，写虚拟列表边界切片时漏了 `overscan` 缓冲区，快速拖动滚动条时上下边缘频繁出现白屏闪烁。
- **生活化类比**：虚拟列表就像**老式胶片电影放映机**。整卷胶片有 10,000 格画面（内存里的 JS 数据数组，很轻），但银幕窗口一次只能照亮 **12 格画面**，外加前后各 **3 格预备胶片（`overscan`）** 防止快进白屏。放映机绝不会把 10,000 格同时铺在 100 米长的墙上，而是靠一个总长度等于 `10,000 × 单格高度` 的卷轴轨道（`totalHeightPx`）配合精确的顶部偏移量（`offsetTopPx`），让观众感觉自己在平滑浏览整卷胶片。
- **类比边界提醒**：本课实现的固定行高虚拟列表要求每行高度确定（如 `56px`），计算时间复杂度严格 $O(1)$；若业务中每行文字折行高度完全不固定，生产中需借助 `@tanstack/react-virtual` 等库维护高度测量缓存 + 前缀和二分查找（$O(\log N)$），但核心的窗口切片与上下占位原理完全一致。

### 盲区 4：以为“把代码拆成 `lazy` 就能立刻解决一切首屏慢”，或不知道怎么定位卡顿元凶
- **错误直觉**：听说“代码分割能提速”，就把每个小按钮都动态 `import()`，结果发出几十个碎网络请求反而更慢；或者遇到输入卡顿时靠猜瞎加 `useMemo`/`useCallback`，根本没量过到底是哪棵子树在重渲染。
- **高频卡壳场景**：在工作台顶层组件里放了 `const [draftQuery, setDraftQuery] = useState("")`，每次按键都让顶层重新执行，连带下面 1,000 行工单列表和权限表一起重渲染；而只要把输入框状态**下沉（State Colocation）**到独立搜索框组件里，或者把数据订阅切片隔离，重渲染次数直接从 1,001 降到 1。
- **生活化类比**：状态下沉就像**给大楼装分户电闸**。把所有房间的灯都接在总闸上，你在书房按一下开关，整栋楼 100 户都跟着闪一次（顶层状态引发整树重渲染）；给书房装独立开关（状态下沉），你开关灯只影响书房自己，别家纹丝不动。而 React Profiler 就是**电路电流表**——先测出哪条线路跳表最猛，再去改线，绝不闭着眼乱缠电工胶带。
- **类比边界提醒**：并不是“永远不要状态提升”——当多个兄弟组件真正需要共享同步同一份状态（如当前选中的工单 ID）时才适度提升或写入 URL；只有**仅单一局部区域消费的高频状态**（如输入草稿、悬浮提示）才应该坚决下沉。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用零外部框架与零浏览器安装依赖的纯 TypeScript 确定性实验（毫秒级运行 + Vitest 断言），彻底剥离 Webpack/DOM 胶水噪音，把架构机制量化打印到终端。

### Demo 1：`demos/L37-D01-permission-routes-and-url-state/`
- **包名**：`@ts-expert/demo-l37-d01-permission-routes-and-url-state`
- **单一教学目标**：一屏量化演示“共享权限矩阵驱动的路由守卫 + 按钮裁剪”与“`URLSearchParams` 作为筛选/抽屉深链接唯一真相源及恶意参数白名单回退”。
- **剥离的噪音与预计规模**：不启动真实 Vite/浏览器与真实 HTTP 服务器，用纯 TS 声明式路由表、权限守卫函数与原生 `URLSearchParams` 双向编解码器演示完整闭环；核心源码 `src/index.ts` 控制在 ~115 行，配 `src/index.test.ts`（3 条单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L37`
- **预期输出结构**：
  - `实验 1：路由级权限守卫（viewer / member / admin / owner 访问看板、列表与权限配置页）`
  - `实验 2：按钮级权限裁剪与“前端隐藏 ≠ 后端安全”对照`
  - `实验 3：URLSearchParams 筛选/抽屉深链接双向同步与恶意篡改参数回退`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（编译期穷尽校验）**：在 `ROLE_PERMISSIONS` 中注释掉 `viewer` 键，运行 `typecheck` → 触发真实 TS 错误（`TS2741` 缺少 `viewer` 属性），领悟 `Record<Role, ...>` 如何在编译期锁死角色权限矩阵无遗漏。
  - **实验 B（运行期 URL 越界与静默白屏隐患）**：把 `parseFilterFromSearchParams` 里的枚举白名单校验删掉，改为直接 `as TaskStatus` 信任地址栏参数 `?status=HACKED` 并运行 `start` → 观察非法状态直接穿透进入视图层导致筛选结果归零且无法回退默认值，领悟“地址栏是不可信外部输入边界”。

### Demo 2：`demos/L37-D02-virtual-list-and-render-budget/`
- **包名**：`@ts-expert/demo-l37-d02-virtual-list-and-render-budget`
- **单一教学目标**：用精确数字对照复现“1 万条列表全量挂载 O(N) vs 虚拟滚动 Windowing O(1)”、“顶层大状态重渲染雪崩 vs 状态下沉隔离”以及“全量首屏打包 vs 路由级动态 `import()` 懒加载预算控制”。
- **剥离的噪音与预计规模**：零 DOM/第三方库依赖，通过纯 TS 虚拟窗口计算引擎、带计数器的模拟渲染树（对应 React Profiler 采样指标）与按需模块 loader 预算模拟器演示；核心源码 `src/index.ts` 控制在 ~115 行，配 `src/index.test.ts`（3 条单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L37`
- **预期输出结构**：
  - `实验 1：10,000 条工单全量渲染 vs 虚拟列表（视口 560px / 行高 56px / overscan 3）节点数与滚动偏移对照`
  - `实验 2：顶层状态雪崩（按键 5 次触发 50,005 次子项重算）vs 状态下沉隔离（仅 5 次）`
  - `实验 3：全量打进主包（540 KB 超预算）vs 路由级懒加载（首屏 180 KB 达标 + 按需加载重型模块）`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（虚拟列表滚动条高度塌陷）**：在 `computeVirtualWindow` 中把 `totalHeightPx` 错写为 `visibleCount * itemHeightPx`（只算当前可见行高度而非 `totalCount * itemHeightPx`）并运行 `start`/`test` → 观察 10,000 条列表总高度从 `560000px` 塌陷成 `896px`，滚动条彻底失效，领悟虚拟滚动“总高守恒 + `offsetTopPx` 偏移”的数学本质。
  - **实验 B（漏设 `overscan` 与首屏预算超标）**：把首屏预算检查阈值或路由配置里的 `lazy: true` 误改为 `lazy: false` 并运行 `start` → 观察 `initialBundleKb` 瞬间突破 `250 KB` 红线触发告警，领悟路由级代码分割如何量化守住首屏体验。

---

## 6. 实战项目增量规划（`P5` 终章补全 + 正式结项验收）

- **目标项目**：`projects/p5-teamflow-saas/`
- **严格遵守 Monorepo 边界红线**：
  - `packages/shared-contracts` 保持纯 TS + Zod，零 React/DOM/Node 依赖；
  - `apps/web` 仅通过 `workspace:*` 依赖 `@ts-expert/p5-shared-contracts`，严禁直接导入 `apps/api`；
  - `apps/api` 保持零反向依赖；
  - 全栈端到端结项验收测试放在根协调包 `projects/p5-teamflow-saas/tests/p5-fullstack-acceptance.test.ts` 中，将 `shared-contracts` + `apps/api`（含多租户、FSM、OpenAPI、幂等、乐观锁、SSE）与 `apps/web`（含强类型 SDK、SSE 实时同步、权限路由、URL 筛选真相源、1 万条虚拟列表、四大工作台视图）完整串联验收！
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/workbench/route-guard.ts` — 声明式工作台路由表（`/w/:slug/board`、`/w/:slug/list`、`/w/:slug/settings/permissions`）、基于 `hasWorkspacePermission` 的路由级权限守卫（放行 / `403 FORBIDDEN` 降级）、以及按需懒加载分包注册与首屏预算体检。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/workbench/url-filter-state.ts` — `URLSearchParams` 双向解析与规范化序列化（支持 `status`、`priority`、`q`、`taskId` 详情抽屉深链接），对任意非法/篡改参数安全白名单回退并输出纯净 URL。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/workbench/virtual-list.ts` — 固定行高虚拟列表窗口引擎 `computeVirtualWindow`（O(1) 切片、`overscan` 缓冲、`offsetTopPx` 与 `totalHeightPx` 守恒）。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/workbench/workbench-views.ts` — 四大企业级工作台视图控制器与状态切分模型：
    1. **看板视图（`buildKanbanBoardView`）**：6 态列分组 + URL 筛选 + 角色按钮级裁剪；
    2. **虚拟列表视图（`buildVirtualListView`）**：支持 10,000+ 工单 O(1) 可视窗口投影；
    3. **详情抽屉（`buildTaskDetailDrawerView`）**：由 URL `?taskId=` 深链接驱动，展示完整字段、版本 `ETag`、阻塞原因、FSM×角色双重门控按钮与 409 冲突刷新引导；
    4. **权限配置工作台（`buildPermissionsSettingsView`）**：受路由守卫保护，区分 `admin`（可邀请不可改角色）与 `owner`（可改角色且显式锁定最后一位 `owner` 不可降级）。
  - `[新增]` `projects/p5-teamflow-saas/apps/web/src/workbench/workbench.test.ts` — 全面覆盖权限路由守卫、URL 筛选与深链接安全回退、10,000 条虚拟列表性能与窗口数学守恒、四大工作台视图及最后一位 `owner` 保护的单元测试。
  - `[修改]` `projects/p5-teamflow-saas/apps/web/src/index.ts` — 导出新增工作台架构模块与类型。
  - `[新增]` `projects/p5-teamflow-saas/tests/p5-fullstack-acceptance.test.ts` — **P5 旗舰全栈项目正式结项验收套件**：串联 Monorepo 三包，端到端演练“多工作区注册与隔离 → OpenAPI 指纹同步 → SDK 创建工单（幂等重放/同键异参 `422`）→ FSM 状态流转与 `If-Match` 乐观锁 `409` → SSE 多租户推流与 `Last-Event-ID` 断线补发 → 前端工作台权限路由拦截、URL 筛选/抽屉深链接、1 万条虚拟列表与权限配置页”全链路验收！
  - `[修改]` `projects/p5-teamflow-saas/package.json` & `tsconfig.json` — 让 `verify:p5` 与根 `test`/`typecheck` 自动执行架构边界门禁 + 三包子包 + 根全栈验收套件。
  - `[修改]` `projects/p5-teamflow-saas/AGENTS.md` — 新增第 6 节“前端工作台权限路由、状态切分与渲染性能红线”，原提交前门禁顺延为第 7 节。
  - `[修改]` `projects/p5-teamflow-saas/README.md` — 全面更新为 **P5 结项验收版**（反映 L32–L37 完整全栈架构、目录树、验收矩阵与一键验收命令）。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` → 架构边界门禁通过 + 三包 `typecheck` 全绿 + 全部单元测试与全栈结项验收套件全绿。
  - `pnpm run verify:all` → 全仓库（74 个 Demo + P1–P5 全部子包）零错误全绿。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已核对 `docs/glossary.md`（截至 L36 累计 453 项；`L17` 已收客户端路由、客户端/服务端状态，`L18` 已收 `React.lazy`/代码分割），以下 9 组为本课首次深度引入的企业级前端工作台架构新术语：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 权限路由守卫（Permission Route Guard） | 第 3.1 节 | 在进入页面路由前按当前工作区权限矩阵做门禁检查的拦截层，无权时显式渲染 `403` 提示页而非静默白屏 |
| 按钮级权限裁剪（Action-Level Permission Gating） | 第 3.1 节 | 根据当前角色权限动态隐藏或禁用页面内具体操作按钮（如“归档”“改角色”），提升体验但绝不替代后端鉴权 |
| 四类状态切分（Four-Way Frontend State Partitioning） | 第 3.2 节 | 将前端数据按来源与生命周期清晰拆为服务端状态、URL 状态、全局客户端状态与局部 UI 状态四层治理 |
| URL 筛选真相源（URL SearchParams as SSOT） | 第 3.2 节 | 把筛选条件、当前视图与抽屉 ID 存进浏览器地址栏查询参数（`URLSearchParams`），实现刷新不丢与链接直达复现 |
| 详情抽屉深链接（Detail Drawer Deep Linking） | 第 3.2 节 | 通过 `?taskId=TF-0001` 等查询参数控制侧边详情抽屉开关，让同事点开链接直接定位到同一张工单详情 |
| 虚拟列表与窗口化渲染（Virtual List / Windowing） | 第 3.3 节 | 面对万级列表数据时，只挂载当前屏幕可视窗口内的少量行节点并配合总高占位与滚动偏移实现恒定 $O(1)$ 渲染 |
| 缓冲区超扫行数（Overscan Buffer） | 第 3.3 节 | 在虚拟列表可视区域上下额外多渲染的几行预备节点，用于吸收快速滚动时的渲染延迟、消除边缘白屏闪烁 |
| 渲染性能分析器与火焰图（React Profiler & Flamegraph） | 第 3.3 节 | React DevTools 提供的组件渲染耗时采样工具，用火焰图直观标出哪棵子树因无关状态变更发生了多余重渲染 |
| 状态下沉与重渲染隔离（State Colocation & Re-render Isolation） | 第 3.3 节 | 将仅被局部 UI 消费的高频状态（如搜索草稿）从顶层下移到最小叶组件，避免一次按键引爆整棵组件树重渲染 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. **Mermaid `flowchart LR`**：企业级工作台双层权限流转与四类状态切分架构图（展示 URL / 服务端 / 全局客户端 / 局部 UI 四条清晰数据流，以及前端体验门禁 vs 后端安全底线）。
  2. **Mermaid `flowchart TD`**：固定行高虚拟列表窗口化计算图（展示 `totalHeightPx`、`offsetTopPx`、`overscan` 上下缓冲区与恒定可视窗口节点数）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 直接把 `searchParams.get("status") as TaskStatus` 传给筛选函数，用户改地址栏后页面空白或查表 `undefined` 怎么办？
  2. 给 1 万条列表的每一行都加了 `React.memo`，为什么首次打开页面依然卡顿 2 秒？
  3. 明明已经用 `URLSearchParams` 管筛选了，为什么又在组件里 `useState` 抄了一份并用 `useEffect` 同步导致浏览器“后退”失灵？
  4. 前端权限配置页里已经把普通 `member` 的“修改角色”按钮隐藏了，为什么安全审查依然打回？
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 四类状态归属判断（工单列表、筛选词、当前租户主题、输入框未提交草稿分别放哪）；② 前端权限路由守卫与后端鉴权的职责边界。
  - 排错/读代码题（2 题）：① 找出一段存在“URL 非法参数 `as` 强转 + 顶层状态引发 1 万行重渲染”代码中的 2 处架构缺陷；② 找出一段漏算 `totalHeightPx` 和未做 `overscan` 越界裁剪的虚拟列表代码 Bug。
  - 动手拓展题（1 题）：为 `TeamFlow` 工作台新增一个只允许 `owner` 与 `admin` 访问的 `/w/:slug/analytics` 路由守卫条目，并编写 Vitest 测试验证 `member`/`viewer` 被 `403` 拦截、`admin`/`owner` 放行且路由分包按需懒加载。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段三：企业实战期）：
  - **绿灯**：先写《前端工作台状态归属表与权限路由 Spec》再让 AI 实现视图组件；让 AI 充当性能与安全审查官排查“把筛选态抄两份用 `useEffect` 同步”“顶层 `useState` 引发全表重渲染”“前端隐藏按钮代替后端鉴权”。
  - **红灯**：严禁让 AI 把服务端数据、URL 筛选和表单草稿揉进一个巨型 Context/Store；严禁让 AI 为 1 万条数据直接全量 `.map()` 而不做虚拟列表或分页。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥3 条），且每条均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L37-D01`、`L37-D02`）与动手改错实验
- [x] 完整规划了 `P5` 四大前端工作台视图增量与全栈结项验收方案，严格遵守 Monorepo 边界红线
- [x] 本文件仅做分析设计，未越权编写正文或源码
