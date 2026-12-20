import { describe, expect, it } from "vitest";
import { runPipeAndFilterExperiment } from "./index.js";

describe("L26-D02 ZodValidationPipe 与 RFC 7807 异常过滤器", () => {
  it("合法请求通过 ZodValidationPipe 并返回 201", async () => {
    const res = await runPipeAndFilterExperiment();
    expect(res.ok.status).toBe(201);
    expect(res.ok.body).toEqual({
      accepted: { title: "采购机械键盘", amountCents: 49900 },
    });
  });

  it("非法字段与多余未授权字段被 .strict() 拦截并返回 RFC 7807 字段级明细", async () => {
    const res = await runPipeAndFilterExperiment();
    expect(res.bad.status).toBe(400);
    expect(String(res.bad.contentType)).toContain("application/problem+json");
    expect(res.bad.body["detail"]).toBe("请求参数校验失败");
    const errors = res.bad.body["errors"] as Array<{ path: string; message: string }>;
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it("未知 500 异常严格脱敏，绝不泄露数据库密码与内网地址", async () => {
    const res = await runPipeAndFilterExperiment();
    expect(res.boom.status).toBe(500);
    expect(String(res.boom.contentType)).toContain("application/problem+json");
    expect(res.boom.body["detail"]).toBe("服务器内部错误，请稍后重试");
    expect(res.boom.raw).not.toContain("S3cr3t!");
    expect(res.boom.raw).not.toContain("10.0.0.8");
  });
});
