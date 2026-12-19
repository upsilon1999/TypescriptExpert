import { buildBookmarkApp } from "./app.js";
import { parseEnvConfig } from "./config/env.js";
import { createPrismaClient } from "./db/prisma.js";
import {
  type AuthRepository,
  InMemoryAuthRepository,
} from "./repositories/auth-repository.js";
import {
  type BookmarkRepository,
  InMemoryBookmarkRepository,
} from "./repositories/bookmark-repository.js";
import { PrismaAuthRepository } from "./repositories/prisma-auth-repository.js";
import { PrismaBookmarkRepository } from "./repositories/prisma-bookmark-repository.js";

async function startServer(): Promise<void> {
  // 1. Fail-Fast：启动第一秒先用 Zod 校验全部关键环境变量（含生产 JWT 密钥强校验）
  const config = parseEnvConfig(process.env);

  // 2. 按配置装配仓储实现：Route 与 Service 层无需任何改动
  const prismaClient =
    config.storageDriver === "prisma"
      ? createPrismaClient(config.databaseUrl)
      : undefined;

  const repository: BookmarkRepository =
    prismaClient !== undefined
      ? new PrismaBookmarkRepository(prismaClient)
      : new InMemoryBookmarkRepository();

  const authRepository: AuthRepository =
    prismaClient !== undefined
      ? new PrismaAuthRepository(prismaClient)
      : new InMemoryAuthRepository();

  // 3. 构建 Fastify 5 应用实例
  const app = buildBookmarkApp({
    bodyLimitBytes: config.bodyLimitBytes,
    logger: config.nodeEnv !== "test",
    repository,
    authRepository,
    jwtAccessSecret: config.jwtAccessSecret,
    jwtAccessTtlSeconds: config.jwtAccessTtlSeconds,
    refreshTokenTtlDays: config.refreshTokenTtlDays,
  });

  let isShuttingDown = false;

  async function shutdown(signal: NodeJS.Signals): Promise<void> {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(
      `\n收到退出信号 ${signal}，正在等待在途请求完成并关闭 Fastify 服务...`,
    );
    try {
      await app.close();
      if (prismaClient !== undefined) {
        await prismaClient.$disconnect();
        console.log("Prisma 数据库连接池已安全释放。");
      }
      console.log("Fastify 服务已安全关闭。");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("优雅停机失败:", message);
      process.exitCode = 1;
    }
  }

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  try {
    const address = await app.listen({
      host: config.host,
      port: config.port,
    });
    console.log(
      `[p3-bookmark-api-service] Fastify 5 服务已启动 (${config.storageDriver}): ${address}`,
    );
    console.log(`健康检查: GET ${address}/health`);
    console.log(`认证入口: POST ${address}/api/auth/register | /api/auth/login`);
  } catch (error) {
    if (prismaClient !== undefined) {
      await prismaClient.$disconnect();
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error("服务启动失败:", message);
    process.exitCode = 1;
  }
}

void startServer();
