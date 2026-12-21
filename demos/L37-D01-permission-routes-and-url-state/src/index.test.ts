import { describe, expect, it } from "vitest";
import {
  evaluateRouteGuard,
  getVisibleToolbarActions,
  parseFilterFromSearchParams,
  serializeFilterToSearchParams,
  simulateBackendManageRole,
} from "./index.js";

describe("L37-D01 权限路由守卫与 URLSearchParams 筛选真相源", () => {
  it("路由守卫仅允许 owner 进入权限配置页，对其余角色返回显式 403", () => {
    expect(evaluateRouteGuard("/w/acme-eng/settings/permissions", "owner")).toEqual({
      allowed: true,
      routeId: "permissions",
    });
    expect(evaluateRouteGuard("/w/acme-eng/settings/permissions", "admin")).toMatchObject({
      allowed: false,
      statusCode: 403,
    });
    expect(evaluateRouteGuard("/w/acme-eng/board", "viewer")).toEqual({
      allowed: true,
      routeId: "board",
    });
  });

  it("按钮裁剪与后端兜底协同：viewer 无写按钮，member 绕过 UI 直调后端仍被 403 拦截", () => {
    expect(getVisibleToolbarActions("viewer")).toEqual([]);
    expect(getVisibleToolbarActions("member")).toEqual(["新建工单"]);
    expect(simulateBackendManageRole("member").status).toBe(403);
    expect(simulateBackendManageRole("owner").status).toBe(200);
  });

  it("URLSearchParams 双向同步正常深链，并对恶意篡改参数执行白名单回退", () => {
    const parsed = parseFilterFromSearchParams("?view=list&status=blocked&q=OOM&taskId=TF-0042");
    expect(parsed).toEqual({ view: "list", status: "blocked", q: "OOM", taskId: "TF-0042" });
    expect(serializeFilterToSearchParams(parsed)).toBe("?view=list&status=blocked&q=OOM&taskId=TF-0042");

    const tampered = parseFilterFromSearchParams("?view=evil&status=HACKED&taskId=drop-table&q=  abc  ");
    expect(tampered).toEqual({ view: "board", status: "all", q: "abc", taskId: null });
    expect(serializeFilterToSearchParams(tampered)).toBe("?q=abc");
  });
});
