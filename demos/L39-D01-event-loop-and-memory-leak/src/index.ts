import { EventEmitter } from "node:events";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";

export interface EventLoopSample {
  readonly label: string;
  readonly elapsedMs: number;
  readonly maxDelayMs: number;
}

export interface MemoryGovernanceReport {
  readonly requestCount: number;
  readonly leakedCacheSize: number;
  readonly leakedListeners: number;
  readonly boundedCacheSize: number;
  readonly boundedListeners: number;
  readonly heapUsedMb: number;
}

/** 模拟霸占 V8 主线程的同步 CPU 密集任务（如大 JSON 序列化、重正则或同步加密） */
export function runBlockingCpuWork(durationMs: number): number {
  const start = performance.now();
  let checksum = 0;
  while (performance.now() - start < durationMs) {
    checksum = (checksum + 17) % 1_000_003;
  }
  return checksum;
}

/** 显式将执行权交还给 Node.js 事件循环，让排队中的健康检查与定时器得以执行 */
export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

/** 将同样的 CPU 总耗时拆成小时间片，每片结束后主动让出事件循环 */
export async function runChunkedCpuWork(totalMs: number, chunkMs: number): Promise<number> {
  const chunks = Math.max(1, Math.ceil(totalMs / chunkMs));
  let checksum = 0;
  for (let i = 0; i < chunks; i += 1) {
    checksum += runBlockingCpuWork(chunkMs);
    await yieldToEventLoop();
  }
  return checksum;
}

/** 使用 Node.js 原生 perf_hooks 精准采样某段任务期间的事件循环最大阻塞延迟 */
export async function measureEventLoopDelay(
  label: string,
  task: () => Promise<void> | void,
): Promise<EventLoopSample> {
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();
  const startedAt = performance.now();
  // 模拟一个并发进来的 /health 定时器，和 task 同场竞争事件循环
  const probeScheduledAt = performance.now();
  let probeDelayMs = 0;
  const probePromise = new Promise<void>((resolve) => {
    setTimeout(() => {
      probeDelayMs = Math.max(0, performance.now() - probeScheduledAt - 10);
      resolve();
    }, 10);
  });
  try {
    await task();
    await probePromise;
    await new Promise<void>((resolve) => setTimeout(resolve, 15));
  } finally {
    histogram.disable();
  }
  const elapsedMs = Number((performance.now() - startedAt).toFixed(1));
  const rawMaxMs = Math.max(histogram.max / 1e6, probeDelayMs);
  const maxDelayMs = Number(rawMaxMs.toFixed(1));
  return { label, elapsedMs, maxDelayMs };
}

/** 有界缓存：限定最大容量，超限时自动淘汰最早写入的键，杜绝无限膨胀 OOM */
export class BoundedRequestCache<V> {
  private readonly store = new Map<string, V>();

  public constructor(private readonly maxEntries: number) {
    if (maxEntries <= 0) {
      throw new Error("maxEntries 必须大于 0");
    }
  }

  public set(key: string, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  public has(key: string): boolean {
    return this.store.has(key);
  }

  public get size(): number {
    return this.store.size;
  }
}

/** 对照演示：无界 Map + 未解绑监听器（泄漏） vs 有界缓存 + finally 解绑（平稳） */
export function simulateMemoryGovernance(
  requestCount: number,
  maxEntries: number,
): MemoryGovernanceReport {
  const leakedCache = new Map<string, string>();
  const leakedEmitter = new EventEmitter();
  leakedEmitter.setMaxListeners(requestCount + 10);

  const boundedCache = new BoundedRequestCache<string>(maxEntries);
  const cleanEmitter = new EventEmitter();

  for (let i = 1; i <= requestCount; i += 1) {
    const payload = `req-${i}-`.padEnd(512, "x");
    const onAudit = (): void => {
      void payload.length;
    };

    // 反例：无界写入且从不解绑监听器，闭包持续抓住 payload 导致 GC 无法回收
    leakedCache.set(`req:${i}`, payload);
    leakedEmitter.on("audit", onAudit);

    // 正例：写入有界缓存，并在请求结束时无条件解绑监听器
    boundedCache.set(`req:${i}`, payload);
    cleanEmitter.on("audit", onAudit);
    cleanEmitter.off("audit", onAudit);
  }

  const heapUsedMb = Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(2));
  return {
    requestCount,
    leakedCacheSize: leakedCache.size,
    leakedListeners: leakedEmitter.listenerCount("audit"),
    boundedCacheSize: boundedCache.size,
    boundedListeners: cleanEmitter.listenerCount("audit"),
    heapUsedMb,
  };
}

async function main(): Promise<void> {
  console.log("=== [实验 1] Node.js 事件循环阻塞 vs 分片让出 ===");
  const blocking = await measureEventLoopDelay("同步 CPU 阻塞 (80ms)", () => {
    runBlockingCpuWork(80);
  });
  const chunked = await measureEventLoopDelay("分片让出 (80ms / 每片 5ms)", async () => {
    await runChunkedCpuWork(80, 5);
  });
  console.log(
    `[反例] ${blocking.label} -> 总耗时 ${blocking.elapsedMs}ms | Event Loop 最大阻塞: ${blocking.maxDelayMs}ms`,
  );
  console.log(
    `[正例] ${chunked.label} -> 总耗时 ${chunked.elapsedMs}ms | Event Loop 最大阻塞: ${chunked.maxDelayMs}ms`,
  );

  console.log("\n=== [实验 2] 内存泄漏源对照（200 次请求，缓存上限 20） ===");
  const mem = simulateMemoryGovernance(200, 20);
  console.log(
    `[反例·泄漏] 无界缓存条数: ${mem.leakedCacheSize} | 未解绑监听器数: ${mem.leakedListeners}`,
  );
  console.log(
    `[正例·受控] 有界缓存条数: ${mem.boundedCacheSize} | 残留监听器数: ${mem.boundedListeners} | 当前堆占用: ${mem.heapUsedMb} MB`,
  );
}

const entryHref = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entryHref) {
  void main();
}
