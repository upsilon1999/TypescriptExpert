import { startP6OpsServer } from "../server/app-server.js";
import { formatPerfDiagnosticReport, runHttpLoadTest } from "./load-tester.js";
import type { PerfMetricsSnapshot } from "./slow-request-monitor.js";

async function main(): Promise<void> {
  const server = await startP6OpsServer(0, { slowThresholdMs: 25 });
  try {
    const loginResp = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "alice@acme.dev",
        password: "acme-password-123",
      }),
    });
    const cookie = loginResp.headers.get("set-cookie")?.split(";")[0] ?? "";
    if (!loginResp.ok || !cookie) {
      throw new Error("压测前登录失败，无法获取会话 Cookie");
    }

    const loadResult = await runHttpLoadTest({
      baseUrl: server.baseUrl,
      path: "/api/v1/tasks",
      method: "GET",
      headers: { cookie },
      totalRequests: 60,
      concurrency: 10,
      sloP95Ms: 100,
      maxErrorRate: 0,
    });

    const metricsResp = await fetch(`${server.baseUrl}/api/v1/ops/perf-metrics`, {
      headers: { cookie },
    });
    if (!metricsResp.ok) {
      throw new Error(`获取服务端性能指标失败：HTTP ${metricsResp.status}`);
    }
    const metrics = (await metricsResp.json()) as PerfMetricsSnapshot;

    console.log(formatPerfDiagnosticReport(loadResult, metrics));
    if (!loadResult.sloPassed) {
      process.exitCode = 1;
    }
  } finally {
    await server.close();
  }
}

void main();
