import { describe, expect, it } from "vitest";
import { buildContractApiPayload, buildLegacyDriftedApiJson } from "./api-producer.js";
import { parseContractResponse, renderContractTaskBadge, renderLegacyTaskBadge } from "./web-consumer.js";

describe("L32-D01 共享契约包防漂移实验", () => {
  it("反例：前后端手抄类型漂移时，前端访问缺失字段在运行期抛出 TypeError", () => {
    const driftedJson = buildLegacyDriftedApiJson();
    expect(() => renderLegacyTaskBadge(driftedJson)).toThrow(TypeError);
  });

  it("正例：前后端共享 TaskSummary 契约时，生成与渲染严格一致", () => {
    const payload = buildContractApiPayload();
    expect(renderContractTaskBadge(payload)).toBe("[HIGH] 修复多租户导出超时 @LIN-WEI");
  });

  it("运行时防御：共享 Zod Schema(.strict) 精准拦截缺失字段与未知多余字段", () => {
    const drifted = JSON.parse(buildLegacyDriftedApiJson()) as unknown;
    const result = parseContractResponse(drifted);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((line) => line.includes("assigneeName"))).toBe(true);
      expect(result.issues.some((line) => line.includes("ownerName"))).toBe(true);
    }
  });
});
