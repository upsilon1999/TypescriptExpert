# Step 1 单课深度分析文档：`L27` - 企业级权限模型（RBAC/ABAC）与全链路审计日志

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 4 - 中大型企业级后端架构实战——NestJS 深度` |
| **课号与目录** | `L27` / `lessons/phase-04-enterprise-nestjs/L27-rbac-abac-and-audit-logging/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p4-order-workflow-backend` |
| **前序依赖课程** | `L23`（认证 `AuthN` vs 授权 `AuthZ`、BOLA/IDOR 对象级归属校验）、`L25`（NestJS `@Module`、`Provider`、Symbol Token DI 与显式 `@Inject()`）、`L26`（NestJS 请求全管道、`Guard`/`ExecutionContext`、`APP_GUARD` 全局 DI 注册、`x-request-id` 与 RFC 7807 `ProblemDetailsFilter`） |
| **本课明确不讲（Scope Out）** | 1. **数据库事务与高并发防超卖/防并发重复审批锁机制**（留到 `L28` 专题深入，本课先完成单请求状态流转与权限/审计闭环）；<br/>2. **JWT 签发与 Refresh Token 轮换细节**（已在 `L23` 完整落地，本课 P4 采用网关/认证守卫解析已认证身份，聚焦授权模型与审计）；<br/>3. **多租户 SaaS 跨公司隔离与 `AsyncLocalStorage` 租户注入**（留到 `L34` 专题）；<br/>4. **Pino 生产级 JSON 日志采集与外置 SIEM 审计平台**（留到 `L31` 专题） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能向别人说清 **RBAC（基于角色的访问控制）** 与 **ABAC（基于属性的访问控制）** 的本质区别与分工边界，并说明为什么“只靠 `if (role === 'admin')`”在中大型审批系统里必然失控。
2. 能在 NestJS 中独立编写自定义 `@RequirePermissions()` / `@Public()` 元数据装饰器，并配合 `Reflector.getAllAndOverride()` 与双 `APP_GUARD`（先身份认证、后权限校验）实现**默认拒绝（Deny-by-Default）**的安全门禁。
3. 能将涉及订单实体属性的细粒度规则（员工仅看自己订单、禁止自己审批自己的单、经理审批 ≤ 1 万元、财务审批 > 1 万元）抽离为纯函数 ABAC 策略引擎，并堵住“信任客户端传 `requesterId`”的伪造漏洞。
4. 能设计并实现**只增不改（Append-Only）**且带有 **SHA-256 哈希链（Hash Chain）**防篡改校验的全链路业务审计日志，串联 `x-request-id`、`before`/`after` 状态快照与操作结果，并通过自动化集成测试验证 4 种角色的权限与审计闭环。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：RBAC 与 ABAC 协同建模<br/>用户→角色→权限（粗粒度）+ 属性规则（细粒度）"] --> K2["核心点 2：NestJS 声明式鉴权与默认拒绝<br/>SetMetadata + Reflector + 双 APP_GUARD 顺序"]
  K2 --> K3["核心点 3：ABAC 策略引擎与职责分离（SoD）<br/>金额阈值 / 归属隔离 / 禁止自审 / 禁信客户端身份"]
  K3 --> K4["核心点 4：不可篡改全链路审计日志<br/>Append-Only 表设计 + Before/After 快照 + SHA-256 哈希链"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | RBAC（用户-角色-权限-资源）与 ABAC（主体/资源/环境属性）的分工心智 | `L2 抽象模型` | 办公楼门禁卡（RBAC）+ 财务报销额度与本人回避规定（ABAC）生活类比 + Mermaid 对比图 | 否（融入 D01/D02 铺垫） |
| 2 | `SetMetadata`、`Reflector.getAllAndOverride()` 与全局 `APP_GUARD` 默认拒绝机制 | `L3 反直觉陷阱` | 门禁贴纸与扫描仪类比 + 顺序颠倒/默认放行双改错实验 | 是（`L27-D01`） |
| 3 | ABAC 业务属性策略引擎、职责分离（SoD 禁止自审）与防伪造身份 | `L3 反直觉陷阱` | 财务审批红线类比 + 注释掉禁止自审校验的改错实验 | 是（`L27-D02`） |
| 4 | 不可篡改 `Append-Only` 审计日志模型、`requestId` 串联与 SHA-256 哈希链防篡改 | `L3 反直觉陷阱` | 银行封存账本与连号防伪骑缝章类比 + 篡改历史金额后哈希链验真报错实验 | 是（`L27-D02`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把“角色（Role）”和“权限（Permission）”混为一谈，满代码写 `if (user.role === "MANAGER")`
- **错误直觉**：觉得公司里只有 4 种人（员工、经理、财务、管理员），在每个接口里直接写 `if (role === "MANAGER" || role === "FINANCE")` 最省事，没必要多一层“权限码（如 `order:approve`）”。
- **高频卡壳场景**：当老板突然新增一个“临时代理主管”或“只读审计员”角色时，不得不去翻找 30 个 Controller 文件逐个改 `if` 条件，漏改一处就造成线上越权事故。
- **生活化类比**：酒店房间不会直接把“张三/李四”的名字刻在门锁上，而是门锁只认“302 房门禁权限”，前台再把“302 权限”写进房卡发给对应客人。代码里接口只认“权限码（门锁）”，角色只是“打包好的一串权限（房卡模板）”。
- **类比边界提醒**：真实企业里，部分规则（如“经理能批 1 万以下、财务能批 1 万以上”）既涉及权限码，也涉及订单金额与审批人属性，不能强行拆成 `order:approve:10000` 这种无穷无尽的权限字符串，而应交给 ABAC 策略层处理。

### 盲区 2：以为“没贴 `@RequirePermissions()` 的接口就是安全/公开的”，或写反 `Reflector.getAllAndOverride` 的查找优先级
- **错误直觉**：写 `PermissionsGuard` 时顺手写出 `if (!requiredPermissions) return true;`（默认放行），认为“需要保护的接口我再贴装饰器就行”；或者把 `[context.getHandler(), context.getClass()]` 随手写成 `[context.getClass(), context.getHandler()]`。
- **高频卡壳场景**：新同事加了一个敏感导出接口忘了贴装饰器，测试时因为带了登录头居然直接成功了，直到上线被越权拖库；或者类上贴了 `@RequirePermissions("doc:read")`，方法上贴了 `@RequirePermissions("doc:approve")`，结果因为 `getClass()` 排在前面，普通员工竟然绕过了审批权限！
- **生活化类比**：高安全机房实行**“默认锁死（Deny-by-Default）”**——每扇门默认刷卡都进不去，只有明确贴了“公共大厅（`@Public()`）”告示牌的门才免刷卡；而方法级贴纸就像“机房内保险柜的额外密码”，必须优先于整层楼的普通门禁生效。
- **类比边界提醒**：`getAllAndOverride` 只取第一个非 `undefined` 的元数据（适合“方法覆写类”）；如果你的业务语义是“类和方法上的权限必须同时叠加满足”，则应改用 `Reflector.getAllAndMerge`。

### 盲区 3：试图把所有 ABAC 业务校验硬塞进 Guard，或者轻信前端在 Body 里传来的 `requesterId`
- **错误直觉**：觉得“既然 Guard 负责权限，那就把‘能不能看这笔订单’‘金额是不是超 1 万’全写进 Guard 里”；或者延续 `L26` 的 `CreateOrderSchema`，继续让前端在请求体里自己填 `requesterId: "emp_alice"`。
- **高频卡壳场景**：写 Guard 时发现还没进 Pipe 和 Service，既没有校验过的 DTO，还得在 Guard 里提前查一次数据库、进 Service 后又查一次数据库（双重查询且状态不同步）；更致命的是，员工 Bob 发请求时把 Body 里的 `requesterId` 改成 `"emp_alice"`，就能冒充 Alice 下单！
- **生活化类比**：大楼入口保安（Guard）只查你的工作证有没有“财务区通行权”（RBAC），不可能站在大门口翻开你的报销发票核对金额和签名；具体能不能报销、是不是本人回避，必须由财务窗口经办人（Service + ABAC 策略引擎）拿着已核验的身份证（`@CurrentActor()`）和真实单据逐条核对。
- **类比边界提醒**：在少量简单场景（如仅依赖路径参数且只查一次轻缓存）也可以用专用资源 Guard，但在中大型业务系统里，将 ABAC 策略抽成无框架依赖的纯函数放在领域/服务层，最易单元测试且能与数据库读写保持原子一致（为 `L28` 事务打下伏笔）。

### 盲区 4：把“审计日志（Audit Log）”当成普通的 `console.log` 或可修改的普通业务表
- **错误直觉**：觉得在 Service 里 `console.log("manager approved order 1")` 就叫审计日志了；或者把审计表像普通表一样提供 `update`/`delete` 方法，甚至把用户的密码/Token 整包打印进 `beforeJson`/`afterJson`。
- **高频卡壳场景**：财务对账发现一笔 50 万订单被莫名批准，查控制台滚动日志早已被覆盖；或者数据库里的审批记录被内部人员直接改了金额却无从查证；再或者审计日志没带 `x-request-id`，无法和接口报错日志关联排查。
- **生活化类比**：`console.log` 像收银员随手写的便利贴（风一吹就丢），而企业审计日志像**银行双人封存的连号骑缝账本**——只能往后追加新页（`Append-Only`），每一页都盖着包含“上一页指纹 + 本页内容”的防伪骑缝章（SHA-256 哈希链），谁偷偷撕掉或涂改中间一页，后面整本账的骑缝章立刻对不上！
- **类比边界提醒**：应用层的 SHA-256 哈希链能迅速发现数据库记录被事后篡改，但如果攻击者同时拿到了数据库写权限并重算整条链，仍需配合生产环境的只读权限账号、异地 WORM（一次写入多次读取）归档存储等基础设施共同防护。

---

## 5. 最小化独立 Demo 详细规划

> 严格控制单 Demo 核心代码 20–120 行、100% 离线确定性、零外部数据库依赖，且每个 Demo 配备 Vitest 自动化测试与实测 Break-It Lab。

### Demo 1：`demos/L27-D01-reflector-rbac-guard/`
- **包名**：`@ts-expert/demo-l27-d01-reflector-rbac-guard`
- **单一教学目标**：基于真实 `@nestjs/core` + `@nestjs/platform-fastify`，用最少代码演练 `SetMetadata` + `Reflector.getAllAndOverride()` + 双全局 `APP_GUARD`（认证 + 默认拒绝 RBAC 授权）与 `@Public()` 豁免机制。
- **剥离的噪音与预计规模**：剥离数据库、订单业务与审计日志，仅保留 1 个极简 `DocumentsController`（类级 `@RequirePermissions("doc:read")` + 方法级 `@RequirePermissions("doc:approve")` + 忘记贴权限的 `/docs/secret` 敏感接口 + `@Public()` 健康接口）和 3 个角色权限表，核心代码预计 ~110 行，另配 `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L27`
- **预期输出结构**：分 5 组 `app.inject()` 实测对照打印：
  1. `@Public()` 健康检查免认证 `200`；
  2. 匿名访问受保护接口返回 `401`；
  3. `employee` 访问读接口 `200`，访问审批接口被方法级元数据拦成 `403`；
  4. `manager` 访问审批接口 `200`；
  5. 未标注任何权限装饰器的敏感接口默认拒绝返回 `403`（证明 Deny-by-Default 生效）。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（反转 `Reflector` 优先级）**：
    - **实验动作**：把 `PermissionsGuard` 中 `getAllAndOverride([context.getHandler(), context.getClass()])` 的数组顺序改成 `[context.getClass(), context.getHandler()]`。
    - **预期触发**：运行 `start` / `test` 后，原本应被 `403` 拦截的 `employee` 调用 `POST /docs/approve` 居然返回 `200`，测试断言失败！
    - **教学领悟**：深刻记住 `getAllAndOverride` “谁排前面听谁的”，方法级更严格的权限必须排在类级之前。
  - **实验 2（破坏默认拒绝防线）**：
    - **实验动作**：把 `PermissionsGuard` 中 `if (!requiredPermissions || requiredPermissions.length === 0) return false;` 改成 `return true;`。
    - **预期触发**：运行 `start` / `test` 后，漏贴装饰器的 `GET /docs/unprotected-secret` 对普通员工直接返回 `200` 泄密，默认拒绝测试红灯报警！
    - **教学领悟**：切身体会企业安全第一铁律 **Deny-by-Default（默认拒绝）** 为什么能兜住人类粗心漏贴装饰器的致命失误。

### Demo 2：`demos/L27-D02-abac-policy-and-audit-hash-chain/`
- **包名**：`@ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain`
- **单一教学目标**：零框架纯 TypeScript + `node:crypto` 演练 ABAC 属性决策引擎（金额阈值、归属隔离、禁止自审 SoD）与 `Append-Only` SHA-256 哈希链审计日志的事后防篡改验真。
- **剥离的噪音与预计规模**：剥离 HTTP 与 NestJS 容器，聚焦纯函数 `evaluateOrderApproval()` 与 `AuditLedger`（`append` + `verifyChain`），核心代码预计 ~115 行，另配 `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L27`
- **预期输出结构**：分 `实验 1：ABAC 审批策略矩阵`（经理自审被拒、经理批 8000 元通过、经理批 15000 元超额被拒、财务批 15000 元通过）与 `实验 2：Append-Only 审计哈希链写入与防篡改验真`（正常 3 条链验真 `valid: true` → 模拟黑客篡改第 2 条历史记录金额 → 验真精准报出 `brokenAtIndex: 1`）。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（删除职责分离禁止自审守卫）**：
    - **实验动作**：注释掉 `evaluateOrderApproval` 中 `if (actor.id === order.requesterId)` 的拦截分支。
    - **预期触发**：运行 `start` / `test` 后，部门经理自己建的 8000 元采购单被自己秒批通过，单测立即报红。
    - **教学领悟**：理解为什么仅靠 RBAC（“经理有审批权”）无法阻止“自己审自己”，必须叠加 ABAC 实体属性校验。
  - **实验 2（篡改历史审计快照字段）**：
    - **实验动作**：在验真前把已落盘的第 2 条审计记录的 `afterSnapshot.totalCents` 偷偷改小（且不重算后续链）。
    - **预期触发**：`verifyChain()` 立刻返回 `valid: false` 并指明被篡改的精确索引与不匹配的哈希指纹。
    - **教学领悟**：直观建立“密码学哈希链如何让不可篡改账本具备自证清白能力”的底层工程直觉。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p4-order-workflow-backend/`
- **拟新增/修改文件清单**：
  - `[修改]` `prisma/schema.prisma` — 新增不可篡改 `AuditLog` 模型（记录 `requestId`/`actorId`/`actorRole`/`action`/`resourceType`/`resourceId`/`outcome`/`beforeJson`/`afterJson`/`prevHash`/`entryHash`/`createdAt` 及复合索引），并执行 `prisma validate` 校验。
  - `[新增]` `src/auth/auth.types.ts` — 定义 `Role`（`EMPLOYEE` / `MANAGER` / `FINANCE` / `ADMIN`）、`Permission` 强类型权限码、`ROLE_PERMISSIONS` 权限矩阵、`AuthActor` 及合法角色校验表。
  - `[新增]` `src/auth/auth.decorators.ts` — 实现 `@Public()`、`@RequirePermissions(...permissions)` 元数据装饰器与 `@CurrentActor()` 自定义参数装饰器。
  - `[新增]` `src/auth/auth-actor.guard.ts` — 全局第 1 道认证守卫：对 `@Public()` 放行，对其余路由严格校验身份请求头（`x-actor-id` / `x-actor-role` 模拟网关已验签透传上下文，含白名单清洗），缺失或非法角色一律抛 `401 UnauthorizedException`。
  - `[新增]` `src/auth/permissions.guard.ts` — 全局第 2 道 RBAC 守卫：使用 `Reflector.getAllAndOverride()` 读取方法/类级权限，实行 **Deny-by-Default**（未标注 `@Public()` 且未声明 `@RequirePermissions()` 一律 `403`），权限不足抛 `403 ForbiddenException`。
  - `[新增]` `src/auth/auth.module.ts` — 导出认证与权限相关依赖。
  - `[新增]` `src/audit/audit.types.ts` — 定义 `AuditAction`、`AuditOutcome`、`AuditLogEntry`、`AuditChainVerification` 与敏感字段脱敏契约。
  - `[新增]` `src/audit/audit.repository.ts` — 定义 `AUDIT_LOG_REPOSITORY` Symbol Token 与 `AuditLogRepository` 接口（**仅暴露 `append` / `findAll` / `findByResource`，刻意不提供 `update`/`delete`**）及内置 SHA-256 哈希链的 `InMemoryAuditLogRepository`。
  - `[新增]` `src/audit/audit.service.ts` — 封装审计日志写入（含敏感字段剥离、冻结快照）与哈希链完整性校验。
  - `[新增]` `src/audit/audit.controller.ts` — 提供 `GET /api/audit-logs`（需 `@RequirePermissions("audit:read")`，仅 `ADMIN` 可访问，返回审计列表与 `chainValid` 校验结果）。
  - `[新增]` `src/audit/audit.module.ts` — 装配 `AuditController`、`AuditService` 与 `AUDIT_LOG_REPOSITORY`。
  - `[新增]` `src/orders/order-policy.ts` — 纯函数 ABAC 策略引擎：`canViewOrder`（员工仅看自己订单，防 BOLA）、`evaluateApprovalPolicy`（禁止自审、经理审批 ≤ 10,000 元、财务审批 > 10,000 元、仅 `PENDING_APPROVAL` 可审批）。
  - `[修改]` `src/orders/orders.schemas.ts` — `CreateOrderSchema` 移除可被客户端伪造的 `requesterId`（改由服务端 `@CurrentActor()` 强制绑定）；新增 `OrderDecisionSchema`（`.strict()` 校验可选审批意见 `comment`）。
  - `[修改]` `src/orders/orders.types.ts` — 同步 `CreateOrderInput` 与新增 `OrderDecisionInput`、`OrderEntity` 审批人/审批意见/审批时间字段。
  - `[修改]` `src/orders/orders.service.ts` — 注入 `AuditService`，接入 ABAC 策略与全链路审计日志（创建订单、查看订单防 BOLA、审批通过、审批驳回，以及 ABAC 越权拒绝时的 `DENIED` 审计留痕）。
  - `[修改]` `src/orders/orders.controller.ts` — 为全量接口贴上 `@RequirePermissions(...)`、注入 `@CurrentActor()` 与请求 `requestId`，新增 `POST /api/orders/:id/approve` 与 `POST /api/orders/:id/reject`。
  - `[修改]` `src/orders/orders.module.ts` — 导入 `AuditModule`。
  - `[修改]` `src/health/health.controller.ts` — 标注 `@Public()` 使健康探针免鉴权。
  - `[修改]` `src/common/common.module.ts` 与 `src/app.module.ts` — 通过 `APP_GUARD` 按严格顺序注册 `AuthActorGuard` → `PermissionsGuard`，并引入 `AuthModule` 与 `AuditModule`。
  - `[修改/新增]` `src/app.module.test.ts` 与 `src/rbac-audit.test.ts` — 适配现有管道测试（携带合法认证头），并新增完整多角色 RBAC/ABAC/禁止自审/大额财务审批/BOLA 隔离/全链路审计哈希链端到端集成测试；同步更新 `projects/p4-order-workflow-backend/README.md`。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck`（退出码 `0`）
  - `pnpm --filter @ts-expert/p4-order-workflow-backend run test`（全部测试套全绿）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 基于角色的访问控制（`RBAC` / Role-Based Access Control） | 第 2.1 节 | 通过“用户 → 角色 → 权限码”三层解耦管理操作权限的模型，接口只认权限码不硬编码角色名 |
| 基于属性的访问控制（`ABAC` / Attribute-Based Access Control） | 第 2.2 节 | 根据主体、资源与环境属性（如订单金额、申请人、当前状态）动态计算是否放行的细粒度授权模型 |
| 默认拒绝原则（Deny-by-Default / Fail-Closed） | 第 3.1 节 | 安全门禁默认拦截所有未明确放行的请求，宁可因漏配报错也不因漏配泄密 |
| 最小权限原则（Principle of Least Privilege, `PoLP`） | 第 2.1 节 | 每个角色只授予完成本职工作所需的最小权限集合，绝不图省事全员发管理员权限 |
| 职责分离（Separation of Duties, `SoD`） | 第 4.1 节 | 关键高风险业务必须由不同人分担（如提交人与审批人不能是同一人），防止单人舞弊 |
| 元数据反射器（`SetMetadata` / `Reflector` / `getAllAndOverride`） | 第 3.1 节 | NestJS 给类或方法贴自定义标签（`SetMetadata`）并在 Guard 运行时按优先级读取标签（`Reflector`）的官方机制 |
| 自定义参数装饰器（`createParamDecorator`） | 第 5.2 节 | 把从请求对象提取当前登录用户（`@CurrentActor()`）的重复逻辑封装为 Controller 参数装饰器，保持接口干净强类型 |
| 审计日志与只增不改（Audit Log / `Append-Only`） | 第 4.2 节 | 面向合规与事后追责的业务操作证据账本，只允许追加写入、严禁修改或删除历史记录 |
| 审计哈希链（Audit Hash Chain / `prevHash` / `entryHash`） | 第 4.2 节 | 每条审计记录把上一条记录的哈希值与本条内容一起做 SHA-256 摘要，形成一改全断的防篡改链条 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：**RBAC + ABAC 双层防线协同架构图**（请求 → `RequestIdMiddleware` → `AuthActorGuard` 401 → `PermissionsGuard` RBAC 403 → `ZodValidationPipe` 400 → `OrdersService` + `OrderPolicy` ABAC 403/404 → `AuditService` 哈希链落盘）。
  2. `flowchart LR`：**Append-Only 审计日志 SHA-256 哈希链防篡改示意图**（`GENESIS` → Entry #1 → Entry #2 → Entry #3，直观标出修改 Entry #2 如何导致后续指纹连锁断裂）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 为什么我在 `PermissionsGuard` 里注入 `Reflector` 后运行时报 `TypeError: Cannot read properties of undefined (reading 'getAllAndOverride')`？（`tsx`/`Vitest` 下未显式加 `@Inject(Reflector)` 导致参数元数据缺失！）
  2. 为什么我注册了两个 `APP_GUARD`，结果没登录的请求先报了 `403 Forbidden` 而不是 `401 Unauthorized`？（`providers` 数组中把 `PermissionsGuard` 排在了 `AuthActorGuard` 前面！）
  3. 为什么 `/health` 加上全局 `APP_GUARD` 后突然全部返回 `401`？（全局默认拒绝生效了，必须给公开探针显式贴上 `@Public()` 装饰器！）
  4. 为什么 `POST /api/orders` 传了 `requesterId` 后反而报 `400` 多余字段错误？（`CreateOrderSchema` 启用 `.strict()` 且已安全移除 `requesterId`，申请人由服务端 `@CurrentActor()` 强制绑定，彻底杜绝冒充下单！）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：RBAC vs ABAC 分工边界；`getAllAndOverride` vs `getAllAndMerge` 与默认拒绝原则。
  - 排错/读代码题（2 题）：找出一段漏加 `@Inject(Reflector)` 且默认放行 `return true` 的 Guard 隐患；分析一段仅查 RBAC 未查 ABAC 归属与自审漏洞的审批接口。
  - 动手拓展题（1 题）：为 P4 增加“部门维度 ABAC 隔离（`department`）”或“审计日志按 `orderId` 查询接口 `GET /api/orders/:id/audit-logs`”的设计与关键代码。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - **绿灯**：把 RBAC 权限矩阵表和 ABAC 规则 Spec 贴给 AI，让 AI 生成覆盖全部角色×动作组合的 Vitest 参数化测试用例，并让 AI 对权限守卫和审计服务做对抗式安全 Review；
  - **红灯**：严禁让 AI 在不给权限矩阵的情况下自行决定“谁能审批什么”，更严禁放任 AI 把 `PermissionsGuard` 写成默认放行（`return true`）或把 `requesterId` 留在客户端 Body 里。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
