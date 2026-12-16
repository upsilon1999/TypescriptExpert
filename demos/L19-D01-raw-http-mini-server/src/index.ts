import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

interface NoteItem {
  readonly id: number;
  readonly title: string;
}

const notes: NoteItem[] = [];
let nextId = 1;

function sendJson(res: ServerResponse, status: number, payload: unknown, extra?: Record<string, string>): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extra });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

// 约 60 行核心原生 node:http 路由与 JSON 处理器
async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const method = req.method ?? "GET";

  if (url.pathname === "/health") {
    if (method !== "GET") {
      sendJson(res, 405, { error: "仅允许 GET 方法" }, { Allow: "GET" });
      return;
    }
    sendJson(res, 200, { status: "ok", server: "raw-node-http" });
    return;
  }

  if (url.pathname === "/notes") {
    if (method === "GET") return sendJson(res, 200, { total: notes.length, items: notes });
    if (method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (typeof body !== "object" || body === null || !("title" in body) || typeof body.title !== "string" || body.title.trim() === "") {
          return sendJson(res, 400, { error: "字段 title 必须为非空字符串" });
        }
        const created: NoteItem = { id: nextId++, title: body.title.trim() };
        notes.push(created);
        return sendJson(res, 201, created);
      } catch (error) {
        if (error instanceof SyntaxError) return sendJson(res, 400, { error: "请求体不是合法的 JSON 格式" });
        throw error;
      }
    }
    return sendJson(res, 405, { error: "仅允许 GET 或 POST 方法" }, { Allow: "GET, POST" });
  }

  if (url.pathname.startsWith("/notes/")) {
    const rawId = url.pathname.slice("/notes/".length);
    if (method !== "DELETE") return sendJson(res, 405, { error: "仅允许 DELETE 方法" }, { Allow: "DELETE" });
    if (!/^[1-9]\d*$/.test(rawId)) return sendJson(res, 400, { error: "便签 id 必须为正整数" });
    const idx = notes.findIndex((item) => item.id === Number(rawId));
    if (idx === -1) return sendJson(res, 404, { error: `未找到 id=${rawId} 的便签` });
    notes.splice(idx, 1);
    res.writeHead(204).end();
    return;
  }

  sendJson(res, 404, { error: `路径 ${url.pathname} 不存在` });
}

const server: Server = createServer((req, res) => {
  void handleRequest(req, res).catch((error: unknown) => {
    const code = error instanceof Error && "code" in error ? ` [${String(error.code)}]` : "";
    const detail = error instanceof Error ? `${error.name}${code}: ${error.message}` : String(error);
    console.error(`[服务器未捕获异常] ${detail}`);
    process.exitCode = 1;
    if (!res.headersSent) sendJson(res, 500, { error: "服务器内部错误" });
  });
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (address === null || typeof address === "string") throw new Error("无法获取本地监听端口");
const baseUrl = `http://127.0.0.1:${address.port}`;

try {
  console.log("=== 实验 1：GET /health 与 GET /notes 观察状态码与 Content-Type ===");
  const r1 = await fetch(`${baseUrl}/health`);
  console.log(`GET /health -> status=${r1.status}, content-type=${r1.headers.get("content-type")}, body=${await r1.text()}`);
  const r2 = await fetch(`${baseUrl}/notes`);
  console.log(`GET /notes  -> status=${r2.status}, body=${await r2.text()}`);

  console.log("\n=== 实验 2：POST /notes 连发 2 次相同请求（非幂等：每次都新建一条） ===");
  const postOpts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "看懂 HTTP 报文" }) };
  const p1 = await fetch(`${baseUrl}/notes`, postOpts);
  const p2 = await fetch(`${baseUrl}/notes`, postOpts);
  console.log(`第 1 次 POST -> status=${p1.status}, body=${await p1.text()}`);
  console.log(`第 2 次 POST -> status=${p2.status}, body=${await p2.text()}`);

  console.log("\n=== 实验 3：DELETE /notes/1 连发 2 次（幂等：资源最终状态一致） ===");
  const d1 = await fetch(`${baseUrl}/notes/1`, { method: "DELETE" });
  const d2 = await fetch(`${baseUrl}/notes/1`, { method: "DELETE" });
  console.log(`第 1 次 DELETE -> status=${d1.status} (无响应体)`);
  console.log(`第 2 次 DELETE -> status=${d2.status}, body=${await d2.text()}`);
  console.log(`两次 DELETE 后列表 -> ${await (await fetch(`${baseUrl}/notes`)).text()}`);

  console.log("\n=== 实验 4：坏 JSON 报 400、错误方法报 405、未知路径报 404 ===");
  const bad = await fetch(`${baseUrl}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{broken-json" });
  const wrong = await fetch(`${baseUrl}/health`, { method: "PUT" });
  const miss = await fetch(`${baseUrl}/unknown`);
  console.log(`POST 坏 JSON -> status=${bad.status}, body=${await bad.text()}`);
  console.log(`PUT /health  -> status=${wrong.status}, allow=${wrong.headers.get("allow")}, body=${await wrong.text()}`);
  console.log(`GET /unknown -> status=${miss.status}, body=${await miss.text()}`);
} finally {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}
