# 最小化独立 Demo：`L41-D02` — 含 5 处隐蔽缺陷的 AI 全栈 PR 审查靶场

- **关联课程**：[L41 - 【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理](../../lessons/phase-06-quality-ops-and-ai-engineering/L41-ai-spec-driven-dev-and-code-review/02-lesson.md)
- **包名**：`@ts-expert/demo-l41-d02-ai-pr-security-review-lab`
- **单一教学目标**：在实战靶场中串联静态扫描与动态并发攻防，完整揭露并拦截 AI 生成全栈 PR 中最隐蔽的 5 类高危缺陷（类型逃生舱、跨租户 IDOR、TOCTOU 竞态超卖、SQL 拼接注入、静默吞错与永真测试）。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l41-d02-ai-pr-security-review-lab run typecheck

# 2. 运行 Vitest 靶场攻防单测
pnpm --filter @ts-expert/demo-l41-d02-ai-pr-security-review-lab run test

# 3. 运行本 Demo 查看带病 PR vs 修复 PR 审查报告
pnpm --filter @ts-expert/demo-l41-d02-ai-pr-security-review-lab run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：审查“含 5 处隐蔽缺陷的 AI PR”靶场（静态扫描 + 动态攻防） ===
- [HIGH] DEFECT_1_TYPE_ESCAPE_HATCH: 检测到类型逃生舱（as unknown as / 强转 any / 忽略编译注解），绕过编译器与运行时边界校验
- [CRITICAL] DEFECT_2_CROSS_TENANT_IDOR: 按 ID 查库未校验 tenantSlug 归属，存在跨租户 IDOR 越权数据泄露风险
- [CRITICAL] DEFECT_3_NON_ATOMIC_TOCTOU: 高并发扣减出现 TOCTOU 超卖：初始配额 1，实际成功 3 次，余额跌至 -2
- [CRITICAL] DEFECT_4_SQL_STRING_INJECTION: 检测到模板字符串直接拼接 SQL（${...}），存在 SQL 注入漏洞，必须改用参数化占位符 $1/$2
- [HIGH] DEFECT_5_SWALLOWED_ERROR_AND_WEAK_TEST: 检测到空 catch {} 静默吞异常或 it.skip / 永真断言，属于高危质量门禁放水
审查裁决: BLOCKED（共拦截 5/5 处高危缺陷）

=== 实验 2：复审“人工深度 Review 修复后 PR” ===
参数化 SQL 占位符校验: SELECT id, title FROM tasks WHERE tenant_slug = $1 AND title ILIKE $2 | params=["acme-eng","%支付' OR '1'='1%"]
审查裁决: APPROVED（0 处高危漏洞，允许合入）
```

---

## 3. 代码结构说明

- `src/index.ts`：包含带病 AI PR 与修复版 PR 文本样本、参数化 SQL 构造器 `buildSafeTaskQuery`、TOCTOU vs CAS 并发配额攻防函数 `simulateConcurrentQuotaSpend` 以及静态+动态双检门禁 `reviewAiPullRequest`。
- `src/index.test.ts`：3 条 Vitest 自动化测试，锁定 5 项缺陷全部拦截、修复版零告警通过以及并发超卖与 CAS 原子锁的量化结果。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1（编译期）：向强类型参数化 SQL 构造器误传错误类型的租户标识
1. **改动位置**：打开 `src/index.ts` 第 `154` 行
2. **临时修改**：将 `const safeQuery = buildSafeTaskQuery("acme-eng", "支付' OR '1'='1");` 改为 `const safeQuery = buildSafeTaskQuery(12345, "支付' OR '1'='1");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l41-d02-ai-pr-security-review-lab run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(154,40): error TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.
   ```
5. **背后原理**：将 SQL 构造封装为强类型函数后，不仅彻底消灭字符串拼接注入，连参数类型传错也能在编译期立刻暴露。
6. **还原代码**：改回 `"acme-eng"`，重新运行 `typecheck` 确认恢复无报错。

### 实验 2（运行期）：在修复版 PR 中偷偷塞回 `as any` 类型逃生舱
1. **改动位置**：打开 `src/index.ts` 第 `41` 行
2. **临时修改**：将 `"  return RequestSchema.parse(JSON.parse(raw));",` 改为 `"  return JSON.parse(raw) as any;",`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l41-d02-ai-pr-security-review-lab run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L41-D02: AI 生成全栈 PR 5 大隐蔽缺陷审查靶场 > 经人工深度 Review 修复后的 PR 必须 0 缺陷通过且参数化 SQL 隔离注入载荷
   "code": "DEFECT_1_TYPE_ESCAPE_HATCH",
   ```
5. **背后原理**：把高频 AI 反模式固化为自动化静态门禁后，即便人工 Review 走神，CI 依然能在毫秒级自动拦截重新潜入的类型逃生舱。
6. **还原代码**：改回 `"  return RequestSchema.parse(JSON.parse(raw));",`，重新运行 `test` 确认恢复 3/3 全绿。
