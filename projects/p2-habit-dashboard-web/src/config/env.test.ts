import { describe, expect, it } from "vitest";
import { parseClientEnv } from "./env";

describe("P2 前端环境变量 Zod 启动校验（L18）", () => {
  it("空环境对象时应安全应用默认标题与 80ms 默认模拟延迟", () => {
    expect(parseClientEnv({})).toEqual({
      appTitle: "HabitFlow 习惯追踪面板",
      defaultDelayMs: 80,
    });
  });

  it("传入合法 VITE_ 变量与敏感后端变量时，应解析公开配置并静默丢弃非 VITE_ 键", () => {
    const env = parseClientEnv({
      VITE_APP_TITLE: "  HabitFlow 企业预览版  ",
      VITE_DEFAULT_DELAY_MS: "150",
      DATABASE_URL: "postgres://secret@localhost:5432/db",
      API_PRIVATE_KEY: "sk-live-never-expose",
    });

    expect(env).toEqual({
      appTitle: "HabitFlow 企业预览版",
      defaultDelayMs: 150,
    });
    expect("DATABASE_URL" in env).toBe(false);
  });

  it("VITE_DEFAULT_DELAY_MS 为负数、小数或非数字时应立即抛错拦截", () => {
    expect(() => parseClientEnv({ VITE_DEFAULT_DELAY_MS: "-10" })).toThrow(
      "VITE_DEFAULT_DELAY_MS 必须是 0 到 5000 之间的整数毫秒",
    );
    expect(() => parseClientEnv({ VITE_DEFAULT_DELAY_MS: "12.5" })).toThrow(
      "VITE_DEFAULT_DELAY_MS 必须是 0 到 5000 之间的整数毫秒",
    );
    expect(() => parseClientEnv({ VITE_DEFAULT_DELAY_MS: "fast" })).toThrow(
      "VITE_DEFAULT_DELAY_MS 必须是 0 到 5000 之间的整数毫秒",
    );
  });

  it("VITE_ 字段传入 null 或非字符串脏值时应由 Zod 明确拒绝而非静默转成字符串", () => {
    expect(() => parseClientEnv({ VITE_APP_TITLE: null })).toThrow(
      "VITE_APP_TITLE 必须是字符串",
    );
    expect(() => parseClientEnv({ VITE_DEFAULT_DELAY_MS: 120 })).toThrow(
      "VITE_DEFAULT_DELAY_MS 必须是数字字符串",
    );
  });
});
