import { describe, expect, it } from "vitest";
import type { ExpenseRecord } from "../types/expense.js";
import {
  addExpense,
  calculateTotals,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./expense-ledger.js";

function createSampleRecords(): readonly ExpenseRecord[] {
  return [
    {
      id: "REC-001",
      createdAt: "2026-12-10",
      kind: "expense",
      category: "food",
      amountCents: 3850,
      currency: "CNY",
      note: "团队午餐 Coffee",
    },
    {
      id: "REC-002",
      createdAt: "2026-12-11",
      kind: "expense",
      category: "food",
      amountCents: 6150,
      currency: "CNY",
      note: "晚餐火锅",
    },
    {
      id: "REC-003",
      createdAt: "2026-12-11",
      kind: "expense",
      category: "transport",
      amountCents: 2400,
      currency: "CNY",
      note: "地铁充值",
    },
    {
      id: "REC-004",
      createdAt: "2026-12-12",
      kind: "income",
      category: "other",
      amountCents: 50000,
      currency: "CNY",
      note: "技术分享稿费",
    },
    {
      id: "REC-005",
      createdAt: "2026-12-12",
      kind: "expense",
      category: "study",
      amountCents: 1990,
      currency: "USD",
      note: "英文技术书籍",
    },
  ];
}

describe("addExpense — 不可变新增与全部业务校验边界", () => {
  it("应裁剪首尾空白、返回含新记录的新数组且不修改原数组", () => {
    // Arrange
    const original = createSampleRecords();
    const originalLength = original.length;

    // Act
    const result = addExpense(
      original,
      {
        kind: "expense",
        category: "study",
        amountCents: 9900,
        currency: "CNY",
        note: "   ",
      },
      { id: "  REC-006  ", createdAt: "  2026-12-13  " },
    );

    // Assert
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(originalLength + 1);
      expect(result.value[result.value.length - 1]).toEqual({
        id: "REC-006",
        createdAt: "2026-12-13",
        kind: "expense",
        category: "study",
        amountCents: 9900,
        currency: "CNY",
        note: "（无备注）",
      });
    }
    expect(original).toHaveLength(originalLength);
  });

  it("遇到空编号、空日期、非正整数金额或重复编号时应返回对应 LedgerError", () => {
    // Arrange
    const records = createSampleRecords();

    // Act & Assert
    expect(
      addExpense(
        records,
        { kind: "expense", category: "food", amountCents: 100, currency: "CNY", note: "" },
        { id: "   ", createdAt: "2026-12-13" },
      ),
    ).toEqual({ ok: false, error: { code: "EMPTY_ID" } });

    expect(
      addExpense(
        records,
        { kind: "expense", category: "food", amountCents: 100, currency: "CNY", note: "" },
        { id: "REC-NEW", createdAt: "  " },
      ),
    ).toEqual({ ok: false, error: { code: "EMPTY_DATE" } });

    expect(
      addExpense(
        records,
        { kind: "expense", category: "food", amountCents: 0, currency: "CNY", note: "" },
        { id: "REC-NEW", createdAt: "2026-12-13" },
      ),
    ).toEqual({ ok: false, error: { code: "INVALID_AMOUNT", received: 0 } });

    expect(
      addExpense(
        records,
        { kind: "expense", category: "food", amountCents: 12.5, currency: "CNY", note: "" },
        { id: "REC-NEW", createdAt: "2026-12-13" },
      ),
    ).toEqual({ ok: false, error: { code: "INVALID_AMOUNT", received: 12.5 } });

    expect(
      addExpense(
        records,
        { kind: "expense", category: "food", amountCents: 500, currency: "CNY", note: "" },
        { id: "REC-001", createdAt: "2026-12-13" },
      ),
    ).toEqual({ ok: false, error: { code: "DUPLICATE_ID", id: "REC-001" } });
  });
});

describe("removeExpenseById — 不可变删除", () => {
  it("删除存在记录时不修改原数组，删除空或不存在 ID 时返回结构化错误", () => {
    // Arrange
    const original = createSampleRecords();

    // Act
    const removed = removeExpenseById(original, " REC-003 ");
    const emptyErr = removeExpenseById(original, "   ");
    const notFoundErr = removeExpenseById(original, "REC-999");

    // Assert
    expect(removed.ok).toBe(true);
    if (removed.ok) {
      expect(removed.value.map((r) => r.id)).toEqual([
        "REC-001",
        "REC-002",
        "REC-004",
        "REC-005",
      ]);
    }
    expect(original).toHaveLength(5);
    expect(emptyErr).toEqual({ ok: false, error: { code: "EMPTY_ID" } });
    expect(notFoundErr).toEqual({
      ok: false,
      error: { code: "RECORD_NOT_FOUND", id: "REC-999" },
    });
  });
});

describe("queryExpenses / summarizeByCategory / calculateTotals — 筛选与统计", () => {
  it("queryExpenses 应支持多条件组合与大小写无关关键词搜索", () => {
    // Arrange
    const records = createSampleRecords();

    // Act
    const matched = queryExpenses(records, {
      kind: "expense",
      category: "food",
      currency: "CNY",
      keyword: "  coffee ",
    });

    // Assert
    expect(matched.map((r) => r.id)).toEqual(["REC-001"]);
  });

  it("summarizeByCategory 应按总金额降序排列、跳过 0 笔分类并严格隔离币种", () => {
    // Arrange
    const records = createSampleRecords();

    // Act
    const cnySummary = summarizeByCategory(records, "CNY", "expense");
    const usdSummary = summarizeByCategory(records, "USD", "expense");

    // Assert
    expect(cnySummary).toEqual([
      { category: "food", count: 2, totalCents: 10000 },
      { category: "transport", count: 1, totalCents: 2400 },
    ]);
    expect(usdSummary).toEqual([
      { category: "study", count: 1, totalCents: 1990 },
    ]);
  });

  it("calculateTotals 应准确计算正/负净结余与空币种全零汇总", () => {
    // Arrange
    const records = createSampleRecords();

    // Act
    const cnyTotals = calculateTotals(records, "CNY");
    const usdTotals = calculateTotals(records, "USD");
    const emptyTotals = calculateTotals([], "CNY");

    // Assert
    expect(cnyTotals).toEqual({
      currency: "CNY",
      totalIncomeCents: 50000,
      totalExpenseCents: 12400,
      netBalanceCents: 37600,
    });
    expect(usdTotals).toEqual({
      currency: "USD",
      totalIncomeCents: 0,
      totalExpenseCents: 1990,
      netBalanceCents: -1990,
    });
    expect(emptyTotals).toEqual({
      currency: "CNY",
      totalIncomeCents: 0,
      totalExpenseCents: 0,
      netBalanceCents: 0,
    });
  });
});
