import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { Public } from "../auth/auth.decorators.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { HealthService, type ReadinessChecks } from "./health.service.js";

export interface HealthResponse {
  readonly status: "ok";
  readonly service: "p4-order-workflow-backend";
  readonly storageDriver: "memory" | "prisma";
  readonly database: "memory-mode" | "prisma-ready" | "prisma-idle";
}

export interface LivenessResponse {
  readonly status: "alive";
  readonly service: "p4-order-workflow-backend";
  readonly uptimeSec: number;
}

export interface ReadinessResponse {
  readonly status: "ready";
  readonly service: "p4-order-workflow-backend";
  readonly checks: ReadinessChecks;
}

@Controller("health")
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(HealthService) private readonly healthService: HealthService,
  ) {}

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

  /**
   * 存活探针（Liveness Probe）：
   * 仅检查进程自身是否存活，严禁依赖外部 DB / Redis，避免下游抖动引发全集群重启雪崩。
   */
  @Get("live")
  @Public()
  getLiveness(): LivenessResponse {
    const live = this.healthService.getLiveness();
    return {
      status: live.status,
      service: "p4-order-workflow-backend",
      uptimeSec: live.uptimeSec,
    };
  }

  /**
   * 就绪探针（Readiness Probe）：
   * 检查核心依赖与停机排空状态；未就绪时返回 503，通知负载均衡先摘除流量而非重启容器。
   */
  @Get("ready")
  @Public()
  async getReadiness(): Promise<ReadinessResponse> {
    const report = await this.healthService.checkReadiness();
    if (!report.ready) {
      if (report.status === "draining") {
        throw new ServiceUnavailableException({
          detail: "实例正在优雅停机排空，暂不接收新请求",
          errors: {
            status: report.status,
          },
        });
      }

      throw new ServiceUnavailableException({
        detail: "核心依赖未就绪，实例暂不接收新流量",
        errors: {
          status: report.status,
          checks: report.checks,
        },
      });
    }

    return {
      status: "ready",
      service: "p4-order-workflow-backend",
      checks: report.checks,
    };
  }
}
