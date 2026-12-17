import Fastify, { type FastifyRequest } from "fastify";

interface TraceContext {
  readonly stages: string[];
  readonly startedAtNs: bigint;
}

const traceStore = new WeakMap<object, TraceContext>();
let latestStages: readonly string[] = [];

function recordStage(request: FastifyRequest, stage: string): void {
  traceStore.get(request)?.stages.push(stage);
}

function isBlockedQuery(query: unknown): boolean {
  return typeof query === "object" && query !== null && "block" in query && query.block === "1";
}

async function runLifecycleDemo(): Promise<void> {
  const app = Fastify({ logger: false });

  // 故意把 onResponse 写在最前面，证明执行顺序只看生命周期阶段，不看代码书写顺序
  app.addHook("onResponse", async (request, reply) => {
    const ctx = traceStore.get(request);
    if (ctx === undefined) {
      return;
    }
    const elapsedNs = process.hrtime.bigint() - ctx.startedAtNs;
    ctx.stages.push(`[8] onResponse -> 状态码=${reply.statusCode}, 单调计时已记录=${elapsedNs >= 0n}`);
    latestStages = ctx.stages;
  });

  app.addHook("onRequest", async (request, reply) => {
    traceStore.set(request, {
      stages: ["[1] onRequest -> 刚进门：检查身份/限流"],
      startedAtNs: process.hrtime.bigint(),
    });
    if (isBlockedQuery(request.query)) {
      recordStage(request, "    [短路拦截] onRequest 直接返回 401，跳过后续业务！");
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "安检口直接劝返" });
    }
  });

  app.addHook("preParsing", async (request) => {
    recordStage(request, "[2] preParsing -> 拆解请求体流之前（此时 body 尚未解析）");
  });

  app.addHook("preValidation", async (request) => {
    recordStage(request, `[3] preValidation -> 请求体已解析(body=${JSON.stringify(request.body ?? null)})`);
  });

  app.addHook("preHandler", async (request) => {
    recordStage(request, "[4] preHandler -> 参数校验通过，即将进入业务 handler");
  });

  app.addHook("preSerialization", async (request, _reply, payload) => {
    recordStage(request, "[6] preSerialization -> handler 返回对象，准备 JSON 序列化");
    return payload;
  });

  app.addHook("onSend", async (request, reply, payload) => {
    recordStage(request, "[7] onSend -> 最终字节就绪，发往网卡前可追加响应头");
    reply.header("x-lifecycle-traced", "true");
    return payload;
  });

  app.get("/ping", async (request) => {
    recordStage(request, "[5] handler -> 执行 GET /ping 业务逻辑");
    return { ok: true, route: "/ping" };
  });

  app.post("/echo", async (request) => {
    recordStage(request, "[5] handler -> 执行 POST /echo 业务逻辑");
    return { echoed: request.body ?? null };
  });

  console.log("=== 实验 1：正常 GET /ping 请求的完整 8 阶段生命周期 ===");
  const res1 = await app.inject({ method: "GET", url: "/ping" });
  latestStages.forEach((line) => console.log(line));
  console.log("响应:", res1.statusCode, res1.json());

  console.log("\n=== 实验 2：POST /echo 携带 JSON 请求体（观察 preParsing 前后变化） ===");
  const res2 = await app.inject({ method: "POST", url: "/echo", payload: { title: "Fastify" } });
  latestStages.forEach((line) => console.log(line));
  console.log("响应:", res2.statusCode, res2.json());

  console.log("\n=== 实验 3：在 onRequest 提前拦截（?block=1 短路返回 401） ===");
  const res3 = await app.inject({ method: "GET", url: "/ping?block=1" });
  latestStages.forEach((line) => console.log(line));
  console.log("响应:", res3.statusCode, res3.json(), "Header x-lifecycle-traced:", res3.headers["x-lifecycle-traced"]);

  await app.close();
}

await runLifecycleDemo();
