import { describe, expect, it } from "vitest";
import { NestFactory } from "@nestjs/core";
import { BrokenOrderAppModule, OrderAppModule, OrderFacadeService, runNestScopeDemo } from "./index.js";

describe("L25-D02 真实 NestJS 模块边界与作用域", () => {
  it("DEFAULT 单例复用同一实例，TRANSIENT 每次 resolve 创建新实例", async () => {
    const result = await runNestScopeDemo();
    expect(result.singletonSame).toBe(true);
    expect(result.transientDifferent).toBe(true);
    expect(result.orderSummary).toContain("SKU=SKU-TS-BOOK 库存充足");
  });

  it("TRANSIENT 依赖不会向单例消费者冒泡，OrderFacadeService 仍可同步 ctx.get() 单例获取", async () => {
    const ctx = await NestFactory.createApplicationContext(OrderAppModule, { logger: false });
    try {
      const f1 = ctx.get(OrderFacadeService);
      const f2 = ctx.get(OrderFacadeService);
      expect(f1).toBe(f2);
      expect(f1.placeSampleOrder("SKU-NEST")).toContain("SKU=SKU-NEST 库存充足");
    } finally {
      await ctx.close();
    }
  });

  it("对方模块漏写 exports 时，NestJS 启动阶段直接抛 UnknownDependenciesException", async () => {
    await expect(
      NestFactory.createApplicationContext(BrokenOrderAppModule, {
        logger: false,
        abortOnError: false,
      }),
    ).rejects.toThrow("Nest can't resolve dependencies of the BrokenOrderService");
  });
});
