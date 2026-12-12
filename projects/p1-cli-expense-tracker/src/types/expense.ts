// 1. 字面量联合类型：仅 type 可表达联合白名单，interface 无法定义联合类型
export type TransactionKind = "expense" | "income";

export type ExpenseCategory =
  | "food"
  | "transport"
  | "housing"
  | "entertainment"
  | "study"
  | "other";

export type CurrencyCode = "CNY" | "USD";

// 所有合法分类的只读白名单数组，供按分类统计纯函数遍历使用
export const ALL_EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  "food",
  "transport",
  "housing",
  "entertainment",
  "study",
  "other",
];

// Record<ExpenseCategory, string> 强制覆盖全部 6 个分类，未来新增分类漏写标签会直接触发 TS2741
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  food: "餐饮美食",
  transport: "交通出行",
  housing: "居住水电",
  entertainment: "休闲娱乐",
  study: "学习成长",
  other: "其他收支",
};

// 2. 对象契约优先用 interface + readonly：通过 extends 组合出不可变完整账单
export interface RecordMeta {
  readonly id: string;
  readonly createdAt: string;
}

export interface ExpensePayload {
  readonly kind: TransactionKind;
  readonly category: ExpenseCategory;
  // 企业级财务习惯：用正整数“分”存金额（例如 3850 代表 38.50 元），避免小数二进制精度误差
  readonly amountCents: number;
  readonly currency: CurrencyCode;
  readonly note: string;
}

// 接口多重继承：完整账单同时具备 RecordMeta 与 ExpensePayload 的全部只读字段
export interface ExpenseRecord extends RecordMeta, ExpensePayload {}

// 查询筛选条件契约：用 Partial + Pick 从 ExpensePayload 自动派生，消除重复声明且自动同步字段类型
export interface ExpenseFilter
  extends Partial<Pick<ExpensePayload, "kind" | "category" | "currency">> {
  readonly keyword?: string;
}

// 按分类统计的只读聚合结果契约
export interface CategorySummary {
  readonly category: ExpenseCategory;
  readonly count: number;
  readonly totalCents: number;
}

// 单币种收支结余汇总契约
export interface CurrencyTotals {
  readonly currency: CurrencyCode;
  readonly totalIncomeCents: number;
  readonly totalExpenseCents: number;
  readonly netBalanceCents: number;
}

// 3. 面对来自外部的未知原始备注，一律先用 unknown 接住，经 typeof 收窄后再安全使用
export function normalizeRawNote(rawNote: unknown): string {
  if (typeof rawNote === "string") {
    const trimmed = rawNote.trim();
    if (trimmed !== "") {
      return trimmed;
    }
  }
  return "（无备注）";
}

// 4. 根据币种字面量联合格式化金额展示（支持正负结余）
export function formatAmount(amountCents: number, currency: CurrencyCode): string {
  const majorUnits = (Math.abs(amountCents) / 100).toFixed(2);
  let symbol = "$";
  if (currency === "CNY") {
    symbol = "¥";
  }
  if (amountCents < 0) {
    return `-${symbol}${majorUnits}`;
  }
  return `${symbol}${majorUnits}`;
}
