# 最小化独立 Demo：`L05-D02` — `unknown` 安全门卫 vs `any` 毒药传染实验室

- **关联课程**：[L05 - 类型是值的集合：基础类型、字面量类型、联合与交叉](../../lessons/phase-01-ts-core/L05-types-as-sets-unions-intersections/02-lesson.md)
- **包名**：`@ts-expert/demo-l05-d02-unknown-vs-any`
- **单一教学目标**：剥离业务噪音，正面对比 `any`（关闭安检并传染下游，编译全绿但运行崩溃）与 `unknown`（接收任何未知值但强制先做 `typeof` 安检收窄），彻底建立“严禁随意 `any`”的工程敬畏。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：any 毒药实况——关闭安检并向下游传染 ===
[any 传入字符串] 侥幸成功 -> "COFFEE"
[any 传入数字] 运行时当场崩溃！捕获异常：TypeError: downstream.trim is not a function

=== 实验 2：unknown 安全门卫——先安检收窄再使用 ===
[unknown 传入 "  coffee  "] -> 文本标签：COFFEE
[unknown 传入 2026]         -> 数字编号：#2026
[unknown 传入 null]         -> （空值 null，已安全拦截）
[unknown 传入 true]         -> （其他未知类型，已安全兜底）
```

---

## 3. 代码结构说明

- `src/index.ts`：包含两组对照实验——实验 1 的反例函数使用本仓库教学豁免标记 `// @ts-expert-allow-any:` 演示 `any` 向下游变量传染并触发运行时 `TypeError`；实验 2 使用 `unknown` 配合 `typeof` 与 `=== null` 安全收窄。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 `unknown` 为什么能救命、而 `any` 为什么是埋雷。

### 实验 1：跳过安检直接操作 `unknown`，体验门卫瞬间拦截（`TS18046`）
1. **改动位置**：打开 `src/index.ts` 第 `25` 行
2. **临时修改**：取消该行注释，将其改为 `console.log(rawInput.toUpperCase());` 并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(25,15): error TS18046: 'rawInput' is of type 'unknown'.
   ```
5. **背后原理**：`unknown` 是安全全集，任何未知外部数据都能先装进来，但在没有经过 `typeof` 等安检分支验明正身之前，TypeScript 严禁你调用它的任何方法。
6. **还原代码**：先别急着还原，可以顺手继续做下面的实验 2；如果只做实验 1，请把第 `25` 行重新注释掉并运行 `typecheck` 恢复无报错。

### 实验 2：把 `unknown` 改成 `any`“消除红线”，亲眼见证线上炸雷（`TypeError`）
1. **改动位置**：保留实验 1 取消注释后的第 `25` 行，同时打开 `src/index.ts` 第 `23` 行
2. **临时修改**：将 `function formatSafeInput(rawInput: unknown): string {` 临时改为 `function formatSafeInput(rawInput: any): string {` 并保存
3. **执行命令**：依次执行 `typecheck` 与 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run typecheck
   pnpm --filter @ts-expert/demo-l05-d02-unknown-vs-any run start
   ```
4. **预期观察到的现象与报错关键词**：
   - `typecheck` 竟然**零报错静默通过**！
   - 运行 `start` 处理到第 `48` 行传入数字 `2026` 时当场崩溃退出：
   ```text
   TypeError: rawInput.toUpperCase is not a function
       at formatSafeInput (.../demos/L05-D02-unknown-vs-any-contagion/src/index.ts:25:24)
   ```
5. **背后原理**：把 `unknown` 改成 `any` 并没有修好任何问题，只是把安检警报器强行断电，让类型错误逃过编译期，最终在运行时把整个程序炸停。
6. **还原代码**：将第 `23` 行改回 `rawInput: unknown`，并把第 `25` 行重新注释为 `// console.log(rawInput.toUpperCase());` 保存；执行 `pnpm run verify:lesson -- L05` 确认全部恢复绿灯！
