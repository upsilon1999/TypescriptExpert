import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    HOST: z.string().min(1).default("127.0.0.1"),
    STORAGE_DRIVER: z.enum(["memory", "prisma"]).default("memory"),
    CACHE_DRIVER: z.enum(["memory", "redis"]).default("memory"),
    QUEUE_DRIVER: z.enum(["memory", "bullmq"]).default("memory"),
    CACHE_TTL_MS: z.coerce.number().int().min(100).max(3_600_000).default(30_000),
    ORDER_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(86_400_000).default(1_800_000),
    DATABASE_URL: z.string().url().optional(),
    REDIS_URL: z.string().url().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.STORAGE_DRIVER === "prisma" && !data.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "当 STORAGE_DRIVER=prisma 时，必须提供合法的 DATABASE_URL",
      });
    }
    if ((data.CACHE_DRIVER === "redis" || data.QUEUE_DRIVER === "bullmq") && !data.REDIS_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["REDIS_URL"],
        message: "当 CACHE_DRIVER=redis 或 QUEUE_DRIVER=bullmq 时，必须提供合法的 REDIS_URL",
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined> = process.env): AppEnv {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "ENV"}: ${issue.message}`)
      .join("; ");
    throw new Error(`[Fail-Fast] P4 环境变量校验失败：${details}`);
  }
  return result.data;
}
