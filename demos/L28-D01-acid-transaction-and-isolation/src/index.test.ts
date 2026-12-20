import { describe, expect, it } from "vitest";
import { MiniTxDb, runTransactionDemo } from "./index.js";

describe("L28-D01 ACID 事务原子回滚与隔离级别实验", () => {
  it("无事务中途崩溃会导致总额撕裂，而交互式事务抛错后完整回滚", async () => {
    const result = await runTransactionDemo();
    expect(result.noTx.alice).toBe(700);
    expect(result.noTx.total).toBe(1700);

    expect(result.withTx.alice).toBe(1000);
    expect(result.withTx.bob).toBe(1000);
    expect(result.withTx.total).toBe(2000);
  });

  it("事务内若全部成功则一次性原子提交", async () => {
    const db = new MiniTxDb({ alice: 1000, bob: 1000 });
    await db.transaction(async (tx) => {
      tx.debit("alice", 300);
      tx.credit("bob", 300);
    });
    expect(db.getBalance("alice")).toBe(700);
    expect(db.getBalance("bob")).toBe(1300);
    expect(db.totalBalance()).toBe(2000);
  });

  it("READ_COMMITTED 会观察到并发提交导致的不可重复读，REPEATABLE_READ 保持快照一致", async () => {
    const result = await runTransactionDemo();
    expect(result.isolation.readCommitted).toEqual({ firstRead: 1000, secondRead: 700 });
    expect(result.isolation.repeatableRead).toEqual({ firstRead: 1000, secondRead: 1000 });
  });
});
