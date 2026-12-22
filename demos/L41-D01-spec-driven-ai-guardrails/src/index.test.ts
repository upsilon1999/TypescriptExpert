import { describe, expect, it } from "vitest";
import {
  evaluateSlaBySpec,
  evaluateSlaVibeCoding,
  runAcceptanceMatrix,
} from "./index.js";

describe("L41-D01: Vibe Coding vs Spec 驱动四层安全网", () => {
  it("Vibe Coding 产物虽能跑通 AC-01 正常路径，但在边界/终态/跨租户/非法输入上失败 5 项", () => {
    const summary = runAcceptanceMatrix(evaluateSlaVibeCoding);
    expect(summary.passed).toBe(1);
    expect(summary.failedIds).toEqual(["AC-02", "AC-03", "AC-04", "AC-05", "AC-06"]);
  });

  it("Spec 驱动实现 6/6 全绿通过完整验收矩阵", () => {
    const summary = runAcceptanceMatrix((payload) => evaluateSlaBySpec(payload));
    expect(summary.passed).toBe(6);
    expect(summary.failedIds).toEqual([]);
  });

  it("严格校验 warningRatio 越界（>=1 或 <=0）与终态 done 豁免", () => {
    expect(
      evaluateSlaBySpec({
        taskId: "TF-9",
        actorTenant: "acme",
        taskTenant: "acme",
        status: "done",
        elapsedMinutes: 999,
        targetMinutes: 60,
        warningRatio: 0.8,
      }),
    ).toEqual({ ok: true, level: "exempt", remainingMinutes: 0 });

    expect(
      evaluateSlaBySpec({
        taskId: "TF-10",
        actorTenant: "acme",
        taskTenant: "acme",
        status: "todo",
        elapsedMinutes: 10,
        targetMinutes: 60,
        warningRatio: 1.2,
      }),
    ).toEqual({ ok: false, code: "INVALID_INPUT" });
  });
});
