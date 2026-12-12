# 实战项目 P1：CLI 个人记账与预算分析引擎 (`p1-cli-expense-tracker`)

- **所属阶段**：`Phase 1 (L05–L11)` — TypeScript 语言本质、类型系统思维与工程化基础
- **包名**：`@ts-expert/p1-cli-expense-tracker`
- **当前进度**：已完成 **`L07` `Result<T, E>` 可辨识结果模型、结构化 `LedgerError` 与 CLI 命令穷尽分发器**

---

## 1. 业务定位与能力演进路线

本工具是一款运行在 Node.js 终端的个人记账与预算分析引擎，刻意剥离网页 UI 和数据库干扰，让学习者专注把 **TypeScript 严格类型系统、纯函数业务规则、运行时边界校验与自动化测试** 练扎实：

- `L05`：初始化项目骨架，用字面量联合、交叉类型 `&` 与 `unknown` 安全清洗建立账单领域基础类型（`src/types/expense.ts`）与首版清单预览入口（`src/index.ts`）。
- `L06`：升级 `interface` + `readonly` 不可变领域契约（含 `ExpenseFilter`、`CategorySummary`、`CurrencyTotals`），并在 `src/services/expense-ledger.ts` 中实现无副作用的记账增删查、正整数金额校验、按分类降序统计与收支结余汇总纯函数。
- `L07`（当前）：新增 `src/types/result.ts`（`Result<T, E>`、`LedgerError`、`assertNever`、`formatLedgerError`）、`src/types/command.ts`（`CliCommand` 与 `CommandSuccess` 可辨识联合）及 `src/services/command-dispatcher.ts`（`executeCommand` 穷尽命令分发器），将增删操作从隐式 `throw` 升级为显式 `Result` 返回。
- `L08`–`L09`：抽象通用泛型筛选/分组工具与可控的报表派生类型。
- `L10`：使用 `node:fs/promises` + `Zod` 实现本地 JSON 文件持久化与脏数据拦截。
- `L11`：补全交互入口与 Vitest 单元测试套件，完成 P1 项目验收。

---

## 2. 如何运行与验收

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck

# 2. 运行 CLI 命令分发与 Result 错误拦截演示程序
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```
