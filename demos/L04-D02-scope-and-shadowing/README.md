# 最小化独立 Demo：`L04-D02` — 词法作用域、块级作用域与变量遮蔽实验室

- **关联课程**：[L04 - 数据在内存里长什么样？值类型、引用类型与作用域心智](../../lessons/phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)
- **包名**：`@ts-expert/demo-l04-d02-scope-and-shadowing`
- **单一教学目标**：剥离一切业务噪音，用 3 组对照实验直观演示“块级作用域的单向玻璃隔离墙”、“词法作用域看定义位置而非调用位置”以及“内层手滑多写 `let` 造成变量遮蔽（Shadowing）的隐蔽逻辑坑”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck

# 2. 运行本 Demo 查看 3 组作用域实验输出
pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：块级作用域单向玻璃（内层能看外层，外层看不见内层） ===
[函数作用域] 欢迎光临 极客书店，订单金额 120 元
[if 块内] 读取内层变量：满百包邮；也能透视外层：极客书店
[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag

=== 实验 2：词法作用域看“写在哪里”，不看“在哪调用” ===
[海外结账函数内] 直接读取局部变量 defaultCurrency = "USD"
[海外结账函数内] 调用顶层函数 readDefaultCurrency() 得到 = "CNY"（依然按定义位置读顶层 CNY！）

=== 实验 3：变量遮蔽（Variable Shadowing）正反对比 ===
  [反例 if 块内] 以为改好了 -> 内层局部 finalScore = 100
反例最终返回值：80（预期 100，外层变量压根没改到！）
  [正例 if 块内] 成功改写外层 -> 外层 finalScore = 100
正例最终返回值：100（预期 100，修改生效！）
```

---

## 3. 代码结构说明

- `src/index.ts`：单文件共 72 行，依次包含 3 组作用域对照实验：
  - 第 `1–3` 行：模块顶层作用域声明 `storeName` 与 `defaultCurrency`；
  - 第 `5–18` 行（实验 1）：`printCheckoutBanner` 演示顶层 → 函数 → `if` 块级作用域的三层单向透视边界；
  - 第 `20–33` 行（实验 2）：`readDefaultCurrency` 与 `simulateOverseasCheckout` 演示词法作用域由“代码写在哪里”静态决定，不受调用位置内部的同名变量干扰；
  - 第 `35–59` 行（实验 3）：`calcScoreWithShadowingBug` vs `calcScoreCorrectly` 演示在 `if` 块内多写一个 `let` 如何触发变量遮蔽并吞掉外层更新；
  - 第 `61–72` 行：按顺序执行并打印 3 组实验结果。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手撞一次作用域编译墙，再亲手制造一次“编译全绿却算错数”的变量遮蔽 Bug，你以后写 `if`/`for` 再也不会踩坑。

### 实验 1：强闯块级作用域“单向玻璃墙”（触发 `TS2304`）
1. **改动位置**：打开 `src/index.ts` 第 `17` 行
2. **临时修改**：将
   ```ts
   console.log("[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag");
   ```
   临时改为直接尝试读取 `if` 块内声明的 `discountTag`：
   ```ts
   console.log(discountTag);
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(17,15): error TS2304: Cannot find name 'discountTag'.
   ```
5. **背后原理**：`const discountTag` 出生在 `if (...) { ... }` 划出的块级房间里，一旦走出右花括号 `}` 它就被销毁了；外层代码强行访问它会被 TypeScript 在编译期用 `TS2304` 当场拦下。
6. **还原代码**：改回原第 `17` 行并保存，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：手滑多敲一个 `let`，亲手复现“编译全绿却算错分”的变量遮蔽
1. **改动位置**：打开 `src/index.ts` 第 `54` 行（位于 `calcScoreCorrectly` 函数的 `if` 块内）
2. **临时修改**：将原本正确修改外层变量的
   ```ts
   finalScore = baseScore + 20;
   ```
   临时多加一个 `let` 变成：
   ```ts
   let finalScore = baseScore + 20;
   ```
3. **执行命令**：依次运行 `typecheck` 与 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run typecheck
   pnpm --filter @ts-expert/demo-l04-d02-scope-and-shadowing run start
   ```
4. **预期观察到的现象**：`tsc --noEmit` 完全不报错（退出码 `0`），但终端最后两行输出变成了：
   ```text
     [正例 if 块内] 成功改写外层 -> 外层 finalScore = 100
   正例最终返回值：80（预期 100，修改生效！）
   ```
5. **背后原理**：因为紧接着的第 `55` 行打印了内层 `finalScore`，所以连严格模式的未使用变量检查也没报警；但这个内层 `let finalScore` 只是 `if` 房间里的一台同名新计算器，改完一出块就销毁，外层的 `finalScore` 从头到尾都是 `80`！
6. **还原代码**：删掉第 `54` 行多余的 `let` 并保存，重跑 `start` 确认最终返回值恢复 `100`。
