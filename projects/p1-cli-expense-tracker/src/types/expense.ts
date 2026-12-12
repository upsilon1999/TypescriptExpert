// 1. 字面量联合类型：把所有合法的记账枚举值收紧成精确白名单集合
export type TransactionKind = "expense" | "income";

export type ExpenseCategory =
  | "food"
  | "transport"
  | "housing"
  | "entertainment"
  | "study"
  | "other";

export type CurrencyCode = "CNY" | "USD";

// 2. 元信息与业务字段拆分，再用交叉类型（&）组合成完整记账记录契约
export type RecordMeta = {
  id: string;
  createdAt: string;
};

export type ExpensePayload = {
  kind: TransactionKind;
  category: ExpenseCategory;
  // 企业级财务习惯：用整数“分”存金额（例如 3850 代表 38.50 元），避免小数二进制计算精度误差
  amountCents: number;
  currency: CurrencyCode;
  note: string;
};

// 交叉类型：一条合法的完整账单，必须同时满足 RecordMeta 和 ExpensePayload 的全部字段要求
export type ExpenseRecord = RecordMeta & ExpensePayload;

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

// 4. 根据币种字面量联合格式化金额展示
export function formatAmount(amountCents: number, currency: CurrencyCode): string {
  const majorUnits = (amountCents / 100).toFixed(2);
  if (currency === "CNY") {
    return `¥${majorUnits}`;
  }
  return `$${majorUnits}`;
}
