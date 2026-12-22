import { performance } from "node:perf_hooks";
import {
  computePercentile,
  type PercentileStats,
  type PerfMetricsSnapshot,
} from "./slow-request-monitor.js";

export interface LoadTestOptions {
  readonly baseUrl: string;
  readonly path: string;
  readonly method?: "GET" | "POST";
  readonly headers?: Record<string, string>;
  readonly body?: string;
  readonly totalRequests: number;
  readonly concurrency: number;
  readonly sloP95Ms?: number;
  readonly maxErrorRate?: number;
}

export interface LoadTestResult {
  readonly target: string;
  readonly totalRequests: number;
  readonly concurrency: number;
  readonly succeeded: number;
  readonly failed: number;
  readonly errorRate: number;
  readonly totalDurationMs: number;
  readonly rps: number;
  readonly latencyMs: PercentileStats;
  readonly sloPassed: boolean;
  readonly sloViolations: readonly string[];
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

/** 轻量级 HTTP 并发压测引擎：基于原生 fetch 与固定 worker 池输出分位数与 SLO 诊断 */
export async function runHttpLoadTest(options: LoadTestOptions): Promise<LoadTestResult> {
  const method = options.method ?? "GET";
  const sloP95Ms = options.sloP95Ms ?? 100;
  const maxErrorRate = options.maxErrorRate ?? 0;
  const url = `${options.baseUrl}${options.path}`;
  const latencies: number[] = [];
  let succeeded = 0;
  let failed = 0;
  let nextIndex = 0;

  const startedAll = performance.now();

  async function worker(): Promise<void> {
    while (nextIndex < options.totalRequests) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= options.totalRequests) break;

      const reqStart = performance.now();
      try {
        const init: RequestInit = { method };
        if (options.headers !== undefined) {
          init.headers = options.headers;
        }
        if (options.body !== undefined) {
          init.body = options.body;
        }
        const resp = await fetch(url, init);
        await resp.arrayBuffer();
        const elapsed = performance.now() - reqStart;
        latencies.push(elapsed);
        if (resp.ok) {
          succeeded += 1;
        } else {
          failed += 1;
        }
      } catch {
        latencies.push(performance.now() - reqStart);
        failed += 1;
      }
    }
  }

  const workerCount = Math.max(1, Math.min(options.concurrency, options.totalRequests));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const totalDurationMs = round2(Math.max(1, performance.now() - startedAll));
  const rawErrorRate = options.totalRequests === 0 ? 0 : failed / options.totalRequests;
  const errorRate = Number(rawErrorRate.toFixed(4));
  const rps = round2((options.totalRequests / totalDurationMs) * 1000);
  const latencyMs: PercentileStats = {
    p50: computePercentile(latencies, 50),
    p95: computePercentile(latencies, 95),
    p99: computePercentile(latencies, 99),
    max: latencies.length === 0 ? 0 : round2(Math.max(...latencies)),
  };

  const sloViolations: string[] = [];
  if (latencyMs.p95 > sloP95Ms) {
    sloViolations.push(`P95 延迟 ${latencyMs.p95}ms 超出 SLO 预算 ${sloP95Ms}ms`);
  }
  if (rawErrorRate > maxErrorRate) {
    sloViolations.push(
      `错误率 ${(rawErrorRate * 100).toFixed(2)}% 超出上限 ${(maxErrorRate * 100).toFixed(2)}%`,
    );
  }

  return {
    target: `${method} ${options.path}`,
    totalRequests: options.totalRequests,
    concurrency: workerCount,
    succeeded,
    failed,
    errorRate,
    totalDurationMs,
    rps,
    latencyMs,
    sloPassed: sloViolations.length === 0,
    sloViolations,
  };
}

/** 将压测结果与服务端实时运行指标合成结构化 Markdown 性能诊断报告 */
export function formatPerfDiagnosticReport(
  result: LoadTestResult,
  serverMetrics: PerfMetricsSnapshot,
): string {
  const lines: string[] = [
    "# P6 性能压测与接口慢日志告警诊断报告",
    "",
    `- **压测目标**：\`${result.target}\``,
    `- **请求总量 / 并发数**：\`${result.totalRequests}\` 请求 / \`${result.concurrency}\` 并发`,
    `- **吞吐量 (RPS)**：\`${result.rps} req/s\`（总耗时 \`${result.totalDurationMs}ms\`）`,
    `- **成功 / 失败**：\`${result.succeeded}\` 成功 / \`${result.failed}\` 失败（错误率 \`${(result.errorRate * 100).toFixed(2)}%\`）`,
    `- **客户端延迟分位 (ms)**：P50=\`${result.latencyMs.p50}\` | P95=\`${result.latencyMs.p95}\` | P99=\`${result.latencyMs.p99}\` | Max=\`${result.latencyMs.max}\``,
    `- **服务端 Event Loop 延迟 (ms)**：P50=\`${serverMetrics.eventLoopDelayMs.p50}\` | P95=\`${serverMetrics.eventLoopDelayMs.p95}\` | P99=\`${serverMetrics.eventLoopDelayMs.p99}\` | Max=\`${serverMetrics.eventLoopDelayMs.max}\``,
    `- **服务端内存快照 (MB)**：heapUsed=\`${serverMetrics.memoryMb.heapUsed}\` / heapTotal=\`${serverMetrics.memoryMb.heapTotal}\` / rss=\`${serverMetrics.memoryMb.rss}\``,
    `- **慢请求告警统计**（阈值 \`>= ${serverMetrics.slowThresholdMs}ms\`）：共捕获 \`${serverMetrics.slowRequestCount}\` 条（有界保留最近 \`${serverMetrics.recentSlowRequests.length}\` 条）`,
    `- **SLO 门禁结论**：${result.sloPassed ? "PASSED（全部达标）" : `FAILED（${result.sloViolations.join("；")}）`}`,
  ];

  if (serverMetrics.recentSlowRequests.length > 0) {
    lines.push("", "## 最近慢请求告警明细");
    for (const alert of serverMetrics.recentSlowRequests.slice(-5)) {
      lines.push(
        `- [${alert.timestamp}] ${alert.method} ${alert.pathname} -> ${alert.statusCode}（耗时 ${alert.durationMs}ms >= 阈值 ${alert.thresholdMs}ms）`,
      );
    }
  }

  return lines.join("\n");
}
