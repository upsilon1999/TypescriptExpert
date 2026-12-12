import type {
  CategorySummary,
  CurrencyCode,
  CurrencyTotals,
  ExpenseCategory,
  ExpenseFilter,
  ExpensePayload,
  ExpenseRecord,
  RecordMeta,
  TransactionKind,
} from "../types/expense.js";
import { ALL_EXPENSE_CATEGORIES, normalizeRawNote } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";
import type {
  PageResult,
  PaginationError,
  PaginationOptions,
} from "../utils/collection.js";
import { filterItems, groupBy, paginateItems } from "../utils/collection.js";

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
 * 不可变新增账单纯函数：校验入参后返回显式 Result，绝不隐式抛异常或修改原数组
 */
export function addExpense(
  records: readonly ExpenseRecord[],
  payload: ExpensePayload,
  meta: RecordMeta,
): Result<readonly ExpenseRecord[], LedgerError> {
  const trimmedId = meta.id.trim();
  const trimmedDate = meta.createdAt.trim();

  if (trimmedId === "") {
    return { ok: false, error: { code: "EMPTY_ID" } };
  }
  if (trimmedDate === "") {
    return { ok: false, error: { code: "EMPTY_DATE" } };
  }
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_AMOUNT", received: payload.amountCents },
    };
  }
  if (findExpenseById(records, trimmedId) !== undefined) {
    return {
      ok: false,
      error: { code: "DUPLICATE_ID", id: trimmedId },
    };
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

  return { ok: true, value: [...records, nextRecord] };
}

/**
 * 不可变删除账单纯函数：目标 id 不存在时显式返回 RECORD_NOT_FOUND 错误
 */
export function removeExpenseById(
  records: readonly ExpenseRecord[],
  id: string,
): Result<readonly ExpenseRecord[], LedgerError> {
  const trimmedId = id.trim();
  if (trimmedId === "") {
    return { ok: false, error: { code: "EMPTY_ID" } };
  }
  if (findExpenseById(records, trimmedId) === undefined) {
    return {
      ok: false,
      error: { code: "RECORD_NOT_FOUND", id: trimmedId },
    };
  }
  return {
    ok: true,
    value: records.filter((record) => record.id !== trimmedId),
  };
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

  return filterItems(records, (record) => {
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
 * 先按可选筛选条件过滤账单，再交给通用泛型分页函数切片返回
 */
export function paginateExpenses(
  records: readonly ExpenseRecord[],
  options: PaginationOptions,
  filter: ExpenseFilter = {},
): Result<PageResult<ExpenseRecord>, PaginationError> {
  const matched = queryExpenses(records, filter);
  return paginateItems(matched, options);
}

/**
 * 复用通用泛型 groupBy 将账单按分类归组为只读分组字典
 */
export function groupExpensesByCategory(
  records: readonly ExpenseRecord[],
  filter: ExpenseFilter = {},
): Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>> {
  const matched = queryExpenses(records, filter);
  return groupBy(matched, (record) => record.category);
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
