import { monitorEventLoopDelay } from "node:perf_hooks";

export interface RequestTimingInput {
  readonly method: string;
  readonly pathname: string;
  readonly statusCode: number;
  readonly durationMs: number;
}

export interface SlowRequestAlert {
  readonly timestamp: string;
  readonly method: string;
  readonly pathname: string;
  readonly statusCode: number;
  readonly durationMs: number;
  readonly thresholdMs: number;
}

export interface PercentileStats {
  readonly p50: number;
  readonly p95: number;
  readonly p99: number;
  readonly max: number;
}

export interface PerfMetricsSnapshot {
  readonly slowThresholdMs: number;
  readonly totalRequests: number;
  readonly slowRequestCount: number;
  readonly latencyMs: PercentileStats;
  readonly eventLoopDelayMs: PercentileStats;
  readonly memoryMb: {
    readonly heapUsed: number;
    readonly heapTotal: number;
    readonly rss: number;
  };
  readonly recentSlowRequests: readonly SlowRequestAlert[];
}

export interface SlowRequestMonitorOptions {
  readonly slowThresholdMs?: number;
  readonly maxSamples?: number;
  readonly maxSlowLogs?: number;
  readonly onSlowRequest?: (alert: SlowRequestAlert) => void;
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

/** 计算给定样本数组的百分位数（支持 P50 / P95 / P99） */
export function computePercentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1),
  );
  return round2(sorted[index] ?? 0);
}

/** 有界接口性能监控器：采集 P50/P95/P99、慢请求告警、事件循环延迟与堆内存 */
export class SlowRequestMonitor {
  private readonly slowThresholdMs: number;
  private readonly maxSamples: number;
  private readonly maxSlowLogs: number;
  private readonly onSlowRequest: ((alert: SlowRequestAlert) => void) | undefined;
  private readonly latencySamples: number[] = [];
  private readonly slowLogs: SlowRequestAlert[] = [];
  private readonly elHistogram = monitorEventLoopDelay({ resolution: 10 });
  private totalRequests = 0;
  private slowRequestCount = 0;

  public constructor(options: SlowRequestMonitorOptions = {}) {
    this.slowThresholdMs = options.slowThresholdMs ?? 50;
    this.maxSamples = options.maxSamples ?? 500;
    this.maxSlowLogs = options.maxSlowLogs ?? 50;
    this.onSlowRequest = options.onSlowRequest;
    this.elHistogram.enable();
  }

  public recordRequest(input: RequestTimingInput): SlowRequestAlert | undefined {
    this.totalRequests += 1;
    const durationMs = round2(Math.max(0, input.durationMs));

    // 有界样本窗口，防止监控组件自身成为内存泄漏源
    if (this.latencySamples.length >= this.maxSamples) {
      this.latencySamples.shift();
    }
    this.latencySamples.push(durationMs);

    if (durationMs < this.slowThresholdMs) {
      return undefined;
    }

    this.slowRequestCount += 1;
    const alert: SlowRequestAlert = {
      timestamp: new Date().toISOString(),
      method: input.method,
      pathname: input.pathname,
      statusCode: input.statusCode,
      durationMs,
      thresholdMs: this.slowThresholdMs,
    };
    if (this.slowLogs.length >= this.maxSlowLogs) {
      this.slowLogs.shift();
    }
    this.slowLogs.push(alert);
    this.onSlowRequest?.(alert);
    return alert;
  }

  public getSnapshot(): PerfMetricsSnapshot {
    const mem = process.memoryUsage();
    const maxLatency =
      this.latencySamples.length === 0 ? 0 : round2(Math.max(...this.latencySamples));
    const nsToMs = (ns: number): number => round2(Math.max(0, ns) / 1e6);

    return {
      slowThresholdMs: this.slowThresholdMs,
      totalRequests: this.totalRequests,
      slowRequestCount: this.slowRequestCount,
      latencyMs: {
        p50: computePercentile(this.latencySamples, 50),
        p95: computePercentile(this.latencySamples, 95),
        p99: computePercentile(this.latencySamples, 99),
        max: maxLatency,
      },
      eventLoopDelayMs: {
        p50: nsToMs(this.elHistogram.percentile(50)),
        p95: nsToMs(this.elHistogram.percentile(95)),
        p99: nsToMs(this.elHistogram.percentile(99)),
        max: nsToMs(this.elHistogram.max),
      },
      memoryMb: {
        heapUsed: round2(mem.heapUsed / (1024 * 1024)),
        heapTotal: round2(mem.heapTotal / (1024 * 1024)),
        rss: round2(mem.rss / (1024 * 1024)),
      },
      recentSlowRequests: [...this.slowLogs],
    };
  }

  public dispose(): void {
    this.elHistogram.disable();
  }
}
