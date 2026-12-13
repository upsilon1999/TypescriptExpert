import { ConfigStorageError } from "./errors.js";

export interface BudgetRule {
  readonly category: string;
  readonly limitCents: number;
}

export type ParseBudgetResult =
  | { readonly ok: true; readonly value: BudgetRule }
  | { readonly ok: false; readonly reason: string };

/**
 * 可预期用户输入校验：格式不对或金额非法属于日常分支，返回结构化 Result 而非抛异常
 */
export function parseBudgetLine(rawLine: string): ParseBudgetResult {
  const parts = rawLine.trim().split(":");
  if (parts.length !== 2) {
    return { ok: false, reason: "格式必须为 分类:正整数分（例如 food:80000）" };
  }

  const rawCategory = parts[0]?.trim() ?? "";
  const rawAmount = parts[1]?.trim() ?? "";
  const amountCents = Number(rawAmount);

  if (rawCategory === "") {
    return { ok: false, reason: "分类名不能为空" };
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return { ok: false, reason: `预算限额必须为正整数“分”，收到：${rawAmount}` };
  }

  return { ok: true, value: { category: rawCategory, limitCents: amountCents } };
}

/**
 * 模拟不可恢复的底层存储故障：包装成自定义 ConfigStorageError 并透传原始 cause 错误链
 */
export function loadCriticalConfig(filePath: string, simulateAccessDenied: boolean): string {
  try {
    if (simulateAccessDenied) {
      throw new Error("EACCES: permission denied, open '/etc/ledger/config.json'");
    }
    return "food:80000";
  } catch (rawError) {
    throw new ConfigStorageError(filePath, "加载系统预算配置文件失败", rawError);
  }
}
