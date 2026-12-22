# 最小化独立 Demo：`L41-D01` — Vibe Coding vs Spec 驱动四层安全网对照实验室

- **关联课程**：[L41 - 【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理](../../lessons/phase-06-quality-ops-and-ai-engineering/L41-ai-spec-driven-dev-and-code-review/02-lesson.md)
- **包名**：`@ts-expert/demo-l41-d01-spec-driven-ai-guardrails`
- **单一教学目标**：用同一份 6 项工单 SLA 超时验收矩阵，直观对照“模糊一句话 Vibe Coding 产物”与“Spec + 运行时契约守卫 + 严格 TS 引擎”的缺陷拦截差距。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run typecheck

# 2. 运行 Vitest 自动化验收测试
pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run test

# 3. 运行本 Demo 查看控制台对照报告
pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Vibe Coding（无 Spec / 无边界校验）跑 Spec 验收矩阵 ===
通过率: 1/6 | 失败用例: AC-02, AC-03, AC-04, AC-05, AC-06

=== 实验 2：Spec + 运行时契约守卫 + 严格 TS 引擎跑同一份验收矩阵 ===
通过率: 6/6 | 失败用例: 无（全绿放行）
```

---

## 3. 代码结构说明

- `src/index.ts`：包含反例 `evaluateSlaVibeCoding`、运行时边界守卫 `parseSlaSpecInput`、Spec 驱动实现 `evaluateSlaBySpec` 及 6 项 `SPEC_ACCEPTANCE_MATRIX` 验收矩阵。
- `src/index.test.ts`：3 条 Vitest 自动化单元测试，锁定正常路径、边界条件、终态豁免与非法入参校验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解编译器与自动化测试门禁是如何替你拦住 AI 随机幻觉的。

### 实验 1（编译期）：AI 凭记忆编造不存在的状态字面量
1. **改动位置**：打开 `src/index.ts` 第 `89` 行
2. **临时修改**：将 `return { ok: true, level: "breached", remainingMinutes: 0 };` 改为 `return { ok: true, level: "timeout", remainingMinutes: 0 };`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(89,24): error TS2322: Type '"timeout"' is not assignable to type 'SlaLevel'.
   ```
5. **背后原理**：`SlaLevel` 联合类型将合法状态锁死在编译期，AI 一旦产生命名幻觉（如把 `"breached"` 写成 `"timeout"`），在运行前 0.5 秒就被编译器直接拒之门外。
6. **还原代码**：改回 `"breached"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2（运行期）：实现时漏掉 `"archived"` 终态豁免规则
1. **改动位置**：打开 `src/index.ts` 第 `83` 行
2. **临时修改**：将 `if (input.status === "done" || input.status === "archived") {` 改为 `if (input.status === "done") {`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L41-D01: Vibe Coding vs Spec 驱动四层安全网 > Spec 驱动实现 6/6 全绿通过完整验收矩阵
   AssertionError: expected 5 to be 6 // Object.is equality
   ```
5. **背后原理**：编译器无法替你判断“已归档工单是否需要告警”这种业务规则；将 Spec 中的验收矩阵固化为 Vitest 测试，才能在几毫秒内自动截住业务回归漏洞。
6. **还原代码**：补回 `|| input.status === "archived"`，再次运行 `test` 确认恢复 3/3 全绿。
