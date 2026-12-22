import { describe, expect, it } from "vitest";
import {
  auditWorkflowYaml,
  createStandardPipeline,
  executePipeline,
  PROD_WORKFLOW_YAML,
  RISKY_WORKFLOW_YAML,
} from "./index.js";

describe("L40-D02: CI/CD 质量门禁 DAG 与 GitHub Actions 安全审计", () => {
  it("所有前置门禁通过时，流水线依次完成迁移并成功上线", () => {
    const result = executePipeline(createStandardPipeline());
    expect(result.released).toBe(true);
    expect(result.outcomes.migrate).toBe("PASSED");
    expect(result.outcomes.deploy).toBe("PASSED");
  });

  it("单测阶段失败时触发 Fail-Fast，后续 build/migrate/deploy 全部跳过阻断", () => {
    const result = executePipeline(createStandardPipeline("test"));
    expect(result.released).toBe(false);
    expect(result.outcomes.test).toBe("FAILED");
    expect(result.outcomes.build).toBe("SKIPPED_BY_UPSTREAM_FAILURE");
    expect(result.outcomes.migrate).toBe("SKIPPED_BY_UPSTREAM_FAILURE");
    expect(result.outcomes.deploy).toBe("SKIPPED_BY_UPSTREAM_FAILURE");
  });

  it("生产工作流模板 0 告警通过，反面教材被精准拦截全部 5 项违规", () => {
    expect(auditWorkflowYaml(PROD_WORKFLOW_YAML)).toEqual([]);
    expect(auditWorkflowYaml(RISKY_WORKFLOW_YAML)).toEqual([
      "MISSING_FROZEN_LOCKFILE",
      "BYPASS_GATE_CONTINUE_ON_ERROR",
      "OVERPRIVILEGED_PERMISSIONS",
      "MISSING_CONCURRENCY_GUARD",
      "HARDCODED_SECRET_IN_YAML",
    ]);
  });
});
