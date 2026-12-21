import { describe, expect, it } from "vitest";
import {
  V1_BASELINE,
  V1_BREAKING_CHANGE,
  V1_EXPAND_COMPAT,
  checkBackwardCompatibility,
  formatErrorForUser,
} from "./index.js";

describe("L35-D02: API 向后兼容演进与多语言错误目录", () => {
  it("准确拦截新增必填入参与一步删除响应字段两类破坏性变更", () => {
    const violations = checkBackwardCompatibility(V1_BASELINE, V1_BREAKING_CHANGE);
    expect(violations.map((v) => v.code)).toEqual([
      "REQUEST_REQUIRED_ADDED",
      "RESPONSE_FIELD_REMOVED",
    ]);
  });

  it("Expand-Contract 并存演进（新字段并行 + 旧字段标 deprecated + 可选入参）判定为完全兼容", () => {
    const violations = checkBackwardCompatibility(V1_BASELINE, V1_EXPAND_COMPAT);
    expect(violations).toEqual([]);
    expect(V1_EXPAND_COMPAT.deprecationHeader).toBe("true");
    expect(V1_EXPAND_COMPAT.sunsetHeader).toContain("GMT");
  });

  it("支持中英文错误提示，并在遇到未来后端新增的未知错误码时安全走兜底文案", () => {
    expect(formatErrorForUser("TEAMFLOW_VERSION_CONFLICT", "zh-CN")).toContain("已被同事修改");
    expect(formatErrorForUser("TEAMFLOW_VERSION_CONFLICT", "en-US")).toContain("updated by a teammate");
    expect(formatErrorForUser("TEAMFLOW_FUTURE_CODE_999", "en-US")).toContain(
      "Something went wrong",
    );
  });
});
