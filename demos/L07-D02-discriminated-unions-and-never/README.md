# 最小化独立 Demo：`L07-D02` — 可辨识联合与 `never` 穷尽性检查实验室

- **关联课程**：[L07 - 可辨识联合与类型收窄：把非法状态消灭在编译期](../../lessons/phase-01-ts-core/L07-discriminated-unions-and-narrowing/02-lesson.md)
- **包名**：`@ts-expert/demo-l07-d02-discriminated-unions-and-never`
- **单一教学目标**：用极简支付单状态机对比“布尔标志位拼凑出非法状态漏洞”与“可辨识联合 + `switch` + `assertNever` 穷尽性检查”，亲眼见证新增状态时编译期自动报警的工程安全网。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：反面教材——布尔标志位放行自相矛盾的非法状态 ===
荒谬对象竟通过编译：orderId=ORD-BUG-001, isPaid=true, isFailed=true, paidAt=undefined, failReason=银行卡余额不足

=== 实验 2：可辨识联合——互斥状态卡片精准渲染（零冗余判空） ===
  [ORD-101] 待支付（截止时间：2026-12-12 22:00）
  [ORD-102] 已支付（交易号：TXN-889901，时间：2026-12-12 21:30）
  [ORD-103] 支付失败（原因：单笔支付超过限额）
  [ORD-104] 已退款 ¥128.00（时间：2026-12-12 21:45）

=== 实验 3：void 分发函数 + never 穷尽检查审计输出 ===
  [AUDIT] ORD-101 -> WAIT
  [AUDIT] ORD-102 -> OK (TXN-889901)
  [AUDIT] ORD-103 -> FAIL (单笔支付超过限额)
  [AUDIT] ORD-104 -> REFUND (12800 分)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组对照实验（布尔标志位拼出荒谬状态反例、4 态可辨识联合 `PaymentState` + `describePayment`、无返回值 `printAuditBadge` 的 `switch` + `assertNever` 穷尽性检查）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查（含 `noFallthroughCasesInSwitch` 与 `noImplicitReturns`）。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 底层究竟在保护什么。

### 实验 1：向 `PaymentState` 新增一种支付状态，体验 `assertNever` 自动报警
1. **改动位置**：打开 `src/index.ts` 第 `48` 行
2. **临时修改**：将
   `type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment;`
   改为
   `type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment | { readonly status: "cancelled"; readonly cancelledBy: string };`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(66,26): error TS2345: Argument of type '{ readonly status: "cancelled"; readonly cancelledBy: string; }' is not assignable to parameter of type 'never'.
   src/index.ts(86,19): error TS2345: Argument of type '{ readonly status: "cancelled"; readonly cancelledBy: string; }' is not assignable to parameter of type 'never'.
   ```
5. **背后原理**：当所有 4 种已知状态都在前面 `case` 被处理完时，落到 `default` 的类型集合只剩空集 `never`，可以安全传给 `assertNever(state, ...)`。一旦新增第 5 种 `"cancelled"` 状态却漏改了 `switch`，`default` 处就不再是 `never` 而是残留的 `"cancelled"` 分支，编译器立刻在有返回值和 `void` 两处 `switch` 同时亮起红灯，把漏写分支消灭在上线前！
6. **还原代码**：改回原样，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：尝试给“待支付”状态强行混入“已支付时间”字段
1. **改动位置**：打开 `src/index.ts` 第 `96` 行
2. **临时修改**：将
   `{ status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00" },`
   改为
   `{ status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00", paidAt: "2026-12-12" },`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l07-d02-discriminated-unions-and-never run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(96,75): error TS2353: Object literal may only specify known properties, and 'paidAt' does not exist in type 'PendingPayment'.
   ```
5. **背后原理**：因为 `status: "pending"` 锁定了这张卡片属于 `PendingPayment`，而该接口根本不允许出现 `paidAt` 属性，编译器直接把这种“未付款却带付款时间”的非法数据挡在门外。
6. **还原代码**：改回原样，再次运行 `typecheck` 确认恢复无报错。
