import type { CurrencyCode, CurrencyTotals, ExpenseRecord } from "../types/expense.js";
import type {
  FrozenLedgerReport,
  MetricHighlight,
  NumericMetricKey,
} from "../types/report.js";
import { METRIC_LABELS, REPORT_METRIC_KEYS } from "../types/report.js";
import { calculateTotals, summarizeByCategory } from "./expense-ledger.js";

/**
 * 基于派生白名单 NumericMetricKey 安全读取任意金额指标（传入 "currency" 等非数字键直接编译报错）
 */
export function pickNumericMetric(
  totals: CurrencyTotals,
  key: NumericMetricKey,
): number {
  return totals[key];
}

/**
 * 为指定币种生成深层只读的记账分析报表快照（零副作用纯函数）
 */
export function buildLedgerReport(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): FrozenLedgerReport {
  const currencyRecords = records.filter((record) => record.currency === currency);
  const totals = calculateTotals(currencyRecords, currency);
  const categoryBreakdown = summarizeByCategory(currencyRecords, currency, "expense");
  const topExpenseCategory = categoryBreakdown[0];

  const metricHighlights: readonly MetricHighlight[] = REPORT_METRIC_KEYS.map(
    (key): MetricHighlight => ({
      key,
      label: METRIC_LABELS[key],
      amountCents: pickNumericMetric(totals, key),
    }),
  );

  return {
    currency,
    recordCount: currencyRecords.length,
    totals,
    topExpenseCategory,
    categoryBreakdown,
    metricHighlights,
  };
}
