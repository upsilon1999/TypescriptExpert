import { describe, expect, it } from "vitest";
import { isWithinDateRange, parseIsoDate } from "./date-utils.js";

describe("parseIsoDate — 正常日期与边界日历校验", () => {
  it("应正确解析合法闰年 2 月 29 日（对象断言必须用 toEqual）", () => {
    // Arrange（准备输入）
    const leapDay = "2024-02-29";

    // Act（执行被测函数）
    const result = parseIsoDate(leapDay);

    // Assert（核对深层对象值是否相等）
    expect(result).toEqual({
      ok: true,
      value: { year: 2024, month: 2, day: 29 },
    });
  });

  it("应拦截平年不存在的 2 月 29 日", () => {
    // Arrange
    const nonLeapDay = "2025-02-29";

    // Act
    const result = parseIsoDate(nonLeapDay);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("日历中不存在该日期");
    }
  });

  it("应拦截 2026-02-30，绝不允许像原生 Date 那样静默滚到 3 月 2 日", () => {
    // Arrange
    const rolloverTrap = "2026-02-30";

    // Act
    const result = parseIsoDate(rolloverTrap);

    // Assert
    expect(result.ok).toBe(false);
  });

  it("应拒绝斜杠分隔的非标准日期格式", () => {
    // Arrange
    const wrongFormat = "2026/12/13";

    // Act
    const result = parseIsoDate(wrongFormat);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("YYYY-MM-DD");
    }
  });
});

describe("isWithinDateRange — 闭区间边界与异常拦截", () => {
  it("处于区间内部与恰好落在起始/结束边界当天时，均应返回 true", () => {
    // Arrange
    const start = "2026-12-01";
    const end = "2026-12-31";

    // Act & Assert
    expect(isWithinDateRange("2026-12-15", start, end)).toBe(true);
    expect(isWithinDateRange("2026-12-01", start, end)).toBe(true);
    expect(isWithinDateRange("2026-12-31", start, end)).toBe(true);
  });

  it("带首尾空格的合法日期应先归一化再比较，绝不因空格误判或绕过反转校验", () => {
    // Arrange & Act & Assert
    expect(isWithinDateRange(" 2026-12-15 ", " 2026-12-01 ", " 2026-12-31 ")).toBe(
      true,
    );
    expect(() =>
      isWithinDateRange("2026-12-15", " 2026-12-31 ", "2026-12-01"),
    ).toThrow(RangeError);
  });

  it("早于起始日或晚于结束日时，应返回 false", () => {
    // Arrange
    const start = "2026-12-01";
    const end = "2026-12-31";

    // Act & Assert
    expect(isWithinDateRange("2026-11-30", start, end)).toBe(false);
    expect(isWithinDateRange("2027-01-01", start, end)).toBe(false);
  });

  it("起始日期晚于结束日期或传入非法日历日期时，应抛出 RangeError", () => {
    // Arrange
    const reversedStart = "2026-12-31";
    const reversedEnd = "2026-12-01";

    // Act & Assert
    expect(() =>
      isWithinDateRange("2026-12-15", reversedStart, reversedEnd),
    ).toThrow(RangeError);
    expect(() =>
      isWithinDateRange("2026-02-30", "2026-02-01", "2026-03-01"),
    ).toThrow(RangeError);
  });
});
