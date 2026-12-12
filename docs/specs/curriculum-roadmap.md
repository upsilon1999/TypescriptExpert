# 全景课程路线图与多项目设计 (`curriculum-roadmap.md`)

> 本路线图共规划 **7 个递进阶段（Phase 0 ~ Phase 6）**、**42 节结构化课程（L01 ~ L42）** 与 **6 个由浅入深的独立实战项目（P1 ~ P6）**，并将 **AI 辅助开发规范** 分阶段嵌入全流程。

---

## 1. 学习路径全景图

```mermaid
flowchart LR
  P0["Phase 0 (L01-L04)<br/>编程心智与环境破冰<br/>基础实验 Demo"]
  P1["Phase 1 (L05-L11)<br/>TS 语言与类型系统本质<br/>P1: CLI 记账引擎"]
  P2["Phase 2 (L12-L18)<br/>现代前端工程架构<br/>P2: 习惯追踪面板"]
  P3["Phase 3 (L19-L24)<br/>后端底层与轻量 API<br/>P3: 书签 REST API"]
  P4["Phase 4 (L25-L31)<br/>企业级后端架构 NestJS<br/>P4: 订单审批后端"]
  P5["Phase 5 (L32-L37)<br/>中大型全栈与 Monorepo<br/>P5: TeamFlow SaaS"]
  P6["Phase 6 (L38-L42)<br/>测试/性能/部署与 AI 工程<br/>P6: 可观测与 AI Spec 工作台"]

  P0 --> P1 --> P2 --> P3 --> P4 --> P5 --> P6
```

---

## 2. 六大实战项目阶梯矩阵

为了避免“单个巨型项目从头改到尾导致认知过载”，每个阶段通过一个**业务边界清晰、可独立交付展示**的实战项目完成核心能力跃迁：

| 编号 | 项目名称与目录 | 所属阶段 | 业务复杂度定位 | 核心覆盖技术点 | 相对上一阶段的能力跃迁 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | **CLI 个人记账与预算分析引擎**<br/>`projects/p1-cli-expense-tracker` | Phase 1 | 单机命令行工具，无 UI/数据库干扰，专注数据结构与业务规则 | TS 严格类型、可辨识联合、泛型、Zod 运行时校验、Node `fs/promises` JSON 持久化、Vitest 单元测试 | 从“看懂零散语法”跃迁到**用类型系统精确表达业务规则并写出可测试代码** |
| **P2** | **习惯追踪与数据可视化 Web 面板**<br/>`projects/p2-habit-dashboard-web` | Phase 2 | 单页前端交互应用，含多视图切换、复杂表单、筛选统计与本地/Mock 异步状态 | Vite + React 19 + TS、单向数据流与状态提升、Hooks 原理、React Hook Form + Zod、TanStack Query、Tailwind 组件化、前端组件测试 | 从“纯控制台逻辑”跃迁到**声明式 UI 思维与现代前端状态/交互工程** |
| **P3** | **书签与知识标签 REST API 服务**<br/>`projects/p3-bookmark-api-service` | Phase 3 | 轻量级单服务后端，含用户注册登录、多对多标签检索、分页与接口文档 | HTTP 协议深度、Fastify 路由/插件/钩子、PostgreSQL + Prisma 关系建模与迁移、JWT 认证鉴权、统一错误协议、OpenAPI + 集成测试 | 从“浏览器端消费数据”跃迁到**掌控服务端请求生命周期、关系型数据库持久化与认证安全** |
| **P4** | **企业级电商订单与多级审批后端**<br/>`projects/p4-order-workflow-backend` | Phase 4 | 中大型复杂业务后端，含状态流转、库存扣减防超卖、异步通知、角色权限与审计 | NestJS 模块/DI/Pipe/Guard/Interceptor/Filter、RBAC、PostgreSQL 事务与悲观/乐观锁、Redis 缓存与 BullMQ 队列、Pino 结构化日志、SQL 执行计划与 Drizzle 对比 | 从“写通 CRUD 接口”跃迁到**设计高内聚低耦合、抗并发、可审计的企业级后端架构** |
| **P5** | **TeamFlow 多租户研发协作 SaaS 平台**<br/>`projects/p5-teamflow-saas` | Phase 5 | 中大型前后端全栈 SaaS（工作区/项目/任务看板/评论/权限/实时更新） | pnpm Monorepo、共享契约包（OpenAPI/Zod 全链路类型安全）、轻量 DDD 领域分层与有限状态机 FSM、多租户隔离、幂等键与乐观并发、SSE 实时推送、前端权限与性能调优 | 从“前后端割裂开发”跃迁到**端到端全栈架构设计与中大型复杂业务领域建模** |
| **P6** | **企业级交付、可观测与 AI Spec 驱动工作台**<br/>`projects/p6-ai-spec-ops-platform` | Phase 6 | 面向生产运维与研发效能的工程化实战（基于 P5 生产化延伸 + 独立 Spec 驱动模块） | 测试金字塔 + Playwright E2E、Node/前端性能 Profiling 与慢查询定位、Docker 多阶段构建与 GitHub Actions CI/CD、AI Spec/Rules 驱动开发、AI 代码安全与类型 Review | 从“能在本地跑通功能”跃迁到**具备生产级稳定性保障、性能治理与 AI 工程团队协作能力的资深全栈** |

---

## 3. 分阶段详细课程大纲（L01 ~ L42）

> 约定：每节课程的最终最小化 Demo 数量与细节在 Step 1《单课设计分析文档》中精细敲定，下表给出顶层规划基线。

### Phase 0：编程核心心智、运行原理与环境破冰（L01–L04）

- **阶段目标**：消除弱基础学员对终端、报错和专业术语的恐惧；建立“源码 → 静态类型检查 → 编译/运行 → 内存变化”的直观心智模型；打通本地开发环境与调试器。
- **配套项目**：本阶段不建大型项目，以 4 组高反馈的独立实验 Demo 建立信心。

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- |
| **L01** | 代码到底是怎么跑起来的？开发环境零踩坑搭建 | 计算机执行程序的直觉、Node.js 与浏览器区别、VS Code / Node / pnpm 安装校验、终端基础命令 | `D01` 第一行会说话的 TS 程序与故意制造语法报错 | 确立“AI 助教宪法”：新手期用 AI 翻译报错而非直接要答案 |
| **L02** | TypeScript 为什么存在？编译期检查 vs 运行时执行 | JS 动态类型的隐蔽坑、TS 作为“起飞前安检员”的本质、`tsc --noEmit` 与 `tsx` 的区别 | `D01` 同逻辑 JS 线上炸雷 vs TS 保存即拦截对比 | 学会把 TS 报错完整贴给 AI 并追问“根因是什么” |
| **L03** | 像侦探一样查错：VS Code 断点调试与阅读调用栈 | 告别盲目 `console.log`、断点/单步/监视变量、读懂 Error Stack Trace 的从下往上/从上往下顺序 | `D01` 埋有 3 个隐蔽逻辑 Bug 的小计算器断点排错实验 | 用 AI 生成“排查假设清单”并亲手在调试器验证 |
| **L04** | 数据在内存里长什么样？值类型、引用类型与作用域心智 | 原始值 vs 对象引用（“便利贴”与“储物柜钥匙”类比）、`const` 的真正含义、词法作用域与块级作用域 | `D01` 修改对象属性引发的“隔山打牛”现象与深浅拷贝 | — |

---

### Phase 1：TypeScript 语言本质、类型系统思维与工程化基础（L05–L11）

- **阶段目标**：透彻理解现代 TypeScript 语法、类型推导与类型体操背后的集合论直觉；掌握异步编程与运行时边界校验；独立完成并测试 **P1 实战项目**。
- **配套项目**：`projects/p1-cli-expense-tracker`（CLI 个人记账与预算分析引擎）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P1 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L05** | 类型是值的集合：基础类型、字面量类型、联合与交叉 | 类型推导 vs 显式标注、字面量类型、`union(\|)` 与 `intersection(&)`、`unknown` 与严禁 `any` 的真相 | `D01` 集合视角看联合/交叉；`D02` `unknown` 安全收窄 vs `any` 传染实验 | 初始化 P1 工程骨架与记账领域基础类型定义 | 审查 AI 生成代码中的隐式/显式 `any` |
| **L06** | 函数、对象契约与“不可变数据”思维 | `interface` vs `type` 选型规范、可选/只读属性、`exactOptionalPropertyTypes`、数组高阶方法（`map/filter/reduce`）无副作用改造 | `D01` 数组变换链式数据处理；`D02` `readonly` 防止意外篡改 | 实现记账记录的增删查与按分类统计纯函数 | — |
| **L07** | 可辨识联合与类型收窄：把非法状态消灭在编译期 | Discriminated Unions、控制流分析、`typeof`/`in`/自定义类型守卫、`never` 穷尽性检查（Exhaustiveness Check） | `D01` 支付状态机穷尽检查（新增状态自动编译报错） | 为 P1 引入 `Result<T, E>` 统一结果模型与 CLI 命令分发类型 | 用 AI 列举边界用例，再用 `never` 穷尽检查兜底 |
| **L08** | 泛型不是玄学：从“类型参数”到约束与常用工具类型 | 泛型函数/泛型接口本质（“带占位符的模具”）、`extends` 约束、`keyof`、`Partial/Pick/Omit/Record/ReturnType` | `D01` 从重复函数提炼泛型容器；`D02` 手写简化版 `MyPick` 与 `MyOmit` | 抽象 P1 的通用过滤/分页/分组泛型工具函数 | — |
| **L09** | 类型体操的底层原理：条件类型、映射类型与 `infer` 实用边界 | 分布式条件类型、映射类型修饰符、`infer` 提取技巧、**企业工程红线：何时该停手不炫技** | `D01` 拆解 `Awaited` 与 `DeepReadonly` 原理；`D02` 过度类型体操可读性反例 | 为 P1 报表模块编写清晰可控的类型派生工具 | 识别 AI 生成的“过度炫技且报错不可读”的复杂泛型 |
| **L10** | 异步编程与运行时边界：Promise、`async/await` 与 Zod 校验 | JS 单线程与事件循环直觉、`Promise` 并发控制（`all`/`allSettled`）、**为什么 TS 救不了 JSON 文件与外部输入**、Zod Schema 与 `z.infer` | `D01` 事件循环微任务/宏任务可视化；`D02` 损坏 JSON 读取被 Zod 拦截 | 实现 P1 本地 JSON 文件安全读写与启动数据校验 | — |
| **L11** | 模块化、错误处理与 Vitest 单元测试实战 | ESM 模块规范、自定义业务错误类、Vitest Arrange-Act-Assert 测试模式、边界条件测试与覆盖率 | `D01` 单元测试驱动修复日期边界 Bug | 补全 P1 CLI 交互入口与核心统计/持久化单元测试，完成 P1 验收 | **专题嵌入**：用 AI 辅助生成边界测试用例并人工校验断言有效性 |

---

### Phase 2：现代前端工程开发与组件架构（L12–L18）

- **阶段目标**：从底层理解浏览器渲染与 React 声明式心智，掌握现代 React 19 + TypeScript 组件、状态、表单、异步缓存与工程化架构，独立交付 **P2 实战项目**。
- **配套项目**：`projects/p2-habit-dashboard-web`（习惯追踪与数据可视化 Web 面板）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P2 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L12** | 浏览器与 React 的第一性原理：UI = f(state) | DOM 树与重排重绘直觉、为什么不手动拼 HTML、Vite 构建原理、JSX 编译真相、Props 强类型契约 | `D01` 原生 DOM 手动同步状态的崩溃 vs React 声明式更新 | 初始化 P2（Vite + React 19 + Tailwind）与静态看板骨架 | — |
| **L13** | 状态心智模型与不可变更新：`useState` 与 `useReducer` | React 渲染快照心智（为何 `setState` 后立刻 `console.log` 还是旧值）、状态派生 vs 冗余状态、`useReducer` 配合可辨识联合 | `D01` 连续两次 `setCount` 陷阱实验；`D02` 强类型 `useReducer` 计数器/筛选器 | 实现 P2 习惯列表、打卡状态切换与多维筛选 | 用 AI 审查组件中多余的衍生 `useState` |
| **L14** | 副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用 | `useEffect` 同步外部系统的本质、依赖数组与闭包陈旧值陷阱、清理函数防泄漏、自定义 Hook 逻辑复用 | `D01` 闭包陈旧值复现与修复；`D02` 带竞态取消的 `useDebouncedSearch` | 封装 P2 的本地存储同步 Hook 与键盘快捷键 Hook | **高频 AI 坑排查**：AI 极爱滥用 `useEffect` 同步衍生状态，学会一眼识别并重构 |
| **L15** | 企业级组件架构：泛型组件、组合模式与 Context 边界 | 组件拆分粒度、`children`/组合优于继承、泛型表格/列表组件设计、Context 性能边界与状态分层 | `D01` 强类型泛型 `DataTable<T>` 组件；`D02` Context 拆包避免全树重渲染 | 抽离 P2 通用 UI 原语（Modal、Card、Select、统计卡片） | — |
| **L16** | 复杂表单工程：React Hook Form + Zod 强类型校验 | 受控 vs 非受控表单性能差异、Zod 统一校验与错误提示映射、动态字段数组、无障碍（a11y）基础 | `D01` 带联动校验的注册表单 Demo | 实现 P2 创建/编辑习惯的复杂配置表单（频率、目标值、提醒时段） | — |
| **L17** | 路由架构与服务端状态：React Router v7 + TanStack Query | 客户端路由与嵌套 Layout、为什么服务端数据不该塞进全局 `useState`、缓存键/失效刷新/乐观更新/Loading 与 Error 边界 | `D01` TanStack Query 乐观更新与失败回滚实验（配本地 Mock API） | 将 P2 数据层升级为异步 Repository + TanStack Query 缓存与多页面路由 | — |
| **L18** | 前端质量防线：Testing Library 组件测试与样式/构建规范 | 面向用户行为的组件测试（拒绝测内部实现细节）、MSW/Mock 接口、Vite 环境变量与打包分析 | `D01` 模拟用户填写表单并提交的组件测试 | 为 P2 补全核心打卡流程组件测试与数据图表页，完成 P2 验收 | 指导 AI 按“给定业务规格 + 组件 Props 契约”生成页面与测试 |

---

### Phase 3：Node.js 后端底层原理与轻量级 API 工程（L19–L24）

- **阶段目标**：彻底看透后端运行机制，不把框架当魔法黑盒；掌握 HTTP 协议、Fastify 底层中间件/插件模型、关系型数据库设计与 Prisma 实战、身份认证与 API 契约，独立交付 **P3 实战项目**。
- **配套项目**：`projects/p3-bookmark-api-service`（书签与知识标签 REST API 服务）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P3 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L19** | 看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器 | 请求行/请求头/请求体、状态码语义、幂等性概念、Node `http` 模块与 Stream 流直觉、为什么需要后端框架 | `D01` 60 行原生 `node:http` 路由与 JSON 解析器 | 初始化 P3 工程与 Docker Compose（PostgreSQL 本地容器） | — |
| **L20** | 轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期 | Fastify 插件隔离机制、Hook 生命周期顺序、配置管理与环境变量 Zod 启动校验（Fail-Fast） | `D01` 打印完整 Fastify 请求生命周期顺序的计时钩子 Demo | 搭建 P3 Fastify 服务骨架、分层目录（Route/Service/Repository）与健康检查 | — |
| **L21** | 关系型数据库心智与 Prisma 实战：建表、关联与迁移 | 范式直觉、主键/外键/唯一约束、1:N 与 N:M 关系表设计、Prisma Schema、`prisma migrate` 演进纪律 | `D01` 独立 Prisma + PostgreSQL 关联查询与 N+1 问题复现 | 设计并迁移 P3 的 `User`、`Bookmark`、`Tag`、`BookmarkTag` 数据模型 | 让 AI 设计 ER 图与 Schema，人工审查外键/级联删除/索引约束 |
| **L22** | 请求校验、统一错误模型与 RESTful 分页检索 | 入参/出参 Zod 强校验、禁止把数据库异常直接裸抛给前端、标准化错误码（RFC 7807 Problem Details 思路）、游标分页 vs 偏移分页 | `D01` 全局错误映射器（业务错误/校验错误/未知 500 隔离） | 实现 P3 书签 CRUD、多标签筛选、关键词搜索与游标分页接口 | — |
| **L23** | 认证与安全基线：密码哈希、JWT 与 Refresh Token 机制 | 明文/MD5 为什么绝对禁止、Argon2/Bcrypt 加盐哈希、Access Token + Refresh Token 轮换原理、CORS/XSS/CSRF/SQL 注入防护直觉 | `D01` 手工拆解 JWT Header/Payload/Signature 与篡改验签失败实验 | 为 P3 实现注册、登录、Token 刷新与私有书签归属隔离 | **安全红线**：AI 生成认证代码常见高危漏洞审查清单（硬编码密钥、跳过归属校验） |
| **L24** | OpenAPI 契约文档与后端集成测试闭环 | 从 Zod/路由自动生成 OpenAPI 3.1 与 Swagger UI、基于真实测试库的 Fastify `inject()` 集成测试、测试数据隔离 | `D01` `fastify.inject()` 零端口占用端到端接口测试 | 补全 P3 OpenAPI 文档与核心接口集成测试，完成 P3 验收 | — |

---

### Phase 4：中大型企业级后端架构实战——NestJS 深度（L25–L31）

- **阶段目标**：完成从“轻量脚本/小服务”到“中大型团队协作级企业后端”的架构跃迁；吃透 IoC/DI、NestJS 全生命周期、企业权限与审计、数据库并发与事务一致性、Redis/队列异步解耦及 SQL 调优，独立交付 **P4 实战项目**。
- **配套项目**：`projects/p4-order-workflow-backend`（企业级订单流转与多级审批后端系统）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P4 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L25** | 为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质 | 从 Phase 3 手动组装依赖的痛点切入、手写 50 行迷你 DI 容器破除“装饰器魔法”、NestJS Module 边界与 Provider 作用域 | `D01` 零依赖手写迷你 DI 容器演示依赖反转与测试替身注入 | 初始化 P4 NestJS（Fastify 适配器）工程、PrismaModule 与分层规范 | — |
| **L26** | NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter | 请求进入与响应返回的精确洋葱顺序、全局 DTO 校验（Zod/class-validator 对比与选型）、响应包装与全局异常过滤器 | `D01` 单请求穿透 5 大切面组件的执行顺序可视化 Demo | 建立 P4 全局请求追踪（`requestId`）、入参校验管道与统一异常过滤 | — |
| **L27** | 企业级权限模型（RBAC/ABAC）与全链路审计日志 | 角色-权限-资源三层建模、自定义 `@RequirePermissions()` 装饰器与 Guard、不可篡改的业务操作审计日志表设计 | `D01` 基于元数据反射（Reflector）的权限守卫最小实验 | 为 P4 实现员工/经理/财务/管理员多角色审批权限与审计记录 | — |
| **L28** | 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制 | ACID 直觉、脏读/不可重复读/幻读、Prisma 交互式事务、乐观锁（版本号 `version`） vs 悲观锁（`SELECT ... FOR UPDATE`） | `D01` 并发 20 个扣库存请求复现超卖，并分别用乐观锁与悲观锁修复 | 实现 P4 下单扣库存、审批通过/驳回回滚库存的强一致事务逻辑 | 专门训练审查 AI 编写并发/事务代码时的竞态条件盲区 |
| **L29** | 性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列 | Cache-Aside 模式、缓存穿透/击穿/雪崩直觉与防护、为什么发邮件/生成报表不能阻塞主请求、BullMQ 生产者/消费者/指数退避重试/死信队列 | `D01` BullMQ 模拟下游超时 2 次后第 3 次自动成功重试的队列实验 | 为 P4 接入 Redis 热点查询缓存、订单超时自动取消延迟队列与审批通知队列 | — |
| **L30** | 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比 | B-Tree 索引直觉、联合索引最左前缀、回表与覆盖索引、读懂 PostgreSQL `EXPLAIN ANALYZE`、**ORM 选型专题：Prisma 与 Drizzle 底层机制及适用场景对比** | `D01` 10 万条数据无索引全表扫描 vs 复合索引耗时对比（含 Drizzle 同等价查询对照） | 优化 P4 订单多条件检索与审批列表慢查询并记录调优前后执行计划 | 用 AI 辅助解读 `EXPLAIN ANALYZE` 输出，但必须结合真实数据验证 |
| **L31** | 企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收 | 结构化 JSON 日志规范、敏感字段脱敏（密码/Token/手机号）、`/health/live` 与 `/health/ready` 探针、NestJS 测试模块 DI 替换 | `D01` 请求上下文 `AsyncLocalStorage` 自动透传 `traceId` 到所有日志 | 补全 P4 完整订单审批流端到端 API 测试与日志体系，完成 P4 验收 | — |

---

### Phase 5：中大型复杂业务全栈架构与 Monorepo 工程化（L32–L37）

- **阶段目标**：打通前后端全链路架构能力，掌握 pnpm Monorepo 多包治理、复杂业务领域建模（轻量 DDD + 有限状态机）、多租户安全隔离、全链路类型契约与高并发幂等设计，独立交付 **P5 旗舰全栈项目**。
- **配套项目**：`projects/p5-teamflow-saas`（TeamFlow 多租户研发协作与工单流转 SaaS 平台）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P5 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L32** | pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包 | 为什么全栈项目需要 Monorepo、`workspace:*` 协议、分层分包原则（`apps/web`、`apps/api`、`packages/shared-contracts`）、避免循环依赖 | `D01` 最小双端共享 Zod Schema 包（后端改字段前端立刻编译报错） | 初始化 P5 Monorepo 结构与 `shared-contracts` 共享契约包 | **工程期 AI 规范**：建立项目级 `AGENTS.md` 与架构边界规则，防止 AI 跨包乱引依赖 |
| **L33** | 复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM） | 为什么把 800 行 `if-else` 塞进 Service 是灾难、贫血模型 vs 充血领域模型、强类型有限状态机表驱动流转（杜绝非法状态跳转） | `D01` 纯 TS 类型安全的工单状态机（编译期 + 运行时双重校验合法流转） | 实现 P5 研发工单/任务领域模型（待办→进行中→评审→阻塞→完成→归档） | **Spec 驱动实践**：先手写状态流转 Spec，再驱动 AI 实现领域层与单测 |
| **L34** | 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故 | 共享库共享表（`tenantId`）隔离策略、基于 `AsyncLocalStorage` + Prisma Client Extension 的租户上下文强制注入、邀请与成员角色切换 | `D01` 租户隔离中间件与故意越权访问拦截测试 | 为 P5 落地多工作区（Workspace）切换、租户级数据隔离与成员权限体系 | 针对多租户越权设计专项 AI Code Review 安全检查项 |
| **L35** | 全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容 | 后端 OpenAPI 规范自动生成前端强类型 API Client、向后兼容演进原则（增字段不破坏旧端）、统一错误码前端国际化/友好提示 | `D01` OpenAPI Schema 一键生成类型安全调用客户端流水线 | 联通 P5 前后端全链路契约，彻底消除手写重复接口类型 | — |
| **L36** | 并发冲突、幂等性设计与实时协同（SSE） | 为什么重复点击“提交”会创建两笔业务单、Idempotency-Key 幂等表/Redis 实现、前端编辑冲突的乐观锁提示（ETag/`version`）、Server-Sent Events 实时看板更新 | `D01` 幂等键防重发实验；`D02` 轻量 SSE 服务端推送与前端自动重连 | 为 P5 关键写操作接入幂等防护，并实现任务看板状态变更的实时同步 | — |
| **L37** | 中大型前端工作台架构：权限路由、状态切分与渲染性能治理 | 路由级与按钮级权限控制、URL SearchParams 作为筛选真相源、虚拟列表与 React Profiler 排查卡顿、懒加载代码分割 | `D01` 1 万条任务列表卡顿复现与虚拟滚动优化对比 | 完成 P5 看板视图、列表视图、详情抽屉与权限配置页，完成 P5 全栈验收 | — |

---

### Phase 6：企业级质量保障、性能排查、云原生交付与 AI 协作工程化（L38–L42）

- **阶段目标**：补齐资深全栈工程师的“最后 20% 护城河”——生产级自动化测试、性能与故障排障、容器化 CI/CD 交付、以及体系化的 **AI 协作工程方法论**，完成 **P6 终极实战与结业验收**。
- **配套项目**：`projects/p6-ai-spec-ops-platform`（基于 P5 生产化延伸 + 企业级交付/压测/AI Spec 驱动开发实战工作台）

| 课号 | 课程标题 | 核心知识点 | 建议独立 Demo 方向 | 项目 P6 增量 | AI 规范切入点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L38** | 自动化测试金字塔与 Playwright 全栈 E2E 实战 | 单元/集成/E2E 的黄金比例与成本权衡、Playwright 定位器最佳实践、鉴权状态复用、失败截图与 Trace 定位 | `D01` 最小化 Playwright 登录 + 表单提交 + 接口断言 E2E 套件 | 为核心多租户工单创建/流转/权限拦截主链路编写 E2E 回归套件 | 用 AI 辅助补全 E2E 测试，人工审计消除脆弱选择器与隐式等待 |
| **L39** | 全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析 | 辨别 CPU 密集阻塞事件循环、Heap Snapshot 定位内存泄漏、PostgreSQL 连接池耗尽排查、Lighthouse 与 Core Web Vitals 优化 | `D01` 故意制造内存泄漏与 CPU 阻塞的 Node 服务并用 Inspector 抓出真凶 | 建立 P6 性能压测脚本与接口慢日志告警诊断报告 | — |
| **L40** | 容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions | 为什么不能把 `devDependencies` 打进生产镜像、pnpm Monorepo `docker prune`/多阶段瘦身、非 root 运行安全基线、CI 门禁流水线（Lint → Typecheck → Test → Build → Migrate） | `D01` 镜像体积从 1.2GB 瘦身到 <200MB 的多阶段 Dockerfile 对比 | 为 P5/P6 编写生产级多阶段 Dockerfile、Compose 编排与完整 GitHub Actions 工作流 | — |
| **L41** | **【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理** | 资深工程师的 AI 工作流：需求 Spec 拆解 → 接口/类型契约先行 → 上下文工程（Rules/AGENTS.md）→ 让 AI 在类型检查与测试护栏内实现 → 深度 Review 清单（幻觉 API、隐蔽类型擦除、并发与注入漏洞） | `D01` “含 5 处隐蔽缺陷的 AI 生成全栈 PR” 实战 Review 靶场 | 在 P6 中通过完整的 Spec + Rules + Automated Gate 流程，端到端协作交付一个企业级新子模块（如“SLA 超时预警规则引擎”） | **本课为核心 AI 工程化总成专题** |
| **L42** | 资深全栈架构师结业综合验收：技术选型、架构评审与系统演进思维 | 复杂业务拆解方法论（写 RFC/ADR 架构决策记录）、单体→模块化单体→微服务的真实演进触发条件、全课程能力复盘与面试/职场晋升实战指南 | `D01` 一份标准企业级 ADR（架构决策记录）正反样例 | 输出 P5/P6 完整架构设计文档（ADR）、压测与测试报告，通过终极结业评估 | 总结个人长期可持续演进的 AI 协作工程规范库 |

---

## 4. AI 辅助开发能力全周期融合总览

为防止“前期学坏习惯、后期不会提效”，AI 辅助开发采用 **“三阶段嵌入式规范 + L41 独立工程化专题”** 双轨推进：

| 成长阶段 | 覆盖课程 | 学员使用 AI 的核心定位 | 明确禁令 | 核心产出能力 |
| :--- | :--- | :--- | :--- | :--- |
| **新手期（防偷懒）** | Phase 0 – Phase 1 (L01–L11) | **随身苏格拉底式助教**（解释报错、生活类比、出变式练习题） | 严禁复制粘贴整段未逐行理解的业务逻辑代码 | 会精准提问、会独立阅读报错、能识别基础 `any` 偷懒 |
| **成长期（练审查）** | Phase 2 – Phase 4 (L12–L31) | **受约束的初级结对搭档**（生成样板/测试用例，学员主导设计与审查） | 严禁在没有读懂状态流/SQL/权限边界前合入 AI 代码 | 能抓出 React `useEffect` 滥用、安全认证漏洞、数据库并发竞态 |
| **企业实战期（驾驭工程）** | Phase 5 – Phase 6 (L32–L42) | **Spec 与自动化门禁驱动的研发加速器** | 严禁跳过 Spec/契约直接“玄学 Vibe Coding”写复杂业务 | 能编写高质量 Spec/Rules，用 TS 严格编译器 + 自动化测试做 AI 安全网，独立完成 AI PR 深度 Review |

> 详细执行规范见 [ai-dev-standards-spec.md](./ai-dev-standards-spec.md)。
