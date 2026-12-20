import { describe, expect, it } from "vitest";
import { MiniRedisCache, MockDatabase } from "./cache-lab.js";

describe("L29-D01 Cache-Aside 与缓存三大灾难防护", () => {
  it("应正确执行 Cache-Aside 读回填与写后删缓存", async () => {
    const db = new MockDatabase([{ sku: "SKU-1", name: "测试商品", stock: 10 }]);
    const cache = new MiniRedisCache(() => 1_000);

    const first = await cache.getOrLoad("product:SKU-1", () => db.findBySku("SKU-1", 0), { ttlMs: 10_000 });
    const second = await cache.getOrLoad("product:SKU-1", () => db.findBySku("SKU-1", 0), { ttlMs: 10_000 });
    expect(first?.stock).toBe(10);
    expect(second?.stock).toBe(10);
    expect(db.queryCount).toBe(1);
    expect(cache.hits).toBe(1);

    await db.updateStock("SKU-1", 7);
    cache.del("product:SKU-1");
    const third = await cache.getOrLoad("product:SKU-1", () => db.findBySku("SKU-1", 0), { ttlMs: 10_000 });
    expect(third?.stock).toBe(7);
    expect(db.queryCount).toBe(2);
  });

  it("开启空值缓存后应拦截缓存穿透，10 次查不存在键只打 1 次 DB", async () => {
    const db = new MockDatabase([]);
    const cache = new MiniRedisCache(() => 1_000);

    for (let i = 0; i < 10; i += 1) {
      const result = await cache.getOrLoad(
        "product:GHOST",
        () => db.findBySku("GHOST", 0),
        { ttlMs: 60_000, nullTtlMs: 5_000, cacheNullValue: true },
      );
      expect(result).toBeNull();
    }
    expect(db.queryCount).toBe(1);
    expect(cache.hits).toBe(9);
  });

  it("开启 Singleflight 后应将 10 并发热点未命中合并为 1 次回源查库", async () => {
    const db = new MockDatabase([{ sku: "HOT", name: "爆款", stock: 5 }]);
    const cache = new MiniRedisCache(() => 1_000);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        cache.getOrLoad(
          "product:HOT",
          () => db.findBySku("HOT", 10),
          { ttlMs: 60_000, useSingleflight: true },
        ),
      ),
    );
    expect(results.every((item) => item?.stock === 5)).toBe(true);
    expect(db.queryCount).toBe(1);
  });
});
