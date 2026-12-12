import type { ExpenseRecord } from "./types/expense.js";
import { formatAmount, normalizeRawNote } from "./types/expense.js";
import {
  addExpense,
  calculateTotals,
  findExpenseById,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./services/expense-ledger.js";

function printRecords(title: string, records: readonly ExpenseRecord[]): void {
  console.log(title);
  for (const record of records) {
    let sign = "-";
    if (record.kind === "income") {
      sign = "+";
    }
    const formattedMoney = formatAmount(record.amountCents, record.currency);
    console.log(
      `  [${record.id}] ${record.createdAt} | ${record.kind} | ${record.category} | ${sign}${formattedMoney} | 备注：${record.note}`,
    );
  }
  console.log(`  小计：共 ${records.length} 条记录`);
}

// 1. 构建初始不可变账本快照（空数组起步，通过纯函数逐步追加）
const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawNote2: unknown = null;

let ledgerV1: readonly ExpenseRecord[] = [];
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "expense",
    category: "food",
    amountCents: 3850,
    currency: "CNY",
    note: normalizeRawNote(rawNote1),
  },
  { id: "REC-001", createdAt: "2026-12-12" },
);
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "expense",
    category: "study",
    amountCents: 1990,
    currency: "USD",
    note: normalizeRawNote(rawNote2),
  },
  { id: "REC-002", createdAt: "2026-12-12" },
);
ledgerV1 = addExpense(
  ledgerV1,
  {
    kind: "income",
    category: "other",
    amountCents: 50000,
    currency: "CNY",
    note: "周末技术分享稿费",
  },
  { id: "REC-003", createdAt: "2026-12-12" },
);

// 2. 基于 ledgerV1 不可变新增两笔人民币支出，得到 ledgerV2（验证 ledgerV1 未被修改）
const ledgerV2 = addExpense(
  addExpense(
    ledgerV1,
    {
      kind: "expense",
      category: "food",
      amountCents: 6150,
      currency: "CNY",
      note: "晚间牛肉面聚餐",
    },
    { id: "REC-004", createdAt: "2026-12-12" },
  ),
  {
    kind: "expense",
    category: "transport",
    amountCents: 2400,
    currency: "CNY",
    note: "地铁通勤充值",
  },
  { id: "REC-005", createdAt: "2026-12-12" },
);

console.log("=== P1 CLI 个人记账与预算分析引擎（L06 不可变纯函数核心服务） ===");
console.log(`快照验证：ledgerV1 条数=${ledgerV1.length}，ledgerV2 条数=${ledgerV2.length}（旧快照完好无损）`);

// 3. 查询与筛选演示（省略未使用的可选筛选键，完全符合 exactOptionalPropertyTypes）
const cnyFoodExpenses = queryExpenses(ledgerV2, {
  kind: "expense",
  category: "food",
  currency: "CNY",
});
printRecords("\n--- 筛选结果：人民币（CNY）餐饮支出 ---", cnyFoodExpenses);

const foundRecord = findExpenseById(ledgerV2, "REC-004");
if (foundRecord !== undefined) {
  console.log(
    `单条精确查找 REC-004：${foundRecord.note}（${formatAmount(foundRecord.amountCents, foundRecord.currency)}）`,
  );
}

// 4. 不可变删除演示：删除 REC-005 得到 ledgerV3，验证 ledgerV2 仍保持 5 条
const ledgerV3 = removeExpenseById(ledgerV2, "REC-005");
console.log(
  `\n删除验证：删除 REC-005 后 ledgerV3 条数=${ledgerV3.length}，而原 ledgerV2 仍为 ${ledgerV2.length} 条`,
);

// 5. 按分类统计与币种收支结余汇总（使用 ledgerV2 全部 5 条记录）
console.log("\n--- 人民币（CNY）支出按分类降序统计 ---");
const cnySummaries = summarizeByCategory(ledgerV2, "CNY");
for (const item of cnySummaries) {
  console.log(
    `  分类 ${item.category} | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, "CNY")}`,
  );
}

const cnyTotals = calculateTotals(ledgerV2, "CNY");
console.log(
  `人民币收支总览：收入 ${formatAmount(cnyTotals.totalIncomeCents, "CNY")} | 支出 ${formatAmount(cnyTotals.totalExpenseCents, "CNY")} | 净结余 ${formatAmount(cnyTotals.netBalanceCents, "CNY")}`,
);

// 6. 运行时非法金额校验演示（负数将被 addExpense 主动拦截）
console.log("\n--- 运行时入参守卫验证 ---");
try {
  addExpense(
    ledgerV2,
    {
      kind: "expense",
      category: "other",
      amountCents: -500,
      currency: "CNY",
      note: "测试负数金额",
    },
    { id: "REC-BAD", createdAt: "2026-12-12" },
  );
} catch (error) {
  if (error instanceof Error) {
    console.log("成功拦截非法入参:", error.message);
  }
}
