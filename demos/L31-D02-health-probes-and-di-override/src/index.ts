import "reflect-metadata";
import {
  Controller,
  Get,
  Inject,
  Injectable,
  Module,
  ServiceUnavailableException,
} from "@nestjs/common";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { fileURLToPath } from "node:url";

export interface DependencyChecker {
  checkDatabase(): Promise<boolean>;
  checkCache(): Promise<boolean>;
}

export const DEPENDENCY_CHECKER = Symbol("DEPENDENCY_CHECKER");

@Injectable()
export class DefaultDependencyChecker implements DependencyChecker {
  async checkDatabase(): Promise<boolean> {
    return true;
  }

  async checkCache(): Promise<boolean> {
    return true;
  }
}

@Injectable()
export class ProbeStateService {
  private draining = false;

  markDraining(): void {
    this.draining = true;
  }

  isDraining(): boolean {
    return this.draining;
  }
}

@Controller("health")
export class HealthProbeController {
  constructor(
    @Inject(DEPENDENCY_CHECKER) private readonly checker: DependencyChecker,
    @Inject(ProbeStateService) private readonly state: ProbeStateService,
  ) {}

  // 存活探针：只检进程是否活着，绝不连 DB/Redis，防止依赖抖动引发全集群重启雪崩
  @Get("live")
  getLiveness(): { readonly status: "alive" } {
    return { status: "alive" };
  }

  // 就绪探针：停机排空或任一核心依赖故障时返回 503，让负载均衡先摘除流量
  @Get("ready")
  async getReadiness(): Promise<{
    readonly status: "ready";
    readonly checks: { readonly database: "up"; readonly cache: "up" };
  }> {
    if (this.state.isDraining()) {
      throw new ServiceUnavailableException({
        status: "draining",
        detail: "实例正在优雅停机排空，暂不接收新流量",
      });
    }

    const [dbUp, cacheUp] = await Promise.all([
      this.checker.checkDatabase(),
      this.checker.checkCache(),
    ]);

    if (!dbUp || !cacheUp) {
      throw new ServiceUnavailableException({
        status: "not_ready",
        checks: {
          database: dbUp ? "up" : "down",
          cache: cacheUp ? "up" : "down",
        },
      });
    }

    return { status: "ready", checks: { database: "up", cache: "up" } };
  }
}

@Module({
  controllers: [HealthProbeController],
  providers: [
    ProbeStateService,
    { provide: DEPENDENCY_CHECKER, useClass: DefaultDependencyChecker },
  ],
})
export class HealthProbeModule {}

export async function createProbeTestApp(
  overrideChecker?: DependencyChecker,
): Promise<NestFastifyApplication> {
  const builder = Test.createTestingModule({ imports: [HealthProbeModule] });
  if (overrideChecker !== undefined) {
    builder.overrideProvider(DEPENDENCY_CHECKER).useValue(overrideChecker);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

async function main(): Promise<void> {
  console.log("=== 场景 1：正常就绪态（/health/live 与 /health/ready 均返回 200） ===");
  const healthyApp = await createProbeTestApp();
  const live1 = await healthyApp.inject({ method: "GET", url: "/health/live" });
  const ready1 = await healthyApp.inject({ method: "GET", url: "/health/ready" });
  console.log(`  GET /health/live  -> ${live1.statusCode} ${live1.body}`);
  console.log(`  GET /health/ready -> ${ready1.statusCode} ${ready1.body}`);

  console.log("\n=== 场景 2：优雅停机排空（live 保持 200，ready 立即切为 503 摘流） ===");
  healthyApp.get(ProbeStateService).markDraining();
  const live2 = await healthyApp.inject({ method: "GET", url: "/health/live" });
  const ready2 = await healthyApp.inject({ method: "GET", url: "/health/ready" });
  console.log(`  GET /health/live  -> ${live2.statusCode} ${live2.body}`);
  console.log(`  GET /health/ready -> ${ready2.statusCode} ${ready2.body}`);
  await healthyApp.close();

  console.log("\n=== 场景 3：overrideProvider 注入数据库宕机替身（live 仍为 200，ready 返 503） ===");
  const brokenDbChecker = {
    checkDatabase: async () => false,
    checkCache: async () => true,
  } satisfies DependencyChecker;
  const degradedApp = await createProbeTestApp(brokenDbChecker);
  const live3 = await degradedApp.inject({ method: "GET", url: "/health/live" });
  const ready3 = await degradedApp.inject({ method: "GET", url: "/health/ready" });
  console.log(`  GET /health/live  -> ${live3.statusCode} ${live3.body}`);
  console.log(`  GET /health/ready -> ${ready3.statusCode} ${ready3.body}`);
  await degradedApp.close();
}

const isDirectEntry =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectEntry) {
  void main();
}
