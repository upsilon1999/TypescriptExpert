import { z } from "zod";

export const DEV_ONLY_FALLBACK_JWT_SECRET =
  "dev-only-insecure-bookmark-jwt-secret-min-32-chars";

function isPostgresUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "postgresql:" || parsed.protocol === "postgres:";
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().trim().min(1, "HOST 不能为空字符串").default("127.0.0.1"),
    PORT: z
      .string()
      .trim()
      .regex(/^\d+$/, "PORT 必须是 0–65535 之间的纯数字整数")
      .transform((val) => Number(val))
      .refine((port) => port >= 0 && port <= 65535, "PORT 必须在 0–65535 之间")
      .default("3000"),
    BODY_LIMIT_BYTES: z
      .string()
      .trim()
      .regex(/^\d+$/, "BODY_LIMIT_BYTES 必须是正整数")
      .transform((val) => Number(val))
      .refine(
        (bytes) => bytes >= 64 && bytes <= 10 * 1024 * 1024,
        "BODY_LIMIT_BYTES 必须在 64 B 到 10 MB 之间",
      )
      .default("65536"),
    JWT_ACCESS_SECRET: z
      .string()
      .trim()
      .min(32, "JWT_ACCESS_SECRET 长度至少需要 32 个字符")
      .optional(),
    JWT_ACCESS_TTL_SECONDS: z
      .string()
      .trim()
      .regex(/^\d+$/, "JWT_ACCESS_TTL_SECONDS 必须是正整数秒")
      .transform((val) => Number(val))
      .refine(
        (sec) => sec >= 60 && sec <= 3600,
        "JWT_ACCESS_TTL_SECONDS 必须在 60–3600 秒（1–60 分钟）之间",
      )
      .default("900"),
    REFRESH_TOKEN_TTL_DAYS: z
      .string()
      .trim()
      .regex(/^\d+$/, "REFRESH_TOKEN_TTL_DAYS 必须是正整数天")
      .transform((val) => Number(val))
      .refine(
        (days) => days >= 1 && days <= 90,
        "REFRESH_TOKEN_TTL_DAYS 必须在 1–90 天之间",
      )
      .default("7"),
    STORAGE_DRIVER: z.enum(["memory", "prisma"]).default("memory"),
    DATABASE_URL: z
      .string()
      .trim()
      .refine(isPostgresUrl, "DATABASE_URL 必须是以 postgresql:// 或 postgres:// 开头的合法连接串")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.STORAGE_DRIVER === "prisma" && data.DATABASE_URL === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "当 STORAGE_DRIVER=prisma 时必须提供 DATABASE_URL",
      });
    }
    if (
      data.NODE_ENV === "production" &&
      (data.JWT_ACCESS_SECRET === undefined ||
        data.JWT_ACCESS_SECRET === DEV_ONLY_FALLBACK_JWT_SECRET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_ACCESS_SECRET"],
        message: "生产环境必须显式配置强随机 JWT_ACCESS_SECRET，严禁缺失或使用开发默认密钥",
      });
    }
  });

export interface BaseAppConfig {
  readonly nodeEnv: "development" | "test" | "production";
  readonly host: string;
  readonly port: number;
  readonly bodyLimitBytes: number;
  readonly jwtAccessSecret: string;
  readonly jwtAccessTtlSeconds: number;
  readonly refreshTokenTtlDays: number;
}

export type AppConfig =
  | (BaseAppConfig & {
      readonly storageDriver: "memory";
    })
  | (BaseAppConfig & {
      readonly storageDriver: "prisma";
      readonly databaseUrl: string;
    });

/**
 * 在服务启动第一秒执行 Fail-Fast 环境变量校验。
 * 若任意关键配置缺失、格式非法或跨字段组合矛盾，立刻抛出清晰错误并阻止服务启动。
 */
export function parseEnvConfig(
  rawEnv: Readonly<Record<string, string | undefined>>,
): AppConfig {
  const result = envSchema.safeParse({
    NODE_ENV: rawEnv["NODE_ENV"] === "" ? undefined : rawEnv["NODE_ENV"],
    HOST: rawEnv["HOST"] === "" ? undefined : rawEnv["HOST"],
    PORT: rawEnv["PORT"] === "" ? undefined : rawEnv["PORT"],
    BODY_LIMIT_BYTES:
      rawEnv["BODY_LIMIT_BYTES"] === "" ? undefined : rawEnv["BODY_LIMIT_BYTES"],
    JWT_ACCESS_SECRET:
      rawEnv["JWT_ACCESS_SECRET"] === "" ? undefined : rawEnv["JWT_ACCESS_SECRET"],
    JWT_ACCESS_TTL_SECONDS:
      rawEnv["JWT_ACCESS_TTL_SECONDS"] === ""
        ? undefined
        : rawEnv["JWT_ACCESS_TTL_SECONDS"],
    REFRESH_TOKEN_TTL_DAYS:
      rawEnv["REFRESH_TOKEN_TTL_DAYS"] === ""
        ? undefined
        : rawEnv["REFRESH_TOKEN_TTL_DAYS"],
    STORAGE_DRIVER:
      rawEnv["STORAGE_DRIVER"] === "" ? undefined : rawEnv["STORAGE_DRIVER"],
    DATABASE_URL:
      rawEnv["DATABASE_URL"] === "" ? undefined : rawEnv["DATABASE_URL"],
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`环境变量配置校验失败 (Fail-Fast)：\n${details}`);
  }

  const base: BaseAppConfig = {
    nodeEnv: result.data.NODE_ENV,
    host: result.data.HOST,
    port: result.data.PORT,
    bodyLimitBytes: result.data.BODY_LIMIT_BYTES,
    jwtAccessSecret: result.data.JWT_ACCESS_SECRET ?? DEV_ONLY_FALLBACK_JWT_SECRET,
    jwtAccessTtlSeconds: result.data.JWT_ACCESS_TTL_SECONDS,
    refreshTokenTtlDays: result.data.REFRESH_TOKEN_TTL_DAYS,
  };

  if (result.data.STORAGE_DRIVER === "prisma" && result.data.DATABASE_URL !== undefined) {
    return {
      ...base,
      storageDriver: "prisma",
      databaseUrl: result.data.DATABASE_URL,
    };
  }

  return {
    ...base,
    storageDriver: "memory",
  };
}
