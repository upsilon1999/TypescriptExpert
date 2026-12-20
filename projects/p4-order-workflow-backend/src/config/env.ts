import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    HOST: z.string().min(1).default("127.0.0.1"),
    STORAGE_DRIVER: z.enum(["memory", "prisma"]).default("memory"),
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
