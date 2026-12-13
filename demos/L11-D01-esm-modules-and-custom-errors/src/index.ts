import type { BudgetRule } from "./budget-parser.js";
import { loadCriticalConfig, parseBudgetLine } from "./budget-parser.js";
import { AppError, ConfigStorageError } from "./errors.js";

function formatRule(rule: BudgetRule): string {
  return `分类=${rule.category}，月度限额=${(rule.limitCents / 100).toFixed(2)} 元`;
}

console.log("=== 实验 1：ESM 具名导入与可预期输入校验（走 Result，不中断程序） ===");
const samples = ["food:80000", "study:-500", "invalid-line"];
for (const sample of samples) {
  const result = parseBudgetLine(sample);
  if (result.ok) {
    console.log(`  [通过] "${sample}" -> ${formatRule(result.value)}`);
  } else {
    console.log(`  [业务拒绝] "${sample}" -> ${result.reason}`);
  }
}

console.log("\n=== 实验 2：不可恢复系统故障（自定义 Error 类 + instanceof + cause 错误链） ===");
try {
  loadCriticalConfig("/etc/ledger/config.json", true);
} catch (error) {
  if (error instanceof ConfigStorageError) {
    const rootCause =
      error.cause instanceof Error ? error.cause.message : String(error.cause);
    console.log(`  [精准捕获] name=${error.name} | code=${error.code}`);
    console.log(`  [故障位置] filePath=${error.filePath}`);
    console.log(`  [业务摘要] message=${error.message}`);
    console.log(`  [底层根因] cause=${rootCause}`);
    console.log(`  [继承验证] error instanceof AppError = ${error instanceof AppError}`);
  } else {
    console.log("  [未知错误]", error);
  }
}

console.log("\n=== 实验 3：保留 cause 链 vs 裸抛 new Error 的排障信息对比 ===");
const nakedError = new Error("加载系统预算配置文件失败");
console.log(`  裸抛 Error：name=${nakedError.name} | cause=${String(nakedError.cause)}（丢失底层权限报错！）`);
