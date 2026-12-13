# 最小化独立 Demo：`L11-D01` — ESM 模块拆分与错误治理双轨制（`Result` vs 自定义 `Error` + `cause`）

- **关联课程**：[L11 - 模块化、错误处理与 Vitest 单元测试实战（P1 验收）](../../lessons/phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)
- **包名**：`@ts-expert/demo-l11-d01-esm-modules-and-custom-errors`
- **单一教学目标**：剥离账本业务、Zod 与真实磁盘 I/O，用 3 个最小 ESM 文件直观对比“可预期输入校验走 `Result`”与“不可恢复系统异常走自定义 `Error` 子类 + `{ cause }` 错误链 + `instanceof` 精准捕错”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：ESM 具名导入与可预期输入校验（走 Result，不中断程序） ===
  [通过] "food:80000" -> 分类=food，月度限额=800.00 元
  [业务拒绝] "study:-500" -> 预算限额必须为正整数“分”，收到：-500
  [业务拒绝] "invalid-line" -> 格式必须为 分类:正整数分（例如 food:80000）

=== 实验 2：不可恢复系统故障（自定义 Error 类 + instanceof + cause 错误链） ===
  [精准捕获] name=ConfigStorageError | code=CONFIG_STORAGE_ERROR
  [故障位置] filePath=/etc/ledger/config.json
  [业务摘要] message=加载系统预算配置文件失败
  [底层根因] cause=EACCES: permission denied, open '/etc/ledger/config.json'
  [继承验证] error instanceof AppError = true

=== 实验 3：保留 cause 链 vs 裸抛 new Error 的排障信息对比 ===
  裸抛 Error：name=Error | cause=undefined（丢失底层权限报错！）
```

---

## 3. 代码结构说明

- `src/errors.ts`：定义项目基础错误类 `AppError extends Error`（携带 `code` 与可选 `cause`）及专用子类 `ConfigStorageError`。
- `src/budget-parser.ts`：导出 `BudgetRule` 接口、`parseBudgetLine`（可预期格式错误返回 `Result`）与 `loadCriticalConfig`（模拟底层 `EACCES` 权限崩溃并用 `ConfigStorageError` 保留 `cause` 链上抛）。
- `src/index.ts`：使用 `import type` 与 `.js` 相对路径后缀组装 3 组对照实验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错或输出变化，才能真正理解 ESM 严格检查与错误链保护的底线。

### 实验 1：ESM 严格红线（漏写 `import type` 与漏写 `.js` 后缀）
1. **改动位置**：打开 `src/index.ts` 第 `1` 行
2. **临时修改 A（漏写 `type`）**：将 `import type { BudgetRule } from "./budget-parser.js";` 改为 `import { BudgetRule } from "./budget-parser.js";`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(1,10): error TS1484: 'BudgetRule' is a type and must be imported using a type-only import when 'verbatimModuleSyntax' is enabled.
   ```
5. **临时修改 B（去掉 `.js` 后缀）**：把第 `1` 行改为 `import type { BudgetRule } from "./budget-parser";`，再次运行 `typecheck`
6. **预期观察到的报错关键词**：
   ```text
   src/index.ts(1,33): error TS2835: Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './budget-parser.js'?
   ```
7. **背后原理**：`verbatimModuleSyntax` 强制纯类型必须用 `import type`，确保编译擦除后不残留无效运行时导入；`NodeNext` 要求写明输出扩展名 `.js`，因为 `tsc` 不会替你篡改导入字符串，Node.js 运行时按 ESM 规范需要精确扩展名。
8. **还原代码**：改回 `import type { BudgetRule } from "./budget-parser.js";`，再运行 `typecheck` 确认恢复全绿。

### 实验 2：包装异常时忘传 `rawError`（`cause` 断链惨案）
1. **改动位置**：打开 `src/budget-parser.ts` 第 `45` 行
2. **临时修改**：将 `throw new ConfigStorageError(filePath, "加载系统预算配置文件失败", rawError);` 改为 `throw new ConfigStorageError(filePath, "加载系统预算配置文件失败");`
3. **执行命令**：
   ```powershell
   pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck
   pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run start
   ```
4. **预期观察到的现象**：`typecheck` 依然通过，但 `start` 输出的实验 2 中底层根因彻底消失：
   ```text
     [底层根因] cause=undefined
   ```
5. **背后原理**：忘记透传 `cause` 不会触发编译报错，但会让线上排障失去最关键的“第一现场证据”（到底是权限不足 `EACCES`、磁盘已满还是路径拼错？）。
6. **还原代码**：补回第三个参数 `rawError`，再运行 `start` 确认 `cause=EACCES: ...` 恢复显示。
