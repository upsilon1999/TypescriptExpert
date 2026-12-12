// L07-D01：控制流分析、内置收窄工具箱与自定义类型守卫实验室

// --- 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ---
function formatDiscountBuggy(discountCents: number | undefined): string {
  // ❌ 危险写法：0 也是假值（Falsy），会被 !discountCents 误当成“未填写”
  if (!discountCents) {
    return "未设置折扣";
  }
  return `立减 ¥${(discountCents / 100).toFixed(2)}`;
}

function formatDiscountSafe(discountInput: number | string | null | undefined): string {
  // ✅ 精确判空：只拦住 undefined 与 null，绝不误杀 0 元免单
  if (discountInput === undefined || discountInput === null) {
    return "未设置折扣";
  }
  if (typeof discountInput === "string") {
    const trimmed = discountInput.trim();
    if (trimmed === "") {
      return "未设置折扣";
    }
    return `折扣码：${trimmed.toUpperCase()}`;
  }
  // 经过上面两次收窄，控制流分析确定此处 discountInput 必然只剩 number
  return `立减 ¥${(discountInput / 100).toFixed(2)}`;
}

// --- 实验 2：in 运算符按独有属性区分对象联合 ---
interface EmailNotice {
  readonly email: string;
  readonly subject: string;
}

interface SmsNotice {
  readonly phone: string;
  readonly templateCode: string;
}

type UserNotice = EmailNotice | SmsNotice;

function formatNotice(notice: UserNotice): string {
  // 只有在 "phone" in notice 成立后，编译器才确信 notice 是 SmsNotice
  if ("phone" in notice) {
    return `[短信通道] 发送模板 ${notice.templateCode} 到 ${notice.phone}`;
  }
  // 排除 SmsNotice 后，此处自动收窄为 EmailNotice
  return `[邮件通道] 发送主题《${notice.subject}》到 ${notice.email}`;
}

// --- 实验 3：Array.isArray 精准区分单值与数组 ---
function normalizeTags(input: string | string[]): readonly string[] {
  // 注意：typeof ["TypeScript"] 的结果是 "object"，分不清数组和普通对象，必须用 Array.isArray
  if (Array.isArray(input)) {
    return input.map((tag) => tag.trim().toLowerCase());
  }
  return [input.trim().toLowerCase()];
}

// --- 实验 4：自定义类型守卫（类型谓词 x is T）把 unknown 验明正身 ---
interface CouponPayload {
  readonly code: string;
  readonly discountCents: number;
}

// 返回类型写 raw is CouponPayload（类型谓词），才能把收窄结论传递到调用处
function isCouponPayload(raw: unknown): raw is CouponPayload {
  if (typeof raw !== "object" || raw === null) {
    return false;
  }
  if (!("code" in raw) || !("discountCents" in raw)) {
    return false;
  }
  return (
    typeof raw.code === "string" &&
    raw.code.trim() !== "" &&
    typeof raw.discountCents === "number" &&
    Number.isInteger(raw.discountCents) &&
    raw.discountCents >= 0
  );
}

function summarizeUnknownCoupon(candidate: unknown): string {
  if (isCouponPayload(candidate)) {
    // 守卫返回 true 后，candidate 已安全收窄为 CouponPayload
    return `合法优惠券 ${candidate.code}（减免 ¥${(candidate.discountCents / 100).toFixed(2)}）`;
  }
  return "拦截非法数据：不符合 CouponPayload 结构";
}

console.log("=== 实验 1：typeof 与真值收窄的边界（警惕 0 被误杀） ===");
console.log("错误真值判断传入 0 :", formatDiscountBuggy(0));
console.log("精确判空传入 0     :", formatDiscountSafe(0));
console.log("精确判空传入 null  :", formatDiscountSafe(null));
console.log("精确判空传入字符串 :", formatDiscountSafe("  vip50  "));

console.log("\n=== 实验 2：in 运算符按独有属性区分对象联合 ===");
console.log(formatNotice({ email: "dev@example.com", subject: "月度账单已生成" }));
console.log(formatNotice({ phone: "13800001234", templateCode: "SMS_VERIFY_01" }));

console.log("\n=== 实验 3：Array.isArray 精准区分单值与数组 ===");
console.log("typeof 数组的结果是 :", typeof ["TypeScript"]);
console.log("单标签输入归一化   :", normalizeTags("  TypeScript  ").join(", "));
console.log("多标签输入归一化   :", normalizeTags(["  React ", " NodeJS "]).join(", "));

console.log("\n=== 实验 4：自定义类型守卫（x is T）把 unknown 验明正身 ===");
const rawSamples: readonly unknown[] = [
  { code: "SAVE20", discountCents: 2000 },
  { code: "FREE0", discountCents: 0 },
  null,
  { code: "BAD", discountCents: -100 },
  { code: "MISSING_AMOUNT" },
];

for (const sample of rawSamples) {
  console.log(" ->", summarizeUnknownCoupon(sample));
}
