import { describe, expect, it } from "vitest";
import { runAbacAndAuditDemo } from "./index.js";

describe("L27-D02: ABAC 策略引擎与防篡改审计哈希链", () => {
  it("职责分离（SoD）禁止经理审批自己提交的订单", () => {
    const { decisions } = runAbacAndAuditDemo();
    expect(decisions.managerSelfApprove.allowed).toBe(false);
  });

  it("金额阈值 ABAC 生效：经理审批 <= 1 万元，财务审批 > 1 万元", () => {
    const { decisions } = runAbacAndAuditDemo();
    expect(decisions.managerSmallOrder.allowed).toBe(true);
    expect(decisions.managerLargeOrder.allowed).toBe(false);
    expect(decisions.financeLargeOrder.allowed).toBe(true);
  });

  it("Append-Only 哈希链正常验真通过，篡改任意历史记录后立即定位断裂序号", () => {
    const { cleanCheck, tamperedCheck } = runAbacAndAuditDemo();
    expect(cleanCheck).toEqual({ valid: true });
    expect(tamperedCheck).toEqual({ valid: false, brokenAtSeq: 2 });
  });
});
