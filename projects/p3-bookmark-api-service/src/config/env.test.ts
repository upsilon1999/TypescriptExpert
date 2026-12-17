import { describe, expect, it } from "vitest";
import { parseEnvConfig } from "./env.js";

describe("parseEnvConfig (Fail-Fast 环境变量校验)", () => {
  it("空对象或空字符串应回落到安全的开发默认配置", () => {
    const config = parseEnvConfig({});
    expect(config).toEqual({
      nodeEnv: "development",
      host: "127.0.0.1",
      port: 3000,
      bodyLimitBytes: 65536,
    });
  });

  it("应正确解析合法的自定义环境变量", () => {
    const config = parseEnvConfig({
      NODE_ENV: "production",
      HOST: "0.0.0.0",
      PORT: "8080",
      BODY_LIMIT_BYTES: "131072",
    });
    expect(config).toEqual({
      nodeEnv: "production",
      host: "0.0.0.0",
      port: 8080,
      bodyLimitBytes: 131072,
    });
  });

  it("PORT 非数字或超出 0–65535 范围时应立刻抛出 Fail-Fast 错误", () => {
    expect(() => parseEnvConfig({ PORT: "abc" })).toThrowError(/PORT/);
    expect(() => parseEnvConfig({ PORT: "70000" })).toThrowError(/PORT/);
  });

  it("BODY_LIMIT_BYTES 过小或 NODE_ENV 非法时应立刻抛出 Fail-Fast 错误", () => {
    expect(() => parseEnvConfig({ BODY_LIMIT_BYTES: "10" })).toThrowError(/BODY_LIMIT_BYTES/);
    expect(() => parseEnvConfig({ NODE_ENV: "staging" })).toThrowError(/NODE_ENV/);
  });
});
