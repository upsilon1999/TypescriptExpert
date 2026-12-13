import type { CliCommand, CommandSuccess } from "../types/command.js";
import type { ExpenseRecord } from "../types/expense.js";
import type { LedgerError, Result } from "../types/result.js";
import { assertNever } from "../types/result.js";
import {
  addExpense,
  calculateTotals,
  groupExpensesByCategory,
  paginateExpenses,
  queryExpenses,
  removeExpenseById,
  summarizeByCategory,
} from "./expense-ledger.js";
import { buildLedgerReport } from "./report-generator.js";

/**
 * CLI 命令统一分发纯函数：
 * 依据 command.type 可辨识联合路由到对应业务函数，并用 assertNever 保证编译期零遗漏。
 */
export function executeCommand(
  records: readonly ExpenseRecord[],
  command: CliCommand,
): Result<CommandSuccess, LedgerError> {
  switch (command.type) {
    case "add": {
      const addResult = addExpense(records, command.payload, command.meta);
      if (!addResult.ok) {
        return addResult;
      }
      return {
        ok: true,
        value: {
          type: "add",
          records: addResult.value,
          addedId: command.meta.id.trim(),
        },
      };
    }
    case "remove": {
      const removeResult = removeExpenseById(records, command.id);
      if (!removeResult.ok) {
        return removeResult;
      }
      return {
        ok: true,
        value: {
          type: "remove",
          records: removeResult.value,
          removedId: command.id.trim(),
        },
      };
    }
    case "list": {
      const matched = queryExpenses(records, command.filter);
      return {
        ok: true,
        value: {
          type: "list",
          records: matched,
        },
      };
    }
    case "summary": {
      const targetKind = command.kind ?? "expense";
      const summaries = summarizeByCategory(records, command.currency, targetKind);
      return {
        ok: true,
        value: {
          type: "summary",
          currency: command.currency,
          kind: targetKind,
          summaries,
        },
      };
    }
    case "totals": {
      const totals = calculateTotals(records, command.currency);
      return {
        ok: true,
        value: {
          type: "totals",
          totals,
        },
      };
    }
    case "paginate": {
      const pageResult = paginateExpenses(
        records,
        command.pagination,
        command.filter,
      );
      if (!pageResult.ok) {
        return pageResult;
      }
      return {
        ok: true,
        value: {
          type: "paginate",
          page: pageResult.value,
        },
      };
    }
    case "group": {
      const groups = groupExpensesByCategory(records, command.filter);
      return {
        ok: true,
        value: {
          type: "group",
          groups,
        },
      };
    }
    case "report": {
      const report = buildLedgerReport(records, command.currency);
      return {
        ok: true,
        value: {
          type: "report",
          report,
        },
      };
    }
    default:
      return assertNever(command, "executeCommand");
  }
}
