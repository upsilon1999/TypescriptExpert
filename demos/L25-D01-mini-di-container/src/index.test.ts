import { describe, expect, it } from "vitest";
import { createDemoContainer, createToken, MiniDiContainer, TOKENS } from "./index.js";

describe("L25-D01 零依赖迷你 DI 容器", () => {
  it("默认按单例缓存并支持零改动替换测试替身", () => {
    const { container, logs } = createDemoContainer();
    const s1 = container.resolve(TOKENS.ORDER_SERVICE);
    const s2 = container.resolve(TOKENS.ORDER_SERVICE);
    expect(s1).toBe(s2);

    s1.placeOrder("ORD-1", 500);
    expect(s1.getTotalCount()).toBe(1);
    expect(logs).toEqual(["订单已入库: ORD-1 (500 分)"]);

    const fake = createDemoContainer({
      save() {
        // noop
      },
      count() {
        return 42;
      },
    });
    expect(fake.container.resolve(TOKENS.ORDER_SERVICE).getTotalCount()).toBe(42);
  });

  it("未注册 Token 时抛出清晰错误", () => {
    const empty = new MiniDiContainer();
    expect(() => empty.resolve(TOKENS.ORDER_REPO)).toThrow("未找到依赖 Token: Symbol(ORDER_REPO)");
  });

  it("检测到循环依赖时立即拦截并打印依赖链路", () => {
    const a = createToken<string>("A");
    const b = createToken<string>("B");
    const container = new MiniDiContainer();
    container.registerFactory(a, (c) => c.resolve(b));
    container.registerFactory(b, (c) => c.resolve(a));
    expect(() => container.resolve(a)).toThrow(
      "[MiniDI] 检测到循环依赖: Symbol(A) -> Symbol(B) -> Symbol(A)",
    );
  });
});
