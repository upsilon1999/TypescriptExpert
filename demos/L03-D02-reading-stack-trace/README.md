# 最小化独立 Demo：`L03-D02` — `调用栈“叠盘子”模型与阅读 Error Stack Trace`

- **关联课程**：[L03 - 像侦探一样查错：VS Code 断点调试与阅读调用栈](../../lessons/phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md)
- **包名**：`@ts-expert/demo-l03-d02-reading-stack-trace`
- **单一教学目标**：用一条清晰的 4 层同步函数调用链，直观看见调用栈“后进先出”的入栈出栈轨迹，并完整解剖 Node.js 原生 `Error.stack` 报错堆栈，练就 3 秒跳过系统帧、锁定业务源头的读栈基本功。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run typecheck

# 2. 运行本 Demo 查看调用栈轨迹与完整 Error.stack 解剖
pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出如下结构（注：`Error.stack` 中的绝对路径盘符与目录会显示你本机实际存放仓库的位置，函数调用顺序与行号列号完全一致）：

```text
=== 实验 1：正常订单的调用栈“叠盘子”入栈与出栈顺序 ===
[入栈 1] -> 进入 runOrderPipeline (订单 ORD-2026-001)
  [入栈 2] -> 进入 processOrderCheckout
    [入栈 3] -> 进入 validateOrderPricing
      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = 0.8)
      [出栈 4] <- 离开 assertValidDiscountRate（校验通过）
    [出栈 3] <- 离开 validateOrderPricing
  [出栈 2] <- 离开 processOrderCheckout
[出栈 1] <- 离开 runOrderPipeline，实付金额：160 元

=== 实验 2：非法折扣率触发异常，解剖真实 Error Stack Trace ===
[入栈 1] -> 进入 runOrderPipeline (订单 ORD-2026-999)
  [入栈 2] -> 进入 processOrderCheckout
    [入栈 3] -> 进入 validateOrderPricing
      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = 1.5)

捕获到运行时异常名称：Error
异常原因说明：非法折扣率：期望在 (0, 1] 之间，实际收到 1.5

--- 下面是 Node.js 拍下的原始报错堆栈（Error.stack）---
Error: 非法折扣率：期望在 (0, 1] 之间，实际收到 1.5
    at assertValidDiscountRate (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13:11)
    at validateOrderPricing (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:21:3)
    at processOrderCheckout (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:28:3)
    at runOrderPipeline (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:37:23)
    at <anonymous> (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:57:3)
    at ModuleJob.run (node:internal/modules/esm/module_job:303:25)
    at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:663:26)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:99:5)
--- 堆栈结束 ---

侦探读栈三步速查：
  1. 第 1 帧（assertValidDiscountRate）：直接抛出异常的案发现场
  2. 顺着往下读（validateOrderPricing -> processOrderCheckout -> runOrderPipeline）：逐层追溯是谁调用进来的
  3. 忽略带 node:internal 或 tsx 内部路径的系统帧，直奔自己项目文件与上游入参！
```

---

## 3. 代码结构说明

- `src/index.ts`（共 72 行）：定义 4 层同步调用函数（`runOrderPipeline` → `processOrderCheckout` → `validateOrderPricing` → `assertValidDiscountRate`），先用正常订单展示入栈/出栈镜像顺序，再用非法折扣率 `1.5` 触发 `throw new Error(...)`，经 `try...catch`（含 `instanceof Error` 与非标准异常 `else` 兜底）捕获后原样打印 `error.stack`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 平时我们用 `try...catch` 接住了异常让程序体面收场；现在通过两组实验，亲手体验“未捕获异常炸屏崩溃”与“上游参数联动影响堆栈”。

### 实验 1：临时移除 `try...catch`，直面未捕获异常崩溃堆栈
1. **改动位置**：打开 `src/index.ts` 第 `56–72` 行
2. **临时修改**：将整个 `try { ... } catch (error) { ... }` 块临时替换为单行：
   ```ts
   runOrderPipeline(brokenOrder);
   ```
   并保存文件。
3. **执行命令**：`pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run start`
4. **预期观察到的报错关键词与崩溃退出（退出码变为 `1`；实际盘符路径与 `Node.js` 版本号视本机环境而定）**：
   ```text
   E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13
       throw new Error(`非法折扣率：期望在 (0, 1] 之间，实际收到 ${rate}`);
             ^


   Error: 非法折扣率：期望在 (0, 1] 之间，实际收到 1.5
       at assertValidDiscountRate (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:13:11)
       at validateOrderPricing (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:21:3)
       at processOrderCheckout (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:28:3)
       at runOrderPipeline (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:37:23)
       at <anonymous> (E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace\src\index.ts:56:1)
       at ModuleJob.run (node:internal/modules/esm/module_job:303:25)
       at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:663:26)
       at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:99:5)

   Node.js v24.0.0
   E:\workspace\TypescriptExpert\demos\L03-D02-reading-stack-trace:
    ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  @ts-expert/demo-l03-d02-reading-stack-trace@0.1.0 start: `tsx src/index.ts`
   Exit status 1
   ```
5. **背后原理**：当异常沿着调用栈一路向上冒泡却没有任何 `try...catch` 接住它时，Node.js 会立刻中止整个进程（返回非零退出码 `1`），并借助 `tsx` 提供的 **Source Map（源码映射）** 把精确到原始 `.ts` 文件第 `13` 行第 `11` 列（`^` 正指在 `new` 上）的案发代码与完整调用链打印到终端。
6. **还原代码**：恢复原来的第 `56–72` 行 `try...catch` 代码块并保存，再执行 `pnpm run verify:lesson -- L03` 确认恢复全绿。

### 实验 2：修改上游入参，验证“改源头数据 → 报错变化与恢复正常出栈”
1. **改动位置**：打开 `src/index.ts` 第 `53` 行（`discountRate: 1.5`）
2. **第 1 步（改为另一个非法值）**：将 `1.5` 临时改为 `-0.2` 并保存，执行 `pnpm --filter @ts-expert/demo-l03-d02-reading-stack-trace run start`。
   - **预期观察**：依然在 `src\index.ts:13:11` 抛出异常，但原因变为 `非法折扣率：期望在 (0, 1] 之间，实际收到 -0.2`，印证第 13 行只是尽责拦截的“安检员”。
3. **第 2 步（改为合法值）**：将 `-0.2` 临时改为 `0.85` 并保存，重新运行 `start`。
   - **预期观察**：异常完全消失，实验 2 顺畅走完 4 层对称入栈与出栈，末尾打印 `[出栈 1] <- 离开 runOrderPipeline，实付金额：170 元`。
4. **还原代码**：将第 `53` 行改回 `1.5` 并保存，运行 `pnpm run verify:lesson -- L03` 确认恢复原样全绿。
