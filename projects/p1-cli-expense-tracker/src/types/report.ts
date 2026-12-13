import type { CategorySummary, CurrencyCode, CurrencyTotals } from "./expense.js";
import type { DeepReadonly, KeysOfValueType } from "./type-utils.js";

// 从 CurrencyTotals 自动派生所有数值指标键名："totalIncomeCents" | "totalExpenseCents" | "netBalanceCents"
export type NumericMetricKey = KeysOfValueType<CurrencyTotals, number>;

// 固定展示顺序的只读指标键白名单
export const REPORT_METRIC_KEYS: readonly NumericMetricKey[] = [
  "totalIncomeCents",
  "totalExpenseCents",
  "netBalanceCents",
];

// 用 Record<NumericMetricKey, string> 强制全覆盖中文标签：新增数字指标若漏写标签立刻触发 TS2741
export const METRIC_LABELS: Readonly<Record<NumericMetricKey, string>> = {
  totalIncomeCents: "总收入",
  totalExpenseCents: "总支出",
  netBalanceCents: "净结余",
};

export interface MetricHighlight {
  readonly key: NumericMetricKey;
  readonly label: string;
  readonly amountCents: number;
}

export interface LedgerReportData {
  readonly currency: CurrencyCode;
  readonly recordCount: number;
  readonly totals: CurrencyTotals;
  readonly topExpenseCategory: CategorySummary | undefined;
  readonly categoryBreakdown: readonly CategorySummary[];
  readonly metricHighlights: readonly MetricHighlight[];
}

// 对外暴露深层只读报表快照，连嵌套的 totals 与 categoryBreakdown 元素都受编译期保护
export type FrozenLedgerReport = DeepReadonly<LedgerReportData>;
