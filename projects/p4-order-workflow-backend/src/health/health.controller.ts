import { Controller, Get, Inject } from "@nestjs/common";
import { Public } from "../auth/auth.decorators.js";
import { PrismaService } from "../prisma/prisma.service.js";

export interface HealthResponse {
  readonly status: "ok";
  readonly service: "p4-order-workflow-backend";
  readonly storageDriver: "memory" | "prisma";
  readonly database: "memory-mode" | "prisma-ready" | "prisma-idle";
}

@Controller("health")
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  getHealth(): HealthResponse {
    return {
      status: "ok",
      service: "p4-order-workflow-backend",
      storageDriver: this.prisma.getDriver(),
      database: this.prisma.getHealthStatus(),
    };
  }
}
