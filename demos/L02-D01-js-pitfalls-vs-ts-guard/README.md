# 最小化独立 Demo：`L02-D01` — `纯 JS 线上炸雷 vs TypeScript 保存即拦截`

- **关联课程**：[L02 - TypeScript 为什么存在？编译期检查 vs 运行时执行](../../lessons/phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/02-lesson.md)
- **包名**：`@ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard`
- **单一教学目标**：剥离一切业务噪音，用同一套“电商订单算账”逻辑，对比纯 JavaScript 如何在运行时静默算错/崩溃，以及 TypeScript 如何把同类错误提前拦截在运行之前。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 0. 先看反例：运行纯 JavaScript 版本，亲眼目睹 3 个隐蔽业务坑
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start:js

# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck

# 2. 运行 TypeScript 安全版查看控制台输出
pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start
```

---

## 2. 预期输出

### 纯 JavaScript 反例版（`start:js`）输出：

```text
=== 坑 1：价格被当成文字拼接（静默算错，不报错！） ===
期望应收：150 元
实际算出：10050 元（静默算错，程序根本没报警！）

=== 坑 2：字段名少打一个字母（静默算出 NaN，不报错！） ===
期望小计：598 元
实际算出：NaN 元（把 NaN 打在账单上太吓人了！）

=== 坑 3：缺少字段还调用方法（直接运行时崩溃！） ===
运行时惨遭崩溃：TypeError: Cannot read properties of undefined (reading 'toUpperCase')
```

### TypeScript 安全版（`start`）输出：

```text
=== 场景 1：强类型数字加法（杜绝文字拼接） ===
应收总额：150 元（类型绝对安全）

=== 场景 2：订单蓝图约束字段名（拼错立刻编译拦截） ===
商品「机械键盘」小计：598 元

=== 场景 3：强制要求必填买家姓名（杜绝运行时崩溃） ===
规范化买家姓名：ALICE
```

---

## 3. 代码结构说明

- `src/js-pitfalls.mjs`：纯原生 JavaScript 反例对照脚本，真实复现字符串隐式拼接（`"10050"`）、属性拼错静默算出 `NaN`、以及访问 `undefined` 触发运行时 `TypeError` 崩溃。
- `src/index.ts`：同样 3 个业务场景的严格 TypeScript 版本，使用 `: number`、`: string` 与 `type Order` 蓝图守住数据契约。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查（仅检查 `src/**/*.ts`）。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 究竟在运行前替你拦下了哪些线上事故。

### 实验 1：故意把 `price` 拼错成 `pric`（复现纯 JS 坑 2）
1. **改动位置**：打开 `src/index.ts` 第 `36` 行
2. **临时修改**：将 `keyboardOrder.price` 改为 `keyboardOrder.pric` 并按 `Ctrl + S`（macOS 为 `Cmd + S`）保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(36,36): error TS2551: Property 'pric' does not exist on type 'Order'. Did you mean 'price'?
   ```
5. **背后原理**：在纯 JS 里写错一个字母不会报错，反而悄无声息地算出 `NaN` 账单；而 TypeScript 对照 `Order` 蓝图立刻发现不存在 `pric` 字段，甚至贴心提示你是不是想写 `price`。
6. **还原代码**：改回 `keyboardOrder.price` 并保存，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：故意漏填必填字段 `customerName`（复现纯 JS 坑 3）
1. **改动位置**：打开 `src/index.ts` 第 `33` 行
2. **临时修改**：临时删除 `customerName: "alice",` 这一行并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(29,7): error TS2741: Property 'customerName' is missing in type '{ itemName: string; price: number; quantity: number; }' but required in type 'Order'.
   ```
5. **背后原理**：因为 `Order` 蓝图规定 `customerName` 是必填的字符串字段，漏写之后 TypeScript 直接在编译期拦停，彻底杜绝了运行时调用 `.toUpperCase()` 惨遭 `TypeError` 崩溃的线上事故。
6. **还原代码**：补回 `customerName: "alice",` 并保存，再次运行 `typecheck` 确认恢复无报错。
