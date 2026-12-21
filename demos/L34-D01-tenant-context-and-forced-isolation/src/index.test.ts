import { describe, expect, it } from "vitest";
import {
  runUnsafeGlobalRequest,
  runWithTenantContext,
  TenantContextMissingError,
  TenantScopedTaskStore,
} from "./index.js";

describe("L34-D01 租户上下文与 Fail-Closed 强制隔离", () => {
  it("反例复现：模块全局变量在并发 await 下会导致先启动的请求串味", async () => {
    const [acmeResult, betaResult] = await Promise.all([
      runUnsafeGlobalRequest("acme", 25),
      runUnsafeGlobalRequest("beta", 5),
    ]);

    expect(acmeResult.expected).toBe("acme");
    expect(acmeResult.actual).toBe("beta");
    expect(betaResult.actual).toBe("beta");
  });

  it("正例验证：AsyncLocalStorage 在并发异步 I/O 下保持两家租户 100% 隔离", async () => {
    const store = new TenantScopedTaskStore();
    store.seedUnsafe([
      { id: "TF-0001", tenantId: "acme", title: "Acme 核心结算重构" },
      { id: "TF-0002", tenantId: "beta", title: "Beta 机密新品发布" },
    ]);

    const [acmeTask, betaTask] = await Promise.all([
      runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () =>
        store.readAfterAsyncIo("TF-0001", 25),
      ),
      runWithTenantContext({ tenantId: "beta", actorId: "u-bob" }, () =>
        store.readAfterAsyncIo("TF-0002", 5),
      ),
    ]);

    expect(acmeTask?.tenantId).toBe("acme");
    expect(betaTask?.tenantId).toBe("beta");
  });

  it("正例验证：跨租户按 ID 读取返回 undefined（隐蔽 404），无上下文查询立即抛错熔断", () => {
    const store = new TenantScopedTaskStore();
    store.seedUnsafe([
      { id: "TF-0001", tenantId: "acme", title: "Acme 核心结算重构" },
      { id: "TF-0002", tenantId: "beta", title: "Beta 机密新品发布" },
    ]);

    const stolen = runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () =>
      store.findById("TF-0002"),
    );
    expect(stolen).toBeUndefined();

    expect(() => store.listAll()).toThrow(TenantContextMissingError);
  });
});
