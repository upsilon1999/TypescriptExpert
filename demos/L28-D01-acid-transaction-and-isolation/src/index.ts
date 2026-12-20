import { pathToFileURL } from "node:url";

export type IsolationLevel = "READ_COMMITTED" | "REPEATABLE_READ";

export interface TxHandle {
  readBalance(account: string): number;
  debit(account: string, amount: number): void;
  credit(account: string, amount: number): void;
}

/** 教学用迷你事务引擎：直观展示 ACID 原子回滚、错用外部句柄陷阱与隔离级别快照差异 */
export class MiniTxDb {
  private readonly committed: Map<string, number>;

  constructor(initialAccounts: Readonly<Record<string, number>>) {
    this.committed = new Map(Object.entries(initialAccounts));
  }

  getBalance(account: string): number {
    return this.committed.get(account) ?? 0;
  }

  totalBalance(): number {
    return Array.from(this.committed.values()).reduce((sum, n) => sum + n, 0);
  }

  // 直接绕过事务写主表（等价于在 prisma.$transaction 里错用外部 this.prisma）
  debitDirect(account: string, amount: number): void {
    const current = this.getBalance(account);
    if (current < amount) throw new Error(`余额不足：${account} 当前 ${current} < ${amount}`);
    this.committed.set(account, current - amount);
  }

  async transaction<T>(
    work: (tx: TxHandle) => Promise<T>,
    isolation: IsolationLevel = "READ_COMMITTED",
  ): Promise<T> {
    // 事务开启时拍下快照；staging 保存本事务尚未提交的草稿写入
    const snapshot = new Map(this.committed);
    const staging = new Map<string, number>();

    const tx: TxHandle = {
      readBalance: (account) => {
        if (staging.has(account)) return staging.get(account) ?? 0;
        // REPEATABLE_READ 始终读开局快照；READ_COMMITTED 每次读最新已提交数据
        return (isolation === "REPEATABLE_READ" ? snapshot : this.committed).get(account) ?? 0;
      },
      debit: (account, amount) => {
        const current = tx.readBalance(account);
        if (current < amount) throw new Error(`余额不足：${account} 当前 ${current} < ${amount}`);
        staging.set(account, current - amount);
      },
      credit: (account, amount) => {
        staging.set(account, tx.readBalance(account) + amount);
      },
    };

    try {
      const result = await work(tx);
      // 全部成功才一次性原子提交（Commit）
      for (const [account, balance] of staging.entries()) {
        this.committed.set(account, balance);
      }
      return result;
    } catch (error) {
      // 任何异常自动丢弃 staging（Rollback），主表纹丝不动
      staging.clear();
      throw error;
    }
  }
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function runTransactionDemo() {
  // 实验 1：无事务转账，中途崩溃导致资金凭空蒸发（账目撕裂）
  const noTxDb = new MiniTxDb({ alice: 1000, bob: 1000 });
  let noTxError = "";
  try {
    noTxDb.debitDirect("alice", 300);
    throw new Error("入账前网络闪断，进程崩溃");
  } catch (err) {
    noTxError = err instanceof Error ? err.message : String(err);
  }

  // 实验 2：交互式事务保护，遇故障自动原子回滚（All-or-Nothing）
  const txDb = new MiniTxDb({ alice: 1000, bob: 1000 });
  let txError = "";
  try {
    await txDb.transaction(async (tx) => {
      tx.debit("alice", 300);
      throw new Error("入账前网络闪断，触发事务回滚");
    });
  } catch (err) {
    txError = err instanceof Error ? err.message : String(err);
  }

  // 实验 3：隔离级别对照（同一对账事务内两次读取，期间并发事务提交扣款 300）
  const runAudit = async (isolation: IsolationLevel) => {
    const isoDb = new MiniTxDb({ alice: 1000 });
    const auditTask = isoDb.transaction(async (tx) => {
      const firstRead = tx.readBalance("alice");
      await pause(15);
      const secondRead = tx.readBalance("alice");
      return { firstRead, secondRead };
    }, isolation);

    const concurrentDebit = (async () => {
      await pause(5);
      await isoDb.transaction(async (tx) => { tx.debit("alice", 300); });
    })();

    const [reads] = await Promise.all([auditTask, concurrentDebit]);
    return reads;
  };

  return {
    noTx: { alice: noTxDb.getBalance("alice"), bob: noTxDb.getBalance("bob"), total: noTxDb.totalBalance(), error: noTxError },
    withTx: { alice: txDb.getBalance("alice"), bob: txDb.getBalance("bob"), total: txDb.totalBalance(), error: txError },
    isolation: { readCommitted: await runAudit("READ_COMMITTED"), repeatableRead: await runAudit("REPEATABLE_READ") },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runTransactionDemo();
  console.log("=== L28-D01 实验 1：无事务中途崩溃（账目撕裂） ===");
  console.log(`故障原因: ${result.noTx.error}`);
  console.log(`结果: alice=${result.noTx.alice}, bob=${result.noTx.bob}, 总额=${result.noTx.total} (原总额 2000，凭空蒸发 300!)`);
  console.log("\n=== L28-D01 实验 2：交互式事务原子回滚（All-or-Nothing） ===");
  console.log(`故障原因: ${result.withTx.error}`);
  console.log(`结果: alice=${result.withTx.alice}, bob=${result.withTx.bob}, 总额=${result.withTx.total} (资金零损失)`);
  console.log("\n=== L28-D01 实验 3：隔离级别对比（并发扣款 300 期间两次读取） ===");
  console.log(`READ_COMMITTED  : 第1次=${result.isolation.readCommitted.firstRead}, 第2次=${result.isolation.readCommitted.secondRead} (触发不可重复读)`);
  console.log(`REPEATABLE_READ : 第1次=${result.isolation.repeatableRead.firstRead}, 第2次=${result.isolation.repeatableRead.secondRead} (事务内快照稳定)`);
}
