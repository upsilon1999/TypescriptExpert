import "reflect-metadata";
import { Inject, Injectable, Module, Scope } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

let nextInstanceSeq = 1;

@Injectable()
export class InventoryService {
  readonly instanceId = nextInstanceSeq++;

  checkStock(sku: string): string {
    return `[库存服务 #${this.instanceId}] SKU=${sku} 库存充足`;
  }
}

@Injectable({ scope: Scope.TRANSIENT })
export class TransientTraceService {
  readonly instanceId = nextInstanceSeq++;
}

@Module({
  providers: [InventoryService, TransientTraceService],
  exports: [InventoryService, TransientTraceService],
})
export class InventoryModule {}

@Injectable()
export class OrderFacadeService {
  constructor(
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(TransientTraceService) private readonly trace: TransientTraceService,
  ) {}

  placeSampleOrder(sku: string): string {
    return `${this.inventory.checkStock(sku)} | trace=#${this.trace.instanceId}`;
  }
}

@Module({
  imports: [InventoryModule],
  providers: [OrderFacadeService],
  exports: [OrderFacadeService],
})
export class OrderAppModule {}

// 反例模块：InventoryHiddenModule 漏写 exports，导致 BrokenOrderModule 启动即报错
@Module({
  providers: [InventoryService],
})
class InventoryHiddenModule {}

@Injectable()
class BrokenOrderService {
  constructor(@Inject(InventoryService) readonly inventory: InventoryService) {}
}

@Module({
  imports: [InventoryHiddenModule],
  providers: [BrokenOrderService],
})
export class BrokenOrderAppModule {}

export async function runNestScopeDemo(): Promise<{
  readonly singletonSame: boolean;
  readonly transientDifferent: boolean;
  readonly orderSummary: string;
}> {
  const ctx = await NestFactory.createApplicationContext(OrderAppModule, { logger: false });
  try {
    const invA = ctx.get(InventoryService);
    const invB = ctx.get(InventoryService);
    const traceA = await ctx.resolve(TransientTraceService);
    const traceB = await ctx.resolve(TransientTraceService);
    // TRANSIENT 作用域不会向上冒泡给单例消费者，OrderFacadeService 仍是 DEFAULT 单例，可直接用同步 ctx.get()
    const facade = ctx.get(OrderFacadeService);

    return {
      singletonSame: invA.instanceId === invB.instanceId,
      transientDifferent: traceA.instanceId !== traceB.instanceId,
      orderSummary: facade.placeSampleOrder("SKU-TS-BOOK"),
    };
  } finally {
    await ctx.close();
  }
}

async function main(): Promise<void> {
  console.log("=== 实验 1 & 2：真实 NestJS 模块边界 + DEFAULT vs TRANSIENT ===");
  const result = await runNestScopeDemo();
  console.log("跨模块下单摘要:", result.orderSummary);
  console.log("Scope.DEFAULT 两次获取是否同一实例:", result.singletonSame);
  console.log("Scope.TRANSIENT 两次 resolve 是否不同实例:", result.transientDifferent);

  console.log("\n=== 实验 3：漏写 exports 触发真实 NestJS UnknownDependenciesException ===");
  try {
    // 必须显式传入 abortOnError: false，否则 NestFactory 默认直接 process.exit(1) 终止进程
    await NestFactory.createApplicationContext(BrokenOrderAppModule, {
      logger: false,
      abortOnError: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log("捕获到真实 NestJS 报错首行:", message.split("\n")[0]);
  }
}

const isEntrypoint = process.argv[1]?.includes("index.ts") ?? false;
if (isEntrypoint) {
  void main();
}
