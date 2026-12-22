import path from "node:path";
import { fileURLToPath } from "node:url";

export type JobId = "lint" | "typecheck" | "test" | "build" | "migrate" | "deploy";
export type JobOutcome = "PASSED" | "FAILED" | "SKIPPED_BY_UPSTREAM_FAILURE";

export interface PipelineJob {
  readonly id: JobId;
  readonly needs: readonly JobId[];
  readonly willFail?: boolean;
}

export interface PipelineRunResult {
  readonly released: boolean;
  readonly outcomes: Readonly<Record<JobId, JobOutcome>>;
}

export type WorkflowFinding =
  | "MISSING_FROZEN_LOCKFILE"
  | "BYPASS_GATE_CONTINUE_ON_ERROR"
  | "OVERPRIVILEGED_PERMISSIONS"
  | "MISSING_CONCURRENCY_GUARD"
  | "HARDCODED_SECRET_IN_YAML";

// 生产级 GitHub Actions 流水线核心片段
export const PROD_WORKFLOW_YAML = `
name: Production CI/CD
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}
jobs:
  quality-gate:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm install --frozen-lockfile
      - run: pnpm run lint
      - run: pnpm run typecheck
      - run: pnpm run test
  build-and-migrate:
    needs: [quality-gate]
    steps:
      - run: pnpm run build
      - run: pnpm prisma migrate deploy
        env:
          DATABASE_URL: \${{ secrets.PROD_DATABASE_URL }}
`.trim();

// 反面教材：含 5 处高危配置缺陷的流水线
export const RISKY_WORKFLOW_YAML = `
name: Risky Deploy
permissions: write-all
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm install
      - run: pnpm run test
        continue-on-error: true
      - run: echo "DATABASE_URL=postgres://admin:SuperSecret123@db/prod"
`.trim();

export function createStandardPipeline(failingJob?: JobId): readonly PipelineJob[] {
  return [
    { id: "lint", needs: [], willFail: failingJob === "lint" },
    { id: "typecheck", needs: [], willFail: failingJob === "typecheck" },
    { id: "test", needs: ["lint", "typecheck"], willFail: failingJob === "test" },
    { id: "build", needs: ["test"], willFail: failingJob === "build" },
    { id: "migrate", needs: ["build"], willFail: failingJob === "migrate" },
    { id: "deploy", needs: ["build", "migrate"], willFail: failingJob === "deploy" },
  ];
}

export function executePipeline(jobs: readonly PipelineJob[]): PipelineRunResult {
  const outcomes: Record<JobId, JobOutcome> = {
    lint: "SKIPPED_BY_UPSTREAM_FAILURE",
    typecheck: "SKIPPED_BY_UPSTREAM_FAILURE",
    test: "SKIPPED_BY_UPSTREAM_FAILURE",
    build: "SKIPPED_BY_UPSTREAM_FAILURE",
    migrate: "SKIPPED_BY_UPSTREAM_FAILURE",
    deploy: "SKIPPED_BY_UPSTREAM_FAILURE",
  };
  for (const job of jobs) {
    const upstreamBroken = job.needs.some((dep) => outcomes[dep] !== "PASSED");
    if (upstreamBroken) {
      outcomes[job.id] = "SKIPPED_BY_UPSTREAM_FAILURE";
      continue;
    }
    outcomes[job.id] = job.willFail ? "FAILED" : "PASSED";
  }
  return {
    released: outcomes.deploy === "PASSED",
    outcomes,
  };
}

export function auditWorkflowYaml(yamlText: string): readonly WorkflowFinding[] {
  const findings: WorkflowFinding[] = [];
  if (/pnpm\s+install\b(?![^\n]*--frozen-lockfile)/i.test(yamlText)) {
    findings.push("MISSING_FROZEN_LOCKFILE");
  }
  if (/continue-on-error\s*:\s*true/i.test(yamlText)) {
    findings.push("BYPASS_GATE_CONTINUE_ON_ERROR");
  }
  if (/permissions\s*:\s*write-all/i.test(yamlText)) {
    findings.push("OVERPRIVILEGED_PERMISSIONS");
  }
  if (!/^concurrency\s*:/m.test(yamlText)) {
    findings.push("MISSING_CONCURRENCY_GUARD");
  }
  if (/postgres:\/\/[^:\s]+:[^$\s{]+@/i.test(yamlText)) {
    findings.push("HARDCODED_SECRET_IN_YAML");
  }
  return findings;
}

function runDemo(): void {
  const green = executePipeline(createStandardPipeline());
  console.log("=== [实验 1] 全绿交付路径（Lint -> Typecheck -> Test -> Build -> Migrate -> Deploy） ===");
  console.log(`最终上线状态: ${green.released ? "RELEASED" : "BLOCKED"}`);
  console.log(JSON.stringify(green.outcomes));

  const blocked = executePipeline(createStandardPipeline("test"));
  console.log("\n=== [实验 2] Fail-Fast 质量门禁阻断（Test 失败，严禁迁移与上线） ===");
  console.log(`最终上线状态: ${blocked.released ? "RELEASED" : "BLOCKED"}`);
  console.log(JSON.stringify(blocked.outcomes));

  const prodFindings = auditWorkflowYaml(PROD_WORKFLOW_YAML);
  const riskyFindings = auditWorkflowYaml(RISKY_WORKFLOW_YAML);
  console.log("\n=== [实验 3] GitHub Actions 工作流安全门禁审计 ===");
  console.log(`生产规范模板告警数: ${prodFindings.length} (${prodFindings.length === 0 ? "PASS" : prodFindings.join(", ")})`);
  console.log(`反面教材模板告警数: ${riskyFindings.length} (${riskyFindings.join(", ")})`);
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  runDemo();
}
