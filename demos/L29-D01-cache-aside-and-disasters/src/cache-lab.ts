/** 哨兵标记：专门用于缓存“数据库中确认不存在”的结果，防止缓存穿透 */
const NULL_SENTINEL = Symbol("CACHE_NULL_SENTINEL");

export interface ProductRecord {
  readonly sku: string;
  readonly name: string;
  readonly stock: number;
}

interface CacheEntry {
  readonly value: unknown;
  readonly expiresAt: number;
}

export interface CacheAsideOptions {
  readonly ttlMs: number;
  readonly nullTtlMs?: number;
  readonly cacheNullValue?: boolean;
  readonly useSingleflight?: boolean;
  readonly jitterMs?: number;
  readonly jitterRandom?: () => number;
}

export class MiniRedisCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  public hits = 0;
  public misses = 0;

  constructor(private readonly now: () => number = () => Date.now()) {}

  private computeTtl(baseTtlMs: number, jitterMs: number, randomFn: () => number): number {
    if (jitterMs <= 0) {
      return baseTtlMs;
    }
    const offset = Math.floor(randomFn() * jitterMs);
    return baseTtlMs + offset;
  }

  getEntry(key: string): CacheEntry | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (this.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  set(key: string, value: unknown, ttlMs: number, jitterMs = 0, randomFn = Math.random): number {
    const effectiveTtl = this.computeTtl(ttlMs, jitterMs, randomFn);
    const expiresAt = this.now() + effectiveTtl;
    this.store.set(key, { value, expiresAt });
    return expiresAt;
  }

  del(key: string): boolean {
    return this.store.delete(key);
  }

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<T | null>,
    options: CacheAsideOptions,
  ): Promise<T | null> {
    const cached = this.getEntry(key);
    if (cached !== undefined) {
      this.hits += 1;
      return cached.value === NULL_SENTINEL ? null : (cached.value as T);
    }

    this.misses += 1;
    const useSingleflight = options.useSingleflight ?? true;
    const existing = useSingleflight ? this.inFlight.get(key) : undefined;
    if (existing) {
      return (await existing) as T | null;
    }

    const loadTask = (async (): Promise<T | null> => {
      const loaded = await loader();
      if (loaded === null) {
        if (options.cacheNullValue ?? true) {
          this.set(key, NULL_SENTINEL, options.nullTtlMs ?? 5_000);
        }
        return null;
      }
      this.set(
        key,
        loaded,
        options.ttlMs,
        options.jitterMs ?? 0,
        options.jitterRandom ?? Math.random,
      );
      return loaded;
    })();

    if (useSingleflight) {
      this.inFlight.set(key, loadTask);
    }

    try {
      return await loadTask;
    } finally {
      if (useSingleflight) {
        this.inFlight.delete(key);
      }
    }
  }
}

export class MockDatabase {
  public queryCount = 0;
  private readonly rows = new Map<string, ProductRecord>();

  constructor(initialRows: readonly ProductRecord[]) {
    for (const row of initialRows) {
      this.rows.set(row.sku, { ...row });
    }
  }

  async findBySku(sku: string, delayMs = 15): Promise<ProductRecord | null> {
    this.queryCount += 1;
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    const found = this.rows.get(sku);
    return found ? { ...found } : null;
  }

  async updateStock(sku: string, nextStock: number): Promise<void> {
    const existing = this.rows.get(sku);
    if (!existing) {
      throw new Error(`SKU ${sku} 不存在`);
    }
    this.rows.set(sku, { ...existing, stock: nextStock });
  }
}
