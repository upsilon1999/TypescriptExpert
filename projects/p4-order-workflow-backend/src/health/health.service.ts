import {
  Inject,
  Injectable,
  type BeforeApplicationShutdown,
} from "@nestjs/common";
import { CACHE_STORE, type CacheStore } from "../cache/cache.types.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { JOB_QUEUE, type JobQueue } from "../queue/queue.types.js";

export type ProbeCheckStatus = "up" | "down";

export interface ReadinessChecks {
  readonly database: ProbeCheckStatus;
  readonly cache: ProbeCheckStatus;
  readonly queue: ProbeCheckStatus;
}

export interface HealthDependencyChecker {
  checkDatabase(): Promise<boolean>;
  checkCache(): Promise<boolean>;
  checkQueue(): Promise<boolean>;
}

export const HEALTH_DEPENDENCY_CHECKER = Symbol("HEALTH_DEPENDENCY_CHECKER");

@Injectable()
export class DefaultHealthDependencyChecker implements HealthDependencyChecker {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CACHE_STORE) private readonly cache: CacheStore,
    @Inject(JOB_QUEUE) private readonly queue: JobQueue,
  ) {}

  async checkDatabase(): Promise<boolean> {
    const status = this.prisma.getHealthStatus();
    return status === "memory-mode" || status === "prisma-ready";
  }

  async checkCache(): Promise<boolean> {
    const stats = this.cache.getStats();
    return Number.isFinite(stats.hits) && Number.isFinite(stats.misses);
  }

  async checkQueue(): Promise<boolean> {
    const metrics = this.queue.getMetrics();
    return Number.isFinite(metrics.pendingCount) && Number.isFinite(metrics.completedCount);
  }
}

export type ReadinessReport =
  | {
      readonly ready: true;
      readonly status: "ready";
      readonly checks: ReadinessChecks;
    }
  | {
      readonly ready: false;
      readonly status: "draining";
    }
  | {
      readonly ready: false;
      readonly status: "not_ready";
      readonly checks: ReadinessChecks;
    };

@Injectable()
export class HealthService implements BeforeApplicationShutdown {
  private readonly startedAtMs = Date.now();
  private draining = false;

  constructor(
    @Inject(HEALTH_DEPENDENCY_CHECKER)
    private readonly checker: HealthDependencyChecker,
  ) {}

  getLiveness(): { readonly status: "alive"; readonly uptimeSec: number } {
    return {
      status: "alive",
      uptimeSec: Math.max(0, Math.floor((Date.now() - this.startedAtMs) / 1000)),
    };
  }

  markDraining(): void {
    this.draining = true;
  }

  isDraining(): boolean {
    return this.draining;
  }

  beforeApplicationShutdown(): void {
    this.markDraining();
  }

  async checkReadiness(): Promise<ReadinessReport> {
    if (this.draining) {
      // 停机排空阶段直接拒收新流量，不伪造外部依赖为 "up"
      return {
        ready: false,
        status: "draining",
      };
    }

    const [dbUp, cacheUp, queueUp] = await Promise.all([
      this.safeRun(() => this.checker.checkDatabase()),
      this.safeRun(() => this.checker.checkCache()),
      this.safeRun(() => this.checker.checkQueue()),
    ]);

    const checks: ReadinessChecks = {
      database: dbUp ? "up" : "down",
      cache: cacheUp ? "up" : "down",
      queue: queueUp ? "up" : "down",
    };

    if (dbUp && cacheUp && queueUp) {
      return {
        ready: true,
        status: "ready",
        checks,
      };
    }

    return {
      ready: false,
      status: "not_ready",
      checks,
    };
  }

  private async safeRun(fn: () => Promise<boolean>): Promise<boolean> {
    try {
      return await fn();
    } catch {
      return false;
    }
  }
}
