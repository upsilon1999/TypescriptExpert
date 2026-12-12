# 最小化独立 Demo：`L02-D02` — `编译期检查 vs 运行时执行（类型擦除真相实验）`

- **关联课程**：[L02 - TypeScript 为什么存在？编译期检查 vs 运行时执行](../../lessons/phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/02-lesson.md)
- **包名**：`@ts-expert/demo-l02-d02-compile-time-vs-runtime`
- **单一教学目标**：剥离一切业务噪音，用一次双命令对照实验亲手证明“类型擦除”真相，以及为什么 `tsx` 能跑通绝不代表代码没有类型 Bug。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（编译期安检）
pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run typecheck

# 2. 运行本 Demo 查看控制台输出（运行时执行）
pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：正常通过编译期安检后的运行时计算 ===
计算结果：150
运行时的真实数据类型 (typeof total)：number

=== 实验 2：运行时“类型擦除”真相观察 ===
运行时对象的真实字段清单：unitPrice, shippingFee, total
真相：源码里的 PriceSummary 与 : number 已在运行前被彻底擦除，零运行时残留。
```

---

## 3. 代码结构说明

- `src/index.ts`：定义 `PriceSummary` 类型蓝图与强类型 `calculateOrderTotal` 函数，分两段演示正常计算结果以及运行时的真实字段与 `typeof` 表现。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 这是本课最具颠覆性的实验：把同一处类型错误分别交给 `typecheck`（`tsc --noEmit`）和 `start`（`tsx`），亲眼见证编译期与运行时的边界！

### 实验 1：故意传字符串 `"100"`，对比 `typecheck` 拦停 vs `tsx` 放行
1. **改动位置**：打开 `src/index.ts` 第 `22` 行
2. **临时修改**：将 `const total = calculateOrderTotal(100, 50);` 改为 `const total = calculateOrderTotal("100", 50);` 并按 `Ctrl + S`（macOS 为 `Cmd + S`）保存
3. **第 1 步执行编译期安检**：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run typecheck
   ```
   **预期观察到的报错关键词**：
   ```text
   src/index.ts(22,35): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
   ```
4. **第 2 步故意跳过安检、强行运行 `start`（底层为 `tsx`）**：
   ```powershell
   pnpm --filter @ts-expert/demo-l02-d02-compile-time-vs-runtime run start
   ```
   **预期观察到的震撼输出（竟然没有报错，但算错了！）**：
   ```text
   === 实验 1：正常通过编译期安检后的运行时计算 ===
   计算结果：10050
   运行时的真实数据类型 (typeof total)：string
   ```
5. **背后原理**：TypeScript 的类型标注（`: number`）只在**编译期**给 `tsc` 做静态检查用；代码交给 `tsx` 运行时，所有 `: number` 会被直接擦除（Type Erasure），变成纯 JS 交给 Node.js 执行——所以跳过 `tsc --noEmit` 直接运行 `tsx` 会放行类型 Bug，静悄悄算出 `"10050"`！
6. **还原代码**：改回 `calculateOrderTotal(100, 50)` 并保存，再次运行 `typecheck` 和 `start` 确认恢复无报错且结果回到 `150`。
