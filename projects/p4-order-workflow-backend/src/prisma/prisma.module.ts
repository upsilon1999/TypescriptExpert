import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service.js";

/**
 * 基础设施模块：数据库客户端全应用共享且生命周期随容器统一关闭，
 * 是少数适合标记 @Global() 的场景之一（业务模块严禁滥用 @Global()）。
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
