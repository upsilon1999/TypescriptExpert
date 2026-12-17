import { PrismaClient } from "../../generated/prisma/index.js";

/**
 * 创建绑定指定 PostgreSQL 连接串的 PrismaClient 实例。
 * 注意：一个后端进程通常只创建一个共享实例以复用底层连接池，
 * 并在进程优雅停机时调用 `await prisma.$disconnect()` 释放连接。
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });
}
