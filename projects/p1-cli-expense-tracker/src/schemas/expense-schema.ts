import { z } from "zod";
import type { ExpenseRecord } from "../types/expense.js";

export const TransactionKindSchema = z.enum(["expense", "income"], {
  errorMap: () => ({ message: "收支方向必须是 expense 或 income" }),
});

export const ExpenseCategorySchema = z.enum(
  ["food", "transport", "housing", "entertainment", "study", "other"],
  {
    errorMap: () => ({
      message: "分类必须是 food / transport / housing / entertainment / study / other 之一",
    }),
  },
);

export const CurrencyCodeSchema = z.enum(["CNY", "USD"], {
  errorMap: () => ({ message: "币种必须是 CNY 或 USD" }),
});

export const ExpenseRecordSchema = z
  .object({
    id: z.string().trim().min(1, "账单编号（id）不能为空"),
    createdAt: z.string().trim().min(1, "记账日期（createdAt）不能为空"),
    kind: TransactionKindSchema,
    category: ExpenseCategorySchema,
    amountCents: z
      .number({ invalid_type_error: "金额（amountCents）必须为数字" })
      .int("金额（amountCents）必须为整数“分”")
      .positive("金额（amountCents）必须大于 0"),
    currency: CurrencyCodeSchema,
    note: z.string(),
  })
  .readonly();

export const LedgerFileSchema = z
  .object({
    version: z.literal(1),
    records: z.array(ExpenseRecordSchema).readonly(),
  })
  .superRefine((file, ctx) => {
    // 使用内置去重集合 Set 在启动加载时拦截被手动改坏的重复账单编号
    const seenIds = new Set<string>();
    file.records.forEach((record, index) => {
      if (seenIds.has(record.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["records", index, "id"],
          message: `检测到重复账单编号：${record.id}`,
        });
      } else {
        seenIds.add(record.id);
      }
    });
  })
  .readonly();

// 从运行时 Schema 自动推导静态类型（单一真相源）
export type ParsedExpenseRecord = z.infer<typeof ExpenseRecordSchema>;
export type LedgerFileData = z.infer<typeof LedgerFileSchema>;

// 编译期双向契约锁：若未来修改 ExpenseRecord 却忘改 Schema（或反之），tsc 会立刻报错
type AssertAssignable<TActual extends TExpected, TExpected> = TActual;
export type _VerifySchemaToDomain = AssertAssignable<
  ParsedExpenseRecord,
  ExpenseRecord
>;
export type _VerifyDomainToSchema = AssertAssignable<
  ExpenseRecord,
  ParsedExpenseRecord
>;
