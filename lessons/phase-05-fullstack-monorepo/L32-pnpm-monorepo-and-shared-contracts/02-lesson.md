# `L32`：pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包

> **所属阶段**：`Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L01](../../phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md)、[L10](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L11](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)、[L22](../../phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)、[L25](../../phase-04-enterprise-nestjs/L25-nestjs-ioc-and-di-essence/02-lesson.md) | **关联 Demo**：`demos/L32-D01-shared-contract-drift`、`demos/L32-D02-workspace-topology-guard` | **关联项目**：`projects/p5-teamflow-saas`（正式初始化）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清全栈团队为什么从“前后端各建仓库手抄类型（Polyrepo）”演进到 **pnpm Monorepo**，并讲清 `workspace:*` 协议与**防幽灵依赖**的底层原理。
- [ ] 按“应用层（`apps/*`）单向依赖共享包层（`packages/*`）”的**有向无环图（DAG）拓扑原则**拆分多包结构，并能用自动化拓扑门禁拦截包级循环依赖、层级反向与跨包翻墙导入。
- [ ] 独立搭建零运行环境污染的共享契约包（`packages/shared-contracts`），配置 `package.json` 的 `exports` 显式入口，通过 Zod Schema + `z.infer` 实现“后端改字段，前端编译期 0.5 秒亮红灯”。
- [ ] 在旗舰实战项目 **`projects/p5-teamflow-saas`**（SaaS 即“软件即服务”，指按账号订阅在线使用的云端协作软件）中跑通 `shared-contracts`、`apps/api`、`apps/web` 三包联动与架构边界门禁，并用项目级 `AGENTS.md` 开启 **Stage 3（企业实战期）AI 协作规范**。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认 Node.js、pnpm 与本课 Demo/工作区状态正常：

```powershell
node -v
pnpm -v
pnpm run verify:lesson -- L32
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

恭喜你正式踏入 **Phase 5：中大型全栈架构与 Monorepo 工程化**！在 Phase 2 到 Phase 4 中，你已经分别独立交付了 React 前端（P2）、Fastify 后端（P3）和 NestJS 企业后端（P4）。可一旦走进真实公司的全栈项目组，你会立刻撞上一个每天都在发生的经典惨案：

周五下午 5 点，后端同学顺手把工单接口返回的 `assigneeName` 字段重命名为 `ownerName`，跑完后端 `typecheck` 和单测——**全绿**，安心发布上线。而前端仓库里还放着两周前手动复制粘贴过来的 `interface Task { assigneeName: string }`，前端跑自己的 `typecheck`——**也是全绿**！结果周五晚上 8 点，线上用户一打开看板，前端执行 `task.assigneeName.toUpperCase()` 直接抛出 `TypeError: Cannot read properties of undefined`，整个工作台瞬间白屏。

这就是 **多仓库模式（Polyrepo）** 下最致命的“契约漂移（Contract Drift）”事故。

> **新术语解释**：**多仓库模式（Polyrepo）** —— 把前端代码、后端代码、公共工具库分别放进多个彼此独立的 Git 仓库维护的组织方式。就像前端和后端住在两栋不同的大楼里，每次改一个字段都要发群消息、抄两份类型、分两次发版，只要漏通知一次，线上就炸。

今天，我们用 **pnpm Monorepo + 共享契约包 + 自动化架构边界门禁**，从工程结构上把这类“后端改完字段、前端上线白屏”的事故彻底扼杀在保存代码的那一刻。

---

## 3. 核心概念精讲

### 3.1 为什么全栈需要 Monorepo？单仓库不等于“大杂烩”

```mermaid
flowchart LR
  subgraph Poly["Polyrepo：前后端各抄一份类型（易漂移）"]
    direction TB
    P_API["后端仓库 api<br/>把 assigneeName 改为 ownerName<br/>后端 typecheck ✅"]
    P_WEB["前端仓库 web<br/>手抄旧接口 assigneeName<br/>前端 typecheck ✅"]
    P_BOOM["线上联调<br/>运行时 TypeError 白屏 💥"]
    P_API --> P_BOOM
    P_WEB --> P_BOOM
  end

  subgraph Mono["pnpm Monorepo：共享契约单一真相源"]
    direction TB
    M_CONTRACT["packages/shared-contracts<br/>唯一 Zod Schema + z.infer"]
    M_API["apps/api (workspace:*)<br/>编译期即时检查 ✅"]
    M_WEB["apps/web (workspace:*)<br/>改字段 0.5 秒编译报错 🛑"]
    M_CONTRACT --> M_API
    M_CONTRACT --> M_WEB
  end
```

很多同学第一次接触 Monorepo 时，容易产生一个危险的误解：“既然前后端都在同一个大仓库里了，那我在前端 `apps/web/src/App.tsx` 里直接 `import { Task } from "../../api/src/task.ts"` 不就行了？”

**绝对不行！** 把前端和后端放进同一个仓库，是为了**统一协作与原子提交**，而不是把代码揉成一团无法拆分的意大利面条。
- **生活化类比**：把研发部（`apps/api`）、设计部（`apps/web`）和公共标准档案室（`packages/shared-contracts`）搬进同一栋写字楼（Monorepo），是为了面对面高效协作；但这绝不意味着设计部可以翻窗户直接爬进研发部的工位拿半成品草稿——双方必须通过档案室正式盖章发布的标准表格（共享契约包）来对接。
- **类比边界提醒**：写字楼里翻窗只是违反行政纪律，但在 Node.js/TypeScript 工程中，用 `../../api/src/...` 跨包翻墙还会直接把后端的 `node:fs`、Prisma 或 NestJS 依赖拖进前端打包器，导致构建失败、产物膨胀以及缓存失效。

---

### 3.2 pnpm Workspace、`workspace:*` 协议与防幽灵依赖

在仓库根目录的 `pnpm-workspace.yaml` 中，我们只需要声明哪些目录属于工作区子包（以下节选自本教程仓库根 `pnpm-workspace.yaml` 的核心 `packages` 声明段）：

```yaml
# pnpm-workspace.yaml
packages:
  - "demos/*"
  - "projects/*"
  - "projects/*/apps/*"
  - "projects/*/packages/*"
```

当 `apps/api` 或 `apps/web` 想使用同仓库的 `@ts-expert/p5-shared-contracts` 时，只需在各自的 `package.json` 中写上一行：

```json
{
  "dependencies": {
    "@ts-expert/p5-shared-contracts": "workspace:*"
  }
}
```

> **新术语解释**：**工作区协议（`workspace:*`）** —— pnpm 专用的本地依赖声明协议，意思是“不要去外网 npm 下载这个包，直接链接本仓库里同名的本地子包”。它就像从自家后院菜园现摘蔬菜，而不是上外卖平台下单采购。

> **新术语解释**：**符号链接与硬链接（Symlink / Hard Link）** —— **符号链接**是磁盘上的“快捷方式”，指向另一个目录或文件；**硬链接**是让多个目录入口直接共享磁盘上的同一份物理文件实体。pnpm 用**硬链接**让全局所有项目共享同一份第三方库文件（极大省硬盘），再用**符号链接**把 `workspace:*` 子包直连到源码目录，修改共享包后下游立刻生效。

接着再看一个让中大型项目团队铁了心选择 pnpm 的核心能力——拦截**幽灵依赖**。

> **新术语解释**：**依赖提升（Dependency Hoisting）** 与 **幽灵依赖（Phantom Dependencies）** —— 传统包管理器（如早期 npm）为了减少目录嵌套，会把 A 包依赖的 B 包一股脑“提升”铺平到根目录 `node_modules` 下。结果你的项目明明没在自己的 `package.json` 里写 B，代码里 `import B` 却侥幸能跑——这种“没登记却偷偷蹭用”的库就叫**幽灵依赖**。一旦哪天 A 包升级不再依赖 B，你的项目就会毫无征兆地彻底崩溃。

- **生活化类比**：幽灵依赖就像“室友订了牛奶放公共冰箱，你没订却天天顺手喝”。哪天室友搬走或改订豆浆，你第二天直接断粮。pnpm 的严格隔离相当于给每个子包配了带锁的独立隔层：你想用哪个库，必须在自己的 `package.json` 清单里白纸黑字写清楚。
- **类比边界提醒**：虽然 pnpm 在逻辑访问权限上给每个子包上了锁，但底层磁盘上所有子包仍通过内容寻址存储（Store，即按文件内容哈希值去重存放的全局依赖仓库）与硬链接共享同一份物理文件，并不会把 `zod` 或 `typescript` 复制几十份占满硬盘。

---

### 3.3 多包拆分原则与有向无环图（DAG）依赖拓扑

在企业级 Monorepo 中，目录通常严格划分为两层：
1. **`apps/*`（应用层 / 消费终端）**：最终要启动、部署或打包交付给用户的独立应用（如 `apps/api` 后端服务、`apps/web` 前端工作台）。
2. **`packages/*`（共享包层 / 基础设施与契约）**：只被别人复用、自己不单独对外提供服务的库（如 `packages/shared-contracts`）。

它们之间的依赖箭头**必须严格构成一张有向无环图（DAG，L25 已学）**：

```mermaid
flowchart TD
  WEB["apps/web<br/>(@ts-expert/p5-web)"]
  API["apps/api<br/>(@ts-expert/p5-api)"]
  CONTRACTS["packages/shared-contracts<br/>(@ts-expert/p5-shared-contracts)"]

  WEB -->|"合法：workspace:*"| CONTRACTS
  API -->|"合法：workspace:*"| CONTRACTS
  WEB -.->|"❌ 严禁：应用间平级直连"| API
  CONTRACTS -.->|"❌ 严禁：共享包反向依赖应用"| API
```

为什么必须守住“无环（DAG）”？因为构建工具和包管理器需要通过**拓扑排序**决定“先编谁、后编谁”。

> **新术语解释**：**拓扑排序（Topological Sort）** —— 按照“先上游被依赖者、后下游消费者”的顺序，把有向无环图排成一条线性执行队列的算法（最经典的是 **Kahn 算法**：每次找出当前没有任何未完成依赖的包先执行，执行完就划掉它对下游的阻塞，直到全部排完）。如果图中出现环（A 依赖 B、B 又依赖 A），队列会提前变空，系统就能立刻抓住循环依赖。

---

### 3.4 共享契约包的设计铁律：`exports` 白名单与零环境污染

一个能在前后端长期稳定运行的 `packages/shared-contracts`，必须守住 3 条工程铁律：

1. **只放“环境无关”的纯逻辑**：只允许放纯 TypeScript 类型、Zod Schema、业务错误码常量和纯校验函数。**严禁**引入 `node:fs`/`node:crypto` 等 Node 内置模块，也**严禁**引入 `react`/`window`/`document` 或 `@nestjs/*`/`@prisma/*`。
   - **生活化类比**：共享契约包是两国通用的“纯文本外交照会模板”，里面只能写双方都认得的标准文字格式，绝不能把某一方的专用硬件插头塞进信封里寄过去。
   - **类比边界提醒**：如果未来确实有仅前端复用的按钮组件或仅后端复用的数据库封装，应单独新建 `packages/ui` 或 `packages/db`，不要把它们混进前后端共同依赖的 `shared-contracts`。
2. **用 `package.json` 的 `exports` 锁死公共入口**：

> **新术语解释**：**包导出映射（`package.json` `exports`）** —— 现代 Node.js 与 TypeScript 的官方白名单配置，用来明确规定“外部包只允许从哪些入口路径导入，未列出的内部文件一律禁止外部私自导入”。

3. **采用内部即时包模式（Internal Just-in-Time Package）**：

> **新术语解释**：**内部即时包（Internal Just-in-Time Package）** —— 在私有 Monorepo 中，把共享包的 `exports` 直接指向 `./src/index.ts`（`"types": "./src/index.ts", "default": "./src/index.ts"`），由 TypeScript、Vitest、tsx 和 Vite 直接消费源码，无需每次改一个字段就手动重新编译 `dist/`，极大提升全栈联调体验。

---

### 3.5 企业实战期（Stage 3）AI 协作规范：用规则与门禁管住 AI

从 `L32` 起，我们的 AI 协作方式正式从“成长期”升级到 **阶段三：企业实战期（Spec 与自动化门禁驱动）**。

在 Monorepo 中，AI 助手最容易犯的两类架构级错误是：
1. 图省事在 `apps/web` 里写 `import ... from "../../api/src/..."` 跨包翻墙；
2. 顺手在 `packages/shared-contracts` 里塞入 `node:crypto` 或绕过 `package.json` 引入幽灵依赖。

单纯靠口头提醒 AI“别乱引”并不可靠。中大型团队的做法是**双保险**：
- **第 1 道防线（软约束）**：在项目根目录写一份清晰、简短的项目级 **`AGENTS.md`**，把分包拓扑和禁令写进 AI 必读上下文；
- **第 2 道防线（硬门禁）**：编写**架构边界门禁（Architecture Boundary Guard）**脚本，把分层规则、拓扑环检测、防幽灵依赖与防环境污染变成一条确定性的校验命令，CI 与本地提交前必须全绿才允许合入。

> **新术语解释**：**架构边界门禁（Architecture Boundary Guard）** —— 通过自动化脚本或静态分析规则，在本地和 CI 流水线中自动扫描每个子包的 `package.json` 与 `import` 语句，一旦发现跨包翻墙、反向依赖或循环依赖立即以非零退出码阻断提交的确定性护栏。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务代码干扰，我们先用两个零外部服务依赖的最小化 Demo，亲手复现“契约漂移崩溃 vs 编译期拦截”和“Kahn 拓扑排序 + 架构门禁”。

### 4.1 Demo 1：共享契约包防漂移实验室

- **所在目录**：`demos/L32-D01-shared-contract-drift/`
- **本 Demo 只讲透一件事**：对比前后端手抄两份类型导致运行期 `TypeError` 崩溃，与共用 Zod Schema（`z.infer`）实现前后端编译期联动与运行时防御。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run typecheck
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run test
pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1（反例）：前后端各抄一份类型，后端改字段名后前端编译全绿但运行期崩溃 ===
后端实际返回 JSON: {"id":"TASK-101","title":"修复多租户导出超时","ownerName":"lin-wei","priority":"high"}
前端运行期直接崩溃: TypeError: Cannot read properties of undefined (reading 'toUpperCase')

=== 实验 2（正例）：共用 Zod 契约源（z.infer），前后端字段与类型强绑定 ===
共享契约出参: {"id":"TASK-101","title":"修复多租户导出超时","assigneeName":"lin-wei","priority":"high"}
前端安全渲染: [HIGH] 修复多租户导出超时 @LIN-WEI

=== 实验 3：运行时边界防御——共享 Schema 精准拦截漂移脏数据 ===
校验是否通过: false
拦截明细: assigneeName: Required | (root): Unrecognized key(s) in object: 'ownerName'
```

#### 第 2 步：逐段拆解代码（零跳步）

先看共享契约源 `demos/L32-D01-shared-contract-drift/src/contracts.ts`：

```ts
import { z } from "zod";

/**
 * 模拟 packages/shared-contracts：前后端共用的唯一契约真相源（SSOT）
 */
export const TaskPrioritySchema = z.enum(["low", "medium", "high"]);

export const TaskSummarySchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    assigneeName: z.string().min(1),
    priority: TaskPrioritySchema,
  })
  .strict();

export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type TaskSummary = z.infer<typeof TaskSummarySchema>;
```

再看后端出参 `demos/L32-D01-shared-contract-drift/src/api-producer.ts` 与前端消费 `demos/L32-D01-shared-contract-drift/src/web-consumer.ts` 的正反对比核心片段：

```ts
// demos/L32-D01-shared-contract-drift/src/api-producer.ts（正例与反例对照）
export function buildLegacyDriftedApiJson(): string {
  // 反例：后端私自改名 ownerName，自己编译全绿，前端毫不知情
  return JSON.stringify({ id: "TASK-101", title: "修复多租户导出超时", ownerName: "lin-wei", priority: "high" });
}

export function buildContractApiPayload(): TaskSummary {
  // 正例：受共享契约 TaskSummary 约束，出口再经 Zod 校验
  const payload: TaskSummary = { id: "TASK-101", title: "修复多租户导出超时", assigneeName: "lin-wei", priority: "high" };
  return TaskSummarySchema.parse(payload);
}
```

```ts
// demos/L32-D01-shared-contract-drift/src/web-consumer.ts（反例强转 vs 正例消费）
export function renderLegacyTaskBadge(rawJson: string): string {
  // 危险反例：仅靠编译期 as 强转，运行期读取 undefined.toUpperCase() 直接白屏
  const parsed = JSON.parse(rawJson) as LegacyWebTask;
  return `[${parsed.priority.toUpperCase()}] ${parsed.title} @${parsed.assigneeName.toUpperCase()}`;
}

export function renderContractTaskBadge(task: TaskSummary): string {
  // 正例：直接消费共享契约 TaskSummary，字段改名 0.5 秒编译期报错
  return `[${task.priority.toUpperCase()}] ${task.title} @${task.assigneeName.toUpperCase()}`;
}
```

- **两段代码对比看什么**：反例中后端改了字段名、前端还拿着手抄接口配 `as` 强转，两端编译都通过，直到运行时才崩溃；正例两端共同导入 `TaskSummary` 与 `TaskSummarySchema`，编译期与运行时双保险（完整源码可核对仓库内对应文件及 `src/index.ts`）。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看正确代码容易“以为自己懂了”。现在请亲手把共享契约里的字段改名，亲眼看看 TypeScript 如何在 0.5 秒内同时拦住后端和前端！

1. 打开 `demos/L32-D01-shared-contract-drift/src/contracts.ts`，找到第 `12` 行：
   `assigneeName: z.string().min(1),`
2. 把它临时改成：
   `ownerName: z.string().min(1),`
3. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run typecheck
   ```
4. **你会看到的报错关键词**：
   ```text
   src/api-producer.ts(24,5): error TS2353: Object literal may only specify known properties, and 'assigneeName' does not exist in type '{ id: string; title: string; ownerName: string; priority: "low" | "medium" | "high"; }'.
   src/web-consumer.ts(23,66): error TS2339: Property 'assigneeName' does not exist on type '{ id: string; title: string; ownerName: string; priority: "low" | "medium" | "high"; }'.
   ```
5. **人话翻译与底层启示**：因为前后端共用同一个 `z.infer<typeof TaskSummarySchema>`，你在共享契约里改一个名字，编译器立刻同时点名 `api-producer.ts`（对象字面量含未知属性 `TS2353`）和 `web-consumer.ts`（访问不存在的属性 `TS2339`），彻底把周五晚上的线上白屏提前到开发者本地敲下保存键的那一刻。
6. **实验收尾**：改回 `assigneeName: z.string().min(1),`，再运行一次 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：Monorepo 依赖拓扑与边界门禁实验室

- **所在目录**：`demos/L32-D02-workspace-topology-guard/`
- **本 Demo 只讲透一件事**：手写零依赖 Kahn 拓扑排序与架构规则校验器，直观演示健康 DAG 构建顺序、循环依赖拦截、层级反向依赖与幽灵依赖拦截。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run typecheck
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run test
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run start
```

**预期输出：**

```text
=== 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===
门禁通过: true
拓扑构建顺序: @teamflow/shared-contracts -> @teamflow/api -> @teamflow/web

=== 实验 2：包级循环依赖检测（Cycle Detection）===
门禁通过: false
违规记录: [循环依赖] 检测到无法拓扑排序的成环包集合: @teamflow/pkg-a <-> @teamflow/pkg-b

=== 实验 3：层级越界与幽灵依赖（Phantom Dependency）拦截 ===
门禁通过: false
 - [幽灵依赖] @teamflow/api 导入了未在 dependencies 声明的 "zod"
 - [平级直连] 应用包 @teamflow/web 禁止直接依赖另一应用包 @teamflow/api
```

#### 第 2 步：逐段拆解核心逻辑（零跳步）
打开 `demos/L32-D02-workspace-topology-guard/src/index.ts`，先看最核心的规则校验与 Kahn 拓扑排序片段（第 29–75 行）：

```ts
// demos/L32-D02-workspace-topology-guard/src/index.ts（第 29–75 行核心片段）
  for (const node of nodes) {
    const declared = new Set(node.dependencies);
    for (const imported of node.actualImports) {
      if (!declared.has(imported)) {
        violations.push(`[幽灵依赖] ${node.name} 导入了未在 dependencies 声明的 "${imported}"`);
      }
    }
    for (const depName of node.dependencies) {
      const target = nodeMap.get(depName);
      if (!target) continue;
      if (node.layer === "package" && target.layer === "app") {
        violations.push(`[层级反向] 共享包 ${node.name} 禁止反向依赖应用包 ${target.name}`);
      }
      if (node.layer === "app" && target.layer === "app") {
        violations.push(`[平级直连] 应用包 ${node.name} 禁止直接依赖另一应用包 ${target.name}`);
      }
      inDegree.set(node.name, (inDegree.get(node.name) ?? 0) + 1);
      dependents.get(depName)?.push(node.name);
    }
  }

  const queue = nodes
    .filter((node) => (inDegree.get(node.name) ?? 0) === 0)
    .map((node) => node.name)
    .sort();
  const buildOrder: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;
    buildOrder.push(current);
    for (const consumer of [...(dependents.get(current) ?? [])].sort()) {
      const remaining = (inDegree.get(consumer) ?? 1) - 1;
      inDegree.set(consumer, remaining);
      if (remaining === 0) queue.push(consumer);
    }
  }

  const cyclePackages = nodes
    .filter((node) => (inDegree.get(node.name) ?? 0) > 0)
    .map((node) => node.name)
    .sort();
  if (cyclePackages.length > 0) {
    violations.push(`[循环依赖] 检测到无法拓扑排序的成环包集合: ${cyclePackages.join(" <-> ")}`);
  }
```

逐段读懂这 3 步体检：
1. **幽灵依赖检查（第 30–35 行）**：把每个包声明的 `dependencies` 转成 `Set`，逐条核对源码实际导入的 `actualImports`，只要没在清单里登记就记录 `[幽灵依赖]`。
2. **层级单向规则与入度统计（第 36–47 行）**：如果 `package` 依赖了 `app`，记录 `[层级反向]`；如果 `app` 直接依赖另一 `app`，记录 `[平级直连]`；同时把内部依赖边计入每个包的 `inDegree`（当前有多少个内部上游包还没构建完）。
3. **Kahn 拓扑排序与成环判定（第 50–73 行）**：把所有 `inDegree === 0`（没有内部上游依赖）的底层包先放进队列；每弹出一个包，就把它下游消费者的 `inDegree` 减 1，归零后入队。循环结束后，任何 `inDegree > 0` 的包都说明卡在了相互等待的死环里，直接归入 `cyclePackages` 报错。

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L32-D02-workspace-topology-guard/src/index.ts`，找到第 `79` 行（`HEALTHY_WORKSPACE` 第 1 个元素）：
   `{ name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod"], actualImports: ["zod"] },`
2. 把它临时改成（让共享契约包反向依赖后端应用包）：
   `{ name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod", "@teamflow/api"], actualImports: ["zod"] },`
3. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run start
   ```
4. **你会看到的报错关键词**：
   ```text
   === 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===
   门禁通过: false
   拓扑构建顺序: 
   违规记录: [层级反向] 共享包 @teamflow/shared-contracts 禁止反向依赖应用包 @teamflow/api | [循环依赖] 检测到无法拓扑排序的成环包集合: @teamflow/api <-> @teamflow/shared-contracts <-> @teamflow/web
   ```
5. **人话翻译与底层启示**：因为 `@teamflow/api` 本来就依赖 `@teamflow/shared-contracts`，一旦共享包反向依赖 `@teamflow/api`，二者瞬间锁成死环，连带下游的 `@teamflow/web` 也永远等不到上游构建完成，整个 Monorepo 拓扑彻底瘫痪。
6. **实验收尾**：改回 `dependencies: ["zod"]`，重新运行 `start` 和 `test` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

在 `apps/api/src/task-catalog.service.ts` 里写下 `import { TaskDtoSchema } from "@ts-expert/p5-shared-contracts"` 时，pnpm 与 TypeScript 5.8 在底层究竟配合完成了哪 4 步？先看完整解析链路图：

```mermaid
flowchart LR
  SRC["apps/api/src/task-catalog.service.ts<br/>import '@ts-expert/p5-shared-contracts'"]
  LINK["apps/api/node_modules/@ts-expert/p5-shared-contracts<br/>(pnpm 本地符号链接 Symlink)"]
  PKG["packages/shared-contracts/package.json<br/>读取 exports['.'] 白名单"]
  ENTRY["packages/shared-contracts/src/index.ts<br/>tsc / tsx / Vitest 直接解析源码"]

  SRC --> LINK --> PKG --> ENTRY
```

1. **安装期建立符号链接（`pnpm install`）**：pnpm 读取根目录 `pnpm-workspace.yaml`，发现 `@ts-expert/p5-shared-contracts` 位于 `projects/p5-teamflow-saas/packages/shared-contracts`。于是它在 `apps/api/node_modules/@ts-expert/p5-shared-contracts` 处创建一个**符号链接**直接指向该目录，根本不访问外网。
2. **第三方依赖严格隔离**：`apps/api/node_modules/` 下面**只有** `apps/api/package.json` 里显式声明的包；`packages/shared-contracts` 自己依赖的 `zod` 被安全隔离在 `.pnpm/` 内部，防止 `apps/api` 在未声明的情况下偷偷蹭用幽灵依赖。
3. **编译期按 `exports` 解析源码（`tsc --noEmit`）**：TypeScript 在 `moduleResolution: "NodeNext"` 模式下顺着符号链接读取 `packages/shared-contracts/package.json` 的 `exports["."].types`，直接定位到 `./src/index.ts`。因此你在 `shared-contracts` 里改一个字段，无需先手工跑 `tsc` 编出 `dist/`，`apps/api` 和 `apps/web` 的 `typecheck` 立刻就能感应到变化。
4. **运行期与测试期（`tsx` / `Vitest`）**：`tsx` 与 `Vitest` 同样读取 `exports["."].default`（`./src/index.ts`）并即时转译执行。如果未来需要把共享包独立发布到公网 npm 或给纯 `node dist/index.js` 生产镜像使用，再在 `L40` 容器化构建阶段补充 `tsc` 编译产物与 `exports` 条件映射即可。

---

## 6. 实战项目集成（正式初始化 `projects/p5-teamflow-saas/`）

从本课起，我们正式开启 Phase 5 旗舰实战项目——**TeamFlow 多租户研发协作与工单流转 SaaS 平台（`projects/p5-teamflow-saas`）**。本课专注搭好稳固的 Monorepo 骨架、共享契约包、双端契约联动与自动化边界门禁（复杂有限状态机留待 `L33`，多租户持久化留待 `L34`）。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p5-teamflow-saas/package.json` & `tsconfig.json` | 根项目协调包 `@ts-expert/p5-teamflow-saas` 与统一门禁脚本 |
| `新增` | `projects/p5-teamflow-saas/AGENTS.md` & `README.md` | 项目级 AI 架构边界宪法与 Monorepo 校验指南 |
| `新增` | `projects/p5-teamflow-saas/scripts/check-boundaries.mjs` | 真实磁盘扫描的架构边界门禁（分层、DAG 环检测、防翻墙、防幽灵、防环境污染） |
| `新增` | `projects/p5-teamflow-saas/packages/shared-contracts/*` | `@ts-expert/p5-shared-contracts`：Zod 工单 6 态契约、统一错误码与 RFC 7807 Schema（4 条单测） |
| `新增` | `projects/p5-teamflow-saas/apps/api/*` | `@ts-expert/p5-api`：通过 `workspace:*` 消费契约包的后端 `TaskCatalogService` 骨架（3 条单测） |
| `新增` | `projects/p5-teamflow-saas/apps/web/*` | `@ts-expert/p5-web`：通过 `workspace:*` 消费契约包的前端穷尽文案映射与视图模型骨架（3 条单测） |

### 关键实现步骤与代码解析

#### 1. 共享契约包显式出口：`projects/p5-teamflow-saas/packages/shared-contracts/package.json`

```json
{
  "name": "@ts-expert/p5-shared-contracts",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./src/index.ts",
      "default": "./src/index.ts"
    }
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "zod": "^3.24.2"
  }
}
```

这里有两个关键细节：
- `dependencies` 里**只有 `zod`**，绝不混入任何 Node 或前端框架；
- `exports` 只开放了根入口 `"."`，外部包绝不能绕过受控出口去乱引内部文件。

#### 2. 后端消费共享契约包：`projects/p5-teamflow-saas/apps/api/src/task-catalog.service.ts`

```ts
// projects/p5-teamflow-saas/apps/api/src/task-catalog.service.ts（核心 createTask 片段）
public createTask(rawInput: unknown, nowIso = new Date().toISOString()): ServiceResult<TaskDto> {
  const parsed = CreateTaskInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    const problem = ProblemDetailsSchema.parse({
      type: "https://teamflow.example.com/errors/validation",
      title: "工单入参校验失败",
      status: 400,
      detail,
      code: TEAMFLOW_ERROR_CODES.VALIDATION_FAILED,
    });
    return { ok: false, problem };
  }

  const dto = TaskDtoSchema.parse({
    id: `TF-${String(this.sequence).padStart(4, "0")}`,
    workspaceSlug: parsed.data.workspaceSlug,
    title: parsed.data.title,
    status: "todo",
    priority: parsed.data.priority,
    assigneeName: parsed.data.assigneeName,
    version: 1,
    createdAt: nowIso,
  });
  this.sequence += 1;
  this.tasks.push(dto);
  return { ok: true, data: dto };
}
```

注意后端 `apps/api/package.json` 里甚至不需要自己额外声明 `zod`，只需通过 `"@ts-expert/p5-shared-contracts": "workspace:*"` 直接复用共享契约包暴露的 `CreateTaskInputSchema`、`TaskDtoSchema` 与 `ProblemDetailsSchema`，入参防批量赋值、出参契约校验与统一错误码一气呵成。

#### 3. 前端用 `Readonly<Record<Union, string>>` 锁死与契约包的编译期联动

打开 `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts`（核心片段）：

```ts
import {
  TEAMFLOW_ERROR_CODES,
  type ProblemDetails,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
  type TeamflowErrorCode,
} from "@ts-expert/p5-shared-contracts";

export const TASK_STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  todo: "待办",
  in_progress: "进行中",
  in_review: "评审中",
  blocked: "已阻塞",
  done: "已完成",
  archived: "已归档",
};
```

这套组合拳非常犀利：未来在 `L33` 或业务演进中，只要你在 `packages/shared-contracts` 给 `TaskStatusSchema` 或 `TEAMFLOW_ERROR_CODES` 新加了一个枚举值，后端和前端的 `typecheck` 会同时精准指出哪张中文标签表漏了新状态，从根源消灭前端界面展示 `undefined` 或裸英文枚举码的事故。

#### 4. 自动化架构边界门禁：`projects/p5-teamflow-saas/scripts/check-boundaries.mjs`

我们在 `P5` 中把 Demo 2 的拓扑算法升级为真实扫描硬盘文件的门禁脚本，自动检查 4 条红线：
1. 内部包依赖必须使用 `workspace:*` 协议，严禁 `packages/*` 反向依赖 `apps/*`、严禁 `apps/*` 平级直连；
2. 用 Kahn 拓扑排序确认内部包无循环依赖；
3. 先剥离注释，再扫描每个子包 `src/**/*.{ts,tsx}` 的静态 `import`/`export ... from`、副作用 `import` 与动态 `import()`，禁止相对路径 `../` 越过当前子包根目录翻墙，禁止未在 `package.json` 声明的幽灵依赖；
4. 专门守护 `packages/shared-contracts` 的 `package.json` 与源码，借助 `node:module` 的 `builtinModules` 与精确包名白名单，严禁引入任何 Node 内置模块（无论带不带 `node:` 前缀）或 `react`/`react-dom`/`fastify`/`@nestjs/*`/`@prisma/*`。

### 项目级验收命令

在仓库根目录依次执行以下命令（首次新增工作区子包后需先执行一次 `pnpm install` 建立符号链接）：

```powershell
# 1. 运行 TeamFlow Monorepo 架构边界与依赖拓扑门禁
pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries

# 2. 分别校验共享契约包、后端与前端的类型检查与单元测试
pnpm --filter @ts-expert/p5-shared-contracts run typecheck
pnpm --filter @ts-expert/p5-shared-contracts run test
pnpm --filter @ts-expert/p5-api run typecheck
pnpm --filter @ts-expert/p5-api run test
pnpm --filter @ts-expert/p5-web run typecheck
pnpm --filter @ts-expert/p5-web run test
```

预期结果：边界门禁输出 `✅ TeamFlow Monorepo 架构边界检查通过（共 3 个子包）` 与 `拓扑构建顺序: @ts-expert/p5-shared-contracts -> @ts-expert/p5-api -> @ts-expert/p5-web`，3 个子包的 `typecheck` 与共 10 条 Vitest 单元测试 100% 全绿。

---

## 7. 高频报错与踩坑 FAQ

### Q1：`pnpm install` 报错 `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`
- **根因解析**：你在消费包的 `package.json` 里写了 `"@ts-expert/p5-shared-contracts": "workspace:*"`，但 pnpm 扫描完 `pnpm-workspace.yaml` 声明的所有目录后，找不到同名的本地包（常见原因：漏配 `pnpm-workspace.yaml` 通配符路径，或 `name` 拼写少了一个字母）。
- **一步步修复法**：
  1. 检查根目录 `pnpm-workspace.yaml` 是否包含 `"projects/*/packages/*"` 与 `"projects/*/apps/*"`；
  2. 逐字核对被依赖包的 `package.json` 中 `"name"` 字段与消费端 `"dependencies"` 里的键名是否完全一致；
  3. 重新在根目录执行 `pnpm install`。

### Q2：子包运行或类型检查报错 `Cannot find package 'zod'`（明明共享包已经装了 `zod`！）
- **根因解析**：这就是 pnpm 拦截**幽灵依赖**的经典保护。虽然 `@ts-expert/p5-shared-contracts` 装了 `zod`，但你当前所在的 `apps/api` 或 `apps/web` 如果在自己的源码里直接 `import { z } from "zod"`，却没在自己 `package.json` 中声明 `zod`，pnpm 会刻意拒绝解析。
- **一步步修复法**：
  1. 确认你是否真的需要直接调用 `zod`（如果只需要调用共享包导出的 `CreateTaskInputSchema.safeParse(...)`，则根本不需要在消费端导入 `zod`）；
  2. 如果确实需要直接写新的 Zod Schema，在当前子包的 `package.json` 中显式添加 `"zod": "^3.24.2"` 并重新运行 `pnpm install`。

### Q3：前端引入 `shared-contracts` 后报错 `Module "node:crypto" has been externalized for browser compatibility` 或 `TS2307`
- **根因解析**：原因通常只有两个——① 不小心在 `packages/shared-contracts` 里导入了 Node.js 专属模块（如 `node:crypto`、`node:fs`）；② `packages/shared-contracts/package.json` 的 `exports` 路径写错或尚未运行 `pnpm install` 生成符号链接。
- **一步步修复法**：
  1. 运行 `pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries`，立刻定位违规导入的 `node:*` 模块并将其移回 `apps/api`；
  2. 核对 `packages/shared-contracts/package.json` 中的 `exports["."]` 指向真实存在的 `./src/index.ts`，并在仓库根目录执行 `pnpm install`。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：在 `apps/api/package.json` 中写 `"@ts-expert/p5-shared-contracts": "workspace:*"` 时，以下哪种理解是**正确**的？
- A. `pnpm install` 会先去 npm 官网搜索并下载最新版本
- B. pnpm 会在本地 `node_modules` 创建符号链接直接指向同仓库的共享包源码目录，不走外网
- C. 只要用了 `workspace:*`，`apps/api` 就可以随意 `import` 共享包里装的所有第三方依赖而不用自己声明

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`B`
- **原理解析**：`workspace:*` 专门用于本地工作区符号链接直连，无需发布到 npm；选项 C 是典型的幽灵依赖误解，pnpm 依然会对每个子包的直接依赖实施严格隔离。

</details>

**题 2**：为什么不能把 Prisma 生成的数据库客户端（`@prisma/client`）或 React 按钮组件放进前后端共用的 `packages/shared-contracts`？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：会导致双端运行环境污染与不必要的依赖耦合。
- **原理解析**：`shared-contracts` 同时被浏览器端（`apps/web`）与 Node 服务端（`apps/api`）消费，必须保持纯 TypeScript + 纯 Zod 的环境无关特性。前端引入 `@prisma/client` 会导致浏览器打包失败；后端引入 `react` 会拖入无关前端依赖。若有单端复用需求，应分别拆出 `packages/ui`（前端专用）或 `packages/db`（后端专用）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一位同事（或 AI 助手）在 `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts` 中写的一段代码，请指出其中 2 处严重违反 Monorepo 架构纪律的隐患：

```ts
import { TaskCatalogService } from "../../api/src/task-catalog.service.js";
import { z } from "zod";

export const QuickSchema = z.object({ title: z.string() });
export const api = new TaskCatalogService();
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. 第 1 行 `../../api/src/task-catalog.service.js`：典型的**跨包相对路径翻墙**且**应用间平级直连**（`apps/web` 直接导入 `apps/api` 源码），破坏分层拓扑并可能把后端服务端依赖拖入浏览器包；
  2. 第 2 行 `import { z } from "zod"`：`apps/web/package.json` 并未声明 `zod` 依赖，直接导入属于**幽灵依赖**，会被 pnpm 与边界门禁双双拦截。
- **推荐修复写法**：前端只从 `"@ts-expert/p5-shared-contracts"` 导入共享契约类型与 Schema；若前端确实需要直接使用 `zod`，必须先在 `apps/web/package.json` 显式声明依赖并运行 `pnpm install`。

</details>

**题 4**：下面 3 个工作区包的 `dependencies` 配置能否通过拓扑排序正常构建？如果不能，成环的是哪几个包？

```text
@teamflow/shared-contracts  -> dependencies: ["@teamflow/audit-types"]
@teamflow/audit-types       -> dependencies: ["@teamflow/api"]
@teamflow/api               -> dependencies: ["@teamflow/shared-contracts"]
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：不能通过！3 个包全部卡在循环依赖环中：`@teamflow/shared-contracts -> @teamflow/audit-types -> @teamflow/api -> @teamflow/shared-contracts`。
- **原理解析**：每个包的入度都为 `1`，没有任何入度为 `0` 的起始节点，Kahn 拓扑排序队列一开始就为空。修复方式是把 `@teamflow/audit-types` 中原本引用 `@teamflow/api` 的纯类型抽离出来，消除 `package -> app` 的反向依赖，把环拉直为 DAG。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p5-teamflow-saas` 中演练一次真实的“共享契约字段联动”：
- **需求**：为 `packages/shared-contracts/src/task-contract.ts` 的 `TaskPrioritySchema` 新增一个极低优先级 `"backlog"`，或者给 `CreateTaskInputSchema` 与 `TaskDtoSchema` 新增一个必填整数估时字段 `estimatedHours: z.number().int().min(1).max(200)`；
- **观察与验收**：
  1. 先不改 `apps/api` 和 `apps/web`，立刻运行两端的 `typecheck`，观察编译器精准指出的所有需要同步的位置；
  2. 同步补全 `apps/api` 与 `apps/web` 的实现和单测，直到 3 个包的 `typecheck`、`test` 与 `check:boundaries` 全部恢复全绿（做完后记得还原或保留在自己的练习分支中）。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 以 `TaskPrioritySchema` 新增 `"backlog"` 为例：改完 `packages/shared-contracts/src/task-contract.ts` 后立刻运行 `pnpm --filter @ts-expert/p5-web run typecheck`；
  2. `apps/web/src/task-view-model.ts` 中的 `TASK_PRIORITY_LABELS` 会立刻报 `TS2741`（缺少 `"backlog"` 键）；
  3. 在 `TASK_PRIORITY_LABELS` 中补上 `backlog: "暂缓排期"`，并补充一条单元测试断言 `priorityLabel === "暂缓排期"`，重新运行全套验证全绿。

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **告别手抄接口**：前后端分离绝不等于类型割裂，用 `packages/shared-contracts` + Zod `z.infer` 建立单一真相源，把字段漂移消灭在编译期 0.5 秒内。
2. **`workspace:*` 走本地软链接**：不依赖外网发包，修改共享源码后下游应用实时生效。
3. **pnpm 严打幽灵依赖**：每个子包用什么库就必须在自己的 `package.json` 显式声明，拒绝“蹭室友牛奶”。
4. **守住单向无环拓扑（DAG）**：只允许 `apps/* -> packages/*`，严禁反向依赖、应用间直连、跨包相对路径翻墙与共享包环境污染。
5. **用 `AGENTS.md` + 门禁脚本管住 AI**：架构纪律不能只靠口头约定，必须落成可自动执行的 `check:boundaries` 确定性护栏。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **多仓库模式（Polyrepo）** | 前后端分居多个独立 Git 仓库，跨端改字段易发生契约漂移 |
| **工作区协议（`workspace:*`）** | 声明链接同仓本地子包的 pnpm 协议，不走外网下载 |
| **符号链接与硬链接** | 快捷方式（Symlink）与共享物理文件（Hard Link），pnpm 兼顾隔离与省磁盘的底层基石 |
| **依赖提升与幽灵依赖** | 传统包管理器扁平提升导致的“没声明却蹭用”隐患依赖，pnpm 默认严格封杀 |
| **拓扑排序（Kahn 算法）** | 按“先上游、后下游”排出无环构建队列的算法，顺手抓住循环依赖 |
| **包导出映射（`exports`）** | `package.json` 中锁死外部允许导入路径的官方白名单 |
| **内部即时包** | Monorepo 内 `exports` 直指 `./src/index.ts`、免手工预编译 `dist/` 的共享包模式 |
| **架构边界门禁** | 自动扫描 `package.json` 与 `import` 拦截跨包翻墙、反向依赖与环境污染的脚本 |

### 本课 AI 辅助学习/开发守则（企业实战期 Stage 3 启航）
- **推荐这样用 AI（绿灯）**：在让 AI 给 `P5` 新增任何模块前，先让它阅读 `projects/p5-teamflow-saas/AGENTS.md`，并使用 **Spec 驱动模板**明确约束包边界：
  > “请先阅读 `projects/p5-teamflow-saas/AGENTS.md`。我要为 `@ts-expert/p5-shared-contracts` 新增一个 `CommentDtoSchema` 契约并在 `apps/api` 与 `apps/web` 中消费它。要求：1) 契约包严禁引入 `node:*` 或 React；2) `apps/web` 严禁直接导入 `apps/api`；3) 写完后运行 `check:boundaries` 与三包 `typecheck`/`test` 全部通过。”
- **本课严禁这样用 AI（红灯）**：
  - ❌ 允许 AI 图省事在前端用 `../../api/src/...` 跨包相对路径导入后端类型；
  - ❌ 当 `check:boundaries` 报错时，让 AI 注释掉校验脚本或放宽规则以“凑通过”。

### 下节预告
现在我们已经在 `P5` 搭起了稳固的 pnpm Monorepo 骨架与共享契约包，并预留了研发工单的 6 个状态（`todo` → `in_progress` → `in_review` → `blocked` → `done` → `archived`）。但在真实中大型企业里，如果把几十条工单流转规则写成 800 行嵌套 `if-else` 塞进 Service，不出三个月就会变成没人敢改的“屎山”。下一课 **`L33`：复杂业务建模：轻量 DDD 分层、领域实体与有限状态机（FSM）**，带你用表驱动强类型状态机彻底消灭非法状态跳转！
