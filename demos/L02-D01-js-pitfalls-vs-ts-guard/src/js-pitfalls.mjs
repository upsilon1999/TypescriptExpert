/**
 * L02-D01 反例对照：纯 JavaScript 没有编译期安检时的 3 个经典业务坑
 * 运行命令：pnpm --filter @ts-expert/demo-l02-d01-js-pitfalls-vs-ts-guard run start:js
 */

// === 坑 1：价格不小心传成了文字 "100"，JS 不报错却悄悄拼成 "10050" ===
console.log("=== 坑 1：价格被当成文字拼接（静默算错，不报错！） ===");

function addShippingFee(price, shippingFee) {
  return price + shippingFee;
}

const wrongTotal = addShippingFee("100", 50);
console.log(`期望应收：150 元`);
console.log(`实际算出：${wrongTotal} 元（静默算错，程序根本没报警！）`);

// === 坑 2：对象字段名少打了一个字母 e，JS 不报错却悄悄算出 NaN ===
console.log("\n=== 坑 2：字段名少打一个字母（静默算出 NaN，不报错！） ===");

const keyboardOrder = {
  itemName: "机械键盘",
  price: 299,
  quantity: 2,
};

// 故意把 price 错写成 pric，JS 读取不存在的属性会静默得到 undefined
const wrongSubtotal = keyboardOrder.pric * keyboardOrder.quantity;
console.log(`期望小计：598 元`);
console.log(`实际算出：${wrongSubtotal} 元（把 NaN 打在账单上太吓人了！）`);

// === 坑 3：缺少必填字段还调用文字方法，程序跑到这一行直接崩溃 ===
console.log("\n=== 坑 3：缺少字段还调用方法（直接运行时崩溃！） ===");

function formatCustomerName(order) {
  return order.customerName.toUpperCase();
}

// 这里用 try...catch（安全气囊）接住崩溃，方便把真实报错打印出来给你看
try {
  console.log(formatCustomerName(keyboardOrder));
} catch (error) {
  console.log(`运行时惨遭崩溃：${error.name}: ${error.message}`);
}
