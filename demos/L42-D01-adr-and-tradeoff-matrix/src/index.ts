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
