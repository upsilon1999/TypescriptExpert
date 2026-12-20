# Step 1 单课深度分析文档：`L32` - `pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 5 - 中大型复杂业务全栈架构与 Monorepo 工程化` |
| **课号与目录** | `L32` / `lessons/phase-05-fullstack-monorepo/L32-pnpm-monorepo-and-shared-contracts/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p5-teamflow-saas`（本课正式初始化 TeamFlow 多租户研发协作 SaaS 平台的 pnpm Monorepo 骨架与共享契约包） |
| **前序依赖课程** | `L01`（pnpm workspace 基础命令与 `--filter`）、`L10`（Zod Schema 与 `z.infer` 单一真相源）、`L11`（ESM 模块化与文件级循环依赖）、`L22`（RFC 7807 错误契约与 DTO 边界）、`L25`（有向无环图 DAG 心智） |
| **本课明确不讲（Scope Out）** | 1. 复杂业务领域实体与有限状态机 FSM（留待 `L33`）；<br/>2. 多租户 `tenantId` 隔离与 Prisma Client Extension（留待 `L34`）；<br/>3. 从 OpenAPI 规范自动生成前端 SDK 与 API 版本兼容策略（留待 `L35`）；<br/>4. 幂等键、乐观锁冲突与 SSE 实时推送（留待 `L36`）；<br/>5. React 权限路由、URL 状态与虚拟列表渲染性能优化（留待 `L37`）；<br/>6. Docker 多阶段 Monorepo 镜像裁剪（`pnpm deploy`）与 GitHub Actions CI 流水线（留待 `L40`） |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能向别人说清全栈团队为什么从“前后端分仓库复制 DTO（Polyrepo）”演进到 **pnpm Monorepo**，以及 `workspace:*` 协议与防幽灵依赖（Phantom Dependencies）的底层原理。
2. 能按照“应用层（`apps/*`）单向依赖共享包层（`packages/*`）”的**有向无环图（DAG）拓扑原则**设计多包目录结构，并能用自动化拓扑门禁识别循环依赖与违规跨层引用。
3. 能独立编写零运行环境污染的共享契约包（`packages/shared-contracts`），配置 `package.json` 的 `exports` 显式入口，通过 Zod Schema + `z.infer` 实现“后端改字段，前端编译立刻报错”的全链路类型联动。
4. 能在 `projects/p5-teamflow-saas` 中跑通 `shared-contracts`、`apps/api`、`apps/web` 三包联动与边界守卫脚本，并学会用项目级 `AGENTS.md` 架构边界规则约束 AI 协作（迈入企业实战期 Stage 3）。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：全栈契约漂移痛点与 Monorepo 价值"] --> K2["核心点 2：pnpm Workspace、workspace:* 与防幽灵依赖"]
  K2 --> K3["核心点 3：多包拆分原则、DAG 依赖拓扑与循环依赖拦截"]
  K3 --> K4["核心点 4：共享契约包设计（exports + 零环境污染 + Zod SSOT）"]
  K4 --> K5["核心点 5：工程期 AI 治理（项目级 AGENTS.md + 自动化边界门禁）"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 全栈契约漂移痛点：为什么前后端各抄一份类型必炸线上 | `L1 基础事实` | 真实事故故事 + 反例对照 | 与核心点 4 合并入 `L32-D01` |
| 2 | pnpm Workspace 与 `workspace:*` 协议、软链接直连及防幽灵依赖 | `L2 抽象模型` | 生活类比 + Mermaid 图解 + 真实 `projects/p5-teamflow-saas` 验证 | 在 P5 中实测落地 |
| 3 | 多包拆分原则（`apps/` vs `packages/`）与 DAG 依赖拓扑/环检测 | `L3 反直觉陷阱` | 生活类比 + Mermaid 拓扑图 + 独立 Demo + 改错实验 | **是（`L32-D02`）** |
| 4 | 共享契约包（`shared-contracts`）：`exports` 显式入口、环境无关性与 Zod SSOT | `L3 反直觉陷阱` | 生活类比 + 独立 Demo + 改错实验 | **是（`L32-D01`）** |
| 5 | 企业实战期（Stage 3）AI 协作规范：项目级 `AGENTS.md` 与自动化边界门禁 | `L2 抽象模型` | 规则清单 + P5 落地 `AGENTS.md` 与 `check-boundaries.mjs` | 在 P5 中实测落地 |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：误以为 Monorepo 就是“把所有代码揉进一个大文件夹里随便 `../../../` 相对路径互相引用”
- **错误直觉**：既然前端和后端都在同一个仓库里了，直接在 `apps/web/src/App.tsx` 里写 `import { TaskDto } from "../../api/src/task.ts"` 不就省事了吗？干嘛还要建 `packages/shared-contracts` 和配置 `workspace:*`？
- **高频卡壳场景**：用相对路径跨项目引用后端源码后，前端打包器（Vite）意外把后端的 `node:fs` 或 Prisma/NestJS 依赖也卷进浏览器包，直接报错或打包失败；而且一旦后端重构目录路径，前端瞬间大面积碎裂。
- **生活化类比**：把一家公司的研发部（`apps/api`）、设计部（`apps/web`）和公共行政标准库（`packages/shared-contracts`）放在同一栋写字楼（Monorepo）里办公，是为了协作高效，但并不意味着设计部可以翻窗户直接爬进研发部的工位拿半成品草稿；大家必须通过行政标准库盖章发布的标准表格（`package.json` `exports`）协作。
- **类比边界提醒**：写字楼里翻窗只是违反管理规定，而在 Node.js/TypeScript 中，跨包绕过 `exports` 还会导致运行时模块解析失败、环境变量/内置模块污染以及构建缓存失效。

### 盲区 2：看不懂 `"workspace:*"` 到底是什么版本号，担心它需要发到 npm 公网才能用
- **错误直觉**：看到 `package.json` 里写着 `"@ts-expert/p5-shared-contracts": "workspace:*"`，以为 `pnpm install` 会去外网 npm 仓库下载这个包，于是担心“我还没发布到 npm，肯定会报 404”。
- **高频卡壳场景**：忘记在根 `pnpm-workspace.yaml` 声明子包路径，或者修改了子包 `package.json` 的 `name` 却忘了同步消费端的依赖名，导致 `pnpm install` 报 `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`。
- **生活化类比**：普通版本号（如 `"zod": "^3.24.2"`）像“去外卖平台下单采购外部食材”，而 `"workspace:*"` 像“直接从自家后院菜园现摘”——pnpm 在本地 `node_modules` 里放了一张指向自家仓库对应目录的快捷方式（符号链接 Symlink），不走外网，菜园里刚改的源码，厨房这边立刻同步生效。
- **类比边界提醒**：如果未来真的要把某个共享包发布到公开 npm 仓库，`pnpm publish` 会自动把 `workspace:*` 替换成具体语义化版本号（如 `^0.1.0`）；仅在本地私有 Monorepo 中，它永远解析为本地工作区符号链接。

### 盲区 3：觉得“幽灵依赖（Phantom Dependencies）”离自己很远，不理解 pnpm 为什么管得那么严
- **错误直觉**：以前用 npm 时，明明自己 `package.json` 里没写某个工具库，但代码里 `import` 竟然能跑通，觉得“能跑就行”，反而嫌 pnpm 报错 `Cannot find package` 太麻烦。
- **高频卡壳场景**：`apps/api` 依赖了 `shared-contracts`，而 `shared-contracts` 依赖了 `zod`。如果在 `apps/api` 中直接 `import { z } from "zod"` 却没有把 `zod` 写进 `apps/api/package.json`，在 pnpm 严格的 `.pnpm` 非扁平结构下会直接报错，新手往往一头雾水：“明明 `shared-contracts` 已经装了 `zod`，为什么我用不了？”
- **生活化类比**：幽灵依赖就像“你室友订了牛奶放冰箱里，你没自己订却天天顺手喝”。哪天室友搬走或换了酸奶（依赖升级或替换），你早上起来直接断粮崩溃。pnpm 的严格隔离相当于给每个室友发了带锁的独立隔层：你想喝什么，必须在自己的清单（`package.json`）里显式登记。
- **类比边界提醒**：pnpm 虽然在逻辑上隔离了各包的 `node_modules` 访问权限，但底层在磁盘上通过内容寻址存储（Content-Addressable Store）与硬链接共享同一份物理文件，并不会把同一份依赖复制十几份浪费硬盘空间。

### 盲区 4：往 `shared-contracts` 里塞后端数据库类型、Node 内置模块或前端 React 组件，导致双端污染
- **错误直觉**：既然 `shared-contracts` 是共享包，那把 Prisma 生成的 `Task` 类型、`node:crypto` 的 UUID 函数、或者前端表格颜色样式也一起丢进去，岂不是更“复用”？
- **高频卡壳场景**：一旦 `shared-contracts` 引入了 `node:crypto` 或 `@prisma/client`，前端浏览器构建直接报 `Module "node:crypto" has been externalized for browser compatibility`；一旦引入了 `react`，后端服务安装一堆前端依赖且类型冲突。
- **生活化类比**：`shared-contracts` 是外交官使用的“纯文本外交照会模板”，里面只能写双方都认得的标准格式（纯 TypeScript 类型、纯 Zod 校验规则、纯常量与错误码），绝对不能把某一方的本地硬件（Node 文件系统或浏览器 DOM）塞进信封里寄过去。
- **类比边界提醒**：如果确实存在仅前端复用的 UI 组件或仅后端复用的 DB 工具，企业 Monorepo 会单独拆出 `packages/ui`（前端专用）或 `packages/db`（后端专用），绝不把它们混进前后端公共契约包。

---

## 5. 最小化独立 Demo 详细规划

### Demo 1：`demos/L32-D01-shared-contract-drift/`
- **包名**：`@ts-expert/demo-l32-d01-shared-contract-drift`
- **单一教学目标**：对比“前后端手抄两份独立接口类型（契约漂移导致运行时白屏）”与“共用单一 Zod Schema + `z.infer` 契约源（一处改动、双端编译期立刻报错）”。
- **剥离的噪音与预计规模**：不引入 HTTP 服务器、数据库或 React；使用 3 个极简角色文件模拟多包契约协作（`src/contracts.ts` 共享契约、`src/api-producer.ts` 后端出参生产者、`src/web-consumer.ts` 前端消费者）+ `src/index.ts` 入口 + `src/index.test.ts`（3 条 Vitest 单测），核心代码总计约 105 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L32`
- **预期输出结构**：
  - `=== 实验 1（反例）：前后端手抄类型发生契约漂移，编译全绿但前端运行期崩溃 ===`
  - `=== 实验 2（正例）：共用 Zod 契约源（z.infer），前后端类型与运行时校验双重对齐 ===`
  - `=== 实验 3：运行时边界防御——共享 Schema 拦截后端异常脏字段 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：打开 `demos/L32-D01-shared-contract-drift/src/contracts.ts`，将 `TaskSummarySchema` 中的字段名 `assigneeName` 临时改名为 `ownerName`，然后运行 `pnpm --filter @ts-expert/demo-l32-d01-shared-contract-drift run typecheck`。
  - **预期触发**：TypeScript 编译器立刻同时在 `src/api-producer.ts`（对象字面量多余属性 `TS2353`）和 `src/web-consumer.ts`（读取不存在属性 `TS2339`）报错。
  - **教学领悟**：共享契约包把“上线后前端白屏才发现字段改名”的灾难，彻底提前到开发者本地敲下保存键的编译期 0.5 秒内。

### Demo 2：`demos/L32-D02-workspace-topology-guard/`
- **包名**：`@ts-expert/demo-l32-d02-workspace-topology-guard`
- **单一教学目标**：用零依赖纯 TS 实现迷你 Monorepo 依赖拓扑分析器（Kahn 拓扑排序 + 环检测 + 层级方向规则 + 幽灵依赖检查），直观证明为什么 Monorepo 必须保持单向无环图（DAG）。
- **剥离的噪音与预计规模**：不依赖磁盘扫描或外部 CLI 工具，直接用内存中的包声明清单模拟真实 Monorepo 依赖图；单文件 `src/index.ts`（约 110 行）+ `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L32`
- **预期输出结构**：
  - `=== 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===`（输出 `shared-contracts -> api, web`）
  - `=== 实验 2：包级循环依赖检测（Cycle Detection）===`（精准打印成环包集合）
  - `=== 实验 3：层级方向违规与幽灵依赖（Phantom Dependency）拦截 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：在 `demos/L32-D02-workspace-topology-guard/src/index.ts` 的 `HEALTHY_WORKSPACE` 数组中，把 `@teamflow/shared-contracts` 的 `dependencies` 从 `[]` 临时改为 `["@teamflow/api"]`（制造反向依赖与环），再运行 `pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run start`。
  - **预期触发**：实验 1 不再输出合法构建顺序，而是立刻命中“层级越界（`package` 禁止依赖 `app`）”与“检测到循环依赖（Cycle）”，门禁判定失败。
  - **教学领悟**：为什么不能让共享包反向依赖应用包，以及中大型团队如何用 100 行自动化脚本把架构纪律变成“不可绕过的 CI 门禁”。

---

## 6. 实战项目增量规划（正式初始化 `P5`）

- **目标项目**：`projects/p5-teamflow-saas/`（TeamFlow 多租户研发协作与工单流转 SaaS 平台）
- **拟新增文件清单**：
  - `[新增]` `projects/p5-teamflow-saas/package.json` — 项目根包 `@ts-expert/p5-teamflow-saas`，提供 `typecheck`、`check:boundaries` 与跨子包验证便捷脚本
  - `[新增]` `projects/p5-teamflow-saas/tsconfig.json` — 继承 `../../tsconfig.base.json`（`"files": []`）满足根工作区校验契约
  - `[新增]` `projects/p5-teamflow-saas/AGENTS.md` — **项目级 AI 架构边界与工程宪法**（锁定分包方向、`workspace:*` 规则、零 `any`、Spec 先行与禁止跨包相对路径导入）
  - `[新增]` `projects/p5-teamflow-saas/README.md` — P5 Monorepo 目录结构、依赖拓扑图与本地校验命令指南
  - `[新增]` `projects/p5-teamflow-saas/scripts/check-boundaries.mjs` — 自动化架构边界守卫脚本（真实扫描 `apps/*` 与 `packages/*` 的 `package.json` 与 `src/` 导入语句，拦截跨包相对路径 `../` 翻墙、层级反向依赖、循环依赖、以及 `shared-contracts` 中的 Node/DOM 污染）
  - `[新增]` `projects/p5-teamflow-saas/packages/shared-contracts/` — `@ts-expert/p5-shared-contracts` 共享契约包：
    - `package.json`（配置显式 `exports` 入口，仅依赖 `zod`，零 Node/React 污染）
    - `tsconfig.json`（继承 `../../../../tsconfig.base.json`）
    - `src/error-codes.ts`（统一业务错误码与 RFC 7807 `ProblemDetailsSchema`）
    - `src/task-contract.ts`（工单状态/优先级枚举、`CreateTaskInputSchema`、`TaskDtoSchema`、`HealthSummarySchema` 与 `z.infer` 导出）
    - `src/index.ts`（受控公共出口）
    - `src/index.test.ts`（契约边界单测）
  - `[新增]` `projects/p5-teamflow-saas/apps/api/` — `@ts-expert/p5-api` 后端契约消费与生产骨架：
    - `package.json`（通过 `"@ts-expert/p5-shared-contracts": "workspace:*"` 消费契约包）
    - `tsconfig.json`
    - `src/task-catalog.service.ts`（用 `CreateTaskInputSchema` 校验入参、按 `TaskDtoSchema` 返回出参并按统一错误码拒绝非法输入）
    - `src/index.ts`
    - `src/task-catalog.service.test.ts`（Vitest 单测）
  - `[新增]` `projects/p5-teamflow-saas/apps/web/` — `@ts-expert/p5-web` 前端契约消费骨架：
    - `package.json`（通过 `"@ts-expert/p5-shared-contracts": "workspace:*"` 消费契约包）
    - `tsconfig.json`
    - `src/task-view-model.ts`（基于共享 `TaskDto`、`TaskStatus`、`TaskPriority`、`TEAMFLOW_ERROR_CODES` 构建强类型卡片视图模型与穷尽中文标签表）
    - `src/index.ts`
    - `src/task-view-model.test.ts`（Vitest 单测）
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries` → 校验 3 个子包依赖拓扑为健康 DAG、0 违规导入、0 环境污染
  - `pnpm --filter @ts-expert/p5-shared-contracts run typecheck` && `test` → 全绿
  - `pnpm --filter @ts-expert/p5-api run typecheck` && `test` → 全绿
  - `pnpm --filter @ts-expert/p5-web run typecheck` && `test` → 全绿
  - `pnpm run verify:all` → 全仓回归全绿

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

> 已核对 `docs/glossary.md`：`Monorepo`（L01）、`循环依赖`（L11/L25）、`DAG`（L25）、`契约漂移`与`单一真相源`（L24）此前已登记；以下为本课首次深度引入的新工程术语：

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **多仓库模式（Polyrepo）** | 第 2 节 | 把前端、后端、公共库分别放进多个独立 Git 仓库维护的传统组织方式，跨端改接口需要多仓库串联发版 |
| **工作区协议（`workspace:*`）** | 第 3.2 节 | pnpm 在 `package.json` 中声明“直接链接本仓库内同名子包”的专用版本号协议，走本地软链接而非外网下载 |
| **符号链接与硬链接（Symlink / Hard Link）** | 第 3.2 节 | 符号链接是“指向另一路径的快捷方式”，硬链接是“多处共享同一份磁盘文件实体”；pnpm 靠二者实现既省硬盘又隔离依赖 |
| **幽灵依赖（Phantom Dependencies）** | 第 3.2 节 | 没在自己 `package.json` 声明、却因传统包管理器扁平提升（Hoisting）而侥幸 `import` 成功的隐蔽隐患依赖 |
| **依赖提升（Dependency Hoisting）** | 第 3.2 节 | npm/旧版 Yarn 把子包的间接依赖一股脑提升到根目录 `node_modules` 的策略，虽减少重复嵌套但会滋生幽灵依赖 |
| **拓扑排序（Topological Sort）** | 第 3.3 节 | 按“先上游被依赖者、后下游消费者”的顺序把有向无环图排成一条线性构建队列的算法（如 Kahn 算法） |
| **包导出映射（`package.json` `exports`）** | 第 3.4 节 | 现代 Node.js/TS 用来精确规定“外部包只允许从哪些入口路径导入、屏蔽内部私密文件”的官方白名单字段 |
| **内部即时包（Internal Just-in-Time Package）** | 第 3.4 节 | Monorepo 内专供同仓子包消费、直接导出 TypeScript 源码入口而无需每次改动都手工先编译 `dist/` 的共享包模式 |
| **架构边界门禁（Architecture Boundary Guard）** | 第 3.5 节 | 通过脚本或 Lint 规则在本地与 CI 自动拦截跨包相对路径导入、反向依赖与循环依赖的确定性护栏 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：Polyrepo 契约漂移惨案 vs Monorepo 共享契约包单一真相源对照图；
  2. `flowchart TD`：P5 TeamFlow Monorepo 分层依赖拓扑（DAG）与禁止箭头红线图（`apps/web` & `apps/api` → `packages/shared-contracts`，严禁反向与平级直连）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`：工作区找不到 `workspace:*` 声明的包（`pnpm-workspace.yaml` 漏配或包名拼错）；
  2. `Cannot find package 'zod'`（在子包直接用间接依赖触发幽灵依赖拦截）：忘记在消费包自己的 `package.json` 显式声明依赖；
  3. 前端引入 `shared-contracts` 时报 `Module "node:..." has been externalized` 或 `TS2307`：共享包里混入了 Node 专用模块或 `exports` 字段配置错误。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：`workspace:*` 与幽灵依赖原理；`apps/` 与 `packages/` 单向依赖方向与环境污染红线；
  - 排错/读代码题（2 题）：识破跨包 `../../../apps/api` 翻墙导入隐患；识破 `package.json` 包级循环依赖死锁；
  - 动手拓展题（1 题）：为 `projects/p5-teamflow-saas/packages/shared-contracts` 新增一个字段（如 `estimatedHours`），观察并同步适配 `apps/api` 与 `apps/web` 的编译期与测试全链路。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` **阶段三：企业实战期 Stage 3**）：
  - 正式进入“Spec/Rules 与自动化门禁驱动开发”阶段：学会先编写项目级 `AGENTS.md` 锁死 Monorepo 分包规则与依赖方向，再用 `check:boundaries` + `tsc` + `vitest` 护栏约束 AI，严禁允许 AI 绕过 `shared-contracts` 跨包相对路径导入或擅自修改架构边界脚本以凑通过。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（2 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
