// 仅导入编译期类型蓝图时，严格模式（verbatimModuleSyntax）要求显式写作 import type
import type { ExpenseRecord } from "./types/expense.js";
// 导入运行时需要真实执行的函数，相对路径在 NodeNext 模式下以编译目标 .js 后缀书写
import { formatAmount, normalizeRawNote } from "./types/expense.js";

// 模拟从外部命令行或文件读到的未经清洗的原始备注（类型设为 unknown，绝不写 any！）
const rawExternalNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawExternalNote2: unknown = null;
const rawExternalNote3: unknown = 404;

// 严格遵守 ExpenseRecord 契约的首批示例账单记录
const sampleRecords: ExpenseRecord[] = [
  {
    id: "REC-001",
    createdAt: "2026-12-12",
    kind: "expense",
    category: "food",
    amountCents: 3850,
    currency: "CNY",
    note: normalizeRawNote(rawExternalNote1),
  },
  {
    id: "REC-002",
    createdAt: "2026-12-12",
    kind: "expense",
    category: "study",
    amountCents: 1990,
    currency: "USD",
    note: normalizeRawNote(rawExternalNote2),
  },
  {
    id: "REC-003",
    createdAt: "2026-12-12",
    kind: "income",
    category: "other",
    amountCents: 50000,
    currency: "CNY",
    note: normalizeRawNote(rawExternalNote3),
  },
];

function printExpensePreview(records: ExpenseRecord[]): void {
  console.log("=== P1 CLI 个人记账与预算分析引擎（L05 基础类型骨架预览） ===");
  for (const record of records) {
    let sign = "-";
    if (record.kind === "income") {
      sign = "+";
    }
    const formattedMoney = formatAmount(record.amountCents, record.currency);
    console.log(
      `[${record.id}] ${record.createdAt} | ${record.kind} | ${record.category} | ${sign}${formattedMoney} | 备注：${record.note}`,
    );
  }
  console.log(`共加载 ${records.length} 条已通过严格类型校验的账单记录。`);
}

printExpensePreview(sampleRecords);
