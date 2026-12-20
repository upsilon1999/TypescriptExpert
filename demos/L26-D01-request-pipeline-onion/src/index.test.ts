import { describe, expect, it } from "vitest";
import { runPipelineExperiment } from "./index.js";

describe("L26-D01 NestJS 请求全管道洋葱顺序", () => {
  it("正常请求按精确洋葱顺序依次穿过 6 个阶段", async () => {
    const result = await runPipelineExperiment();
    expect(result.ok.status).toBe(200);
    expect(result.ok.trace).toEqual([
      "1.Middleware",
      "2.Guard(pass)",
      "3.Interceptor(before)",
      "4.Pipe(transform)",
      "5.Controller(handler)",
      "6.Interceptor(after)",
    ]);
  });

  it("Guard 拦截时短路跳过 Interceptor/Pipe/Controller，直接进入 Filter 返回 403", async () => {
    const result = await runPipelineExperiment();
    expect(result.guardBlocked.status).toBe(403);
    expect(result.guardBlocked.trace).toEqual([
      "1.Middleware",
      "2.Guard(block)",
      "7.Filter(catch:403)",
    ]);
  });

  it("Pipe 校验失败时已过 Interceptor(before)，但跳过 Controller 与 Interceptor(after) 返回 400", async () => {
    const result = await runPipelineExperiment();
    expect(result.pipeRejected.status).toBe(400);
    expect(result.pipeRejected.trace).toEqual([
      "1.Middleware",
      "2.Guard(pass)",
      "3.Interceptor(before)",
      "4.Pipe(reject)",
      "7.Filter(catch:400)",
    ]);
  });
});
