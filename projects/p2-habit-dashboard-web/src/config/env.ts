import { z } from "zod";

const CLIENT_ENV_SCHEMA = z.object({
  VITE_APP_TITLE: z
    .string({ invalid_type_error: "VITE_APP_TITLE 必须是字符串" })
    .optional()
    .transform((raw) => {
      const trimmed = raw?.trim() ?? "";
      return trimmed.length > 0 ? trimmed : "HabitFlow 习惯追踪面板";
    }),
  VITE_DEFAULT_DELAY_MS: z
    .string({ invalid_type_error: "VITE_DEFAULT_DELAY_MS 必须是数字字符串" })
    .optional()
    .transform((raw) => {
      const trimmed = raw?.trim() ?? "";
      return trimmed.length === 0 ? 80 : Number(trimmed);
    })
    .refine(
      (value) => Number.isInteger(value) && value >= 0 && value <= 5000,
      "VITE_DEFAULT_DELAY_MS 必须是 0 到 5000 之间的整数毫秒",
    ),
});

export interface ClientEnv {
  readonly appTitle: string;
  readonly defaultDelayMs: number;
}

/**
 * 前端环境变量安全解析器（L18）：
 * 仅白名单采集 VITE_ 前缀键（自动忽略任何后端敏感键），并将原始 unknown 值交给 Zod 严格校验。
 */
export function parseClientEnv(
  rawEnv: Readonly<Record<string, unknown>>,
): ClientEnv {
  const publicEntries: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(rawEnv)) {
    if (key.startsWith("VITE_")) {
      publicEntries[key] = value;
    }
  }

  const parsed = CLIENT_ENV_SCHEMA.safeParse(publicEntries);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("；");
    throw new Error(`前端环境变量配置无效，拒绝启动：${details}`);
  }

  return {
    appTitle: parsed.data.VITE_APP_TITLE,
    defaultDelayMs: parsed.data.VITE_DEFAULT_DELAY_MS,
  };
}

export function getClientEnv(): ClientEnv {
  return parseClientEnv(import.meta.env);
}
