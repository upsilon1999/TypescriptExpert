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
} from "./expense.js";
import type { PageResult, PaginationOptions } from "../utils/collection.js";
import type { FrozenLedgerReport } from "./report.js";

// CLI 命令可辨识联合（判别字段为 type）：每种命令只携带自己必需的合法字段
export interface AddExpenseCommand {
  readonly type: "add";
  readonly payload: ExpensePayload;
  readonly meta: RecordMeta;
}

export interface RemoveExpenseCommand {
  readonly type: "remove";
  readonly id: string;
}

export interface ListExpensesCommand {
  readonly type: "list";
  readonly filter?: ExpenseFilter;
}

export interface SummaryByCategoryCommand {
  readonly type: "summary";
  readonly currency: CurrencyCode;
  readonly kind?: TransactionKind;
}

export interface CalculateTotalsCommand {
  readonly type: "totals";
  readonly currency: CurrencyCode;
}

export interface PaginateExpensesCommand {
  readonly type: "paginate";
  readonly pagination: PaginationOptions;
  readonly filter?: ExpenseFilter;
}

export interface GroupExpensesCommand {
  readonly type: "group";
  readonly filter?: ExpenseFilter;
}

export interface ReportCommand {
  readonly type: "report";
  readonly currency: CurrencyCode;
}

export type CliCommand =
  | AddExpenseCommand
  | RemoveExpenseCommand
  | ListExpensesCommand
  | SummaryByCategoryCommand
  | CalculateTotalsCommand
  | PaginateExpensesCommand
  | GroupExpensesCommand
  | ReportCommand;

// 命令执行成功后的结构化输出（同样以 type 作为判别字段，方便终端按命令渲染）
export type CommandSuccess =
  | {
      readonly type: "add";
      readonly records: readonly ExpenseRecord[];
      readonly addedId: string;
    }
  | {
      readonly type: "remove";
      readonly records: readonly ExpenseRecord[];
      readonly removedId: string;
    }
  | {
      readonly type: "list";
      readonly records: readonly ExpenseRecord[];
    }
  | {
      readonly type: "summary";
      readonly currency: CurrencyCode;
      readonly kind: TransactionKind;
      readonly summaries: readonly CategorySummary[];
    }
  | {
      readonly type: "totals";
      readonly totals: CurrencyTotals;
    }
  | {
      readonly type: "paginate";
      readonly page: PageResult<ExpenseRecord>;
    }
  | {
      readonly type: "group";
      readonly groups: Partial<Record<ExpenseCategory, readonly ExpenseRecord[]>>;
    }
  | {
      readonly type: "report";
      readonly report: FrozenLedgerReport;
    };

// 借助内置条件类型 Extract，按命令判别字面量精准提取单个成功输出分支
export type CommandSuccessByType<TType extends CommandSuccess["type"]> = Extract<
  CommandSuccess,
  { readonly type: TType }
>;
