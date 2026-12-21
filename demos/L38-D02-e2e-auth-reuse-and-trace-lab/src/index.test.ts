import { describe, expect, it } from "vitest";
import { runAuthSetup, startMiniFullstackServer } from "./index.js";

describe("L38-D02 storageState 鉴权复用与全栈 E2E 闭环", () => {
  it("通过一次 Auth Setup 生成 storageState 后，多步业务请求零重复调用登录接口", async () => {
    const srv = await startMiniFullstackServer();
    try {
      const storageState = await runAuthSetup(srv.baseUrl);
      expect(srv.getLoginCallCount()).toBe(1);

      const createResp = await fetch(`${srv.baseUrl}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: storageState.cookieHeader },
        body: JSON.stringify({ tenantId: "acme-eng", title: "补齐 E2E 回归用例" }),
      });
      expect(createResp.status).toBe(201);

      const html = await (
        await fetch(`${srv.baseUrl}/workbench`, { headers: { cookie: storageState.cookieHeader } })
      ).text();
      expect(html).toContain("TF-1001: 补齐 E2E 回归用例");
      expect(srv.getLoginCallCount()).toBe(1);
    } finally {
      await srv.close();
    }
  });

  it("未携带 storageState Cookie 时被服务端 401 拦截", async () => {
    const srv = await startMiniFullstackServer();
    try {
      const resp = await fetch(`${srv.baseUrl}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tenantId: "acme-eng", title: "无凭证请求" }),
      });
      expect(resp.status).toBe(401);
    } finally {
      await srv.close();
    }
  });

  it("已登录 acme-eng 租户试图向 beta-labs 写入工单时被 403 严格拦截", async () => {
    const srv = await startMiniFullstackServer();
    try {
      const storageState = await runAuthSetup(srv.baseUrl);
      const resp = await fetch(`${srv.baseUrl}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: storageState.cookieHeader },
        body: JSON.stringify({ tenantId: "beta-labs", title: "跨租户越权" }),
      });
      expect(resp.status).toBe(403);
      const body = (await resp.json()) as { code: string };
      expect(body.code).toBe("CROSS_TENANT_FORBIDDEN");
    } finally {
      await srv.close();
    }
  });
});
