import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  auditDirectoryWithAiPrGate,
  auditSourceTextForAiPrGate,
} from "../ai-governance/pr-security-gate.js";
import type { AuthenticatedActor, OpsTaskRecord } from "../domain/task-ops.js";
import { startP6OpsServer } from "../server/app-server.js";
import { SlaAlertEngine, evaluateTaskSla, type SlaPolicy } from "./sla-engine.js";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_SRC_DIR = path.resolve(CURRENT_DIR, "..");

const ACME_MEMBER: AuthenticatedActor = {
  userId: "u-acme-member",
  email: "alice@acme.dev",
  tenantSlug: "acme-eng",
  role: "member",
};

const BETA_OWNER: AuthenticatedActor = {
  userId: "u-beta-owner",
  email: "bob@beta.dev",
  tenantSlug: "beta-labs",
  role: "owner",
};

function makeTask(overrides: Partial<OpsTaskRecord> = {}): OpsTaskRecord {
  return {
    id: "TF-1001",
    tenantSlug: "acme-eng",
    title: "测试工单",
    status: "in_progress",
    createdBy: "alice@acme.dev",
    createdAtMs: 1_000_000,
    version: 1,
    ...overrides,
  };
}

describe("P6 L41：SLA 超时预警规则引擎与 AI PR 安全治理门禁", () => {
  it("覆盖 Spec SLA-AC-01~04：正常/预警/超时边界与 done/archived 终态豁免", () => {
    const policy: SlaPolicy = { targetMinutes: 120, warningRatio: 0.75 };
    const baseMs = 1_000_000;

    // SLA-AC-01: 30min < 90min -> on_track
    expect(evaluateTaskSla(makeTask({ createdAtMs: baseMs }), policy, baseMs + 30 * 60_000)).toMatchObject({
      level: "on_track",
      remainingMinutes: 90,
    });

    // SLA-AC-02: 恰好 90min（120 * 0.75）-> at_risk
    expect(evaluateTaskSla(makeTask({ createdAtMs: baseMs }), policy, baseMs + 90 * 60_000)).toMatchObject({
      level: "at_risk",
      remainingMinutes: 30,
    });

    // SLA-AC-03: 恰好 120min -> breached
    expect(evaluateTaskSla(makeTask({ createdAtMs: baseMs }), policy, baseMs + 120 * 60_000)).toMatchObject({
      level: "breached",
      remainingMinutes: 0,
    });

    // SLA-AC-04: done / archived 终态豁免
    expect(
      evaluateTaskSla(makeTask({ status: "done", createdAtMs: baseMs }), policy, baseMs + 999 * 60_000),
    ).toMatchObject({ level: "exempt", remainingMinutes: 0 });
    expect(
      evaluateTaskSla(makeTask({ status: "archived", createdAtMs: baseMs }), policy, baseMs + 999 * 60_000),
    ).toMatchObject({ level: "exempt", remainingMinutes: 0 });
  });

  it("覆盖 Spec SLA-AC-05 & SLA-AC-07：多租户策略隔离与有界告警历史封顶", () => {
    const engine = new SlaAlertEngine(3);
    const updated = engine.updatePolicy(BETA_OWNER, { targetMinutes: 60, warningRatio: 0.5 });
    expect(updated).toEqual({ targetMinutes: 60, warningRatio: 0.5 });
    // acme-eng 保持默认策略不受影响
    expect(engine.getPolicy("acme-eng")).toEqual({ targetMinutes: 240, warningRatio: 0.75 });

    const baseMs = 1_000_000;
    const tasks: readonly OpsTaskRecord[] = [
      makeTask({ id: "TF-B1", tenantSlug: "beta-labs", createdAtMs: baseMs }),
      makeTask({ id: "TF-B2", tenantSlug: "beta-labs", createdAtMs: baseMs }),
    ];
    // 连续评估 3 次共产生 6 条告警，但有界缓冲上限为 3
    for (let i = 0; i < 3; i += 1) {
      engine.evaluateTenantTasks(BETA_OWNER, tasks, baseMs + 90 * 60_000);
    }
    expect(engine.getAlertHistory(BETA_OWNER)).toHaveLength(3);
    expect(engine.getAlertHistory(ACME_MEMBER)).toHaveLength(0);
  });

  it("覆盖 Spec SLA-AC-06：HTTP 接口强制认证、RBAC 权限隔离（仅 owner 可改策略）与租户隔离", async () => {
    const server = await startP6OpsServer(0);
    try {
      // 未登录访问被拒 401
      const unauthResp = await fetch(`${server.baseUrl}/api/v1/sla/alerts`);
      expect(unauthResp.status).toBe(401);

      // member 登录
      const aliceLogin = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "alice@acme.dev", password: "acme-password-123" }),
      });
      const aliceCookie = aliceLogin.headers.get("set-cookie")?.split(";")[0] ?? "";

      // member 无权修改 SLA 策略 -> 403
      const memberPut = await fetch(`${server.baseUrl}/api/v1/sla/policy`, {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: aliceCookie },
        body: JSON.stringify({ targetMinutes: 30, warningRatio: 0.5 }),
      });
      expect(memberPut.status).toBe(403);

      // owner 登录并更新 beta-labs 策略为 20 分钟（种子工单已存在 30 分钟 -> 立刻进入 breached）
      const bobLogin = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "bob@beta.dev", password: "beta-password-123" }),
      });
      const bobCookie = bobLogin.headers.get("set-cookie")?.split(";")[0] ?? "";

      const ownerPut = await fetch(`${server.baseUrl}/api/v1/sla/policy`, {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: bobCookie },
        body: JSON.stringify({ targetMinutes: 20, warningRatio: 0.5 }),
      });
      expect(ownerPut.status).toBe(200);

      // beta-labs 只能看到自己租户的 TF-2001 且已触发 breached
      const bobAlertsResp = await fetch(`${server.baseUrl}/api/v1/sla/alerts`, {
        headers: { cookie: bobCookie },
      });
      expect(bobAlertsResp.status).toBe(200);
      const bobAlerts = (await bobAlertsResp.json()) as {
        tenantSlug: string;
        counts: { breached: number };
        items: Array<{ taskId: string; tenantSlug: string }>;
      };
      expect(bobAlerts.tenantSlug).toBe("beta-labs");
      expect(bobAlerts.counts.breached).toBe(1);
      expect(bobAlerts.items.every((item) => item.tenantSlug === "beta-labs")).toBe(true);

      // 畸形 JSON 请求体必须返回 400 INVALID_JSON，而非打穿成 500
      const invalidJsonResp = await fetch(`${server.baseUrl}/api/v1/sla/policy`, {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: bobCookie },
        body: "{not-valid-json",
      });
      expect(invalidJsonResp.status).toBe(400);
      const invalidJsonBody = (await invalidJsonResp.json()) as { code: string };
      expect(invalidJsonBody.code).toBe("INVALID_JSON");
    } finally {
      await server.close();
    }
  });

  it("AI PR 安全门禁能准确捕获典型 AI 高危反模式（注入/逃生舱/空 catch/密钥/永真测试）", () => {
    const badSnippet = [
      "const data = JSON.parse(raw) as UserDto;",
      "const q = `SELECT * FROM users WHERE name = '${name}'`;",
      "try { work(); } catch {}",
      "const key = 'sk_live_1234567890abcdef';",
      "it.skip('broken security test', () => { expect(true).toBe(true); });",
    ].join("\n");

    const violations = auditSourceTextForAiPrGate("ai-generated-pr.ts", badSnippet);
    const codes = new Set(violations.map((v) => v.code));
    expect(codes.has("AI_UNVALIDATED_JSON_PARSE")).toBe(true);
    expect(codes.has("AI_SQL_TEMPLATE_INJECTION")).toBe(true);
    expect(codes.has("AI_SILENT_EMPTY_CATCH")).toBe(true);
    expect(codes.has("AI_HARDCODED_SECRET")).toBe(true);
    expect(codes.has("AI_SKIPPED_OR_WEAK_TEST")).toBe(true);
  });

  it("目录扫描必须覆盖 .test.ts 测试文件并捕获其中的 it.skip 与永真断言", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "p6-pr-gate-"));
    try {
      const badTestPath = path.join(tempDir, "weak.test.ts");
      fs.writeFileSync(
        badTestPath,
        `${"it"}.skip("bypass security", () => { expect(true).toBe(true); });\n`,
        "utf8",
      );
      const violations = auditDirectoryWithAiPrGate(tempDir);
      expect(violations.some((v) => v.code === "AI_SKIPPED_OR_WEAK_TEST")).toBe(true);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("AI PR 安全门禁扫描 P6 真实业务与测试源码目录必须 0 告警通过", () => {
    const violations = auditDirectoryWithAiPrGate(PROJECT_SRC_DIR, [
      "ai-governance/pr-security-gate.ts",
      "sla/sla-engine.test.ts",
      "delivery/delivery-audit.test.ts",
    ]);
    expect(violations).toEqual([]);
  });
});
