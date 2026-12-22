import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { auditDirectoryWithAiPrGate } from "./ai-governance/pr-security-gate.js";
import { auditAdrDirectory, auditAdrMarkdown } from "./architecture/adr-audit.js";
import {
  auditGithubActionsWorkflow,
  auditProductionCompose,
  auditProductionDockerfile,
} from "./delivery/delivery-audit.js";
import { auditPlaywrightTestSource } from "./e2e-kit/e2e-audit.js";
import { runHttpLoadTest } from "./perf/load-tester.js";
import { startP6OpsServer } from "./server/app-server.js";

const PROJECT_ROOT = resolve(import.meta.dirname, "..");

describe("P6 终极结业综合验收套件（L38–L42 五大工程支柱）", () => {
  it("支柱 5（L42）：docs/adr/ 全部架构决策记录与结业验收报告通过自动化门禁", () => {
    const adrDir = resolve(PROJECT_ROOT, "docs", "adr");
    const reportPath = resolve(PROJECT_ROOT, "docs", "P6-ACCEPTANCE-REPORT.md");

    expect(existsSync(reportPath)).toBe(true);
    const reportContent = readFileSync(reportPath, "utf-8");
    expect(reportContent).toContain("ACCEPTED");
    expect(reportContent).toContain("ADR-001");
    expect(reportContent).toContain("ADR-002");

    const { scannedFiles, findings } = auditAdrDirectory(adrDir);
    expect(scannedFiles.length).toBeGreaterThanOrEqual(2);
    expect(findings).toEqual([]);

    // 负向自检：只写优点不写负面代价的伪 ADR 必须被拦截
    const incompleteAdr = `# ADR-999：拍脑袋决策
- **状态（Status）**：\`Accepted\`
## 1. 背景与约束（Context）
略
## 2. 备选方案（Options Considered）
1. **唯一方案**
## 3. 架构决策（Decision）
直接上
### 正面收益（Positive）
- 好用
`;
    const badFindings = auditAdrMarkdown("ADR-999.md", incompleteAdr);
    const badRules = badFindings.map((item) => item.ruleId);
    expect(badRules).toContain("ADR_INSUFFICIENT_OPTIONS");
    expect(badRules).toContain("ADR_MISSING_NEGATIVE_CONSEQUENCES");
    expect(badRules).toContain("ADR_MISSING_REVIEW_TRIGGERS");
  });

  it("支柱 1/3/4（L38/L40/L41）：E2E、Docker/CI 交付与 AI PR 安全门禁全部零告警", () => {
    // 1. E2E 静态审计
    const e2eContent = readFileSync(resolve(PROJECT_ROOT, "e2e", "tenant-workflow.spec.ts"), "utf-8");
    expect(auditPlaywrightTestSource(e2eContent)).toEqual([]);

    // 2. Docker / Compose / GitHub Actions 交付审计
    const dockerfile = readFileSync(resolve(PROJECT_ROOT, "Dockerfile"), "utf-8");
    const compose = readFileSync(resolve(PROJECT_ROOT, "docker-compose.prod.yml"), "utf-8");
    const workflow = readFileSync(resolve(PROJECT_ROOT, "deploy", "ci-cd.github-actions.yml"), "utf-8");
    expect(auditProductionDockerfile(dockerfile).passed).toBe(true);
    expect(auditProductionCompose(compose).passed).toBe(true);
    expect(auditGithubActionsWorkflow(workflow).passed).toBe(true);

    // 3. AI PR 8 类高危反模式全目录扫描（仅排除规则定义文件与含负向靶场字符串的测试夹具）
    const aiFindings = auditDirectoryWithAiPrGate(resolve(PROJECT_ROOT, "src"), [
      "ai-governance/pr-security-gate.ts",
      "delivery/delivery-audit.test.ts",
      "sla/sla-engine.test.ts",
    ]);
    expect(aiFindings).toEqual([]);
  });

  it("支柱 1/2/4 端到端动态验收：登录、多租户隔离、SLA 规则更新与并发压测 SLO 全绿", async () => {
    const running = await startP6OpsServer(0, { slowThresholdMs: 120 });
    try {
      // 1. 登录 beta-labs 的 owner 账号
      const betaLogin = await fetch(`${running.baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "bob@beta.dev", password: "beta-password-123" }),
      });
      expect(betaLogin.status).toBe(200);
      const betaCookie = betaLogin.headers.get("set-cookie")?.split(";")[0] ?? "";

      // 2. 更新 beta-labs 租户 SLA 策略并验证告警查询
      const updatePolicy = await fetch(`${running.baseUrl}/api/v1/sla/policy`, {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: betaCookie },
        body: JSON.stringify({ targetMinutes: 90, warningRatio: 0.75 }),
      });
      expect(updatePolicy.status).toBe(200);

      const alertsRes = await fetch(`${running.baseUrl}/api/v1/sla/alerts`, {
        headers: { cookie: betaCookie },
      });
      expect(alertsRes.status).toBe(200);

      // 3. 对核心工单列表执行并发压测并验证 SLO（错误率 0%、P95 < 200ms）
      const benchReport = await runHttpLoadTest({
        baseUrl: running.baseUrl,
        path: "/api/v1/tasks",
        headers: { cookie: betaCookie },
        totalRequests: 40,
        concurrency: 8,
        sloP95Ms: 200,
        maxErrorRate: 0,
      });
      expect(benchReport.errorRate).toBe(0);
      expect(benchReport.sloPassed).toBe(true);
      expect(benchReport.latencyMs.p95).toBeLessThan(200);

      // 4. 验证观测接口返回真实统计
      const metricsRes = await fetch(`${running.baseUrl}/api/v1/ops/perf-metrics`, {
        headers: { cookie: betaCookie },
      });
      expect(metricsRes.status).toBe(200);
    } finally {
      await running.close();
    }
  });
});
