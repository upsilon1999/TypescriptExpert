import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { LedgerFileData } from "../schemas/expense-schema.js";
import { LedgerFileSchema } from "../schemas/expense-schema.js";
import type { ExpenseRecord } from "../types/expense.js";
import type { Result } from "../types/result.js";
import { assertNever } from "../types/result.js";

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

// 持久化存储层的结构化可辨识错误联合（判别字段为 code）
export type StorageError =
  | {
      readonly code: "JSON_SYNTAX_ERROR";
      readonly filePath: string;
      readonly detail: string;
    }
  | {
      readonly code: "SCHEMA_VALIDATION_ERROR";
      readonly filePath: string;
      readonly issues: readonly ValidationIssue[];
    }
  | {
      readonly code: "IO_READ_ERROR";
      readonly filePath: string;
      readonly detail: string;
    }
  | {
      readonly code: "IO_WRITE_ERROR";
      readonly filePath: string;
      readonly detail: string;
    };

/**
 * 安全提取 Node.js 文件系统错误对象的系统错误码（如 "ENOENT"），全程零 any、零 as 强转
 */
function getNodeErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const rawCode: unknown = error.code;
    if (typeof rawCode === "string") {
      return rawCode;
    }
  }
  return undefined;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 将 StorageError 格式化为面向终端用户的清晰中文提示（assertNever 保障穷尽覆盖）
 */
export function formatStorageError(error: StorageError): string {
  const fileName = basename(error.filePath);
  switch (error.code) {
    case "JSON_SYNTAX_ERROR":
      return `账本文件 ${fileName} 的 JSON 语法已损坏：${error.detail}`;
    case "SCHEMA_VALIDATION_ERROR": {
      const summary = error.issues
        .map((issue) => `${issue.path}（${issue.message}）`)
        .join("；");
      return `账本文件 ${fileName} 未通过 Zod 数据校验：${summary}`;
    }
    case "IO_READ_ERROR":
      return `读取账本文件 ${fileName} 失败：${error.detail}`;
    case "IO_WRITE_ERROR":
      return `写入账本文件 ${fileName} 失败：${error.detail}`;
    default:
      return assertNever(error, "formatStorageError");
  }
}

/**
 * 异步从本地 JSON 文件加载账本：
 * 1. 文件首次不存在（ENOENT）时安全返回空账本 []；
 * 2. 经 JSON.parse（立刻收进 unknown）与 Zod safeParse 两道安检门校验通过后才放行。
 */
export async function loadLedgerFromFile(
  filePath: string,
): Promise<Result<readonly ExpenseRecord[], StorageError>> {
  let rawText: string;
  try {
    rawText = await readFile(filePath, "utf8");
  } catch (error) {
    if (getNodeErrorCode(error) === "ENOENT") {
      return { ok: true, value: [] };
    }
    return {
      ok: false,
      error: {
        code: "IO_READ_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "JSON_SYNTAX_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }

  const checked = LedgerFileSchema.safeParse(parsedJson);
  if (!checked.success) {
    const issues: readonly ValidationIssue[] = checked.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "(根节点)",
      message: issue.message,
    }));
    return {
      ok: false,
      error: {
        code: "SCHEMA_VALIDATION_ERROR",
        filePath,
        issues,
      },
    };
  }

  return { ok: true, value: checked.data.records };
}

/**
 * 异步将账本快照原子写入本地 JSON 文件：
 * 先经 Zod 复核数据合法性，再写入临时文件 .tmp，最后通过 rename 原子替换目标文件，防止中途中断写花原账本。
 */
export async function saveLedgerToFile(
  filePath: string,
  records: readonly ExpenseRecord[],
): Promise<Result<void, StorageError>> {
  const payload: LedgerFileData = { version: 1, records };
  const checked = LedgerFileSchema.safeParse(payload);
  if (!checked.success) {
    const issues: readonly ValidationIssue[] = checked.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "(根节点)",
      message: issue.message,
    }));
    return {
      ok: false,
      error: {
        code: "SCHEMA_VALIDATION_ERROR",
        filePath,
        issues,
      },
    };
  }

  const serialized = `${JSON.stringify(checked.data, null, 2)}\n`;
  // 使用进程号 + 随机 UUID 生成唯一临时文件名，避免多并发写入相互踩踏
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

  try {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(tempPath, serialized, "utf8");
    await rename(tempPath, filePath);
    return { ok: true, value: undefined };
  } catch (error) {
    // 写入或重命名失败时尽力清理残留临时文件，避免在磁盘留下半截孤儿文件
    await rm(tempPath, { force: true }).catch(() => undefined);
    return {
      ok: false,
      error: {
        code: "IO_WRITE_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }
}
