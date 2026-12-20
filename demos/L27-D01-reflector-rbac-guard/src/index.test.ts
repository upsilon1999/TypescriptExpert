import { describe, expect, it } from "vitest";
import { runRbacExperiment } from "./index.js";

describe("L27-D01: Reflector RBAC 守卫与默认拒绝", () => {
  it("@Public() 允许匿名访问，未标记公开的受保护路由对匿名请求返回 401", async () => {
    const res = await runRbacExperiment();
    expect(res.publicPing).toBe(200);
    expect(res.anonymousBlocked).toBe(401);
  });

  it("方法级 @RequirePermissions 覆盖类级权限：employee 可读不可批，manager 可批", async () => {
    const res = await runRbacExperiment();
    expect(res.employeeList).toBe(200);
    expect(res.employeeApproveBlocked).toBe(403);
    expect(res.managerApproveOk).toBe(200);
  });

  it("Deny-by-Default 生效：遗漏权限装饰器的敏感路由默认返回 403 拒绝访问", async () => {
    const res = await runRbacExperiment();
    expect(res.forgotDecoratorBlocked).toBe(403);
  });
});
