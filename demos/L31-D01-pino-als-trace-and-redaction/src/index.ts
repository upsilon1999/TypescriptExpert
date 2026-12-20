import { AsyncLocalStorage } from "node:async_hooks";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import pino, { type LevelWithSilent, type Logger } from "pino";

export interface TraceContext {
  readonly traceId: string;
  readonly actorId: string;
}

export const traceStorage = new AsyncLocalStorage<TraceContext>();

export function getCurrentTraceId(): string {
  return traceStorage.getStore()?.traceId ?? "no-trace-context";
}

export interface CapturedPinoLogger {
  readonly logger: Logger;
  readonly lines: string[];
  getParsedEntries(): ReadonlyArray<Record<string, unknown>>;
}

export function createCapturedPinoLogger(level: LevelWithSilent = "info"): CapturedPinoLogger {
  const lines: string[] = [];
  const sink = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      for (const line of text.split("\n")) {
        if (line.trim().length > 0) lines.push(line);
      }
      callback();
    },
  });

  const logger = pino(
    {
      level,
      base: { service: "demo-order-api" },
      // 固定演示时间戳，确保本 Demo 每次运行输出 100% 确定性
      timestamp: () => ',"time":"2026-12-20T00:00:00.000Z"',
      mixin: () => ({ traceId: getCurrentTraceId() }),
      redact: {
        paths: [
          "headers.authorization",
          "headers.cookie",
          "payload.password",
          "payload.token",
          "payload.phone",
        ],
        censor: "[REDACTED]",
      },
    },
    sink,
  );

  return {
    logger,
    lines,
    getParsedEntries: () => lines.map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// 反例：用模块顶层变量存 traceId，并发 await 必然串味
let brokenGlobalTraceId = "unset";

export async function runBrokenGlobalExperiment(): Promise<
  ReadonlyArray<{ readonly request: string; readonly loggedTraceId: string }>
> {
  async function handleRequest(request: string, traceId: string, ioMs: number) {
    brokenGlobalTraceId = traceId;
    await delay(ioMs); // 模拟数据库异步 I/O，期间另一个请求会覆盖全局变量
    return { request, loggedTraceId: brokenGlobalTraceId };
  }

  return Promise.all([
    handleRequest("Request-A", "trace-A", 25),
    handleRequest("Request-B", "trace-B", 5),
  ]);
}

// 正例：AsyncLocalStorage 在整条异步链路自动隔离并透传 traceId（零传参）
export async function runAlsIsolationExperiment(): Promise<ReadonlyArray<Record<string, unknown>>> {
  const { logger, getParsedEntries } = createCapturedPinoLogger("info");

  async function writeOrderAudit(orderId: string, ioMs: number): Promise<void> {
    await delay(ioMs);
    // 注意：这里完全没有把 traceId 当参数传进来，Pino mixin 自动从 ALS 读取！
    logger.info({ event: "order.created", orderId }, "订单已落库并写入审计");
  }

  await Promise.all([
    traceStorage.run({ traceId: "trace-A", actorId: "emp-1" }, () => writeOrderAudit("ORD-A", 25)),
    traceStorage.run({ traceId: "trace-B", actorId: "emp-2" }, () => writeOrderAudit("ORD-B", 5)),
  ]);
  return getParsedEntries();
}

export function runRedactionAndLevelExperiment(): ReadonlyArray<Record<string, unknown>> {
  const { logger, getParsedEntries } = createCapturedPinoLogger("info");

  traceStorage.run({ traceId: "trace-redact-01", actorId: "mgr-1" }, () => {
    logger.debug({ step: "sql.params" }, "这条 debug 日志在 info 级别下应被过滤");
    logger.info(
      {
        event: "auth.login",
        orderId: "ORD-9001",
        headers: { authorization: "Bearer secret-jwt-token", cookie: "sid=xyz-999" },
        payload: { password: "SuperSecret123!", token: "refresh-abc", phone: "13800138000" },
      },
      "收到登录/审批请求（敏感字段应已自动脱敏）",
    );
  });

  return getParsedEntries();
}

async function main(): Promise<void> {
  console.log("=== 实验 1（反例）：模块全局变量在并发 await 下导致 traceId 串味 ===");
  for (const row of await runBrokenGlobalExperiment()) {
    console.log(`  ${row.request} 实际记下的 traceId = ${row.loggedTraceId}`);
  }

  console.log("\n=== 实验 2（正例）：AsyncLocalStorage 零传参隔离并发 traceId ===");
  const alsEntries = await runAlsIsolationExperiment();
  for (const entry of alsEntries) {
    console.log(`  orderId=${String(entry["orderId"])} | traceId=${String(entry["traceId"])}`);
  }

  console.log("\n=== 实验 3：Pino 日志级别过滤（info 过滤 debug）与敏感字段自动脱敏 ===");
  const redactedEntries = runRedactionAndLevelExperiment();
  console.log(`  实际输出条数: ${redactedEntries.length}（debug 已被过滤）`);
  console.log(`  NDJSON 原始输出: ${JSON.stringify(redactedEntries[0])}`);
}

const isDirectEntry =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectEntry) {
  void main();
}
