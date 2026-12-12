# 最小化独立 Demo：`L01-D01` — `你的第一行会说话的 TypeScript 程序`

- **关联课程**：[L01 - 代码到底是怎么跑起来的？开发环境零踩坑搭建](../../lessons/phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md)
- **包名**：`@ts-expert/demo-l01-d01-first-talking-ts-program`
- **单一教学目标**：剥离一切业务噪音，亲手完成“源代码 → `tsc` 类型检查 → `tsx` 交给 Node.js 执行 → 终端按顺序打印结果”的完整闭环，并通过主动改错学会读懂第一条报错信息。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：你的第一行会说话的 TypeScript 代码 ===
你好，TypeScript 新同学！欢迎来到 TypeScript 全栈学习之旅。
全套课程共 42 课，你正在拿下第 1 课，距离结业还有 41 课。

=== 实验 2：计算机像流水线一样从上到下执行 ===
步骤 1：读懂源代码里的文字和符号
步骤 2：按从上到下的顺序逐条算出结果
步骤 3：把结果打印到终端屏幕上给你看

=== 实验 3：检查程序是否成功到达终点 ===
状态：程序已顺利执行完毕（没有中途崩溃）。
```

---

## 3. 代码结构说明

- `src/index.ts`：分 3 个清晰实验段——实验 1 做基础变量声明与数学减法并打印问候语；实验 2 演示代码从上到下顺序执行；实验 3 打印程序安全到达终点的提示。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript / 运行时底层究竟在保护什么。

### 实验 1：故意删掉一个引号，触发语法未闭合报错
1. **改动位置**：打开 `src/index.ts` 第 `11` 行
2. **临时修改**：将 `const learnerName = "TypeScript 新同学";` 改为 `const learnerName = "TypeScript 新同学;`（删掉末尾的双引号）并按 `Ctrl + S`（macOS 为 `Cmd + S`）保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(11,37): error TS1002: Unterminated string literal.
   ```
5. **背后原理**：在代码中，成对的引号（`"..."`）用来告诉计算机“一段文字从哪开始、到哪结束”。漏掉右引号后，TypeScript 编译器（`tsc`）在扫描到第 11 行第 37 列时发现文字没有封口，直接拦截并给出精确坐标，防止程序带着残缺语句去运行。
6. **还原代码**：补回末尾双引号并保存，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：故意拼错一个变量名，体验报错信息的“贴心指路”
1. **改动位置**：打开 `src/index.ts` 第 `16` 行
2. **临时修改**：将 `${learnerName}` 改为 `${learnerNmae}`（故意把 `am` 拼成 `ma`）并保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l01-d01-first-talking-ts-program run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(11,7): error TS6133: 'learnerName' is declared but its value is never read.
   src/index.ts(16,19): error TS2552: Cannot find name 'learnerNmae'. Did you mean 'learnerName'?
   ```
5. **背后原理**：这里一次性给出了两条线索——第 16 行找不到叫 `learnerNmae` 的名字，工具甚至直接猜出了你的真实意图（`Did you mean 'learnerName'?`）；同时因为第 16 行拼错了，第 11 行定义好的 `learnerName` 变成“声明了却从未被读取”（`TS6133`）。这说明报错信息不是“批评”，而是精准的故障定位清单。
6. **还原代码**：改回 `${learnerName}` 并保存，再次运行 `typecheck` 确认恢复无报错。
