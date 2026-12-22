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
