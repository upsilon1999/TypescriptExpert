import { describe, expect, it } from "vitest";
import {
  BUGGY_AI_PR_DIFF,
  FIXED_PRODUCTION_PR_DIFF,
  buildSafeTaskQuery,
  reviewAiPullRequest,
  simulateConcurrentQuotaSpend,
} from "./index.js";

describe("L41-D02: AI 生成全栈 PR 5 大隐蔽缺陷审查靶场", () => {
  it("必须完整拦截带病 AI PR 中的全部 5 处高危缺陷", async () => {
    const findings = await reviewAiPullRequest(BUGGY_AI_PR_DIFF, "buggy-toctou");
    expect(findings.map((f) => f.code)).toEqual([
      "DEFECT_1_TYPE_ESCAPE_HATCH",
      "DEFECT_2_CROSS_TENANT_IDOR",
      "DEFECT_3_NON_ATOMIC_TOCTOU",
      "DEFECT_4_SQL_STRING_INJECTION",
      "DEFECT_5_SWALLOWED_ERROR_AND_WEAK_TEST",
    ]);
  });

  it("经人工深度 Review 修复后的 PR 必须 0 缺陷通过且参数化 SQL 隔离注入载荷", async () => {
    const findings = await reviewAiPullRequest(FIXED_PRODUCTION_PR_DIFF, "fixed-cas");
    expect(findings).toEqual([]);

    const query = buildSafeTaskQuery("acme-eng", "x' OR '1'='1");
    expect(query.sql).toContain("$1");
    expect(query.sql).toContain("$2");
    expect(query.params).toEqual(["acme-eng", "%x' OR '1'='1%"]);
  });

  it("并发攻防实测：TOCTOU 会导致配额跌为负数，CAS 原子锁保证恰好成功 1 次且余额为 0", async () => {
    const buggy = await simulateConcurrentQuotaSpend("buggy-toctou");
    expect(buggy.succeeded).toBe(3);
    expect(buggy.finalQuota).toBe(-2);

    const fixed = await simulateConcurrentQuotaSpend("fixed-cas");
    expect(fixed.succeeded).toBe(1);
    expect(fixed.finalQuota).toBe(0);
  });
});
