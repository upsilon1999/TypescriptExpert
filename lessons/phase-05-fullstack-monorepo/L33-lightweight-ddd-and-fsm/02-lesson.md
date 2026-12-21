# `L33`：复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM）

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L06](../../phase-01-ts-core/L06-functions-contracts-and-immutability/02-lesson.md)、[L07](../../phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)、[L08](../../phase-01-ts-core/L08-generics-constraints-and-utility-types/02-lesson.md)、[L22](../../phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)、[L32](../L32-pnpm-monorepo-and-shared-contracts/02-lesson.md) | **关联 Demo**：`demos/L33-D01-anemic-vs-rich-domain`、`demos/L33-D02-table-driven-fsm` | **关联项目**：`projects/p5-teamflow-saas`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话说清**贫血模型**把几百行 `if-else` 塞进 Service 为何必然失控，以及中大型团队务实采用的**轻量 DDD** 四层边界。
- [ ] 亲手编写带私有状态、**值对象**与**领域不变量**校验的**充血领域实体**，让外部代码在编译期和运行期都无法制造“精神分裂”数据。
- [ ] 用 TypeScript 强类型**表驱动有限状态机（FSM）**实现 6 态研发工单流转，编译期自动捕获漏配状态，运行期 `O(1)` 拦截非法跳转，并同一份转移表自动派生前端合法按钮。
- [ ] 掌握 **Spec 驱动开发**流程：先手写状态转移规格表与不变量清单，再驱动 AI 产出领域代码与全路径测试，并一眼抓出 AI 的常见偷懒漏洞。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认上一课 `P5` Monorepo 与环境正常：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries
```

看到 `✅ TeamFlow Monorepo 架构边界检查通过（共 3 个子包）` 即可开始本课。

> **如果你是第一次看到某个专业名词**：别慌！本课所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么 800 行 `if-else` 的 Service 是职场噩梦？

想象你接手了一个上线一年的研发协作平台（类似 TeamFlow），打开核心文件 `TaskService.ts`，映入眼帘的是 800 行层层嵌套的 `if-else`：

```ts
// 职场高频翻车现场：把所有状态判断和字段修改散落在 Service 里
if (input.status === "blocked") {
  task.status = "blocked";
  // 某位同事急着上线，忘了检查 input.blockedReason 是否为空！
}
if (input.status === "done" && task.status !== "archived") {
  task.status = "done";
  // 又忘了把之前残留的 task.blockedReason 清空，也没写 completedAt，也没递增 version！
}
```

三个月后，线上同时爆出 3 起匪夷所思的客诉：
1. 数据库里躺着一堆 `status: "done"` 却同时挂着 `blockedReason: "等待运维配证书"`、而且 `completedAt: null` 的**“精神分裂”工单**；
2. 已经归档（`archived`）的历史工单，被人通过某个角落里的批量修改接口直接改回了 `in_progress`；
3. 产品经理要求“待办工单必须先经过开发和评审才能标记完成”，你改了 `updateTask`，却漏掉了 `batchCloseTasks` 和前端卡片上的“一键完成”按钮。

为什么会这样？根本原因不是程序员粗心，而是架构上犯了两个致命错误：**数据对象本身没有任何自我保护能力**，以及**状态流转规则散落在无数个 `if-else` 里，没有一张唯一的“官方线路图”**。今天我们就用 **轻量 DDD + 充血领域实体 + 表驱动有限状态机（FSM）** 彻底根治这两大顽疾。

---

## 3. 核心概念精讲

### 3.1 为什么是“轻量 DDD”而不是重型 DDD 宗教？

> **新术语解释**：**领域驱动设计（轻量 DDD / Lightweight DDD）** —— 把最核心的业务规则和状态变化抽离成一层完全不依赖 HTTP 框架、不依赖数据库的纯代码（领域层），再让接口层、应用层和数据库围绕它协作的工程分层方法。

> **新术语解释**：**贫血模型（Anemic Domain Model）** —— 只有数据字段（如 `interface Task { status: string; ... }`），自身不包含任何业务校验和状态保护逻辑的“裸数据壳子”。

很多初学者一听说 DDD（Domain-Driven Design），就被网上满天飞的“聚合根、仓储工厂、CQRS 读写分离、事件溯源”吓退了。在中大型 TypeScript 企业团队的日常研发中，**绝不会为了炫技照搬全套重量级 DDD 仪式**，而是务实落地投入产出比最高的 **轻量 DDD 四层结构**：

```mermaid
flowchart LR
  UI["接口层 / 前端与控制器<br/>apps/web & HTTP Route"] --> APP["应用层（Application Service）<br/>校验入参、查仓储、调实体、映射 RFC 7807"]
  INFRA["基础设施层（Infrastructure）<br/>Prisma / Redis / 日志 / 队列"] --> DOMAIN["领域层（Domain Core · 零 I/O）<br/>充血实体 + 值对象 + 不变量 + 表驱动 FSM"]
  APP --> DOMAIN
  APP --> INFRA
```

你可以用**“银行网点”**来理解这四层分工：
- **接口层（大堂叫号机）**：接待客户请求，把 HTTP/表单格式整理好；
- **应用层（大堂经理）**：按流程编排——先验身份证（Zod 入参校验），再去金库把账户账本取出来（查仓储），交给柜台执行业务动作，最后把结果封装成统一回执（RFC 7807）；
- **领域层（核心柜台规则引擎）**：**绝不直接碰网络和数据库**，只死守核心业务规则（余额不能为负、冻结账户不能取款、状态不能乱跳）；
- **基础设施层（金库与快递）**：负责把最终状态落盘到 PostgreSQL 或发消息到队列。

> **类比边界提醒**：现实中银行柜台和金库往往连在一起，但在代码里我们刻意让**领域层保持 100% 纯内存、零 I/O**。这样做最大的好处是：测试最复杂的业务规则时，不需要启动数据库或 HTTP 服务器，几毫秒就能跑完几十条边界单测。

### 3.2 充血领域实体、值对象与领域不变量

> **新术语解释**：**充血领域模型（Rich Domain Model）** —— 把数据和只允许修改它的业务行为打包在同一个类里，外部不能直接改属性，只能通过有业务含义的受控方法推进状态。

> **新术语解释**：**领域实体（Domain Entity）** —— 拥有唯一身份标识（比如工单号 `TF-0001`）、会随着时间持续演变状态，并亲自守护业务规则的核心对象。

> **新术语解释**：**值对象（Value Object）** —— 没有独立 ID、只关心内部值是否合法且创建后不可变的小型封装（例如 `BlockedReason` 非空阻塞原因、邮箱、金额），用来把“裸 `string` 校验”固化成类型。

> **新术语解释**：**领域不变量（Domain Invariant）** —— 在实体生命周期的**任意时刻**都必须恒成立的业务铁律。例如：“只要工单处于 `blocked`，`blockedReason` 就必须非空；只要工单处于 `done`，`completedAt` 就必须非空”。

**最容易踩的假封装陷阱**：把 `public status` 改成 `private _status` 再配一个 `public setStatus(s: TaskStatus)`，这**不是**充血模型！它只是换了马甲的贫血模型。真正的充血实体像银行柜台窗口一样，只暴露**业务动词**（`startWork()`、`block(reason)`、`complete()`），绝不暴露 `setStatus()`。

同时分清 **DTO（Data Transfer Object）** 与 **领域实体** 的关系：
- **DTO 是快递打包盒**：只用于跨网络传输和前端展示，是静态只读快照；
- **领域实体是车间精密装配台**：带着防呆卡扣与质检员，只允许按合法工序改变状态；变更完成后调用 `entity.toDto()` 打一份只读快照发给前端。

> **类比边界提醒**：不是所有表都需要写充血实体！像“国家/地区字典表”“纯只读配置项”这种没有复杂状态流转的简单数据，直接用 DTO + CRUD 即可；把充血实体用在**状态多、不变量严、一旦出错后果严重**的核心业务（工单、订单、审批、账务）上，才是资深工程师的务实取舍。

### 3.3 强类型表驱动有限状态机（Table-Driven FSM）

> **新术语解释**：**有限状态机（Finite State Machine, FSM）** —— 用“有限个明确状态 + 有限个触发动作 + 合法流转路径”精确刻画业务对象一生的数学模型。

> **新术语解释**：**表驱动转移表与守卫条件（Transition Table & Guard Condition）** —— 把所有合法的“当前状态 + 动作 → 目标状态”集中登记在一张声明式查找表中（查表耗时 `O(1)`），再配合守卫条件（如“执行 `BLOCK` 必须携带非空原因”）完成参数级前置拦截。

如果把地铁换乘规则写成 50 句散落的 `if-else` 口头嘱咐，只要新增一个站点就必然漏改；而一张**地铁换乘表**把所有合法线路集中写在一处，漏写任何一行立刻暴露。

下面就是我们在 `TeamFlow` 中落地的 **6 态研发工单有限状态机**全景图：

```mermaid
stateDiagram-v2
  [*] --> todo
  todo --> in_progress: START_WORK
  todo --> archived: ARCHIVE

  in_progress --> in_review: SUBMIT_REVIEW
  in_progress --> blocked: BLOCK [需非空阻塞原因]
  in_progress --> archived: ARCHIVE

  in_review --> done: COMPLETE
  in_review --> in_progress: REQUEST_CHANGES
  in_review --> blocked: BLOCK [需非空阻塞原因]

  blocked --> in_progress: UNBLOCK
  blocked --> archived: ARCHIVE

  done --> in_progress: REOPEN
  done --> archived: ARCHIVE

  archived --> [*]
```

在 TypeScript 里，我们用一行类型签名就能让编译器替我们“监工”：

```ts
export const TASK_TRANSITION_TABLE: Readonly<
  Record<TaskStatus, Readonly<Partial<Record<TaskAction, TaskStatus>>>>
> = {
  todo: { START_WORK: "in_progress", ARCHIVE: "archived" },
  in_progress: { SUBMIT_REVIEW: "in_review", BLOCK: "blocked", ARCHIVE: "archived" },
  in_review: { COMPLETE: "done", REQUEST_CHANGES: "in_progress", BLOCK: "blocked" },
  blocked: { UNBLOCK: "in_progress", ARCHIVE: "archived" },
  done: { REOPEN: "in_progress", ARCHIVE: "archived" },
  archived: {}, // 终态：不允许任何出边
};
```

这段类型的精妙之处在于**两层嵌套**：
1. 外层 `Record<TaskStatus, ...>` 是**全量强制**的：只要联合类型 `TaskStatus` 新增一个状态，漏写对应行立刻触发编译报错 `TS2741`；
2. 内层 `Partial<Record<TaskAction, TaskStatus>>` 是**按需声明**的：每个状态只需登记它**允许**的动作，其余没写的动作查表时天然得到 `undefined`，即刻被判为非法跳转！

> **类比边界提醒**：把转移表放进前后端共享的 `packages/shared-contracts` 后，前端可以直接调用 `getAllowedTaskActions(status)` 渲染“当前状态合法的按钮”，彻底消除前端手抄 `if (status === ...)`。但切记：**前端隐藏按钮只是用户体验优化，绝不能替代后端校验**——恶意客户端随时可以直接发 HTTP 请求，因此后端 `TaskEntity` 必须始终执行完整状态机校验。

### 3.4 领域事件（Domain Event）：解耦后续副作用的桥梁

> **新术语解释**：**领域事件（Domain Event）** —— 领域实体完成一次合法状态流转后，在内存里记录下来的一条“过去式业务事实”（例如 `TaskTransitioned`，记录谁在何时把工单从 `in_review` 推进到了 `done`）。

为什么不在 `TaskEntity.transition()` 里直接发邮件、写审计表或推 SSE 实时消息？因为那样会把数据库和消息队列拖进领域层，破坏零 I/O 纯洁性。正确做法是：实体只负责往内部事件队列里追加一条不可变的 `TaskTransitionedEvent`：

```ts
{
  eventType: "TaskTransitioned",
  taskId: "TF-0001",
  workspaceSlug: "acme-eng",
  fromStatus: "in_review",
  toStatus: "done",
  action: "COMPLETE",
  actorName: "tech-lead",
  version: 7,
  occurredAt: "2026-12-21T13:00:00.000Z",
  reason: null,
}
```

再由外层应用服务调用 `entity.pullDomainEvents()` 统一拉取并交给下游（审计、通知、未来 `L36` 的 SSE 看板推送）。

---

## 4. 最小化独立 Demo 演练

> 为了剥离 Monorepo 与复杂业务干扰，我们用两个纯 TypeScript、零外部依赖的独立 Demo，分别把“充血不变量”和“表驱动 FSM”跑透、改坏再修好。

### 4.1 Demo 1：贫血模型脏状态 vs 充血领域实体与不变量守护

- **所在目录**：`demos/L33-D01-anemic-vs-rich-domain/`
- **本 Demo 只讲透一件事**：亲眼见证裸数据对象如何制造“已完工却挂着阻塞原因”的精神分裂数据，以及私有状态 + 值对象如何在编译期和运行期双杀非法状态。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run typecheck
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run test
pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：贫血模型（直接改属性）制造“精神分裂”数据 ===
贫血模型脏状态: {"id":"TF-1001","title":"接入支付回调验签","status":"done","blockedReason":"等待运维配证书","completedAt":null,"version":1}

=== 实验 2：充血领域实体（不变量守护 + 受控业务方法） ===
拦截空白阻塞原因: 阻塞原因至少需要 2 个非空字符
阻塞态快照: {"id":"TF-1002","title":"接入支付回调验签","status":"blocked","blockedReason":"等待网关证书","completedAt":null,"version":3}
完工态快照: {"id":"TF-1002","title":"接入支付回调验签","status":"done","blockedReason":null,"completedAt":"2026-12-21T10:00:00.000Z","version":5}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L33-D01-anemic-vs-rich-domain/src/index.ts`，重点看 3 个核心构件：

1. **值对象 `NonEmptyReason`（第 25–32 行）**：
   ```ts
   export class NonEmptyReason {
     private constructor(public readonly value: string) {}
     public static create(raw: string): NonEmptyReason {
       const trimmed = raw.trim();
       if (trimmed.length < 2) throw new DomainInvariantError("INVALID_REASON", "阻塞原因至少需要 2 个非空字符");
       return new NonEmptyReason(trimmed);
     }
   }
   ```
   把 `constructor` 设为 `private`，逼迫所有调用方只能走 `NonEmptyReason.create(...)`。只要你手里拿着一个 `NonEmptyReason` 实例，你就 **100% 确信它已经被裁剪且长度 `>= 2`**，不用在后续代码里反复写 `if (reason && reason.trim())`。

2. **充血实体 `RichTaskEntity`（第 44–93 行）**：
   - 底层字段 `_status`、`_blockedReason`、`_completedAt`、`_version` 全部用 `private` 锁死；
   - 对外只读暴露 `get status()` 和 `toSnapshot()`（并用 `Object.freeze` 冻结快照，防止调用方拿到快照后手贱修改）；
   - 每次调用 `startWork()`、`block(rawReason)`、`unblock()`、`complete(nowIso)` 时，先校验前置状态和值对象，全部通过后再**原子性地同步更新状态、清理旧字段并递增 `_version`**。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（编译期护栏）**：
1. 打开 `demos/L33-D01-anemic-vs-rich-domain/src/index.ts`，在 `runDemo()` 中第 `105` 行 `richTask.startWork();` 的下一行临时插入：
   ```ts
   richTask.status = "done";
   ```
2. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l33-d01-anemic-vs-rich-domain run typecheck
   ```
3. **你会看到的真实报错关键词**：
   ```text
   error TS2540: Cannot assign to 'status' because it is a read-only property.
   ```
4. **人话翻译与底层启示**：因为 `status` 只有 `get` 没有 `set`，TypeScript 在你保存代码的那一刻就把“绕过业务方法直接改状态”的企图扼杀在摇篮里。
5. **实验收尾**：删掉这行临时赋值，重新运行 `typecheck` 恢复全绿。

**实验 B（运行期不变量）**：
1. 把 `src/index.ts` 中 `richTask.block("等待网关证书");` 临时改为 `richTask.block("   ");`（不包在 `try/catch` 中），运行 `start`；
2. 观察到 `DomainInvariantError: 阻塞原因至少需要 2 个非空字符` 立刻中断流程，绝不允许脏数据写入实体；
3. 改回 `"等待网关证书"` 并重新运行 `start` 与 `test`。

---

### 4.2 Demo 2：强类型表驱动有限状态机（FSM）

- **所在目录**：`demos/L33-D02-table-driven-fsm/`
- **本 Demo 只讲透一件事**：体验 `TRANSITION_TABLE` 如何在编译期强制穷尽所有状态、在运行期 `O(1)` 拒绝非法跳转与终态复活，并自动派生合法动作列表。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run typecheck
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run test
pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run start
```

**预期输出：**

```text
=== 实验 1：合法 6 态完整流转路径与自动派生可用动作 ===
[todo] (可执行: START_WORK, ARCHIVE) --START_WORK--> [in_progress]
[in_progress] (可执行: SUBMIT_REVIEW, BLOCK, ARCHIVE) --BLOCK--> [blocked]
[blocked] (可执行: UNBLOCK, ARCHIVE) --UNBLOCK--> [in_progress]
[in_progress] (可执行: SUBMIT_REVIEW, BLOCK, ARCHIVE) --SUBMIT_REVIEW--> [in_review]
[in_review] (可执行: COMPLETE, REQUEST_CHANGES, BLOCK) --COMPLETE--> [done]
[done] (可执行: REOPEN, ARCHIVE) --ARCHIVE--> [archived]

=== 实验 2：非法跳转、守卫拦截与终态锁定 ===
1) todo 直接 COMPLETE: {"ok":false,"errorCode":"ILLEGAL_TRANSITION","message":"状态 \"todo\" 不允许执行动作 \"COMPLETE\"（允许动作: START_WORK, ARCHIVE）","allowedActions":["START_WORK","ARCHIVE"]}
2) in_progress 漏填原因 BLOCK: {"ok":false,"errorCode":"GUARD_REJECTED","message":"执行 BLOCK 动作必须提供至少 2 个非空字符的阻塞原因","allowedActions":["SUBMIT_REVIEW","BLOCK","ARCHIVE"]}
3) archived 终态强行 REOPEN: {"ok":false,"errorCode":"ILLEGAL_TRANSITION","message":"状态 \"archived\" 不允许执行动作 \"REOPEN\"（允许动作: 无/终态已锁定）","allowedActions":[]}
```

#### 第 2 步：逐段拆解核心代码（零跳步）
打开 `demos/L33-D02-table-driven-fsm/src/index.ts`：
- **第 13–22 行**：`TRANSITION_TABLE` 一览无余地定义了 6 个状态的所有出边，尤其注意 `archived: {}` 显式声明终态没有任何出边；
- **第 38–40 行**：`getAllowedActions(state)` 直接读取转移表当前行的键名，保证“界面上展示的合法按钮”和“后端真正放行的动作”永远 100% 同步；
- **第 43–70 行**：`transitionTaskState` 先查表 `TRANSITION_TABLE[current][action]`，若为 `undefined` 立刻返回 `ILLEGAL_TRANSITION`；查表通过后再跑守卫条件（检查 `BLOCK` 的 `reason` 长度），最后返回可辨识联合结果 `TransitionResult`。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（编译期穷尽状态行校验）**：
1. 打开 `demos/L33-D02-table-driven-fsm/src/index.ts` 第 `4` 行：
   ```ts
   export type TaskState = "todo" | "in_progress" | "in_review" | "blocked" | "done" | "archived";
   ```
2. 在末尾临时追加一个新状态 `| "cancelled"`，但故意不去改 `TRANSITION_TABLE`。
3. 执行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l33-d02-table-driven-fsm run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(13,14): error TS2741: Property 'cancelled' is missing in type '{ todo: ... }' but required in type 'Readonly<Record<TaskState, Readonly<Partial<Record<TaskAction, TaskState>>>>>'.
   ```
5. **人话翻译与底层启示**：每当业务需求新增状态，编译器会第一时间在转移表处亮红灯，绝不允许你“忘了给新状态配置出边和权限”。
6. **实验收尾**：删除 `| "cancelled"`，重跑 `typecheck` 确认恢复全绿。

**实验 B（运行期非法跳转）**：
1. 将 `src/index.ts` 第 `76` 行（`steps` 数组第一项）的 `{ action: "START_WORK" }` 临时改成 `{ action: "COMPLETE" }`，运行 `start`；
2. 观察到 `流转失败: 状态 "todo" 不允许执行动作 "COMPLETE"（允许动作: START_WORK, ARCHIVE）`，循环当场安全中止；
3. 改回 `{ action: "START_WORK" }`，重跑 `pnpm run verify:lesson -- L33` 确认两个 Demo 全部通过。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么编译期护栏 + 运行期护栏缺一不可？

| 防线维度 | 负责拦截什么问题 | 典型报错表现 | 单独使用的盲区 |
| :--- | :--- | :--- | :--- |
| **编译期护栏**（`private` / `readonly` / `Record<TaskStatus, ...>`） | 开发者或 AI 在代码里直接改只读属性、漏配新状态转移行、前端文案表漏译新动作 | `TS2540`、`TS2741`（保存代码 0.5 秒内暴露） | TypeScript 类型在编译成 JS 后会被擦除，拦不住客户端伪造的 HTTP JSON 请求 |
| **运行期护栏**（Zod `.strict()` + `resolveNextTaskStatus` + `BlockedReason.create`） | 外部用户发来非法动作、空白阻塞原因、跳过评审强行完工、终态复活 | HTTP `400` / `409` / `422`（RFC 7807 `ProblemDetails`） | 如果没有编译期约束，开发阶段漏写分支往往要等到测试甚至上线后才暴露 |

**资深工程师的架构直觉**：把**静态结构错误**（漏状态、漏文案、乱赋值）全部压死在编译期，把**动态输入与状态冲突**（非法跳转、空阻塞原因）全部交给运行期的表驱动 FSM + 充血实体不变量兜底，两者结合才是滴水不漏的企业级质量防线。

### 5.2 为什么非要把 `409 Conflict` 和 `422 Unprocessable Entity` 拆开？

在 `P5` 中，同样是流转失败，我们明确区分了 3 种 HTTP 语义：
- **`400 Bad Request`（`TEAMFLOW_VALIDATION_FAILED`）**：请求体格式本身就错（比如 `action` 传了 `"FLY_TO_MOON"` 或塞了契约外字段），在应用层 Zod 边界就被直接打回，根本见不到领域实体；
- **`409 Conflict`（`TEAMFLOW_ILLEGAL_TASK_TRANSITION`）**：请求格式完全合法，但**与工单当前所处状态冲突**（例如工单已经 `archived`，或者还在 `todo` 却点了 `COMPLETE`），前端可提示用户刷新看板；
- **`422 Unprocessable Entity`（`TEAMFLOW_DOMAIN_INVARIANT_VIOLATION`）**：当前状态确实允许这个动作（比如 `in_progress` 允许 `BLOCK`），但**业务参数不满足领域不变量**（例如 `reason` 是纯空格），前端可直接聚焦到原因输入框引导用户补填。

---

## 6. 实战项目集成（`projects/p5-teamflow-saas/`）

现在我们把这套轻量 DDD + 表驱动 FSM 正式落地到旗舰全栈项目 `projects/p5-teamflow-saas`，并且严格遵守上一课定下的 `AGENTS.md` Monorepo 架构边界！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/error-codes.ts` | 新增共享错误码 `ILLEGAL_TASK_TRANSITION` 与 `DOMAIN_INVARIANT_VIOLATION` |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/task-contract.ts` | 新增 `TaskActionSchema`、`TransitionTaskInputSchema`、共享 6 态 `TASK_TRANSITION_TABLE`、`getAllowedTaskActions`、`resolveNextTaskStatus`，升级 `TaskDtoSchema` 含 `blockedReason`/`completedAt`/`updatedAt` |
| `修改` | `projects/p5-teamflow-saas/packages/shared-contracts/src/index.ts` & `src/index.test.ts` | 导出新增契约与状态机工具，补充 6 态转移表穷尽性与终态锁死单测 |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/domain/task-domain-error.ts` | 框架无关领域错误类 `TaskDomainError`（明确区分 `409` 与 `422`） |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/domain/task-entity.ts` | 充血领域实体 `TaskEntity` + `BlockedReason` 值对象 + `TaskTransitionedEvent` 领域事件 |
| `新增` | `projects/p5-teamflow-saas/apps/api/src/domain/task-entity.test.ts` | 3 套完整领域单测（9 步 6 态全路径流转、`422` 不变量原子回滚、`409` 非法跳转与终态锁死） |
| `修改` | `projects/p5-teamflow-saas/apps/api/src/task-catalog.service.ts` & `.test.ts` | 重构为轻量 DDD 应用服务：持有 `Map<string, TaskEntity>`，新增 `transitionTask()` 与 `getTaskById()`，统一映射 `404`/`409`/`422` RFC 7807 错误 |
| `修改` | `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts` & `.test.ts` | 补全 2 个新错误码横幅文案、新增穷尽 `TASK_ACTION_LABELS`，通过 `getAllowedTaskActions(task.status)` 自动派生前端卡片 `availableActions` 与 `blockedNotice` |
| `修改` | `projects/p5-teamflow-saas/README.md` | 同步 L33 目录树与轻量 DDD 分层说明 |

### 关键设计亮点解析

#### 1. 领域实体 `TaskEntity.transition()` 的“先校验、后原子提交”原则
打开 `projects/p5-teamflow-saas/apps/api/src/domain/task-entity.ts`：

```ts
public transition(input: TransitionTaskInput, nowIso: string): TaskTransitionedEvent {
  const nextStatus = resolveNextTaskStatus(this._status, input.action);
  if (nextStatus === undefined) {
    const allowed = this.getAllowedActions();
    throw new TaskDomainError(
      TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
      409,
      "非法工单状态流转",
      `工单 ${this.id} 当前处于 "${this._status}"，不允许执行 "${input.action}"（允许动作: ${allowed.join(", ") || "无/已归档终态"}）`,
    );
  }

  // 守卫条件与不变量更新（全部在校验通过后再原子提交）
  let nextBlockedReason: BlockedReason | null = null;
  if (input.action === "BLOCK") {
    nextBlockedReason = BlockedReason.create(input.reason);
  }

  let nextCompletedAt = this._completedAt;
  if (nextStatus === "done") {
    nextCompletedAt = nowIso;
  } else if (input.action === "REOPEN") {
    nextCompletedAt = null;
  }

  const fromStatus = this._status;
  this._status = nextStatus;
  this._blockedReason = nextBlockedReason;
  this._completedAt = nextCompletedAt;
  this._version += 1;
  this._updatedAt = nowIso;

  const event: TaskTransitionedEvent = Object.freeze({
    eventType: "TaskTransitioned",
    taskId: this.id,
    workspaceSlug: this.workspaceSlug,
    fromStatus,
    toStatus: nextStatus,
    action: input.action,
    actorName: input.actorName ?? this.assigneeName,
    version: this._version,
    occurredAt: nowIso,
    reason: nextBlockedReason?.value ?? null,
  });
  this._domainEvents.push(event);
  return event;
}
```

注意这个极易忽略的工程细节：我们先算出 `nextBlockedReason` 和 `nextCompletedAt`，**绝不在 `BlockedReason.create(input.reason)` 可能抛错之前去改 `this._status` 或 `this._version`**。这样一旦守卫失败抛错，内存中的实体依然保持 100% 干净的原状，不会留下半成品脏状态！

#### 2. 前端 `apps/web` 零 `if-else` 自动派生操作按钮
打开 `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts`：

```ts
export function toTaskCardViewModel(task: TaskDto): TaskCardViewModel {
  return {
    id: task.id,
    heading: `[${task.id}] ${task.title}`,
    statusLabel: TASK_STATUS_LABELS[task.status],
    priorityLabel: TASK_PRIORITY_LABELS[task.priority],
    assigneeDisplay: `@${task.assigneeName}`,
    versionTag: `v${task.version}`,
    blockedNotice: task.blockedReason !== null ? `阻塞原因：${task.blockedReason}` : null,
    availableActions: getAllowedTaskActions(task.status).map((action) => ({
      action,
      label: TASK_ACTION_LABELS[action],
    })),
  };
}
```

结合 `L32` 的 Monorepo 共享契约机制，你现在拥有了惊人的全栈工程威力：
- 当 `packages/shared-contracts` 新增了 `ILLEGAL_TASK_TRANSITION` 与 `DOMAIN_INVARIANT_VIOLATION` 两个错误码时，`apps/web` 的 `ERROR_CODE_BANNERS` 如果没补齐文案，编译会立刻报错提醒；
- 前端卡片上该显示“确认完成 / 打回修改 / 标记阻塞”还是空列表（`archived` 终态），直接从共享 `TASK_TRANSITION_TABLE` 派生，彻底消灭前后端状态逻辑分叉！

### 项目级验收命令

在仓库根目录执行一键验收命令：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

预期结果：
1. `check:boundaries` 输出 `✅ TeamFlow Monorepo 架构边界检查通过（共 3 个子包）`（证明 `shared-contracts` 依然零框架/零 Node 依赖，无跨包翻墙与循环依赖）；
2. `packages/shared-contracts`、`apps/api`、`apps/web` 三个包的 `typecheck` 全部 0 报错；
3. 4 套共 **15 条** Vitest 单元测试（`shared-contracts` 5 条 + `api` 领域实体 3 条 & 应用服务 4 条 + `web` 视图模型 3 条）100% 全绿。

---

## 7. 高频报错与踩坑 FAQ

### Q1：我在 `TaskStatusSchema` 或 `TaskActionSchema` 加了新枚举值，为什么 `TASK_TRANSITION_TABLE` 或前端报 `TS2741`？
- **根因解析**：这是我们刻意设置的**编译期穷尽防线**在生效。`Record<TaskStatus, ...>` 和 `Record<TaskAction, string>` 强制要求每一个状态都在转移表里有一行定义、每一个动作都在前端文案表里有一个中文标签。
- **一步步修复法**：
  1. 顺着报错行号打开对应文件（通常是 `task-contract.ts` 或 `apps/web/src/task-view-model.ts`）；
  2. 为新状态补齐转移表配置，为新动作补齐中文文案；
  3. **严禁**为了图快写 `as Record<TaskStatus, ...>` 强行压制编译器报错，否则穷尽保护将形同虚设。

### Q2：在 Service 或测试里写 `entity.status = "done"` 报 `TS2540` 或访问 `_status` 报 `TS2341`
- **根因解析**：`TaskEntity` 把内部状态字段设为 `private`、对外仅提供只读 `getter`，目的就是禁止任何外部代码绕过状态机和领域不变量直接篡改数据。
- **一步步修复法**：
  1. 在业务代码里一律调用 `entity.transition({ action: ... }, nowIso)`；
  2. 在单元测试里构造特定前置状态时，按真实业务动作一步步推进（例如先 `START_WORK` 再 `SUBMIT_REVIEW`），这样顺带还能验证整条流转链路的健壮性。

### Q3：同样是 `transitionTask` 失败，什么时候该返回 `409`，什么时候该返回 `422`？
- **根因解析**：
  - `409 Conflict`（`TEAMFLOW_ILLEGAL_TASK_TRANSITION`）表示**动作与工单当前状态冲突**（例如 `todo` 直接 `COMPLETE` 或 `archived` 终态再次操作），用户重试同样参数也绝不可能成功，必须先刷新最新状态；
  - `422 Unprocessable Entity`（`TEAMFLOW_DOMAIN_INVARIANT_VIOLATION`）表示**当前状态允许该动作，但业务参数不满足不变量**（例如 `BLOCK` 时填了纯空格原因），用户修改输入内容后重新提交即可成功。
- **一步步修复法**：检查 `TaskDomainError` 构造时的 `code` 与 `httpStatus` 映射，确保前端能根据不同错误码给出精准引导（刷新页面 vs 提示补填原因）。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：为了遵循“面向对象封装”，一位同事把 `Task` 改成了下面这样，请问这算不算**充血领域模型**？为什么？

```ts
export class Task {
  private _status: TaskStatus = "todo";
  public getStatus(): TaskStatus { return this._status; }
  public setStatus(next: TaskStatus): void { this._status = next; }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**不算**，这依然是换了马甲的**贫血模型**。
- **原理解析**：`setStatus(next)` 允许任何外部调用者把状态直接改成 `"done"` 或 `"blocked"`，完全没有检查状态转移是否合法，也没有守护 `blockedReason`、`completedAt` 和 `version` 等不变量。真正的充血实体只暴露带规则校验的业务动词（如 `transition()`、`block(reason)`），绝不暴露裸 `setStatus()`。

</details>

**题 2**：既然前端 `apps/web` 已经通过共享包里的 `getAllowedTaskActions(task.status)` 隐藏了所有不合法的按钮，后端 `apps/api` 是否可以省去状态机校验以提升性能？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**绝对不可以！**
- **原理解析**：前端 UI 按钮隐藏仅用于提升正常用户的交互体验，防不住任何绕过界面直接发请求的情况（如用 `curl`、Postman、恶意脚本，或是两个浏览器标签页同时打开同一张旧卡片导致的并发过时操作）。后端领域实体始终是业务规则的最终权威防线。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 在缺乏 Spec 约束时生成的工单流转方法，请找出其中 **3 处严重领域建模缺陷**：

```ts
public blockTask(task: TaskDto, reason?: string): TaskDto {
  task.status = "blocked";
  task.blockedReason = reason ?? null;
  return task;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. **未校验前置状态（可能破坏终态）**：没有查转移表，哪怕工单已经是 `"archived"` 或 `"todo"` 也会被强行改成 `"blocked"`；
  2. **破坏领域不变量**：允许 `reason` 为 `undefined` 或纯空格并写入 `blockedReason: null`，制造出“已阻塞却无原因”的非法数据；
  3. **原地篡改且漏维护元数据**：直接修改传入的 `TaskDto`（破坏不可变快照约定），既没有递增 `version`，也没有更新 `updatedAt` 和记录领域事件。
- **推荐修复写法**：将逻辑收拢到充血实体 `TaskEntity.transition({ action: "BLOCK", reason }, nowIso)` 中，先查 `resolveNextTaskStatus` 校验合法性，再通过 `BlockedReason.create(reason)` 校验非空不变量，最后原子更新状态、版本号、更新时间并产出领域事件。

</details>

**题 4**：按本课 `P5` 的 `TASK_TRANSITION_TABLE`，一个刚创建（`version: 1`，`status: "todo"`）的工单依次执行以下 5 个动作：
`START_WORK` → `SUBMIT_REVIEW` → `COMPLETE` → `REOPEN` → `BLOCK`（`reason: "依赖重构"`）。
请问最终它的 `status`、`completedAt`、`blockedReason` 和 `version` 分别是多少？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - `status`：`"blocked"`
  - `completedAt`：`null`（`COMPLETE` 时曾写入时间戳，但 `REOPEN` 重开时按不变量清零）
  - `blockedReason`：`"依赖重构"`
  - `version`：`6`（初始为 `1`，经过 5 次合法状态流转每次 `+1`）
- **原理解析**：`todo` -(1)-> `in_progress` -(2)-> `in_review` -(3)-> `done` -(4)-> `in_progress` -(5)-> `blocked`。每一步都在转移表中合法且满足不变量。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请为 `projects/p5-teamflow-saas/apps/api/src/domain/task-entity.ts` 中的 `TaskEntity` 新增一个受控业务方法 `reassign(newAssigneeName: string, nowIso: string)`（改派负责人），满足以下不变量规格：
1. 仅当工单处于 `"todo"` 或 `"in_progress"` 状态时允许改派；其他状态（含 `"archived"`）抛出 `TaskDomainError`（`409`，`TEAMFLOW_ILLEGAL_TASK_TRANSITION`）；
2. `newAssigneeName` 裁剪后长度必须在 `1–60` 之间，且不能与当前负责人相同；否则抛出 `TaskDomainError`（`422`，`TEAMFLOW_DOMAIN_INVARIANT_VIOLATION`）；
3. 改派成功后更新负责人、递增 `version` 并更新 `updatedAt`，编写对应的单元测试并确保 `verify:p5` 全绿。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 把 `TaskEntity` 中的 `assigneeName` 从 `public readonly` 改为 `private _assigneeName`，并提供同名只读 `get assigneeName()`（兼容 `toDto()` 与领域事件读取，同时堵死外部直接赋值）；
  2. 在 `reassign()` 中先检查状态白名单（`todo` / `in_progress`），再校验 `trimmed` 长度与是否重复改派给自己；
  3. 全部校验通过后再原子更新 `_assigneeName`、`_version += 1`、`_updatedAt = nowIso`。
- **参考实现片段**：
```ts
public reassign(newAssigneeName: string, nowIso: string): void {
  if (this._status !== "todo" && this._status !== "in_progress") {
    throw new TaskDomainError(
      TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION,
      409,
      "当前状态不允许改派负责人",
      `工单 ${this.id} 处于 "${this._status}"，仅待办或进行中状态支持改派`,
    );
  }
  const trimmed = newAssigneeName.trim();
  if (trimmed.length < 1 || trimmed.length > 60) {
    throw new TaskDomainError(
      TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
      422,
      "负责人名称不合法",
      "负责人名称裁剪后长度须在 1 到 60 个字符之间",
    );
  }
  if (trimmed === this._assigneeName) {
    throw new TaskDomainError(
      TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION,
      422,
      "无需重复改派",
      `工单 ${this.id} 当前负责人已是 "${trimmed}"`,
    );
  }
  this._assigneeName = trimmed;
  this._version += 1;
  this._updatedAt = nowIso;
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **务实落地轻量 DDD**：别把几百行 `if-else` 堆在 Service 里，也别盲目照搬重型 DDD 仪式；把核心规则收进零 I/O 的领域层性价比最高。
2. **充血实体拒绝裸 Setter**：用 `private` 锁死内部状态，用值对象和受控业务动词死守不变量，改完后通过 `toDto()` 导出只读快照。
3. **表驱动 FSM 是唯一线路图**：`Record<TaskStatus, Partial<Record<TaskAction, TaskStatus>>>` 让你编译期防漏状态、运行期 `O(1)` 拦截非法跳转，还能自动派生前端合法操作按钮。
4. **校验先行、原子提交**：在实体方法里先完成查表和全部守卫校验，全部通过后再改内部状态、自增 `version` 并追加领域事件。
5. **用 `409` 与 `422` 精准对话前端**：状态冲突返 `409`，不变量参数不满足返 `422`，入参格式错在应用层 Zod 边界直接返 `400`。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **轻量 DDD（Lightweight DDD）** | 把核心业务规则抽离成零框架、零 I/O 的纯领域层，务实分层不搞形式主义 |
| **贫血模型（Anemic Domain Model）** | 只有数据字段没有规则保护的裸数据壳子，极易引发 Service 里的 `if-else` 灾难 |
| **充血领域模型（Rich Domain Model）** | 数据和受控业务行为打包一体，只暴露业务动词、拒绝外部随意涂改字段 |
| **领域实体（Domain Entity）** | 拥有唯一 ID、跨越生命周期持续演变状态并亲自守护业务铁律的核心对象 |
| **值对象（Value Object）** | 无独立 ID、不可变且自带合法性校验的小型值封装（如非空阻塞原因 `BlockedReason`） |
| **领域不变量（Domain Invariant）** | 实体生命周期内任何时刻都必须恒成立的业务底线（如阻塞态必有非空原因） |
| **有限状态机（FSM）** | 用有限状态、触发动作和合法有向边精确刻画对象生命周期的模型 |
| **转移表与守卫条件** | 集中声明“状态 × 动作 → 下一状态”的查找表 + 额外参数级前置校验条件 |
| **领域事件（Domain Event）** | 实体状态合法变更后记录的“过去式业务事实”，用于解耦审计、通知与实时推送 |

### 本课 AI 辅助学习/开发守则（企业实战期 Stage 3 · Spec 驱动实践）
- **推荐这样用 AI（绿灯：先写 Spec，再让 AI 在类型与测试护栏内实现）**：
  > “请先阅读 `projects/p5-teamflow-saas/AGENTS.md`。以下是我手写的《工单暂停审批状态机 Spec》：1) 状态集：`...`；2) 合法转移矩阵：`...`；3) 领域不变量：`...`；4) 终态锁定：`archived` 零出边；5) 错误码：`409` / `422`。请严格按 Spec 在 `apps/api/src/domain/` 实现充血实体与全路径边界单测（禁止暴露可写 `status` 属性、禁止使用 `any` 或 `as` 绕过转移表），完成后运行 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` 确认全绿。”
- **本课严禁这样用 AI（红灯）**：
  - ❌ 跳过 Spec 直接对 AI 说“帮我写个工单状态更新接口”，放任它往 Service 里堆嵌套 `if-else`；
  - ❌ 放过 AI 生成的 `public setStatus()`、漏锁终态 `archived` 或在守卫抛错前就提前改坏 `this._status` 的代码。

### 下节预告
现在 `P5` 的研发工单已经拥有了牢不可破的充血领域模型与 6 态有限状态机。但作为一个面向多家企业客户的 **多租户 SaaS 平台**，最致命的线上 P0 事故莫过于“A 公司员工竟然看到了 B 公司的机密研发工单”！下一课 **`L34`：多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故**，带你用 `AsyncLocalStorage` 租户上下文 + 强制隔离仓储彻底堵死跨租户越权漏洞！
