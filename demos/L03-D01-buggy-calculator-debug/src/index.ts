// L03-D01：电商账单计算器 · VS Code 断点侦探靶场
// 说明：本文件语法与 TypeScript 类型 100% 合法（tsc --noEmit 零报错），
// 但故意埋有 3 个隐蔽的业务逻辑 Bug，请你用 VS Code 断点调试器把它们逐一揪出来！

type CartItem = {
  name: string;
  unitPrice: number;
  quantity: number;
};

type OrderCase = {
  caseName: string;
  items: CartItem[];
  isMember: boolean;
  expectedTotal: number;
};

// 规则 1：商品小计 = 每件商品（单价 × 数量）之和
function calculateSubtotal(items: CartItem[]): number {
  let subtotal = 0;
  for (const item of items) {
    // 🔎 侦探提示：试着在这里打断点（或条件断点 item.quantity > 1）观察 subtotal 变化
    subtotal = subtotal + item.unitPrice;
  }
  return subtotal;
}

// 规则 2：折前商品小计满 100 元（含 100 元）免运费，否则收 12 元运费
function calculateShippingFee(subtotal: number): number {
  // 🔎 侦探提示：试着按 F11 步入这里，看看 subtotal 刚好等于 100 时走了哪条路
  if (subtotal > 100) {
    return 0;
  }
  return 12;
}

// 规则 3：会员享商品小计 8 折（即实付 80%，省去 20%），非会员按原价计算
function applyMemberDiscount(subtotal: number, isMember: boolean): number {
  if (isMember) {
    // 🔎 侦探提示：步入这里后盯紧 Variables 面板里的 discountAmount 数值
    const discountAmount = subtotal * 0.8;
    return subtotal - discountAmount;
  }
  return subtotal;
}

// 汇总计算：先算商品小计 -> 按折前小计算运费 -> 会员打折 -> 加上运费
function calculateOrderTotal(order: OrderCase): number {
  const subtotal = calculateSubtotal(order.items);
  const shippingFee = calculateShippingFee(subtotal);
  const discountedSubtotal = applyMemberDiscount(subtotal, order.isMember);
  const finalTotal = discountedSubtotal + shippingFee;
  return finalTotal;
}

const orderCases: OrderCase[] = [
  {
    caseName: "案件 1（正常基线：1 件 80 元，非会员）",
    items: [{ name: "桌面小风扇", unitPrice: 80, quantity: 1 }],
    isMember: false,
    expectedTotal: 92, // 小计 80 + 运费 12 = 92
  },
  {
    caseName: "案件 2（多件购买：2 件 60 元，非会员）",
    items: [{ name: "降噪耳机垫", unitPrice: 60, quantity: 2 }],
    isMember: false,
    expectedTotal: 120, // 小计 120（满 100 免邮）+ 运费 0 = 120
  },
  {
    caseName: "案件 3（临界满额：1 件 100 元，非会员）",
    items: [{ name: "机械键盘腕托", unitPrice: 100, quantity: 1 }],
    isMember: false,
    expectedTotal: 100, // 小计 100（含 100 免邮）+ 运费 0 = 100
  },
  {
    caseName: "案件 4（会员 8 折：1 件 200 元，会员）",
    items: [{ name: "人体工学鼠标", unitPrice: 200, quantity: 1 }],
    isMember: true,
    expectedTotal: 160, // 小计 200 × 8 折 = 160，满 100 免邮 = 160
  },
];

console.log("=== L03-D01：电商账单计算器 · 断点侦探靶场 ===");

let bugCount = 0;
for (const order of orderCases) {
  const actualTotal = calculateOrderTotal(order);
  const isMatched = actualTotal === order.expectedTotal;

  console.log(`\n${order.caseName}`);
  console.log(`  预期实付：${order.expectedTotal} 元 | 当前算出：${actualTotal} 元`);
  if (isMatched) {
    console.log("  校验结论：✅ 与预期一致");
  } else {
    bugCount = bugCount + 1;
    console.log("  校验结论：❌ 金额异常（发现隐藏逻辑 Bug！）");
  }
}

console.log(`\n=== 巡检汇总：共检测 ${orderCases.length} 笔订单，发现 ${bugCount} 处金额异常 ===`);
if (bugCount > 0) {
  console.log("提示：请按 L03 教程在 VS Code 打上红点断点，像侦探一样逐个捉出真凶！");
}
