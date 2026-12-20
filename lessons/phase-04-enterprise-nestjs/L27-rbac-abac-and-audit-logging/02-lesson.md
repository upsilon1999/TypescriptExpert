# `L27`：企业级权限模型（RBAC/ABAC）与全链路审计日志

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L23（认证与安全基线）](../../phase-03-backend-foundations/L23-auth-and-security-baseline/02-lesson.md)、[L25（IoC 与 DI 本质）](../L25-nestjs-ioc-and-di-essence/02-lesson.md)、[L26（NestJS 请求全管道）](../L26-nestjs-request-lifecycle-pipeline/02-lesson.md) | **关联 Demo**：`demos/L27-D01-reflector-rbac-guard`、`demos/L27-D02-abac-policy-and-audit-hash-chain` | **关联项目**：`projects/p4-order-workflow-backend`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用清晰的大白话说清 **RBAC（基于角色的访问控制）** 与 **ABAC（基于属性的访问控制）** 的分工边界，不再把权限判断硬编码成满地 `if (role === "admin")`。
- [ ] 在 NestJS 中亲手编写 `@Public()`、`@RequirePermissions()` 与 `@CurrentActor()` 装饰器，并结合 `Reflector.getAllAndOverride()` 与双全局 `APP_GUARD` 搭建**默认拒绝（Deny-by-Default）**的安全门禁。
- [ ] 将“员工仅看自己订单（防 BOLA）”“禁止自己审批自己（职责分离 SoD）”“经理审批 ≤ 1 万元 / 财务审批 > 1 万元”抽离为纯函数 ABAC 策略引擎，并堵住客户端伪造 `requesterId` 的漏洞。
- [ ] 设计并落地**只增不改（Append-Only）**且带 **SHA-256 哈希链**防篡改验真的全链路业务审计日志，串联 `x-request-id`、`before`/`after` 状态快照与敏感字段脱敏。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认上一课 `L26` 与 P4 项目状态正常：

```powershell
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课 `L26` 结束时，我们的 `p4-order-workflow-backend` 已经有了 `x-request-id` 追踪、Zod `.strict()` 校验和 RFC 7807 全局错误过滤。但如果你现在把这套服务直接上线给公司采购部用，不到 10 分钟就会连爆 **4 起重大安全事故**：

1. **匿名裸奔**：任何人不需要登录就能调用 `GET /api/orders` 偷看全公司采购单；
2. **身份冒充**：上一课的 `POST /api/orders` 允许客户端在 JSON Body 里自己填 `requesterId: "emp_alice"`，员工 Bob 只要改一行 JSON 就能冒充 Alice 下单；
3. **角色硬编码与自审舞弊**：哪怕你匆忙加上 `if (role === "MANAGER")` 放行审批接口，部门经理 Bob 依然可以**自己建一笔 50 万元采购单，再自己点“审批通过”**——公司内控当场形同虚设；
4. **死无对证**：财务月底对账发现那笔 50 万元订单凭空变成了 `APPROVED`，翻开终端滚动日志早已冲没，数据库里也没有谁在什么时间、带着哪条 `requestId`、把什么状态改成了什么的防篡改证据。

今天这节课，我们就用中大型企业最标准的 **RBAC + ABAC 双层鉴权** 与 **Append-Only 哈希链审计账本**，把这 4 个致命漏洞一次性彻底封死。

---

## 3. 核心概念精讲

### 3.1 RBAC（基于角色的访问控制）与最小权限原则

> **新术语解释**：**基于角色的访问控制（`RBAC` / Role-Based Access Control）** —— 把权限管理拆成“用户 → 角色 → 权限码”三层解耦结构的授权模型。业务接口只认“权限码”（例如 `order:approve`），而不直接硬编码判断角色名（例如 `role === "MANAGER"`）。
> **新术语解释**：**最小权限原则（Principle of Least Privilege, `PoLP`）** —— 每个角色只授予完成本职工作所需的最小权限集合，绝不图省事给所有人发管理员权限。

- **生活化类比**：酒店房间不会把“张三、李四”的名字刻在门锁上，而是门锁只认“302 房开锁权限”，前台再把“302 权限”写入房卡发给对应客人。同理，你的接口代码就像门锁，只认 `order:approve` 权限码；角色（`EMPLOYEE`、`MANAGER`、`FINANCE`、`ADMIN`）就像房卡模板，集中配置在 `ROLE_PERMISSIONS` 权限矩阵里。日后公司新增“代理主管”角色，你只需在矩阵里加一行，**几十个 Controller 文件一行都不用改**。

| 角色（Role） | 拥有的权限码（Permissions） | 最小权限原则（PoLP）设计意图 |
| :--- | :--- | :--- |
| `EMPLOYEE`（普通员工） | `order:create`, `order:read` | 只能提单与查看自己订单，无权审批或看审计账本 |
| `MANAGER`（部门经理） | `order:create`, `order:read`, `order:approve`, `order:reject` | 可提单，可审批/驳回 ≤ 1 万元常规单（受 ABAC 约束） |
| `FINANCE`（财务专员） | `order:read`, `order:approve`, `order:reject` | 专注审批/驳回 > 1 万元大额单，无需自己发起采购单 |
| `ADMIN`（安全审计员） | `order:read`, `audit:read` | 可全局查看订单与审计日志，但**不能代人下单或绕过审批流** |

> **类比边界提醒**：房卡模板（RBAC）只解决“你有没有资格进财务审批室”这类**粗粒度功能开关**；它无法回答“你能不能批**这一张具体金额为 15,000 元、且申请人正是你本人**的报销单”。这时候就需要请出它的黄金搭档 —— ABAC。

---

### 3.2 ABAC（基于属性的访问控制）与职责分离（SoD）

> **新术语解释**：**基于属性的访问控制（`ABAC` / Attribute-Based Access Control）** —— 不只看用户是什么角色，而是把**主体属性**（谁、什么角色）、**资源属性**（订单金额、申请人 ID、当前状态）与**操作动作**一起送入策略函数，动态计算是否放行的细粒度授权模型。
> **新术语解释**：**职责分离（Separation of Duties, `SoD`）** —— 企业内控核心铁律：高风险业务的关键环节必须由不同的人承担（例如“下单人”与“审批人”绝不能是同一人），防止单人监守自盗。

- **生活化类比**：大楼入口保安（RBAC Guard）只刷你的工牌确认你有没有“进入财务区”的资格；而到了财务窗口，经办人（Service + ABAC 策略引擎）才会翻开这张具体单据，逐项核对：① 金额是不是超过经理 1 万元权限？② 申请人签名是不是你自己？③ 这张单是不是已经批过、不能重复盖章？

```mermaid
flowchart LR
  REQ["HTTP 请求进入"] --> MW["RequestIdMiddleware<br/>清洗/生成 x-request-id"]
  MW --> G1["APP_GUARD #1: AuthActorGuard<br/>认证 AuthN：校验身份头<br/>失败 -> 401"]
  G1 --> G2["APP_GUARD #2: PermissionsGuard<br/>RBAC 粗粒度授权 + 默认拒绝<br/>失败 -> 403"]
  G2 --> PIPE["ZodValidationPipe<br/>.strict() 拦截非法入参/伪造字段<br/>失败 -> 400"]
  PIPE --> SVC["OrdersService + OrderPolicy<br/>ABAC 细粒度策略（BOLA / SoD / 金额阈值）<br/>失败 -> 403 / 404 / 409"]
  SVC --> AUD["AuditService<br/>Append-Only + SHA-256 哈希链落盘"]
```

> **类比边界提醒**：虽然理论上也可以在 Guard 里查数据库做 ABAC，但在中大型工程里通常会让 **Guard 专注无数据库查询的 RBAC**，把需要读取实体状态且需与写操作保持原子一致的 **ABAC 收口到纯函数策略引擎 + Service 层**（这样既免去重复查库，又能完美对接下一课 `L28` 的数据库事务）。

---

### 3.3 NestJS 声明式鉴权：`SetMetadata`、`Reflector` 与默认拒绝

> **新术语解释**：**元数据反射器（`SetMetadata` / `Reflector` / `getAllAndOverride`）** —— NestJS 提供的“贴标签 + 读标签”机制：`SetMetadata(key, value)` 负责在类或方法上贴自定义权限标签，而 `Reflector` 负责在 Guard 运行时按优先级把标签读出来。
> **新术语解释**：**默认拒绝原则（Deny-by-Default / Fail-Closed）** —— 安全门禁默认拦住一切未明确授权的路由，宁可因为忘记贴装饰器而报 `403` 提醒开发者，也绝不因为忘记贴装饰器让敏感接口裸奔泄密。

这里藏着两个新手几乎必踩的深坑：
1. **优先级顺序坑**：调用 `this.reflector.getAllAndOverride(PERMISSIONS_KEY, [context.getHandler(), context.getClass()])` 时，**`context.getHandler()`（当前方法）必须排在 `context.getClass()`（整个 Controller 类）前面**。这样当类上贴了 `@RequirePermissions("order:read")`，而审批方法贴了 `@RequirePermissions("order:approve")` 时，方法上的严格权限才会覆盖类上的宽松权限。
2. **默认放行坑**：如果顺手写出 `if (!requiredPermissions) return true;`，一旦有同事新增了一个 `/api/internal/export` 却忘记贴 `@RequirePermissions()`，所有登录用户都能直接把全库数据导出！正确的做法是：既没贴 `@Public()`、又没贴 `@RequirePermissions()` 的接口，**一律抛出 `403 ForbiddenException`**。

---

### 3.4 不可篡改审计日志（Append-Only）与 SHA-256 哈希链

> **新术语解释**：**审计日志与只增不改（Audit Log / `Append-Only`）** —— 专门面向安全合规与事后追责的业务操作证据账本，记录“谁（Who）、何时（When）、通过哪次请求（`requestId`）、对哪条资源（Resource）做了什么动作（Action）、结果是成功还是被拒（Outcome）、变更前后快照（`before`/`after`）”，且**只允许追加写入，绝不提供修改或删除接口**。
> **新术语解释**：**审计哈希链（Audit Hash Chain / `prevHash` / `entryHash`）** —— 把上一条审计记录的指纹 `prevHash` 与本条记录的全部业务字段拼接后计算 SHA-256 哈希摘要作为 `entryHash`，让整本审计账本像多米诺骨牌一样首尾相连。

- **生活化类比**：普通的 `console.log` 就像收银员随手写的便利贴，重启容器就飞了；而带哈希链的 `Append-Only` 审计账本，就像**银行双人封存的连号骑缝账本**——只能往后翻新页，每一页都盖着包含“上一页编号指纹 + 本页金额明细”的骑缝防伪章。如果有人半夜潜入数据库把第 2 页的金额从 `8000` 偷偷改成了 `800`，第 2 页重算出的指纹立刻和记录值对不上，整条链的骑缝章瞬间报警！

```mermaid
flowchart LR
  G["创世锚点<br/>GENESIS"] --> E1["#1 ORDER_CREATED<br/>prevHash: GENESIS<br/>entryHash: 03c48b..."]
  E1 --> E2["#2 ORDER_APPROVED<br/>prevHash: 03c48b...<br/>entryHash: 317fe1...<br/>⚠️ 若篡改此条金额 -> 验真立刻在 #2 断裂!"]
  E2 --> E3["#3 ORDER_APPROVED<br/>prevHash: 317fe1...<br/>entryHash: 94d48c..."]
```

> **类比边界提醒**：应用层 SHA-256 哈希链能 100% 发现单条记录的“悄悄篡改”；但在真实生产环境中，如果攻击者同时拿到数据库超级管理员权限并把后续几万条记录的哈希全部重算一遍，仍需配合**生产数据库审计表只授 `INSERT/SELECT` 权限（撤销 `UPDATE/DELETE`）**与**定时异地 WORM（一次写入多次读取）归档**构成纵深防御。

---

## 4. 最小化独立 Demo 演练

> 我们先剥离数据库与复杂订单逻辑，通过 2 个零外部数据库依赖的独立 Demo，把 **Reflector RBAC 守卫** 和 **ABAC 策略 + 审计哈希链** 彻底跑通并亲手改错验证。

### 4.1 Demo 1：基于 `Reflector` 的 RBAC 权限守卫与默认拒绝实验

- **所在目录**：`demos/L27-D01-reflector-rbac-guard/`
- **本 Demo 只讲透一件事**：验证 `SetMetadata` + `Reflector.getAllAndOverride()`、双全局 `APP_GUARD` 顺序（401 在前、403 在后）、方法级覆盖类级权限，以及漏贴装饰器的路由会被 Deny-by-Default 拦成 `403`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run typecheck
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== L27-D01: Reflector RBAC 守卫与默认拒绝实验 ===
1. @Public() 放行 (/docs/ping)                -> HTTP 200
2. 匿名访问受保护路由 (/docs)                 -> HTTP 401 (AuthGuard 拦截)
3. employee 继承类级 doc:read (/docs)         -> HTTP 200
4. employee 撞方法级 doc:approve (/approve)   -> HTTP 403 (方法覆写类)
5. manager 拥有 doc:approve (/approve)        -> HTTP 200
6. 漏贴装饰器的敏感路由 (/secret)             -> HTTP 403 (Deny-by-Default)
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L27-D01-reflector-rbac-guard/src/index.ts`，重点看 3 个最关键的模块：

**1）自定义元数据装饰器与双 `APP_GUARD` 顺序**（第 29–33 行 & 第 123–130 行）：
```ts
const IS_PUBLIC_KEY = "demo_is_public";
const PERMISSIONS_KEY = "demo_required_permissions";

const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
const RequirePermissions = (...perms: readonly Permission[]) => SetMetadata(PERMISSIONS_KEY, perms);
```
- `Public()` 和 `RequirePermissions()` 本质上都是极薄的工厂函数，调用 NestJS 内置的 `SetMetadata(key, value)` 把配置写入类的元数据表。
- 在 `DemoRbacModule` 的 `providers` 中，我们按顺序注册了两个 `APP_GUARD`：
  ```ts
  providers: [
    // 全局 APP_GUARD 按注册顺序执行：必须先 Auth 认证（401），再 Permissions 授权（403）
    { provide: APP_GUARD, useClass: DemoAuthGuard },
    { provide: APP_GUARD, useClass: DemoPermissionsGuard },
  ],
  ```
- **注意 `@Inject(Reflector)`**：在 `tsx` 与 `Vitest`（底层 `esbuild`）运行时不发射 `design:paramtypes` 元数据，因此构造函数里**必须显式写 `@Inject(Reflector)`**，否则 `this.reflector` 在运行时会是 `undefined`！

**2）`DemoPermissionsGuard` 的方法优先与默认拒绝**（第 72–80 行）：
```ts
// 关键顺序：方法级（getHandler）优先于类级（getClass），确保更严格的方法权限覆写类默认权限
const required = this.reflector.getAllAndOverride<readonly Permission[] | undefined>(
  PERMISSIONS_KEY,
  [context.getHandler(), context.getClass()],
);
// 默认拒绝（Deny-by-Default）：既非 @Public() 又未声明权限码的路由一律拦截
if (!required || required.length === 0) {
  throw new ForbiddenException("默认拒绝：该接口未声明 @RequirePermissions() 或 @Public()");
}
```
- `DocsController` 类上贴了 `@RequirePermissions("doc:read")`，所以 `list()` 自动继承了 `doc:read`；
- `approve()` 方法上贴了 `@RequirePermissions("doc:approve")`，由于 `getHandler()` 排在前面，覆盖了类上的 `doc:read`，因此 `employee` 被精准拦截为 `403`；
- `UnprotectedSecretController` 故意什么装饰器都没贴，命中 `if (!required || required.length === 0)` 直接返回 `403`！

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：反转 `Reflector.getAllAndOverride` 的查找优先级**
1. 打开 `demos/L27-D01-reflector-rbac-guard/src/index.ts`，找到第 `75` 行（`getAllAndOverride` 调用的第 `73–76` 行）：
   `[context.getHandler(), context.getClass()]`
2. 把它临时改成：
   `[context.getClass(), context.getHandler()]`
3. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test
   ```
4. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D01: Reflector RBAC 守卫与默认拒绝 > 方法级 @RequirePermissions 覆盖类级权限：employee 可读不可批，manager 可批
   AssertionError: expected 200 to be 403 // Object.is equality
   - Expected: 403
   + Received: 200
   ```
5. **人话翻译与底层启示**：因为 `getClass()` 排在了前面，`Reflector` 先读到了类上的 `doc:read` 就直接返回，根本没看方法上的 `doc:approve`——普通员工瞬间绕过了审批门禁！
6. **实验收尾**：改回 `[context.getHandler(), context.getClass()]` 并确认 `test` 恢复全绿。

**实验 2：把默认拒绝（Deny-by-Default）改成默认放行**
1. 打开 `demos/L27-D01-reflector-rbac-guard/src/index.ts`，找到第 `79` 行（第 `78–80` 行的默认拒绝分支）：
   `throw new ForbiddenException("默认拒绝：该接口未声明 @RequirePermissions() 或 @Public()");`
2. 把它临时改成：`return true;`
3. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test
   ```
4. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D01: Reflector RBAC 守卫与默认拒绝 > Deny-by-Default 生效：遗漏权限装饰器的敏感路由默认返回 403 拒绝访问
   AssertionError: expected 200 to be 403 // Object.is equality
   - Expected: 403
   + Received: 200
   ```
5. **人话翻译与底层启示**：人类开发者早晚有一天会忘记贴装饰器。默认拒绝就像安全气囊——漏贴时立刻把接口锁死，绝不默默对外泄密。
6. **实验收尾**：恢复 `throw new ForbiddenException(...)`，重跑 `test` 确认 3 条全绿。

---

### 4.2 Demo 2：ABAC 审批策略引擎与防篡改审计哈希链

- **所在目录**：`demos/L27-D02-abac-policy-and-audit-hash-chain/`
- **本 Demo 只讲透一件事**：不依赖任何 HTTP 框架，用纯 TypeScript 演示 ABAC 业务规则（职责分离防自审 + 金额分层）与 `Append-Only` SHA-256 哈希链的防篡改验真。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run typecheck
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== L27-D02 实验 1：ABAC 审批策略决策 ===
1. 经理自审自己的 5,000 元单  -> allowed=false (违反职责分离（SoD）：禁止审批自己提交的订单)
2. 经理审他人 8,000 元单      -> allowed=true
3. 经理审他人 15,000 元大单   -> allowed=false (经理审批额度上限为 10,000 元，大额订单需由财务审批)
4. 财务审他人 15,000 元大单   -> allowed=true

=== L27-D02 实验 2：Append-Only 审计哈希链与防篡改验真 ===
  #1 [ORDER_CREATED] prev=GENESIS -> hash=03c48b403aca9cb2
  #2 [ORDER_APPROVED] prev=03c48b403aca9cb2 -> hash=317fe11513f23a72
  #3 [ORDER_APPROVED] prev=317fe11513f23a72 -> hash=94d48c6aa7b21699
正常账本验真: valid=true
篡改 #2 金额后验真: valid=false, brokenAtSeq=2
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L27-D02-abac-policy-and-audit-hash-chain/src/index.ts`：
- **第 19–37 行（纯函数 ABAC 决策器 `evaluateOrderApproval`）**：返回可辨识联合 `PolicyDecision`（`{ allowed: true } | { allowed: false; reason: string }`），按顺序检查：订单是否待审批 → 是否自己审自己（`actor.id === order.requesterId`）→ 经理是否超过 `1_000_000` 分（1 万元）→ 财务是否只处理超过 1 万元的大额单。因为不耦合 NestJS 或数据库，100 条边界用例可以在 2 毫秒内跑完！
- **第 55–89 行（`AuditLedger` 不可篡改账本）**：类上只公开 `append()`、`getEntries()`、`verifyChain()`，**刻意不提供 `update()` 或 `delete()`**。每次 `append()` 取上一条的 `entryHash`（首条为 `"GENESIS"`）与本条全部字段一起做 SHA-256 摘要；`verifyChain()` 从第 1 条往后逐条同时核对 `prevHash` 链接与重算摘要 `computeEntryHash(base)`。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：注释掉职责分离（SoD）禁止自审守卫**
1. 打开 `demos/L27-D02-abac-policy-and-audit-hash-chain/src/index.ts`，注释掉第 `23–25` 行的 `if (actor.id === order.requesterId)` 分支。
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test
   ```
3. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D02: ABAC 策略引擎与防篡改审计哈希链 > 职责分离（SoD）禁止经理审批自己提交的订单
   AssertionError: expected true to be false // Object.is equality
   - Expected: false
   + Received: true
   ```
4. **人话翻译与底层启示**：经理拥有 `order:approve` 权限码（RBAC 通过），但只有 ABAC 比对“审批人 ID !== 申请人 ID”才能堵住自审舞弊。
5. **实验收尾**：取消注释，重跑 `test` 确认恢复全绿。

**实验 2：削弱哈希链验真（只查 `prevHash` 不重算本条内容摘要）**
1. 打开 `demos/L27-D02-abac-policy-and-audit-hash-chain/src/index.ts`，将第 `82` 行：
   `if (item.prevHash !== expectedPrev || computeEntryHash(base) !== entryHash)`
   临时改为：
   `if (item.prevHash !== expectedPrev)`
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test
   ```
3. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D02: ABAC 策略引擎与防篡改审计哈希链 > Append-Only 哈希链正常验真通过，篡改任意历史记录后立即定位断裂序号
   AssertionError: expected { valid: true } to deeply equal { valid: false, brokenAtSeq: 2 }
   ```
4. **人话翻译与底层启示**：只比对链指针 `prevHash` 却不重算当前条目的业务内容哈希，篡改 `afterSnapshot.totalCents` 就能堂而皇之逃过验真！双保险校验缺一不可。
5. **实验收尾**：还原完整 `if` 判断，重跑 `test` 确认 3 条全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 `SetMetadata` 和 `Reflector` 到底是怎么工作的？
很多初学者把 NestJS 装饰器当成神秘黑盒，其实它底层只有两行非常朴素的 `reflect-metadata` 操作：
1. **贴标签（应用启动加载类定义时执行）**：`@RequirePermissions("order:approve")` 调用 `SetMetadata(REQUIRED_PERMISSIONS_KEY, ["order:approve"])`，底层等价于把键值对存进 JS 运行时隐藏的 `WeakMap`（弱引用键值对字典，宿主对象被回收时自动释放内存）元数据字典里，挂载在 `OrdersController.prototype.approveOrder` 这个函数对象上。
2. **读标签（每次请求经过 Guard 时执行）**：`Reflector.getAllAndOverride(key, [handler, controllerClass])` 按数组顺序调用 `Reflect.getMetadata(key, target)`，返回**第一个非 `undefined` 的值**。

> **对比提醒**：
> - `getAllAndOverride([handler, class])`：**覆盖语义**（方法上写了就完全听方法的，没写才继承类的）——最适合 RBAC 路由权限。
> - `getAllAndMerge([handler, class])`：**合并语义**（把类和方法上的数组拼成一个大数组，要求同时满足）——适合“类级基础权限 + 方法级附加权限”叠加场景。

### 5.2 为什么 `@CurrentActor()` 比在 Body 里传 `requesterId` 安全 100 倍？

> **新术语解释**：**自定义参数装饰器（`createParamDecorator`）** —— NestJS 提供的工具函数，把“从 HTTP 请求对象中提取已认证身份（`req.authActor`）”的重复代码封装成 `@CurrentActor()` 参数装饰器，让 Controller 方法直接拿到强类型 `AuthActor`。

在 `L26` 阶段还没讲认证时，`CreateOrderSchema` 临时允许前端传 `requesterId`。但一旦进入企业级鉴权，**“我是谁”永远只能来自经过验签/网关认证的请求头上下文（`req.authActor`），绝不能听信客户端在 JSON Body 里自己填写的 `requesterId`**！
今天我们把 `requesterId` 从 `CreateOrderSchema`（带 `.strict()`）里彻底删除后：
- 员工 Alice 下单时只需传 `{ title, totalCents }`，服务端自动绑定 `requesterId = actor.id`；
- 如果有人试图在 Body 里偷塞 `requesterId: "emp_victim"` 嫁祸同事，会在进入 Service 前就被 `ZodValidationPipe` 直接以 `400` 拦下！

> **生产安全边界警示**：细心的同学可能会问：“既然 Body 里的 `requesterId` 不可信，那我们在 P4 测试里传的 `x-actor-id` 和 `x-actor-role` 请求头，难道客户端就不能伪造吗？”——**问得太对了！** 如果你的服务直接暴露在公网，**客户端直传的任意 HTTP Header 同样完全可以被伪造**。本课 P4 的 `AuthActorGuard` 读取 `x-actor-id` / `x-actor-role`，是为了**模拟上游 API 网关（或 `L23` 已实现的 JWT 验签中间件）在完成密码学签名校验后、向内网微服务透传的已认证身份上下文**。在真实生产部署中，公网入口必须先经 JWT 验签或可信网关（并剥离外部伪造的 `x-actor-*` 头），绝不可对公网请求裸信这两个自定义请求头。

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

现在我们将刚刚验证过的所有机制，完整落盘到企业级订单审批后端 `projects/p4-order-workflow-backend/` 中。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `prisma/schema.prisma` | 新增 `AuditOutcome` 枚举与不可篡改 `AuditLog` 数据表模型及复合索引 |
| `新增` | `src/auth/auth.types.ts` | 定义 4 种企业角色、5 项强类型权限码、`ROLE_PERMISSIONS` 矩阵与身份头清洗规则 |
| `新增` | `src/auth/auth.decorators.ts` | 实现 `@Public()`、`@RequirePermissions(...)` 与 `@CurrentActor()` 装饰器 |
| `新增` | `src/auth/auth-actor.guard.ts` | 第 1 道全局 `APP_GUARD`（401 身份识别与 `@Public()` 放行） |
| `新增` | `src/auth/permissions.guard.ts` | 第 2 道全局 `APP_GUARD`（`Reflector` RBAC 授权与 Deny-by-Default 403） |
| `新增` | `src/auth/auth.module.ts` | 认证与权限守卫模块 |
| `新增` | `src/audit/audit.types.ts` | 审计动作、结果、条目与哈希链验真类型定义 |
| `新增` | `src/audit/audit.repository.ts` | `AUDIT_LOG_REPOSITORY` Symbol Token 与 `Append-Only` SHA-256 哈希链内存仓储 |
| `新增` | `src/audit/audit.service.ts` | 审计落盘服务（自动脱敏 `password`/`token`/`secret` 等敏感键）与验真方法 |
| `新增` | `src/audit/audit.controller.ts` | 提供 `GET /api/audit-logs`（需 `audit:read`，仅 `ADMIN` 可访问） |
| `新增` | `src/audit/audit.module.ts` | 审计模块装配与导出 |
| `新增` | `src/orders/order-policy.ts` | 纯函数 ABAC 策略引擎（员工 BOLA 隔离、SoD 禁止自审、1 万元金额分层、409 状态约束） |
| `修改` | `src/orders/orders.schemas.ts` / `orders.types.ts` | 移除客户端可伪造的 `requesterId`、新增 `OrderDecisionSchema` 与审批记录字段 |
| `修改` | `src/orders/orders.service.ts` / `orders.controller.ts` / `orders.module.ts` | 接入 `@RequirePermissions()`、`@CurrentActor()`、ABAC 策略、审批/驳回接口与全链路审计留痕 |
| `修改` | `src/health/health.controller.ts` | 标注 `@Public()` 使健康探针免鉴权 |
| `修改` | `src/common/common.module.ts` / `src/app.module.ts` | 按序注册双 `APP_GUARD` 并挂载 `AuthModule` 与 `AuditModule` |
| `修改/新增` | `src/app.module.test.ts` / `src/rbac-audit.test.ts` / `README.md` | 适配管道测试并新增 4 条企业级 RBAC/ABAC/BOLA/审计哈希链端到端集成测试 |

### 关键实现解析

1. **双 `APP_GUARD` 严格按顺序注册**（`projects/p4-order-workflow-backend/src/common/common.module.ts`）：
```ts
@Module({
  providers: [
    { provide: APP_GUARD, useClass: AuthActorGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class CommonModule {}
```
> 只有把 `AuthActorGuard` 排在 `PermissionsGuard` 前面，匿名请求才会先拿到语义正确的 `401 Unauthorized`，而已登录但权限不足的请求才会进入第二道守卫拿到 `403 Forbidden`。

2. **BOLA 归属隔离与越权审计双保险**（`projects/p4-order-workflow-backend/src/orders/orders.service.ts`）：
- 当普通员工 Bob 试图调用 `GET /api/orders/ord_1` 偷看 Alice 的订单时，`canViewOrder(actor, found)` 返回 `false`；
- 服务端一方面写入一条 `action: "ORDER_VIEW_DENIED", outcome: "DENIED"` 的不可篡改审计日志，另一方面沿用 `L23` 安全基线统一抛 `404 NotFoundException`，避免攻击者通过区分 `403`/`404` 枚举出他人真实存在的订单 ID。

3. **不可篡改 `AuditLog` 数据库建模与接口级约束**（`prisma/schema.prisma` 与 `src/audit/audit.repository.ts`）：
- `AuditLogRepository` 接口只声明了 `append`、`findAll`、`findByResource`、`verifyChain`，**在 TypeScript 类型系统层面彻底消灭了业务代码调用 `update`/`delete` 修改审计记录的可能**；
- `AuditService.record()` 在写盘前先用 `SENSITIVE_KEY_PATTERN` 将任何包含 `password`/`secret`/`token`/`authorization`/`apiKey` 的字段替换为 `"[REDACTED]"`，杜绝审计日志反成泄密源。

### 项目级验收命令
在仓库根目录运行以下 3 条命令，全部退出码为 `0` 即验收通过：

```powershell
# 1. 校验包含新增 AuditLog 模型的 Prisma Schema
$env:DATABASE_URL="postgresql://order_dev:order_dev_only@127.0.0.1:5433/order_workflow_db?schema=public"
pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate

# 2. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck

# 3. 运行 3 套共 13 条自动化测试（env + 请求全管道 + RBAC/ABAC/审计哈希链）
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：运行时报错 `TypeError: Cannot read properties of undefined (reading 'getAllAndOverride')`
- **根因解析**：你的 Guard 构造函数写成了 `constructor(private readonly reflector: Reflector)`，而 `tsx` 和 `Vitest` 底层使用 `esbuild` 转译，默认不发射 `emitDecoratorMetadata` 元数据，导致 NestJS 容器不知道该把 `Reflector` 注入给第一个参数。
- **一步步修复法**：
  1. 从 `@nestjs/common` 导入 `Inject`；
  2. 将构造函数参数改为 `constructor(@Inject(Reflector) private readonly reflector: Reflector) {}`；
  3. 重新运行 `test` 即可立即通过。

### Q2：匿名用户访问 `/api/orders` 时，为什么返回了 `403 Forbidden` 而不是 `401 Unauthorized`？
- **根因解析**：`CommonModule` 的 `providers` 数组中，把 `PermissionsGuard` 排在了 `AuthActorGuard` 前面，导致还没校验身份头就先做了权限判断。
- **一步步修复法**：
  1. 打开 `src/common/common.module.ts`；
  2. 确保 `{ provide: APP_GUARD, useClass: AuthActorGuard }` 严格位于 `{ provide: APP_GUARD, useClass: PermissionsGuard }` 之前；
  3. 重跑集成测试验证匿名请求返回 `401`。

### Q3：加上全局 `APP_GUARD` 后，`/health` 健康检查接口突然全部报 `401` 怎么办？
- **根因解析**：全局默认拒绝（Deny-by-Default）生效了！所有未显式声明 `@Public()` 的路由都会被 `AuthActorGuard` 拦截。
- **一步步修复法**：
  1. 打开 `src/health/health.controller.ts`；
  2. 在 `getHealth()` 方法上贴上 `@Public()` 装饰器；
  3. 切记不要因为图省事把 `AuthActorGuard` 改成局部绑定，保持全局默认拒绝 + 极少数公开接口显式 `@Public()` 才是最安全的白名单模式。

### Q4：调用 `POST /api/orders` 时像上一课那样传了 `requesterId`，为什么报 `400` 校验失败？
- **根因解析**：本课为了根除客户端冒充他人下单的越权漏洞，已将 `requesterId` 从 `CreateOrderSchema` 中移除，且 Schema 开启了 `.strict()` 严格模式拒绝多余字段。
- **一步步修复法**：
  1. 请求头中携带合法的 `x-actor-id` 与 `x-actor-role`；
  2. 请求体只传 `{ "title": "...", "totalCents": 800000 }`，服务端会自动把 `requesterId` 绑定为当前登录用户 `actor.id`。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：公司采购系统里有以下两条需求：
- 需求 A：“普通员工不能访问 `/api/audit-logs` 审计日志页面。”
- 需求 B：“部门经理不能审批自己提交的订单，且单笔超过 1 万元的订单必须转交财务审批。”
请判断需求 A 和需求 B 分别更适合用 **RBAC** 还是 **ABAC** 实现？为什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：需求 A 适合 **RBAC**（在 `PermissionsGuard` 拦截）；需求 B 适合 **ABAC**（在纯函数策略引擎 + `OrdersService` 校验）。
- **原理解析**：需求 A 只关心“用户的角色是否拥有 `audit:read` 权限码”，不依赖具体哪一条数据记录，放在入口 Guard 粗粒度拦截最干净；需求 B 依赖具体订单实体的 `requesterId`、`totalCents`、`status` 属性，必须查出订单实体后由 ABAC 策略引擎动态裁决。

</details>

**题 2**：在 `PermissionsGuard` 中，`reflector.getAllAndOverride(KEY, [context.getHandler(), context.getClass()])` 与 `reflector.getAllAndMerge(...)` 有什么区别？为什么我们要求默认拒绝（Deny-by-Default）？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`getAllAndOverride` 取第一个非 `undefined` 的元数据（方法级覆盖类级）；`getAllAndMerge` 会把类和方法的数组合并（要求同时满足）。默认拒绝确保任何开发者漏贴装饰器时，路由默认返回 `403` 拦截而不是对外裸奔。
- **原理解析**：`OrdersController` 类级贴 `@RequirePermissions("order:read")`，而 `approveOrder` 方法贴 `@RequirePermissions("order:approve")`。用 `getAllAndOverride` 且 `getHandler()` 在前时，审批接口只需校验 `order:approve`，同时确保 `employee` 无法借类级 `order:read` 绕过审批门槛。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 `PermissionsGuard` 藏着 **3 处严重隐患**（1 处运行时崩溃、2 处安全漏洞），请指出位置与修复方法：

```ts
@Injectable()
export class BrokenPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[] | undefined>("perms", [
      context.getClass(),
      context.getHandler(),
    ]);
    if (!required) {
      return true;
    }
    return required.length > 0;
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. 构造函数漏写 `@Inject(Reflector)`，在 `tsx`/`Vitest` 下运行时 `this.reflector` 为 `undefined` 直接崩溃；
  2. `getAllAndOverride` 数组顺序写反（`getClass()` 在 `getHandler()` 前面），类级宽松权限会覆盖方法级严格权限；
  3. （额外安全漏洞）`if (!required) return true;` 违背默认拒绝原则，漏贴装饰器的路由会被直接放行，且最后 `return required.length > 0` 根本没比对当前用户的真实权限！
- **推荐修复写法**：
```ts
@Injectable()
export class FixedPermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<readonly Permission[] | undefined>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) {
      throw new ForbiddenException("默认拒绝：未声明权限");
    }
    const actor = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>().authActor;
    if (!actor) throw new ForbiddenException("缺少已认证身份");
    return required.every((perm) => ROLE_PERMISSIONS[actor.role].includes(perm));
  }
}
```

</details>

**题 4**：下面这段审批服务代码已经通过了 `@RequirePermissions("order:approve")` 守卫，但仍存在 **2 处高危业务/审计缺陷**，请指出：

```ts
approveOrder(actor: AuthActor, orderId: string): OrderEntity {
  const order = this.repo.findById(orderId);
  if (!order) throw new NotFoundException("订单不存在");
  const updated: OrderEntity = { ...order, status: "APPROVED", decidedBy: actor.id };
  this.repo.save(updated);
  console.log(`${actor.id} approved ${orderId}`);
  return updated;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **缺失 ABAC 策略校验**：既没检查 `order.status === "PENDING_APPROVAL"`（已驳回或已取消的订单会被强行改成已通过），也没检查 `actor.id !== order.requesterId`（经理可以自审），更没检查经理 1 万元金额上限；
  2. **缺失不可篡改审计日志**：仅用 `console.log` 打印一行无 `requestId`、无 `before/after` 快照、无防篡改哈希的文本日志，重启即丢失且无法合规追责。
- **推荐修复写法**：在落盘前调用 `evaluateOrderDecisionPolicy(actor, order)`，拒绝时记录 `DENIED` 审计并抛 `403/409`，通过后保存新状态并调用 `this.auditService.record(...)` 写入带 `requestId` 与 `beforeSnapshot`/`afterSnapshot` 的哈希链审计记录。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p4-order-workflow-backend` 中，运营团队希望管理员能按单笔订单精确回溯它的完整生命周期审计历史，请设计并写出新增接口 `GET /api/orders/:id/audit-logs` 的核心思路与控制器/服务代码片段（要求：仅限拥有 `audit:read` 权限的角色访问，路径参数 `id` 经 `OrderIdParamSchema` 校验，并返回该订单的审计列表）。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `AuditService` 中新增 `listByResource(resourceId: string): readonly AuditLogEntry[]`，底层调用 `this.repo.findByResource(resourceId)`；
  2. 在 `OrdersController`（类前缀已是 `@Controller("api/orders")`）中注入 `AuditService`，新增 `@Get(":id/audit-logs")` 路由，并显式标注 `@RequirePermissions("audit:read")`（方法级覆写类级的 `order:read`，实际注册路径即为 `GET /api/orders/:id/audit-logs`）；
  3. 路径参数使用 `@Param("id", new ZodValidationPipe(OrderIdParamSchema))` 严格校验格式。
- **参考实现**：
```ts
// 1. AuditService 新增方法
listByResource(resourceId: string): readonly AuditLogEntry[] {
  return this.repo.findByResource(resourceId);
}

// 2. 在 OrdersController（@Controller("api/orders")）中注入 AuditService 并新增子路由
@Get(":id/audit-logs")
@RequirePermissions("audit:read")
listOrderAuditLogs(
  @Param("id", new ZodValidationPipe(OrderIdParamSchema)) id: string,
): { readonly items: readonly AuditLogEntry[] } {
  return { items: this.auditService.listByResource(id) };
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **RBAC 管入口菜单，ABAC 管具体单据**：Guard 用权限码做粗粒度拦截，Service + 纯函数策略引擎用实体属性兜住 BOLA、职责分离（SoD）与金额阈值。
2. **默认拒绝 + 顺序不能反**：全局 `APP_GUARD` 永远先认证（`401`）后授权（`403`）；`Reflector.getAllAndOverride` 永远 `[getHandler(), getClass()]`；漏贴装饰器一律 `403`。
3. **永远不信客户端传来的身份字段**：申请人 `requesterId` 必须取自服务端 `@CurrentActor()`，配合 Zod `.strict()` 彻底堵死伪造。
4. **审计日志是不可篡改证据账本**：接口层禁 `update`/`delete`，写盘前脱敏敏感键，串联 `x-request-id` 与 `before`/`after` 快照，并用 SHA-256 哈希链让历史篡改无所遁形。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 基于角色的访问控制（`RBAC`） | “用户 → 角色 → 权限码”三层解耦授权模型，接口只认权限码不硬编码角色名 |
| 基于属性的访问控制（`ABAC`） | 结合主体、资源与操作属性（金额、申请人、状态）动态裁决的细粒度授权模型 |
| 默认拒绝原则（Deny-by-Default） | 安全门禁默认拦截所有未明确放行/声明权限的路由，宁可报错也不泄密 |
| 最小权限原则（`PoLP`） | 每个角色只授予完成本职工作所需的最小权限集合 |
| 职责分离（`SoD`） | 高风险业务的关键角色必须分离（如申请人与审批人不能是同一人）防内部舞弊 |
| 元数据反射器（`SetMetadata` / `Reflector`） | NestJS 给类/方法贴权限标签并在 Guard 运行时按优先级读取标签的官方机制 |
| 自定义参数装饰器（`createParamDecorator`） | 将从请求对象提取强类型当前操作人（`@CurrentActor()`）封装为参数装饰器 |
| 审计日志与只增不改（Audit Log / `Append-Only`） | 面向追责与合规的业务操作证据账本，只允许追加写入、严禁修改或删除 |
| 审计哈希链（Audit Hash Chain） | 每条审计记录串联上一条 `prevHash` 与本条内容计算 SHA-256 摘要，一改即断 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期 · 权限与审计安全审查）
- **推荐这样用 AI（绿灯行为）**：
  > “这是我的 RBAC 权限矩阵（贴出 `ROLE_PERMISSIONS`）与 ABAC 规则（经理 ≤ 1 万元、财务 > 1 万元、禁止自审、员工 BOLA 隔离）。请帮我生成覆盖全部 4 种角色 × 关键接口的 Vitest 参数化集成测试矩阵，重点测试边界金额 `1000000` 分与 `1000001` 分。”
  > “请扮演安全审计官审查我的 `PermissionsGuard` 与 `OrdersService`，重点排查：① 是否存在默认放行路径；② 是否漏掉了对象级 BOLA 归属校验；③ 审计快照是否可能意外泄露敏感凭证字段。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 不给权限矩阵和业务规则 Spec，直接让 AI“随便加个权限拦截”；
  - ❌ 放任 AI 在 Guard 里写出 `if (!required) return true;` 默认放行，或继续允许前端在 Body 里传 `requesterId`。

### 下节预告
今天我们的订单审批已经有了铜墙铁壁的权限与审计防线，但你有没有想过：**如果两位经理（或同一个人的两次手抖连点）在同一毫秒并发向同一笔待审批订单发起了审批请求，或者 20 个并发下单请求同时来抢最后 5 件库存，现在内存里的 `if (status === "PENDING_APPROVAL")` 还能防得住吗？** 下一课 **`L28`：数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制**，我们将正式接入 PostgreSQL 交互式事务，亲手复现并发超卖，并用乐观锁与悲观锁彻底解决高并发一致性难题！
