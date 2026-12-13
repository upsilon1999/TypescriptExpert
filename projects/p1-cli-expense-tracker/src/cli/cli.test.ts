import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CliFatalError } from "../errors/cli-error.js";
import { formatCliParseError, parseCliArgs } from "./arg-parser.js";
import type { CliIo } from "./runner.js";
import { runCli } from "./runner.js";

function createMemoryIo(defaultLedgerPath: string, demoTmpDir?: string): {
  readonly io: CliIo;
  readonly logs: string[];
  readonly errors: string[];
} {
  const logs: string[] = [];
  const errors: string[] = [];
  const io: CliIo = {
    log: (line) => logs.push(line),
    error: (line) => errors.push(line),
    defaultLedgerPath,
    ...(demoTmpDir !== undefined ? { demoTmpDir } : {}),
  };
  return { io, logs, errors };
}

describe("CliFatalError — 顶层自定义系统异常类与错误链", () => {
  it("应正确继承 Error、携带 code/exitCode 并完整保留底层 cause 错误链", () => {
    // Arrange
    const rootCause = new Error("ENOSPC: no space left on device");

    // Act
    const fatal = new CliFatalError(
      "DISK_FULL",
      "写入账本期间系统空间耗尽",
      rootCause,
      2,
    );
    const defaultFatal = new CliFatalError("GENERIC_FAIL", "无底层原因的系统故障");

    // Assert
    expect(fatal).toBeInstanceOf(Error);
    expect(fatal).toBeInstanceOf(CliFatalError);
    expect(fatal.name).toBe("CliFatalError");
    expect(fatal.code).toBe("DISK_FULL");
    expect(fatal.exitCode).toBe(2);
    expect(fatal.cause).toBe(rootCause);

    expect(defaultFatal.exitCode).toBe(1);
    expect(defaultFatal.cause).toBeUndefined();
  });
});

describe("parseCliArgs — 纯函数 CLI 参数解析与全部子命令/错误码覆盖", () => {
  it("无参数默认进入 demo，help/--help 进入帮助模式", () => {
    expect(parseCliArgs([])).toEqual({ ok: true, value: { action: "demo" } });
    expect(parseCliArgs(["help"])).toEqual({ ok: true, value: { action: "help" } });
    expect(parseCliArgs(["--help"])).toEqual({ ok: true, value: { action: "help" } });
  });

  it("应正确解析 add / remove / list / summary / totals / paginate / group / report 全部 8 个子命令", () => {
    // Arrange & Act
    const addParsed = parseCliArgs([
      "add",
      "--id",
      "REC-101",
      "--date",
      "2026-12-13",
      "--kind",
      "expense",
      "--category",
      "food",
      "--amount",
      "3850",
      "--currency",
      "CNY",
      "--note",
      "午饭牛肉面",
      "--file",
      "  my-ledger.json  ",
    ]);
    const removeParsed = parseCliArgs(["remove", "--id", "REC-101"]);
    const listParsed = parseCliArgs(["list", "--kind", " expense ", "--currency", " CNY "]);
    const summaryDefaultKind = parseCliArgs(["summary", "--currency", "CNY"]);
    const summaryIncome = parseCliArgs(["summary", "--currency", "USD", "--kind", " income "]);
    const totalsParsed = parseCliArgs(["totals", "--currency", "CNY"]);
    const pageParsed = parseCliArgs([
      "paginate",
      "--page",
      "2",
      "--page-size",
      "5",
      "--currency",
      "CNY",
    ]);
    const groupParsed = parseCliArgs(["group", "--category", " food "]);
    const reportParsed = parseCliArgs(["report", "--currency", "USD"]);

    // Assert
    expect(addParsed).toEqual({
      ok: true,
      value: {
        action: "command",
        filePath: "my-ledger.json",
        command: {
          type: "add",
          meta: { id: "REC-101", createdAt: "2026-12-13" },
          payload: {
            kind: "expense",
            category: "food",
            amountCents: 3850,
            currency: "CNY",
            note: "午饭牛肉面",
          },
        },
      },
    });
    expect(removeParsed).toEqual({
      ok: true,
      value: { action: "command", command: { type: "remove", id: "REC-101" } },
    });
    expect(listParsed).toEqual({
      ok: true,
      value: {
        action: "command",
        command: { type: "list", filter: { kind: "expense", currency: "CNY" } },
      },
    });
    expect(summaryDefaultKind).toEqual({
      ok: true,
      value: { action: "command", command: { type: "summary", currency: "CNY" } },
    });
    expect(summaryIncome).toEqual({
      ok: true,
      value: {
        action: "command",
        command: { type: "summary", currency: "USD", kind: "income" },
      },
    });
    expect(totalsParsed).toEqual({
      ok: true,
      value: { action: "command", command: { type: "totals", currency: "CNY" } },
    });
    expect(pageParsed).toEqual({
      ok: true,
      value: {
        action: "command",
        command: {
          type: "paginate",
          pagination: { page: 2, pageSize: 5 },
          filter: { currency: "CNY" },
        },
      },
    });
    expect(groupParsed).toEqual({
      ok: true,
      value: {
        action: "command",
        command: { type: "group", filter: { category: "food" } },
      },
    });
    expect(reportParsed).toEqual({
      ok: true,
      value: { action: "command", command: { type: "report", currency: "USD" } },
    });
  });

  it("遇到全部 5 种参数错误（含未知选项与空白 --file）时应返回结构化 CliParseError", () => {
    const unknownCmd = parseCliArgs(["export-csv"]);
    expect(unknownCmd).toEqual({
      ok: false,
      error: { code: "UNKNOWN_COMMAND", command: "export-csv" },
    });
    if (!unknownCmd.ok) {
      expect(formatCliParseError(unknownCmd.error)).toContain("未知子命令");
    }

    const unknownOpt = parseCliArgs(["list", "--currecy", "CNY"]);
    expect(unknownOpt).toEqual({
      ok: false,
      error: { code: "UNKNOWN_OPTION", flag: "--currecy" },
    });
    if (!unknownOpt.ok) {
      expect(formatCliParseError(unknownOpt.error)).toContain("不支持的参数项");
    }

    expect(parseCliArgs(["list", "unexpected-token"])).toEqual({
      ok: false,
      error: { code: "UNKNOWN_OPTION", flag: "unexpected-token" },
    });

    expect(parseCliArgs(["report"])).toEqual({
      ok: false,
      error: { code: "MISSING_OPTION", flag: "--currency" },
    });

    expect(parseCliArgs(["report", "--currency"])).toEqual({
      ok: false,
      error: { code: "MISSING_OPTION_VALUE", flag: "--currency" },
    });

    expect(parseCliArgs(["list", "--file", "   "])).toEqual({
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag: "--file",
        received: "   ",
        expected: "非空文件路径（例如 tmp/ledger.json）",
      },
    });

    expect(parseCliArgs(["report", "--currency", "EUR"])).toEqual({
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag: "--currency",
        received: "EUR",
        expected: "CNY 或 USD",
      },
    });

    expect(
      parseCliArgs([
        "add",
        "--id",
        "R1",
        "--date",
        "2026-12-13",
        "--kind",
        "expense",
        "--category",
        "food",
        "--amount",
        "38.5",
        "--currency",
        "CNY",
      ]),
    ).toEqual({
      ok: false,
      error: {
        code: "INVALID_OPTION_VALUE",
        flag: "--amount",
        received: "38.5",
        expected: "整数（例如 3850 或 1）",
      },
    });
  });
});

describe("runCli — 端到端交互命令闭环与隔离持久化验证", () => {
  let sandboxDir = "";

  beforeEach(async () => {
    sandboxDir = await mkdtemp(join(tmpdir(), "p1-cli-runner-"));
  });

  afterEach(async () => {
    if (sandboxDir !== "") {
      await rm(sandboxDir, { recursive: true, force: true });
    }
  });

  it("应打通 add -> list -> report -> remove 持久化闭环并返回退出码 0", async () => {
    // Arrange
    const ledgerPath = join(sandboxDir, "cli-ledger.json");
    const addSession = createMemoryIo(ledgerPath);
    const listSession = createMemoryIo(ledgerPath);
    const reportSession = createMemoryIo(ledgerPath);
    const removeSession = createMemoryIo(ledgerPath);

    // Act
    const addCode = await runCli(
      [
        "add",
        "--id",
        "REC-101",
        "--date",
        "2026-12-13",
        "--kind",
        "expense",
        "--category",
        "food",
        "--amount",
        "4500",
        "--currency",
        "CNY",
        "--note",
        "牛肉面",
      ],
      addSession.io,
    );
    const listCode = await runCli(["list", "--currency", "CNY"], listSession.io);
    const reportCode = await runCli(["report", "--currency", "CNY"], reportSession.io);
    const removeCode = await runCli(["remove", "--id", "REC-101"], removeSession.io);

    // Assert
    expect(addCode).toBe(0);
    expect(addSession.logs.join("\n")).toContain("已新增账单 REC-101");

    expect(listCode).toBe(0);
    expect(listSession.logs.join("\n")).toContain("[REC-101]");
    expect(listSession.logs.join("\n")).toContain("牛肉面");

    expect(reportCode).toBe(0);
    expect(reportSession.logs.join("\n")).toContain("最大支出分类：餐饮美食（food）¥45.00");

    expect(removeCode).toBe(0);
    expect(removeSession.logs.join("\n")).toContain("已删除账单 REC-101，当前剩余 0 条记录");
  });

  it("遇到重复添加、损坏账本或非法参数时应输出清晰错误并返回退出码 1", async () => {
    // Arrange
    const ledgerPath = join(sandboxDir, "err-ledger.json");
    const first = createMemoryIo(ledgerPath);
    const duplicate = createMemoryIo(ledgerPath);
    const badFileSession = createMemoryIo(join(sandboxDir, "broken.json"));
    await writeFile(join(sandboxDir, "broken.json"), "{broken", "utf8");

    // Act
    await runCli(
      [
        "add",
        "--id",
        "REC-1",
        "--date",
        "2026-12-13",
        "--kind",
        "expense",
        "--category",
        "food",
        "--amount",
        "1000",
        "--currency",
        "CNY",
      ],
      first.io,
    );
    const dupCode = await runCli(
      [
        "add",
        "--id",
        "REC-1",
        "--date",
        "2026-12-13",
        "--kind",
        "expense",
        "--category",
        "food",
        "--amount",
        "1000",
        "--currency",
        "CNY",
      ],
      duplicate.io,
    );
    const brokenCode = await runCli(["list"], badFileSession.io);

    // Assert
    expect(dupCode).toBe(1);
    expect(duplicate.errors.join("\n")).toContain("DUPLICATE_ID");

    expect(brokenCode).toBe(1);
    expect(badFileSession.errors.join("\n")).toContain("JSON_SYNTAX_ERROR");
  });

  it("内置 demo 模式与 help 模式均应顺利执行并返回退出码 0", async () => {
    // Arrange
    const helpSession = createMemoryIo(join(sandboxDir, "unused.json"));
    const demoSession = createMemoryIo(
      join(sandboxDir, "unused.json"),
      join(sandboxDir, "demo-tmp"),
    );

    // Act
    const helpCode = await runCli(["help"], helpSession.io);
    const demoCode = await runCli(["demo"], demoSession.io);

    // Assert
    expect(helpCode).toBe(0);
    expect(helpSession.logs.join("\n")).toContain("支持子命令");

    expect(demoCode).toBe(0);
    expect(demoSession.logs.join("\n")).toContain("最终账本记录数：4 条");
  });
});
