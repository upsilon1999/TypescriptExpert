import http from "node:http";
import type { AddressInfo } from "node:net";

export interface StorageStateSnapshot {
  readonly cookieHeader: string;
  readonly savedAtOrigin: string;
}

export interface TraceEvent {
  readonly step: string;
  readonly method: string;
  readonly path: string;
  readonly status: number;
  readonly note: string;
}

export interface MiniE2eServer {
  readonly baseUrl: string;
  readonly getLoginCallCount: () => number;
  readonly close: () => Promise<void>;
}

const VALID_TOKENS: Readonly<Record<string, { readonly user: string; readonly tenantId: string }>> = {
  "sess-acme-001": { user: "alice@acme.dev", tenantId: "acme-eng" },
};

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export async function startMiniFullstackServer(): Promise<MiniE2eServer> {
  let loginCallCount = 0;
  const tasks: Array<{ readonly id: string; readonly tenantId: string; readonly title: string }> = [];
  const json = (res: http.ServerResponse, status: number, payload: unknown, extra?: http.OutgoingHttpHeaders) =>
    res.writeHead(status, { "content-type": "application/json", ...extra }).end(JSON.stringify(payload));

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";
    if (req.method === "POST" && url === "/api/login") {
      loginCallCount += 1;
      const body = await readJsonBody(req);
      if (body["email"] === "alice@acme.dev" && body["password"] === "secret-123") {
        json(res, 200, { ok: true, tenantId: "acme-eng" }, { "set-cookie": "session=sess-acme-001; HttpOnly; Path=/" });
        return;
      }
      json(res, 401, { code: "INVALID_CREDENTIALS" });
      return;
    }
    const sessionId = /session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
    const session = sessionId ? VALID_TOKENS[sessionId] : undefined;
    if (!session) {
      json(res, 401, { code: "UNAUTHENTICATED" });
      return;
    }
    if (req.method === "POST" && url === "/api/tasks") {
      const body = await readJsonBody(req);
      const targetTenantId = typeof body["tenantId"] === "string" ? body["tenantId"] : session.tenantId;
      if (targetTenantId !== session.tenantId) {
        json(res, 403, { code: "CROSS_TENANT_FORBIDDEN" });
        return;
      }
      const created = { id: `TF-${1001 + tasks.length}`, tenantId: session.tenantId, title: String(body["title"] ?? "") };
      tasks.push(created);
      json(res, 201, created);
      return;
    }
    if (req.method === "GET" && url === "/workbench") {
      const html = tasks.map((t) => `<li data-testid="task-item">${t.id}: ${t.title}</li>`).join("");
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<main><ul>${html}</ul></main>`);
      return;
    }
    res.writeHead(404).end("Not Found");
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    getLoginCallCount: () => loginCallCount,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

export async function runAuthSetup(baseUrl: string): Promise<StorageStateSnapshot> {
  const resp = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "alice@acme.dev", password: "secret-123" }),
  });
  const cookiePair = (resp.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  if (resp.status !== 200 || !cookiePair) throw new Error(`Auth setup failed with HTTP ${resp.status}`);
  return { cookieHeader: cookiePair, savedAtOrigin: baseUrl };
}

export async function runDemo(): Promise<void> {
  const srv = await startMiniFullstackServer();
  const traceLog: TraceEvent[] = [];
  try {
    console.log("=== 实验 1：Auth Setup 生成 storageState，后续 2 个隔离上下文零重复登录复用 ===");
    const storageState = await runAuthSetup(srv.baseUrl);
    console.log(`storageState 已生成：cookie=${storageState.cookieHeader} | 登录接口累计调用=${srv.getLoginCallCount()} 次`);
    console.log("\n=== 实验 2：复用登录态提交工单 + 接口 201 与页面 DOM 双重断言 ===");
    const createResp = await fetch(`${srv.baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: storageState.cookieHeader },
      body: JSON.stringify({ tenantId: "acme-eng", title: "修复支付超时告警" }),
    });
    const created = (await createResp.json()) as { id: string; title: string };
    traceLog.push({ step: "提交工单表单", method: "POST", path: "/api/tasks", status: createResp.status, note: `created=${created.id}` });
    const pageHtml = await (await fetch(`${srv.baseUrl}/workbench`, { headers: { cookie: storageState.cookieHeader } })).text();
    console.log(`接口状态码=${createResp.status} | DOM 渲染断言=${pageHtml.includes("TF-1001: 修复支付超时告警")} | 登录接口仍仅调用=${srv.getLoginCallCount()} 次`);
    console.log("\n=== 实验 3：跨租户越权访问拦截（403）与 Trace 黑匣子事件回放 ===");
    const crossResp = await fetch(`${srv.baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: storageState.cookieHeader },
      body: JSON.stringify({ tenantId: "beta-labs", title: "越权篡改工单" }),
    });
    const crossBody = (await crossResp.json()) as { code: string };
    traceLog.push({ step: "跨租户越权探测", method: "POST", path: "/api/tasks", status: crossResp.status, note: crossBody.code });
    console.log(`跨租户写入响应：HTTP ${crossResp.status} (${crossBody.code})`);
    console.log("Trace 事件回放：", JSON.stringify(traceLog));
  } finally {
    await srv.close();
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) await runDemo();
