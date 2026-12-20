import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import type { AppEnv } from "../config/env.js";

export interface DatabaseDisconnectable {
  $disconnect(): Promise<void>;
}

/**
 * 全局 Prisma 基础设施服务：
 * - L25 阶段支持 memory 离线模式（零外部数据库依赖即可跑通 DI 与测试）；
 * - 后续 L28 接入真实 PrismaClient 时通过同一注入契约切换，业务模块无需改动。
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  private readonly driver: AppEnv["STORAGE_DRIVER"];
  private client: DatabaseDisconnectable | null = null;

  constructor() {
    this.driver = process.env["STORAGE_DRIVER"] === "prisma" ? "prisma" : "memory";
  }

  getDriver(): AppEnv["STORAGE_DRIVER"] {
    return this.driver;
  }

  getHealthStatus(): "memory-mode" | "prisma-ready" | "prisma-idle" {
    if (this.driver === "memory") {
      return "memory-mode";
    }
    return this.client ? "prisma-ready" : "prisma-idle";
  }

  attachClient(client: DatabaseDisconnectable): void {
    this.client = client;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.$disconnect();
      this.client = null;
    }
  }
}
