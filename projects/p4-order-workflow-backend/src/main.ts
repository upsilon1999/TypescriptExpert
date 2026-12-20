import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { parseEnv } from "./config/env.js";
import { AppLoggerService } from "./observability/app-logger.service.js";

async function bootstrap(): Promise<void> {
  const env = parseEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // 开启优雅停机钩子：收到 SIGINT/SIGTERM 时先触发 beforeApplicationShutdown（就绪探针切 503 排空），
  // 再触发各模块 onModuleDestroy（断开数据库连接、清理后台队列）
  app.enableShutdownHooks();

  await app.listen(env.PORT, env.HOST);

  const logger = app.get(AppLoggerService);
  logger.info(
    {
      event: "server.started",
      host: env.HOST,
      port: env.PORT,
      storageDriver: env.STORAGE_DRIVER,
      cacheDriver: env.CACHE_DRIVER,
      queueDriver: env.QUEUE_DRIVER,
      logLevel: env.LOG_LEVEL,
    },
    "P4 订单审批后端服务启动完成",
  );
}

void bootstrap();
