# `L34`：多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L23 - 认证与安全基线](../../phase-03-backend-foundations/L23-auth-and-security-baseline/02-lesson.md)、[L27 - RBAC/ABAC 与审计](../../phase-04-enterprise-nestjs/L27-rbac-abac-and-audit-logging/02-lesson.md)、[L31 - 可观测与 `AsyncLocalStorage`](../../phase-04-enterprise-nestjs/L31-observability-health-probes-and-p4-acceptance/02-lesson.md)、[L32 - pnpm Monorepo 与共享契约包](../L32-pnpm-monorepo-and-shared-contracts/02-lesson.md)、[L33 - 轻量 DDD 与有限状态机](../L33-lightweight-ddd-and-fsm/02-lesson.md)
> **关联 Demo**：`demos/L34-D01-tenant-context-and-forced-isolation/`、`demos/L34-D02-prisma-extension-and-workspace-membership/` | **关联项目**：`projects/p5-teamflow-saas`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 向团队说清 SaaS 多租户的三种隔离模型（独立库 Silo / 独立 Schema Bridge / 共享库共享表 Pool）的成本与安全权衡，并解释为何中大型 SaaS 默认以共享表 + `tenantId` 起步。
- [ ] 用 Node.js 原生 `AsyncLocalStorage` 搭建 **Fail-Closed（缺失即熔断）** 的租户上下文，彻底根治“模块全局变量并发串公司”与“业务层漏写 `where.tenantId`”两大隐患。
- [ ] 掌握 Prisma Client Extension（`$extends`）自动注入 `tenantId`、阻断裸 `findUnique` 绕过，以及配合 PostgreSQL 行级安全（RLS）构成纵深防御的核心机制。
- [ ] 在 `projects/p5-teamflow-saas` 中落地多工作区成员资格、安全切换上下文、邀请流程、最后一位 `owner` 保护、强隔离仓储与前端角色感知视图模型，并通过全部边界门禁与单元测试。

### 课前 1 分钟环境检查
在仓库根目录打开终端，确认前序 `P5` 工程处于全绿健康状态：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

先别看理论，直接回头审视我们在上一课（`L33`）刚写完的 `projects/p5-teamflow-saas/apps/api/src/task-catalog.service.ts`——里面藏着一个足以让创业公司直接倒闭的 **P0 级安全事故**：

```ts
// L33 版本的隐患代码（没有任何租户归属核验）：
public getTaskById(taskId: string): TaskDto | undefined {
  return this.tasks.get(taskId)?.toDto();
}
```

想象下面这个真实场景：
1. **Acme 公司**和 **Beta 公司**都是我们 TeamFlow SaaS 平台的付费客户，两家公司是死对头。
2. Acme 研发总监 Alice 刚刚创建了一张机密工单 `TF-0001`（标题：`Q4 核心结算引擎底价重构`）。
3. Beta 公司的实习生 Bob 正常登录了自己的合法账号，拥有有效的 JWT Token。他打开浏览器地址栏，把自己的工单号 `TF-0002` 随手改成 `TF-0001` 回车——
4. 后端一看：“JWT 合法！`this.tasks.get("TF-0001")` 找到了！”于是把 Acme 公司的机密工单原封不动地吐给了 Bob！甚至 Bob 还能调用 `transitionTask("TF-0001", { action: "ARCHIVE" })` 直接把对手公司的工单归档销毁！

这就是 SaaS 行业最致命的灾难——**跨租户数据泄露（Cross-Tenant Data Leakage）**——简单说，就是 A 公司的用户在未获授权的情况下读取、修改或删除了 B 公司的数据。它就像银行金库把两家公司的保险箱装在同一间屋子里，却只在大楼门口核验身份证，进了门谁都能随便开别人的箱子。

今天这一课，我们要从架构底层把“跨公司串数据”的可能性彻底焊死，绝不靠程序员“祈祷自己每次都记得手写 `where.workspaceSlug`”！

---

## 3. 核心概念精讲

### 3.1 多租户架构与三种数据库隔离模型

> **新术语解释**：
> - **多租户架构（Multi-Tenancy Architecture）** —— 一套运行中的软件同时服务多家互相独立的企业客户，在共享服务器与代码基础设施的同时，确保各家数据在逻辑或物理上严格隔离。就像一栋精装修公寓楼，所有住户共享水电总管与电梯，但每户都有独立门锁。
> - **租户与业务工作区（Tenant / SaaS Workspace）** —— SaaS 系统中代表一家企业或独立协作团队的最高数据隔离边界（例如 TeamFlow 里的 `acme-eng`、`beta-labs`）。注意不要与 `L01`/`L32` 的 pnpm 代码工作区（代码仓库组织工具）混淆。
> - **独立库 / 独立 Schema / 共享表模型（Silo / Bridge / Pool Models）** —— 多租户数据库隔离的三种经典形态：每家独享整套数据库实例（Silo 独栋别墅）、每家独享一个数据库 Schema（Bridge 联排独立套间）、或所有公司共享同一批表并靠 `tenantId`/`workspaceSlug` 列区隔（Pool 共享公寓楼）。

面对成百上千家付费企业客户，三种隔离模型怎么选？先看一张真实工程权衡表：

| 维度 | 独立库（Silo） | 独立 Schema（Bridge） | 共享库共享表（Pool，本课主选） |
| :--- | :--- | :--- | :--- |
| **物理隔离强度** | 最高（每客户独立 DB 实例） | 中高（同库分 Schema） | 逻辑隔离（每行带 `workspace_slug`） |
| **1,000 家客户成本** | 极高（连接池与运维成本爆炸） | 中等（Migration 需跑 1,000 次） | 极低（1 套连接池、1 次迁移） |
| **跨租户泄露风险** | 最低 | 较低（需严防 `search_path`——即 PostgreSQL 决定当前默认查哪家 Schema 的路径指针——被污染） | 较高——**必须靠强制上下文 + 拦截器 + RLS 兜底** |
| **典型适用阶段** | 金融/政务超高合规大客户定制 | 中型 B2B（几十到几百租户） | 绝大多数 B2B SaaS（几百到数十万租户） |

在共享库共享表（Pool）模型中，最核心的设计纪律是：**每一张业务表都必须携带租户标识列（在 `P5` 中即 `workspace_slug`），且所有高频查询索引都把 `workspace_slug` 放在最左前缀**。同时，用户（`User`）与工作区（`Workspace`）之间必须是**多对多**关系——同一个开发者可能白天在主业公司当 `member`，晚上在开源团队工作区当 `owner`：

```mermaid
erDiagram
  WORKSPACE ||--o{ WORKSPACE_MEMBERSHIP : "has members"
  USER ||--o{ WORKSPACE_MEMBERSHIP : "belongs to"
  WORKSPACE ||--o{ WORKSPACE_INVITE : "issues"
  WORKSPACE ||--o{ TASK : "owns"

  WORKSPACE {
    string slug PK
    string name
  }
  USER {
    string id PK
    string email UK
    string display_name
  }
  WORKSPACE_MEMBERSHIP {
    string workspace_slug FK
    string user_id FK
    string role
    datetime joined_at
  }
  WORKSPACE_INVITE {
    string token PK
    string workspace_slug FK
    string email
    string role
    string status
  }
  TASK {
    string id PK
    string workspace_slug FK
    string title
    string status
    int version
  }
```

> **类比边界提醒**：公寓楼里每户之间有实体砖墙挡着，就算你走错门也撞不穿墙；但在共享表（Pool）数据库里，Acme 和 Beta 的工单就上下紧挨着存在同一张 `tasks` 表里。**物理上没有墙**，所以必须由软件层的强制隔离架构和数据库 RLS 共同筑起“隐形防弹墙”。

---

### 3.2 租户上下文（`AsyncLocalStorage`）、Fail-Closed 与隐蔽式 404

> **新术语解释**：
> - **租户上下文（Tenant Context）** —— 在单次 HTTP 请求生命周期内，经服务端认证并核验成员资格后绑定的“当前操作人 + 当前工作区 + 当前租户角色”可信快照。就像你通过公司前台核验后领到的一张当日临时工牌，后续进出所有会议室只认这张工牌，不再听信口头自报家门。
> - **隐蔽式 404 隔离（Stealth 404 / Existence Hiding）** —— 当 A 公司请求查询或操作一个不存在的 ID 或属于 B 公司的 ID 时，统一返回 `404 Not Found`，拒绝返回 `403` 以免暴露“B 公司确实存在该编号”。就像酒店前台被陌生人打听“308 房间的王总在吗”，标准回复永远是“查无此信息”，绝不能说“他在但你不许见”。

为什么不能把 `currentTenantId` 存成模块顶层变量 `let currentTenantId = ""`？回想 `L31` 学过的 Node.js 单线程并发模型：
- 请求 A（`acme`）进来把全局变量设为 `"acme"`，然后 `await` 查库挂起；
- 在这 20 毫秒等待期间，请求 B（`beta`）进来把同一个全局变量改写成了 `"beta"`；
- 请求 A 醒来后读到的就是 `"beta"`——直接把 B 公司的数据吐给了 A 公司！

正确解法是复用 `L31` 引入的 Node.js 原生 **`AsyncLocalStorage`**，在请求入口经过“认证 → 查成员表核验归属”后，把可信的 `TenantRequestContext` 放进只属于本次异步调用链的独立槽位中：

```mermaid
sequenceDiagram
  participant A as 请求 A (Alice / acme)
  participant B as 请求 B (Bob / beta)
  participant Guard as 认证与成员资格校验
  participant ALS as AsyncLocalStorage 隔离槽
  participant Repo as TenantScopedTaskRepository

  A->>Guard: 携带 JWT + 目标 acme
  Guard-->>ALS: 核验通过 -> runWithTenantContext(acme)
  B->>Guard: 携带 JWT + 目标 beta
  Guard-->>ALS: 核验通过 -> runWithTenantContext(beta)
  A->>Repo: 异步等待 25ms 后调用 findById("TF-0001")
  B->>Repo: 异步等待 5ms 后调用 findById("TF-0002")
  Repo->>ALS: requireTenantContext() -> 各自读取独立槽位
  Repo-->>B: 返回 beta 的 TF-0002
  Repo-->>A: 返回 acme 的 TF-0001（零串味）
```

这里有两条**绝对不可妥协的安全铁律**：
1. **Fail-Closed（缺失即熔断）**：任何仓储方法调用 `requireTenantContext()` 时，如果当前异步链上没有上下文（比如开发者漏挂了租户中间件），**绝不允许降级成“查全表”**，必须立刻抛出 `TenantContextError` 中断执行。
2. **绝不信任客户端传来的 `workspaceSlug`**：哪怕请求体里写了 `workspaceSlug: "acme-eng"`，如果当前可信租户上下文是 `"beta-labs"`，必须直接拦截返回 `403 WORKSPACE_ACCESS_DENIED`，绝不照单全收写入数据库。

> **类比边界提醒**：`AsyncLocalStorage` 像服务员口袋里的电子手牌，只在同一家餐厅（同一个 Node.js 进程内的异步调用树）里自动跟随；一旦任务跨出进程边界（例如投递到 `L29` 的 BullMQ 队列或跨 HTTP 调另一个微服务），手牌不会自动飞过去，你必须把 `workspaceSlug` 显式写入消息载荷，并在消费者入口重新调用 `runWithTenantContext()`。

---

### 3.3 Prisma Client Extension（`$extends`）与 PostgreSQL RLS 纵深防御

> **新术语解释**：
> - **Prisma 客户端扩展（Prisma Client Extension / `$extends`）** —— Prisma 官方提供的类型安全查询拦截机制，可以在所有模型的查询发往数据库之前统一拦截，自动往 `where` 里强制注入当前可信的 `workspaceSlug`，或直接拦下危险操作。就像公司统一在邮件网关加装的自动加密插件，不依赖每个员工手动勾选加密。
> - **行级安全策略（Row-Level Security, `RLS`）** —— PostgreSQL 数据库原生内置的安全规则，按每个数据库事务的会话变量在“数据行”级别强制过滤可见记录。即便上层业务代码写了绕过 ORM 的原生 SQL 且忘了加 `WHERE`，数据库引擎自己也会把其他租户的行藏起来。
> - **纵深防御（Defense in Depth）** —— 不把系统安全押注在任何单一防线上，而是把“身份认证 + 成员校验 + 应用层强制隔离 + 数据库 RLS”层层叠加，任何一层失手都有下一层兜底。就像机场既有值机核验身份，又有安检门，还有登机口二次复核。

下面这张架构图展示了企业级多租户 SaaS 的四层纵深防御防线：

```mermaid
flowchart LR
  L1["第 1 层：入口鉴权与成员校验<br/>JWT + WorkspaceMembership 核验"]
  L2["第 2 层：异步上下文隔离<br/>AsyncLocalStorage (Fail-Closed)"]
  L3["第 3 层：ORM 查询强制拦截<br/>Prisma $extends 注入 tenantId + 禁裸 findUnique"]
  L4["第 4 层：数据库兜底防线<br/>PostgreSQL RLS (ENABLE/FORCE ROW LEVEL SECURITY)"]

  L1 --> L2 --> L3 --> L4
```

**一个极易踩坑的反直觉细节：为什么多租户拦截器必须禁用裸 `findUnique({ where: { id } })`？**
在 Prisma 中，`findUnique` 要求 `where` 对象里的字段**必须**构成唯一约束。如果你有一张表主键是 `id`，租户列是 `workspaceSlug`，当你尝试在拦截器里往 `findUnique({ where: { id } })` 硬塞一个非唯一的 `workspaceSlug` 时，Prisma 运行时会直接报参数校验错；而如果有人为了“消除报错”把 `findUnique` 从拦截名单里跳过，就立刻在防线上撕开了一个“按主键 ID 随便偷看任何公司数据”的后门！
标准工程解法只有两种：
1. 在 Prisma `$extends` 拦截器中**显式拦截并抛错禁止**裸 `findUnique`，统一改用自动带 `workspaceSlug` 的 `findFirst`；
2. 或者在数据库层面建立复合唯一键 `@@unique([workspaceSlug, id])`，所有查询显式按复合键查询。

> **类比边界提醒**：多层安检（纵深防御）并不意味着每层都能偷懒——应用层如果漏了检查，虽然 RLS 能挡住泄密，但无上下文裸查或跨租户写脏数据仍会导致糟糕的错误码和日志污染；反之，哪怕应用层已经 100% 写了强制仓储，开启 PostgreSQL RLS 依然能防住未来某次原生 SQL 报表查询或紧急运维脚本的失误。

---

### 3.4 多工作区成员资格、切换与租户内 RBAC

> **新术语解释**：
> - **租户内成员资格与角色（Workspace Membership & Tenant-Scoped RBAC）** —— 权限不再粗暴地绑在“全局用户”身上，而是绑定在 `(userId, workspaceSlug)` 这条成员记录上。同一位工程师在 Acme 公司是 `owner`（可归档、可改角色），切换到合作伙伴 Beta 公司的协作空间后立刻收紧为 `viewer`（只读）。就像你在自己家里拥有保险柜钥匙，但去朋友家做客时只是客人。

在 `P5` TeamFlow 中，我们设计了 4 级清晰的租户内角色权限矩阵（全部定义在共享契约包 `packages/shared-contracts` 中，前后端共用）：
- `owner`（所有者）：全部权限，含 `member:manage_role`；
- `admin`（管理员）：工单读写/流转/归档 + 邀请成员（`member:invite`），但无权篡改他人角色；
- `member`（普通成员）：工单读取、创建与常规状态流转，**无权归档工单（`ARCHIVE`）**；
- `viewer`（只读访客）：仅可读取工单，禁止创建与任何状态流转。

此外还必须守护一条关键的领域不变量：**每个工作区至少必须保留 1 位 `owner`**。如果不加保护，当工作区唯一一位 `owner` 把自己降级为 `member` 后，整个租户就会沦为无人能管理成员的“孤儿工作区”。

---

## 4. 最小化独立 Demo 演练

> 为了避免被完整全栈工程干扰，我们先用 2 个 100% 离线确定性运行的最小化 Demo 亲手复现并发串租户事故、体验 Fail-Closed 拦截，并验证 Prisma Extension 风格的拦截器与成员角色策略。

### 4.1 Demo 1：租户上下文（`AsyncLocalStorage`）与 Fail-Closed 强制隔离

- **所在目录**：`demos/L34-D01-tenant-context-and-forced-isolation/`
- **本 Demo 只讲透一件事**：直观对比“模块全局变量并发串公司”与“`AsyncLocalStorage` + Fail-Closed 强制隔离仓储 + 隐蔽 404”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run typecheck
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run test
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1（反例）：模块全局变量在并发 await 下导致跨公司串数据 ===
请求 A (acme) 实际读到的租户: beta（严重串味！）
请求 B (beta) 实际读到的租户: beta

=== 实验 2（正例）：AsyncLocalStorage 并发租户上下文零串味 ===
请求 A (acme) 读到工单: TF-0001 -> Acme 核心结算重构
请求 B (beta) 读到工单: TF-0002 -> Beta 机密新品发布

=== 实验 3（正例）：Fail-Closed 强制隔离（跨租户隐蔽 404 + 无上下文熔断）===
acme 尝试按 ID 偷看 beta 工单 TF-0002 -> undefined（隐蔽 404）
无租户上下文直接查询 -> 已拦截: 拒绝执行 TaskStore.listAll：缺少可信租户上下文（Fail-Closed 熔断）
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L34-D01-tenant-context-and-forced-isolation/src/index.ts`（共 117 行）：

```ts
import { AsyncLocalStorage } from "node:async_hooks";
import { pathToFileURL } from "node:url";

export interface TenantContext {
  readonly tenantId: string;
  readonly actorId: string;
}

export interface TaskRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly title: string;
}

export class TenantContextMissingError extends Error {
  public constructor(operation: string) {
    super(`拒绝执行 ${operation}：缺少可信租户上下文（Fail-Closed 熔断）`);
    this.name = "TenantContextMissingError";
  }
}

// 实验 1（反例）：模块顶层全局变量在并发 await 下必然串租户
let unsafeGlobalTenantId: string | null = null;
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function runUnsafeGlobalRequest(
  tenantId: string,
  waitMs: number,
): Promise<{ readonly expected: string; readonly actual: string | null }> {
  unsafeGlobalTenantId = tenantId;
  await delay(waitMs);
  return { expected: tenantId, actual: unsafeGlobalTenantId };
}

// 实验 2 & 3（正例）：AsyncLocalStorage + Fail-Closed 强制隔离仓储
const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenantContext<T>(context: TenantContext, fn: () => T): T {
  return tenantStorage.run(context, fn);
}

export function requireTenantContext(operation: string): TenantContext {
  const ctx = tenantStorage.getStore();
  if (ctx === undefined) {
    throw new TenantContextMissingError(operation);
  }
  return ctx;
}

export class TenantScopedTaskStore {
  private readonly records = new Map<string, TaskRecord>();

  public seedUnsafe(records: readonly TaskRecord[]): void {
    for (const record of records) {
      this.records.set(record.id, record);
    }
  }

  public listAll(): readonly TaskRecord[] {
    const tenant = requireTenantContext("TaskStore.listAll");
    return [...this.records.values()].filter((r) => r.tenantId === tenant.tenantId);
  }

  public findById(id: string): TaskRecord | undefined {
    const tenant = requireTenantContext("TaskStore.findById");
    const record = this.records.get(id);
    // 隐蔽式 404 隔离：非本租户记录一律返回 undefined，拒绝泄露存在性
    if (record === undefined || record.tenantId !== tenant.tenantId) {
      return undefined;
    }
    return record;
  }

  public async readAfterAsyncIo(id: string, waitMs: number): Promise<TaskRecord | undefined> {
    await delay(waitMs);
    return this.findById(id);
  }
}

async function main(): Promise<void> {
  console.log("=== 实验 1（反例）：模块全局变量在并发 await 下导致跨公司串数据 ===");
  const [acmeUnsafe, betaUnsafe] = await Promise.all([
    runUnsafeGlobalRequest("acme", 25),
    runUnsafeGlobalRequest("beta", 5),
  ]);
  console.log(`请求 A (acme) 实际读到的租户: ${acmeUnsafe.actual}（严重串味！）`);
  console.log(`请求 B (beta) 实际读到的租户: ${betaUnsafe.actual}`);

  const store = new TenantScopedTaskStore();
  store.seedUnsafe([
    { id: "TF-0001", tenantId: "acme", title: "Acme 核心结算重构" },
    { id: "TF-0002", tenantId: "beta", title: "Beta 机密新品发布" },
  ]);

  console.log("\n=== 实验 2（正例）：AsyncLocalStorage 并发租户上下文零串味 ===");
  const [acmeTask, betaTask] = await Promise.all([
    runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () => store.readAfterAsyncIo("TF-0001", 25)),
    runWithTenantContext({ tenantId: "beta", actorId: "u-bob" }, () => store.readAfterAsyncIo("TF-0002", 5)),
  ]);
  console.log(`请求 A (acme) 读到工单: ${acmeTask?.id} -> ${acmeTask?.title}`);
  console.log(`请求 B (beta) 读到工单: ${betaTask?.id} -> ${betaTask?.title}`);

  console.log("\n=== 实验 3（正例）：Fail-Closed 强制隔离（跨租户隐蔽 404 + 无上下文熔断）===");
  const crossRead = runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () => store.findById("TF-0002"));
  console.log(`acme 尝试按 ID 偷看 beta 工单 TF-0002 -> ${String(crossRead)}（隐蔽 404）`);
  try {
    store.listAll();
  } catch (err) {
    if (err instanceof TenantContextMissingError) {
      console.log(`无租户上下文直接查询 -> 已拦截: ${err.message}`);
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
```

- **第 23–33 行在做什么**：模拟很多初学者容易写的反例——用模块变量 `unsafeGlobalTenantId` 暂存当前租户。因为 `acme` 等待 25ms、`beta` 等待 5ms，`acme` 还没醒过来时全局变量就被 `beta` 覆盖了。
- **第 42–48 行为什么这样写**：`requireTenantContext` 明确声明返回非空 `TenantContext`。一旦 `tenantStorage.getStore()` 为 `undefined`，立刻抛出 `TenantContextMissingError`（Fail-Closed 熔断），绝不允许在无租户身份时继续查表。
- **第 64–72 行在做什么**：`findById` 即使按主键找到了 `record`，也会立即核对 `record.tenantId !== tenant.tenantId`；不属于当前租户一律返回 `undefined`，让上层统一映射为 `404`。

#### 第 3 步：动手改错实验（Break-It Lab）
1. **实验 A（删掉租户归属比对）**：打开 `demos/L34-D01-tenant-context-and-forced-isolation/src/index.ts`，找到第 `68` 行：
   `if (record === undefined || record.tenantId !== tenant.tenantId) {`
   把它临时改成：`if (record === undefined) {`，然后运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run test
   ```
   **你会看到的真实报错关键词**：
   ```text
   AssertionError: expected { id: 'TF-0002', …(2) } to be undefined

   - Expected:
   undefined

   + Received:
   {
     "id": "TF-0002",
     "tenantId": "beta",
     "title": "Beta 机密新品发布",
   }
   ```
   **人话翻译**：少了租户归属比对，`acme` 瞬间偷看到了 `beta` 的机密工单，而我们的跨租户单测立刻抓住了这次回归。改回原样再跑一次 `test` 确认恢复 3/3 全绿。

2. **实验 B（注释掉空上下文熔断）**：找到第 `44–46` 行，将 `if (ctx === undefined) { throw new TenantContextMissingError(operation); }` 临时注释掉，运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run typecheck
   ```
   **你会看到的真实报错关键词**：
   ```text
   src/index.ts(42,38): error TS6133: 'operation' is declared but its value is never read.
   src/index.ts(47,3): error TS2322: Type 'TenantContext | undefined' is not assignable to type 'TenantContext'.
     Type 'undefined' is not assignable to type 'TenantContext'.
   ```
   **人话翻译**：在严格模式下，TypeScript 编译器直接挡住了“把可能为 `undefined` 的上下文当成有效租户返回”的漏洞。取消注释恢复原样并复跑 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：Prisma Extension 租户拦截与多工作区成员策略

- **所在目录**：`demos/L34-D02-prisma-extension-and-workspace-membership/`
- **本 Demo 只讲透一件事**：演示 Prisma `$extends` 拦截器如何强制覆写伪造 `tenantId` 并阻断裸 `findUnique`，以及同一用户跨工作区切换权限与“最后一位 `owner` 保护”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run typecheck
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run test
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：Prisma Client Extension 风格拦截器自动注入 tenantId 与阻断裸 findUnique ===
改写后 where 条件: {"id":"TF-0002","tenantId":"acme"}（伪造 tenantId 已被覆盖）
裸 findUnique 拦截结果: 禁止在多租户模型 Task 上直接调用裸 findUnique，请改用 findFirst 或复合唯一键

=== 实验 2：同一用户跨工作区切换上下文，权限实时随工作区角色收紧 ===
u-alice 在 acme 角色=owner，允许归档=true
u-alice 在 beta 角色=viewer，允许归档=false

=== 实验 3：成员角色变更与“最后一位 Owner 保护”领域不变量 ===
降级最后一位 owner 拦截结果: 拒绝降级：工作区 "acme" 至少必须保留 1 位 owner
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L34-D02-prisma-extension-and-workspace-membership/src/index.ts`（共 119 行）：

```ts
import { pathToFileURL } from "node:url";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type QueryOperation = "findMany" | "findFirst" | "updateMany" | "findUnique";

export interface QueryPayload {
  readonly model: "Task";
  readonly operation: QueryOperation;
  readonly where: Readonly<Record<string, string>>;
}
export class UnsafeTenantQueryError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "UnsafeTenantQueryError";
  }
}
export class MembershipPolicyError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "MembershipPolicyError";
  }
}

/** 模拟 Prisma Client Extension ($extends) 查询拦截：阻断裸 findUnique + 强制覆写 tenantId */
export function applyTenantExtension(activeTenantId: string, payload: QueryPayload): QueryPayload {
  if (payload.operation === "findUnique") {
    throw new UnsafeTenantQueryError(
      `禁止在多租户模型 ${payload.model} 上直接调用裸 findUnique，请改用 findFirst 或复合唯一键`,
    );
  }
  return { ...payload, where: { ...payload.where, tenantId: activeTenantId } };
}

export interface MembershipRecord {
  readonly userId: string;
  readonly workspaceSlug: string;
  role: WorkspaceRole;
}
const ROLE_CAN_ARCHIVE: Readonly<Record<WorkspaceRole, boolean>> = {
  owner: true,
  admin: true,
  member: false,
  viewer: false,
};

export class WorkspaceMembershipDirectory {
  private readonly members: MembershipRecord[];

  public constructor(initial: readonly MembershipRecord[]) {
    this.members = initial.map((m) => ({ ...m }));
  }

  public switchWorkspace(userId: string, workspaceSlug: string): MembershipRecord {
    const found = this.members.find((m) => m.userId === userId && m.workspaceSlug === workspaceSlug);
    if (found === undefined) {
      throw new MembershipPolicyError(`用户 ${userId} 不是工作区 "${workspaceSlug}" 的成员（403）`);
    }
    return { ...found };
  }

  public canArchiveTask(role: WorkspaceRole): boolean {
    return ROLE_CAN_ARCHIVE[role];
  }

  public changeRole(workspaceSlug: string, targetUserId: string, nextRole: WorkspaceRole): MembershipRecord {
    const target = this.members.find((m) => m.workspaceSlug === workspaceSlug && m.userId === targetUserId);
    if (target === undefined) {
      throw new MembershipPolicyError(`目标成员 ${targetUserId} 不存在于工作区 "${workspaceSlug}"`);
    }
    if (target.role === "owner" && nextRole !== "owner") {
      const ownerCount = this.members.filter((m) => m.workspaceSlug === workspaceSlug && m.role === "owner").length;
      if (ownerCount <= 1) {
        throw new MembershipPolicyError(`拒绝降级：工作区 "${workspaceSlug}" 至少必须保留 1 位 owner`);
      }
    }
    target.role = nextRole;
    return { ...target };
  }
}

function main(): void {
  console.log("=== 实验 1：Prisma Client Extension 风格拦截器自动注入 tenantId 与阻断裸 findUnique ===");
  const rewritten = applyTenantExtension("acme", {
    model: "Task",
    operation: "findFirst",
    where: { id: "TF-0002", tenantId: "beta" },
  });
  console.log(`改写后 where 条件: ${JSON.stringify(rewritten.where)}（伪造 tenantId 已被覆盖）`);
  try {
    applyTenantExtension("acme", { model: "Task", operation: "findUnique", where: { id: "TF-0002" } });
  } catch (err) {
    if (err instanceof UnsafeTenantQueryError) {
      console.log(`裸 findUnique 拦截结果: ${err.message}`);
    }
  }

  console.log("\n=== 实验 2：同一用户跨工作区切换上下文，权限实时随工作区角色收紧 ===");
  const directory = new WorkspaceMembershipDirectory([
    { userId: "u-alice", workspaceSlug: "acme", role: "owner" },
    { userId: "u-alice", workspaceSlug: "beta", role: "viewer" },
  ]);
  const inAcme = directory.switchWorkspace("u-alice", "acme");
  const inBeta = directory.switchWorkspace("u-alice", "beta");
  console.log(`u-alice 在 acme 角色=${inAcme.role}，允许归档=${String(directory.canArchiveTask(inAcme.role))}`);
  console.log(`u-alice 在 beta 角色=${inBeta.role}，允许归档=${String(directory.canArchiveTask(inBeta.role))}`);

  console.log("\n=== 实验 3：成员角色变更与“最后一位 Owner 保护”领域不变量 ===");
  try {
    directory.changeRole("acme", "u-alice", "member");
  } catch (err) {
    if (err instanceof MembershipPolicyError) {
      console.log(`降级最后一位 owner 拦截结果: ${err.message}`);
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
```

- **第 25–32 行为什么把 `tenantId: activeTenantId` 写在展开运算符 `...payload.where` 的后面**：这是防御性编程的黄金顺序——即便上层不小心把客户端传来的 `where: { tenantId: "beta" }` 透传了进来，放在后面的 `tenantId: activeTenantId` 也会无条件把它覆盖成可信上下文里的 `"acme"`。
- **第 70–75 行在做什么**：在执行角色变更前，如果目标是 `owner` 且新角色不是 `owner`，先统计该工作区当前有几位 `owner`；若 `<= 1` 直接抛错阻断，守住租户管理不变量。

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L34-D02-prisma-extension-and-workspace-membership/src/index.ts`，找到第 `26–30` 行的 `if (payload.operation === "findUnique")` 阻断逻辑，把它临时注释掉。
2. 运行单元测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run test
   ```
3. **你会看到的真实报错关键词**：
   ```text
   AssertionError: expected function to throw an error, but it didn't
   ```
4. **人话翻译与底层启示**：一旦拦截器对 `findUnique` 开了绿灯，业务开发随时可能写出 `prisma.task.findUnique({ where: { id } })` 穿透租户防线。
5. **实验收尾**：取消注释恢复原样，重跑 `test` 确认恢复 3/3 全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **`AsyncLocalStorage` 为什么在并发 `await` 下绝不串味？**
   Node.js 底层借助 V8 的 `AsyncContext` 追踪每一次异步资源创建（如 `Promise`、`setTimeout`、TCP Socket 回调）。当你调用 `tenantStorage.run(ctx, fn)` 时，Node.js 会把 `ctx` 绑定到当前执行帧的异步上下文指针上；每当遇到 `await` 挂起并在稍后通过微任务/事件循环恢复执行时，引擎会自动把对应请求的上下文指针切回来。因此，哪怕 1,000 个租户请求在同一毫秒内交替 `await`，每个请求的 `getStore()` 看到的永远是自己那一份不可变快照。
2. **为什么必须在 PostgreSQL 里同时加 `ENABLE ROW LEVEL SECURITY` 和 `FORCE ROW LEVEL SECURITY`？**
   PostgreSQL 默认对“表的拥有者（Table Owner）”绕过 RLS 策略。如果你的应用连接池恰好用的是建表迁移账号，只写 `ENABLE ROW LEVEL SECURITY` 根本不会生效！加上 `FORCE ROW LEVEL SECURITY` 后，连表拥有者都必须服从策略过滤。再配合事务内执行 `SET LOCAL app.current_workspace = $1`（`LOCAL` 保证变量仅在当前事务有效，连接归还连接池后自动清空，绝不污染下一个复用连接的租户），就构成了真正无懈可击的数据库层纵深防御。
3. **为什么要把“工作区角色权限矩阵”放进 `packages/shared-contracts`？**
   如果后端在 API 里写一套 `member 不能归档`，前端在页面组件里手抄另一套 `if (role === 'owner' || role === 'admin')`，半年后一旦产品决定允许 `member` 归档，前后端立刻漂移。把 `WORKSPACE_ROLE_PERMISSIONS` 和 `canRoleExecuteTaskAction()` 收口到纯 TS 的共享契约包里，既守住了 Monorepo 单向依赖拓扑（零 `node:*`/框架依赖），又让前后端编译期和运行期 100% 同频。

---

## 6. 实战项目集成（`projects/p5-teamflow-saas/`）

现在把本课的多租户架构正式集成到 `P5` TeamFlow SaaS 平台中，彻底堵死 `L33` 遗留的跨租户读取/修改漏洞。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/error-codes.ts` | 新增 `TENANT_CONTEXT_MISSING`、`INSUFFICIENT_WORKSPACE_ROLE`、`INVITE_INVALID_OR_EXPIRED` 三个共享错误码 |
| `新增` | `projects/p5-teamflow-saas/packages/shared-contracts/src/workspace-contract.ts` | 定义 4 级工作区角色、细粒度权限矩阵、`canRoleExecuteTaskAction` 与成员/邀请 Zod 契约 |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/index.ts` & `index.test.ts` | 导出新契约并补充 6 条共享契约单测 |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/tenant/tenant-context.ts` | 基于 `AsyncLocalStorage` 的 `runWithTenantContext` 与 Fail-Closed `requireTenantContext` |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/tenant/tenant-scoped-task-repository.ts` | 租户强制隔离工单仓储（自动过滤 + 拒绝跨租户写入 + 隐蔽 404 + 显式命名健康统计） |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/tenant/workspace-membership.service.ts` | 多工作区注册、安全切换签发上下文、邀请成员与接受邀请、角色变更与最后一位 `owner` 保护 |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/tenant/prisma-tenant-extension.template.ts` | 生产级 Prisma `$extends` 租户拦截钩子与 PostgreSQL `FORCE ROW LEVEL SECURITY` 策略参考 |
| `修改` | `projects/p5-teamflow-saas/apps/api/src/task-catalog.service.ts` | 接入 `TenantScopedTaskRepository`、校验客户端 `workspaceSlug` 防伪造写入、接入租户内 RBAC |
| `修改/新增` | `projects/p5-teamflow-saas/apps/api/src/index.ts`、`task-catalog.service.test.ts`、`tenant/multi-tenant-isolation.test.ts` | 导出新能力并补全 11 条后端单测（含并发隔离、越权伪造、跨租户 404、角色与 Prisma 钩子测试） |
| `修改` | `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts`、`index.ts`、`task-view-model.test.ts` | 补全 3 个新错误码横幅、新增 `toWorkspaceSwitcherViewModel` 与按角色自动裁剪工单卡片操作按钮 |
| `修改` | `projects/p5-teamflow-saas/AGENTS.md` | 新增第 3 节“多租户数据隔离与 AI Code Review 安全红线” |

### 关键实现步骤与代码解析

**1. 共享契约包声明角色权限矩阵（`packages/shared-contracts/src/workspace-contract.ts`）**
前后端不再各写各的权限 `if-else`，而是共同消费 `WORKSPACE_ROLE_PERMISSIONS` 与 `canRoleExecuteTaskAction`：

```ts
export const WORKSPACE_ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, readonly WorkspacePermission[]>> = {
  owner: [
    "task:read",
    "task:create",
    "task:transition",
    "task:archive",
    "member:invite",
    "member:manage_role",
  ],
  admin: ["task:read", "task:create", "task:transition", "task:archive", "member:invite"],
  member: ["task:read", "task:create", "task:transition"],
  viewer: ["task:read"],
};

export function canRoleExecuteTaskAction(role: WorkspaceRole, action: TaskAction): boolean {
  if (action === "ARCHIVE") {
    return hasWorkspacePermission(role, "task:archive");
  }
  return hasWorkspacePermission(role, "task:transition");
}
```

**2. 后端强制隔离仓储与防伪造写入（`apps/api/src/tenant/tenant-scoped-task-repository.ts` & `apps/api/src/task-catalog.service.ts`）**
在 `TenantScopedTaskRepository` 中，所有常规读/写方法全部通过 `requireTenantContext` 锁定当前租户；在 `TaskCatalogService.createTask` 中，绝不盲信客户端请求体里的 `workspaceSlug`：

```ts
// apps/api/src/task-catalog.service.ts（核心防伪造拦截片段）
// 安全红线：严禁信任客户端 Body 传入的 workspaceSlug，必须与可信上下文完全一致
if (parsed.data.workspaceSlug !== tenant.workspaceSlug) {
  return {
    ok: false,
    problem: ProblemDetailsSchema.parse({
      type: "https://teamflow.example.com/errors/workspace-access-denied",
      title: "拒绝跨工作区写入",
      status: 403,
      detail: `当前会话属于工作区 "${tenant.workspaceSlug}"，禁止向 "${parsed.data.workspaceSlug}" 写入工单`,
      code: TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED,
    }),
  };
}
```

**3. 前端自动按共享角色矩阵裁剪操作按钮（`apps/web/src/task-view-model.ts`）**
当同一位用户从 `owner` 所在工作区切换到 `viewer` 所在工作区时，卡片视图模型零 `if-else` 自动隐藏无权操作的按钮：

```ts
// apps/web/src/task-view-model.ts（核心视图派生片段）
availableActions: getAllowedTaskActions(task.status)
  .filter((action) => canRoleExecuteTaskAction(role, action))
  .map((action) => ({
    action,
    label: TASK_ACTION_LABELS[action],
  })),
```

### 项目级验收命令
在仓库根目录运行 `P5` 全套自动化验收门禁：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

预期结果：Monorepo 边界检查通过（3 个子包拓扑合法、零反向依赖与环境污染），3 个子包 `tsc --noEmit` 零报错，5 套测试文件共 **21 条 Vitest 单元测试**全部通过（`shared-contracts` 6 条 + `apps/api` 11 条 + `apps/web` 4 条）。

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：单元测试或新接口一调用 `service.listCurrentWorkspaceTasks()` 就抛 `TenantContextError: 缺少可信租户上下文（Fail-Closed 熔断）`？
- **根因解析**：这不是代码写坏了，而是我们的 **Fail-Closed 保险丝立功了**——你试图在没有经过租户上下文包裹（`runWithTenantContext`）的情况下直接查询多租户业务数据。
- **一步步修复法**：
  1. 在生产 HTTP 路由中，确保请求先经过“JWT 认证 + `WorkspaceMembershipService.resolveTenantContext()`”中间件，并在中间件内用 `runWithTenantContext(ctx, next)` 包裹后续处理；
  2. 在单元测试中，用 `runWithTenantContext(ACME_OWNER, () => service.listCurrentWorkspaceTasks())` 显式声明本次测试模拟哪家公司的哪个角色。

### Q2：接入真实 Prisma 时，为什么在 `$extends` 里给 `findUnique({ where: { id } })` 自动追加 `workspaceSlug` 会报运行时参数错误？
- **根因解析**：Prisma 对 `findUnique` 的内部契约要求 `where` 中所有字段必须共同构成一个唯一索引（`@id` 或 `@@unique`）。如果 `workspaceSlug` 不在该唯一索引中，直接塞进去会被 Prisma 参数校验拒绝。
- **一步步修复法**：
  1. 在 Prisma `$extends` 拦截器中，像本课 `prisma-tenant-extension.template.ts` 一样明确拒绝裸 `findUnique` / `findUniqueOrThrow`；
  2. 业务查询统一改用 `findFirst({ where: { id } })`（由扩展自动注入 `workspaceSlug`），或者在 `schema.prisma` 中定义复合唯一键 `@@unique([workspaceSlug, id])` 并按复合键查询。

### Q3：为什么主请求里明明有 `AsyncLocalStorage` 租户上下文，但投递到 BullMQ 后台队列后，消费者进程里 `requireTenantContext()` 却报错了？
- **根因解析**：`AsyncLocalStorage` 只在**当前 Node.js 进程的异步调用链**中自动传递，无法跨越 Redis 队列或网络跳到另一个 Worker 进程。
- **一步步修复法**：
  1. 在生产者投递任务前，调用 `const tenant = requireTenantContext("enqueueJob")` 取出 `workspaceSlug`、`userId`、`role`，把它们作为明确字段写入任务载荷（Job Payload）；
  2. 在 Worker 消费者处理函数最外层，重新调用 `runWithTenantContext(job.data.tenant, async () => { ... })` 重建租户上下文，再调用业务 Service。

### Q4：为了偷懒把 `TenantContext` 定义在 `packages/shared-contracts` 并导入了 `node:async_hooks`，结果 `verify:p5` 边界检查直接红灯报错？
- **根因解析**：`packages/shared-contracts` 同时被浏览器前端 `apps/web` 和后端 `apps/api` 引用，浏览器根本没有 `node:async_hooks` 模块。`projects/p5-teamflow-saas/scripts/check-boundaries.mjs` 专门拦截契约包里的 `node:*` 污染。
- **一步步修复法**：
  1. 把纯数据类型与 Zod 契约（如 `WorkspaceRole`、`WorkspaceSummary`）留在 `packages/shared-contracts`；
  2. 把依赖 `node:async_hooks` 的 `AsyncLocalStorage` 封装严格放在 `apps/api/src/tenant/tenant-context.ts` 中，再重跑 `verify:p5`。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：公司准备做一款面向 5,000 家中小企业的协作 SaaS，有同事提议“为了绝对安全，每注册一家新公司就自动创建一台独立 PostgreSQL 实例，并且前端提交工单时把 `workspaceSlug` 放进请求体传给后端即可”。请指出这个方案里的 **2 个核心架构/安全问题**。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **隔离模型选型过度（成本失控）**：为 5,000 家中小企业每家开独立数据库（Silo 模型）会导致数据库实例费用、连接池管理与 Schema 迁移运维成本爆炸，应以“共享库共享表（Pool）+ `workspaceSlug` 强制隔离 + PostgreSQL RLS”起步，仅对付费极高的合规大客户提供独享库选项。
  2. **信任客户端入参存在严重越权漏洞**：请求体中的 `workspaceSlug` 可被攻击者随意篡改，服务端绝不能信任它，而必须通过“JWT 认证用户 → 查成员表验证归属 → 写入 `AsyncLocalStorage` 可信上下文”来确定当前租户，并拒绝任何与上下文不一致的写入请求。

</details>

**题 2**：为什么 A 公司用户请求 `GET /api/tasks/TF-0001`（该工单实际属于 B 公司）时，后端应该返回 `404 Not Found` 而不是 `403 Forbidden`？那什么时候又**应该**返回 `403 Forbidden`？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - **跨租户资源按 ID 访问返回 `404`（隐蔽式 404 隔离）**：防止攻击者通过遍历 ID 区分 `403` 与 `404`，从而枚举探测出竞争对手在平台上的工单总量与资源存在性。
  - **明确返回 `403` 的场景**：① 用户试图切换到一个自己**根本不是成员**的工作区（`WORKSPACE_ACCESS_DENIED`）；② 用户在自己工作区内执行了**超出角色权限**的操作（如 `viewer` 创建工单、`member` 归档工单，返回 `INSUFFICIENT_WORKSPACE_ROLE`）；③ 客户端请求体伪造了与当前上下文不一致的 `workspaceSlug`。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 助手生成的“多租户工单查询代码”，里面藏着 **3 处致命跨租户安全隐患**，请先不运行，逐一指出它们在哪里、会导致什么事故以及如何修复：

```ts
let activeWorkspace = "";

export async function handleGetTask(req: { headerWorkspace: string; taskId: string }) {
  activeWorkspace = req.headerWorkspace;
  await fetchUserPreferences();
  const task = await prisma.task.findUnique({ where: { id: req.taskId } });
  return task;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处致命隐患**：
  1. **直接信任请求头 `req.headerWorkspace` 且未校验成员资格**：任何登录用户把请求头改成别家公司标识即可直接冒充该租户。必须先用已认证的 `userId` 调用 `resolveTenantContext(userId, req.headerWorkspace)` 核验成员表。
  2. **使用模块顶层变量 `let activeWorkspace` 存租户**：在 `await fetchUserPreferences()` 挂起期间，并发到来的其他租户请求会瞬间覆写 `activeWorkspace`，导致严重并发串数据。必须改用 `AsyncLocalStorage` 的 `runWithTenantContext()`。
  3. **调用裸 `prisma.task.findUnique({ where: { id } })` 绕过租户过滤**：按主键直接查表完全没有绑定当前工作区，任何租户都能按 ID 读出别家公司的工单。必须改用经由 Prisma `$extends` 强制注入 `workspaceSlug` 的 `findFirst` 或复合唯一键，并对非本租户记录返回 `404`。

</details>

**题 4**：为什么 `WorkspaceMembershipService.updateMemberRole()` 在允许修改角色之前，专门加了一段检查 `ownerCount <= 1` 的逻辑？如果删掉这段检查会发生什么业务灾难？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案与原理解析**：
  - 如果删掉这段不变量守卫，当某家公司工作区里唯一的 `owner` 误操作把自己降级为 `member` 或 `admin` 后，由于 `admin`/`member` 均没有 `member:manage_role` 权限，该工作区将**再也没有任何人能够任命新 `owner` 或管理成员角色**，变成无法自治的“孤儿租户”，只能找运维人工改数据库救火。
  - 这也再次印证了 `L33` 的原则：关键业务不变量必须在服务端领域/应用层硬性守住，绝不能只靠前端弹窗确认。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p5-teamflow-saas/apps/api/src/tenant/workspace-membership.service.ts` 中思考并设计一个新方法 `revokeInvite(token: string)`（吊销待接受的邀请），要求满足以下全部验收条件：
1. 必须从 `requireTenantContext()` 读取当前工作区与角色，缺失上下文立即 Fail-Closed 抛错；
2. 仅允许具备 `member:invite` 权限的角色（`owner`/`admin`）调用，否则返回 `403 INSUFFICIENT_WORKSPACE_ROLE`；
3. **跨租户防护**：如果 B 公司管理员拿到了 A 公司的邀请 `token` 试图吊销，必须按隐蔽式 `404 INVITE_INVALID_OR_EXPIRED` 拦截，绝不能吊销别家公司的邀请！

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 第一步调用 `requireTenantContext("WorkspaceMembershipService.revokeInvite")`；
  2. 第二步校验 `hasWorkspacePermission(tenant.role, "member:invite")`；
  3. 第三步查找 `invite` 并同时核对 `invite.workspaceSlug === tenant.workspaceSlug` 与 `invite.status === "pending"`，任意一项不满足均统一返回 `404 INVITE_INVALID_OR_EXPIRED`；
  4. 将 `invite.status = "revoked"` 并返回经 `WorkspaceInviteSchema.parse(invite)` 校验后的结果。
- **参考实现**：
```ts
public revokeInvite(token: string): WorkspaceServiceResult<WorkspaceInvite> {
  const tenant = requireTenantContext("WorkspaceMembershipService.revokeInvite");
  if (!hasWorkspacePermission(tenant.role, "member:invite")) {
    return this.problem(
      "https://teamflow.example.com/errors/insufficient-role",
      "当前工作区角色无权吊销邀请",
      403,
      `角色 "${tenant.role}" 缺少 "member:invite" 权限`,
      TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE,
    );
  }

  const invite = this.invites.get(token);
  if (
    invite === undefined ||
    invite.workspaceSlug !== tenant.workspaceSlug ||
    invite.status !== "pending"
  ) {
    return this.problem(
      "https://teamflow.example.com/errors/invite-invalid",
      "邀请凭证不存在或不可吊销",
      404,
      "未在当前工作区找到处于待接受状态的邀请链接",
      TEAMFLOW_ERROR_CODES.INVITE_INVALID_OR_EXPIRED,
    );
  }

  invite.status = "revoked";
  return { ok: true, data: WorkspaceInviteSchema.parse(invite) };
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **认证 ≠ 租户隔离**：拥有合法 JWT 只代表“你是大楼访客”，每次数据读写必须额外核验“你属于哪个工作区、在这个工作区是什么角色”。
2. **绝不靠自觉手写 `where.tenantId`**：用 `AsyncLocalStorage`（Fail-Closed）+ 强制隔离仓储 / Prisma `$extends` 拦截器 + PostgreSQL `FORCE RLS` 组成纵深防御。
3. **绝不信任客户端传来的 `workspaceSlug`**：任何请求体或请求头里的工作区标识都只是“意图”，必须经服务端成员表核验后写入可信上下文。
4. **跨租户按 ID 查资源用隐蔽 `404`，成员/角色权限不足用明确 `403`**，同时守住“每个工作区至少 1 位 `owner`”领域不变量。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 多租户架构（Multi-Tenancy Architecture） | 一套软件服务多家企业客户，共享基础设施同时严格隔离各家数据 |
| 租户与业务工作区（Tenant / SaaS Workspace） | SaaS 业务中代表一家企业或协作团队的最高数据隔离边界 |
| 独立库 / 独立 Schema / 共享表（Silo / Bridge / Pool） | 独栋别墅 / 联排套间 / 共享公寓楼（靠 `tenantId` 列隔离）三种数据库隔离形态 |
| 跨租户数据泄露（Cross-Tenant Data Leakage） | A 公司用户在未获授权下读写了 B 公司数据的 SaaS 最高等级 P0 事故 |
| 租户上下文（Tenant Context） | 经服务端核验成员资格后绑定的“操作人 + 工作区 + 角色”单请求可信快照 |
| 隐蔽式 404 隔离（Stealth 404 / Existence Hiding） | 跨租户访问统一返回 `404`，绝不通过 `403` 泄露别家公司存在该资源 ID |
| Prisma 客户端扩展（Prisma Client Extension / `$extends`） | Prisma 官方查询拦截机制，自动注入 `tenantId` 并阻断裸 `findUnique` |
| 行级安全策略（Row-Level Security, `RLS`） | PostgreSQL 表行级原生过滤规则，即使应用层漏写 `WHERE` 也能兜底拦住 |
| 纵深防御（Defense in Depth） | 认证 + 成员校验 + 应用层强制隔离 + 数据库 RLS 层层叠加互为兜底 |
| 租户内成员资格与角色（Workspace Membership & Tenant-Scoped RBAC） | 权限绑定在 `(用户, 工作区)` 关系上，同一用户切换公司权限即时变化 |

### 本课 AI 辅助开发守则（阶段三：企业实战期 · 多租户越权专项 Review）
AI 非常擅长生成 CRUD 样板，但也**极其容易漏掉多租户隔离边界**（例如顺手生成 `prisma.task.findUnique({ where: { id } })` 或信任请求体里的 `workspaceSlug`）。在本阶段，每次合入 AI 生成的后端 PR 前，必须使用下面的 **6 项多租户安全专项 Review Prompt** 对代码做对抗式审计：

- **推荐这样用 AI（可直接复制的对抗式安全 Review Prompt）**：
  > “请扮演挑剔的多租户 SaaS 安全审查官，逐行审查下面这段 git diff，重点核查 6 条红线并给出具体行号与攻击复现步骤：① 是否存在直接信任请求体/Query/Header 中的 `workspaceSlug`/`tenantId` 而未核验成员表？② 是否使用了模块全局变量存储当前租户？③ 是否存在未经过 `TenantScopedTaskRepository` 或 Prisma `$extends` 拦截的裸 `findUnique`/原生 SQL？④ 无租户上下文时是否做到了 Fail-Closed 抛错？⑤ 跨租户按 ID 查询是否错误返回了 `403` 泄露资源存在性？⑥ 异步队列或定时任务是否显式传递并重建了租户上下文？”
- **本课严禁这样用 AI**：
  - ❌ 直接让 AI “帮我给所有接口加上多租户隔离”而不先提供 `TenantRequestContext`、`AGENTS.md` 红线与跨租户越权单测用例；
  - ❌ 为了让测试快速通过而让 AI 删除 `requireTenantContext()` 或把跨租户测试断言改成跳过。

### 下节预告
现在 `P5` 的研发工单已经具备了充血领域实体、6 态有限状态机以及铜墙铁壁的多租户数据隔离与角色权限体系。但随着接口越来越多，前端调用后端依然面临手写 `fetch` 路径、参数拼错与版本演进破坏旧客户端的痛点！下一课 **`L35`：全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容**，带你打通后端 OpenAPI 规范到前端强类型 SDK 的自动生成流水线，实现端到端零手写接口类型！
