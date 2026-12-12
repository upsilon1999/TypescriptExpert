/**
 * L02-D02：编译期检查 vs 运行时执行（类型擦除真相实验）
 *
 * 本 Demo 只聚焦 1 件事：
 * 亲手验证“TS 类型标注只在编译期（tsc）生效，运行前会被彻底擦除；跳过 tsc 直接跑 tsx 依然会放行类型 Bug”。
 */

// 这段 type 蓝图只存在于“编译期”，代码真正交给 Node.js 运行时它会被完全擦除
type PriceSummary = {
  unitPrice: number;
  shippingFee: number;
  total: number;
};

function calculateOrderTotal(unitPrice: number, shippingFee: number): number {
  return unitPrice + shippingFee;
}

// === 实验 1：正常通过编译期安检后的运行时计算 ===
console.log("=== 实验 1：正常通过编译期安检后的运行时计算 ===");

const total = calculateOrderTotal(100, 50);
console.log(`计算结果：${total}`);
console.log(`运行时的真实数据类型 (typeof total)：${typeof total}`);

// === 实验 2：运行时“类型擦除”真相观察 ===
console.log("\n=== 实验 2：运行时“类型擦除”真相观察 ===");

const summary: PriceSummary = {
  unitPrice: 100,
  shippingFee: 50,
  total,
};

console.log(`运行时对象的真实字段清单：${Object.keys(summary).join(", ")}`);
console.log("真相：源码里的 PriceSummary 与 : number 已在运行前被彻底擦除，零运行时残留。");
