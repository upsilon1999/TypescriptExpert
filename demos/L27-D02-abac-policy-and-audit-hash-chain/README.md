# 最小化独立 Demo：`L27-D02` — ABAC 审批策略引擎与防篡改审计哈希链

- **关联课程**：[L27 - 企业级权限模型（RBAC/ABAC）与全链路审计日志](../../lessons/phase-04-enterprise-nestjs/L27-rbac-abac-and-audit-logging/02-lesson.md)
- **包名**：`@ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain`
- **单一教学目标**：零框架纯 TypeScript + `node:crypto` 演练 ABAC 实体属性决策（禁止自审 SoD + 金额阈值分层）与 `Append-Only` SHA-256 审计哈希链的事后防篡改验真。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run typecheck

# 2. 运行 Vitest 自动化测试
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== L27-D02 实验 1：ABAC 审批策略决策 ===
1. 经理自审自己的 5,000 元单  -> allowed=false (违反职责分离（SoD）：禁止审批自己提交的订单)
2. 经理审他人 8,000 元单      -> allowed=true
3. 经理审他人 15,000 元大单   -> allowed=false (经理审批额度上限为 10,000 元，大额订单需由财务审批)
4. 财务审他人 15,000 元大单   -> allowed=true

=== L27-D02 实验 2：Append-Only 审计哈希链与防篡改验真 ===
  #1 [ORDER_CREATED] prev=GENESIS -> hash=03c48b403aca9cb2
  #2 [ORDER_APPROVED] prev=03c48b403aca9cb2 -> hash=317fe11513f23a72
  #3 [ORDER_APPROVED] prev=317fe11513f23a72 -> hash=94d48c6aa7b21699
正常账本验真: valid=true
篡改 #2 金额后验真: valid=false, brokenAtSeq=2
```

---

## 3. 代码结构说明

- `src/index.ts`：包含纯函数 ABAC 策略 `evaluateOrderApproval()` 与 `Append-Only` 审计账本 `AuditLedger`（仅提供 `append`/`getEntries`/`verifyChain`，刻意不提供修改与删除方法）。
- `src/index.test.ts`：3 条 Vitest 自动化测试，验证禁止自审、金额阈值分工、正常链验真与篡改后精准定位断裂序号。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手破坏 ABAC 守卫和哈希链重算逻辑，观察测试如何立刻捕获舞弊风险与静默篡改。

### 实验 1：注释掉职责分离（SoD）禁止自审守卫
1. **改动位置**：打开 `src/index.ts` 第 `23–25` 行
2. **临时修改**：注释掉 `if (actor.id === order.requesterId) { ... }` 分支
3. **执行命令**：`pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D02: ABAC 策略引擎与防篡改审计哈希链 > 职责分离（SoD）禁止经理审批自己提交的订单
   AssertionError: expected true to be false // Object.is equality
   - Expected: false
   + Received: true
   ```
5. **背后原理**：单靠 RBAC 只能判断“你是经理，你有审批权限”，但无法判断“这张单是不是你自己建的”。去掉 ABAC 的主体-资源归属比对后，经理就能“自己提单、自己秒批”，直接击穿企业内控红线。
6. **还原代码**：取消注释，重跑 `test` 确认恢复全绿。

### 实验 2：削弱哈希链验真（只查 `prevHash` 不重算本条内容摘要）
1. **改动位置**：打开 `src/index.ts` 第 `82` 行
2. **临时修改**：将 `if (item.prevHash !== expectedPrev || computeEntryHash(base) !== entryHash)` 临时改为 `if (item.prevHash !== expectedPrev)`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l27-d02-abac-policy-and-audit-hash-chain run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D02: ABAC 策略引擎与防篡改审计哈希链 > Append-Only 哈希链正常验真通过，篡改任意历史记录后立即定位断裂序号
   AssertionError: expected { valid: true } to deeply equal { valid: false, brokenAtSeq: 2 }
   ```
5. **背后原理**：如果只比对链指针 `prevHash` 而不对每条记录的当前业务内容重算 SHA-256 摘要，攻击者只需改 `afterSnapshot.totalCents` 而不动哈希列，就会彻底逃过验真。真正完整的防篡改校验必须“既验链头 `prevHash`，又验本条摘要 `computeEntryHash(base)`”。
6. **还原代码**：恢复完整 `if` 判断，重跑 `test` 确认恢复全绿。
