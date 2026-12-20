# 最小化独立 Demo：`L29-D02` — BullMQ 异步队列、指数退避重试与死信队列（DLQ）实验室

- **关联课程**：[L29 - 性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列](../../lessons/phase-04-enterprise-nestjs/L29-redis-cache-and-bullmq-queues/02-lesson.md)
- **包名**：`@ts-expert/demo-l29-d02-bullmq-retry-and-dlq`
- **单一教学目标**：剥离真实 Redis 网络连接，对齐 BullMQ 核心契约（`add`/`attempts`/`backoff`/`delayMs`/DLQ），零依赖演示异步解耦、指数退避重试自愈、死信队列兜底与延迟任务消费端幂等。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run typecheck

# 2. 运行确定性单元测试
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 异步解耦：主请求秒回 Job ID ===
主请求立即返回: jobId=notify-job-1, 待消费数量=1（未等待发邮件！）

=== [实验 2] 指数退避重试：下游超时 2 次，第 3 次自动成功 ===
[t=0ms] email-job-1 第 1 次失败(SMTP 下游网关超时) -> 退避 1000ms 后重试
[t=1000ms] email-job-1 第 2 次失败(SMTP 下游网关超时) -> 退避 2000ms 后重试
[t=3000ms] 完成 email-job-1 (send-approval-email)，共尝试 3 次
结果 -> completed=1, dlq=0

=== [实验 3] 死信队列（DLQ）：永久失败耗尽 3 次后落入 DLQ ===
[t=0ms] webhook-job-1 第 1 次失败(目标接口返回 400 参数永久非法) -> 退避 500ms 后重试
[t=500ms] webhook-job-1 第 2 次失败(目标接口返回 400 参数永久非法) -> 退避 1000ms 后重试
[t=1500ms] webhook-job-1 耗尽 3 次重试(目标接口返回 400 参数永久非法) -> 移入 DLQ 死信队列
DLQ 保留现场 -> {"jobId":"webhook-job-1","name":"push-erp-webhook","data":{"orderId":"ord_103","recipient":"invalid-url"},"attemptsMade":3,"failedReason":"目标接口返回 400 参数永久非法"}

=== [实验 4] 延迟任务 + 消费端幂等：已审批订单自动跳过超时取消 ===
超时关单: ord_201 -> CANCELLED
幂等跳过: ord_202 当前已是 APPROVED，不会误取消
最终状态 -> ord_201=CANCELLED, ord_202=APPROVED
```

---

## 3. 代码结构说明

- `src/queue-lab.ts`：`MiniBullQueue<TData>` 核心实现与 `calculateBackoffDelayMs` 指数退避计算函数。
- `src/index.ts`：依次运行异步解耦、指数退避第 3 次自愈、DLQ 死信兜底与延迟任务幂等 4 组实验。
- `src/queue-lab.test.ts`：3 条确定性 Vitest 单元测试，锁定精确退避时间窗、DLQ 收集与延迟幂等守卫。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1：将重试次数 `attempts` 从 `3` 改为 `1`
1. **改动位置**：打开 `src/index.ts` 第 25 行
2. **临时修改**：将 `{ attempts: 3, backoff: { type: "exponential", delayMs: 1_000 } }` 改为 `{ attempts: 1, backoff: { type: "exponential", delayMs: 1_000 } }`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l29-d02-bullmq-retry-and-dlq run start`
4. **实测观察到的输出**：
   ```text
   === [实验 2] 指数退避重试：下游超时 2 次，第 3 次自动成功 ===
   [t=0ms] email-job-1 耗尽 1 次重试(SMTP 下游网关超时) -> 移入 DLQ 死信队列
   结果 -> completed=0, dlq=1
   ```
5. **背后原理**：现实中下游邮件/短信网关偶尔发生 1–2 秒网络抖动非常常见。没有指数退避重试，一次偶发超时就直接导致任务失败跌入 DLQ；但若 `attempts` 设成无限大，又会把永久错误（如 `400 参数非法`）反复轰炸下游。
6. **还原代码**：把 `attempts: 1` 改回 `attempts: 3`，重新运行确认恢复 `completed=1, dlq=0`。

### 实验 2：思考去掉实验 4 的幂等状态检查
- 打开 `src/index.ts` 第 93 行，如果删除 `if (status !== "PENDING_APPROVAL")` 守卫，`ord_202` 明明已经在 `t=10s` 被经理审批通过，却会在 `t=30s` 被延迟超时任务错误改写成 `CANCELLED`！
- **结论**：任何会重投、会延迟执行的异步任务，消费者动手前都必须先核对最新业务状态（配合乐观锁更稳）。
