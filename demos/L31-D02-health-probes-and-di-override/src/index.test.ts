import { afterEach, describe, expect, it } from "vitest";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import {
  createProbeTestApp,
  ProbeStateService,
  type DependencyChecker,
} from "./index.js";

describe("L31-D02 双健康探针 (/health/live vs /health/ready) 与 overrideProvider", () => {
  const apps: NestFastifyApplication[] = [];

  afterEach(async () => {
    while (apps.length > 0) {
      await apps.pop()?.close();
    }
  });

  it("正常状态：/health/live 与 /health/ready 均返回 200", async () => {
    const app = await createProbeTestApp();
    apps.push(app);

    const live = await app.inject({ method: "GET", url: "/health/live" });
    const ready = await app.inject({ method: "GET", url: "/health/ready" });

    expect(live.statusCode).toBe(200);
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toEqual({
      status: "ready",
      checks: { database: "up", cache: "up" },
    });
  });

  it("数据库故障时：通过 overrideProvider 注入替身，/health/live 仍为 200，/health/ready 返回 503", async () => {
    const brokenDb = {
      checkDatabase: async () => false,
      checkCache: async () => true,
    } satisfies DependencyChecker;

    const app = await createProbeTestApp(brokenDb);
    apps.push(app);

    const live = await app.inject({ method: "GET", url: "/health/live" });
    const ready = await app.inject({ method: "GET", url: "/health/ready" });

    expect(live.statusCode).toBe(200);
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toMatchObject({
      status: "not_ready",
      checks: { database: "down", cache: "up" },
    });
  });

  it("优雅停机排空（draining）：/health/live 保持 200，/health/ready 立即返回 503", async () => {
    const app = await createProbeTestApp();
    apps.push(app);
    app.get(ProbeStateService).markDraining();

    const live = await app.inject({ method: "GET", url: "/health/live" });
    const ready = await app.inject({ method: "GET", url: "/health/ready" });

    expect(live.statusCode).toBe(200);
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toMatchObject({ status: "draining" });
  });
});
