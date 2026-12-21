import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MultiTenantTaskOpsService, TaskOpsError } from "./domain/task-ops.js";
import { auditPlaywrightTestSource } from "./e2e-kit/e2e-audit.js";
import { startP6OpsServer } from "./server/app-server.js";

describe("P6 L38 测试金字塔底层：多租户工单领域单元测试", () => {
  it("member 可创建并流转本租户工单，blocked 缺原因返回 422", () => {
    const svc = new MultiTenantTaskOpsService();
    const member = {
      userId: "u-1",
      email: "alice@acme.dev",
      tenantSlug: "acme-eng" as const,
      role: "member" as const,
    };

    const created = svc.createTask(member, { title: "校验金字塔单元测试" });
    expect(created.status).toBe("todo");

    const started = svc.transitionTask(member, created.id, { action: "start" });
    expect(started.status).toBe("in_progress");

    expect(() => svc.transitionTask(member, created.id, { action: "block" })).toThrow(TaskOpsError);
  });

  it("viewer 角色写操作抛出 403，跨租户访问抛出隐蔽 404", () => {
    const svc = new MultiTenantTaskOpsService();
    const viewer = {
      userId: "u-2",
      email: "viewer@acme.dev",
      tenantSlug: "acme-eng" as const,
      role: "viewer" as const,
    };
    const member = {
      userId: "u-1",
      email: "alice@acme.dev",
      tenantSlug: "acme-eng" as const,
      role: "member" as const,
    };

    expect(() => svc.createTask(viewer, { title: "无权创建" })).toThrow("只读成员无权创建工单");
    expect(() => svc.transitionTask(member, "TF-2001", { action: "start" })).toThrow("未在当前工作区找到工单");
  });
});

describe("P6 L38 测试金字塔中层：本地全栈 HTTP 集成测试", () => {
  it("未登录访问 /workbench 重定向 302 到 /login；登录后 Cookie 可完成创建与流转并拦截跨租户", async () => {
    const server = await startP6OpsServer(0);
    try {
      const unauth = await fetch(`${server.baseUrl}/workbench`, { redirect: "manual" });
      expect(unauth.status).toBe(302);
      expect(unauth.headers.get("location")).toBe("/login");

      const login = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "alice@acme.dev", password: "acme-password-123" }),
      });
      expect(login.status).toBe(200);
      const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
      expect(cookie).toContain("p6_session=");

      const created = await fetch(`${server.baseUrl}/api/v1/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ title: "集成测试工单" }),
      });
      expect(created.status).toBe(201);

      const crossWrite = await fetch(`${server.baseUrl}/api/v1/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ title: "跨租户", tenantSlug: "beta-labs" }),
      });
      expect(crossWrite.status).toBe(403);
      expect(server.getLoginCallCount()).toBe(1);
    } finally {
      await server.close();
    }
  });
});

describe("P6 L38 AI 生成 E2E 静态反模式审计门禁", () => {
  it("能精准抓出 waitForTimeout、脆弱 CSS/XPath、force:true 与缺失断言 4 类反模式", () => {
    const badAiE2e = `
      test("ai bad test", async ({ page }) => {
        await page.locator(".card > div:nth-child(2) > button").click({ force: true });
        await page.waitForTimeout(3000);
      });
    `;
    const findings = auditPlaywrightTestSource(badAiE2e);
    const rules = findings.map((f) => f.rule);
    expect(rules).toContain("NO_FRAGILE_CSS_OR_XPATH_SELECTOR");
    expect(rules).toContain("NO_FORCE_CLICK_BYPASS");
    expect(rules).toContain("NO_HARDCODED_WAIT_FOR_TIMEOUT");
    expect(rules).toContain("MUST_CONTAIN_ASSERTION");
  });

  it("本项目真实 Playwright E2E 源码（auth.setup.ts 与 tenant-workflow.spec.ts）必须 0 违规通过审计", () => {
    const projectRoot = path.resolve(import.meta.dirname, "..");
    for (const rel of ["e2e/auth.setup.ts", "e2e/tenant-workflow.spec.ts"]) {
      const source = fs.readFileSync(path.join(projectRoot, rel), "utf8");
      expect(auditPlaywrightTestSource(source)).toEqual([]);
    }
  });
});
