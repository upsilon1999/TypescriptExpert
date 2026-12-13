import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CliCommand, CommandSuccessByType } from "./types/command.js";
import type { ExpenseRecord } from "./types/expense.js";
import {
  ALL_EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  formatAmount,
  normalizeRawNote,
} from "./types/expense.js";
import { assertNever, formatLedgerError } from "./types/result.js";
import type { ExtractErrValue, ExtractOkValue } from "./types/type-utils.js";
import { executeCommand } from "./services/command-dispatcher.js";
import {
  formatStorageError,
  loadLedgerFromFile,
  saveLedgerToFile,
} from "./services/ledger-storage.js";

// 从 executeCommand 返回值自动派生成功与失败类型（单一真相源，无需重复手写签名）
type DispatchedSuccess = ExtractOkValue<ReturnType<typeof executeCommand>>;
type DispatchedError = ExtractErrValue<ReturnType<typeof executeCommand>>;
type ReportCommandOutput = CommandSuccessByType<"report">;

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

function renderReport(output: ReportCommandOutput): void {
  const report = output.report;
  const highlightsText = report.metricHighlights
    .map((item) => `${item.label} ${formatAmount(item.amountCents, report.currency)}`)
    .join(" | ");
  console.log(
    `  [${report.currency} 深层只读分析报表] 有效记录 ${report.recordCount} 条 | ${highlightsText}`,
  );
  if (report.topExpenseCategory !== undefined) {
    const top = report.topExpenseCategory;
    console.log(
      `    最大支出分类：${EXPENSE_CATEGORY_LABELS[top.category]}（${top.category}）${formatAmount(top.totalCents, report.currency)}（共 ${top.count} 笔）`,
    );
  } else {
    console.log("    最大支出分类：暂无支出记录");
  }
}

function printDispatchedError(error: DispatchedError): void {
  console.log(`  [拦截:${error.code}] ${formatLedgerError(error)}`);
}

function renderSuccess(output: DispatchedSuccess): void {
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
          `    分类 ${EXPENSE_CATEGORY_LABELS[item.category]}（${item.category}） | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, output.currency)}`,
        );
      }
      break;
    case "totals":
      console.log(
        `  [${output.totals.currency} 收支总览] 收入 ${formatAmount(output.totals.totalIncomeCents, output.totals.currency)} | 支出 ${formatAmount(output.totals.totalExpenseCents, output.totals.currency)} | 净结余 ${formatAmount(output.totals.netBalanceCents, output.totals.currency)}`,
      );
      break;
    case "paginate":
      console.log(
        `  [分页浏览] 第 ${output.page.page}/${output.page.totalPages} 页（每页 ${output.page.pageSize} 条，共 ${output.page.totalItems} 条 | 上一页:${output.page.hasPrev} | 下一页:${output.page.hasNext}）`,
      );
      printRecords(output.page.items);
      break;
    case "group":
      console.log("  [按分类泛型分组结果]");
      for (const category of ALL_EXPENSE_CATEGORIES) {
        const items = output.groups[category];
        if (items !== undefined && items.length > 0) {
          const ids = items.map((record) => record.id).join(", ");
          console.log(
            `    ${EXPENSE_CATEGORY_LABELS[category]}（${category}）：${items.length} 条 [${ids}]`,
          );
        }
      }
      break;
    case "report":
      renderReport(output);
      break;
    default:
      assertNever(output, "renderSuccess");
  }
}

const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
const rawNote2: unknown = null;

// 按顺序构造一组强类型 CLI 命令（含合法业务流与 4 条刻意构造的非法边界命令）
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
  // 合法分页命令（此时账本剩余 4 条，每页 2 条共 2 页；第 3 页用于验证越界空页边界）
  { type: "paginate", pagination: { page: 1, pageSize: 2 } },
  { type: "paginate", pagination: { page: 2, pageSize: 2 } },
  { type: "paginate", pagination: { page: 3, pageSize: 2 } },
  // 合法按分类泛型分组与深层只读报表命令
  { type: "group" },
  { type: "report", currency: "CNY" },
  { type: "report", currency: "USD" },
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
  // 边界测试 4：非法分页页码（page 必须为正整数）
  { type: "paginate", pagination: { page: 0, pageSize: 2 } },
];

async function main(): Promise<void> {
  console.log("=== P1 CLI 个人记账与预算分析引擎（L10 异步持久化与 Zod 启动校验升级） ===");

  // 使用项目根目录下的 tmp/（已在 .gitignore 忽略）存放演练 JSON，保证重复运行结果 100% 确定
  const tmpDir = join(import.meta.dirname, "..", "tmp");
  const ledgerFilePath = join(tmpDir, "ledger.json");
  const brokenSyntaxPath = join(tmpDir, "broken-syntax.json");
  const dirtyDataPath = join(tmpDir, "dirty-data.json");
  const duplicateIdPath = join(tmpDir, "duplicate-id.json");

  // 每次演示先清理旧的演练 ledger.json，确保首次冷启动场景可重复验证
  await rm(ledgerFilePath, { force: true });

  // 阶段 1：冷启动加载（文件尚不存在，安全识别 ENOENT 并初始化为空账本）
  const initialLoad = await loadLedgerFromFile(ledgerFilePath);
  if (!initialLoad.ok) {
    console.log(`  [存储拦截:${initialLoad.error.code}] ${formatStorageError(initialLoad.error)}`);
    return;
  }
  let currentLedger: readonly ExpenseRecord[] = initialLoad.value;
  console.log(
    `[阶段 1 · 冷启动加载] tmp/ledger.json 尚不存在（ENOENT），安全初始化空账本：${currentLedger.length} 条记录`,
  );

  // 阶段 2：顺序执行强类型命令队列并原子落盘
  console.log("\n[阶段 2 · 命令分发与原子持久化]");
  for (const command of commandQueue) {
    const result = executeCommand(currentLedger, command);
    if (!result.ok) {
      printDispatchedError(result.error);
      continue;
    }

    if (result.value.type === "add" || result.value.type === "remove") {
      currentLedger = result.value.records;
    }
    renderSuccess(result.value);
  }

  const saveResult = await saveLedgerToFile(ledgerFilePath, currentLedger);
  if (!saveResult.ok) {
    console.log(`  [存储拦截:${saveResult.error.code}] ${formatStorageError(saveResult.error)}`);
    return;
  }
  console.log(
    `  [持久化成功] 已通过临时文件原子写入 tmp/ledger.json，共保存 ${currentLedger.length} 条记录`,
  );

  // 阶段 3：模拟程序重启后从本地 JSON 重新加载并通过 Zod 启动校验
  console.log("\n[阶段 3 · 模拟重启重读与 Zod 启动校验]");
  const reloadResult = await loadLedgerFromFile(ledgerFilePath);
  if (!reloadResult.ok) {
    console.log(`  [存储拦截:${reloadResult.error.code}] ${formatStorageError(reloadResult.error)}`);
    return;
  }
  console.log(
    `  [启动校验通过] 从 tmp/ledger.json 恢复 ${reloadResult.value.length} 条合法账单，重算报表核验：`,
  );
  const verifyReport = executeCommand(reloadResult.value, {
    type: "report",
    currency: "CNY",
  });
  if (verifyReport.ok) {
    renderSuccess(verifyReport.value);
  }

  // 阶段 4：构造三份异常 JSON 样本（语法损坏 / 字段非法 / 跨记录重复 ID），并发检验运行时边界拦截防线
  console.log("\n[阶段 4 · 损坏 JSON 与脏数据启动防线验收]");
  await mkdir(tmpDir, { recursive: true });
  await Promise.all([
    writeFile(brokenSyntaxPath, '{"version": 1, "records": [', "utf8"),
    writeFile(
      dirtyDataPath,
      JSON.stringify(
        {
          version: 1,
          records: [
            {
              id: "REC-001",
              createdAt: "2026-12-13",
              kind: "expense",
              category: "gambling",
              amountCents: -999,
              currency: "CNY",
              note: "手滑改坏分类和负数金额",
            },
          ],
        },
        null,
        2,
      ),
      "utf8",
    ),
    writeFile(
      duplicateIdPath,
      JSON.stringify(
        {
          version: 1,
          records: [
            {
              id: "REC-001",
              createdAt: "2026-12-13",
              kind: "expense",
              category: "food",
              amountCents: 2500,
              currency: "CNY",
              note: "第一条 REC-001",
            },
            {
              id: "REC-001",
              createdAt: "2026-12-13",
              kind: "expense",
              category: "study",
              amountCents: 1800,
              currency: "CNY",
              note: "手滑粘贴产生的重复 ID 记录",
            },
          ],
        },
        null,
        2,
      ),
      "utf8",
    ),
  ]);

  const defenseChecks = await Promise.all([
    loadLedgerFromFile(brokenSyntaxPath),
    loadLedgerFromFile(dirtyDataPath),
    loadLedgerFromFile(duplicateIdPath),
  ]);

  for (const checkResult of defenseChecks) {
    if (!checkResult.ok) {
      console.log(
        `  [存储拦截:${checkResult.error.code}] ${formatStorageError(checkResult.error)}`,
      );
    }
  }

  console.log(
    `\n最终账本记录数：${reloadResult.value.length} 条（本地 JSON 持久化 + Zod 运行时防线全部就绪）`,
  );
}

await main();
