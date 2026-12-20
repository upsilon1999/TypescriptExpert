import { createHash } from "node:crypto";

export type Role = "EMPLOYEE" | "MANAGER" | "FINANCE";
export interface Actor {
  readonly id: string;
  readonly role: Role;
}
export interface OrderSnapshot {
  readonly id: string;
  readonly requesterId: string;
  readonly totalCents: number;
  readonly status: "PENDING_APPROVAL" | "APPROVED";
}
export type PolicyDecision = { readonly allowed: true } | { readonly allowed: false; readonly reason: string };

export const MANAGER_APPROVAL_LIMIT_CENTS = 1_000_000; // 10,000.00 元

/** 纯函数 ABAC 审批策略：叠加 职责分离(SoD) + 金额属性阈值 + 状态前置条件 */
export function evaluateOrderApproval(actor: Actor, order: OrderSnapshot): PolicyDecision {
  if (order.status !== "PENDING_APPROVAL") {
    return { allowed: false, reason: "仅待审批（PENDING_APPROVAL）订单允许审批" };
  }
  if (actor.id === order.requesterId) {
    return { allowed: false, reason: "违反职责分离（SoD）：禁止审批自己提交的订单" };
  }
  if (actor.role === "MANAGER") {
    return order.totalCents <= MANAGER_APPROVAL_LIMIT_CENTS
      ? { allowed: true }
      : { allowed: false, reason: "经理审批额度上限为 10,000 元，大额订单需由财务审批" };
  }
  if (actor.role === "FINANCE") {
    return order.totalCents > MANAGER_APPROVAL_LIMIT_CENTS
      ? { allowed: true }
      : { allowed: false, reason: "10,000 元及以下常规订单由部门经理审批，财务仅审批大额订单" };
  }
  return { allowed: false, reason: "当前角色无权审批订单" };
}

export interface AuditEntry {
  readonly seq: number;
  readonly requestId: string;
  readonly actorId: string;
  readonly action: string;
  readonly afterSnapshot: OrderSnapshot;
  readonly prevHash: string;
  readonly entryHash: string;
}

const GENESIS_HASH = "GENESIS";

function computeEntryHash(payload: Omit<AuditEntry, "entryHash">): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

/** 只增不改（Append-Only）防篡改审计账本：刻意不提供 update / delete 方法 */
export class AuditLedger {
  private readonly entries: AuditEntry[] = [];

  append(input: { requestId: string; actorId: string; action: string; afterSnapshot: OrderSnapshot }): AuditEntry {
    const prevHash = this.entries.at(-1)?.entryHash ?? GENESIS_HASH;
    const base = {
      seq: this.entries.length + 1,
      requestId: input.requestId,
      actorId: input.actorId,
      action: input.action,
      afterSnapshot: { ...input.afterSnapshot },
      prevHash,
    };
    const entry: AuditEntry = { ...base, entryHash: computeEntryHash(base) };
    this.entries.push(entry);
    return entry;
  }

  getEntries(): readonly AuditEntry[] {
    return this.entries;
  }

  verifyChain(records: readonly AuditEntry[] = this.entries): { readonly valid: true } | { readonly valid: false; readonly brokenAtSeq: number } {
    let expectedPrev = GENESIS_HASH;
    for (const item of records) {
      const { entryHash, ...base } = item;
      if (item.prevHash !== expectedPrev || computeEntryHash(base) !== entryHash) {
        return { valid: false, brokenAtSeq: item.seq };
      }
      expectedPrev = entryHash;
    }
    return { valid: true };
  }
}

export function runAbacAndAuditDemo() {
  const manager: Actor = { id: "mgr_bob", role: "MANAGER" };
  const finance: Actor = { id: "fin_carol", role: "FINANCE" };

  const selfOrder: OrderSnapshot = { id: "ord_1", requesterId: "mgr_bob", totalCents: 500_000, status: "PENDING_APPROVAL" };
  const smallOrder: OrderSnapshot = { id: "ord_2", requesterId: "emp_alice", totalCents: 800_000, status: "PENDING_APPROVAL" };
  const largeOrder: OrderSnapshot = { id: "ord_3", requesterId: "emp_alice", totalCents: 1_500_000, status: "PENDING_APPROVAL" };

  const decisions = {
    managerSelfApprove: evaluateOrderApproval(manager, selfOrder),
    managerSmallOrder: evaluateOrderApproval(manager, smallOrder),
    managerLargeOrder: evaluateOrderApproval(manager, largeOrder),
    financeLargeOrder: evaluateOrderApproval(finance, largeOrder),
  };

  const ledger = new AuditLedger();
  ledger.append({ requestId: "req-01", actorId: "emp_alice", action: "ORDER_CREATED", afterSnapshot: smallOrder });
  ledger.append({ requestId: "req-02", actorId: "mgr_bob", action: "ORDER_APPROVED", afterSnapshot: { ...smallOrder, status: "APPROVED" } });
  ledger.append({ requestId: "req-03", actorId: "fin_carol", action: "ORDER_APPROVED", afterSnapshot: { ...largeOrder, status: "APPROVED" } });

  const cleanCheck = ledger.verifyChain();
  // 模拟内部人员直接篡改第 2 条审计记录的金额（从 800_000 改成 80_000）
  const tamperedRecords = ledger.getEntries().map((e) =>
    e.seq === 2 ? { ...e, afterSnapshot: { ...e.afterSnapshot, totalCents: 80_000 } } : e,
  );
  const tamperedCheck = ledger.verifyChain(tamperedRecords);

  return { decisions, entries: ledger.getEntries(), cleanCheck, tamperedCheck };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  const { decisions, entries, cleanCheck, tamperedCheck } = runAbacAndAuditDemo();
  console.log("=== L27-D02 实验 1：ABAC 审批策略决策 ===");
  console.log(`1. 经理自审自己的 5,000 元单  -> allowed=${decisions.managerSelfApprove.allowed} (${decisions.managerSelfApprove.allowed ? "通过" : decisions.managerSelfApprove.reason})`);
  console.log(`2. 经理审他人 8,000 元单      -> allowed=${decisions.managerSmallOrder.allowed}`);
  console.log(`3. 经理审他人 15,000 元大单   -> allowed=${decisions.managerLargeOrder.allowed} (${decisions.managerLargeOrder.allowed ? "通过" : decisions.managerLargeOrder.reason})`);
  console.log(`4. 财务审他人 15,000 元大单   -> allowed=${decisions.financeLargeOrder.allowed}`);
  console.log("\n=== L27-D02 实验 2：Append-Only 审计哈希链与防篡改验真 ===");
  for (const e of entries) {
    console.log(`  #${e.seq} [${e.action}] prev=${e.prevHash} -> hash=${e.entryHash}`);
  }
  console.log(`正常账本验真: valid=${cleanCheck.valid}`);
  console.log(`篡改 #2 金额后验真: valid=${tamperedCheck.valid}, brokenAtSeq=${tamperedCheck.valid ? "none" : tamperedCheck.brokenAtSeq}`);
}
