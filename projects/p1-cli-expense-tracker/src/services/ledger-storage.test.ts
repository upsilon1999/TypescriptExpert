import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ExpenseRecord } from "../types/expense.js";
import {
  formatStorageError,
  loadLedgerFromFile,
  saveLedgerToFile,
} from "./ledger-storage.js";

describe("ledger-storage — 本地 JSON 原子持久化与 Zod 边界隔离测试", () => {
  let sandboxDir = "";

  beforeEach(async () => {
    // 每条用例独享一个全新系统临时目录，杜绝多条文件测试互相踩踏
    sandboxDir = await mkdtemp(join(tmpdir(), "p1-ledger-storage-"));
  });

  afterEach(async () => {
    if (sandboxDir !== "") {
      await rm(sandboxDir, { recursive: true, force: true });
    }
  });

  it("首次冷启动文件不存在（ENOENT）时应安全返回空账本数组", async () => {
    // Arrange
    const missingFile = join(sandboxDir, "not-created-yet.json");

    // Act
    const result = await loadLedgerFromFile(missingFile);

    // Assert
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("原子保存后再重读应保持数据 100% 一致，且目录内不残留 .tmp 临时文件", async () => {
    // Arrange
    const ledgerPath = join(sandboxDir, "nested", "ledger.json");
    const records: readonly ExpenseRecord[] = [
      {
        id: "REC-001",
        createdAt: "2026-12-13",
        kind: "expense",
        category: "food",
        amountCents: 3850,
        currency: "CNY",
        note: "原子写入测试午餐",
      },
    ];

    // Act
    const saved = await saveLedgerToFile(ledgerPath, records);
    const reloaded = await loadLedgerFromFile(ledgerPath);
    const filesInDir = await readdir(join(sandboxDir, "nested"));

    // Assert
    expect(saved).toEqual({ ok: true, value: undefined });
    expect(reloaded).toEqual({ ok: true, value: records });
    expect(filesInDir).toEqual(["ledger.json"]);
  });

  it("遇到语法损坏的 JSON 文件时应返回 JSON_SYNTAX_ERROR，绝不静默当空账本", async () => {
    // Arrange
    const brokenPath = join(sandboxDir, "broken.json");
    await writeFile(brokenPath, '{"version": 1, "records": [', "utf8");

    // Act
    const result = await loadLedgerFromFile(brokenPath);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("JSON_SYNTAX_ERROR");
      expect(formatStorageError(result.error)).toContain("JSON 语法已损坏");
    }
  });

  it("遇到非法分类或负数金额脏数据时应返回 SCHEMA_VALIDATION_ERROR 与精准字段路径", async () => {
    // Arrange
    const dirtyPath = join(sandboxDir, "dirty.json");
    await writeFile(
      dirtyPath,
      JSON.stringify({
        version: 1,
        records: [
          {
            id: "REC-001",
            createdAt: "2026-12-13",
            kind: "expense",
            category: "gambling",
            amountCents: -999,
            currency: "CNY",
            note: "脏数据样本",
          },
        ],
      }),
      "utf8",
    );

    // Act
    const result = await loadLedgerFromFile(dirtyPath);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("SCHEMA_VALIDATION_ERROR");
      if (result.error.code === "SCHEMA_VALIDATION_ERROR") {
        const paths = result.error.issues.map((issue) => issue.path);
        expect(paths).toContain("records.0.category");
        expect(paths).toContain("records.0.amountCents");
      }
      expect(formatStorageError(result.error)).toContain("未通过 Zod 数据校验");
    }
  });

  it("遇到重复账单编号的 JSON 文件时应被 superRefine 拦截，且写入前同样拒绝重号", async () => {
    // Arrange
    const duplicateRecords: readonly ExpenseRecord[] = [
      {
        id: "REC-DUP",
        createdAt: "2026-12-13",
        kind: "expense",
        category: "food",
        amountCents: 1500,
        currency: "CNY",
        note: "第一条",
      },
      {
        id: "REC-DUP",
        createdAt: "2026-12-13",
        kind: "expense",
        category: "study",
        amountCents: 2000,
        currency: "CNY",
        note: "重复 ID",
      },
    ];
    const duplicatePath = join(sandboxDir, "dup.json");
    await writeFile(
      duplicatePath,
      JSON.stringify({ version: 1, records: duplicateRecords }),
      "utf8",
    );

    // Act
    const loadResult = await loadLedgerFromFile(duplicatePath);
    const saveResult = await saveLedgerToFile(
      join(sandboxDir, "should-not-exist.json"),
      duplicateRecords,
    );

    // Assert
    expect(loadResult.ok).toBe(false);
    if (!loadResult.ok && loadResult.error.code === "SCHEMA_VALIDATION_ERROR") {
      expect(loadResult.error.issues[0]?.path).toBe("records.1.id");
      expect(loadResult.error.issues[0]?.message).toContain("重复账单编号");
    }
    expect(saveResult.ok).toBe(false);
    if (!saveResult.ok) {
      expect(saveResult.error.code).toBe("SCHEMA_VALIDATION_ERROR");
    }
  });
});
