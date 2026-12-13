import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CliCommand, CommandSuccessByType } from "../types/command.js";
import type { ExpenseRecord } from "../types/expense.js";
import {
  ALL_EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  formatAmount,
  normalizeRawNote,
} from "../types/expense.js";
import { assertNever, formatLedgerError } from "../types/result.js";
import type { ExtractErrValue, ExtractOkValue } from "../types/type-utils.js";
import { executeCommand } from "../services/command-dispatcher.js";
import {
  formatStorageError,
  loadLedgerFromFile,
  saveLedgerToFile,
} from "../services/ledger-storage.js";
import { formatCliParseError, parseCliArgs } from "./arg-parser.js";

// 从 executeCommand 返回值自动派生成功与失败类型（单一真相源）
type DispatchedSuccess = ExtractOkValue<ReturnType<typeof executeCommand>>;
type DispatchedError = ExtractErrValue<ReturnType<typeof executeCommand>>;
type ReportCommandOutput = CommandSuccessByType<"report">;

/**
 * 可注入的 CLI 输入输出与默认路径接口，便于 Vitest 单元测试捕获输出而不依赖真实控制台
 */
export interface CliIo {
  readonly log: (line: string) => void;
  readonly error: (line: string) => void;
  readonly defaultLedgerPath?: string;
  readonly demoTmpDir?: string;
}

const DEFAULT_CLI_IO: CliIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
};

function printRecords(records: readonly ExpenseRecord[], log: (line: string) => void): void {
  for (const record of records) {
    const sign = record.kind === "income" ? "+" : "-";
    const formattedMoney = formatAmount(record.amountCents, record.currency);
    log(
      `  [${record.id}] ${record.createdAt} | ${record.kind} | ${record.category} | ${sign}${formattedMoney} | 备注：${record.note}`,
    );
  }
  log(`  小计：共 ${records.length} 条记录`);
}

function renderReport(output: ReportCommandOutput, log: (line: string) => void): void {
  const report = output.report;
  const highlightsText = report.metricHighlights
    .map((item) => `${item.label} ${formatAmount(item.amountCents, report.currency)}`)
    .join(" | ");
  log(
    `  [${report.currency} 深层只读分析报表] 有效记录 ${report.recordCount} 条 | ${highlightsText}`,
  );
  if (report.topExpenseCategory !== undefined) {
    const top = report.topExpenseCategory;
    log(
      `    最大支出分类：${EXPENSE_CATEGORY_LABELS[top.category]}（${top.category}）${formatAmount(top.totalCents, report.currency)}（共 ${top.count} 笔）`,
    );
  } else {
    log("    最大支出分类：暂无支出记录");
  }
}

function renderDispatchedError(error: DispatchedError, writeLine: (line: string) => void): void {
  writeLine(`  [拦截:${error.code}] ${formatLedgerError(error)}`);
}

function renderSuccess(output: DispatchedSuccess, log: (line: string) => void): void {
  switch (output.type) {
    case "add":
      log(`  [成功] 已新增账单 ${output.addedId}，当前共 ${output.records.length} 条记录`);
      break;
    case "remove":
      log(`  [成功] 已删除账单 ${output.removedId}，当前剩余 ${output.records.length} 条记录`);
      break;
    case "list":
      printRecords(output.records, log);
      break;
    case "summary":
      log(`  [${output.currency} · ${output.kind} 分类降序统计]`);
      for (const item of output.summaries) {
        log(
          `    分类 ${EXPENSE_CATEGORY_LABELS[item.category]}（${item.category}） | 笔数：${item.count} | 合计：${formatAmount(item.totalCents, output.currency)}`,
        );
      }
      break;
    case "totals":
      log(
        `  [${output.totals.currency} 收支总览] 收入 ${formatAmount(output.totals.totalIncomeCents, output.totals.currency)} | 支出 ${formatAmount(output.totals.totalExpenseCents, output.totals.currency)} | 净结余 ${formatAmount(output.totals.netBalanceCents, output.totals.currency)}`,
      );
      break;
    case "paginate":
      log(
        `  [分页浏览] 第 ${output.page.page}/${output.page.totalPages} 页（每页 ${output.page.pageSize} 条，共 ${output.page.totalItems} 条 | 上一页:${output.page.hasPrev} | 下一页:${output.page.hasNext}）`,
      );
      printRecords(output.page.items, log);
      break;
    case "group":
      log("  [按分类泛型分组结果]");
      for (const category of ALL_EXPENSE_CATEGORIES) {
        const items = output.groups[category];
        if (items !== undefined && items.length > 0) {
          const ids = items.map((record) => record.id).join(", ");
          log(
            `    ${EXPENSE_CATEGORY_LABELS[category]}（${category}）：${items.length} 条 [${ids}]`,
          );
        }
      }
      break;
    case "report":
      renderReport(output, log);
      break;
    default:
      assertNever(output, "renderSuccess");
  }
}

function renderHelp(log: (line: string) => void): void {
  log("=== P1 CLI 个人记账与预算分析引擎（交互帮助） ===");
  log("用法：pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- <子命令> [选项]");
  log("");
  log("支持子命令：");
  log("  help                                             查看交互帮助");
  log("  demo                                             运行内置 4 阶段全链路演练（默认无参执行）");
  log("  add --id <ID> --date <日期> --kind <expense|income> --category <分类> --amount <正整数分> --currency <CNY|USD> [--note <备注>] [--file <路径>]");
  log("  remove --id <ID> [--file <路径>]                 删除指定编号账单并原子保存");
  log("  list [--kind ...] [--category ...] [--currency ...] [--keyword ...] [--file <路径>]");
  log("  summary --currency <CNY|USD> [--kind <expense|income>] [--file <路径>]");
  log("  totals --currency <CNY|USD> [--file <路径>]      查看指定币种总收入/总支出/净结余");
  log("  paginate --page <页码> --page-size <每页条数> [--kind ...] [--file <路径>]");
  log("  group [--kind ...] [--category ...] [--currency ...] [--file <路径>]");
  log("  report --currency <CNY|USD> [--file <路径>]      生成深层只读预算分析报表");
}

function createDemoCommandQueue(): readonly CliCommand[] {
  const rawNote1: unknown = "  中午团队聚餐麻辣烫  ";
  const rawNote2: unknown = null;
  return [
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
    {
      type: "list",
      filter: { kind: "expense", category: "food", currency: "CNY" },
    },
    { type: "summary", currency: "CNY" },
    { type: "totals", currency: "CNY" },
    { type: "remove", id: "REC-005" },
    { type: "paginate", pagination: { page: 1, pageSize: 2 } },
    { type: "paginate", pagination: { page: 2, pageSize: 2 } },
    { type: "paginate", pagination: { page: 3, pageSize: 2 } },
    { type: "group" },
    { type: "report", currency: "CNY" },
    { type: "report", currency: "USD" },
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
    { type: "remove", id: "REC-999" },
    { type: "paginate", pagination: { page: 0, pageSize: 2 } },
  ];
}

async function runBuiltInDemo(io: CliIo): Promise<number> {
  io.log("=== P1 CLI 个人记账与预算分析引擎（L11 验收完结版 · 完整演练模式） ===");

  const tmpDir = io.demoTmpDir ?? join(import.meta.dirname, "..", "..", "tmp");
  const ledgerFilePath = join(tmpDir, "ledger.json");
  const brokenSyntaxPath = join(tmpDir, "broken-syntax.json");
  const dirtyDataPath = join(tmpDir, "dirty-data.json");
  const duplicateIdPath = join(tmpDir, "duplicate-id.json");

  await rm(ledgerFilePath, { force: true });

  const initialLoad = await loadLedgerFromFile(ledgerFilePath);
  if (!initialLoad.ok) {
    io.error(`  [存储拦截:${initialLoad.error.code}] ${formatStorageError(initialLoad.error)}`);
    return 1;
  }
  let currentLedger: readonly ExpenseRecord[] = initialLoad.value;
  io.log(
    `[阶段 1 · 冷启动加载] tmp/ledger.json 尚不存在（ENOENT），安全初始化空账本：${currentLedger.length} 条记录`,
  );

  io.log("\n[阶段 2 · 命令分发与原子持久化]");
  for (const command of createDemoCommandQueue()) {
    const result = executeCommand(currentLedger, command);
    if (!result.ok) {
      renderDispatchedError(result.error, io.log);
      continue;
    }

    if (result.value.type === "add" || result.value.type === "remove") {
      currentLedger = result.value.records;
    }
    renderSuccess(result.value, io.log);
  }

  const saveResult = await saveLedgerToFile(ledgerFilePath, currentLedger);
  if (!saveResult.ok) {
    io.error(`  [存储拦截:${saveResult.error.code}] ${formatStorageError(saveResult.error)}`);
    return 1;
  }
  io.log(
    `  [持久化成功] 已通过临时文件原子写入 tmp/ledger.json，共保存 ${currentLedger.length} 条记录`,
  );

  io.log("\n[阶段 3 · 模拟重启重读与 Zod 启动校验]");
  const reloadResult = await loadLedgerFromFile(ledgerFilePath);
  if (!reloadResult.ok) {
    io.error(`  [存储拦截:${reloadResult.error.code}] ${formatStorageError(reloadResult.error)}`);
    return 1;
  }
  io.log(
    `  [启动校验通过] 从 tmp/ledger.json 恢复 ${reloadResult.value.length} 条合法账单，重算报表核验：`,
  );
  const verifyReport = executeCommand(reloadResult.value, {
    type: "report",
    currency: "CNY",
  });
  if (verifyReport.ok) {
    renderSuccess(verifyReport.value, io.log);
  }

  io.log("\n[阶段 4 · 损坏 JSON 与脏数据启动防线验收]");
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
      io.log(
        `  [存储拦截:${checkResult.error.code}] ${formatStorageError(checkResult.error)}`,
      );
    }
  }

  io.log(
    `\n最终账本记录数：${reloadResult.value.length} 条（提示：传入 -- help 可使用真实命令行交互模式）`,
  );
  return 0;
}

/**
 * 可测试的 CLI 异步运行器：
 * 解析命令行参数 -> 按需加载本地 JSON -> 分发业务命令 -> 写操作原子落盘 -> 返回标准退出码（0 / 1）。
 */
export async function runCli(
  argv: readonly string[],
  io: CliIo = DEFAULT_CLI_IO,
): Promise<number> {
  const parsed = parseCliArgs(argv);
  if (!parsed.ok) {
    io.error(`[参数错误:${parsed.error.code}] ${formatCliParseError(parsed.error)}`);
    return 1;
  }

  const targetAction = parsed.value;
  switch (targetAction.action) {
    case "help":
      renderHelp(io.log);
      return 0;
    case "demo":
      return runBuiltInDemo(io);
    case "command": {
      const ledgerPath =
        targetAction.filePath ??
        io.defaultLedgerPath ??
        join(import.meta.dirname, "..", "..", "tmp", "cli-ledger.json");

      const loadResult = await loadLedgerFromFile(ledgerPath);
      if (!loadResult.ok) {
        io.error(
          `[存储拦截:${loadResult.error.code}] ${formatStorageError(loadResult.error)}`,
        );
        return 1;
      }

      const dispatchResult = executeCommand(loadResult.value, targetAction.command);
      if (!dispatchResult.ok) {
        renderDispatchedError(dispatchResult.error, io.error);
        return 1;
      }

      if (
        dispatchResult.value.type === "add" ||
        dispatchResult.value.type === "remove"
      ) {
        const saveResult = await saveLedgerToFile(
          ledgerPath,
          dispatchResult.value.records,
        );
        if (!saveResult.ok) {
          io.error(
            `[存储拦截:${saveResult.error.code}] ${formatStorageError(saveResult.error)}`,
          );
          return 1;
        }
      }

      renderSuccess(dispatchResult.value, io.log);
      return 0;
    }
    default:
      return assertNever(targetAction, "runCli");
  }
}
