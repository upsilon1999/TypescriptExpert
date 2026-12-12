// 1. 使用 interface + extends + readonly 建立不可变对象契约
interface EntityMeta {
  readonly id: string;
}

interface ProductPayload {
  readonly name: string;
  readonly priceCents: number;
}

interface Product extends EntityMeta, ProductPayload {}

// 纯函数：不修改原 product 对象，而是用展开运算符返回新对象
function applyDiscount(product: Product, discountPercent: number): Product {
  const discountedCents = Math.round((product.priceCents * (100 - discountPercent)) / 100);
  return {
    ...product,
    priceCents: discountedCents,
  };
}

console.log("=== 实验 1：interface 继承与纯函数不可变更新 ===");
const keyboard: Product = {
  id: "SKU-101",
  name: "机械键盘",
  priceCents: 29900,
};
const saleKeyboard = applyDiscount(keyboard, 20);
console.log("原商品价格（分）:", keyboard.priceCents);
console.log("折后新商品价格（分）:", saleKeyboard.priceCents);
console.log("是否为同一个对象引用:", keyboard === saleKeyboard);

// 2. readonly 数组守卫：禁止原地 push/pop/splice，只能产出新数组
function addTag(tags: readonly string[], newTag: string): readonly string[] {
  return [...tags, newTag];
}

console.log("\n=== 实验 2：readonly 数组守卫与非破坏性追加 ===");
const originalTags: readonly string[] = ["办公", "外设"];
const nextTags = addTag(originalTags, "热销");
console.log("原标签数组:", originalTags.join(", "));
console.log("追加后新数组:", nextTags.join(", "));

// 3. exactOptionalPropertyTypes：区分“省略不传”与“显式传 undefined”
interface DisplayConfig {
  readonly theme: "light" | "dark";
  readonly showCurrencySymbol: boolean;
}

interface DisplayConfigPatch {
  readonly theme?: "light" | "dark";
  readonly showCurrencySymbol?: boolean;
}

function mergeDisplayConfig(
  defaults: DisplayConfig,
  patch: DisplayConfigPatch,
): DisplayConfig {
  return {
    ...defaults,
    ...patch,
  };
}

console.log("\n=== 实验 3：exactOptionalPropertyTypes 防护默认配置 ===");
const defaultConfig: DisplayConfig = {
  theme: "dark",
  showCurrencySymbol: true,
};
// 仅传入需要覆盖的字段，省略 theme 以保留默认值
const userPatch: DisplayConfigPatch = {
  showCurrencySymbol: false,
};
const finalConfig = mergeDisplayConfig(defaultConfig, userPatch);
console.log("合并前默认主题:", defaultConfig.theme);
console.log("合并后最终配置:", `theme=${finalConfig.theme}, showCurrencySymbol=${finalConfig.showCurrencySymbol}`);

// 4. readonly 编译期浅锁 vs Object.freeze 运行时浅冻结
interface ShallowLockedBox {
  readonly title: string;
  // 注意：这里仅锁住了 items 属性本身不能换绑，数组内部依然可变！
  readonly items: string[];
}

interface DeeplyLockedBox {
  readonly title: string;
  // 外层属性 + 内层数组双双加上 readonly，才是真正的双层编译期锁定
  readonly items: readonly string[];
}

console.log("\n=== 实验 4：readonly 编译期浅锁 vs Object.freeze 运行时浅冻结 ===");
const shallowBox: ShallowLockedBox = { title: "浅锁盒", items: ["A"] };
shallowBox.items.push("意外混入");
console.log("仅外层 readonly 的数组仍被 push 改写:", shallowBox.items.join(", "));

const deepBox: DeeplyLockedBox = { title: "双层只读盒", items: ["A"] };
const updatedDeepBox: DeeplyLockedBox = {
  ...deepBox,
  items: [...deepBox.items, "安全新增"],
};
console.log("双层只读原盒保持不变:", deepBox.items.join(", "));
console.log("双层只读新盒:", updatedDeepBox.items.join(", "));

const runtimeCard = { label: "初始标签" };
Object.freeze(runtimeCard);
console.log("Object.freeze 是否冻结第一层:", Object.isFrozen(runtimeCard));
try {
  runtimeCard.label = "强行涂改";
} catch (error) {
  if (error instanceof TypeError) {
    console.log("运行时浅冻结拦住篡改:", error.name, "-", error.message);
  }
}
