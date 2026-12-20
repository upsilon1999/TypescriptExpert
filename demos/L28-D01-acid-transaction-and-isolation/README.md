# 最小化独立 Demo：`L28-D01` — ACID 事务原子回滚与隔离级别对照实验

- **关联课程**：[L28 - 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制](../../lessons/phase-04-enterprise-nestjs/L28-transactions-isolation-and-locks/02-lesson.md)
- **包名**：`@ts-expert/demo-l28-d01-acid-transaction-and-isolation`
- **单一教学目标**：剥离外部数据库与框架噪音，用透明的迷你事务引擎直观验证“无事务中途崩溃账目撕裂” vs “交互式事务原子回滚”，暴露事务内错用外部连接句柄陷阱，并对照 `READ_COMMITTED` 与 `REPEATABLE_READ` 隔离级别下的不可重复读现象。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run typecheck

# 2. 运行自动化单元测试
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== L28-D01 实验 1：无事务中途崩溃（账目撕裂） ===
故障原因: 入账前网络闪断，进程崩溃
结果: alice=700, bob=1000, 总额=1700 (原总额 2000，凭空蒸发 300!)

=== L28-D01 实验 2：交互式事务原子回滚（All-or-Nothing） ===
故障原因: 入账前网络闪断，触发事务回滚
结果: alice=1000, bob=1000, 总额=2000 (资金零损失)

=== L28-D01 实验 3：隔离级别对比（并发扣款 300 期间两次读取） ===
READ_COMMITTED  : 第1次=1000, 第2次=700 (触发不可重复读)
REPEATABLE_READ : 第1次=1000, 第2次=1000 (事务内快照稳定)
```

---

## 3. 代码结构说明

- `src/index.ts`：实现教学用 `MiniTxDb`（支持 `staging` 草稿区原子提交/回滚与 `READ_COMMITTED` / `REPEATABLE_READ` 快照切换）及 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化测试，覆盖账目撕裂/回滚、正常提交以及双隔离级别读行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察结果，才能彻底记住事务句柄纪律与隔离级别差异。

### 实验 1：在事务回调中绕过 `tx` 错用外部连接句柄
1. **改动位置**：打开 `src/index.ts` 第 `90–91` 行
2. **临时修改**：将 `tx.debit("alice", 300);` 改为：
   ```ts
   void tx;
   txDb.debitDirect("alice", 300);
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run start`
4. **预期观察到的输出异常**：
   ```text
   === L28-D01 实验 2：交互式事务原子回滚（All-or-Nothing） ===
   故障原因: 入账前网络闪断，触发事务回滚
   结果: alice=700, bob=1000, 总额=1700 (资金零损失)
   ```
5. **背后原理**：外部 `txDb.debitDirect()` 绕过了当前事务的草稿区直接提交到了主表，这与在 `prisma.$transaction(async (tx) => ...)` 中误用 `this.prisma` 完全一样——即便事务抛错回滚，外部写入也无法撤销，导致严重的资损。
6. **还原代码**：改回 `tx.debit("alice", 300);`，再运行 `test` 确认恢复全绿。

### 实验 2：把对账事务隔离级别降为 `READ_COMMITTED`
1. **改动位置**：打开 `src/index.ts` 第 `120` 行
2. **临时修改**：将 `repeatableRead: await runAudit("REPEATABLE_READ")` 改为 `repeatableRead: await runAudit("READ_COMMITTED")`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l28-d01-acid-transaction-and-isolation run start`
4. **预期观察到的输出异常**：
   ```text
   REPEATABLE_READ : 第1次=1000, 第2次=700 (事务内快照稳定)
   ```
5. **背后原理**：PostgreSQL 默认隔离级别是 `READ_COMMITTED`，每次查询都会看到其他已提交事务的新值，因此在需要多次查询保持口径一致的财务对账/报表场景，必须显式提升为 `REPEATABLE_READ`。
6. **还原代码**：改回 `REPEATABLE_READ`，再次运行 `test` 确认全部通过。
