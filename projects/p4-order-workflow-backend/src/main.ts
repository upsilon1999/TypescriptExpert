import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { parseEnv } from "./config/env.js";

async function bootstrap(): Promise<void> {
  const env = parseEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // 开启优雅停机钩子：收到 SIGINT/SIGTERM 时自动触发各模块 onModuleDestroy（如断开数据库连接）
  app.enableShutdownHooks();

  await app.listen(env.PORT, env.HOST);
  console.log(`P4 Order Workflow Backend listening on http://${env.HOST}:${env.PORT}`);
}

void bootstrap();
