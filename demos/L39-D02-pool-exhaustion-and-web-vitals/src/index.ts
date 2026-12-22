import { pathToFileURL } from "node:url";

export class PoolExhaustedError extends Error {
  public readonly code = "POOL_EXHAUSTED" as const;

  public constructor(max: number, timeoutMs: number) {
    super(`数据库连接池耗尽：最大连接数 ${max} 已全被占用，等待 ${timeoutMs}ms 超时`);
    this.name = "PoolExhaustedError";
  }
}

export interface PoolStats {
  readonly max: number;
  readonly active: number;
  readonly idle: number;
  readonly waiting: number;
}

interface Waiter {
  readonly resolve: (connId: string) => void;
  readonly reject: (err: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** 模拟 PostgreSQL 连接池：精确还原 max 上限、等待队列与 acquireTimeout 超时机制 */
export class ConnectionPoolSimulator {
  private readonly idleQueue: string[] = [];
  private readonly activeSet = new Set<string>();
  private readonly waiters: Waiter[] = [];

  public constructor(
    private readonly max: number,
    private readonly acquireTimeoutMs: number,
  ) {
    for (let i = 1; i <= max; i += 1) {
      this.idleQueue.push(`pg-conn-${i}`);
    }
  }

  public acquire(): Promise<string> {
    const freeConn = this.idleQueue.shift();
    if (freeConn !== undefined) {
      this.activeSet.add(freeConn);
      return Promise.resolve(freeConn);
    }

    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const idx = this.waiters.indexOf(waiter);
          if (idx >= 0) this.waiters.splice(idx, 1);
          reject(new PoolExhaustedError(this.max, this.acquireTimeoutMs));
        }, this.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  public release(connId: string): void {
    if (!this.activeSet.has(connId)) return;
    const nextWaiter = this.waiters.shift();
    if (nextWaiter) {
      clearTimeout(nextWaiter.timer);
      nextWaiter.resolve(connId);
      return;
    }
    this.activeSet.delete(connId);
    this.idleQueue.push(connId);
  }

  public getStats(): PoolStats {
    return {
      max: this.max,
      active: this.activeSet.size,
      idle: this.idleQueue.length,
      waiting: this.waiters.length,
    };
  }
}

/** 反例：异常分支漏写 finally 释放连接，导致连接池迅速枯竭 */
export async function runQueryWithLeak(
  pool: ConnectionPoolSimulator,
  shouldFail: boolean,
): Promise<string> {
  const connId = await pool.acquire();
  if (shouldFail) {
    throw new Error("SQL 约束冲突（异常退出，忘记归还连接！）");
  }
  pool.release(connId);
  return `ok:${connId}`;
}

/** 正例：无论查询成功还是抛错，都在 finally 中无条件归还数据库连接 */
export async function runQuerySafely(
  pool: ConnectionPoolSimulator,
  durationMs: number,
  shouldFail = false,
): Promise<string> {
  const connId = await pool.acquire();
  try {
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    if (shouldFail) {
      throw new Error("SQL 约束冲突（已安全归还连接）");
    }
    return `ok:${connId}`;
  } finally {
    pool.release(connId);
  }
}

export type VitalRating = "good" | "needs-improvement" | "poor";

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
}

export interface WebVitalsReport {
  readonly lcp: VitalRating;
  readonly inp: VitalRating;
  readonly cls: VitalRating;
  readonly overall: VitalRating;
  readonly diagnostics: readonly string[];
}

function rateMetric(value: number, goodMax: number, poorMin: number): VitalRating {
  if (value <= goodMax) return "good";
  if (value <= poorMin) return "needs-improvement";
  return "poor";
}

/** 按 Google Core Web Vitals 官方阈值评级并给出可落地的前端排查建议 */
export function evaluateWebVitals(sample: WebVitalsSample): WebVitalsReport {
  const lcp = rateMetric(sample.lcpMs, 2500, 4000);
  const inp = rateMetric(sample.inpMs, 200, 500);
  const cls = rateMetric(sample.cls, 0.1, 0.25);

  const diagnostics: string[] = [];
  if (lcp !== "good") {
    diagnostics.push(`LCP=${sample.lcpMs}ms 偏慢：检查首屏大图压缩、预加载与接口 TTFB`);
  }
  if (inp !== "good") {
    diagnostics.push(`INP=${sample.inpMs}ms 卡顿：排查主线程 >50ms Long Task 与大列表重渲染`);
  }
  if (cls !== "good") {
    diagnostics.push(`CLS=${sample.cls} 抖动：为图片/卡片/骨架屏补齐固定宽高或 aspect-ratio`);
  }

  const ratings = [lcp, inp, cls];
  const overall: VitalRating = ratings.includes("poor")
    ? "poor"
    : ratings.includes("needs-improvement")
      ? "needs-improvement"
      : "good";

  return { lcp, inp, cls, overall, diagnostics };
}

async function main(): Promise<void> {
  console.log("=== [实验 1] PostgreSQL 连接池耗尽复现 vs try/finally 修复 ===");
  const brokenPool = new ConnectionPoolSimulator(2, 40);
  for (let i = 1; i <= 2; i += 1) {
    await runQueryWithLeak(brokenPool, true).catch(() => undefined);
  }
  try {
    await runQueryWithLeak(brokenPool, false);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`[反例·漏写 finally] 第 3 次请求失败 -> ${message}`);
    console.log(`[反例·池状态]`, brokenPool.getStats());
  }

  const healthyPool = new ConnectionPoolSimulator(2, 100);
  const settled = await Promise.allSettled([
    runQuerySafely(healthyPool, 10, true),
    runQuerySafely(healthyPool, 10, false),
    runQuerySafely(healthyPool, 10, false),
    runQuerySafely(healthyPool, 10, false),
  ]);
  const okCount = settled.filter((r) => r.status === "fulfilled").length;
  console.log(`[正例·finally 必归还] 4 并发请求完成（成功 ${okCount} / 业务异常 1）`);
  console.log(`[正例·池状态]`, healthyPool.getStats());

  console.log("\n=== [实验 2] 前端 Core Web Vitals 诊断对照 ===");
  const before = evaluateWebVitals({ lcpMs: 4200, inpMs: 560, cls: 0.28 });
  const after = evaluateWebVitals({ lcpMs: 1450, inpMs: 85, cls: 0.02 });
  console.log(`[优化前] 综合评级: ${before.overall} | LCP=${before.lcp}, INP=${before.inp}, CLS=${before.cls}`);
  for (const tip of before.diagnostics) {
    console.log(`  - 诊断建议: ${tip}`);
  }
  console.log(`[优化后] 综合评级: ${after.overall} | LCP=${after.lcp}, INP=${after.inp}, CLS=${after.cls}`);
}

const entryHref = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entryHref) {
  void main();
}
