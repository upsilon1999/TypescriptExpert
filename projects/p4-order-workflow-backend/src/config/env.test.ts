import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

describe("P4 环境变量 Fail-Fast 校验", () => {
  it("空环境变量时返回安全开发默认值", () => {
    const env = parseEnv({});
    expect(env.NODE_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.PORT).toBe(3001);
    expect(env.HOST).toBe("127.0.0.1");
    expect(env.STORAGE_DRIVER).toBe("memory");
  });

  it("非法 PORT 或非法 LOG_LEVEL 立即抛出 Fail-Fast 错误", () => {
    expect(() => parseEnv({ PORT: "not-a-port" })).toThrow("[Fail-Fast]");
    expect(() => parseEnv({ LOG_LEVEL: "verbose" })).toThrow("[Fail-Fast]");
  });

  it("STORAGE_DRIVER=prisma 但缺少 DATABASE_URL 时触发跨字段拦截", () => {
    expect(() => parseEnv({ STORAGE_DRIVER: "prisma" })).toThrow("DATABASE_URL");
  });

  it("CACHE_DRIVER=redis 或 QUEUE_DRIVER=bullmq 但缺少 REDIS_URL 时触发跨字段拦截", () => {
    expect(() => parseEnv({ CACHE_DRIVER: "redis" })).toThrow("REDIS_URL");
    expect(() => parseEnv({ QUEUE_DRIVER: "bullmq" })).toThrow("REDIS_URL");
  });
});
