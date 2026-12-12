import type { CliCommand, CommandSuccess } from "./types/command.js";
import type { ExpenseRecord } from "./types/expense.js";
import { formatAmount, normalizeRawNote } from "./types/expense.js";
import { assertNever, formatLedgerError } from "./types/result.js";
import { executeCommand } from "./services/command-dispatcher.js";

function printRecords(records: readonly ExpenseRecord[]): void {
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

function renderSuccess(output: CommandSuccess): void {
  switch (output.type) {
    case "add":
      console.log(`  [成功] 已新增账单 ${output.addedId}，当前共 ${output.records.length} 条记录`);
      break;
    case "remove":
      console.log(`  [成功] 已删除账单 ${output.removedId}，当前剩余 ${output.records.length} 条记录`);
      break;
    case "list":
      printRecords(output.records);
      break;
    case "summary":
      console.log(`  [${output.currency} · ${output.kind} 分类降序统计]`);
      for (const item of output.summaries) {
        console.log(
          `    分类 ${item.category} | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, output.currency)}`,
        );
      }
      break;
    case "totals":
      console.log(
        `  [${output.totals.currency} 收支总览] 收入 ${formatAmount(output.totals.totalIncomeCents, output.totals.currency)} | 支出 ${formatAmount(output.totals.totalExpenseCents, output.totals.currency)} | 净结余 ${formatAmount(output.totals.netBalanceCents, output.totals.currency)}`,
      );
      break;
    default:
      assertNever(output, "renderSuccess");
  }
}

console.log("=== P1 CLI 个人记账与预算分析引擎（L07 Result 模型与命令分发器） ===");

const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawNote2: unknown = null;

// 按顺序构造一组强类型 CLI 命令（含合法业务流与 3 条刻意构造的非法边界命令）
const commandQueue: readonly CliCommand[] = [
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 3850,
      currency: "CNY",
      note: normalizeRawNote(rawNote1),
    },
    meta: { id: "REC-001", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "study",
      amountCents: 1990,
      currency: "USD",
      note: normalizeRawNote(rawNote2),
    },
    meta: { id: "REC-002", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "income",
      category: "other",
      amountCents: 50000,
      currency: "CNY",
      note: "周末技术分享稿费",
    },
    meta: { id: "REC-003", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 6150,
      currency: "CNY",
      note: "晚间牛肉面聚餐",
    },
    meta: { id: "REC-004", createdAt: "2026-12-12" },
  },
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "transport",
      amountCents: 2400,
      currency: "CNY",
      note: "地铁通勤充值",
    },
    meta: { id: "REC-005", createdAt: "2026-12-12" },
  },
  // 合法查询、统计与汇总命令
  {
    type: "list",
    filter: { kind: "expense", category: "food", currency: "CNY" },
  },
  { type: "summary", currency: "CNY" },
  { type: "totals", currency: "CNY" },
  // 合法删除命令
  { type: "remove", id: "REC-005" },
  // 边界测试 1：非法负数金额
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "other",
      amountCents: -500,
      currency: "CNY",
      note: "测试负数金额",
    },
    meta: { id: "REC-BAD", createdAt: "2026-12-12" },
  },
  // 边界测试 2：重复账单编号
  {
    type: "add",
    payload: {
      kind: "expense",
      category: "food",
      amountCents: 1200,
      currency: "CNY",
      note: "重复编号测试",
    },
    meta: { id: "REC-001", createdAt: "2026-12-12" },
  },
  // 边界测试 3：删除不存在的账单编号
  { type: "remove", id: "REC-999" },
];

let currentLedger: readonly ExpenseRecord[] = [];

for (const command of commandQueue) {
  const result = executeCommand(currentLedger, command);
  if (!result.ok) {
    console.log(`  [拦截:${result.error.code}] ${formatLedgerError(result.error)}`);
    continue;
  }

  // 仅当新增或删除命令成功时，用返回的新快照替换当前账本引用（旧快照保持不可变）
  if (result.value.type === "add" || result.value.type === "remove") {
    currentLedger = result.value.records;
  }
  renderSuccess(result.value);
}

console.log(`\n最终账本记录数：${currentLedger.length} 条（全程零 try...catch，全部错误经 Result 收窄）`);
