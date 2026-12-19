import { describe, expect, it } from "vitest";
import { DEV_ONLY_FALLBACK_JWT_SECRET, parseEnvConfig } from "./env.js";

describe("parseEnvConfig (Fail-Fast 环境变量校验)", () => {
  it("空对象或空字符串应回落到安全的开发默认配置（默认 memory 驱动）", () => {
    const config = parseEnvConfig({});
    expect(config).toEqual({
      nodeEnv: "development",
      host: "127.0.0.1",
      port: 3000,
      bodyLimitBytes: 65536,
      jwtAccessSecret: DEV_ONLY_FALLBACK_JWT_SECRET,
      jwtAccessTtlSeconds: 900,
      refreshTokenTtlDays: 7,
      storageDriver: "memory",
    });
  });

  it("应正确解析合法的 Prisma + PostgreSQL 与生产 JWT 密钥配置", () => {
    const prodSecret = "prod-super-strong-random-jwt-secret-key-2026-xyz";
    const config = parseEnvConfig({
      NODE_ENV: "production",
      HOST: "0.0.0.0",
      PORT: "8080",
      BODY_LIMIT_BYTES: "131072",
      JWT_ACCESS_SECRET: prodSecret,
      JWT_ACCESS_TTL_SECONDS: "600",
      REFRESH_TOKEN_TTL_DAYS: "14",
      STORAGE_DRIVER: "prisma",
      DATABASE_URL:
        "postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public",
    });
    expect(config).toEqual({
      nodeEnv: "production",
      host: "0.0.0.0",
      port: 8080,
      bodyLimitBytes: 131072,
      jwtAccessSecret: prodSecret,
      jwtAccessTtlSeconds: 600,
      refreshTokenTtlDays: 14,
      storageDriver: "prisma",
      databaseUrl:
        "postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public",
    });
  });

  it("PORT 非数字或超出 0–65535 范围时应立刻抛出 Fail-Fast 错误", () => {
    expect(() => parseEnvConfig({ PORT: "abc" })).toThrowError(/PORT/);
    expect(() => parseEnvConfig({ PORT: "70000" })).toThrowError(/PORT/);
  });

  it("BODY_LIMIT_BYTES 过小或 NODE_ENV 非法时应立刻抛出 Fail-Fast 错误", () => {
    expect(() => parseEnvConfig({ BODY_LIMIT_BYTES: "10" })).toThrowError(
      /BODY_LIMIT_BYTES/,
    );
    expect(() => parseEnvConfig({ NODE_ENV: "staging" })).toThrowError(/NODE_ENV/);
  });

  it("STORAGE_DRIVER=prisma 但缺少 DATABASE_URL 或协议非法时应立刻 Fail-Fast", () => {
    expect(() => parseEnvConfig({ STORAGE_DRIVER: "prisma" })).toThrowError(
      /DATABASE_URL/,
    );
    expect(() =>
      parseEnvConfig({
        STORAGE_DRIVER: "prisma",
        DATABASE_URL: "mysql://user:pass@127.0.0.1:3306/db",
      }),
    ).toThrowError(/DATABASE_URL/);
  });

  it("JWT_ACCESS_SECRET 过短，或生产环境未提供/误用开发默认密钥时应立刻 Fail-Fast", () => {
    expect(() =>
      parseEnvConfig({ JWT_ACCESS_SECRET: "too-short-secret" }),
    ).toThrowError(/JWT_ACCESS_SECRET/);
    expect(() => parseEnvConfig({ NODE_ENV: "production" })).toThrowError(
      /JWT_ACCESS_SECRET/,
    );
    expect(() =>
      parseEnvConfig({
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: DEV_ONLY_FALLBACK_JWT_SECRET,
      }),
    ).toThrowError(/JWT_ACCESS_SECRET/);
  });
});
