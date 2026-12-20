# 最小化独立 Demo：`L28-D02` — 20 并发防超卖：无锁 vs 乐观锁 vs 悲观锁

- **关联课程**：[L28 - 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制](../../lessons/phase-04-enterprise-nestjs/L28-transactions-isolation-and-locks/02-lesson.md)
- **包名**：`@ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock`
- **单一教学目标**：在 20 个并发请求同时抢购 5 件库存的高并发场景下，复现“先查后改”导致的严重超卖，并分别用乐观锁（`version` CAS + 有限重试）与悲观锁（行级互斥队列 `FOR UPDATE`）彻底修复，量化对比重试成本与适用场景。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run typecheck

# 2. 运行自动化单元测试
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run test

# 3. 运行本 Demo 查看 3 种策略的并发对照输出
pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果（乐观锁重试次数在并发调度下固定为 `85` 次或稳定大于 `0`）：

```text
=== L28-D02 20 并发抢购 5 件库存对照实验 ===
[1] 无锁先查后改 : 成功=20, 拒绝=0, 剩余库存=-15, 是否超卖=true
[2] 乐观锁 CAS   : 成功=5, 拒绝=15, 冲突重试=85次, 剩余库存=0, 是否超卖=false
[3] 悲观锁排他队列: 成功=5, 拒绝=15, 冲突重试=0次, 剩余库存=0, 是否超卖=false
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `RowMutex`（按 SKU 字典序加锁防死锁的模拟行级排他锁）及 `runUnsafeOversell`、`runOptimisticLock`、`runPessimisticLock` 三个独立对照实验函数。
- `src/index.test.ts`：3 条 Vitest 自动化测试，断言无锁必超卖、乐观锁与悲观锁严格卖出 5 件且零超卖。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手把锁的保护条件拆掉，看看超卖与高冲突误杀是如何在一瞬间发生的。

### 实验 1：删掉乐观锁的 `version` 版本号比对（复现丢失更新）
1. **改动位置**：打开 `src/index.ts` 第 `66–68` 行
2. **临时修改**：注释掉第 `68` 行 `if (row.version !== expectedVersion) return false;`（并将参数改为 `_expectedVersion` 避免未使用参数报错）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run start`
4. **预期观察到的输出异常**：
   ```text
   [2] 乐观锁 CAS   : 成功=20, 拒绝=0, 冲突重试=0次, 剩余库存=4, 是否超卖=true
   ```
5. **背后原理**：没有 `WHERE version = expectedVersion` 条件的“假乐观锁”会退化成经典**丢失更新（Lost Update）**——20 个并发请求都拿着旧快照 `5 - 1 = 4` 互相覆盖，卖出了 20 单，数据库里竟然还剩 4 件！
6. **还原代码**：恢复版本号比对逻辑，运行 `test` 确认全绿。

### 实验 2：将乐观锁重试次数降为 `0`（体验高冲突下的误杀少卖）
1. **改动位置**：打开 `src/index.ts` 第 `115` 行
2. **临时修改**：将 `runOptimisticLock(20, 5, 10)` 改为 `runOptimisticLock(20, 5, 0)`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l28-d02-overselling-optimistic-vs-pessimistic-lock run start`
4. **预期观察到的输出异常**：
   ```text
   [2] 乐观锁 CAS   : 成功=1, 拒绝=19, 冲突重试=0次, 剩余库存=4, 是否超卖=false
   ```
5. **背后原理**：20 个并发同时读到 `version = 1`，第 1 个提交后版本号变成 `2`，剩下 19 个如果没有重试机会就会全部失败，导致明明还有 4 件货却卖不出去。这就是为什么热点高冲突秒杀应优先选悲观锁或原子条件更新，而低冲突审批才优先选乐观锁。
6. **还原代码**：将 `0` 改回 `10`，再次运行 `test` 确认恢复正常。
