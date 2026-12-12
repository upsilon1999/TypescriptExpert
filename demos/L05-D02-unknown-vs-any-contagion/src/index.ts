// === 实验 1：any 毒药实况——关闭安检并向下游传染，编译全绿但运行炸雷 ===
function parseUnsafeTag(rawInput: any): string { // @ts-expert-allow-any: 教学反例：演示 any 关闭安检并向下游传染
  // 危险的传染链：因为 rawInput 是 any，downstream 也会自动被传染成 any！
  const downstream = rawInput;
  // 哪怕上游误传了数字 2026，直接调用字符串专属方法 .trim().toUpperCase()，tsc 也一言不发！
  return downstream.trim().toUpperCase();
}

console.log("=== 实验 1：any 毒药实况——关闭安检并向下游传染 ===");
console.log(`[any 传入字符串] 侥幸成功 -> "${parseUnsafeTag("  coffee  ")}"`);

try {
  // 外部数据不小心传进来一个数字 2026：编译期安检因为 any 已罢工，运行时当场爆炸！
  const crashResult = parseUnsafeTag(2026);
  console.log(`[any 传入数字] 结果 -> ${crashResult}`);
} catch (error) {
  if (error instanceof Error) {
    console.log(`[any 传入数字] 运行时当场崩溃！捕获异常：${error.name}: ${error.message}`);
  }
}

// === 实验 2：unknown 安全门卫——任何值都能收进来，但必须先过 typeof 安检才能操作 ===
function formatSafeInput(rawInput: unknown): string {
  // 动手改错实验 A 位置：如果取消下面这行注释，未做安检直接调用 .toUpperCase()，tsc 会立刻报 TS18046 拦住你！
  // console.log(rawInput.toUpperCase());

  if (typeof rawInput === "string") {
    const cleaned = rawInput.trim();
    if (cleaned === "") {
      return "（空字符串）";
    }
    return `文本标签：${cleaned.toUpperCase()}`;
  }

  if (typeof rawInput === "number") {
    return `数字编号：#${rawInput.toFixed(0)}`;
  }

  if (rawInput === null) {
    return "（空值 null，已安全拦截）";
  }

  return "（其他未知类型，已安全兜底）";
}

console.log("\n=== 实验 2：unknown 安全门卫——先安检收窄再使用 ===");
console.log(`[unknown 传入 "  coffee  "] -> ${formatSafeInput("  coffee  ")}`);
console.log(`[unknown 传入 2026]         -> ${formatSafeInput(2026)}`);
console.log(`[unknown 传入 null]         -> ${formatSafeInput(null)}`);
console.log(`[unknown 传入 true]         -> ${formatSafeInput(true)}`);
