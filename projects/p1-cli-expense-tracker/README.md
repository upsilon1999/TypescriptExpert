# 实战项目 P1：CLI 个人记账与预算分析引擎 (`p1-cli-expense-tracker`)

- **所属阶段**：`Phase 1 (L05–L11)` — TypeScript 语言本质、类型系统思维与工程化基础
- **包名**：`@ts-expert/p1-cli-expense-tracker`
- **当前进度**：已完成 **`L05` 工程骨架初始化与核心领域基础类型定义**

---

## 1. 业务定位与能力演进路线

本工具是一款运行在 Node.js 终端的个人记账与预算分析引擎，刻意剥离网页 UI 和数据库干扰，让学习者专注把 **TypeScript 严格类型系统、纯函数业务规则、运行时边界校验与自动化测试** 练扎实：

- `L05`（当前）：初始化项目骨架，用字面量联合、交叉类型 `&` 与 `unknown` 安全清洗建立账单领域基础类型（`src/types/expense.ts`）与首版清单预览入口（`src/index.ts`）。
- `L06`：引入对象不可变契约与无副作用纯函数，实现记账增删查与按分类统计。
- `L07`：引入 `Result<T, E>` 可辨识联合与 CLI 命令分发穷尽检查。
- `L08`–`L09`：抽象通用泛型筛选/分组工具与可控的报表派生类型。
- `L10`：使用 `node:fs/promises` + `Zod` 实现本地 JSON 文件持久化与脏数据拦截。
- `L11`：补全交互入口与 Vitest 单元测试套件，完成 P1 项目验收。

---

## 2. 如何运行与验收

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck

# 2. 运行首版 CLI 账单预览程序
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```
