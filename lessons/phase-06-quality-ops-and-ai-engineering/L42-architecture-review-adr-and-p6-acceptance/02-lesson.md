# `L42`：资深全栈架构师结业综合验收：技术选型、架构评审与系统演进思维（P6 验收）

> **所属阶段**：`Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化`（全套教程收官课） | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L41（Spec/Rules 驱动开发、AI Code Review 与安全治理）](../L41-ai-spec-driven-dev-and-code-review/02-lesson.md) | **关联 Demo**：`demos/L42-D01-adr-and-tradeoff-matrix`、`demos/L42-D02-monolith-to-microservices-evolution` | **关联项目**：`projects/p6-ai-spec-ops-platform`（正式结项验收 `ACCEPTED`）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 能用大白话说清 **RFC（架构征求意见稿）** 与 **ADR（架构决策记录）** 的分工与不可变档案纪律，独立写出包含“上下文、备选方案、决策、正负代价、复审触发条件”的企业级标准 ADR。
- [ ] 能用 **技术选型权衡矩阵（Trade-off Matrix）+ 硬性否决项（Kill Criteria）** 科学对比候选方案（如 Fastify vs NestJS、Prisma vs Drizzle、共享表 vs 独立库），彻底识破 **简历驱动开发（RDD）** 与“唯总分论”陷阱。
- [ ] 能根据团队人数、专职运维人手、发布冲突率与热点流量倍率四维指标，判断系统应坚守 **模块化单体** 还是采用 **绞杀者模式（Strangler Fig）** 抽离单个 **限界上下文**，避开小团队盲目微服务的 **分布式运维税**。
- [ ] 能完整跑通 `P6` 终极结业综合验收套件（ADR 自动化门禁 + 测试金字塔 + 性能压测 SLO + 容器/CI 交付审计 + AI 安全扫描门禁），并能用 **STAR 架构叙事法** 在大厂面试或晋升答辩中讲清自己的全栈架构价值。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与上一课 `P6` 状态正常：

```powershell
node -v
pnpm -v
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么会写全栈代码，离“资深架构师”还差最后一块拼图？

想象一个在真实职场里反复上演的场景：

小陈是个非常勤奋的工程师，React、NestJS、Prisma、Docker、Playwright 全都会写。今年公司拿到一笔天使轮融资，组建了 **5 人研发团队**做一款多租户 SaaS 工单系统，老板任命小陈负责技术选型。

小陈心想：“我在技术文章里看到大厂全都在用微服务，每个客户配独立物理库也显得特别安全！”于是他没有写任何设计文档，口头拍板把 5 个人的小项目拆成了 **8 个独立微服务仓库**，还计划给每个 B2B 租户建独立数据库。

三个月后，项目彻底陷入泥潭：
- 改一个工单字段要同时提 4 个仓库的 PR，稍微漏发一个线上就 `500`；
- 原本进程内 `0.1ms` 的函数调用，变成跨服务 HTTP 调用后延迟暴涨到 `18ms+`，还频繁出现网络超时和分布式数据不一致；
- 5 个人没有专职运维，每周一半以上时间都在修 CI、追跨服务日志和给 30 个租户库手工跑迁移；
- 半年后新来的同事问：“当初为什么这么拆？”——没人记得，因为当初只在微信群里口头聊了十分钟。

这个翻车案例揭示了一个残酷真相：**初级工程师比拼的是“会不会用某个框架写功能”，而资深全栈工程师与架构师的核心护城河，是在资源有限的现实约束下做出“可解释、可追溯、可演进”的工程权衡。** 今天这最后一课，我们就把这套架构决策、系统演进与终极验收思维彻底装进你的大脑。

---

## 3. 核心概念精讲

### 3.1 RFC 与 ADR：告别口头拍板与“失忆代码库”

> **新术语解释**：
> - **架构征求意见稿（RFC, Request for Comments）** —— 在正式动工写代码之前，发给团队成员集体挑刺、讨论备选方案的设计提案文档。
> - **架构决策记录（ADR, Architecture Decision Record）** —— 方案拍板后随源码存入 Git（通常位于 `docs/adr/`）的轻量级**不可变档案**，专门记录“当时遇到什么约束、对比过哪些方案、最终选了谁、愿意承受什么代价、未来什么条件下重新推翻”。

**生活化类比**：
RFC 就像家里装修前画给全家人讨论的**装修设计草案**，大家可以在动工前吵清楚“要不要打通阳台、预算超了怎么办”；而 ADR 就像病人医院里的**不可篡改历次门诊病历**——记录每次下诊断时“什么症状、备选哪几种药、最终开了什么药、已知有哪些副作用”。

如果半年后病情变化需要换药，医生**绝不会拿涂改液刮掉半年前的旧病历**，而是新写一页病历 `ADR-005`，并把旧的 `ADR-001` 状态标为 `Superseded by ADR-005`（已被替代）。这样一年后接手项目的任何新人，翻一遍 `docs/adr/` 就能瞬间看懂整个系统的来龙去脉，不会随手“重构”把前人踩过的深坑重新挖出来。

```mermaid
flowchart LR
  A["1. 发现重大技术难题<br/>(选型/隔离/拆分)"] --> B["2. 撰写轻量 RFC<br/>团队异步挑刺评审"]
  B --> C{"达成共识?"}
  C -- "否：补充压测/备选" --> B
  C -- "是：落盘标准 ADR" --> D["3. 归档 docs/adr/ADR-001.md<br/>状态: Accepted (不可篡改)"]
  D --> E["4. 未来触发量化复审阈值"]
  E --> F["5. 新增 ADR-002<br/>旧文档标为 Superseded by ADR-002"]
```

> **类比边界提醒**：门诊病历只靠医生自觉手写；而在企业级软件工程中，ADR 是存放在 Git 仓库里的 Markdown 文件，我们完全可以用自动化脚本（例如今天 `P6` 新增的 `adr-audit.ts`）在 CI 里强制检查每一份 ADR 是否漏写了“备选方案”或“负面代价”，防止团队写应付差事的空壳文档。

---

### 3.2 技术选型权衡矩阵（Trade-off Matrix）与硬性否决项（Kill Criteria）

> **新术语解释**：
> - **简历驱动开发（RDD, Resume-Driven Development）** —— 不顾当前团队人数、预算与业务规模，只为了把热门高大上技术名词写进个人简历而强行引入复杂架构的反模式。
> - **技术选型权衡矩阵（Trade-off Matrix & Kill Criteria）** —— 给多个候选技术按核心维度（如安全隔离、运维成本、查询性能、研发效率）分配权重并打分，同时设置“低于安全/成本底线即一票淘汰”的**硬性否决项**的理性决策工具。

**生活化类比**：
买一辆全家日常通勤的车，你不会直接按“百公里加速最快”去买一辆 F1 赛车。虽然 F1 在速度维度拿满分，但它在“能否合法上路”“能否坐 4 个人”“小区减速带会不会托底”这些**一票否决项（Kill Criteria）**上直接不及格。同样，在给 8 人团队选多租户数据库方案时，哪怕“每租户独立物理库”的隔离度拿了 10 分，但它的运维复杂度远超团队承受底线，就会被硬性否决项直接淘汰。

回望我们前 41 课走过的两大经典选型，其实背后全是这套权衡逻辑：

| 选型议题 | 选项 A | 选项 B | 真实工程权衡结论（无银弹） |
| :--- | :--- | :--- | :--- |
| **后端框架（P3 vs P4）** | **Fastify**（轻量插件化） | **NestJS**（IoC/DI 强规范） | 1–5 人快速 API / 网关 / 极低冷启动选 **Fastify**；中大型多人团队、需要统一管道/权限/模块边界选 **NestJS（底层配 FastifyAdapter）** |
| **数据库访问（L30）** | **Prisma**（声明式 Schema + 迁移强生态） | **Drizzle**（贴近原生 SQL + 极轻量） | 常规企业 CRUD 与快速迭代选 **Prisma**；复杂报表聚合、Edge 无服务环境或对 SQL 执行计划极致掌控选 **Drizzle**（或 Prisma + 参数化原生 SQL 互补） |
| **多租户隔离（L34/P5）** | **共享库共享表 + RLS** | **每租户独立物理库** | 中小 B2B 租户默认选 **共享表 + `AsyncLocalStorage` + `FORCE RLS`**；仅对签了物理隔离合规合同的付费大客户路由独立库 |

> **类比边界提醒**：买车通常是一锤子买卖，买了轿车很难中途改装成卡车；但软件架构只要守住内部模块化边界（例如 `P5` 的 `packages/shared-contracts` 与 `check-boundaries.mjs`），今天选了务实方案，未来业务真正爆发时依然可以平滑升级，绝不需要在第一天就把未来五年的复杂性提前买单。

---

### 3.3 系统演进的真实触发条件：单体 → 模块化单体 → 绞杀者按需拆服务

> **新术语解释**：
> - **模块化单体（Modular Monolith）** —— 最终只打包运行在单个部署进程内，但代码内部按业务领域严格划分包边界与依赖门禁的现代架构（例如我们的 `P5` Monorepo 与 `P6` 分层工程）。
> - **分布式运维税（Distributed Systems Tax）** —— 把进程内 `0.1ms` 的本地函数调用拆成跨进程网络微服务后，必须额外支付的序列化开销、超时重试、链路追踪、分布式事务与多仓库协调发布成本。
> - **康威定律（Conway's Law）** —— 任何组织设计出来的软件架构，最终都会不可避免地映射出该组织内部的团队沟通结构（5 人小团队硬拆 10 个微服务必然违背康威定律导致沟通内耗）。
> - **限界上下文（Bounded Context）** —— 一块业务边界清晰、核心概念自洽的独立子域（如工单流转域、SLA 告警域、财务计费域），它是划清模块边界与未来拆服务的天然切分线。
> - **绞杀者模式（Strangler Fig Pattern）** —— 演进旧系统时不搞高危的“全盘推倒重写”，而是像热带绞杀榕一样，只把最烫手的单个限界上下文（如 10 倍流量的报表导出模块）抽离成独立服务并逐步切流替代。

**生活化类比**：
一家每天卖 200 份盖浇饭的 5 人餐馆，切菜、炒菜、装盘在同一个后厨的干净隔间里顺手递过去只要 1 秒（**模块化单体**）。如果老板为了显得气派，强行把洗菜、切菜、炒菜拆成 4 栋相隔 3 公里的独立大楼，每次炒菜还得叫货车跨楼运菜（**分布式运维税**），客人等两小时都吃不上饭。等到某天店里的“爆款外卖打包线”单日订单暴涨 10 倍、堵死了整个后厨通道时，再只把“外卖打包线”单独搬到隔壁铺面（**绞杀者模式抽离单个限界上下文**）。

```mermaid
flowchart TD
  S0["起点：5–15 人全栈团队"] --> S1["默认首选：模块化单体<br/>pnpm Monorepo + 依赖边界门禁<br/>(跨模块 ~0.1ms, 运维税 ~5%)"]
  S1 --> C1{"单一热点子域流量 >= 8x<br/>或局部扩容受阻?"}
  C1 -- "否" --> S1
  C1 -- "是 (团队 >= 12 人)" --> S2["阶段 2：绞杀者模式按需抽离<br/>仅抽离 1 个热点限界上下文<br/>其余业务维持单体低延迟"]
  S2 --> C2{"团队 >= 35 人 + 专职 SRE（站点可靠性/专职运维工程师）>= 3<br/>且主分支发布冲突率 >= 45%?"}
  C2 -- "否" --> S2
  C2 -- "是" --> S3["阶段 3：多限界上下文微服务<br/>独立代码库 / 独立数据 / 完善可观测"]
```

> **类比边界提醒**：反对过早拆微服务，**绝不等于**支持把代码写成一锅乱炖的“大泥球单体（Big Ball of Mud）”。如果单体内部没有依赖边界门禁，大家互相乱引底层表和私有函数，那它既没有微服务的独立扩容能力，以后想按绞杀者模式抽离也会寸步难行。

---

## 4. 最小化独立 Demo 演练

> 下面我们用两个零外部依赖的纯 TypeScript 独立 Demo，把“ADR 门禁 + 权衡矩阵”与“单体到微服务演进触发门槛”变成可运行、可单测、可动手改错的直观实验。

### 4.1 Demo 1：企业级 ADR 正反样例门禁与技术选型权衡矩阵

- **所在目录**：`demos/L42-D01-adr-and-tradeoff-matrix/`
- **本 Demo 只讲透一件事**：对照“拍脑袋反例 ADR”与“标准正例 ADR”的自动化门禁审计，并验证硬性否决项（Kill Criteria）如何一票淘汰高总分但不达底线的方案。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run typecheck
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run test
pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== [实验 1] 企业级 ADR 正反样例自动化门禁对照 ===
[反例 ADR-BAD] 违规数=5: ADR_CONTEXT_TOO_SHORT, ADR_INSUFFICIENT_OPTIONS, ADR_MISSING_DECISION, ADR_MISSING_NEGATIVE_CONSEQUENCES, ADR_MISSING_REVIEW_TRIGGERS
[正例 ADR-001] 违规数=0: 通过全部架构决策门禁

=== [实验 2] 技术选型加权矩阵 + 硬性否决项 (Kill Criteria) ===
- 共享库共享表 + RLS | 加权分=8.8 | 状态=通过
- 单库多 Schema 隔离 | 加权分=6.8 | 状态=一票淘汰(opsSimplicity (5 < 6))
- 每租户独立物理库 | 加权分=6.8 | 状态=一票淘汰(opsSimplicity (3 < 6))
=> 最终推荐方案：共享库共享表 + RLS (8.8 分)
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L42-D01-adr-and-tradeoff-matrix/src/index.ts`（共 116 行，完整源码如下）：

```ts
import { pathToFileURL } from "node:url";

export type AdrStatus = "Proposed" | "Accepted" | "Deprecated" | "Superseded";
export type ScoreDimension = "tenantIsolation" | "opsSimplicity" | "queryPerformance" | "teamVelocity";

export interface AdrRecord {
  readonly id: string;
  readonly title: string;
  readonly status: AdrStatus;
  readonly context: string;
  readonly optionsConsidered: readonly string[];
  readonly decision: string;
  readonly consequences: { readonly positive: readonly string[]; readonly negative: readonly string[] };
  readonly reviewTriggers: readonly string[];
  readonly supersededBy?: string;
}

export interface CandidateOption {
  readonly id: string;
  readonly name: string;
  readonly scores: Readonly<Record<ScoreDimension, number>>;
}

export interface EvaluatedOption {
  readonly id: string;
  readonly name: string;
  readonly weightedScore: number;
  readonly failedKillCriteria: readonly string[];
  readonly eligible: boolean;
}

// 1. 企业级 ADR 结构完整性门禁：拒绝“只报喜不报忧”和“无备选方案”的拍脑袋文档
export function auditAdrRecord(adr: AdrRecord): readonly string[] {
  const issues: string[] = [];
  if (adr.context.trim().length < 20) issues.push("ADR_CONTEXT_TOO_SHORT");
  if (adr.optionsConsidered.length < 2) issues.push("ADR_INSUFFICIENT_OPTIONS");
  if (adr.decision.trim().length < 10) issues.push("ADR_MISSING_DECISION");
  if (adr.consequences.positive.length === 0) issues.push("ADR_MISSING_POSITIVE_CONSEQUENCES");
  if (adr.consequences.negative.length === 0) issues.push("ADR_MISSING_NEGATIVE_CONSEQUENCES");
  if (adr.reviewTriggers.length === 0) issues.push("ADR_MISSING_REVIEW_TRIGGERS");
  if (adr.status === "Superseded" && !adr.supersededBy?.trim()) issues.push("ADR_SUPERSEDED_WITHOUT_TARGET");
  return issues;
}

// 2. 技术选型加权矩阵 + 硬性否决项（Kill Criteria）：不达底线直接一票淘汰
export function evaluateTradeoffMatrix(
  options: readonly CandidateOption[],
  weights: Readonly<Record<ScoreDimension, number>>,
  killMinScores: Partial<Readonly<Record<ScoreDimension, number>>>,
): { readonly ranked: readonly EvaluatedOption[]; readonly recommended: EvaluatedOption | null } {
  const dims: readonly ScoreDimension[] = ["tenantIsolation", "opsSimplicity", "queryPerformance", "teamVelocity"];
  const ranked = options
    .map((option): EvaluatedOption => {
      const weightedScore = Number(dims.reduce((sum, d) => sum + option.scores[d] * weights[d], 0).toFixed(2));
      const failedKillCriteria = dims.flatMap((d) => {
        const min = killMinScores[d];
        return min !== undefined && option.scores[d] < min ? [`${d} (${option.scores[d]} < ${min})`] : [];
      });
      return { id: option.id, name: option.name, weightedScore, failedKillCriteria, eligible: failedKillCriteria.length === 0 };
    })
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.weightedScore - a.weightedScore);

  return { ranked, recommended: ranked.find((item) => item.eligible) ?? null };
}

export const BAD_ADR: AdrRecord = {
  id: "ADR-BAD",
  title: "所有客户都建独立数据库",
  status: "Accepted",
  context: "大厂都这么做",
  optionsConsidered: ["租户独立物理库"],
  decision: "直接上独立库",
  consequences: { positive: ["听起来高级"], negative: [] },
  reviewTriggers: [],
};

export const GOOD_ADR: AdrRecord = {
  id: "ADR-001",
  title: "采用共享库共享表 + tenantId/RLS 作为多租户默认隔离策略",
  status: "Accepted",
  context: "8 人全栈团队服务 120 家中小 B2B 租户，需兼顾零串味安全隔离与分钟级 Schema 迁移效率。",
  optionsConsidered: ["共享库共享表 + tenantId/RLS", "单库多 Schema", "每租户独立物理库"],
  decision: "默认采用共享库共享表 + AsyncLocalStorage + PostgreSQL FORCE RLS，高合规大客户支持独立集群扩展。",
  consequences: {
    positive: ["120 家租户一次迁移完成，连接池复用率高", "成本仅为独立物理库的 1/12"],
    negative: ["必须强制门禁拦截裸 SQL 漏带 tenantId", "超大租户可能产生邻居噪音，需限流或后续迁出"],
  },
  reviewTriggers: ["单个大客户合同强制要求物理隔离", "单表数据量突破 5000 万行且出现明显跨租户 I/O 干扰"],
};

export const TENANCY_WEIGHTS: Readonly<Record<ScoreDimension, number>> = {
  tenantIsolation: 0.35, opsSimplicity: 0.3, queryPerformance: 0.2, teamVelocity: 0.15,
};
export const TENANCY_KILL_CRITERIA: Partial<Readonly<Record<ScoreDimension, number>>> = {
  tenantIsolation: 7, opsSimplicity: 6,
};
export const TENANCY_OPTIONS: readonly CandidateOption[] = [
  { id: "shared-table-rls", name: "共享库共享表 + RLS", scores: { tenantIsolation: 9, opsSimplicity: 9, queryPerformance: 8, teamVelocity: 9 } },
  { id: "schema-per-tenant", name: "单库多 Schema 隔离", scores: { tenantIsolation: 8, opsSimplicity: 5, queryPerformance: 8, teamVelocity: 6 } },
  { id: "db-per-tenant", name: "每租户独立物理库", scores: { tenantIsolation: 10, opsSimplicity: 3, queryPerformance: 9, teamVelocity: 4 } },
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("=== [实验 1] 企业级 ADR 正反样例自动化门禁对照 ===");
  console.log(`[反例 ${BAD_ADR.id}] 违规数=${auditAdrRecord(BAD_ADR).length}:`, auditAdrRecord(BAD_ADR).join(", "));
  const goodIssues = auditAdrRecord(GOOD_ADR);
  console.log(`[正例 ${GOOD_ADR.id}] 违规数=${goodIssues.length}: ${goodIssues.length === 0 ? "通过全部架构决策门禁" : goodIssues.join(", ")}`);

  console.log("\n=== [实验 2] 技术选型加权矩阵 + 硬性否决项 (Kill Criteria) ===");
  const { ranked, recommended } = evaluateTradeoffMatrix(TENANCY_OPTIONS, TENANCY_WEIGHTS, TENANCY_KILL_CRITERIA);
  for (const item of ranked) {
    const tag = item.eligible ? "通过" : `一票淘汰(${item.failedKillCriteria.join("; ")})`;
    console.log(`- ${item.name} | 加权分=${item.weightedScore} | 状态=${tag}`);
  }
  console.log(`=> 最终推荐方案：${recommended ? `${recommended.name} (${recommended.weightedScore} 分)` : "无合格方案"}`);
}
```

- **第 33–43 行在做什么**：`auditAdrRecord` 把好 ADR 的 7 条硬标准写成了代码规则——只要上下文太水、备选方案少于 2 个、隐瞒负面代价、没写复审触发条件，或者标成 `Superseded` 却不交代被哪份新 ADR 替代，都会被立即标红。
- **第 46–64 行在做什么**：`evaluateTradeoffMatrix` 先计算加权得分，再逐维核对 `killMinScores`。排序时优先把 `eligible: true`（未触碰底线）的方案排在前面，防止高分但违规的方案混进推荐位。

#### 第 3 步：动手改错实验（Break-It Lab）
> 现在请亲手制造两次“决策偷懒”，亲眼看看门禁是如何拦截的！

- **实验 A（隐瞒方案代价）**：
  1. 打开 `demos/L42-D01-adr-and-tradeoff-matrix/src/index.ts`，找到第 `86` 行 `GOOD_ADR.consequences.negative`；
  2. 把它临时清空为：`negative: [],`
  3. 运行 `pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run start`，你会看到：
     ```text
     [正例 ADR-001] 违规数=1: ADR_MISSING_NEGATIVE_CONSEQUENCES
     ```
  4. **底层启示**：任何不写负面代价的技术方案都是在向团队隐瞒风险。

- **实验 B（触碰硬性否决底线）**：
  1. 在同一个文件找到第 `98` 行 `shared-table-rls`，将 `tenantIsolation: 9` 改为 `tenantIsolation: 4`；
  2. 运行 `start`，你会看到：
     ```text
     - 共享库共享表 + RLS | 加权分=7.05 | 状态=一票淘汰(tenantIsolation (4 < 7))
     => 最终推荐方案：无合格方案
     ```
  3. **底层启示**：虽然它的加权分 `7.05` 依然全场最高，但安全隔离低于底线 `7`，被硬性否决项直接淘汰。
  4. **实验收尾**：将两处修改还原，运行 `pnpm --filter @ts-expert/demo-l42-d01-adr-and-tradeoff-matrix run test` 确认 3 条单测全绿。

---

### 4.2 Demo 2：单体到微服务演进门槛与分布式运维税模拟器

- **所在目录**：`demos/L42-D02-monolith-to-microservices-evolution/`
- **本 Demo 只讲透一件事**：用四维量化指标对比“模块化单体渐进演进”与“5 人团队强上微服务（RDD 反模式）”，直观暴露分布式运维税与绞杀者模式的触发条件。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run typecheck
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run test
pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== [实验 1] 理性渐进演进：初创期 vs 成长期 ===
- 阶段 A：5 人初创全栈团队 | 计划=modular-monolith | 推荐=modular-monolith | 跨模块耗时=0.1ms | 运维税=5% | 告警=无
- 阶段 B：16 人成长团队（报表导出流量 10x 峰值） | 计划=strangler-extract-subdomain | 推荐=strangler-extract-subdomain | 跨模块耗时=4.5ms | 运维税=14% | 告警=无

=== [实验 2] 简历驱动开发反例诊断：5 人团队强上微服务 ===
- 反例：5 人初创团队强上 8 个微服务（简历驱动开发）
  推荐=modular-monolith | 跨模块耗时=18ms | 分布式运维税=70%
  触发告警=PREMATURE_MICROSERVICES_TAX | 整改建议=立即叫停盲目微服务拆分，退回 pnpm Monorepo 模块化单体并补齐边界门禁
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L42-D02-monolith-to-microservices-evolution/src/index.ts`（共 111 行，完整源码如下）：

```ts
import { pathToFileURL } from "node:url";

export type ArchitectureStyle =
  | "big-ball-of-mud"
  | "modular-monolith"
  | "strangler-extract-subdomain"
  | "microservices";

export interface TeamEvolutionProfile {
  readonly label: string;
  readonly engineers: number;
  readonly dedicatedSreCount: number;
  readonly releaseConflictRatePercent: number;
  readonly hottestModuleTrafficMultiplier: number;
  readonly plannedArchitecture: ArchitectureStyle;
}

export interface EvolutionDiagnosis {
  readonly label: string;
  readonly recommended: ArchitectureStyle;
  readonly planned: ArchitectureStyle;
  readonly distributedTaxPercent: number;
  readonly avgCrossModuleCallMs: number;
  readonly alerts: readonly string[];
  readonly actionHint: string;
}

// 1. 根据团队规模、运维人手、发布冲突率与热点流量倍率，计算最合理的演进阶段
export function recommendArchitecture(profile: TeamEvolutionProfile): ArchitectureStyle {
  const needsIndependentScale = profile.hottestModuleTrafficMultiplier >= 8;
  const highReleaseContention = profile.releaseConflictRatePercent >= 45 && profile.engineers >= 20;

  if (profile.engineers >= 35 && profile.dedicatedSreCount >= 3 && highReleaseContention) {
    return "microservices";
  }
  if ((needsIndependentScale || highReleaseContention) && profile.engineers >= 12) {
    return "strangler-extract-subdomain";
  }
  return "modular-monolith";
}

// 2. 诊断计划架构与现实约束的错配，量化“分布式运维税”与告警码
export function diagnoseEvolution(profile: TeamEvolutionProfile): EvolutionDiagnosis {
  const recommended = recommendArchitecture(profile);
  const alerts: string[] = [];

  if (profile.plannedArchitecture === "big-ball-of-mud") {
    alerts.push("UNBOUNDED_MONOLITH_DECAY");
    if (profile.releaseConflictRatePercent >= 45) alerts.push("MONOLITH_RELEASE_CONTENTION");
  }
  if (profile.plannedArchitecture === "microservices" && (profile.engineers < 20 || profile.dedicatedSreCount < 2)) {
    alerts.push("PREMATURE_MICROSERVICES_TAX");
  }
  if (
    profile.plannedArchitecture === "modular-monolith" &&
    (recommended === "strangler-extract-subdomain" || recommended === "microservices")
  ) {
    alerts.push("EXTRACT_BOUNDED_CONTEXT");
  }

  // 量化跨模块调用耗时（进程内 0.1ms vs 跨服务网络 RPC + 序列化 18ms）与运维税占比
  const avgCrossModuleCallMs =
    profile.plannedArchitecture === "microservices" ? 18 : profile.plannedArchitecture === "strangler-extract-subdomain" ? 4.5 : 0.1;

  const distributedTaxPercent =
    profile.plannedArchitecture === "microservices"
      ? Math.min(70, Math.round(28 + Math.max(0, 20 - profile.engineers) * 1.8 + (profile.dedicatedSreCount === 0 ? 15 : 0)))
      : profile.plannedArchitecture === "strangler-extract-subdomain"
        ? 14
        : 5;

  const actionHint = alerts.includes("PREMATURE_MICROSERVICES_TAX")
    ? "立即叫停盲目微服务拆分，退回 pnpm Monorepo 模块化单体并补齐边界门禁"
    : alerts.includes("EXTRACT_BOUNDED_CONTEXT")
      ? "采用绞杀者模式（Strangler Fig），仅将高流量或高冲突单个限界上下文抽离为独立服务"
      : alerts.includes("UNBOUNDED_MONOLITH_DECAY")
        ? "先在单体内按领域划分清晰包边界与依赖门禁，严禁直接把大泥球硬拆成分布式大泥球"
        : "当前架构与团队规模、流量特征高度匹配，保持演进指标持续观测";

  return { label: profile.label, recommended, planned: profile.plannedArchitecture, distributedTaxPercent, avgCrossModuleCallMs, alerts, actionHint };
}

export const STARTUP_PROFILE: TeamEvolutionProfile = {
  label: "阶段 A：5 人初创全栈团队",
  engineers: 5, dedicatedSreCount: 0, releaseConflictRatePercent: 10, hottestModuleTrafficMultiplier: 2,
  plannedArchitecture: "modular-monolith",
};

export const GROWTH_PROFILE: TeamEvolutionProfile = {
  label: "阶段 B：16 人成长团队（报表导出流量 10x 峰值）",
  engineers: 16, dedicatedSreCount: 1, releaseConflictRatePercent: 30, hottestModuleTrafficMultiplier: 10,
  plannedArchitecture: "strangler-extract-subdomain",
};

export const RDD_ANTI_PATTERN_PROFILE: TeamEvolutionProfile = {
  label: "反例：5 人初创团队强上 8 个微服务（简历驱动开发）",
  engineers: 5, dedicatedSreCount: 0, releaseConflictRatePercent: 10, hottestModuleTrafficMultiplier: 2,
  plannedArchitecture: "microservices",
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("=== [实验 1] 理性渐进演进：初创期 vs 成长期 ===");
  for (const p of [STARTUP_PROFILE, GROWTH_PROFILE]) {
    const r = diagnoseEvolution(p);
    console.log(`- ${r.label} | 计划=${r.planned} | 推荐=${r.recommended} | 跨模块耗时=${r.avgCrossModuleCallMs}ms | 运维税=${r.distributedTaxPercent}% | 告警=${r.alerts.length === 0 ? "无" : r.alerts.join(",")}`);
  }
  console.log("\n=== [实验 2] 简历驱动开发反例诊断：5 人团队强上微服务 ===");
  const bad = diagnoseEvolution(RDD_ANTI_PATTERN_PROFILE);
  console.log(`- ${bad.label}\n  推荐=${bad.recommended} | 跨模块耗时=${bad.avgCrossModuleCallMs}ms | 分布式运维税=${bad.distributedTaxPercent}%`);
  console.log(`  触发告警=${bad.alerts.join(", ")} | 整改建议=${bad.actionHint}`);
}
```

- **第 29–40 行在做什么**：`recommendArchitecture` 明确了演进门槛：只有当团队达到 35+ 人、专职 SRE（Site Reliability Engineer，站点可靠性/专职运维工程师）≥ 3 且发布冲突严重时才推荐全面微服务；成长期出现局部 `8x+` 流量热点时，优先只用绞杀者模式抽离单个子域。
- **第 43–81 行在做什么**：`diagnoseEvolution` 既拦截“小团队硬上微服务（`PREMATURE_MICROSERVICES_TAX`）”，也拦截“大泥球放任腐化（`UNBOUNDED_MONOLITH_DECAY`）”，并直观给出跨模块延迟（进程内调用 vs 跨服务网络 RPC 远程过程调用）与运维税对比。

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L42-D02-monolith-to-microservices-evolution/src/index.ts`：
   - 把第 `86` 行 `STARTUP_PROFILE.plannedArchitecture` 临时改为 `"microservices"`；
   - 把第 `92` 行 `GROWTH_PROFILE.plannedArchitecture` 临时改为 `"modular-monolith"`；
2. 运行 `pnpm --filter @ts-expert/demo-l42-d02-monolith-to-microservices-evolution run start`，观察终端输出：
   ```text
   - 阶段 A：5 人初创全栈团队 | 计划=microservices | 推荐=modular-monolith | 跨模块耗时=18ms | 运维税=70% | 告警=PREMATURE_MICROSERVICES_TAX
   - 阶段 B：16 人成长团队（报表导出流量 10x 峰值） | 计划=modular-monolith | 推荐=strangler-extract-subdomain | 跨模块耗时=0.1ms | 运维税=5% | 告警=EXTRACT_BOUNDED_CONTEXT
   ```
3. **底层启示**：初创期强上微服务会被 `70%` 分布式运维税拖死；成长期单子域出现 `10x` 流量分化还硬绑在单进程里，则该按绞杀者模式做“外科手术式局部抽离”。
4. **实验收尾**：将两处改回原样，运行 `pnpm run verify:lesson -- L42` 确认两个 Demo 全部通过。

---

## 5. 底层原理剖析：架构评审（Architecture Review）到底在审什么？

很多新手误以为“架构评审”就是画一张五颜六色的方块连线图去接受领导夸奖。事实上，中大型企业的架构评审本质上是一场**低成本的“事前压力测试”**——在写一行生产代码之前，花 1 小时用最便宜的文字和图纸，把未来上线后可能花 100 小时才能填平的坑提前找出来。

一场高质量的架构评审，核心只拷问 5 个底层问题：
1. **变更成本（Cost of Change）**：这个决定是“双向门”（可逆，改错成本低，如换一个日志格式）还是“单向门”（不可逆或迁移极痛，如多租户表结构与主键策略、微服务拆库）？只有“单向门”才值得写完整 RFC/ADR。
2. **故障爆炸半径（Blast Radius）**：如果缓存挂了、某个大租户疯狂刷接口、或者 AI 改坏了一个接口，最坏影响范围是“单个请求报错”还是“整库雪崩全站宕机”？
3. **数据一致性与安全边界**：多租户隔离是否做到“默认拒绝（Fail-Closed）”？并发写入有没有乐观锁/幂等键？敏感数据有没有脱敏？
4. **可观测与可验证性**：上线后出了问题，能不能在 3 分钟内通过结构化日志 `traceId`、`/api/v1/ops/perf-metrics` 和慢请求告警定位根因？关键路径有没有自动化回归门禁？
5. **退出与演进路径**：如果半年后流量涨 10 倍或业务转向，当前方案触发什么量化指标就需要复审升级？

---

## 6. 实战项目集成：`P6` 终极结业综合验收（`ACCEPTED`）与职场叙事

今天，我们为 `projects/p6-ai-spec-ops-platform` 补齐最后一块“架构决策记录 + 自动化 ADR 门禁 + 全链路综合验收”拼图，正式完成 **Phase 6 与 `P6` 结项验收**，同时为全套 `P1`–`P6` 六级阶梯画上圆满句号！

```mermaid
flowchart LR
  P1["P1 (L05-L11)<br/>TS 严格类型与 CLI"] --> P2["P2 (L12-L18)<br/>React 19 现代前端"]
  P2 --> P3["P3 (L19-L24)<br/>Fastify + PG + 鉴权"]
  P3 --> P4["P4 (L25-L31)<br/>NestJS 企业级后端"]
  P4 --> P5["P5 (L32-L37)<br/>Monorepo 多租户 SaaS"]
  P5 --> P6["P6 (L38-L42) 终极验收<br/>E2E · 压测 · Docker/CI · AI Spec · ADR"]
```

### 6.1 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p6-ai-spec-ops-platform/docs/adr/ADR-001-modular-monolith-and-multi-tenant-isolation.md` | 沉淀 `P5`/`P6` 模块化单体与共享表多租户隔离架构决策记录 |
| `新增` | `projects/p6-ai-spec-ops-platform/docs/adr/ADR-002-quality-gates-and-spec-driven-ai-governance.md` | 沉淀测试金字塔、有界可观测与 Spec 四层 AI 安全门禁决策记录 |
| `新增` | `projects/p6-ai-spec-ops-platform/docs/P6-ACCEPTANCE-REPORT.md` | `P5`/`P6` 终极结业综合验收报告（ADR 索引、五大支柱与演进路线图） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/architecture/adr-audit.ts` | 企业级 Markdown ADR 文档必填结构与备选方案数量自动化门禁 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/p6-acceptance.test.ts` | 串联 L38–L42 五大支柱的 `P6` 终极端到端综合验收测试套件 |
| `修改` | `projects/p6-ai-spec-ops-platform/AGENTS.md` | 新增第 5 节“架构决策记录（ADR）、技术选型与系统演进红线（L42）” |
| `修改` | `projects/p6-ai-spec-ops-platform/README.md` | 升级为 `P6` 正式结项验收版（`ACCEPTED`） |

### 6.2 关键实现解析：把 ADR 文档也纳入自动化 CI 门禁
打开 `projects/p6-ai-spec-ops-platform/src/architecture/adr-audit.ts`（核心校验逻辑）：
- `REQUIRED_SECTIONS` 逐条校验每份 `docs/adr/ADR-*.md` 是否包含合法状态（`Proposed`/`Accepted`/`Deprecated`/`Superseded`）、背景与约束、备选方案、架构决策、正面收益、负面代价与风险、演进与复审触发条件；
- 额外解析“备选方案”章节，强制要求至少存在 `2` 个编号候选方案（杜绝“假装选型实则内定”）；
- 当状态为 `Superseded` 时，强制检查正文中是否包含 `Superseded by ADR-XXX` 引用，保障决策历史链条不断裂。

而在 `projects/p6-ai-spec-ops-platform/src/p6-acceptance.test.ts` 中，我们将 L38–L42 的五大工程支柱串联成一个一键可跑的终极验收套件：
1. 静态核验 `docs/P6-ACCEPTANCE-REPORT.md` 与 `docs/adr/` 全部 ADR 零告警，并附带负向伪 ADR 拦截自检；
2. 联合调用 `auditPlaywrightTestSource`（L38）、`auditProductionDockerfile`/`auditProductionCompose`/`auditGithubActionsWorkflow`（L40）与 `auditDirectoryWithAiPrGate`（L41）确保静态门禁全绿；
3. 拉起真实本地全栈服务 `startP6OpsServer(0, { slowThresholdMs: 120 })`，执行 `bob@beta.dev` 登录、SLA 策略更新、告警查询、`40` 请求/`8` 并发真实 HTTP 压测（验证错误率 `0%`、P95 `< 200ms`）与 `/api/v1/ops/perf-metrics` 观测验证。

### 6.3 项目级终极验收命令（请亲手执行）

```powershell
# 1. TypeScript 严格类型检查
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. 生产产物编译（输出 dist/）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build

# 3. 运行全套 5 个测试文件共 22 条 Vitest 验收测试
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test

# 4. 运行真实并发压测并输出性能与慢日志诊断报告
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run perf:bench
```

实测基准参考（`perf:bench` 真实运行结果）：`60` 请求 / `10` 并发吞吐 `~1445 req/s`，错误率 `0.00%`，客户端 P50=`4.2ms` / P95=`16.32ms` / P99=`18.64ms`，慢请求告警 `0` 条，`SLO 门禁结论：PASSED`。

---

### 6.4 职场与面试实战：用 STAR 架构叙事法讲透你的 `P1`–`P6`

> **新术语解释**：**STAR 架构叙事法（STAR Architecture Storytelling）** —— 在技术面试与晋升答辩中，按 **Situation（业务背景与约束）→ Task（核心目标与硬红线）→ Action（对比了哪些方案、做了什么权衡与自动化护栏）→ Result（可核验的量化结果）** 四段结构陈述项目价值的方法。

**反面教材（流水账）**：
> “我用 TypeScript、NestJS、Prisma、Docker 和 Playwright 做了一个多租户工单系统，写了登录、增删改查和 SLA 预警功能。”（面试官听完只觉得你做了 CRUD。）

**资深工程师 STAR 示范（可直接基于你的真实项目改写）**：
> - **S（背景）**：我们需要为中小研发团队交付多租户 SaaS 工单平台，面临跨租户串味风险、前后端契约漂移，以及引入 AI 协助研发后容易混入隐蔽安全缺陷的挑战。
> - **T（目标）**：在不把 5–15 人小团队拖进微服务运维深坑的前提下，实现零跨租户泄露、秒级编译期契约联动与可量化交付门禁。
> - **A（权衡与行动）**：我编写了 `ADR-001` 与 `ADR-002`，在“每租户独立库”和“共享表 + RLS”间用加权矩阵与否决项敲定 pnpm Monorepo 模块化单体 + `AsyncLocalStorage` 租户隔离；在交付与 AI 协作层，落地了测试金字塔、有界慢请求监控、三阶段非 `root` 容器、Spec 先行与 8 类高危反模式静态门禁。
> - **R（量化结果）**：生产镜像从 `1.24GB` 瘦身至 `168MB`；本地并发压测吞吐达 `1400+ req/s`、P95 `< 20ms`、错误率 `0.00%`；核心 5 套自动化验收门禁与 ADR 审计全绿，为后续按绞杀者模式按需演进留清了边界。

---

## 7. 高频报错与架构实战 FAQ

### Q1：我们小团队业务迭代这么赶，写 RFC 和 ADR 会不会太重、拖慢进度？
- **根因解析**：把 ADR 误解成 20 页的“官僚 Word 报告”才会拖慢进度。真正的企业级 ADR 只有 **1 页 Markdown（15 分钟写完）**，而且只针对**高变更成本的“单向门”决策**（如数据库隔离、框架底座、鉴权模型、拆分服务）。
- **一步步落地法**：
  1. 普通 UI 配色、局部工具函数封装完全不需要写 ADR；
  2. 遇到“半年后改起来要伤筋动骨”的决定时，直接复制 `P6` 的 `ADR-001` 模板，15 分钟写完背景、2 个以上备选、正负代价与复审阈值，随 PR 提交即可。

### Q2：面试官问“你们项目真实线上流量不大，怎么证明你具备资深架构能力”怎么办？
- **根因解析**：资深架构能力不是靠“吹牛编造十万 QPS”证明的，而是靠**面对约束时的工程严谨度、防呆边界与可验证方法论**。
- **一步步破局法**：
  1. 诚实说明项目规模，绝不造假数据；
  2. 主动展开你做的**真实权衡与门禁**：例如为什么没盲目上微服务（引用分布式运维税与康威定律）、为什么在 `P4` 用乐观锁/悲观锁防超卖、为什么在 `P5`/`P6` 用 `check-boundaries.mjs`、`e2e-audit.ts`、`delivery-audit.ts`、`pr-security-gate.ts` 与 `adr-audit.ts` 把工程纪律变成自动化代码防线。

### Q3：怎么判断我们现在的单体是“健康模块化单体”，还是已经腐化成了“大泥球”？
- **根因解析**：外表看都是一个仓库/一个进程，区别在于**模块之间有没有单向依赖契约与数据所有权隔离**。
- **一步步体检法**：
  1. 检查是否有自动化依赖拓扑门禁（如 `P5` 的 `scripts/check-boundaries.mjs`）：如果模块 A 能随意 `import` 模块 B 内部的私有仓储文件，就已经开始腐化；
  2. 检查是否满足“改一个业务模块的内部实现，其他模块的测试完全不受影响”；
  3. 跟踪主分支合并冲突率：如果每次提 PR 都要改 5 个无关目录，说明边界已模糊，需先在单体内做领域收口，绝不能直接把大泥球硬拆成“分布式大泥球”。

### Q4：运行 `P6` 终极验收测试时，为什么 `auditDirectoryWithAiPrGate` 要排除 3 个文件？这是不是在“放水”？
- **根因解析**：被排除的 3 个文件（`pr-security-gate.ts`、`delivery-audit.test.ts`、`sla-engine.test.ts`）分别是规则正则定义文件本身，以及为了验证扫描器确实有效而刻意构造恶意测试字符串的负向夹具。
- **一步步核查法**：
  1. 任何排除白名单必须在代码注释中写明精确理由，且仅限精确相对路径（严禁排除整个 `src/` 目录）；
  2. 真实业务代码与新建模块（如 `src/architecture/adr-audit.ts`、`src/p6-acceptance.test.ts`）必须 100% 处于扫描范围内且 0 告警。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：半年后团队决定把 `ADR-001` 的多租户方案升级为“大客户专属独立数据源路由”，下面哪种文档维护方式最符合企业级 ADR 纪律？
- A. 直接打开 `ADR-001.md` 把旧内容删掉，改成新方案
- B. 在微信群里发一条通知，不更新任何文档
- C. 新增 `ADR-003.md` 记录新方案及上下文，并将 `ADR-001.md` 的状态更新为 `Superseded by ADR-003`

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`C`
- **原理解析**：ADR 是不可变的历史决策病历。直接篡改 `ADR-001` 会抹去“当初为什么那样选”的历史上下文；新增 `ADR-003` 并用 `Superseded by ADR-003` 串联，才能让团队清晰追溯完整演进脉络。

</details>

**题 2**：在技术选型权衡矩阵中，为什么有了“加权总分”，还必须设置“硬性否决项（Kill Criteria）”？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：防止安全、合规或团队运维底线等不可妥协的红线，被其他维度的高分用加权平均稀释掩盖。
- **原理解析**：就像 `L42-D01` 改错实验 B 所示，某个方案即便开发速度和性能满分、加权总分全场第一，只要租户隔离低于底线 `7`（或运维成本超团队极限），上线就会引发灾难，必须一票淘汰。

</details>

### 第二关：火眼金睛架构诊断题（2 题）

**题 3**：下面是一份候选人提交的 `ADR-004` 片段，请指出它至少触犯了 `adr-audit.ts` 的哪 3 条门禁规则，以及如何修复：

```markdown
# ADR-004：引入 Kafka 与 6 个微服务重构工单系统
- **状态（Status）**：`Accepted`
## 1. 背景与约束（Context）
为了提升架构档次，决定全面重构。
## 2. 备选方案（Options Considered）
1. **Kafka + 6 个微服务**
## 3. 架构决策（Decision）
全面采用微服务架构。
### 正面收益（Positive）
- 技术栈先进，方便团队学习新技术
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题诊断**：
  1. `ADR_INSUFFICIENT_OPTIONS`：备选方案只有 1 个，没有与现有模块化单体或绞杀者局部抽离做客观对比；
  2. `ADR_MISSING_NEGATIVE_CONSEQUENCES`：完全隐瞒了分布式运维税、最终一致性复杂度与小团队研发效率下降等负面代价；
  3. `ADR_MISSING_REVIEW_TRIGGERS`：未写明在什么量化指标下需要复审或回退；同时背景属于典型的简历驱动开发（RDD），缺少真实团队规模与流量数据。
- **修复建议**：补齐真实团队人数/发布冲突率/热点流量约束、至少 2 个务实备选方案（如“保持模块化单体”与“仅抽离 1 个热点子域”）、诚实列出正负代价与量化复审阈值。

</details>

**题 4**：一个 6 人全栈团队（0 专职 SRE）开发一款日活 3000 人的 B2B 平台，目前计划拆分为用户、权限、工单、通知、报表、计费 6 个微服务。请结合 `L42-D02` 指出其核心风险与正确替代路线。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **核心风险**：触发 `PREMATURE_MICROSERVICES_TAX`（过早微服务化陷阱）。6 人团队每人背 1 个服务且无专职 SRE，跨模块调用从 `0.1ms` 变 `18ms+`，高达 `60%–70%` 精力将耗死在多仓联调、分布式排障与部署协调上，严重违背康威定律。
- **正确替代路线**：立即采用 pnpm Monorepo **模块化单体**，在单体内按 6 个限界上下文划分清晰包目录并用依赖边界门禁禁止越界互调；未来仅当某单个模块（如报表导出）出现 `8x+` 流量尖峰时，再以**绞杀者模式**单独抽离这一个服务。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请尝试在本地为 `projects/p6-ai-spec-ops-platform/docs/adr/` 新增一份 `ADR-003-sla-store-persistence-evolution.md`，讨论“当前 `InMemorySlaStore` 何时以及如何演进为 PostgreSQL + Redis 持久化存储”，要求包含合法状态、至少 2 个备选方案、正负代价与量化复审触发条件，并运行 `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test` 验证它自动通过 `adr-audit.ts` 门禁。

<details>
<summary>点击展开参考思路与模板骨架</summary>

- **拆解思路**：
  1. **Context**：当前 `P6` 为教学与离线快速验证采用内存存储，进程重启后自定义 SLA 策略与告警历史会丢失；
  2. **Options Considered**：① 保持内存存储仅限本地测试；② 迁入 PostgreSQL（策略表+有界告警历史）+ Redis 热点缓存；③ 独立引入时序数据库（如 TimescaleDB）；
  3. **Decision & Consequences**：生产部署必选方案 ②，同时保留内存仓储实现供离线 Vitest 秒级单测（依赖倒置）；诚实写出需维护数据库迁移与缓存失效的代价；
  4. **Review Triggers**：当单租户告警写入超过 `5000 QPS` 或合规要求保留 `3 年`全量历史时，再评估归档至冷存储或时序库。

</details>

---

## 9. 本课复盘、术语沉淀与个人 AI 工程规范库

### 一句话核心心智清单
1. **架构没有银弹，只有约束下的权衡**：凡是不谈团队人数、预算、负面代价与复审触发条件的“高大上方案”，一律按简历驱动开发（RDD）警惕。
2. **用不可变 ADR 留住决策记忆，用自动化门禁守住工程底线**：把好习惯编码进 `tsc`、Vitest、`check-boundaries`、`delivery-audit`、`pr-security-gate` 与 `adr-audit`，而不是寄希望于所有人口头自觉。
3. **默认模块化单体，按量化信号演进**：守好内部限界上下文边界，平时享受 `0.1ms` 调用与 `5%` 低运维税；真遇到 `8x+` 热点瓶颈时，用绞杀者模式做精准局部抽离。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **架构决策记录（ADR）** | 存放在 Git 的不可变技术病历，记清当时为什么选、放弃了谁、代价是什么 |
| **架构征求意见稿（RFC）** | 动工前发给团队集体挑刺评审的设计提案，拍板后再沉淀为 ADR |
| **技术选型权衡矩阵与否决项** | 按权重打分对比候选方案，并用“不达底线一票淘汰”守住安全与运维红线 |
| **简历驱动开发（RDD）** | 不顾业务和团队实际，只为往简历贴热门名词而强上复杂技术的反模式 |
| **模块化单体（Modular Monolith）** | 单进程部署、内部按领域严守包边界与依赖门禁的高性价比现代架构 |
| **康威定律（Conway's Law）** | 软件系统架构最终都会映射出设计它的团队沟通结构 |
| **绞杀者模式（Strangler Fig）** | 不推倒重写，只把最烫手的单个业务子域逐步抽离成新服务并切流替代 |
| **限界上下文（Bounded Context）** | 边界清晰、业务术语自洽的独立子域，是模块拆分与按需抽服务的切分线 |
| **分布式运维税** | 拆成微服务后额外付出的网络延迟、追踪、分布式事务与多仓协调发布成本 |
| **STAR 架构叙事法** | 用背景、约束、权衡行动与量化结果四步在面试/晋升中讲透架构价值 |

### 沉淀你的个人 AI 协作工程规范库（带进未来每一家公司）
走到第 42 课，你已经拥有了一套可以直接带入任何新项目的**个人 AI 协作工程规范库模板**：
1. **宪法层**：项目根目录 `AGENTS.md`（写清严格 TS、多租户、性能有界、容器与 AI 安全红线）；
2. **设计层**：轻量 `specs/*.spec.md`（功能契约与验收矩阵）+ `docs/adr/ADR-XXX.md`（重大架构权衡）；
3. **自动化安全网层**：`tsc --noEmit` + Zod `.strict()` + 测试金字塔（Vitest + Playwright）+ 静态审计门禁（E2E / Docker & CI / AI PR / ADR）。

- **推荐高阶 Prompt（用 AI 扮演红队架构师拷问你的 RFC/ADR）**：
  > “请扮演挑剔的首席架构师，对下面这份 RFC/ADR 发起红队评审：1）指出我隐藏了哪些负面代价或分布式运维税；2）哪些约束属于一票否决项但我没设底线；3）如果未来 12 个月租户数涨 10 倍，这套方案最先崩在哪里，我应该在 ADR 中补上哪两条量化复审触发条件？”
- **严禁红灯行为**：
  - 严禁让 AI 替你凭空编造从未实测过的“十万 QPS”简历数据，或直接代写脱离团队真实约束的空洞 ADR。

---

### 结业寄语：从零到资深全栈工程师的新起点

恭喜你！你已经亲手走完了从 `L01` 到 `L42` 整整 **42 节课程、84 个最小化独立 Demo、6 大阶梯式实战项目（`P1`–`P6`）**的完整工程长征！

回头看看你走过的路：
- **Phase 0–1（L01–L11, `P1`）**：你不再害怕英文报错，建立了严格类型心智与单元测试习惯；
- **Phase 2（L12–L18, `P2`）**：你看透了 React 19、不可变状态、复杂表单与前后端状态分层；
- **Phase 3–4（L19–L31, `P3`/`P4`）**：你从手写原生 HTTP 一路进阶到 Fastify、Prisma/PG、安全鉴权、NestJS IoC/DI、防超卖事务锁、缓存队列、SQL 索引调优与 Pino 可观测；
- **Phase 5（L32–L37, `P5`）**：你驾驭了 pnpm Monorepo、轻量 DDD 状态机、多租户隔离、OpenAPI 契约演进、幂等/SSE 与万级虚拟列表工作台；
- **Phase 6（L38–L42, `P6`）**：你补齐了 Playwright E2E、全栈性能排障、Docker/CI 云原生交付、Spec 驱动 AI 安全治理与架构师权衡演进思维。

全栈工程没有终点，但此刻你已经拥有了**看透本质的第一性原理、用确定性门禁驾驭 AI 的工程纪律、以及面对复杂系统冷静权衡的架构师底气**。带着这份经过千锤百炼的硬核作品集与思维武器，去迎接更广阔的工程世界吧！
