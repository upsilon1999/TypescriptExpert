interface OrderItem {
  readonly id: string;
  readonly title: string;
  readonly priceCents: number;
  readonly inStock: boolean;
}

const sampleItems: readonly OrderItem[] = [
  { id: "ITEM-01", title: "TypeScript 手册", priceCents: 6800, inStock: true },
  { id: "ITEM-02", title: "静音鼠标", priceCents: 12900, inStock: true },
  { id: "ITEM-03", title: "限量键帽", priceCents: 9900, inStock: false },
  { id: "ITEM-04", title: "笔记本支架", priceCents: 8500, inStock: true },
];

console.log("=== 实验 1：filter + map + reduce 声明式三段流水线 ===");
// 工位 1：filter 筛出有货商品（产出全新数组，绝不删改 sampleItems）
const inStockItems = sampleItems.filter((item) => item.inStock);

// 工位 2：map 一对一加工成展示文案（输入 3 条，必产出 3 条）
const priceLabels = inStockItems.map(
  (item) => `${item.title}(¥${(item.priceCents / 100).toFixed(2)})`,
);

// 工位 3：reduce 从初始值 0 开始滚雪球累加总金额（分）
const totalCents = inStockItems.reduce((sum, item) => sum + item.priceCents, 0);

console.log("原清单条数（保持不变）:", sampleItems.length);
console.log("有货商品条数:", inStockItems.length);
console.log("展示标签:", priceLabels.join(" | "));
console.log("有货商品总价:", `¥${(totalCents / 100).toFixed(2)}`);

console.log("\n=== 实验 2：find 精准查找与 undefined 安全收窄 ===");
function describeItemById(items: readonly OrderItem[], targetId: string): string {
  const found = items.find((item) => item.id === targetId);
  // find 找不到时会返回 undefined，必须先收窄判空，绝不直接读 found.title
  if (found === undefined) {
    return `未找到编号为 ${targetId} 的商品`;
  }
  return `找到商品：${found.title}（¥${(found.priceCents / 100).toFixed(2)}）`;
}

console.log("查询 ITEM-02:", describeItemById(sampleItems, "ITEM-02"));
console.log("查询 ITEM-99:", describeItemById(sampleItems, "ITEM-99"));

console.log("\n=== 实验 3：原地 .sort() 污染原数组 vs ES2023 .toSorted() 安全排序 ===");
// 反例：普通可变数组直接调用 .sort()，会悄悄篡改原数组顺序！
const mutableRanks: number[] = [30, 10, 20];
const badSorted = mutableRanks.sort((a, b) => a - b);
console.log("调用 .sort() 后的原数组（已遭原地篡改！）:", mutableRanks.join(", "));
console.log("badSorted 与原数组是否指向同一块内存:", badSorted === mutableRanks);

// 正解：readonly 数组配合 ES2023 非破坏性 .toSorted()，产出新数组且原数组完好无损
const readonlyRanks: readonly number[] = [30, 10, 20];
const safeSorted = readonlyRanks.toSorted((a, b) => a - b);
console.log("调用 .toSorted() 后的原数组（完好无损）:", readonlyRanks.join(", "));
console.log("safeSorted 新排序结果:", safeSorted.join(", "));
console.log("safeSorted 与原数组是否指向同一块内存:", safeSorted === readonlyRanks);
