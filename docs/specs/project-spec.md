# 工程总规范 (`project-spec.md`)

> 本文档是《TypeScript 全栈从零到中大型企业资深工程师》自学教程工程的顶层技术与结构宪法。所有课程分析、正文写作、最小化 Demo、实战项目与自检评审均须严格遵循本文档约定。

---

## 1. 项目愿景与核心定位

- **工程名称**：`TypeScript Fullstack Expert`（面向弱基础学员的 TypeScript 全栈从零到中大型企业资深工程师自学体系）
- **核心使命**：彻底消除“入门教程太浅学完进不了厂，进阶资料太晦涩零基础看不懂”的断层。通过**认知降维讲解 + 最小化独立 Demo 逐点攻克 + 多项目阶梯实战 + 严格三步走质量闭环**，让编程基础薄弱的自学者稳步成长为可独立驾驭中大型企业复杂业务的全栈工程师。
- **非目标（明确不做）**：
  - 不追求“7 天速成”“一小时精通”式的浅层 API 罗列；
  - 不编写无法在本地直接运行验证的“纸上谈兵伪代码”；
  - 不把所有技术塞进一个庞大臃肿的单体项目从第 1 课改到最后 1 课。

---

## 2. 目标学习者画像与教学对策

### 2.1 学习者画像

| 维度 | 典型特征 | 高频劝退点 | 本工程核心对策 |
| :--- | :--- | :--- | :--- |
| **编程基础** | 仅了解极少量变量/循环概念，甚至完全零基础；对“内存、异步、进程、协议”无直觉 | 文档一上来默认懂终端、Git、包管理器、HTTP、回调地狱 | **Phase 0 零假设破冰** + 术语首次出现必解释 + 全局词汇表 |
| **报错耐受度** | 遇到红色报错栈直接慌乱，不知从哪一行看起 | TS 类型报错冗长、环境版本不一致、依赖安装失败 | 锁定统一运行环境；每个 Demo 内置**“动手改错实验”**，主动带学员读懂报错 |
| **抽象理解力** | 对泛型、闭包、依赖注入、数据库事务、状态机等抽象概念难以建立心智模型 | 直接甩概念定义或高难度类型体操 | 强制采用**生活化类比 → 最小化独立 Demo → 底层原理图解 → 业务集成**四段式认知阶梯 |
| **自学自律与 AI 使用** | 容易直接让 AI 写整段代码并复制粘贴，导致“以为懂了，合上 AI 啥也不会” | 陷入复制粘贴依赖，缺乏调试与独立拆解能力 | 全程嵌入**分阶段 AI 辅助开发规范**：新手期严禁代写、用 AI 追问原理；工程期用 Spec 与类型系统约束 AI |

---

## 3. 分阶段目标能力矩阵

学完本套教程并独立完成全部 6 个实战项目后，学员应达到**中大型企业 P6+ / 资深 TypeScript 全栈工程师**核心工程素养：

| 阶段 | 能力主题 | 学完能独立做什么（可验证结果） | 对应实战项目 | 职场能力对标 |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | 编程心智与环境破冰 | 独立配置 Node/pnpm/VS Code 断点调试环境，说清“源码 → 类型检查 → 运行”全过程，用结构化提示词向 AI 提问 | 无大型项目（4 个基础实验 Demo） | 入门准备就绪 |
| **Phase 1** | TS 语言本质与类型系统 | 熟练驾驭联合/交叉/类型收窄/泛型/工具类型，用 Zod 守住运行时边界，写出高测试覆盖率的纯 TS CLI 工具 | **P1**：CLI 个人记账与预算分析引擎 | 具备扎实 TS 编程基本功 |
| **Phase 2** | 现代前端工程架构 | 独立构建可维护的 React 19 + TS 前端应用：合理拆分组件与状态、处理复杂表单校验与服务端缓存、编写组件测试 | **P2**：习惯追踪与数据可视化 Web 面板 | 初中级前端工程师 |
| **Phase 3** | 后端底层与轻量 API | 从 HTTP 报文层面理解 REST API，使用 Fastify + Prisma + PostgreSQL 独立完成带认证、校验与 OpenAPI 文档的服务端接口 | **P3**：书签与知识标签 REST API 服务 | 初中级 Node.js 后端工程师 |
| **Phase 4** | 企业级后端架构（NestJS） | 驾驭 NestJS 分层架构（DI/Module/Guard/Interceptor/Filter）、RBAC、事务与锁、Redis/BullMQ 异步任务、SQL 索引调优 | **P4**：企业级订单流转与多级审批后端 | 中高级 Node.js 后端工程师 |
| **Phase 5** | 中大型全栈架构与 Monorepo | 主导 pnpm Monorepo 工程化、前后端共享契约全链路类型安全、多租户隔离、复杂有限状态机与高并发幂等防重 | **P5**：TeamFlow 多租户研发协作 SaaS 平台 | 高级全栈工程师 |
| **Phase 6** | 质量、性能、云原生与 AI 工程 | 搭建测试金字塔与 E2E、排查内存/慢查询性能瓶颈、完成 Docker/CI 交付，并用 Spec/Rules 驱动 AI 高质量产出与安全审计 | **P6**：企业级可观测与 AI Spec 驱动交付工作台 | **中大型企业资深 TS 全栈工程师** |

---

## 4. 技术栈锁定清单与版本策略

为保证教程可长期复现、减少弱基础学员在环境踩坑上的时间消耗，全仓库锁定以下统一技术栈（采用 **主版本锁定、小版本兼容** 策略）：

### 4.1 核心运行与工程基础设施

| 类别 | 锁定选型 | 版本要求 | 选型理由（贴合中大型企业） | 可替换点说明 |
| :--- | :--- | :--- | :--- | :--- |
| **运行时** | Node.js LTS | `>= 22.14.0`（推荐 22 LTS / 24） | 企业 Node.js 生产绝对主力；内置原生测试与现代 ESM 支持 | 仅作底层运行时，不替换为 Bun/Deno 以免生态差异干扰教学 |
| **包管理器** | pnpm | `>= 10.0.0`（锁定 `10.22.x`） | Monorepo 原生支持极佳、硬链接省磁盘、严防幽灵依赖，中大型 TS 团队事实标准 | 如企业使用 Turborepo，可在 Phase 5 叠加任务缓存层 |
| **语言与编译器** | TypeScript | `^5.8.x` | 全程严格模式（`strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`） | 随官方稳定版平滑升级 |
| **TS 直接运行器** | tsx | `^4.19.x` | 零配置运行 `.ts` Demo 与脚本，新手心智负担最低 | 生产构建阶段使用 `tsc` / `tsup` / Vite / Nest CLI |
| **代码规范与格式化** | ESLint (Flat Config) + Prettier | ESLint 9 + `@typescript-eslint` 8 | 企业级最主流规则生态，可精确拦截不安全类型与 React/Nest 误用 | Phase 5/6 可对比介绍 Biome |
| **单元与集成测试** | Vitest | `^3.0.x` | 对 TS/ESM 原生支持极佳、API 与 Jest 高度一致、执行速度极快 | NestJS 传统项目可用 Jest，语法几乎无缝迁移 |
| **端到端测试** | Playwright | `^1.51.x` | 现代前端与全栈 E2E 事实标准，调试工具（Trace Viewer）对新手友好 | — |

### 4.2 前端技术栈（已确认：Vite + React 19 前后端分离路线）

| 类别 | 锁定选型 | 选型理由 | 可替换点说明 |
| :--- | :--- | :--- | :--- |
| **构建与框架** | Vite 6 + React 19 + TypeScript | 前后端边界极其清晰，最利于弱基础学员分清客户端与服务端职责；贴合企业 SaaS / 中后台主流 | 如业务强依赖 SEO/首屏 SSR，可在完成 Phase 5 后平滑迁移至 Next.js App Router |
| **路由** | React Router v7（声明式/数据路由模式） | 生态最广、文档成熟、嵌套布局与权限守卫清晰 | 企业新项目也可选 TanStack Router（Phase 5 补充对比） |
| **服务端状态** | TanStack Query v5 | 现代 React 处理请求缓存、失效刷新、乐观更新的行业标准 | — |
| **表单与校验** | React Hook Form + Zod | 性能优异，且 Zod Schema 可直接跨前后端复用 | — |
| **样式与组件规范** | Tailwind CSS v4 + 无头组件思路（Radix/shadcn 模式） | 避免 CSS 命名冲突与样式覆盖黑盒，利于建立组件设计系统 | 企业中后台也常用 Ant Design / MUI |

### 4.3 后端与数据技术栈（已确认：Fastify → NestJS 渐进路线 + Prisma 为主）

| 类别 | 锁定选型 | 选型理由 | 可替换点说明 |
| :--- | :--- | :--- | :--- |
| **轻量后端框架（Phase 3）** | Fastify 5 | 架构透明、性能优异、插件机制清晰，适合从零讲透 HTTP 生命周期、路由、钩子与 Schema 校验 | 边缘/Serverless 场景可选 Hono（原理相通） |
| **企业级后端框架（Phase 4–6）** | NestJS 11（支持 Fastify/Express 适配器） | 中大型企业 TS 后端绝对主流；强制模块化、依赖注入、分层规范，最适合团队协作与复杂业务 | — |
| **主数据库** | PostgreSQL 16+（通过 Docker Compose 本地一键启动） | 关系型事务、JSONB、索引能力、并发锁机制最完整，中大型企业首选 | — |
| **主 ORM** | Prisma 6 | 声明式 Schema 极其直观、迁移工具链完善、自动生成强类型 Client，大幅降低弱基础建模门槛 | **Phase 4 专题补充**：原生 SQL 执行计划（`EXPLAIN ANALYZE`）与 **Drizzle ORM** 底层原理及选型对比 |
| **缓存与异步队列** | Redis 7 + BullMQ | 企业级缓存、分布式锁、延迟/重试/死信队列标准组合 | 大规模异步事件流可演进至 Kafka / RabbitMQ |
| **API 契约与校验** | Zod + OpenAPI 3.1（`openapi-typescript` / `@nestjs/swagger`） | 打通后端接口定义与前端请求 SDK 的全链路类型安全 | 纯 TS 内部全栈也可选 tRPC（Phase 5 讨论适用边界） |
| **结构化日志** | Pino | 高性能 JSON 结构化日志，支持请求链路 `requestId` 透传 | — |
| **容器与 CI** | Docker / Docker Compose + GitHub Actions | 保证开发、测试、生产环境一致，建立现代 DevOps 交付闭环 | — |

---

## 5. 仓库整体目录结构与命名规范

### 5.1 顶层目录职责边界

```text
TypescriptExpert/
├── AGENTS.md                       # 顶层 Agent 宪法与“三步走”总控 SOP
├── README.md                       # 仓库总览与自学导航入口
├── package.json                    # Monorepo 根配置与统一校验命令
├── pnpm-workspace.yaml             # pnpm workspace 包声明
├── tsconfig.base.json              # 全局严格 TypeScript 基线配置
├── docs/
│   ├── specs/                      # 顶层工程、路线图、教学法、质量红线与 AI 规范（本目录）
│   └── glossary.md                 # 全局通俗术语词汇表（随课程持续维护）
├── agents/                         # 三步走专职 Agent 角色规范（01 分析 / 02 写作实现 / 03 自检评审）
├── templates/                      # 标准化执行模板（分析/正文/自检/Demo README）
├── scripts/                        # 仓库自动化校验与工程辅助脚本（如 verify-workspace.mjs）
├── lessons/                        # 每节课的三步走全套文档产出（仅文档与图解，不放可执行包）
├── demos/                          # 最小化独立可运行 Demo 包（每个 Demo 一个独立 workspace 包）
└── projects/                       # 6 大阶梯实战项目（每个项目独立业务边界与完整测试）
```

### 5.2 强制命名规范

| 对象 | 路径模式 | 示例 | 约束说明 |
| :--- | :--- | :--- | :--- |
| **阶段目录** | `lessons/phase-XX-<slug>/` | `lessons/phase-01-ts-core/` | 两位数字补零，`kebab-case` |
| **单课目录** | `lessons/phase-XX-<slug>/LXX-<slug>/` | `lessons/phase-01-ts-core/L05-variables-and-types/` | `L01` ~ `L42` 全局唯一编号 |
| **单课三文档** | `01-analysis.md` / `02-lesson.md` / `03-self-check-report.md` | 位于对应 `LXX-<slug>/` 目录内 | 固定文件名，便于脚本与 Agent 定位 |
| **最小化 Demo 目录** | `demos/LXX-DYY-<concept-slug>/` | `demos/L05-D01-type-inference-vs-annotation/` | `LXX` 关联课号，`DYY` 为本课第几个 Demo |
| **最小化 Demo 包名** | `@ts-expert/demo-lXX-dYY-<concept-slug>` | `@ts-expert/demo-l05-d01-type-inference` | 全小写，便于 `pnpm --filter` 精准执行 |
| **实战项目目录** | `projects/pN-<project-slug>/` | `projects/p1-cli-expense-tracker/` | `p1` ~ `p6`，严禁混用未编号名称 |
| **实战项目包名** | `@ts-expert/pN-<pkg>` | `@ts-expert/p5-api`、`@ts-expert/p5-shared-contracts` | 嵌套 Monorepo 子包放于 `apps/` 与 `packages/` |

---

## 6. 全局工程质量与命令行校验约定

1. **严禁宽松 TypeScript 配置**：所有 `demos/` 和 `projects/` 的 `tsconfig.json` 必须直接或间接 `extends` 根目录的 `tsconfig.base.json`。除非某课专门演示“为什么开启某严格选项”，否则**禁止覆写关闭 `strict` 或 `noUncheckedIndexedAccess`**。
2. **零随意 `any` 原则**：所有示例代码与项目源码禁止使用 `: any`、`as any`、`<any>`。仅在“专门讲解为何要杜绝 `any`”的对比 Demo 中，允许在反例行末尾添加显式注释 `// @ts-expert-allow-any: <教学理由>` 豁免校验器。
3. **统一验证命令**：
   - 全量校验：`pnpm run verify:all`（执行目录契约检查 + `any` 红线扫描 + `typecheck` + `lint` + `test` + Demo `start`）
   - 单课校验：`pnpm run verify:lesson -- L05`（仅校验该课关联的全部 Demo）
   - 全量类型检查：`pnpm run typecheck`
   - 全量测试：`pnpm run test`
4. **可重复离线/确定性原则**：最小化 Demo 原则上**禁止依赖外网不稳定 API**；涉及网络请求的 Demo 必须使用本地 Mock / 内置 HTTP Server / 内存数据源，确保学员在任何网络环境下运行结果 100% 与文档“预期输出”一致。

---

## 7. 规范变更管理

若后续编写课程过程中发现技术栈升级、新增公共依赖或路线图微调需求：
1. 必须先修订本文件或 [curriculum-roadmap.md](./curriculum-roadmap.md)，记录变更原因；
2. 不得在单节课内私自引入未在本规范登记的新框架或平行工具链（例如突然改用 Yarn 或 Jest 而不做全局同步）。
