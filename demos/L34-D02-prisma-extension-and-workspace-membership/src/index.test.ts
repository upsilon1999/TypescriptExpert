import { describe, expect, it } from "vitest";
import {
  applyTenantExtension,
  MembershipPolicyError,
  UnsafeTenantQueryError,
  WorkspaceMembershipDirectory,
} from "./index.js";

describe("L34-D02 Prisma Extension 租户拦截器与多工作区成员策略", () => {
  it("自动向查询注入可信 tenantId 并覆盖伪造值，同时阻断裸 findUnique", () => {
    const rewritten = applyTenantExtension("acme", {
      model: "Task",
      operation: "findFirst",
      where: { id: "TF-0002", tenantId: "beta" },
    });
    expect(rewritten.where).toEqual({ id: "TF-0002", tenantId: "acme" });

    expect(() =>
      applyTenantExtension("acme", {
        model: "Task",
        operation: "findUnique",
        where: { id: "TF-0002" },
      }),
    ).toThrow(UnsafeTenantQueryError);
  });

  it("同一用户切换工作区后角色权限实时变化，非成员切换被拒绝", () => {
    const directory = new WorkspaceMembershipDirectory([
      { userId: "u-alice", workspaceSlug: "acme", role: "owner" },
      { userId: "u-alice", workspaceSlug: "beta", role: "viewer" },
    ]);

    const acmeSession = directory.switchWorkspace("u-alice", "acme");
    const betaSession = directory.switchWorkspace("u-alice", "beta");

    expect(directory.canArchiveTask(acmeSession.role)).toBe(true);
    expect(directory.canArchiveTask(betaSession.role)).toBe(false);
    expect(() => directory.switchWorkspace("u-alice", "gamma")).toThrow(MembershipPolicyError);
  });

  it("禁止降级工作区最后一位 owner；存在两位 owner 时允许降级其中一位", () => {
    const directory = new WorkspaceMembershipDirectory([
      { userId: "u-alice", workspaceSlug: "acme", role: "owner" },
      { userId: "u-bob", workspaceSlug: "beta", role: "owner" },
      { userId: "u-carol", workspaceSlug: "beta", role: "owner" },
    ]);

    expect(() => directory.changeRole("acme", "u-alice", "admin")).toThrow(MembershipPolicyError);

    const updated = directory.changeRole("beta", "u-bob", "admin");
    expect(updated.role).toBe("admin");
  });
});
