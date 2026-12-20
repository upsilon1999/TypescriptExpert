import { describe, expect, it } from "vitest";
import {
  getCurrentTraceId,
  runAlsIsolationExperiment,
  runBrokenGlobalExperiment,
  runRedactionAndLevelExperiment,
} from "./index.js";

describe("L31-D01 Pino 结构化日志、AsyncLocalStorage 与敏感字段脱敏", () => {
  it("反例复现：并发 await 下模块全局变量会发生 traceId 串味", async () => {
    const rows = await runBrokenGlobalExperiment();
    const reqA = rows.find((item) => item.request === "Request-A");
    expect(reqA?.loggedTraceId).toBe("trace-B");
  });

  it("正例验证：AsyncLocalStorage 在并发异步链路中准确隔离各自 traceId，且外部读取安全兜底", async () => {
    expect(getCurrentTraceId()).toBe("no-trace-context");

    const entries = await runAlsIsolationExperiment();
    expect(entries).toHaveLength(2);
    const ordA = entries.find((item) => item["orderId"] === "ORD-A");
    const ordB = entries.find((item) => item["orderId"] === "ORD-B");
    expect(ordA?.["traceId"]).toBe("trace-A");
    expect(ordB?.["traceId"]).toBe("trace-B");
  });

  it("脱敏与日志级别：info 级别过滤 debug，且 5 个敏感字段全部被替换为 [REDACTED]", () => {
    const entries = runRedactionAndLevelExperiment();
    expect(entries).toHaveLength(1);

    const serialized = JSON.stringify(entries[0]);
    expect(serialized).not.toContain("secret-jwt-token");
    expect(serialized).not.toContain("SuperSecret123!");
    expect(serialized).not.toContain("13800138000");
    expect(serialized).toContain("[REDACTED]");
    expect(entries[0]?.["orderId"]).toBe("ORD-9001");
    expect(entries[0]?.["traceId"]).toBe("trace-redact-01");
  });
});
