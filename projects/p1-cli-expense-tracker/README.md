# 实战项目 P1：CLI 个人记账与预算分析引擎 (`p1-cli-expense-tracker`)

- **所属阶段**：`Phase 1 (L05–L11)` — TypeScript 语言本质、类型系统思维与工程化基础
- **包名**：`@ts-expert/p1-cli-expense-tracker`
- **当前进度**：已完成 **`L10` 基于 `node:fs/promises` + `Zod` 的本地 JSON 原子持久化与启动数据校验防线升级**

---

## 1. 业务定位与能力演进路线

本工具是一款运行在 Node.js 终端的个人记账与预算分析引擎，刻意剥离网页 UI 和数据库干扰，让学习者专注把 **TypeScript 严格类型系统、纯函数业务规则、运行时边界校验与自动化测试** 练扎实：

- `L05`：初始化项目骨架，用字面量联合、交叉类型 `&` 与 `unknown` 安全清洗建立账单领域基础类型（`src/types/expense.ts`）与首版清单预览入口（`src/index.ts`）。
- `L06`：升级 `interface` + `readonly` 不可变领域契约（含 `ExpenseFilter`、`CategorySummary`、`CurrencyTotals`），并在 `src/services/expense-ledger.ts` 中实现无副作用的记账增删查、正整数金额校验、按分类降序统计与收支结余汇总纯函数。
- `L07`：新增 `src/types/result.ts`（`Result<T, E>`、`LedgerError`、`assertNever`、`formatLedgerError`）、`src/types/command.ts`（`CliCommand` 与 `CommandSuccess` 可辨识联合）及 `src/services/command-dispatcher.ts`（`executeCommand` 穷尽命令分发器），将增删操作从隐式 `throw` 升级为显式 `Result` 返回。
- `L08`：新增与业务完全解耦的泛型集合工具模块 `src/utils/collection.ts`（`PageResult<T>`、`filterItems`、`paginateItems`、`groupBy`）；在 `src/types/expense.ts` 中使用 `Partial` + `Pick` 重构 `ExpenseFilter` 并以 `Record<ExpenseCategory, string>` 强制补齐分类中文标签；在命令分发器中新增 `paginate` 与 `group` 命令并由 `assertNever` 保障穷尽处理。
- `L09`：新增清晰可控的类型派生基建 `src/types/type-utils.ts`（`DeepReadonly`、`KeysOfValueType`、`ExtractOkValue`、`ExtractErrValue`）、报表契约 `src/types/report.ts` 与纯函数报表生成器 `src/services/report-generator.ts`；在命令分发器新增 `report` 命令与基于 `Extract` 的 `CommandSuccessByType<TType>` 派生，全链路严格遵循企业类型复杂度停手红线。
- `L10`（当前）：新增 `src/schemas/expense-schema.ts`（Zod 运行时校验蓝图、`z.infer` 单一真相源、`.superRefine` 启动重号检查与编译期双向契约锁）与 `src/services/ledger-storage.ts`（基于 `node:fs/promises` 的原子写入、`ENOENT` 冷启动兼容与 `StorageError` 结构化拦截），并在 `src/index.ts` 完成“冷启动 → 命令执行原子落盘 → 重启重读 Zod 核验 → 损坏与脏 JSON 拦截”全链路演练。
- `L11`：补全交互入口与 Vitest 单元测试套件，完成 P1 项目验收。

---

## 2. 如何运行与验收

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck

# 2. 运行 CLI 命令分发、本地 JSON 原子持久化与 Zod 脏数据拦截演示程序
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```
