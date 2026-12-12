// L07-D02：可辨识联合与 never 穷尽性检查实验室（支付单状态机）

// --- 实验 1：反面教材——布尔标志位 + 可选字段允许拼出荒谬的非法状态 ---
interface FragilePayment {
  readonly orderId: string;
  readonly isPaid: boolean;
  readonly isFailed: boolean;
  readonly paidAt?: string;
  readonly failReason?: string;
}

// 下面这个对象“既支付成功又支付失败、还没填支付时间”，但 TS 编译器完全放行！
const impossiblePayment: FragilePayment = {
  orderId: "ORD-BUG-001",
  isPaid: true,
  isFailed: true,
  failReason: "银行卡余额不足",
};

// --- 实验 2：正解——可辨识联合（Discriminated Union）让非法状态不可表达 ---
interface PendingPayment {
  readonly status: "pending";
  readonly orderId: string;
  readonly expiresAt: string;
}

interface PaidPayment {
  readonly status: "paid";
  readonly orderId: string;
  readonly paidAt: string;
  readonly transactionId: string;
}

interface FailedPayment {
  readonly status: "failed";
  readonly orderId: string;
  readonly reason: string;
}

interface RefundedPayment {
  readonly status: "refunded";
  readonly orderId: string;
  readonly refundedAt: string;
  readonly refundAmountCents: number;
}

// 判别字段（Discriminant）为 status：同一瞬间只能合法处于以下 4 张互斥卡片之一
type PaymentState = PendingPayment | PaidPayment | FailedPayment | RefundedPayment;

// 穷尽性检查守卫：只接受空集 never；新增状态若漏改 switch，此处立刻报 TS2345
function assertNever(value: never, context: string): never {
  throw new Error(`[${context}] 遇到未处理的未知状态：${JSON.stringify(value)}`);
}

function describePayment(state: PaymentState): string {
  switch (state.status) {
    case "pending":
      return `[${state.orderId}] 待支付（截止时间：${state.expiresAt}）`;
    case "paid":
      return `[${state.orderId}] 已支付（交易号：${state.transactionId}，时间：${state.paidAt}）`;
    case "failed":
      return `[${state.orderId}] 支付失败（原因：${state.reason}）`;
    case "refunded":
      return `[${state.orderId}] 已退款 ¥${(state.refundAmountCents / 100).toFixed(2)}（时间：${state.refundedAt}）`;
    default:
      return assertNever(state, "describePayment");
  }
}

// --- 实验 3：无返回值（void）的 switch 同样依赖 assertNever 锁死穷尽检查 ---
function printAuditBadge(state: PaymentState): void {
  switch (state.status) {
    case "pending":
      console.log(`  [AUDIT] ${state.orderId} -> WAIT`);
      break;
    case "paid":
      console.log(`  [AUDIT] ${state.orderId} -> OK (${state.transactionId})`);
      break;
    case "failed":
      console.log(`  [AUDIT] ${state.orderId} -> FAIL (${state.reason})`);
      break;
    case "refunded":
      console.log(`  [AUDIT] ${state.orderId} -> REFUND (${state.refundAmountCents} 分)`);
      break;
    default:
      assertNever(state, "printAuditBadge");
  }
}

console.log("=== 实验 1：反面教材——布尔标志位放行自相矛盾的非法状态 ===");
console.log(
  `荒谬对象竟通过编译：orderId=${impossiblePayment.orderId}, isPaid=${impossiblePayment.isPaid}, isFailed=${impossiblePayment.isFailed}, paidAt=${String(impossiblePayment.paidAt)}, failReason=${impossiblePayment.failReason}`,
);

const paymentSamples: readonly PaymentState[] = [
  { status: "pending", orderId: "ORD-101", expiresAt: "2026-12-12 22:00" },
  { status: "paid", orderId: "ORD-102", paidAt: "2026-12-12 21:30", transactionId: "TXN-889901" },
  { status: "failed", orderId: "ORD-103", reason: "单笔支付超过限额" },
  { status: "refunded", orderId: "ORD-104", refundedAt: "2026-12-12 21:45", refundAmountCents: 12800 },
];

console.log("\n=== 实验 2：可辨识联合——互斥状态卡片精准渲染（零冗余判空） ===");
for (const payment of paymentSamples) {
  console.log(" ", describePayment(payment));
}

console.log("\n=== 实验 3：void 分发函数 + never 穷尽检查审计输出 ===");
for (const payment of paymentSamples) {
  printAuditBadge(payment);
}
