// =============================================================================
// L09-D02：企业工程红线 — 过度类型体操反例 vs 清晰可控的扁平派生
// 单一目标：正反对比同一需求的两种类型写法，亲眼验证可读性与报错体验的天壤之别
// =============================================================================

interface SalesSnapshot {
  readonly region: string;
  readonly currency: "CNY" | "USD";
  readonly revenueCents: number;
  readonly orderCount: number;
  readonly refundCents: number;
}

const snapshot: SalesSnapshot = {
  region: "华东区",
  currency: "CNY",
  revenueCents: 128500,
  orderCount: 42,
  refundCents: 3500,
};

// -----------------------------------------------------------------------------
// 实验 1：反例（过度嵌套类型体操）—— 签名晦涩、IDE 补全失效、报错像天书
// -----------------------------------------------------------------------------
// ❌ 反面教材：把条件类型硬塞进第二个参数位置，既难读又让错误提示退化成无意义的 never
function readOverEngineeredMetric<T extends object, K extends keyof T>(
  data: T,
  key: T[K] extends number ? (K extends string ? K : never) : never,
): number {
  const value: unknown = data[key];
  return typeof value === "number" ? value : 0;
}

// ❌ 另一类常见炫技（AI 尤其爱写）：用模板字面量 + 键重映射强行凭空捏造方法名契约
type OverEngineeredGetters<T> = {
  [K in keyof T as K extends string
    ? T[K] extends number
      ? `get${Capitalize<K>}`
      : never
    : never]: () => T[K];
};

const overEngineeredRevenue = readOverEngineeredMetric(snapshot, "revenueCents");
const getterBag: OverEngineeredGetters<SalesSnapshot> = {
  getRevenueCents: () => snapshot.revenueCents,
  getOrderCount: () => snapshot.orderCount,
  getRefundCents: () => snapshot.refundCents,
};

console.log("=== 实验 1：反例（过度嵌套类型体操）能运行，但阅读与报错成本极高 ===");
console.log("过度体操版读取营收(分):", overEngineeredRevenue);
console.log("模板字面量重映射调用:", getterBag.getOrderCount(), "单");

// -----------------------------------------------------------------------------
// 实验 2：正例（扁平语义派生工具）—— 最多 1–2 层、报错直指合法字段白名单
// -----------------------------------------------------------------------------
// ✅ 推荐基建：仅 1 层映射 + 索引查询，语义一目了然
type KeysOfValueType<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T];

// ✅ 显式命名中间类型，让悬停提示与报错信息直接展示干净白名单
type SalesNumericKey = KeysOfValueType<SalesSnapshot, number>;

const METRIC_TITLES: Readonly<Record<SalesNumericKey, string>> = {
  revenueCents: "总营收（分）",
  orderCount: "订单笔数",
  refundCents: "退款金额（分）",
};

function readCleanMetric(data: SalesSnapshot, key: SalesNumericKey): number {
  return data[key];
}

const cleanRevenue = readCleanMetric(snapshot, "revenueCents");
const cleanOrders = readCleanMetric(snapshot, "orderCount");

console.log("\n=== 实验 2：正例（清晰可控的扁平派生）报错直观、同事 5 秒读懂 ===");
console.log(`${METRIC_TITLES.revenueCents}: ${cleanRevenue}`);
console.log(`${METRIC_TITLES.orderCount}: ${cleanOrders}`);

// -----------------------------------------------------------------------------
// 实验 3：企业级“类型复杂度 3 条停手红线”
// -----------------------------------------------------------------------------
const redlines: readonly string[] = [
  "红线 1：条件类型嵌套超过 2 层，立刻拆出命名中间类型或改写为显式 interface",
  "红线 2：故意传错参数后，若 tsc 报错吐出 never 或超过 3 行匿名展开，必须重构",
  "红线 3：涉及外部 JSON 或动态业务数值校验，交由 Zod 运行时守卫（L10），别用类型硬拗",
];

console.log("\n=== 实验 3：企业级类型复杂度停手红线 ===");
for (const line of redlines) {
  console.log(`- ${line}`);
}
