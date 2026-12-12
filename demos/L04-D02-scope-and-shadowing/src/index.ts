// === 顶层（模块）作用域：整个文件内层都能向外看到它们 ===
const storeName = "极客书店";
const defaultCurrency = "CNY";

// === 实验 1：块级作用域“单向玻璃”（内层能看外层，外层看不见内层） ===
function printCheckoutBanner(orderAmount: number): void {
  const greeting = `欢迎光临 ${storeName}，订单金额 ${orderAmount} 元`;
  console.log(`[函数作用域] ${greeting}`);

  if (orderAmount >= 100) {
    // discountTag 出生在 if 的花括号房间内，只在这个块级作用域里存活
    const discountTag = "满百包邮";
    console.log(`[if 块内] 读取内层变量：${discountTag}；也能透视外层：${storeName}`);
  }

  // 动手改错实验 A 位置：在下面这行尝试访问 discountTag 会被 TS2304 直接拦截！
  console.log("[if 块外] 已离开 if 房间，外层无法访问块内的 discountTag");
}

// === 实验 2：词法作用域看“写在哪里”，不看“在哪里被调用” ===
function readDefaultCurrency(): string {
  // 该函数写在文件顶层，因此它的外层永远是顶层作用域（defaultCurrency = "CNY"）
  return defaultCurrency;
}

function simulateOverseasCheckout(): void {
  // 在本函数内部声明了一个同名的局部 defaultCurrency（仅在本函数内生效）
  const defaultCurrency = "USD";
  console.log(`[海外结账函数内] 直接读取局部变量 defaultCurrency = "${defaultCurrency}"`);
  console.log(
    `[海外结账函数内] 调用顶层函数 readDefaultCurrency() 得到 = "${readDefaultCurrency()}"（依然按定义位置读顶层 CNY！）`,
  );
}

// === 实验 3：变量遮蔽（Variable Shadowing）导致的隐蔽逻辑 Bug ===
function calcScoreWithShadowingBug(baseScore: number, hasBonus: boolean): number {
  let finalScore = baseScore;

  if (hasBonus) {
    // 经典暗坑：手滑多写了一个 let，在 if 块内新建了一个同名局部变量！
    // 它暂时遮蔽了外层 finalScore，但离开 if 块后立刻销毁，外层变量纹丝未动！
    let finalScore = baseScore + 20;
    console.log(`  [反例 if 块内] 以为改好了 -> 内层局部 finalScore = ${finalScore}`);
  }

  return finalScore;
}

function calcScoreCorrectly(baseScore: number, hasBonus: boolean): number {
  let finalScore = baseScore;

  if (hasBonus) {
    // 正确写法：去掉多余的 let，直接顺着作用域链修改外层的 finalScore
    finalScore = baseScore + 20;
    console.log(`  [正例 if 块内] 成功改写外层 -> 外层 finalScore = ${finalScore}`);
  }

  return finalScore;
}

console.log("=== 实验 1：块级作用域单向玻璃（内层能看外层，外层看不见内层） ===");
printCheckoutBanner(120);

console.log("\n=== 实验 2：词法作用域看“写在哪里”，不看“在哪调用” ===");
simulateOverseasCheckout();

console.log("\n=== 实验 3：变量遮蔽（Variable Shadowing）正反对比 ===");
const buggyResult = calcScoreWithShadowingBug(80, true);
console.log(`反例最终返回值：${buggyResult}（预期 100，外层变量压根没改到！）`);

const fixedResult = calcScoreCorrectly(80, true);
console.log(`正例最终返回值：${fixedResult}（预期 100，修改生效！）`);
