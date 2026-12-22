import { describe, expect, it } from "vitest";
import {
  BoundedRequestCache,
  measureEventLoopDelay,
  runBlockingCpuWork,
  runChunkedCpuWork,
  simulateMemoryGovernance,
} from "./index.js";

describe("L39-D01 事件循环阻塞与内存泄漏治理实验", () => {
  it("同步 CPU 密集任务会明显阻塞事件循环，分片让出可大幅降低单次最大阻塞", async () => {
    const blocking = await measureEventLoopDelay("blocking", () => {
      runBlockingCpuWork(80);
    });
    const chunked = await measureEventLoopDelay("chunked", async () => {
      await runChunkedCpuWork(80, 5);
    });

    expect(blocking.maxDelayMs).toBeGreaterThanOrEqual(50);
    expect(chunked.maxDelayMs).toBeLessThan(blocking.maxDelayMs);
  });

  it("有界缓存严格淘汰最早条目，防止缓存随请求数无限膨胀", () => {
    const cache = new BoundedRequestCache<string>(3);
    cache.set("k1", "v1");
    cache.set("k2", "v2");
    cache.set("k3", "v3");
    cache.set("k4", "v4");

    expect(cache.size).toBe(3);
    expect(cache.has("k1")).toBe(false);
    expect(cache.has("k4")).toBe(true);
  });

  it("200 次请求后无界缓存与未解绑监听器线性增长，治理版本保持有界与零残留", () => {
    const report = simulateMemoryGovernance(200, 20);

    expect(report.leakedCacheSize).toBe(200);
    expect(report.leakedListeners).toBe(200);
    expect(report.boundedCacheSize).toBe(20);
    expect(report.boundedListeners).toBe(0);
  });
});
