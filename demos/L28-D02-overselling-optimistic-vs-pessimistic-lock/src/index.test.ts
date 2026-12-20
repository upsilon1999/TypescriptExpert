import { describe, expect, it } from "vitest";
import { runOptimisticLock, runPessimisticLock, runUnsafeOversell } from "./index.js";

describe("L28-D02 并发超卖与乐观锁/悲观锁对照实验", () => {
  it("无锁先查后改在 20 并发抢 5 件下必然触发超卖", async () => {
    const res = await runUnsafeOversell(20, 5);
    expect(res.succeeded).toBe(20);
    expect(res.finalStock).toBe(-15);
    expect(res.oversold).toBe(true);
  });

  it("乐观锁（version CAS + 有限重试）严格卖出 5 件且零超卖，并记录版本冲突重试", async () => {
    const res = await runOptimisticLock(20, 5, 10);
    expect(res.succeeded).toBe(5);
    expect(res.rejected).toBe(15);
    expect(res.finalStock).toBe(0);
    expect(res.oversold).toBe(false);
    expect(res.retries).toBeGreaterThan(0);
  });

  it("悲观锁（行级互斥队列）严格卖出 5 件、零超卖且无需冲突重试", async () => {
    const res = await runPessimisticLock(20, 5);
    expect(res.succeeded).toBe(5);
    expect(res.rejected).toBe(15);
    expect(res.finalStock).toBe(0);
    expect(res.oversold).toBe(false);
    expect(res.retries).toBe(0);
  });
});
