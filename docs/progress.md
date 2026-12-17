# 课程开发进度总表与会话交接看板 (`progress.md`)

> 本文件是全套 42 节课程开发进度的**唯一人工可读真相源（Single Source of Truth）**，专门用于解决长周期、多会话跨上下文窗口开发时的进度可视与无缝续接问题。
>
> - 随时运行 `pnpm run status` 可直接扫描仓库真实文件，核对硬盘实际状态是否与本表一致。
> - **强制纪律**：每完成一课的 Step 3（`PASSED`），或任意会话中途暂停前，Agent 必须更新本文件顶部“交接指针”与对应课号行。

---

## 1. 当前状态与交接指针（新会话开局必读）

| 字段 | 当前值 |
| :--- | :--- |
| **总体课程进度** | `21 / 42` 课已通过评审（`50.0%`） |
| **实战项目进度** | `2 / 6` 个项目已验收（`P1`/`P2` 已 `ACCEPTED`；`P3` `IN_PROGRESS`：L21 已完成 Prisma 6 + PostgreSQL 16 四表建模、初始迁移 SQL、`PrismaBookmarkRepository` 无缝替换内存仓储、`STORAGE_DRIVER` Fail-Fast 校验与 15 条自动化测试） |
| **当前所处阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程`（`L19`–`L21` 已 `PASSED`，`P3` 已具备 Fastify 5 + Prisma 6 + PostgreSQL 16 持久化底座） |
| **中断/进行中的任务** | `无` |
| **下一步默认动作（Next Action）** | 按“三步走” SOP 启动 **Phase 3 `L22`（Step 1：深度分析 — 请求校验、统一错误模型与 RESTful 分页检索：用 Zod 接管 P3 入参/出参校验、落地 RFC 7807 统一错误信封，并实现多标签筛选、关键词搜索与游标分页）** |
| **上次会话交接摘要** | 完成 `L21` 三步走全流程（独立子 Agent 两轮对抗评审：R1 `REJECTED` 86/100，触发 `B3`/`B8`，`R1-01`~`R1-04` → 逐条整改 → R2 `PASSED` 98/100，视角 A 49/50、视角 B 49/50，0 Blocker，全部单项 `>= 9`），产出 2 个基于真实 Prisma 6 的离线独立 Demo（`L21-D01` 关系约束/`P2002`/`P2003`/级联删除实验室、`L21-D02` 118 行 N+1 爆炸 9 次/17 次 vs `include` 恒定 3 次实验室，含 2 组实测 Break-It Lab）、将 `projects/p3-bookmark-api-service` 升级为 Prisma 6 + PostgreSQL 16 四表模型（`User`/`Bookmark`/`Tag`/`BookmarkTag`、`migration.sql`、`PrismaBookmarkRepository` 零改 `Route`/`Service`、`STORAGE_DRIVER` 跨字段 Fail-Fast、停机 `$disconnect()`、15 条单测全绿 + 1 条可选真库 `test:pg`），在 `pnpm-workspace.yaml` 配置 `onlyBuiltDependencies` 兼容 pnpm v10 + Prisma 6，并在 `docs/glossary.md` 追加 12 组新术语至累计 307 项。 |

---

## 2. 六大实战项目进度总览

| 编号 | 项目目录 | 对应阶段 | 当前状态 | 最近更新课号 | 验收说明 |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **P1** | `projects/p1-cli-expense-tracker` | Phase 1 (L05–L11) | `ACCEPTED` | `L11` | **已正式结项验收**：完整落地严格领域类型、不可变纯函数、可辨识联合命令分发、泛型集合、深层只读报表、Zod + 原子 JSON 持久化、零依赖 CLI 交互入口与 5 套共 29 条 Vitest 自动化单元测试 |
| **P2** | `projects/p2-habit-dashboard-web` | Phase 2 (L12–L18) | `ACCEPTED` | `L18` | **已正式结项验收**：完整落地 Vite 6 + React 19 + TS 5.8 严格模式 + Tailwind CSS v4 `@theme` 设计令牌 + React Router v7 嵌套路由与 `React.lazy` 代码分割 + TanStack Query v5 缓存与乐观回滚 + React Hook Form + Zod 表单与环境变量启动校验 + 无障碍交互式 SVG 数据图表 + 13 套共 64 条 Vitest / Testing Library 自动化测试与 Rollup `manualChunks` 4 分包生产构建全绿 |
| **P3** | `projects/p3-bookmark-api-service` | Phase 3 (L19–L24) | `IN_PROGRESS` | `L21` | 已完成 Fastify 5 分层骨架 + Prisma 6 + PostgreSQL 16 四表建模（`User`/`Bookmark`/`Tag`/`BookmarkTag`）、初始迁移 SQL、`PrismaBookmarkRepository` 无缝替换内存仓储、`STORAGE_DRIVER` 跨字段 Fail-Fast、连接池优雅释放与 15 条离线单测 + 可选真库 `test:pg` |
| **P4** | `projects/p4-order-workflow-backend` | Phase 4 (L25–L31) | `NOT_STARTED` | — | — |
| **P5** | `projects/p5-teamflow-saas` | Phase 5 (L32–L37) | `NOT_STARTED` | — | — |
| **P6** | `projects/p6-ai-spec-ops-platform` | Phase 6 (L38–L42) | `NOT_STARTED` | — | — |

---

## 3. 全景 42 课开发进度明细（L01–L42）

> 状态枚举：`TODO`（未开始）| `STEP1_DONE` | `STEP2_DONE` | `IN_REVIEW` | `REJECTED`（整改中）| `PASSED`（已通过交付）| `ESCALATED`（挂起待拍板）

| 阶段 | 课号 | 课程标题 | Step 1 | Step 2 | Step 3 | 评审得分 / 轮次 | 当前状态 |
| :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| Phase 0 | `L01` | 代码到底是怎么跑起来的？开发环境零踩坑搭建 | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 0 | `L02` | TypeScript 为什么存在？编译期检查 vs 运行时执行 | ✅ | ✅ | ✅ | `94/100 (R1)` | `PASSED` |
| Phase 0 | `L03` | 像侦探一样查错：VS Code 断点调试与阅读调用栈 | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 0 | `L04` | 数据在内存里长什么样？值类型、引用类型与作用域心智 | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 1 | `L05` | 类型是值的集合：基础类型、字面量类型、联合与交叉 | ✅ | ✅ | ✅ | `97/100 (R2)` | `PASSED` |
| Phase 1 | `L06` | 函数、对象契约与“不可变数据”思维 | ✅ | ✅ | ✅ | `98/100 (R2)` | `PASSED` |
| Phase 1 | `L07` | 可辨识联合与类型收窄：把非法状态消灭在编译期 | ✅ | ✅ | ✅ | `97/100 (R2)` | `PASSED` |
| Phase 1 | `L08` | 泛型不是玄学：从“类型参数”到约束与常用工具类型 | ✅ | ✅ | ✅ | `94/100 (R2)` | `PASSED` |
| Phase 1 | `L09` | 类型体操的底层原理：条件类型、映射类型与 `infer` 实用边界 | ✅ | ✅ | ✅ | `94/100 (R2)` | `PASSED` |
| Phase 1 | `L10` | 异步编程与运行时边界：Promise、`async/await` 与 Zod 校验 | ✅ | ✅ | ✅ | `98/100 (R2)` | `PASSED` |
| Phase 1 | `L11` | 模块化、错误处理与 Vitest 单元测试实战（P1 验收） | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 2 | `L12` | 浏览器与 React 的第一性原理：UI = f(state) | ✅ | ✅ | ✅ | `95/100 (R2)` | `PASSED` |
| Phase 2 | `L13` | 状态心智模型与不可变更新：`useState` 与 `useReducer` | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 2 | `L14` | 副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用 | ✅ | ✅ | ✅ | `94/100 (R2)` | `PASSED` |
| Phase 2 | `L15` | 企业级组件架构：泛型组件、组合模式与 Context 边界 | ✅ | ✅ | ✅ | `95/100 (R2)` | `PASSED` |
| Phase 2 | `L16` | 复杂表单工程：React Hook Form + Zod 强类型校验 | ✅ | ✅ | ✅ | `95/100 (R2)` | `PASSED` |
| Phase 2 | `L17` | 路由架构与服务端状态：React Router v7 + TanStack Query | ✅ | ✅ | ✅ | `95/100 (R2)` | `PASSED` |
| Phase 2 | `L18` | 前端质量防线：Testing Library 组件测试与样式/构建规范（P2 验收） | ✅ | ✅ | ✅ | `97/100 (R2)` | `PASSED` |
| Phase 3 | `L19` | 看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器 | ✅ | ✅ | ✅ | `96/100 (R2)` | `PASSED` |
| Phase 3 | `L20` | 轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期 | ✅ | ✅ | ✅ | `90/100 (R2)` | `PASSED` |
| Phase 3 | `L21` | 关系型数据库心智与 Prisma 实战：建表、关联与迁移 | ✅ | ✅ | ✅ | `98/100 (R2)` | `PASSED` |
| Phase 3 | `L22` | 请求校验、统一错误模型与 RESTful 分页检索 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 3 | `L23` | 认证与安全基线：密码哈希、JWT 与 Refresh Token 机制 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 3 | `L24` | OpenAPI 契约文档与后端集成测试闭环（P3 验收） | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L25` | 为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L26` | NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L27` | 企业级权限模型（RBAC/ABAC）与全链路审计日志 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L28` | 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L29` | 性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L30` | 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 4 | `L31` | 企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收（P4 验收） | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L32` | pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L33` | 复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM） | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L34` | 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L35` | 全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L36` | 并发冲突、幂等性设计与实时协同（SSE） | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 5 | `L37` | 中大型前端工作台架构：权限路由、状态切分与渲染性能治理（P5 验收） | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 6 | `L38` | 自动化测试金字塔与 Playwright 全栈 E2E 实战 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 6 | `L39` | 全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 6 | `L40` | 容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 6 | `L41` | 【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理 | ⬜ | ⬜ | ⬜ | — | `TODO` |
| Phase 6 | `L42` | 资深全栈架构师结业综合验收：技术选型、架构评审与系统演进思维（P6 验收） | ⬜ | ⬜ | ⬜ | — | `TODO` |

---

## 4. 会话交接日志（Session Handoff Log）

> 按时间倒序记录（最新在最上面），仅保留必要交接事实，方便新会话 10 秒恢复上下文。

- **Session 21（`L21` 交付 · 进度过半 `50.0%` · `P3` Prisma 6 + PostgreSQL 16 建模与持久化落地）**：完成 `L21` 三件套（`lessons/phase-03-backend-foundations/L21-relational-db-and-prisma/`）、2 个基于真实 Prisma 6 的离线独立 Demo（`L21-D01` 108 行关系约束/`P2002`/`P2003`/级联删除实验室、`L21-D02` 118 行 N+1 爆炸 9 次/17 次 vs `include` 恒定 3 次实验室，均配置 `output = "../generated/prisma"` 隔离 Monorepo 客户端，含 2 组实测 Break-It Lab）、升级 `projects/p3-bookmark-api-service`（新增 `prisma/schema.prisma` 四表模型 `User`/`Bookmark`/`Tag`/`BookmarkTag`、`prisma/migrations/20261217000000_init_bookmark_schema/migration.sql`、`src/db/prisma.ts`、`src/repositories/prisma-bookmark-repository.ts` 零修改 `Route`/`Service` 并复用 `BOOKMARK_INCLUDE` 与去重、`prisma-bookmark-repository.test.ts` 5 条单测、`prisma-bookmark-repository.pg.test.ts` 可选真库测试，升级 `env.ts`/`.test.ts` 支持 `STORAGE_DRIVER` 跨字段 Fail-Fast 与 `index.ts` 停机 `$disconnect()`，15 条单测全绿），在根 `pnpm-workspace.yaml` 增加 `onlyBuiltDependencies` 兼容 pnpm v10 + Prisma 6，并在 `docs/glossary.md` 追加 12 组新术语至累计 307 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 86/100 → 整改 `R1-01`~`R1-04` → R2 `PASSED` 98/100）。下次新会话直接启动 **`L22`**（请求校验、统一错误模型与 RESTful 分页检索：用 Zod 接管 P3 路由入参/出参校验、落地 RFC 7807 统一错误模型并实现多标签筛选、关键词搜索与游标分页）。

- **Session 20（`L20` 交付 · `P3` Fastify 5 分层骨架与 Fail-Fast 落地）**：完成 `L20` 三件套（`lessons/phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/`）、2 个独立 Demo（`L20-D01` 95 行 Fastify 8 阶段请求生命周期与 `onRequest` 短路实验、`L20-D02` 79 行默认插件封装隔离 vs `fastify-plugin` 打破封装实验，含 2 组实测 Break-It Lab）、将 `projects/p3-bookmark-api-service` 从 L19 原生 `node:http` 升级为 Fastify 5 服务骨架（新增 `src/config/env.ts`/`.test.ts` Zod Fail-Fast、`src/repositories/bookmark-repository.ts`、`src/services/bookmark-service.ts`、`src/plugins/request-timing.ts`、`src/routes/health.ts` & `bookmarks.ts`、`src/app.ts`/`.test.ts` 共 9 条测试全绿，清理旧 `http/`/`server.ts` 过渡文件），并在 `docs/glossary.md` 追加 8 组新术语至累计 295 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 86/100 → 整改 `R1-01`~`R1-02` → R2 `PASSED` 90/100）。下次新会话直接启动 **`L21`**（关系型数据库心智与 Prisma 实战：启动本地 Docker Compose PostgreSQL 16，使用 Prisma 6 建模与迁移并实现 `PrismaBookmarkRepository`）。

- **Session 19（`L19` 交付 · Phase 3 与 `P3` 正式启航）**：完成 `L19` 三件套（`lessons/phase-03-backend-foundations/L19-http-and-node-network-layer/`）、2 个零外部依赖且 100% 确定性的独立 Demo（`L19-D01` 116 行原生 `node:http` 路由/JSON 解析/`200`/`201`/`204`/`400`/`404`/`405` 与 `POST` vs `DELETE` 幂等对照实验室；`L19-D02` 111 行 `Readable.from` 多字节 UTF-8 跨分片 `U+FFFD` 乱码 vs `Buffer.concat(chunks, totalBytes)` 及 `413` 限流实验室，共 4 组实测 Break-It Lab）、正式初始化 `projects/p3-bookmark-api-service`（含 `docker-compose.yml` PostgreSQL 16 Alpine + `pg_isready` 健康探针 + 命名数据卷、`.env.example`、`src/types/bookmark.ts`、`src/http/body-parser.ts`、`src/http/response.ts`、`src/server.ts`、`src/index.ts` 与 `src/server.test.ts` 6 条真实 HTTP 集成测试全绿），并在 `docs/glossary.md` 追加 15 组新术语至累计 287 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 81/100 → 逐条整改全部 `R1-01`~`R1-07` → R2 `PASSED` 96/100），全仓 `verify:all` 41 个包（38 Demo + P1 + P2 + P3）全绿。下次新会话直接启动 **`L20`**（轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期，引入 Fastify 5 重构 P3 骨架与 Route/Service/Repository 分层并增加 Zod 环境变量 Fail-Fast 启动校验；继续保持后续 Phase 3–6 后端依赖优先走本地 Docker Compose）。

- **Session 18（`L18` 交付 · Phase 2 圆满收官 & `P2` 正式结项验收 `ACCEPTED`）**：完成 `L18` 三件套（`lessons/phase-02-modern-frontend/L18-testing-library-styles-and-build/`）、2 个 100% 确定性独立 Demo（`L18-D01` React Testing Library + `userEvent` 面向用户行为组件测试实验室，3 条测试覆盖空校验/延迟悬停防重/500 重试；`L18-D02` 120 行 Vite `VITE_` 环境变量 Zod + `http:`/`https:` 协议白名单、Tailwind 静态扫描陷阱 vs `Record` 查表与分包体积预算实验室，共 4 组实测 Break-It Lab）、完成 `projects/p2-habit-dashboard-web` 结项验收升级（新增 `@testing-library/react`/`user-event`/`jest-dom`、`vitest.config.ts`、`src/test/setup.ts`、`src/vite-env.d.ts`、`src/config/env.ts`/`.test.ts`、`src/components/insights/HabitInsightsCharts.tsx`/`.test.tsx`、`src/flows/habit-checkin-flow.test.tsx`，升级 `src/index.css` `@theme` 与 `:focus-visible`、`vite.config.ts` Rollup `manualChunks`、`App.tsx` `React.lazy`+`<Suspense>` 懒加载 `InsightsPage`、`main.tsx`/`DashboardHeader`/`InsightsPage`/`habit-queries.test.tsx`/`App.test.tsx`/`README.md`，清偿 L17 全部测试待办，13 套共 64 条 Vitest/RTL 测试 + Vite 4 分包构建全绿），并在 `docs/glossary.md` 追加 11 组新术语至累计 272 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 82/100 → 整改全部 `R1-01`~`R1-07` → R2 `PASSED` 97/100），全仓 `verify:all` 38 个包（36 Demo + P1 + P2）全绿。下次新会话正式开启 **Phase 3**，直接启动 `L19`（看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器，并初始化 `projects/p3-bookmark-api-service` 工程；用户明确约定：后续开发后端项目优先使用本地 Docker / Docker Compose 启动 PostgreSQL、Redis 等基础设施）。

- **Session 17（`L17` 交付 · `P2` React Router v7 嵌套路由与 TanStack Query v5 异步缓存落地）**：完成 `L17` 三件套（`lessons/phase-02-modern-frontend/L17-routing-and-server-state/`）、2 个基于 `jsdom` + React 19 `createRoot`/`act` 的 100% 确定性独立 Demo（`L17-D01` 120 行嵌套 Layout/`<Outlet />`/`<NavLink>`/`useParams`/404 实验室，`L17-D02` 116 行请求去重、0ms 乐观更新与 500 自动回滚实验室，共 4 组实测 Break-It Lab）、升级 `projects/p2-habit-dashboard-web`（新增 `react-router@^7.5.0`/`@tanstack/react-query@^5.71.0`，新增 `src/api/habit-repository.ts`/`.test.ts`、`src/queries/habit-queries.ts`/`.test.tsx`、`src/queries/HabitRepositoryContext.tsx`、`src/layouts/DashboardLayout.tsx`、`src/pages/DashboardPage.tsx`/`HabitDetailPage.tsx`/`InsightsPage.tsx`/`NotFoundPage.tsx`，升级 `DashboardHeader`/`App`/`main`/`App.test.tsx`/`README.md`，10 套共 51 条 Vitest 测试 + Vite 生产构建全绿），并在 `docs/glossary.md` 追加 13 组新术语至累计 261 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 84/100 → 逐条整改全部 `R1-01`~`R1-06` → R2 `PASSED` 95/100），全仓 `verify:all` 36 个包（34 Demo + P1 + P2）全绿。下次新会话直接启动 **`L18`**（前端质量防线：Testing Library 组件测试与样式/构建规范，为 P2 补全核心打卡流程组件测试与 `/insights` 数据图表升级并完成 P2 正式结项验收；另可顺带在 P2 中补充 `HabitDetailPage`/`InsightsPage` 加载态 DOM 属性断言与 `useHabitDetailQuery` `initialDataUpdatedAt` 测试）。

- **Session 16（`L16` 交付 · `P2` React Hook Form + Zod 复杂配置表单落地）**：完成 `L16` 三件套（`lessons/phase-02-modern-frontend/L16-complex-forms-rhf-and-zod/`）、2 个基于 `jsdom` + React 19 `createRoot`/`act` 的 100% 确定性独立 Demo（`L16-D01` 117 行受控 `useState` vs 非受控 RHF 渲染对照与 `zodResolver`/`valueAsNumber`/`.superRefine` 跨字段联动及无障碍验证，`L16-D02` 114 行 `useFieldArray` 动态数组 `key={index}` 错位反例 vs `key={field.id}` + 跨行查重，共 4 组实测 Break-It Lab）、升级 `projects/p2-habit-dashboard-web`（新增 `react-hook-form@^7.55.0`/`@hookform/resolvers@^5.0.1`/`zod@^3.24.2`，新增 `src/schemas/habit-form-schema.ts`/`.test.ts` 与 `src/components/HabitFormModal.tsx`/`.test.tsx`，扩展 `HabitItem` 向后兼容可选 `frequency`/`reminderTimes` 与 `CREATE_HABIT`/`UPDATE_HABIT` 动作，强化 `habit-storage-guard.ts` 跨字段一致性守卫，升级 `DashboardHeader`/`HabitCard`/`App`/`App.test.tsx`/`README.md`，8 套共 51 条 Vitest 测试 + Vite 生产构建全绿），并在 `docs/glossary.md` 追加 13 组新术语至累计 248 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 81/100 → 逐条整改全部 `R1-01`~`R1-06` → R2 `PASSED` 95/100），全仓 `verify:all` 34 个包（32 Demo + P1 + P2）全绿。下次新会话直接启动 `L17`（路由架构与服务端状态：React Router v7 + TanStack Query，将 P2 数据层升级为异步 Repository + TanStack Query 缓存/乐观更新与多页面嵌套路由）。

- **Session 15（`L15` 交付 · `P2` 通用 UI 原语与拆包 Context 架构落地）**：完成 `L15` 三件套（`lessons/phase-02-modern-frontend/L15-enterprise-component-architecture/`）、2 个基于 `jsdom` + React 19 `createRoot`/`act` 的 100% 确定性独立 Demo（`L15-D01` 116 行零 `any` 强类型泛型 `DataTable<T>`，`L15-D02` 120 行大杂烩 vs 拆包 Context + `useMemo` + `React.memo` 渲染计数对照与哨兵护栏，共 4 组实测 Break-It Lab）、升级 `projects/p2-habit-dashboard-web`（新增 `src/components/ui/Card.tsx`、`Select.tsx`、`Modal.tsx`、`DataTable.tsx`、`ui-primitives.test.tsx` 与 `src/context/DashboardPreferencesContext.tsx`/`.test.tsx`，改造 `SummaryCard`/`HabitCard`/`HabitFilterBar`/`DashboardHeader`/`App`/`App.test.tsx`/`README.md`，支持卡片/表格双视图、舒适/紧凑密度切换、基于 `inspectedHabitId` 派生的习惯详情 `Modal` 与弹窗期间暂停 `/`、`Esc` 快捷键隔离，6 套共 39 条 Vitest 单测 + Vite 生产构建全绿），并在 `docs/glossary.md` 追加 13 组新术语至累计 235 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 84/100 → 逐条整改全部 `R1-01`~`R1-05` → R2 `PASSED` 95/100），全仓 `verify:all` 32 个包（30 Demo + P1 + P2）全绿。下次新会话直接启动 `L16`（复杂表单工程：React Hook Form + Zod 强类型校验，可直接在 P2 复用本课的 `Modal`/`Select<T>` 原语构建创建与编辑习惯配置表单）。

- **Session 14（`L14` 交付 · `P2` 本地持久化与键盘快捷键自定义 Hook 落地）**：完成 `L14` 三件套（`lessons/phase-02-modern-frontend/L14-effects-and-custom-hooks/`）、2 个基于 `jsdom` + React 19 `createRoot`/`act` 的 100% 确定性独立 Demo（`L14-D01` 115 行漏写依赖陈旧闭包与漏写清理监听器泄漏对照，`L14-D02` 116 行无取消竞态覆盖 vs 防抖 + `AbortController` + `cancelled` 泛型 Hook `useDebouncedSearch<T>`，共 4 组实测 Break-It Lab）、升级 `projects/p2-habit-dashboard-web`（新增 `src/state/habit-storage-guard.ts`、`src/hooks/use-local-storage.ts`、`src/hooks/use-local-storage.test.tsx`、`src/hooks/use-keyboard-shortcut.ts`、`src/hooks/use-keyboard-shortcut.test.tsx`，升级 `HabitFilterBar`/`DashboardHeader`/`App`/`App.test.tsx`/`README.md`，复用 `habitBoardReducer` 保持单一真相源，实现强守卫 `localStorage` 自动保存与恢复、动态切换 `key` 防跨键污染、跨标签 `storage` 同步及 `/`、`Esc` 快捷键，4 套共 30 条 Vitest 单测 + Vite 生产构建全绿），并在 `docs/glossary.md` 追加 14 组新术语至累计 222 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 78/100 → 整改全部 `R1-01`~`R1-09` → R2 `PASSED` 94/100），全仓 `verify:all` 30 个包（28 Demo + P1 + P2）全绿。下次新会话直接启动 `L15`（企业级组件架构：泛型组件、组合模式与 Context 边界，抽离 P2 通用 UI 原语并构建泛型表格/Context 拆包 Demo）。

- **Session 13（`L13` 交付 · `P2` 交互式 `useReducer` 状态与多维筛选落地）**：完成 `L13` 三件套（`lessons/phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/`）、2 个基于 `jsdom` + React 19 `createRoot`/`act` 的独立 Demo（`L13-D01` 114 行渲染快照/函数式更新器/`Object.is` 原地篡改跳过刷新 vs 不可变更新，`L13-D02` 120 行强类型 `useReducer`+`assertNever` 与冗余 `useState` 撕裂 vs 派生状态，共 4 组实测 Break-It Lab）、升级 `projects/p2-habit-dashboard-web`（新增 `jsdom` 开发依赖、`src/state/habit-reducer.ts`、`src/state/habit-reducer.test.ts`、`src/components/HabitFilterBar.tsx`，升级 `HabitCard`/`DashboardHeader`/`App`/`App.test.tsx`，实现实时打卡/撤销防负、暂停/恢复保留原完成态与分类/状态/关键词多维组合筛选，17 条 Vitest 测试 + Vite 生产构建全绿），并在 `docs/glossary.md` 追加 16 组新术语至累计 208 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 84/100 → 整改全部 `R1-01`~`R1-05` → R2 `PASSED` 96/100），全仓 `verify:all` 28 个包（26 Demo + P1 + P2）全绿。下次新会话直接启动 `L14`（副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用，为 P2 封装 `localStorage` 本地持久化同步 Hook 与键盘快捷键 Hook，如按 `/` 聚焦 `#habit-search-input`）。

- **Session 12（`L12` 交付 · Phase 2 与 P2 启航）**：完成 `L12` 三件套（`lessons/phase-02-modern-frontend/L12-browser-and-react-first-principles/`）、2 个独立 React 19 Demo（`L12-D01` 109 行命令式 DOM 漏同步撕裂 & 手拼 HTML XSS vs React `UI = f(state)` 声明式渲染与自动转义，`L12-D02` 106 行 JSX vs `jsx()` 原始 `ReactElement`/`Symbol(react.transitional.element)` 解剖与强类型 `Props`/`ReactNode`/唯一 `key` 实验室，共 4 组实测 Break-It Lab）、正式初始化 `projects/p2-habit-dashboard-web`（Vite 6 + React 19 + TS 5.8 严格模式 + Tailwind CSS v4 静态看板骨架，含 14 个文件与 8 条 Vitest 自动化边界/XSS 单测，`typecheck`/`test`/`vite build` 全绿），并在 `docs/glossary.md` 追加 17 组新术语至累计 192 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 84/100 → 整改全部 `R1-01`~`R1-06` → R2 `PASSED` 95/100），全仓 `verify:all` 26 个包（24 Demo + P1 + P2）全绿。下次新会话直接启动 `L13`（状态心智模型与不可变更新：`useState` 与 `useReducer`，为 P2 接入实时点击打卡状态切换与多维筛选，注意 `HabitItem` 在 `L12` 暂用扁平 `status` + `completedToday` 且约定 `paused` 优先，可在 `L13` 结合状态更新规则保持一致）。

- **Session 11（`L11` 交付 · Phase 1 圆满收官 & P1 正式结项验收 `ACCEPTED`）**：完成 `L11` 三件套（`lessons/phase-01-ts-core/L11-modules-error-handling-and-vitest/`）、2 个独立 Demo（`L11-D01` 3 文件 ESM 具名导入导出 + `AppError`/`ConfigStorageError` + `cause` 链 vs `Result` 双轨实验室，`L11-D02` Vitest AAA 8 条边界单测驱动修复 `Date.UTC` 静默滚月、首尾空白与临界等号 Bug 实验室，共 4 组实测 Break-It Lab）、补全 `projects/p1-cli-expense-tracker` CLI 交互入口与单元测试验收（新增 `src/errors/cli-error.ts`、`src/cli/arg-parser.ts`、`src/cli/runner.ts`，瘦身 `src/index.ts` 为 30 行入口，新增 5 套共 29 条 Vitest 单测一次性清偿全部前序边界清单并实测 CLI 交互闭环），并在 `docs/glossary.md` 追加 15 组新术语至累计 175 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 82/100 → 整改全部 `R1-01`~`R1-05` → R2 `PASSED` 96/100），全仓 `verify:all` 23 个包（22 Demo + P1）全绿。下次新会话正式开启 **Phase 2**，直接启动 `L12`（浏览器与 React 的第一性原理：`UI = f(state)`，并初始化实战项目 `projects/p2-habit-dashboard-web`）。

- **Session 10（`L10` 交付 · P1 本地 JSON 原子持久化与 Zod 启动校验防线落地）**：完成 `L10` 三件套（`lessons/phase-01-ts-core/L10-async-promises-and-zod-boundaries/`）、2 个独立 Demo（`L10-D01` 116 行事件循环三层顺序/串行 150ms vs 并发倒序 80ms 保序/`Promise.all` 快速失败 vs `Promise.allSettled` 隔离实验室，`L10-D02` 115 行 `JSON.parse + as` 放行脏数据反例 vs Zod `safeParse` 与 `z.infer` 单一真相源实验室，共 4 组实测 Break-It Lab）、锁定安装 `zod@^3.24.2` 并升级 `projects/p1-cli-expense-tracker`（新增 `src/schemas/expense-schema.ts`、`src/services/ledger-storage.ts`，升级 `src/index.ts` 为 4 阶段异步全链路演练），并在 `docs/glossary.md` 追加 15 组新术语至累计 160 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 82/100 → 整改全部 `R1-01`~`R1-06` → R2 `PASSED` 98/100），全仓 `verify:all` 21 个包（20 Demo + P1）全绿。下次新会话直接启动 `L11`（模块化、错误处理与 Vitest 单元测试实战，补全 P1 CLI 交互入口与单元测试并完成 P1 验收；单测需一并覆盖 `collection.ts` 的 `"__proto__"`/越界空页、`buildLedgerReport` 无支出币种，以及 `ledger-storage.ts` 的 `ENOENT`/损坏 JSON/脏字段/重复 ID/原子写入边界）。

- **Session 09（`L09` 交付 · P1 报表类型派生工具与深层只读分析报表落地）**：完成 `L09` 三件套（`lessons/phase-01-ts-core/L09-conditional-mapped-and-infer-boundaries/`）、2 个独立 Demo（`L09-D01` 分布式条件类型/`[T]` 关分发/映射修饰符/递归 `DeepReadonly`/`infer` 与 `MyAwaited` 实验室，`L09-D02` 过度类型体操报错 `never` 反例 vs `KeysOfValueType` 清晰派生与企业 3 条停手红线，共 4 组实测 Break-It Lab）、升级 `projects/p1-cli-expense-tracker`（新增 `src/types/type-utils.ts`：`DeepReadonly`/`KeysOfValueType`/`ExtractOkValue`/`ExtractErrValue`，新增 `src/types/report.ts` 与 `src/services/report-generator.ts`，扩展 `command.ts` 的 `ReportCommand` 与 `CommandSuccessByType<TType>`、`command-dispatcher.ts` 与 `index.ts`），并在 `docs/glossary.md` 追加 12 组新术语至累计 145 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 85/100 → 整改全部 `R1-01`~`R1-06` → R2 `PASSED` 94/100），全仓 `verify:all` 19 个包（18 Demo + P1）全绿。下次新会话直接启动 `L10`（异步编程与运行时边界：Promise、`async/await` 与 Zod 校验，并为 P1 实现本地 JSON 文件安全读写与启动数据校验；另注：`L11` 补单测时一并覆盖 `buildLedgerReport` 无支出币种边界与 `collection.ts` 的 `"__proto__"`/越界空页边界）。

- **Session 08（`L08` 交付 · P1 泛型集合工具与常用工具类型落地）**：完成 `L08` 三件套（`lessons/phase-01-ts-core/L08-generics-constraints-and-utility-types/`）、2 个独立 Demo（`L08-D01` 泛型函数/泛型接口/`extends` 约束/`keyof` 与 `T[K]` 实验室，`L08-D02` `Partial`/`Pick`/`Omit`/`Record`/`ReturnType` 与手写 `MyPick`/强约束 `MyOmit` 实验室，共 4 组实测 Break-It Lab）、升级 `projects/p1-cli-expense-tracker`（新增 `src/utils/collection.ts` 通用过滤/分页/分组泛型纯函数与 `PageResult<T>`，以 `Object.hasOwn` + `Object.defineProperty` 防原型键误读与 `__proto__` 篡改；用 `Partial<Pick<...>>` 重构 `ExpenseFilter` 并用 `Record<ExpenseCategory, string>` 定义全覆盖中文标签；在 `result.ts`/`command.ts`/`command-dispatcher.ts`/`index.ts` 扩展 `PaginationError`、`paginate`/`group` 命令及第 3 页越界空页验证），并在 `docs/glossary.md` 追加 17 项新术语至累计 133 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 83/100 → 整改全部 `R1-01`~`R1-06` → R2 `PASSED` 94/100），全仓 `verify:all` 17 个包（16 Demo + P1）全绿。下次新会话直接启动 `L09`（条件类型、映射类型、`infer` 与企业工程停手红线，并为 P1 报表模块编写清晰可控的类型派生工具；另注：`L11` 补单测时请覆盖 `collection.ts` 的 `"__proto__"` 分组与越界空页边界）。

- **Session 07（`L07` 交付 · P1 `Result<T, E>` 与 CLI 命令分发落地）**：完成 `L07` 三件套（`lessons/phase-01-ts-core/L07-discriminated-unions-and-narrowing/`）、2 个独立 Demo（`L07-D01` 控制流分析/`typeof`/精确判空/`in`/`Array.isArray`/自定义类型守卫实验室，`L07-D02` 支付状态机可辨识联合与 `never` 穷尽检查实验室，共 4 组实测 Break-It Lab）、升级 `projects/p1-cli-expense-tracker`（新增 `src/types/result.ts`、`src/types/command.ts`、`src/services/command-dispatcher.ts`，将 `addExpense`/`removeExpenseById` 升级为显式 `Result<readonly ExpenseRecord[], LedgerError>` 并更新 `src/index.ts` 与 `README.md`），并在 `docs/glossary.md` 追加 13 项新术语至累计 116 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 86/100 → 整改全部 `R1-01`~`R1-06` → R2 `PASSED` 97/100），全仓 `verify:all` 15 个包（14 Demo + P1）全绿。下次新会话直接启动 `L08`（泛型函数、`extends` 约束、`keyof`、常用工具类型，并为 P1 抽象通用过滤/分页/分组泛型工具函数）。

- **Session 06（`L06` 交付 · P1 纯函数核心落地）**：完成 `L06` 三件套（`lessons/phase-01-ts-core/L06-functions-contracts-and-immutability/`）、2 个独立 Demo（`L06-D01` `interface`/`readonly`/`exactOptionalPropertyTypes`/`Object.freeze` 实验室，`L06-D02` `filter`/`map`/`reduce`/`find`/`toSorted` 无副作用流水线实验室，共 4 组实测 Break-It Lab）、升级 `projects/p1-cli-expense-tracker`（`src/types/expense.ts` 升级为 `interface` + `readonly`、新增 `src/services/expense-ledger.ts` 6 个无副作用纯函数并兑现正整数金额校验、更新 `src/index.ts` 与 `README.md`），并在 `docs/glossary.md` 追加 14 项新术语至累计 103 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 89/100，触发 `B3` → 修复全部 `R1-01`~`R1-05` → R2 `PASSED` 98/100），全仓 `verify:all` 13 个包（12 Demo + P1）全绿。下次新会话直接启动 `L07`（引入 `Result<T, E>` 可辨识联合与 CLI 命令分发）。

- **Session 05（`L05` 交付 · Phase 1 与 P1 启航）**：完成 `L05` 三件套（`lessons/phase-01-ts-core/L05-types-as-sets-unions-intersections/`）、2 个独立 Demo（`L05-D01` 类型即集合/字面量/联合/交叉实验室，`L05-D02` `unknown` 安全门卫 vs `any` 毒药传染实验室，共 4 组实测 Break-It Lab）、正式初始化实战项目 `projects/p1-cli-expense-tracker`（`package.json`、`tsconfig.json`、`README.md`、`src/types/expense.ts`、`src/index.ts`，约定财务金额整数“分” `amountCents` 与 `RecordMeta & ExpensePayload` 拆分交叉建模，并在 `L06` 补充正整数校验与纯函数增删查/统计），并在 `docs/glossary.md` 追加 12 项新术语至累计 89 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 90/100，触发 `B8` → 修复全部 `R1-01`~`R1-05` → R2 `PASSED` 97/100），全仓 `verify:all` 11 个包（10 Demo + P1）全绿。下次新会话直接启动 `L06`。
- **Session 04（`L04` 交付 · Phase 0 收官）**：完成 `L04` 三件套（`lessons/phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/`）、2 个独立 Demo（`L04-D01` 值类型/引用类型/`const`/副作用与浅深拷贝实验室、`L04-D02` 词法与块级作用域/变量遮蔽实验室，共 4 组实测 Break-It Lab），在 `docs/glossary.md` 追加 18 项新术语至累计 77 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 89/100，0 Blocker，因 `A5=7<8` 打回 → 整改全部 `R1-01`~`R1-04` 及 FAQ Q4 补强 → R2 `PASSED` 96/100），全仓 `verify:all` 8 个 Demo 全部通过，Phase 0 圆满收官。下次新会话直接启动 Phase 1 `L05` 并初始化 `projects/p1-cli-expense-tracker`。
- **Session 03（`L03` 交付）**：完成 `L03` 三件套（`lessons/phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/`）、2 个独立 Demo（`L03-D01` 埋有 3 个隐蔽逻辑 Bug 的断点侦探靶场、`L03-D02` 4 层同步调用链与 `Error.stack` 解剖台）、仓库级 `.vscode/launch.json` 调试启动配置（基于 `node --import tsx` 与 `skipFiles` 屏蔽 `<node_internals>/**`），并在 `docs/glossary.md` 追加 18 项新术语至累计 59 项。Step 3 独立子 Agent 两轮对抗评审（R1 `REJECTED` 85/100 → 整改全部 3 Blocker + 4 Minor → R2 `PASSED` 96/100），全仓 `verify:all` 6 个 Demo 全部通过。下次新会话直接启动 `L04`。
- **Session 02（`L02` 交付）**：完成 `L02` 三件套（`lessons/phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/`）、2 个独立 Demo（`L02-D01` 含 `start:js` 纯 JS 炸雷对照 + TS 安全版，`L02-D02` 含 `tsc` 拦截 vs `tsx` 强跑放行的类型擦除震撼实验）与 `docs/glossary.md`（追加 14 项新术语至累计 41 项）。Step 3 独立评审 Round 1 一次 `PASSED`（94/100，0 Blocker / 0 Major），全仓 `verify:all` 4 个 Demo 全部通过。下次新会话直接启动 `L03`。
- **Session 01（`L01` 交付）**：完成根依赖安装（新增根 `devDependencies`: `@types/node@^22.15.0`）；修复 `scripts/verify-workspace.mjs` 在 Windows Node 24 下调用 `pnpm.cmd` 报 `EINVAL` 的兼容性（改为 `cmd.exe /d /s /c pnpm.cmd`）；完成 `L01` 三件套（`lessons/phase-00-mindset-and-setup/L01-how-code-runs-and-setup/`）、2 个独立 Demo（`L01-D01`、`L01-D02`）与 `docs/glossary.md`（27 项基础术语）。Step 3 经独立子 Agent 两轮对抗评审（R1 `REJECTED` 87/100 → 整改全部 6 项 → R2 `PASSED` 96/100），全仓 `verify:all` 通过。下次新会话直接启动 `L02`。
- **Session 00（初始化）**：搭建完成全部 Spec 规范、`AGENTS.md`、三步走角色规范、4 套模板、Monorepo 骨架、`verify-workspace.mjs`、`status.mjs` 与本进度表。下次新会话直接从 `L01` 启动。
