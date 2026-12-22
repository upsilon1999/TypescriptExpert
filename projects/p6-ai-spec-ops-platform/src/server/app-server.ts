import http from "node:http";
import type { AddressInfo } from "node:net";
import { performance } from "node:perf_hooks";
import { z } from "zod";
import {
  MultiTenantTaskOpsService,
  TaskOpsError,
  type AuthenticatedActor,
} from "../domain/task-ops.js";
import {
  SlowRequestMonitor,
  type PerfMetricsSnapshot,
  type SlowRequestMonitorOptions,
} from "../perf/slow-request-monitor.js";
import { SlaAlertEngine } from "../sla/sla-engine.js";

const LoginInputSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1),
  })
  .strict();

interface DemoCredential extends AuthenticatedActor {
  readonly password: string;
  readonly token: string;
}

const DEMO_USERS: readonly DemoCredential[] = [
  {
    userId: "u-acme-member",
    email: "alice@acme.dev",
    password: "acme-password-123",
    tenantSlug: "acme-eng",
    role: "member",
    token: "tok-acme-member",
  },
  {
    userId: "u-acme-viewer",
    email: "viewer@acme.dev",
    password: "viewer-password-123",
    tenantSlug: "acme-eng",
    role: "viewer",
    token: "tok-acme-viewer",
  },
  {
    userId: "u-beta-owner",
    email: "bob@beta.dev",
    password: "beta-password-123",
    tenantSlug: "beta-labs",
    role: "owner",
    token: "tok-beta-owner",
  },
];

function findActorByCookie(cookieHeader: string | undefined): AuthenticatedActor | undefined {
  const token = /p6_session=([^;]+)/.exec(cookieHeader ?? "")?.[1];
  if (!token) return undefined;
  const matched = DEMO_USERS.find((u) => u.token === token);
  if (!matched) return undefined;
  return {
    userId: matched.userId,
    email: matched.email,
    tenantSlug: matched.tenantSlug,
    role: matched.role,
  };
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new TaskOpsError(400, "INVALID_JSON", "请求体不是合法的 JSON 格式");
  }
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
  reqStartedAt: number,
  extraHeaders?: http.OutgoingHttpHeaders,
): void {
  const durationMs = (performance.now() - reqStartedAt).toFixed(2);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "x-response-time-ms": durationMs,
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function renderLoginHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8" /><title>P6 登录 - AI Spec Ops Platform</title></head>
<body>
  <main>
    <h1>P6 企业交付工作台登录</h1>
    <form id="login-form">
      <label for="email">工作邮箱</label>
      <input id="email" name="email" type="email" required />
      <label for="password">登录密码</label>
      <input id="password" name="password" type="password" required />
      <button type="submit">登录工作台</button>
    </form>
    <p id="login-error" role="alert"></p>
  </main>
  <script>
    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;
      const resp = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      if (resp.ok) {
        window.location.href = "/workbench";
        return;
      }
      const err = await resp.json();
      document.getElementById("login-error").textContent = err.detail || "登录失败";
    });
  </script>
</body>
</html>`;
}

function renderWorkbenchHtml(actor: AuthenticatedActor): string {
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8" /><title>P6 工单工作台 - ${actor.tenantSlug}</title></head>
<body>
  <main>
    <h1>多租户工单工作台</h1>
    <p data-testid="actor-badge">${actor.email} | 租户: ${actor.tenantSlug} | 角色: ${actor.role}</p>
    <form id="create-task-form">
      <label for="task-title">工单标题</label>
      <input id="task-title" name="title" type="text" required />
      <button type="submit">创建工单</button>
    </form>
    <p id="feedback" role="alert"></p>
    <ul id="task-list" aria-label="工单列表"></ul>
  </main>
  <script>
    const listEl = document.getElementById("task-list");
    const feedbackEl = document.getElementById("feedback");

    async function loadTasks() {
      const resp = await fetch("/api/v1/tasks");
      const data = await resp.json();
      listEl.innerHTML = "";
      for (const task of data.items) {
        const li = document.createElement("li");
        li.setAttribute("data-testid", "task-row-" + task.id);
        const span = document.createElement("span");
        span.textContent = task.id + " | " + task.title + " | 状态: " + task.status;
        li.appendChild(span);
        if (task.status === "todo") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = "开始处理";
          btn.addEventListener("click", async () => {
            const tr = await fetch("/api/v1/tasks/" + task.id + "/transition", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "start" })
            });
            if (!tr.ok) {
              const err = await tr.json();
              feedbackEl.textContent = err.detail || "状态流转失败";
              return;
            }
            feedbackEl.textContent = "已开始处理 " + task.id;
            await loadTasks();
          });
          li.appendChild(btn);
        }
        listEl.appendChild(li);
      }
    }

    document.getElementById("create-task-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("task-title");
      const resp = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: input.value })
      });
      if (!resp.ok) {
        const err = await resp.json();
        feedbackEl.textContent = err.detail || "创建失败";
        return;
      }
      input.value = "";
      feedbackEl.textContent = "工单创建成功";
      await loadTasks();
    });

    loadTasks();
  </script>
</body>
</html>`;
}

export interface P6OpsServerOptions extends SlowRequestMonitorOptions {
  readonly host?: string;
}

export interface P6OpsServerHandle {
  readonly baseUrl: string;
  readonly host: string;
  readonly port: number;
  readonly getLoginCallCount: () => number;
  readonly getPerfSnapshot: () => PerfMetricsSnapshot;
  readonly close: () => Promise<void>;
}

export async function startP6OpsServer(
  port = 0,
  options: P6OpsServerOptions = {},
): Promise<P6OpsServerHandle> {
  const taskService = new MultiTenantTaskOpsService();
  const perfMonitor = new SlowRequestMonitor(options);
  const slaEngine = new SlaAlertEngine();
  let loginCallCount = 0;

  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    const reqStartedAt = performance.now();
    res.once("finish", () => {
      perfMonitor.recordRequest({
        method: req.method ?? "GET",
        pathname,
        statusCode: res.statusCode,
        durationMs: performance.now() - reqStartedAt,
      });
    });

    try {
      if (req.method === "GET" && pathname === "/api/v1/health") {
        sendJson(res, 200, { status: "ok", service: "p6-ai-spec-ops-platform" }, reqStartedAt);
        return;
      }

      if (req.method === "GET" && pathname === "/login") {
        res
          .writeHead(200, {
            "content-type": "text/html; charset=utf-8",
            "x-response-time-ms": (performance.now() - reqStartedAt).toFixed(2),
          })
          .end(renderLoginHtml());
        return;
      }

      if (req.method === "POST" && pathname === "/api/v1/auth/login") {
        loginCallCount += 1;
        const body = await readJsonBody(req);
        const parsed = LoginInputSchema.safeParse(body);
        if (!parsed.success) {
          sendJson(
            res,
            400,
            { code: "VALIDATION_FAILED", detail: "请输入有效邮箱和密码" },
            reqStartedAt,
          );
          return;
        }
        const matched = DEMO_USERS.find(
          (u) => u.email === parsed.data.email && u.password === parsed.data.password,
        );
        if (!matched) {
          sendJson(
            res,
            401,
            { code: "INVALID_CREDENTIALS", detail: "邮箱或密码不正确" },
            reqStartedAt,
          );
          return;
        }
        sendJson(
          res,
          200,
          { email: matched.email, tenantSlug: matched.tenantSlug, role: matched.role },
          reqStartedAt,
          { "set-cookie": `p6_session=${matched.token}; HttpOnly; SameSite=Lax; Path=/` },
        );
        return;
      }

      const actor = findActorByCookie(req.headers.cookie);

      if (req.method === "GET" && pathname === "/workbench") {
        if (!actor) {
          res
            .writeHead(302, {
              location: "/login",
              "x-response-time-ms": (performance.now() - reqStartedAt).toFixed(2),
            })
            .end();
          return;
        }
        res
          .writeHead(200, {
            "content-type": "text/html; charset=utf-8",
            "x-response-time-ms": (performance.now() - reqStartedAt).toFixed(2),
          })
          .end(renderWorkbenchHtml(actor));
        return;
      }

      if (!actor) {
        sendJson(
          res,
          401,
          { code: "UNAUTHENTICATED", detail: "请先登录后再访问接口" },
          reqStartedAt,
        );
        return;
      }

      if (req.method === "GET" && pathname === "/api/v1/auth/me") {
        sendJson(res, 200, actor, reqStartedAt);
        return;
      }

      if (req.method === "GET" && pathname === "/api/v1/ops/perf-metrics") {
        sendJson(res, 200, perfMonitor.getSnapshot(), reqStartedAt);
        return;
      }

      if (req.method === "GET" && pathname === "/api/v1/sla/alerts") {
        const tasks = taskService.listTasks(actor);
        sendJson(res, 200, slaEngine.evaluateTenantTasks(actor, tasks), reqStartedAt);
        return;
      }

      if (req.method === "PUT" && pathname === "/api/v1/sla/policy") {
        const body = await readJsonBody(req);
        const updatedPolicy = slaEngine.updatePolicy(actor, body);
        sendJson(res, 200, { tenantSlug: actor.tenantSlug, policy: updatedPolicy }, reqStartedAt);
        return;
      }

      if (req.method === "GET" && pathname === "/api/v1/tasks") {
        sendJson(res, 200, { items: taskService.listTasks(actor) }, reqStartedAt);
        return;
      }

      if (req.method === "POST" && pathname === "/api/v1/tasks") {
        const body = await readJsonBody(req);
        const created = taskService.createTask(actor, body);
        sendJson(res, 201, created, reqStartedAt);
        return;
      }

      const transitionMatch = /^\/api\/v1\/tasks\/([^/]+)\/transition$/.exec(pathname);
      if (req.method === "POST" && transitionMatch?.[1]) {
        const body = await readJsonBody(req);
        const updated = taskService.transitionTask(actor, transitionMatch[1], body);
        sendJson(res, 200, updated, reqStartedAt);
        return;
      }

      sendJson(res, 404, { code: "NOT_FOUND", detail: `未找到路径 ${pathname}` }, reqStartedAt);
    } catch (err) {
      if (err instanceof TaskOpsError) {
        sendJson(res, err.statusCode, { code: err.code, detail: err.message }, reqStartedAt);
        return;
      }
      sendJson(res, 500, { code: "INTERNAL_ERROR", detail: "服务器内部异常" }, reqStartedAt);
    }
  });

  const host = options.host ?? "127.0.0.1";
  await new Promise<void>((resolve) => server.listen(port, host, resolve));
  const address = server.address() as AddressInfo;
  const connectHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  return {
    baseUrl: `http://${connectHost}:${address.port}`,
    host,
    port: address.port,
    getLoginCallCount: () => loginCallCount,
    getPerfSnapshot: () => perfMonitor.getSnapshot(),
    close: () => {
      perfMonitor.dispose();
      return new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    },
  };
}
