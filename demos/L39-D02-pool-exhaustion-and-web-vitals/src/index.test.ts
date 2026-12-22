import { describe, expect, it } from "vitest";
import {
  ConnectionPoolSimulator,
  PoolExhaustedError,
  evaluateWebVitals,
  runQuerySafely,
  runQueryWithLeak,
} from "./index.js";

describe("L39-D02 连接池耗尽排查与前端 Core Web Vitals 诊断实验", () => {
  it("异常路径漏写 finally 归还连接会在 max=2 时导致第 3 个请求触发 POOL_EXHAUSTED", async () => {
    const pool = new ConnectionPoolSimulator(2, 30);
    await expect(runQueryWithLeak(pool, true)).rejects.toThrow("忘记归还连接");
    await expect(runQueryWithLeak(pool, true)).rejects.toThrow("忘记归还连接");

    await expect(runQueryWithLeak(pool, false)).rejects.toBeInstanceOf(PoolExhaustedError);
    expect(pool.getStats()).toEqual({ max: 2, active: 2, idle: 0, waiting: 0 });
  });

  it("使用 try/finally 无条件归还连接时，即使有异常查询也不会耗尽连接池", async () => {
    const pool = new ConnectionPoolSimulator(2, 120);
    const results = await Promise.allSettled([
      runQuerySafely(pool, 10, true),
      runQuerySafely(pool, 10, false),
      runQuerySafely(pool, 10, false),
      runQuerySafely(pool, 10, false),
      runQuerySafely(pool, 10, false),
      runQuerySafely(pool, 10, false),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(pool.getStats()).toEqual({ max: 2, active: 0, idle: 2, waiting: 0 });
  });

  it("Core Web Vitals 诊断器可准确识别优化前 Poor 与优化后 Good", () => {
    const before = evaluateWebVitals({ lcpMs: 4200, inpMs: 560, cls: 0.28 });
    expect(before.overall).toBe("poor");
    expect(before.diagnostics).toHaveLength(3);

    const after = evaluateWebVitals({ lcpMs: 1450, inpMs: 85, cls: 0.02 });
    expect(after.overall).toBe("good");
    expect(after.diagnostics).toHaveLength(0);
  });
});
