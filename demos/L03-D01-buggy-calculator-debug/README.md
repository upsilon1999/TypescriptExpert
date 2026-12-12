# 最小化独立 Demo：`L03-D01` — `电商账单计算器 · VS Code 断点侦探靶场`

- **关联课程**：[L03 - 像侦探一样查错：VS Code 断点调试与阅读调用栈](../../lessons/phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md)
- **包名**：`@ts-expert/demo-l03-d01-buggy-calculator-debug`
- **单一教学目标**：剥离网络与界面噪音，提供一个“TS 编译期 100% 合法通过、但故意埋有 3 个隐蔽逻辑 Bug”的小计算器靶场，专门训练 VS Code 断点、单步控制（`F10`/`F11`/`Shift+F11`/`F5`）、Variables 面板与条件断点排错能力。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（注意：逻辑 Bug 不会触发静态类型报错！）
pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck

# 2. 运行本 Demo 查看 4 笔测试订单的巡检对比结果
pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run start
```

> **如何启动断点调试？**
> - **方式 A（推荐零配置）**：在 VS Code 按 `Ctrl + Shift + P`（macOS 为 `Cmd + Shift + P`）输入 `JavaScript Debug Terminal` 打开调试终端，在 `src/index.ts` 行号左侧点下小红点，然后直接敲上面的 `start` 命令即可自动命中断点。
> - **方式 B（一键 F5）**：仓库已预置 `.vscode/launch.json`，在 VS Code 左侧点“运行和调试（虫子图标）”，顶部下拉选中 **`调试 L03-D01：电商账单计算器断点靶场`**，按 `F5` 启动。

---

## 2. 预期输出

默认靶场状态（尚未修复 3 个逻辑 Bug）运行时，你的终端应输出与下面完全一致的结果：

```text
=== L03-D01：电商账单计算器 · 断点侦探靶场 ===

案件 1（正常基线：1 件 80 元，非会员）
  预期实付：92 元 | 当前算出：92 元
  校验结论：✅ 与预期一致

案件 2（多件购买：2 件 60 元，非会员）
  预期实付：120 元 | 当前算出：72 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

案件 3（临界满额：1 件 100 元，非会员）
  预期实付：100 元 | 当前算出：112 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

案件 4（会员 8 折：1 件 200 元，会员）
  预期实付：160 元 | 当前算出：40 元
  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）

=== 巡检汇总：共检测 4 笔订单，发现 3 处金额异常 ===
提示：请按 L03 教程在 VS Code 打上红点断点，像侦探一样逐个捉出真凶！
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `calculateSubtotal`（埋有 Bug 1：漏乘商品数量）、`calculateShippingFee`（埋有 Bug 2：免邮临界判断少写 `=`）、`applyMemberDiscount`（埋有 Bug 3：会员 8 折错把折后价当减免额减掉）、`calculateOrderTotal` 总装配函数，以及 4 笔确定性对照订单案件。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 本 Demo 包含两组互补实验：先亲手修复 3 个逻辑 Bug 验证翻绿，再故意制造 1 个编译期类型错误，彻底分清“编译器护栏”与“断点调试器”的分工边界！

### 实验 1：用调试器捉出 3 个逻辑 Bug 并临时修复验证
1. **改动位置**：打开 `src/index.ts`，在调试器确认根因后依次临时修改 3 处：
   - 第 `23` 行：`subtotal = subtotal + item.unitPrice;` → 改为 `subtotal = subtotal + item.unitPrice * item.quantity;`
   - 第 `31` 行：`if (subtotal > 100) {` → 改为 `if (subtotal >= 100) {`
   - 第 `41` 行：`const discountAmount = subtotal * 0.8;` → 改为 `const discountAmount = subtotal * 0.2;`
2. **执行命令**：
   ```powershell
   pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck
   pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run start
   ```
3. **预期观察到的翻绿输出**：
   ```text
   === 巡检汇总：共检测 4 笔订单，发现 0 处金额异常 ===
   ```
   （案件 1~4 全部显示 `✅ 与预期一致`，实付分别为 `92`、`120`、`100`、`160` 元。）
4. **背后原理**：语法和类型完全正确的代码依然会算错业务公式，靠盲猜极易漏掉临界值或公式方向，只有靠断点停住程序、观察每步变量真值，才能一锤定音。
5. **还原代码**：演练完成后请将这 3 行改回靶场初始状态并保存，便于后续复盘或重新练习（也可直接跑 `pnpm run verify:lesson -- L03` 确认校验通过）。

### 实验 2：故意传入字符串参数，对比“编译期报错”与“逻辑 Bug”的边界
1. **改动位置**：打开 `src/index.ts` 第 `50` 行
2. **临时修改**：将 `const shippingFee = calculateShippingFee(subtotal);` 改为 `const shippingFee = calculateShippingFee("100");` 并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l03-d01-buggy-calculator-debug run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(50,44): error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
   ```
5. **背后原理**：TypeScript 编译器（`tsc --noEmit`）擅长在编译期拦住“把文字传给数字入口”这类**类型不匹配**；但它看不懂你心里想的是“8 折减 20% 还是减 80%”——这类**业务逻辑错误**必须靠断点调试器和自动化测试守住。
6. **还原代码**：改回 `calculateShippingFee(subtotal)` 并保存，再次运行 `typecheck` 确认恢复无报错。
