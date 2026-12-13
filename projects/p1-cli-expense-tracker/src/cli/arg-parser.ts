import {
  CurrencyCodeSchema,
  ExpenseCategorySchema,
  TransactionKindSchema,
} from "../schemas/expense-schema.js";
import type { CliCommand } from "../types/command.js";
import type {
  CurrencyCode,
  ExpenseCategory,
  ExpenseFilter,
  TransactionKind,
} from "../types/expense.js";
import { normalizeRawNote } from "../types/expense.js";
import type { Result } from "../types/result.js";
import { assertNever } from "../types/result.js";

// CLI 解析后的顶层动作可辨识联合：help / demo / 真实账本业务命令
export type ParsedCliAction =
  | { readonly action: "help" }
  | { readonly action: "demo" }
  | {
      readonly action: "command";
      readonly command: CliCommand;
      readonly filePath?: string;
    };

// CLI 参数解析失败的结构化错误联合（判别字段为 code）
export type CliParseError =
  | { readonly code: "UNKNOWN_COMMAND"; readonly command: string }
  | { readonly code: "MISSING_OPTION"; readonly flag: string }
  | { readonly code: "MISSING_OPTION_VALUE"; readonly flag: string }
  | { readonly code: "UNKNOWN_OPTION"; readonly flag: string }
  | {
      readonly code: "INVALID_OPTION_VALUE";
      readonly flag: string;
      readonly received: string;
      readonly expected: string;
    };

type FlagMap = Readonly<Record<string, string>>;

function extractFlags(
  tokens: readonly string[],
  allowedFlags: ReadonlySet<string>,
): Result<FlagMap, CliParseError> {
  const values: Record<string, string> = {};

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) {
      continue;
    }
    if (!token.startsWith("--")) {
      return {
        ok: false,
        error: { code: "UNKNOWN_OPTION", flag: token },
      };
    }
    if (!allowedFlags.has(token)) {
      return {
        ok: false,
        error: { code: "UNKNOWN_OPTION", flag: token },
      };
    }

    const nextValue = tokens[index + 1];
    if (nextValue === undefined || nextValue.startsWith("--")) {
      return {
        ok: false,
        error: { code: "MISSING_OPTION_VALUE", flag: token },
      };
    }
    values[token] = nextValue;
    index += 1;
  }

  return { ok: true, value: values };
}

function getRequiredFlag(
  flags: FlagMap,
  flag: string,
): Result<string, CliParseError> {
  const value = flags[flag];
  if (value === undefined || value.trim() === "") {
    return { ok: false, error: { code: "MISSING_OPTION", flag } };
  }
  return { ok: true, value: value.trim() };
}

function getOptionalFileFlag(
  flags: FlagMap,
): Result<string | undefined, CliParseError> {
  const rawPath = flags["--file"];
  if (rawPath === undefined) {
    return { ok: true, value: undefined };
  }
  const trimmed = rawPath.trim();
  if (trimmed === "") {
    return {
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag: "--file",
        received: rawPath,
        expected: "非空文件路径（例如 tmp/ledger.json）",
      },
    };
  }
  return { ok: true, value: trimmed };
}

function parseIntegerFlag(
  flags: FlagMap,
  flag: string,
): Result<number, CliParseError> {
  const rawResult = getRequiredFlag(flags, flag);
  if (!rawResult.ok) {
    return rawResult;
  }
  const parsed = Number(rawResult.value);
  if (!Number.isInteger(parsed)) {
    return {
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag,
        received: rawResult.value,
        expected: "整数（例如 3850 或 1）",
      },
    };
  }
  return { ok: true, value: parsed };
}

function parseKindValue(
  raw: string,
  flag: string,
): Result<TransactionKind, CliParseError> {
  const checked = TransactionKindSchema.safeParse(raw);
  if (!checked.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag,
        received: raw,
        expected: "expense 或 income",
      },
    };
  }
  return { ok: true, value: checked.data };
}

function parseCategoryValue(
  raw: string,
  flag: string,
): Result<ExpenseCategory, CliParseError> {
  const checked = ExpenseCategorySchema.safeParse(raw);
  if (!checked.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag,
        received: raw,
        expected: "food / transport / housing / entertainment / study / other",
      },
    };
  }
  return { ok: true, value: checked.data };
}

function parseCurrencyValue(
  raw: string,
  flag: string,
): Result<CurrencyCode, CliParseError> {
  const checked = CurrencyCodeSchema.safeParse(raw);
  if (!checked.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag,
        received: raw,
        expected: "CNY 或 USD",
      },
    };
  }
  return { ok: true, value: checked.data };
}

function parseOptionalFilter(
  flags: FlagMap,
): Result<ExpenseFilter | undefined, CliParseError> {
  let kind: TransactionKind | undefined;
  let category: ExpenseCategory | undefined;
  let currency: CurrencyCode | undefined;
  let keyword: string | undefined;

  if (flags["--kind"] !== undefined) {
    const parsedKind = parseKindValue(flags["--kind"].trim(), "--kind");
    if (!parsedKind.ok) return parsedKind;
    kind = parsedKind.value;
  }
  if (flags["--category"] !== undefined) {
    const parsedCategory = parseCategoryValue(
      flags["--category"].trim(),
      "--category",
    );
    if (!parsedCategory.ok) return parsedCategory;
    category = parsedCategory.value;
  }
  if (flags["--currency"] !== undefined) {
    const parsedCurrency = parseCurrencyValue(
      flags["--currency"].trim(),
      "--currency",
    );
    if (!parsedCurrency.ok) return parsedCurrency;
    currency = parsedCurrency.value;
  }
  if (flags["--keyword"] !== undefined) {
    keyword = flags["--keyword"];
  }

  if (
    kind === undefined &&
    category === undefined &&
    currency === undefined &&
    keyword === undefined
  ) {
    return { ok: true, value: undefined };
  }

  // 按 exactOptionalPropertyTypes 规范，仅写入已定义字段，绝不显式赋 undefined
  const filter: ExpenseFilter = {
    ...(kind !== undefined ? { kind } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(currency !== undefined ? { currency } : {}),
    ...(keyword !== undefined ? { keyword } : {}),
  };
  return { ok: true, value: filter };
}

function buildCommandAction(
  command: CliCommand,
  filePath: string | undefined,
): ParsedCliAction {
  return filePath !== undefined
    ? { action: "command", command, filePath }
    : { action: "command", command };
}

/**
 * 纯函数 CLI 参数解析器：
 * 将命令行参数数组（process.argv.slice(2)）无副作用地解析为强类型动作或结构化错误。
 */
export function parseCliArgs(
  argv: readonly string[],
): Result<ParsedCliAction, CliParseError> {
  const subcommand = argv[0];
  if (subcommand === undefined) {
    return { ok: true, value: { action: "demo" } };
  }

  if (subcommand === "help" || subcommand === "--help" || subcommand === "-h") {
    return { ok: true, value: { action: "help" } };
  }
  if (subcommand === "demo") {
    return { ok: true, value: { action: "demo" } };
  }

  const restTokens = argv.slice(1);

  switch (subcommand) {
    case "add": {
      const flagsResult = extractFlags(
        restTokens,
        new Set([
          "--file",
          "--id",
          "--date",
          "--kind",
          "--category",
          "--amount",
          "--currency",
          "--note",
        ]),
      );
      if (!flagsResult.ok) return flagsResult;
      const flags = flagsResult.value;
      const fileRes = getOptionalFileFlag(flags);
      if (!fileRes.ok) return fileRes;

      const idRes = getRequiredFlag(flags, "--id");
      if (!idRes.ok) return idRes;
      const dateRes = getRequiredFlag(flags, "--date");
      if (!dateRes.ok) return dateRes;
      const kindRaw = getRequiredFlag(flags, "--kind");
      if (!kindRaw.ok) return kindRaw;
      const kindRes = parseKindValue(kindRaw.value, "--kind");
      if (!kindRes.ok) return kindRes;
      const categoryRaw = getRequiredFlag(flags, "--category");
      if (!categoryRaw.ok) return categoryRaw;
      const categoryRes = parseCategoryValue(categoryRaw.value, "--category");
      if (!categoryRes.ok) return categoryRes;
      const amountRes = parseIntegerFlag(flags, "--amount");
      if (!amountRes.ok) return amountRes;
      const currencyRaw = getRequiredFlag(flags, "--currency");
      if (!currencyRaw.ok) return currencyRaw;
      const currencyRes = parseCurrencyValue(currencyRaw.value, "--currency");
      if (!currencyRes.ok) return currencyRes;

      const command: CliCommand = {
        type: "add",
        meta: { id: idRes.value, createdAt: dateRes.value },
        payload: {
          kind: kindRes.value,
          category: categoryRes.value,
          amountCents: amountRes.value,
          currency: currencyRes.value,
          note: normalizeRawNote(flags["--note"]),
        },
      };
      return { ok: true, value: buildCommandAction(command, fileRes.value) };
    }

    case "remove": {
      const flagsResult = extractFlags(restTokens, new Set(["--file", "--id"]));
      if (!flagsResult.ok) return flagsResult;
      const fileRes = getOptionalFileFlag(flagsResult.value);
      if (!fileRes.ok) return fileRes;
      const idRes = getRequiredFlag(flagsResult.value, "--id");
      if (!idRes.ok) return idRes;
      return {
        ok: true,
        value: buildCommandAction({ type: "remove", id: idRes.value }, fileRes.value),
      };
    }

    case "list": {
      const flagsResult = extractFlags(
        restTokens,
        new Set(["--file", "--kind", "--category", "--currency", "--keyword"]),
      );
      if (!flagsResult.ok) return flagsResult;
      const fileRes = getOptionalFileFlag(flagsResult.value);
      if (!fileRes.ok) return fileRes;
      const filterRes = parseOptionalFilter(flagsResult.value);
      if (!filterRes.ok) return filterRes;
      const command: CliCommand =
        filterRes.value !== undefined
          ? { type: "list", filter: filterRes.value }
          : { type: "list" };
      return { ok: true, value: buildCommandAction(command, fileRes.value) };
    }

    case "summary": {
      const flagsResult = extractFlags(
        restTokens,
        new Set(["--file", "--currency", "--kind"]),
      );
      if (!flagsResult.ok) return flagsResult;
      const flags = flagsResult.value;
      const fileRes = getOptionalFileFlag(flags);
      if (!fileRes.ok) return fileRes;
      const currencyRaw = getRequiredFlag(flags, "--currency");
      if (!currencyRaw.ok) return currencyRaw;
      const currencyRes = parseCurrencyValue(currencyRaw.value, "--currency");
      if (!currencyRes.ok) return currencyRes;

      if (flags["--kind"] !== undefined) {
        const kindRes = parseKindValue(flags["--kind"].trim(), "--kind");
        if (!kindRes.ok) return kindRes;
        return {
          ok: true,
          value: buildCommandAction(
            { type: "summary", currency: currencyRes.value, kind: kindRes.value },
            fileRes.value,
          ),
        };
      }
      return {
        ok: true,
        value: buildCommandAction(
          { type: "summary", currency: currencyRes.value },
          fileRes.value,
        ),
      };
    }

    case "totals": {
      const flagsResult = extractFlags(
        restTokens,
        new Set(["--file", "--currency"]),
      );
      if (!flagsResult.ok) return flagsResult;
      const fileRes = getOptionalFileFlag(flagsResult.value);
      if (!fileRes.ok) return fileRes;
      const currencyRaw = getRequiredFlag(flagsResult.value, "--currency");
      if (!currencyRaw.ok) return currencyRaw;
      const currencyRes = parseCurrencyValue(currencyRaw.value, "--currency");
      if (!currencyRes.ok) return currencyRes;
      return {
        ok: true,
        value: buildCommandAction(
          { type: "totals", currency: currencyRes.value },
          fileRes.value,
        ),
      };
    }

    case "paginate": {
      const flagsResult = extractFlags(
        restTokens,
        new Set([
          "--file",
          "--page",
          "--page-size",
          "--kind",
          "--category",
          "--currency",
          "--keyword",
        ]),
      );
      if (!flagsResult.ok) return flagsResult;
      const flags = flagsResult.value;
      const fileRes = getOptionalFileFlag(flags);
      if (!fileRes.ok) return fileRes;
      const pageRes = parseIntegerFlag(flags, "--page");
      if (!pageRes.ok) return pageRes;
      const pageSizeRes = parseIntegerFlag(flags, "--page-size");
      if (!pageSizeRes.ok) return pageSizeRes;
      const filterRes = parseOptionalFilter(flags);
      if (!filterRes.ok) return filterRes;

      const command: CliCommand =
        filterRes.value !== undefined
          ? {
              type: "paginate",
              pagination: { page: pageRes.value, pageSize: pageSizeRes.value },
              filter: filterRes.value,
            }
          : {
              type: "paginate",
              pagination: { page: pageRes.value, pageSize: pageSizeRes.value },
            };
      return { ok: true, value: buildCommandAction(command, fileRes.value) };
    }

    case "group": {
      const flagsResult = extractFlags(
        restTokens,
        new Set(["--file", "--kind", "--category", "--currency", "--keyword"]),
      );
      if (!flagsResult.ok) return flagsResult;
      const fileRes = getOptionalFileFlag(flagsResult.value);
      if (!fileRes.ok) return fileRes;
      const filterRes = parseOptionalFilter(flagsResult.value);
      if (!filterRes.ok) return filterRes;
      const command: CliCommand =
        filterRes.value !== undefined
          ? { type: "group", filter: filterRes.value }
          : { type: "group" };
      return { ok: true, value: buildCommandAction(command, fileRes.value) };
    }

    case "report": {
      const flagsResult = extractFlags(
        restTokens,
        new Set(["--file", "--currency"]),
      );
      if (!flagsResult.ok) return flagsResult;
      const fileRes = getOptionalFileFlag(flagsResult.value);
      if (!fileRes.ok) return fileRes;
      const currencyRaw = getRequiredFlag(flagsResult.value, "--currency");
      if (!currencyRaw.ok) return currencyRaw;
      const currencyRes = parseCurrencyValue(currencyRaw.value, "--currency");
      if (!currencyRes.ok) return currencyRes;
      return {
        ok: true,
        value: buildCommandAction(
          { type: "report", currency: currencyRes.value },
          fileRes.value,
        ),
      };
    }

    default:
      return {
        ok: false,
        error: { code: "UNKNOWN_COMMAND", command: subcommand },
      };
  }
}

/**
 * 将结构化 CLI 参数错误转为面向终端用户的中文提示（assertNever 保证穷尽）
 */
export function formatCliParseError(error: CliParseError): string {
  switch (error.code) {
    case "UNKNOWN_COMMAND":
      return `未知子命令 "${error.command}"，可运行 help 查看全部支持命令`;
    case "MISSING_OPTION":
      return `缺少必填参数 ${error.flag}`;
    case "MISSING_OPTION_VALUE":
      return `参数 ${error.flag} 后面缺少具体取值`;
    case "UNKNOWN_OPTION":
      return `不支持的参数项 "${error.flag}"`;
    case "INVALID_OPTION_VALUE":
      return `参数 ${error.flag} 的值 "${error.received}" 不合法，预期：${error.expected}`;
    default:
      return assertNever(error, "formatCliParseError");
  }
}
