# Step 1 单课深度分析文档：`L33` - 复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM）

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` |
| **课号与目录** | `L33` / `lessons/phase-05-fullstack-monorepo/L33-lightweight-ddd-and-fsm/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p5-teamflow-saas` |
| **前序依赖课程** | `L06`（不可变数据与 `readonly`）、`L07`（可辨识联合与 `never` 穷尽检查）、`L08`（`Record`/`Partial` 工具类型）、`L11`（自定义业务错误与 Vitest 单测）、`L22`（RFC 7807 统一错误模型）、`L32`（`P5` Monorepo 与 `@ts-expert/p5-shared-contracts` 工单 6 态枚举） |
| **本课明确不讲（Scope Out）** | 1) 重量级 DDD 宗教式战术模式（事件溯源 Event Sourcing、CQRS 读写分离库、分布式 Saga）——中大型团队日常开发优先落地高性价比的**轻量 DDD**；<br/>2) 多租户 `tenantId` 隔离与 Prisma 持久化（留待 `L34` 专讲）；<br/>3) OpenAPI 自动生成前端 SDK（留待 `L35`）；<br/>4) HTTP 层并发版本号乐观锁 `If-Match`/幂等键与 SSE 实时看板推送（留待 `L36`，本课先在实体内部自增 `version` 做好铺垫）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用自己的话讲清**贫血模型**把 800 行 `if-else` 堆在 Service 里为何必然腐化，以及**轻量 DDD**（领域层 / 应用层 / 基础设施层 / 接口层）各自该放什么、不该放什么。
2. 能编写带私有状态与**不变量（Invariant）**校验的**充血领域实体（Rich Domain Entity）**，确保外部代码无法绕过业务方法篡改工单状态或制造非法字段组合（例如“已阻塞但无阻塞原因”）。
3. 能用 TypeScript 强类型**表驱动有限状态机（Table-Driven FSM）**实现 6 态研发工单流转，在编译期捕获漏配状态行、在运行期 `O(1)` 拒绝非法跳转，并同一份规则派生出前端合法操作按钮。
4. 能按 **Spec 驱动开发**流程，先手写状态转移矩阵与不变量规格表，再约束 AI 生成领域层代码与边界单元测试，并独立排查 AI 常见的“暴露可写字段”与“漏锁终态”缺陷。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：贫血模型灾难与轻量 DDD 四层边界"] --> K2["核心点 2：充血领域实体、值对象与不变量守护"]
  K2 --> K3["核心点 3：强类型表驱动有限状态机（FSM）"]
  K3 --> K4["核心点 4：领域事件与前后端共享状态拓扑（P5 落地）"]
  K4 --> K5["核心点 5：Spec 驱动 AI 实现领域层与防偷懒 Review"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 贫血模型（Anemic Model）与 800 行 Service `if-else` 腐化根因 + 轻量 DDD 四层边界 | `L2 抽象模型` | 生活类比（没有门禁的仓库 vs 银行柜台窗口）+ Mermaid 分层依赖图 | 是（合入 `D01`） |
| 2 | 充血领域实体（Rich Entity）、值对象（Value Object）与不变量（Invariant）保护 | `L3 反直觉陷阱` | 贫血 vs 充血对照代码 + `D01` 动手改错实验（强改只读/私有字段、传空白阻塞原因） | 是（`L33-D01`） |
| 3 | 表驱动有限状态机（FSM）：状态/事件/转移表/守卫条件 + TS 编译期穷尽检查 | `L3 反直觉陷阱` | `stateDiagram-v2` 6 态流转图 + 生活类比（地铁闸机线路图）+ `D02` 改错实验 | 是（`L33-D02`） |
| 4 | 领域事件（Domain Event）与共享状态拓扑派生前端合法操作按钮 | `L2 抽象模型` | 真实落地 `P5`（`shared-contracts` + `apps/api/src/domain` + `apps/web`）+ 自动化测试 | 否（直接落地 `P5`） |
| 5 | Spec 驱动 AI 编写状态机与领域层 Review 清单 | `L1 基础事实` | 标准状态流转 Spec 模板 + AI 常见偷懒反例对照 | 否（随正文与第 9 节落地） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“面向对象 / 领域实体”就是给每个字段写 `getXxx()` 和 `setXxx()`
- **错误直觉**：很多新手一听到“不要把数据裸奔，要封装成类”，就会习惯性把 `task.status` 改成 `private _status` 再顺手配一个 `public setStatus(s: TaskStatus)`——这本质上依然是**换了马甲的贫血模型**，任何人都能调用 `task.setStatus("done")` 跳过评审，甚至把 `status` 改成 `"blocked"` 却忘了填 `blockedReason`。
- **高频卡壳场景**：写完 `class TaskEntity` 后，发现还是要在 `TaskService` 里写一堆 `if (task.getStatus() === ...)` 判断，心里疑惑“搞这么复杂和普通对象有什么区别？”。
- **生活化类比**：银行账户绝不会给你提供一个“随便改余额”的输入框（`setBalance(999999)`），而是只暴露**有业务含义的受控窗口动作**——`deposit(amount)`（存款）和 `withdraw(amount)`（取款）。每次取款都在柜台内部自动校验“余额够不够、账户有没有冻结”，并同步打印流水凭证。
- **类比边界提醒**：银行实体通常还要和外部账务系统联动，但我们的**领域实体必须保持纯粹与零 I/O**——实体只负责校验自身内存里的业务规则并产出领域事件，绝不在实体方法里直接发 SQL 或调 HTTP。

### 盲区 2：以为 `if-else` 写状态流转更简单直观，不理解为何要用“转移表（Transition Table）”
- **错误直觉**：觉得“总共就 6 个状态，写几个 `if (status === 'todo' && next === 'in_progress')` 几分钟就写完了，建一张表多此一举”。
- **高频卡壳场景**：当业务要求新增一个“已阻塞（`blocked`）”或“重新打开（`REOPEN`）”动作时，开发者漏改了其中 1 个 Service 或前端按钮判断，结果线上出现“已归档的工单还能点开始开发”或“按钮灰了但接口居然放行”的幽灵 Bug。
- **生活化类比**：把地铁换乘规则写成 50 句散落的口头嘱咐（“如果你在 A 站且想去 B 站就坐 1 号线，如果在 C 站……”），一旦加个新站点绝对会漏改；而一张**地铁换乘表（矩阵）**把“当前站 × 动作 → 下一站”集中写在一处，漏填任何一行都会一眼发现，而且乘客（前端按钮）和检票机（后端校验）看的都是同一张表。
- **类比边界提醒**：纯静态转移表只能表达“当前状态 + 动作 → 目标状态”的结构规则；像“进入 `blocked` 时必须填写非空阻塞原因”这种依赖额外输入参数的业务校验，必须配合**守卫条件（Guard Condition）**一起完成。

### 盲区 3：分不清“DTO（传输对象）”与“领域实体（Domain Entity）”，甚至把数据库模型直接当实体返回给前端
- **错误直觉**：既然 `packages/shared-contracts` 里已经有 `TaskDto` 了，为什么后端 `apps/api` 还要多写一个 `TaskEntity` 类？直接把 `TaskDto` 放进数组改改字段不省事吗？
- **高频卡壳场景**：在 `TaskCatalogService` 中直接修改 `task.status = "done"`，忘记同步递增 `version`、忘记写 `completedAt`、也忘记清空旧的 `blockedReason`，导致同一个工单同时出现 `status: "done"` 且 `blockedReason: "等待接口联调"` 的精神分裂数据。
- **生活化类比**：**DTO 是快递打包盒（只负责安全过安检和跨网络运输，拆箱即用）**；**领域实体是车间里的精密装配台（带着防呆卡扣和质检规则，只允许按工序改变零件状态）**。生产完之后调用 `entity.toDto()` 打一份只读快照装箱寄给前端，但绝不允许前端快递单反过来直接拧动车间螺丝。
- **类比边界提醒**：对于极简单的纯展示字典或只读配置表，并不需要强行建充血实体，直接用 DTO 即可；轻量 DDD 强调**把充血实体用在状态复杂、不变量密集的核心业务**（如订单、工单、支付、审批）上。

### 盲区 4：担心“前端也判断按钮显隐、后端也判断状态流转”会违背单一真相源（SSOT）
- **错误直觉**：觉得 FSM 是后端专属概念，前端只能在界面里自己手写 `if (task.status === "todo" || task.status === "blocked") showStartButton`，结果后端改了流转规则，前端按钮却没同步。
- **高频卡壳场景**：前端显示了“提交评审”按钮，用户一点却收到后端 `409 Conflict` 报错，体验极差。
- **生活化类比**：餐厅菜单和后厨备料单共享同一份电子排班表——今天哪些菜可点，前台点餐屏直接从同一张表读取，而不是前台自己背一份、后厨自己背一份。
- **类比边界提醒**：前端读取共享的 `TASK_TRANSITION_TABLE` / `getAllowedTaskActions()` **仅用于提升用户体验（只展示合法操作按钮）**，**绝不能替代后端校验**——恶意客户端依然可能绕过前端直接伪造请求，因此后端 `TaskEntity` 必须始终执行完整的状态机与不变量检查。

---

## 5. 最小化独立 Demo 详细规划

> 本课 2 个 `L3` 高危核心概念均拆出零外部服务依赖、100% 确定性的独立 Demo（每个核心代码控制在 95–118 行，并配套 3 条 Vitest 单测）。

### Demo 1：`demos/L33-D01-anemic-vs-rich-domain/`
- **包名**：`@ts-expert/demo-l33-d01-anemic-vs-rich-domain`
- **单一教学目标**：通过同一张研发工单的对比，直击“贫血模型随意改字段制造精神分裂数据”与“充血领域实体通过私有状态 + 受控方法 + 不变量守护锁死业务底线”的本质差异。
- **剥离的噪音与预计规模**：剥离 HTTP、数据库、Monorepo 与框架装饰器；纯 TypeScript 约 110 行（含 `AnemicTask` 失控反例、`DomainError`、`NonEmptyReason` 值对象校验与 `RichTaskEntity` 充血实体），配 `src/index.test.ts` 3 条单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L33`
- **预期输出结构**：
  - `=== 实验 1：贫血模型（直接改属性）制造“精神分裂”数据 ===`（演示外部代码直接把 `status` 改为 `"blocked"` 却未填 `blockedReason`，又直接改成 `"done"` 却仍残留脏 `blockedReason` 且 `version` 未自增）
  - `=== 实验 2：充血领域实体（不变量守护 + 受控业务方法） ===`（演示合法 `startWork()` → `block("等待网关证书")` → `unblock()` → `complete()` 全程自动维护 `version`、`blockedReason` 与 `completedAt`，并展示拦截空白阻塞原因与未开发直接完工）
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 A（编译期护栏）**：在 `src/index.ts` 中尝试写一行 `richTask.status = "done";` 并运行 `pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run typecheck`。
  - **预期触发**：TypeScript 编译器立刻报 `TS2540`（`Cannot assign to 'status' because it is a read-only property.`），根本不让代码通过编译。
  - **实验动作 B（运行期不变量）**：把合法调用 `richTask.block("等待网关证书")` 临时改成 `richTask.block("   ")` 并运行 `start`。
  - **预期触发**：立刻触发 `DomainInvariantError`（阻塞原因不能为空），实体状态保持原样不污染。
  - **教学领悟**：真正的数据安全靠的是“把字段藏起来 + 只暴露校验不变量的业务动词”，而不是口头叮嘱同事别乱改属性。

### Demo 2：`demos/L33-D02-table-driven-fsm/`
- **包名**：`@ts-expert/demo-l33-d02-table-driven-fsm`
- **单一教学目标**：演示强类型表驱动有限状态机（Table-Driven FSM）如何利用 TypeScript `Record<State, Partial<Record<Action, State>>>` 在编译期捕获漏配状态行、在运行期 `O(1)` 拒绝非法跳转，并自动派生当前状态允许执行的动作清单。
- **剥离的噪音与预计规模**：剥离实体持久化与复杂业务字段，专注 6 态（`todo` / `in_progress` / `in_review` / `blocked` / `done` / `archived`）转移表、守卫条件、`transition()` 纯函数与 `getAllowedActions()` 派生函数；核心代码约 110 行，配 `src/index.test.ts` 3 条单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L33`
- **预期输出结构**：
  - `=== 实验 1：合法 6 态完整流转路径与自动派生可用动作 ===`（打印每一步的状态、可用动作列表及跳转后新状态）
  - `=== 实验 2：非法跳转与终态锁定拦截 ===`（演示 `todo + COMPLETE` 被拒、`archived + REOPEN` 被终态锁死、`in_progress + BLOCK` 缺少原因被守卫拒绝）
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作 A（编译期穷尽校验）**：在 `src/index.ts` 的 `TaskState` 联合类型中临时追加 `| "cancelled"`，但不修改 `TRANSITION_TABLE`，运行 `typecheck`。
  - **预期触发**：TypeScript 立刻报 `TS2741`（`Property 'cancelled' is missing in type ...`），精准指出转移表漏写了新状态的行。
  - **实验动作 B（运行期非法跳转）**：把初始状态工单的第一次动作临时改为 `"COMPLETE"` 并运行 `start`。
  - **预期触发**：转移表 `O(1)` 查表返回 `{ ok: false, errorCode: "ILLEGAL_TRANSITION" }`，明确列出当前状态允许的合法动作（`START_WORK`、`ARCHIVE`）。
  - **教学领悟**：表驱动 FSM 把“散落在几十个文件里的隐式 `if-else`”收拢为一张编译器可审计的单一真相源地图。

---

## 6. 实战项目增量规划（`projects/p5-teamflow-saas`）

- **目标项目**：`projects/p5-teamflow-saas/`
- **架构边界核查**：严格遵守 `projects/p5-teamflow-saas/AGENTS.md`——共享状态拓扑与契约放 `packages/shared-contracts`（纯 TS + Zod，零 Node/框架依赖），充血领域实体与应用服务放 `apps/api/src/domain/` 与 `apps/api/src/`，前端视图模型放 `apps/web/src/`，全部通过 `"workspace:*"` 单向依赖。
- **拟新增/修改文件清单**：
  - `[修改]` `packages/shared-contracts/src/error-codes.ts` — 新增 `ILLEGAL_TASK_TRANSITION`（`409`）与 `DOMAIN_INVARIANT_VIOLATION`（`422`）两个前后端共享错误码。
  - `[修改]` `packages/shared-contracts/src/task-contract.ts` — 新增 `TaskActionSchema`、`TransitionTaskInputSchema`、纯表驱动 `TASK_TRANSITION_TABLE`、`getAllowedTaskActions(status)` 与 `resolveNextTaskStatus(status, action)`；升级 `TaskDtoSchema` 增加 `blockedReason: string | null`、`completedAt: string | null`、`updatedAt: string`。
  - `[修改]` `packages/shared-contracts/src/index.ts` & `src/index.test.ts` — 导出新增契约与 FSM 拓扑工具，补充转移表穷尽性与终态 `archived` 空动作集单测。
  - `[新增]` `apps/api/src/domain/task-domain-error.ts` — 框架无关的领域错误类 `TaskDomainError`（明确区分非法状态跳转与不变量违例）。
  - `[新增]` `apps/api/src/domain/task-entity.ts` — 轻量 DDD 充血领域实体 `TaskEntity`（私有状态封装、`create()` 工厂方法、`transition(input, nowIso)` 表驱动流转 + 守卫校验 + 不变量维护 + `version` 自增 + `TaskDomainEvent` 事件记录、`toDto()` 只读快照导出）。
  - `[新增]` `apps/api/src/domain/task-entity.test.ts` — 领域实体专项单测（覆盖完整 6 态流转、阻塞/解除阻塞不变量、返工/重开回环、非法跳转与终态 `archived` 锁定、领域事件拉取清空）。
  - `[修改]` `apps/api/src/task-catalog.service.ts` & `apps/api/src/task-catalog.service.test.ts` — 升级为轻量 DDD 应用服务：内部持有 `Map<string, TaskEntity>`，新增 `transitionTask(taskId, rawInput, nowIso)` 与 `getTaskById(taskId)`，将 `TaskDomainError` 映射为标准 RFC 7807 `ProblemDetails`，并补充端到端应用层流转单测。
  - `[修改]` `apps/web/src/task-view-model.ts` & `apps/web/src/task-view-model.test.ts` — 补全 `ERROR_CODE_BANNERS` 新增 2 个错误码中文提示，新增穷尽 `TASK_ACTION_LABELS` 按钮标签表，升级 `toTaskCardViewModel` 直接调用共享 `getAllowedTaskActions(task.status)` 派生 `availableActions` 与 `blockedNotice`。
  - `[修改]` `projects/p5-teamflow-saas/README.md` — 更新目录树、L33 轻量 DDD + 6 态 FSM 架构图与验收说明。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5`（串联 `check:boundaries` + 3 个子包 `typecheck` + 3 个子包 Vitest 全部测试全绿，0 违规、0 失败）。

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已核对 `docs/glossary.md`（当前 414 项）：`L07` 讲过可辨识联合与 `never` 穷尽检查、`L20` 讲过分层、`L32` 讲过 Monorepo 与共享契约，以下 9 组 DDD 与 FSM 核心术语均为首次系统引入：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **领域驱动设计（轻量 DDD / Lightweight DDD）** | 第 3.1 节 | 先把核心业务规则与状态抽离成独立、不依赖框架和数据库的纯代码层，再让接口和存储围绕它协作的工程分层法 |
| **贫血模型（Anemic Domain Model）** | 第 3.1 节 | 只有数据字段、没有任何业务规则保护的“裸数据壳子”，导致校验和状态修改散落在各个 Service 的 `if-else` 中 |
| **充血领域模型（Rich Domain Model）** | 第 3.2 节 | 把数据和只允许修改它的业务行为打包在一起，外部不能乱改属性、只能通过受控业务动词推进状态的对象模型 |
| **领域实体（Domain Entity）** | 第 3.2 节 | 拥有唯一身份标识（如工单 `id`）、跨越生命周期持续演变状态，并亲自守护业务规则的核心领域对象 |
| **值对象（Value Object）** | 第 3.2 节 | 没有独立 ID、只看内容是否相等且一旦创建就不可变的小型强类型封装（如非空阻塞原因、金额、邮箱），用来替代散落的裸 `string`/`number` |
| **领域不变量（Domain Invariant）** | 第 3.2 节 | 在实体生命周期的任意时刻都必须恒成立的业务铁律（例如“状态为 `blocked` 时 `blockedReason` 绝不能为空”） |
| **有限状态机（Finite State Machine, FSM）** | 第 3.3 节 | 用有限个明确状态、触发动作和合法流转路径来描述对象全生命周期的数学模型，从根源杜绝非法状态跳转 |
| **表驱动转移表与守卫条件（Transition Table & Guard Condition）** | 第 3.3 节 | 用声明式查找表集中登记“当前状态 + 动作 → 下一状态”，再用守卫条件补充参数级前置校验的状态机工程写法 |
| **领域事件（Domain Event）** | 第 3.4 节 | 领域实体完成一次合法状态变更后记录下来的“过去式业务事实”（如 `TaskTransitioned`），供下游审计、通知或实时推送解耦消费 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张 Mermaid）**：
  1. `flowchart LR`：轻量 DDD 四层依赖指向图（Interface / Application / Infrastructure 全部向内依赖零 I/O 的 Domain 层，对应 `P5` 中 `packages/shared-contracts` 与 `apps/api/src/domain` 的真实映射）。
  2. `stateDiagram-v2`：TeamFlow 研发工单 6 态有限状态机全景流转图（清晰标出 `todo`、`in_progress`、`in_review`、`blocked`、`done`、`archived` 之间的 12 条合法有向边及守卫条件）。
- **高频报错 FAQ 预判（3 条）**：
  1. 新增状态或动作后，共享包或前端报 `TS2741: Property '...' is missing in type ...`（穷尽检查报错的正确修法，切忌用 `as` 强转糊弄）。
  2. `TaskEntity` 报错 `TS2540` 或 `TS2341`（试图在 Service/测试里直接修改只读/私有字段，应改走业务动作方法）。
  3. 状态机校验合法但 `transitionTask` 返回 `422 DOMAIN_INVARIANT_VIOLATION` 或 `409 ILLEGAL_TASK_TRANSITION` 的语义区分（为什么非法状态跳转是 `409 Conflict` 而参数不满足领域不变量是 `422`）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 辨别“给所有字段加 `get`/`set`”是否算充血模型；② 为什么前端复用共享转移表后，后端依然不能省去状态机校验。
  - 排错/读代码题（2 题）：① 找出一段看似优雅却存在“绕过不变量 + 忘记清理 `blockedReason` + 终态可被覆盖”的 Service 贫血代码；② 判断给定转移表与守卫在 `done -> REOPEN -> BLOCK` 链路下的最终状态与版本号。
  - 动手拓展题（1 题）：在 `P5` 中为研发工单新增一条业务规则（如给 `TaskEntity` 增加“只有处于 `todo` 或 `in_progress` 状态才允许改派 `reassign(newAssignee)`，且不可改派给同一人”的受控方法与单测）。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` Stage 3 企业实战期）：
  - **绿灯用法（Spec 驱动实践）**：先手写结构化《状态流转与不变量 Spec》（包含状态集、动作集、合法边矩阵、不变量、错误码与终态约束），再把 Spec + `projects/p5-teamflow-saas/AGENTS.md` 一起交给 AI 生成领域层代码与全路径边界单测。
  - **红灯禁令**：严禁只对 AI 说一句“帮我写个工单状态流转接口”就放任它往 Service 里塞 `if-else`；严禁接受 AI 在实体类里暴露 `public status` 可写字段、用 `as TaskStatus` 绕过类型检查，或漏掉终态 `archived` 锁定测试。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L33-D01`、`L33-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
