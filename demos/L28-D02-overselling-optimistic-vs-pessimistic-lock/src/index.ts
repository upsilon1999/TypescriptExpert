import { pathToFileURL } from "node:url";

interface StockRow {
  stock: number;
  version: number;
}

export interface BenchmarkSummary {
  readonly succeeded: number;
  readonly rejected: number;
  readonly retries: number;
  readonly finalStock: number;
  readonly oversold: boolean;
}

// 模拟真实数据库网络往返（把“查库存”和“扣库存”劈开，暴露 await 并发交错窗口）
const yieldDbIo = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 2));

/** 行级排他锁队列（模拟 PostgreSQL SELECT ... FOR UPDATE） */
class RowMutex {
  private readonly tails = new Map<string, Promise<void>>();

  async lockMany<T>(keys: readonly string[], task: () => Promise<T>): Promise<T> {
    // 防死锁铁律：所有事务统一按主键/SKU 字典序加锁，彻底消灭环路等待
    const orderedKeys = [...new Set(keys)].sort();
    const releases: Array<() => void> = [];
    for (const key of orderedKeys) {
      const prev = this.tails.get(key) ?? Promise.resolve();
      let release!: () => void;
      const next = new Promise<void>((resolve) => { release = resolve; });
      this.tails.set(key, prev.then(() => next));
      await prev;
      releases.push(release);
    }
    try {
      return await task();
    } finally {
      for (const release of releases.reverse()) release();
    }
  }
}

/** 策略 1（反例）：无锁先查后改 —— 20 并发同时读到 stock=5，全部放行 */
export async function runUnsafeOversell(concurrency = 20, initialStock = 5): Promise<BenchmarkSummary> {
  const row: StockRow = { stock: initialStock, version: 1 };
  let succeeded = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      const snapshotStock = row.stock;
      await yieldDbIo();
      if (snapshotStock >= 1) {
        row.stock = row.stock - 1;
        succeeded += 1;
      }
    }),
  );
  return { succeeded, rejected: concurrency - succeeded, retries: 0, finalStock: row.stock, oversold: row.stock < 0 || succeeded > initialStock };
}

/** 策略 2：乐观锁（version CAS + 有限次数重试） */
export async function runOptimisticLock(concurrency = 20, initialStock = 5, maxRetries = 10): Promise<BenchmarkSummary> {
  const row: StockRow = { stock: initialStock, version: 1 };
  let succeeded = 0;
  let retries = 0;

  const tryCasDeduct = (expectedVersion: number, nextStock: number): boolean => {
    // 等价于 SQL: UPDATE stock SET stock = nextStock, version = version + 1 WHERE sku = ? AND version = expectedVersion
    if (row.version !== expectedVersion) return false;
    row.stock = nextStock;
    row.version += 1;
    return true;
  };

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        const snapshotVersion = row.version;
        const snapshotStock = row.stock;
        await yieldDbIo();
        if (snapshotStock < 1) return;
        if (tryCasDeduct(snapshotVersion, snapshotStock - 1)) {
          succeeded += 1;
          return;
        }
        if (attempt < maxRetries) retries += 1;
      }
    }),
  );
  return { succeeded, rejected: concurrency - succeeded, retries, finalStock: row.stock, oversold: row.stock < 0 || succeeded > initialStock };
}

/** 策略 3：悲观锁（行级排他锁排队，等价于 SELECT ... FOR UPDATE） */
export async function runPessimisticLock(concurrency = 20, initialStock = 5): Promise<BenchmarkSummary> {
  const row: StockRow = { stock: initialStock, version: 1 };
  const mutex = new RowMutex();
  let succeeded = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      await mutex.lockMany(["SKU-LAPTOP-PRO"], async () => {
        const currentStock = row.stock;
        await yieldDbIo();
        if (currentStock >= 1) {
          row.stock = currentStock - 1;
          row.version += 1;
          succeeded += 1;
        }
      });
    }),
  );
  return { succeeded, rejected: concurrency - succeeded, retries: 0, finalStock: row.stock, oversold: row.stock < 0 || succeeded > initialStock };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const unsafe = await runUnsafeOversell(20, 5);
  const optimistic = await runOptimisticLock(20, 5, 10);
  const pessimistic = await runPessimisticLock(20, 5);
  console.log("=== L28-D02 20 并发抢购 5 件库存对照实验 ===");
  console.log(`[1] 无锁先查后改 : 成功=${unsafe.succeeded}, 拒绝=${unsafe.rejected}, 剩余库存=${unsafe.finalStock}, 是否超卖=${unsafe.oversold}`);
  console.log(`[2] 乐观锁 CAS   : 成功=${optimistic.succeeded}, 拒绝=${optimistic.rejected}, 冲突重试=${optimistic.retries}次, 剩余库存=${optimistic.finalStock}, 是否超卖=${optimistic.oversold}`);
  console.log(`[3] 悲观锁排他队列: 成功=${pessimistic.succeeded}, 拒绝=${pessimistic.rejected}, 冲突重试=${pessimistic.retries}次, 剩余库存=${pessimistic.finalStock}, 是否超卖=${pessimistic.oversold}`);
}
