/**
 * L02-D01 正例对照：TypeScript 静态类型护栏把 3 个业务大雷消灭在运行前
 *
 * 本 Demo 只聚焦 1 件事：
 * 同样的“电商订单算账”逻辑，看看 TypeScript 如何靠类型标注提前拦住传参错、拼写错和漏字段。
 */

// 给“订单”对象画一张蓝图（类型别名），规定必须有哪些字段、各是什么类型
type Order = {
  itemName: string;
  price: number;
  quantity: number;
  customerName: string;
};

// === 场景 1：强类型数字加法（只收 number，杜绝文字拼接） ===
console.log("=== 场景 1：强类型数字加法（杜绝文字拼接） ===");

function addShippingFee(price: number, shippingFee: number): number {
  return price + shippingFee;
}

const safeTotal = addShippingFee(100, 50);
console.log(`应收总额：${safeTotal} 元（类型绝对安全）`);

// === 场景 2：订单蓝图约束字段名（拼错字母立刻被编译期拦截） ===
console.log("\n=== 场景 2：订单蓝图约束字段名（拼错立刻编译拦截） ===");

const keyboardOrder: Order = {
  itemName: "机械键盘",
  price: 299,
  quantity: 2,
  customerName: "alice",
};

const safeSubtotal = keyboardOrder.price * keyboardOrder.quantity;
console.log(`商品「${keyboardOrder.itemName}」小计：${safeSubtotal} 元`);

// === 场景 3：强制要求必填买家姓名（杜绝运行到一半崩溃） ===
console.log("\n=== 场景 3：强制要求必填买家姓名（杜绝运行时崩溃） ===");

function formatCustomerName(order: Order): string {
  return order.customerName.toUpperCase();
}

console.log(`规范化买家姓名：${formatCustomerName(keyboardOrder)}`);
