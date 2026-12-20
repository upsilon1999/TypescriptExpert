export const CACHE_STORE = Symbol("CACHE_STORE");

export interface CacheAsideOptions {
  readonly ttlMs: number;
  readonly nullTtlMs?: number;
  readonly jitterMs?: number;
  readonly cacheNullValue?: boolean;
  readonly useSingleflight?: boolean;
}

export interface CacheStats {
  readonly hits: number;
  readonly misses: number;
  readonly singleflightCoalesced: number;
  readonly entries: number;
}

export interface CacheStore {
  getOrLoad<T>(
    key: string,
    loader: () => Promise<T | null>,
    options: CacheAsideOptions,
  ): Promise<T | null>;
  del(key: string): boolean;
  getStats(): CacheStats;
  resetStatsForTesting(): void;
  clearForTesting(): void;
}
