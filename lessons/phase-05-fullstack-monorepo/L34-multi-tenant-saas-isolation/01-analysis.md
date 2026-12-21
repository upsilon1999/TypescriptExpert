# Step 1 单课深度分析文档：`L34` - 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` |
| **课号与目录** | `L34` / `lessons/phase-05-fullstack-monorepo/L34-multi-tenant-saas-isolation/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p5-teamflow-saas`（TeamFlow 多租户研发协作与工单流转 SaaS 平台） |
| **前序依赖课程** | `L23`（JWT 认证与 BOLA/IDOR 归属隔离直觉）、`L27`（RBAC/ABAC 与 Deny-by-Default/Fail-Closed 原则）、`L31`（`AsyncLocalStorage` 并发异步上下文隔离）、`L32`（`P5` pnpm Monorepo 边界门禁与共享契约包）、`L33`（`P5` 充血领域实体 `TaskEntity` 与 6 态表驱动 FSM） |
| **本课明确不讲（Scope Out）** | ① 不做 OpenAPI SDK 自动生成与多版本契约演进（留待 `L35`）；② 不做 `Idempotency-Key` 幂等表、乐观锁 HTTP `ETag` 与 SSE 实时看板广播（留待 `L36`）；③ 不做完整 React 路由级权限守卫与虚拟滚动前端工作台（留待 `L37`）；④ 不在本地强行启动真实 PostgreSQL 实例执行物理分库运维，而以可 100% 离线确定性运行的 TypeScript 强类型隔离仓储 + Prisma Client Extension 拦截仿真 + 生产级 `$extends`/PostgreSQL RLS 模板交付 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能向团队成员讲清 SaaS 多租户的三种隔离模型（独立库 Silo / 独立 Schema Bridge / 共享库共享表 Pool）的成本与安全权衡，并说明为何中大型 SaaS 默认以“共享库共享表 + `tenantId` 强制隔离”起步。
2. 能使用 Node.js 原生 `AsyncLocalStorage` 构建 Fail-Closed（无上下文即抛错）的租户上下文，亲手在最小化 Demo 中对比“全局变量并发串味”与“异步上下文隔离”，并验证跨租户按 ID 读/改均被隐蔽拦截。
3. 能看懂并编写 Prisma Client Extension（`$extends`）风格的查询拦截器，自动为 `findMany`/`findFirst`/`updateMany` 注入 `tenantId` 过滤条件、阻断危险的裸 `findUnique` 绕过，并理解为何还需 PostgreSQL 行级安全（RLS）构成纵深防御。
4. 能在 `projects/p5-teamflow-saas` 中落地多工作区成员与邀请契约、`AsyncLocalStorage` 租户上下文、`TenantScopedTaskRepository` 强制隔离仓储、租户内角色权限校验（含最后一位 `owner` 保护）以及前端角色感知视图模型，并通过全部边界门禁与单元测试。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：多租户 SaaS 三种隔离模型<br/>独立库 / 独立 Schema / 共享库共享表"]
  K2["核心点 2：租户上下文与 Fail-Closed 强制隔离<br/>AsyncLocalStorage 防并发串味 + 禁止信任客户端 tenantId"]
  K3["核心点 3：应用层拦截与数据库纵深防御<br/>Prisma Client Extension 注入 + 阻断裸 findUnique + PG RLS"]
  K4["核心点 4：多工作区成员切换与角色护栏<br/>Workspace Membership + 租户内 RBAC + 邀请与最后 Owner 保护"]

  K1 --> K2 --> K3 --> K4
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 多租户三种物理/逻辑隔离模型（Silo / Bridge / Pool）与选型权衡 | `L1 基础事实` | 公寓楼类比 + 选型对比表 + ER 图 | 否 |
| 2 | `AsyncLocalStorage` 租户上下文与 Fail-Closed 强制隔离仓储（反制并发串味、漏写 `where` 与隐蔽 404） | `L3 反直觉陷阱` | 写字楼刷卡/电子手牌类比 + 时序图 + 独立 Demo + 改错实验 | **是（`L34-D01`）** |
| 3 | Prisma Client Extension（`$extends`）自动注入 `tenantId`、阻断 `findUnique` 绕过与 PostgreSQL RLS 纵深防御 | `L2 抽象模型` | 海关双重安检类比 + 架构分层图 + 独立 Demo + 改错实验 | **是（`L34-D02`）** |
| 4 | 多工作区（Workspace）成员切换、邀请与租户内 RBAC（含最后一位 `owner` 保护） | `L2 抽象模型` | 跨公司兼职门禁卡类比 + 独立 Demo 演练 + 接入 `P5` | **是（与 `L34-D02` 合并演练后接入 `P5`）** |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“接口已经校验了登录 JWT，就不会看到别的公司的数据”
- **错误直觉**：很多初学者把“认证（你是谁）”和“多租户隔离（你当前能看哪家公司的数据）”混为一谈，觉得只要用户合法登录了，按工单 ID（如 `TF-0001`）查出来返回就没问题。
- **高频卡壳场景**：在 `P5` 上一课（L33）的 `TaskCatalogService.getTaskById(taskId)` 中，代码直接用 `this.tasks.get(taskId)` 查找——A 公司员工登录成功后，只要把 URL 里的 `TF-0002` 改成 `TF-0001`，就能直接看到并流转 B 公司的机密工单。
- **生活化类比**：刷身份证进入一座共享写字楼大厅（登录认证），只证明你是大楼合法访客，绝不代表你可以推开 18 楼腾讯和 22 楼阿里的办公室门翻看桌面文件（租户隔离）。
- **类比边界提醒**：写字楼门禁卡通常是物理独立的卡片；而在共享库共享表（Pool）SaaS 中，所有公司的数据都躺在**同一张数据库表**里，隔离完全依赖软件层每次查询自动附带的 `tenantId` 过滤条件（以及数据库 RLS 策略），哪怕漏掉一次就会“穿墙”。

### 盲区 2：以为“让前端把 `workspaceSlug` 放在请求体里传给后端，或者前端不显示别家公司按钮就安全了”
- **错误直觉**：觉得前端页面已经只渲染了用户自己的工作区列表，提交创建工单时把 `workspaceSlug: "acme-corp"` 传给后端，后端照单全收保存即可。
- **高频卡壳场景**：攻击者用 `curl` 或浏览器开发者工具抓包，把请求体里的 `workspaceSlug` 改成 `"beta-labs"` 发送；如果后端信任了 Body 里的 `workspaceSlug`，就会把脏工单直接写入竞争对手公司，或读取对手公司数据。
- **生活化类比**：你去银行取钱时，柜员绝不会因为你在纸条上自己写了“从马云账户扣款”就照办，而是必须以你刷卡验密后的**银行系统会话绑定账户**为准。
- **类比边界提醒**：在真实 API 设计中，URL 路径或请求头（如 `X-Workspace-Slug`）可以表达“用户**想要**访问哪个工作区”的意图，但服务端**必须**先拿已认证的 `userId` 去查成员表（`WorkspaceMembership`）确认“该用户确实属于该工作区”，验证通过后才能把该 `workspaceSlug` 写入服务端可信上下文。

### 盲区 3：为了省去层层传参，把 `currentTenantId` 存到模块顶层全局变量
- **错误直觉**：觉得每个函数都传一个 `workspaceSlug` 参数太啰嗦，干脆在文件顶部写 `let currentTenantId = ""`，请求进来赋值，查库直接读它。
- **高频卡壳场景**：单人本地手动测试时完全正常；一旦线上有两个租户的请求并发进来且中间有 `await`（查库/调接口），请求 A 在 `await` 挂起期间，请求 B 把全局变量改成了 `"beta"`，请求 A 醒来后直接把 B 公司的数据吐给了 A 公司用户！
- **生活化类比**：一家餐厅里所有服务员共用墙上**同一块小白板**记录“当前上菜桌号”——1 号服务员刚写下“3 号桌”转身进厨房，2 号服务员立刻擦掉改成“8 号桌”，结果 3 号桌的菜全端去了 8 号桌。正确做法是每位服务员口袋里带一张只属于自己本单任务的电子手牌（`AsyncLocalStorage`）。
- **类比边界提醒**：`AsyncLocalStorage` 只在同一个 Node.js 进程内的异步调用树（`Promise`/`async-await`/定时器回调）中自动透传；一旦跨出进程边界（例如投递 BullMQ 异步任务或发 HTTP 请求给微服务），必须把 `workspaceSlug` 显式放进消息载荷，并在消费者入口重新调用 `runWithTenantContext()`。

### 盲区 4：跨租户查不到工单时返回 `403 Forbidden`，无意暴露“别人公司确实有这个 ID”
- **错误直觉**：查到 `TF-0001` 属于 B 公司、而当前请求是 A 公司时，直觉写 `if (task.workspaceSlug !== currentTenant) throw 403("无权访问 B 公司的工单")`。
- **高频卡壳场景**：攻击者批量遍历 `TF-0001` 到 `TF-9999`，根据返回 `403` 还是 `404` 就能精准枚举出竞争对手在平台上创建了多少张工单、甚至推断业务量；在安全审计中这属于“存在性信息泄露”。
- **生活化类比**：陌生人去酒店前台问“308 房间的王总在不在”，前台绝不能回答“他在，但你没权见他”（等于泄露了王总确实住在 308），而应统一回复“查无此信息”（隐蔽式 `404`）。
- **类比边界提醒**：隐蔽式 `404` 适用于“具体业务资源归属隔离”（如按 ID 查某张工单）；但如果用户本身**根本不是该工作区成员**（切换工作区被拒）或**在自己工作区内角色权限不足**（如 `viewer` 试图归档工单），则应明确返回 `403 Forbidden` 并附带对应错误码，帮助合法用户理解权限提示。

---

## 5. 最小化独立 Demo 详细规划

> 本课所有抽象与高危安全机制均拆分为 100% 离线可运行、零外部数据库依赖、确定性输出的最小化独立 Demo，并均配备 Vitest 单元测试与实测 Break-It Lab。

### Demo 1：`demos/L34-D01-tenant-context-and-forced-isolation/`
- **包名**：`@ts-expert/demo-l34-d01-tenant-context-and-forced-isolation`
- **单一教学目标**：用极简内存工单表直观复现“模块全局变量并发串味 + 漏写 `where.tenantId` 跨公司泄密”，并用 `AsyncLocalStorage` 租户上下文 + Fail-Closed 强制隔离仓储彻底根治。
- **剥离的噪音与预计规模**：剥离 HTTP 框架、JWT 解析、真实数据库连接与前端 UI，仅保留 `node:async_hooks`、`TenantScopedTaskStore` 与对比实验，核心 `src/index.ts` 控制在 **105–118 行**，配套 `src/index.test.ts`（3 条 Vitest 测试）。
- **核心验证脚本**：`pnpm run verify:lesson -- L34`
- **预期输出结构**：
  - `=== 实验 1（反例）：模块全局变量在并发 await 下导致跨公司串数据 ===`
  - `=== 实验 2（正例）：AsyncLocalStorage 并发租户上下文零串味 ===`
  - `=== 实验 3（正例）：Fail-Closed 强制隔离仓储（跨租户隐蔽 404 + 无上下文立即熔断）===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 1**：将 `TenantScopedTaskStore.findById` 中对比 `record.tenantId === tenant.tenantId` 的守卫条件临时删掉，仅保留按 `id` 查找，运行 `pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run test`。
  - **预期触发**：Vitest 测试失败，跨租户读取测试断言期望 `undefined` 却实际拿到了 `acme` 公司的机密工单对象。
  - **教学领悟**：深刻体会“按主键 ID 直接查记录而不绑租户条件”为何是 SaaS 第一大 P0 漏洞，以及把隔离逻辑收口到单一仓储层后，只需一套自动化回归测试就能兜住全部业务。
  - **实验动作 2**：将 `requireTenantContext()` 返回类型中的抛错逻辑注释掉并改为返回 `undefined`（或尝试在 `runWithTenantContext` 外部直接调用 `store.listAll()`），观察 TS 类型报错或运行期 Fail-Closed 拦截报错。
  - **预期触发**：`tsc --noEmit` 立即报错或运行期抛出 `TenantContextMissingError`（退出/测试红灯）。
  - **教学领悟**：理解 Fail-Closed（无租户上下文宁可报错也不裸奔）如何把“忘挂中间件”拦截在开发与测试阶段。

### Demo 2：`demos/L34-D02-prisma-extension-and-workspace-membership/`
- **包名**：`@ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership`
- **单一教学目标**：用零数据库依赖的强类型查询拦截器演示 Prisma Client Extension（`$extends`）如何自动给查询注入 `tenantId` 并阻断裸 `findUnique` 绕过，同时演示多工作区成员切换与“最后一位 `owner` 不可降权/移除”不变量。
- **剥离的噪音与预计规模**：不启动真实 PostgreSQL，而是用极简强类型拦截器精确还原 Prisma `$extends({ query: { $allModels: { $allOperations } } })` 的核心改写逻辑与工作区成员表，核心 `src/index.ts` 控制在 **105–120 行**，配套 `src/index.test.ts`（3 条 Vitest 测试）。
- **核心验证脚本**：`pnpm run verify:lesson -- L34`
- **预期输出结构**：
  - `=== 实验 1：Prisma Client Extension 风格拦截器自动注入 tenantId 与阻断裸 findUnique ===`
  - `=== 实验 2：同一用户跨工作区切换上下文，权限实时随工作区角色收紧 ===`
  - `=== 实验 3：成员角色变更与“最后一位 Owner 保护”领域不变量 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：在拦截器中临时注释掉 `operation === "findUnique"` 的阻断判断，允许直接执行 `findUnique({ where: { id } })`，运行 `pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run test`。
  - **预期触发**：Vitest 断言拦截失败，原本应被拦截的裸 `findUnique` 穿透了租户墙。
  - **教学领悟**：彻底明白在 Prisma 中为什么 `findUnique({ where: { id } })` 不能直接拼接非唯一字段 `tenantId`（除非改用 `findFirst` 或复合唯一键 `@@unique([tenantId, id])`），否则会在看似安全的 ORM 封装里留下致命后门。

---

## 6. 实战项目增量规划（`projects/p5-teamflow-saas`）

- **目标项目**：`projects/p5-teamflow-saas/`
- **架构边界自查**：严格遵守 `projects/p5-teamflow-saas/AGENTS.md`——`packages/shared-contracts` 绝不引入 `node:*`/框架依赖；`apps/web` 与 `apps/api` 绝不互引；全部经由 `@ts-expert/p5-shared-contracts` 共享契约。
- **拟新增/修改文件清单**：
  - **`packages/shared-contracts/`**：
    - `[修改]` `src/error-codes.ts` — 新增 `TENANT_CONTEXT_MISSING`、`INSUFFICIENT_WORKSPACE_ROLE`、`INVITE_INVALID_OR_EXPIRED` 三个共享错误码并更新 `TeamflowErrorCodeSchema`。
    - `[新增]` `src/workspace-contract.ts` — 定义 `WorkspaceRoleSchema`（`owner` | `admin` | `member` | `viewer`）、`WorkspacePermissionSchema`、`WORKSPACE_ROLE_PERMISSIONS` 权限矩阵、`hasWorkspacePermission()`、`WorkspaceMemberSchema`、`WorkspaceSummarySchema`、`WorkspaceInviteSchema`、`InviteMemberInputSchema`、`UpdateMemberRoleInputSchema`。
    - `[修改]` `src/index.ts` — 导出 `workspace-contract.ts` 中的全部契约与类型。
    - `[修改]` `src/index.test.ts` — 新增多租户工作区角色权限矩阵与邀请 Schema 单元测试。
  - **`apps/api/`**：
    - `[新增]` `src/tenant/tenant-context.ts` — 基于 `node:async_hooks` `AsyncLocalStorage` 实现 `TenantRequestContext`、`runWithTenantContext()`、`getTenantContext()`、`requireTenantContext()` 与 `TenantContextError`。
    - `[新增]` `src/tenant/tenant-scoped-task-repository.ts` — 强隔离工单仓储，所有读/写均从 `requireTenantContext()` 强制读取当前工作区，拒绝跨租户访问，提供显式命名的 `countAllAcrossTenantsForHealth()` 隔离全局健康计数。
    - `[新增]` `src/tenant/workspace-membership.service.ts` — 多工作区注册、成员归属校验、安全切换工作区生成可信 `TenantRequestContext`、邀请成员与接受邀请、变更角色（含防移除/降权最后一位 `owner` 保护）。
    - `[新增]` `src/tenant/prisma-tenant-extension.template.ts` — 生产级 Prisma `$extends` 自动租户注入 + 阻断裸 `findUnique` + PostgreSQL RLS SQL 策略参考模板（纯类型安全，不要求本地启动 PG）。
    - `[修改]` `src/task-catalog.service.ts` — 改造为基于 `TenantScopedTaskRepository` 与 `requireTenantContext()`：
      - 无上下文时返回/抛 Fail-Closed `TENANT_CONTEXT_MISSING`；
      - `createTask` 校验客户端传入的 `workspaceSlug` 必须与当前可信租户上下文一致（不一致直接拦截 `403 WORKSPACE_ACCESS_DENIED`，绝不信任客户端伪造），且校验当前角色具备 `task:create` 权限；
      - `transitionTask` 校验当前角色具备 `task:transition`（归档需 `task:archive`）权限，且按当前租户隔离查找工单（跨租户统一返回隐蔽 `404 TASK_NOT_FOUND`）；
      - `getTaskById` 与 `listTasks` 均自动限定在当前租户上下文内，彻底封堵 L33 遗留的跨租户读取漏洞。
    - `[修改]` `src/index.ts` — 导出新增的租户上下文、强制隔离仓储与工作区成员服务。
    - `[修改]` `src/task-catalog.service.test.ts` — 升级现有工单单测在可信租户上下文中运行。
    - `[新增]` `src/tenant/multi-tenant-isolation.test.ts` — 覆盖并发 `AsyncLocalStorage` 隔离、跨公司越权读写隐蔽 404 拦截、请求体伪造 `workspaceSlug` 拦截、工作区切换权限收紧、邀请流程与最后 `owner` 保护。
  - **`apps/web/`**：
    - `[修改]` `src/task-view-model.ts` — 补全 3 个新错误码的穷尽 `ERROR_CODE_BANNERS` 文案；新增 `WORKSPACE_ROLE_LABELS`、`toWorkspaceSwitcherViewModel()`；升级 `toTaskCardViewModel(task, role?)` 支持按当前工作区角色过滤可展示的工单操作按钮（例如 `viewer` 隐藏全部流转按钮，`member` 隐藏 `ARCHIVE`）。
    - `[修改]` `src/task-view-model.test.ts` — 新增多工作区切换器与按角色裁剪操作按钮测试。
  - **`projects/p5-teamflow-saas/AGENTS.md`**：
    - `[修改]` 增加“多租户数据隔离与 AI Code Review 红线”章节，将本课防越权规则固化为项目级 AI 门禁规范。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5`（含 `check:boundaries` + 3 个子包 `typecheck` + 全部 Vitest 单元测试，退出码均为 `0`）。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已核对 `docs/glossary.md`：`AsyncLocalStorage`（L31）、`Deny-by-Default / Fail-Closed`（L27）、`BOLA / IDOR`（L23）、`pnpm Workspace`（L01/L32）此前均已入表；以下 10 项为本课首次出现的新术语：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 多租户架构（Multi-Tenancy Architecture） | 第 3.1 节 | 一套运行的软件同时服务多家互相独立的企业客户（租户），在共享基础设施的同时确保各家数据逻辑或物理严格隔离 |
| 租户与业务工作区（Tenant / SaaS Workspace） | 第 3.1 节 | SaaS 系统中代表一家企业或独立协作团队的最高数据隔离边界（注意区分 pnpm 代码工作区） |
| 独立库 / 独立 Schema / 共享表模型（Silo / Bridge / Pool Models） | 第 3.1 节 | 多租户数据库隔离的三种经典形态：每家独享数据库、每家独享 Schema、或所有公司共享数据表靠 `tenantId` 列隔离 |
| 跨租户数据泄露（Cross-Tenant Data Leakage） | 第 2 节 | A 公司的用户在未获授权的情况下读取、修改或删除了 B 公司数据的 SaaS 最高等级 P0 安全事故 |
| 租户上下文（Tenant Context） | 第 3.2 节 | 在单次请求生命周期内，经服务端认证并校验成员资格后绑定的“当前操作人 + 当前工作区 + 当前租户角色”可信快照 |
| 隐蔽式 404 隔离（Stealth 404 / Existence Hiding） | 第 3.2 节 | 面对跨租户或不存在的资源 ID 请求时统一返回 `404 Not Found`，拒绝透露目标 ID 是否存在于其他公司 |
| Prisma 客户端扩展（Prisma Client Extension / `$extends`） | 第 3.3 节 | Prisma 官方提供的类型安全查询拦截插件机制，可在所有模型查询执行前统一自动注入 `tenantId` 条件或阻断不安全操作 |
| 行级安全策略（Row-Level Security, `RLS`） | 第 3.3 节 | PostgreSQL 数据库原生支持的安全防线，按会话变量在表行级别强制过滤可见记录，即使应用层漏写 `WHERE` 也能兜底拦截 |
| 纵深防御（Defense in Depth） | 第 3.3 节 | 不把系统安全押注在单一防线上，而是叠加认证鉴权、应用层租户上下文拦截与数据库 RLS 多层防线互为兜底 |
| 租户内成员资格与角色（Workspace Membership & Tenant-Scoped RBAC） | 第 3.4 节 | 用户与工作区之间是多对多关系，同一用户在 A 公司可以是 `owner`、在 B 公司仅是 `viewer`，权限严格绑定在当前工作区上下文 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `erDiagram`（第 3.1 节）：展示 `Workspace`、`User`、`WorkspaceMembership`、`WorkspaceInvite`、`Task` 五表多租户 ER 关系，标清 `tenantId` / `workspaceSlug` 外键与复合唯一约束。
  2. `sequenceDiagram`（第 3.2 节）：展示并发请求 A（Acme）与请求 B（Beta）如何各自经过鉴权与成员校验，进入独立 `AsyncLocalStorage` 槽位，再穿透强制隔离仓储互不干扰。
  3. `flowchart LR`（第 3.3 节）：展示“认证与成员守卫 → `AsyncLocalStorage` 上下文 → Prisma `$extends` 强制注入 → PostgreSQL RLS 兜底”四层纵深防御架构图。
- **高频报错 FAQ 预判（4 条）**：
  1. 忘记在 `runWithTenantContext()` 包裹下直接调用服务，触发 `TenantContextMissingError`（Fail-Closed）——解释为什么这是救命保护而非框架 Bug，以及如何在中间件/单测入口正确包装。
  2. 为什么在 Prisma `$extends` 里不能直接给 `findUnique({ where: { id } })` 追加 `tenantId`？——解释 Prisma `findUnique` 类型签名限制与改用 `findFirst` 或复合唯一索引 `@@unique([workspaceSlug, id])` 的修复法。
  3. 投递后台异步任务（如 BullMQ / `setTimeout` 跨进程队列）时，为什么消费者里读不到 `AsyncLocalStorage` 租户上下文？——解释进程边界与显式传载荷重新 `runWithTenantContext` 的标准写法。
  4. 在 `packages/shared-contracts` 中不小心导入 `node:async_hooks` 导致 `check:boundaries` 报错拦截——强化 Monorepo 纯契约包与后端运行时的分层边界。
- **阶梯式自测考点**：
  - 概念辨析题（2 题）：① 三种多租户隔离模型选型与为什么不能信任客户端 Body 的 `workspaceSlug`；② 为什么跨租户查工单返回 `404` 而非 `403`，以及哪些场景必须返回 `403`。
  - 排错/读代码题（2 题）：① 找出一段使用模块顶层变量 + 裸 `findUnique` 的 AI 生成后端代码中的 3 处致命跨租户漏洞；② 分析工作区最后一位 `owner` 被降权或跳过成员校验直接切换工作区的后果。
  - 动手拓展题（1 题）：为 `P5` 的 `WorkspaceMembershipService` 增加“吊销待接受邀请（`revokeInvite`）”或“按工作区统计各状态工单数量（`getWorkspaceStatusSummary`）”并编写跨租户隔离单测验证。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段三：企业实战期）：
  - 专项落地 **多租户越权 AI Code Review 安全检查清单**（6 条必查项：是否信任客户端 `tenantId`、是否存在裸 `findUnique`/无 `tenantId` 过滤、是否使用模块全局变量存上下文、跨租户是否泄露存在性、异步队列是否显式透传租户、是否破坏 `P5` `AGENTS.md` 分层边界），并给出可直接复用的对抗式 AI Review Prompt 模板。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（本课规划 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L34-D01`、`L34-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
