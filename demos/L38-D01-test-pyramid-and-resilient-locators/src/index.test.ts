import { describe, expect, it } from "vitest";
import {
  SIMULATED_UI_V1,
  SIMULATED_UI_V2,
  estimateTestSuiteCost,
  getByRole,
  queryByFragileCss,
  waitForCondition,
} from "./index.js";

describe("L38-D01 测试金字塔与抗脆弱定位器", () => {
  it("黄金测试金字塔在同等 100 条用例下比倒金字塔快 6 倍以上且 Flaky 成本大幅降低", () => {
    const iceCream = estimateTestSuiteCost({
      name: "倒金字塔",
      unitCount: 10,
      integrationCount: 20,
      e2eCount: 70,
    });
    const pyramid = estimateTestSuiteCost({
      name: "测试金字塔",
      unitCount: 70,
      integrationCount: 20,
      e2eCount: 10,
    });

    expect(iceCream.totalCases).toBe(100);
    expect(pyramid.totalCases).toBe(100);
    expect(pyramid.totalDurationSec).toBeLessThan(iceCream.totalDurationSec / 6);
    expect(pyramid.monthlyFlakeMinutes).toBeLessThan(iceCream.monthlyFlakeMinutes / 5);
  });

  it("UI 样式与 DOM 嵌套改版后，脆弱 CSS 选择器断裂而语义 getByRole 保持稳定", () => {
    const legacyCss = ".form > div:nth-child(2) > button.btn-blue";
    expect(queryByFragileCss(SIMULATED_UI_V1, legacyCss)).not.toBeNull();
    expect(queryByFragileCss(SIMULATED_UI_V2, legacyCss)).toBeNull();

    const submitV2 = getByRole(SIMULATED_UI_V2, "button", "提交工单");
    expect(submitV2?.testId).toBe("submit-task-btn");
  });

  it("Auto-Waiting 在异步状态就绪时自动通过，超时未就绪时抛出清晰 TimeoutError", async () => {
    let ready = false;
    setTimeout(() => {
      ready = true;
    }, 30);

    const ok = await waitForCondition(() => ready, { timeoutMs: 200, pollIntervalMs: 10 });
    expect(ok.passed).toBe(true);
    expect(ok.attempts).toBeGreaterThanOrEqual(2);

    await expect(
      waitForCondition(() => false, { timeoutMs: 25, pollIntervalMs: 10 }),
    ).rejects.toThrow("TimeoutError: Auto-Waiting exceeded 25ms");
  });
});
