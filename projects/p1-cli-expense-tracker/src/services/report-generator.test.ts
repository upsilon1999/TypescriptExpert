import { describe, expect, it } from "vitest";
import type { CurrencyTotals, ExpenseRecord } from "../types/expense.js";
import { buildLedgerReport, pickNumericMetric } from "./report-generator.js";

describe("pickNumericMetric — 派生数值指标白名单读取", () => {
  it("应准确读取总收入、总支出与净结余三个数值指标", () => {
    // Arrange
    const totals: CurrencyTotals = {
      currency: "CNY",
      totalIncomeCents: 80000,
      totalExpenseCents: 25000,
      netBalanceCents: 55000,
    };

    // Act & Assert
    expect(pickNumericMetric(totals, "totalIncomeCents")).toBe(80000);
    expect(pickNumericMetric(totals, "totalExpenseCents")).toBe(25000);
    expect(pickNumericMetric(totals, "netBalanceCents")).toBe(55000);
  });
});

describe("buildLedgerReport — 深层只读报表与无支出币种边界", () => {
  it("含多笔支出时应选出金额最大的分类作为 topExpenseCategory 并生成三项指标高亮", () => {
    // Arrange
    const records: readonly ExpenseRecord[] = [
      {
        id: "R1",
        createdAt: "2026-12-10",
        kind: "expense",
        category: "transport",
        amountCents: 1500,
        currency: "CNY",
        note: "打车",
      },
      {
        id: "R2",
        createdAt: "2026-12-11",
        kind: "expense",
        category: "food",
        amountCents: 4200,
        currency: "CNY",
        note: "聚餐",
      },
      {
        id: "R3",
        createdAt: "2026-12-11",
        kind: "income",
        category: "other",
        amountCents: 30000,
        currency: "CNY",
        note: "兼职收入",
      },
    ];

    // Act
    const report = buildLedgerReport(records, "CNY");

    // Assert
    expect(report.currency).toBe("CNY");
    expect(report.recordCount).toBe(3);
    expect(report.topExpenseCategory).toEqual({
      category: "food",
      count: 1,
      totalCents: 4200,
    });
    expect(report.metricHighlights).toEqual([
      { key: "totalIncomeCents", label: "总收入", amountCents: 30000 },
      { key: "totalExpenseCents", label: "总支出", amountCents: 5700 },
      { key: "netBalanceCents", label: "净结余", amountCents: 24300 },
    ]);
  });

  it("目标币种仅有收入记录（无任何支出）时，topExpenseCategory 应为 undefined 且明细为空", () => {
    // Arrange
    const incomeOnlyRecords: readonly ExpenseRecord[] = [
      {
        id: "INC-1",
        createdAt: "2026-12-12",
        kind: "income",
        category: "other",
        amountCents: 100000,
        currency: "USD",
        note: "海外项目咨询费",
      },
    ];

    // Act
    const report = buildLedgerReport(incomeOnlyRecords, "USD");

    // Assert
    expect(report.recordCount).toBe(1);
    expect(report.totals).toEqual({
      currency: "USD",
      totalIncomeCents: 100000,
      totalExpenseCents: 0,
      netBalanceCents: 100000,
    });
    expect(report.topExpenseCategory).toBeUndefined();
    expect(report.categoryBreakdown).toEqual([]);
  });

  it("目标币种完全无记录时应返回全零报表且 topExpenseCategory 为 undefined", () => {
    // Arrange
    const empty: readonly ExpenseRecord[] = [];

    // Act
    const report = buildLedgerReport(empty, "CNY");

    // Assert
    expect(report.recordCount).toBe(0);
    expect(report.topExpenseCategory).toBeUndefined();
    expect(report.categoryBreakdown).toEqual([]);
    expect(report.totals.netBalanceCents).toBe(0);
  });
});
