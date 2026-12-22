import { describe, expect, it } from "vitest";
import {
  BAD_ADR,
  GOOD_ADR,
  TENANCY_KILL_CRITERIA,
  TENANCY_OPTIONS,
  TENANCY_WEIGHTS,
  auditAdrRecord,
  evaluateTradeoffMatrix,
} from "./index.js";

describe("L42-D01 企业级 ADR 门禁与技术选型权衡矩阵", () => {
  it("反例 ADR 会被拦截出上下文过短、备选不足、缺失代价与复审条件，正例 ADR 零违规", () => {
    expect(auditAdrRecord(BAD_ADR)).toEqual([
      "ADR_CONTEXT_TOO_SHORT",
      "ADR_INSUFFICIENT_OPTIONS",
      "ADR_MISSING_DECISION",
      "ADR_MISSING_NEGATIVE_CONSEQUENCES",
      "ADR_MISSING_REVIEW_TRIGGERS",
    ]);
    expect(auditAdrRecord(GOOD_ADR)).toEqual([]);
  });

  it("正例 ADR 若被隐瞒负面代价或标为 Superseded 却不指明替代编号，必须被门禁拦截", () => {
    const hideDownside = { ...GOOD_ADR, consequences: { ...GOOD_ADR.consequences, negative: [] } };
    expect(auditAdrRecord(hideDownside)).toContain("ADR_MISSING_NEGATIVE_CONSEQUENCES");

    const brokenSuperseded = { ...GOOD_ADR, status: "Superseded" as const };
    expect(auditAdrRecord(brokenSuperseded)).toContain("ADR_SUPERSEDED_WITHOUT_TARGET");
  });

  it("硬性否决项 (Kill Criteria) 优先于加权总分：低于底线的方案会被一票淘汰", () => {
    const result = evaluateTradeoffMatrix(TENANCY_OPTIONS, TENANCY_WEIGHTS, TENANCY_KILL_CRITERIA);
    expect(result.recommended?.id).toBe("shared-table-rls");
    expect(result.ranked.find((o) => o.id === "db-per-tenant")?.eligible).toBe(false);

    const compromisedOptions = TENANCY_OPTIONS.map((o) =>
      o.id === "shared-table-rls" ? { ...o, scores: { ...o.scores, tenantIsolation: 4 } } : o,
    );
    const compromisedResult = evaluateTradeoffMatrix(compromisedOptions, TENANCY_WEIGHTS, TENANCY_KILL_CRITERIA);
    expect(compromisedResult.ranked.find((o) => o.id === "shared-table-rls")?.eligible).toBe(false);
    expect(compromisedResult.recommended).toBeNull();
  });
});
