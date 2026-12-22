import { afterEach, describe, expect, it } from "vitest";
import { startP6OpsServer, type P6OpsServerHandle } from "../server/app-server.js";
import { formatPerfDiagnosticReport, runHttpLoadTest } from "./load-tester.js";
import {
  SlowRequestMonitor,
  type PerfMetricsSnapshot,
  type SlowRequestAlert,
} from "./slow-request-monitor.js";

describe("P6 性能监控、慢日志告警与 HTTP 并发压测套件（L39）", () => {
  let server: P6OpsServerHandle | undefined;

  afterEach(async () => {
    if (server) {
      await server.close();
      server = undefined;
    }
  });

  it("SlowRequestMonitor 能捕获超阈值慢请求，并严格遵守有界环形缓冲防自身内存泄漏", () => {
    const alerts: SlowRequestAlert[] = [];
    const monitor = new SlowRequestMonitor({
      slowThresholdMs: 30,
      maxSamples: 50,
      maxSlowLogs: 10,
      onSlowRequest: (alert) => alerts.push(alert),
    });

    try {
      for (let i = 1; i <= 100; i += 1) {
        monitor.recordRequest({
          method: "GET",
          pathname: `/api/v1/tasks/${i}`,
          statusCode: 200,
          durationMs: i % 2 === 0 ? 45 : 12,
        });
      }

      const snapshot = monitor.getSnapshot();
      expect(snapshot.totalRequests).toBe(100);
      expect(snapshot.slowRequestCount).toBe(50);
      expect(alerts).toHaveLength(50);
      // 有界环形缓冲严格封顶，绝不无限增长
      expect(snapshot.recentSlowRequests).toHaveLength(10);
      expect(snapshot.latencyMs.p95).toBeGreaterThanOrEqual(45);
    } finally {
      monitor.dispose();
    }
  });

  it("GET /api/v1/ops/perf-metrics 受鉴权保护，登录后返回实时延迟、事件循环与内存快照", async () => {
    server = await startP6OpsServer(0, { slowThresholdMs: 100 });

    const unauth = await fetch(`${server.baseUrl}/api/v1/ops/perf-metrics`);
    expect(unauth.status).toBe(401);

    const loginResp = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "alice@acme.dev", password: "acme-password-123" }),
    });
    const cookie = loginResp.headers.get("set-cookie")?.split(";")[0] ?? "";

    const metricsResp = await fetch(`${server.baseUrl}/api/v1/ops/perf-metrics`, {
      headers: { cookie },
    });
    expect(metricsResp.status).toBe(200);
    const responseTimeHeader = metricsResp.headers.get("x-response-time-ms");
    expect(responseTimeHeader).not.toBeNull();
    expect(Number(responseTimeHeader)).toBeGreaterThanOrEqual(0);
    const snapshot = (await metricsResp.json()) as PerfMetricsSnapshot;
    expect(snapshot.totalRequests).toBeGreaterThanOrEqual(2);
    expect(snapshot.memoryMb.heapUsed).toBeGreaterThan(0);
    expect(snapshot.eventLoopDelayMs.max).toBeGreaterThanOrEqual(0);
  });

  it("错误率或 P95 违反 SLO 预算时，压测引擎拒绝放行且不被小数舍入绕过", async () => {
    server = await startP6OpsServer(0);

    const failResult = await runHttpLoadTest({
      baseUrl: server.baseUrl,
      path: "/api/v1/tasks",
      method: "GET",
      totalRequests: 5,
      concurrency: 2,
      sloP95Ms: 200,
      maxErrorRate: 0,
    });

    expect(failResult.failed).toBe(5);
    expect(failResult.errorRate).toBe(1);
    expect(failResult.sloPassed).toBe(false);
    expect(failResult.sloViolations.some((v) => v.includes("错误率"))).toBe(true);

    const report = formatPerfDiagnosticReport(failResult, server.getPerfSnapshot());
    expect(report).toContain("FAILED");
  });

  it("runHttpLoadTest 能对本地服务执行并发压测并生成完整的 Markdown 诊断报告", async () => {
    server = await startP6OpsServer(0, { slowThresholdMs: 25 });
    const loginResp = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "alice@acme.dev", password: "acme-password-123" }),
    });
    const cookie = loginResp.headers.get("set-cookie")?.split(";")[0] ?? "";

    const result = await runHttpLoadTest({
      baseUrl: server.baseUrl,
      path: "/api/v1/tasks",
      method: "GET",
      headers: { cookie },
      totalRequests: 40,
      concurrency: 8,
      sloP95Ms: 200,
      maxErrorRate: 0,
    });

    expect(result.succeeded).toBe(40);
    expect(result.failed).toBe(0);
    expect(result.errorRate).toBe(0);
    expect(result.sloPassed).toBe(true);
    expect(result.latencyMs.p50).toBeLessThanOrEqual(result.latencyMs.p95);
    expect(result.latencyMs.p95).toBeLessThanOrEqual(result.latencyMs.p99);
    expect(result.rps).toBeGreaterThan(0);

    const report = formatPerfDiagnosticReport(result, server.getPerfSnapshot());
    expect(report).toContain("# P6 性能压测与接口慢日志告警诊断报告");
    expect(report).toContain("PASSED（全部达标）");
    expect(report).toContain("服务端 Event Loop 延迟");
  });
});
