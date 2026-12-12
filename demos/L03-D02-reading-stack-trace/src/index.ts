// L03-D02：4 层同步函数调用链 · 调用栈“叠盘子”模型与阅读 Error Stack Trace

type CheckoutOrder = {
  orderId: string;
  amount: number;
  discountRate: number;
};

// 第 4 层（最深层）：严格校验折扣率，一旦越界立刻拉响警报（throw new Error）
function assertValidDiscountRate(rate: number): void {
  console.log(`      [入栈 4] -> 进入 assertValidDiscountRate (检查 rate = ${rate})`);
  if (rate <= 0 || rate > 1) {
    throw new Error(`非法折扣率：期望在 (0, 1] 之间，实际收到 ${rate}`);
  }
  console.log("      [出栈 4] <- 离开 assertValidDiscountRate（校验通过）");
}

// 第 3 层：负责订单价格字段核验
function validateOrderPricing(order: CheckoutOrder): void {
  console.log("    [入栈 3] -> 进入 validateOrderPricing");
  assertValidDiscountRate(order.discountRate);
  console.log("    [出栈 3] <- 离开 validateOrderPricing");
}

// 第 2 层：负责结账核心计算
function processOrderCheckout(order: CheckoutOrder): number {
  console.log("  [入栈 2] -> 进入 processOrderCheckout");
  validateOrderPricing(order);
  const payable = order.amount * order.discountRate;
  console.log("  [出栈 2] <- 离开 processOrderCheckout");
  return payable;
}

// 第 1 层（最外层入口）：串联整条订单处理流水线
function runOrderPipeline(order: CheckoutOrder): void {
  console.log(`[入栈 1] -> 进入 runOrderPipeline (订单 ${order.orderId})`);
  const finalAmount = processOrderCheckout(order);
  console.log(`[出栈 1] <- 离开 runOrderPipeline，实付金额：${finalAmount} 元`);
}

console.log("=== 实验 1：正常订单的调用栈“叠盘子”入栈与出栈顺序 ===");
const normalOrder: CheckoutOrder = {
  orderId: "ORD-2026-001",
  amount: 200,
  discountRate: 0.8,
};
runOrderPipeline(normalOrder);

console.log("\n=== 实验 2：非法折扣率触发异常，解剖真实 Error Stack Trace ===");
const brokenOrder: CheckoutOrder = {
  orderId: "ORD-2026-999",
  amount: 200,
  discountRate: 1.5, // 上游源头传入了非法折扣率 1.5（相当于收 150% 的钱！）
};

try {
  runOrderPipeline(brokenOrder);
} catch (error) {
  if (error instanceof Error) {
    console.log(`\n捕获到运行时异常名称：${error.name}`);
    console.log(`异常原因说明：${error.message}`);
    console.log("\n--- 下面是 Node.js 拍下的原始报错堆栈（Error.stack）---");
    console.log(error.stack ?? "(无堆栈信息)");
    console.log("--- 堆栈结束 ---");
    console.log("\n侦探读栈三步速查：");
    console.log("  1. 第 1 帧（assertValidDiscountRate）：直接抛出异常的案发现场");
    console.log("  2. 顺着往下读（validateOrderPricing -> processOrderCheckout -> runOrderPipeline）：逐层追溯是谁调用进来的");
    console.log("  3. 忽略带 node:internal 或 tsx 内部路径的系统帧，直奔自己项目文件与上游入参！");
  } else {
    console.log("捕获到非标准异常：", error);
  }
}
