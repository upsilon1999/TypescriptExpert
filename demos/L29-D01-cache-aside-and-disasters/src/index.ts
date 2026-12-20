import { MiniRedisCache, MockDatabase, type ProductRecord } from "./cache-lab.js";

const INITIAL_PRODUCTS: readonly ProductRecord[] = [
  { sku: "SKU-LAPTOP", name: "开发工作站笔记本", stock: 10 },
  { sku: "SKU-MONITOR", name: "4K 专业显示器", stock: 5 },
];

async function runExperiment1CacheAside(): Promise<void> {
  console.log("=== [实验 1] Cache-Aside 读回填与写后删缓存 ===");
  const db = new MockDatabase(INITIAL_PRODUCTS);
  const cache = new MiniRedisCache(() => 1_000);
  const key = "product:SKU-LAPTOP";

  const first = await cache.getOrLoad(key, () => db.findBySku("SKU-LAPTOP", 0), { ttlMs: 60_000 });
  const second = await cache.getOrLoad(key, () => db.findBySku("SKU-LAPTOP", 0), { ttlMs: 60_000 });

  // 正确写入姿势：先更新 DB，再删除缓存（而不是直接覆盖缓存）
  await db.updateStock("SKU-LAPTOP", 8);
  cache.del(key);
  const afterUpdate = await cache.getOrLoad(key, () => db.findBySku("SKU-LAPTOP", 0), { ttlMs: 60_000 });

  console.log(`第 1 次冷查库存: ${first?.stock} | 第 2 次命中库存: ${second?.stock} | 更新删缓存后库存: ${afterUpdate?.stock}`);
  console.log(`统计 -> dbQueries=${db.queryCount}, cacheHits=${cache.hits}, cacheMisses=${cache.misses}\n`);
}

async function runExperiment2Penetration(): Promise<void> {
  console.log("=== [实验 2] 缓存穿透：无防护 vs 空值短 TTL 缓存 ===");
  for (const cacheNullValue of [false, true]) {
    const db = new MockDatabase(INITIAL_PRODUCTS);
    const cache = new MiniRedisCache(() => 1_000);
    for (let i = 0; i < 10; i += 1) {
      await cache.getOrLoad(
        "product:SKU-GHOST",
        () => db.findBySku("SKU-GHOST", 0),
        { ttlMs: 60_000, nullTtlMs: 5_000, cacheNullValue },
      );
    }
    const label = cacheNullValue ? "已开启空值短 TTL 缓存" : "无防护（穿透漏洞）";
    console.log(`${label}: 查询不存在 SKU 10 次 -> dbQueries=${db.queryCount}, cacheHits=${cache.hits}`);
  }
  console.log("");
}

async function runExperiment3Breakdown(): Promise<void> {
  console.log("=== [实验 3] 缓存击穿：10 并发查同一过期热点 SKU ===");
  for (const useSingleflight of [false, true]) {
    const db = new MockDatabase(INITIAL_PRODUCTS);
    const cache = new MiniRedisCache(() => 1_000);
    await Promise.all(
      Array.from({ length: 10 }, () =>
        cache.getOrLoad(
          "product:SKU-MONITOR",
          () => db.findBySku("SKU-MONITOR", 10),
          { ttlMs: 60_000, useSingleflight },
        ),
      ),
    );
    const label = useSingleflight ? "已开启 Singleflight 合并" : "无互斥合并（击穿踩踏）";
    console.log(`${label}: 10 并发冷启动 -> dbQueries=${db.queryCount}`);
  }
  console.log("");
}

async function runExperiment4Avalanche(): Promise<void> {
  console.log("=== [实验 4] 缓存雪崩：固定 TTL vs TTL 随机抖动 ===");
  const baseNow = 10_000;
  const fixedCache = new MiniRedisCache(() => baseNow);
  const jitterCache = new MiniRedisCache(() => baseNow);
  const samples = [0.12, 0.45, 0.78, 0.31, 0.94];

  const fixedExpiries = samples.map((_, idx) => fixedCache.set(`k:${idx}`, idx, 60_000, 0));
  let sampleIdx = 0;
  const jitterExpiries = samples.map((_, idx) =>
    jitterCache.set(`k:${idx}`, idx, 60_000, 15_000, () => samples[sampleIdx++] ?? 0),
  );

  console.log(`固定 TTL 到期时间戳: [${fixedExpiries.join(", ")}]（全部挤在同一毫秒！）`);
  console.log(`随机抖动到期时间戳: [${jitterExpiries.join(", ")}]（已分散在 15 秒窗口内）`);
}

async function main(): Promise<void> {
  await runExperiment1CacheAside();
  await runExperiment2Penetration();
  await runExperiment3Breakdown();
  await runExperiment4Avalanche();
}

void main();
