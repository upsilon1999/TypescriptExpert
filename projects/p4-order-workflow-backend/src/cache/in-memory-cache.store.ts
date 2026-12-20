import { Injectable } from "@nestjs/common";
import type { CacheAsideOptions, CacheStats, CacheStore } from "./cache.types.js";

/** 空值哨兵：区分“缓存未命中”与“已确认数据库不存在（防穿透）” */
const NULL_SENTINEL = Symbol("CACHE_NULL_SENTINEL");

interface CacheEntry {
  readonly value: unknown;
  readonly expiresAt: number;
}

@Injectable()
export class InMemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  // 单调递增版本号：防止 Singleflight 回源期间触发 del(key) 后，旧快照晚到把新数据覆盖回去
  private readonly versions = new Map<string, number>();
  private hits = 0;
  private misses = 0;
  private singleflightCoalesced = 0;

  private nowFn: () => number = () => Date.now();

  /** 仅用于测试：注入可控时钟，确定性验证 TTL 过期 */
  setClockForTesting(nowFn: () => number): void {
    this.nowFn = nowFn;
  }

  private getValidEntry(key: string): CacheEntry | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (this.nowFn() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  private computeExpiresAt(baseTtlMs: number, jitterMs: number): number {
    const offset = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
    return this.nowFn() + Math.max(1, baseTtlMs) + offset;
  }

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<T | null>,
    options: CacheAsideOptions,
  ): Promise<T | null> {
    const cached = this.getValidEntry(key);
    if (cached !== undefined) {
      this.hits += 1;
      return cached.value === NULL_SENTINEL ? null : (cached.value as T);
    }

    this.misses += 1;
    const useSingleflight = options.useSingleflight ?? true;
    const running = useSingleflight ? this.inFlight.get(key) : undefined;
    if (running) {
      this.singleflightCoalesced += 1;
      return (await running) as T | null;
    }

    const startVersion = this.versions.get(key) ?? 0;
    const loadPromise = (async (): Promise<T | null> => {
      const loaded = await loader();
      // 若回源期间发生过 del(key) 失效操作，则放弃把过期快照回填进缓存
      if ((this.versions.get(key) ?? 0) !== startVersion) {
        return loaded;
      }
      if (loaded === null) {
        if (options.cacheNullValue ?? true) {
          this.store.set(key, {
            value: NULL_SENTINEL,
            expiresAt: this.computeExpiresAt(options.nullTtlMs ?? 5_000, 0),
          });
        }
        return null;
      }
      this.store.set(key, {
        value: loaded,
        expiresAt: this.computeExpiresAt(options.ttlMs, options.jitterMs ?? 0),
      });
      return loaded;
    })();

    if (useSingleflight) {
      this.inFlight.set(key, loadPromise);
    }

    try {
      return await loadPromise;
    } finally {
      if (useSingleflight && this.inFlight.get(key) === loadPromise) {
        this.inFlight.delete(key);
      }
    }
  }

  del(key: string): boolean {
    // 递增版本号并清理飞行中条目，阻止旧回源结果晚到回填脏数据
    this.versions.set(key, (this.versions.get(key) ?? 0) + 1);
    this.inFlight.delete(key);
    return this.store.delete(key);
  }

  getStats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      singleflightCoalesced: this.singleflightCoalesced,
      entries: this.store.size,
    };
  }

  resetStatsForTesting(): void {
    this.hits = 0;
    this.misses = 0;
    this.singleflightCoalesced = 0;
  }

  clearForTesting(): void {
    this.store.clear();
    this.inFlight.clear();
    this.versions.clear();
    this.resetStatsForTesting();
  }
}
