import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "../types/expense.js";
import { ALL_EXPENSE_CATEGORIES, normalizeRawNote } from "../types/expense.js";

/**
 * 按编号查找单条账单记录（只读遍历，找不到时返回 undefined）
 */
export function findExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): ExpenseRecord | undefined {
  return records.find((record) => record.id === id);
}

/**
 * 不可变新增账单纯函数：校验入参合法性后返回全新数组，绝不修改传入的 records
 */
export function addExpense(
  records: readonly ExpenseRecord[],
  payload: ExpensePayload,
  meta: RecordMeta,
): readonly ExpenseRecord[] {
  const trimmedId = meta.id.trim();
  const trimmedDate = meta.createdAt.trim();

  if (trimmedId === "") {
    throw new Error("账单编号（id）不能为空");
  }
  if (trimmedDate === "") {
    throw new Error("记账日期（createdAt）不能为空");
  }
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) {
    throw new Error(
      `金额（amountCents）必须为正整数“分”，当前收到：${payload.amountCents}`,
    );
  }
  if (findExpenseById(records, trimmedId) !== undefined) {
    throw new Error(`账单编号重复，已存在 id=${trimmedId}`);
  }

  const nextRecord: ExpenseRecord = {
    id: trimmedId,
    createdAt: trimmedDate,
    kind: payload.kind,
    category: payload.category,
    amountCents: payload.amountCents,
    currency: payload.currency,
    note: normalizeRawNote(payload.note),
  };

  return [...records, nextRecord];
}

/**
 * 不可变删除账单纯函数：使用 filter 返回剔除目标 id 后的新数组
 */
export function removeExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): readonly ExpenseRecord[] {
  return records.filter((record) => record.id !== id);
}

/**
 * 按可选多条件筛选账单（默认参数 filter = {}，不传筛选条件时返回全部浅副本）
 */
export function queryExpenses(
  records: readonly ExpenseRecord[],
  filter: ExpenseFilter = {},
): readonly ExpenseRecord[] {
  let normalizedKeyword = "";
  if (filter.keyword !== undefined) {
    normalizedKeyword = filter.keyword.trim().toLowerCase();
  }

  return records.filter((record) => {
    if (filter.kind !== undefined && record.kind !== filter.kind) {
      return false;
    }
    if (filter.category !== undefined && record.category !== filter.category) {
      return false;
    }
    if (filter.currency !== undefined && record.currency !== filter.currency) {
      return false;
    }
    if (
      normalizedKeyword !== "" &&
      !record.note.toLowerCase().includes(normalizedKeyword)
    ) {
      return false;
    }
    return true;
  });
}

/**
 * 按分类汇总指定币种与收支方向的金额，并按总金额从高到低返回新数组
 */
export function summarizeByCategory(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
  kind: TransactionKind = "expense",
): readonly CategorySummary[] {
  const matchedRecords = records.filter(
    (record) => record.currency === currency && record.kind === kind,
  );

  return ALL_EXPENSE_CATEGORIES.map((category): CategorySummary => {
    const categoryRecords = matchedRecords.filter(
      (record) => record.category === category,
    );
    const totalCents = categoryRecords.reduce(
      (sum, record) => sum + record.amountCents,
      0,
    );
    return {
      category,
      count: categoryRecords.length,
      totalCents,
    };
  })
    .filter((summary) => summary.count > 0)
    .toSorted((a, b) => b.totalCents - a.totalCents);
}

/**
 * 计算指定币种的总收入、总支出与净结余
 */
export function calculateTotals(
  records: readonly ExpenseRecord[],
  currency: CurrencyCode,
): CurrencyTotals {
  const currencyRecords = records.filter((record) => record.currency === currency);

  const totalIncomeCents = currencyRecords
    .filter((record) => record.kind === "income")
    .reduce((sum, record) => sum + record.amountCents, 0);

  const totalExpenseCents = currencyRecords
    .filter((record) => record.kind === "expense")
    .reduce((sum, record) => sum + record.amountCents, 0);

  return {
    currency,
    totalIncomeCents,
    totalExpenseCents,
    netBalanceCents: totalIncomeCents - totalExpenseCents,
  };
}
