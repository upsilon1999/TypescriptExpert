// L10-D02：为什么 TS 与 as 断言救不了 JSON.parse？用 Zod Schema + z.infer 守住运行时边界
import { z } from "zod";

// 实验 1（反面警钟）：仅靠接口 + as 断言强转 JSON.parse，编译期零报错、运行时算炸
interface UnsafeOrderItem {
  readonly id: string;
  readonly amountCents: number;
  readonly category: "food" | "study" | "transport";
}

console.log("=== 实验 1（反面警钟）：JSON.parse + as 断言放行脏数据 ===");

// 模拟被外部手动改坏的 JSON：amountCents 误写成了字符串 "3850"，category 也是非法值
const tamperedJson =
  '{"id": "ORD-01", "amountCents": "3850", "category": "unknown_tag"}';

// 危险反例：as 只是蒙住编译器的眼睛，运行时不会做任何开箱检查！
const unsafeOrder = JSON.parse(tamperedJson) as UnsafeOrderItem;
const shippingFeeCents = 1000;
const brokenTotal = shippingFeeCents + unsafeOrder.amountCents;

console.log(`  编译期 tsc 检查：0 报错（as 强转骗过了编译器）`);
console.log(
  `  运行时 1000 + amountCents 竟然算成：${JSON.stringify(brokenTotal)}（真实类型：${typeof brokenTotal}）`,
);
console.log(`  非法分类也被静默放行：category = ${unsafeOrder.category}`);

// 实验 2（正道防线）：Zod Schema + safeParse 结构化拦截语法错与字段错
const OrderItemSchema = z.object({
  id: z.string().trim().min(1, "订单编号不能为空"),
  amountCents: z
    .number({ invalid_type_error: "金额必须是数字（整数分）" })
    .int("金额必须为整数“分”，不能带小数")
    .positive("金额必须大于 0"),
  category: z.enum(["food", "study", "transport"], {
    errorMap: () => ({ message: "分类必须是 food / study / transport 之一" }),
  }),
});

// 单一真相源：从 Zod Schema 自动反推等价的 TypeScript 静态类型，无需重复手写 interface
type OrderItem = z.infer<typeof OrderItemSchema>;

type ParseOrderResult =
  | { readonly ok: true; readonly data: OrderItem }
  | {
      readonly ok: false;
      readonly stage: "JSON_SYNTAX" | "ZOD_SCHEMA";
      readonly errors: readonly string[];
    };

function parseOrderJson(rawJson: string): ParseOrderResult {
  // 第 1 道安检：把 JSON.parse 的结果立刻收进 unknown，并用 try...catch 拦截语法损坏
  let rawData: unknown;
  try {
    rawData = JSON.parse(rawJson);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      stage: "JSON_SYNTAX",
      errors: [`JSON 文本语法损坏：${detail}`],
    };
  }

  // 第 2 道安检：使用 safeParse 开箱验货，不抛异常而是返回结构化结果
  const checked = OrderItemSchema.safeParse(rawData);
  if (!checked.success) {
    const errors = checked.error.issues.map((issue) => {
      const fieldPath = issue.path.length > 0 ? issue.path.join(".") : "(根节点)";
      return `${fieldPath} -> ${issue.message}`;
    });
    return { ok: false, stage: "ZOD_SCHEMA", errors };
  }

  return { ok: true, data: checked.data };
}

function formatOrderSummary(item: OrderItem): string {
  const totalWithShipping = item.amountCents + 1000;
  return `${item.id} | 分类=${item.category} | 金额=${item.amountCents}分 | 含运费合计=${totalWithShipping}分`;
}

console.log("\n=== 实验 2（正道防线）：Zod safeParse 拦截三类外部样本 ===");

const validSampleJson = '{"id": "ORD-01", "amountCents": 3850, "category": "food"}';
const brokenSyntaxJson = '{"id": "ORD-02", "amountCents": 2500';
const dirtyFieldsJson = '{"id": "   ", "amountCents": -500, "category": "gambling"}';

const samples: readonly { readonly label: string; readonly text: string }[] = [
  { label: "样本 A（合法 JSON）", text: validSampleJson },
  { label: "样本 B（缺右括号的损坏 JSON）", text: brokenSyntaxJson },
  { label: "样本 C（空编号 + 负金额 + 非法分类）", text: dirtyFieldsJson },
];

for (const sample of samples) {
  const result = parseOrderJson(sample.text);
  if (result.ok) {
    console.log(`  [${sample.label}] 校验放行 -> ${formatOrderSummary(result.data)}`);
  } else {
    console.log(`  [${sample.label}] 在 ${result.stage} 阶段拦截：`);
    for (const errText of result.errors) {
      console.log(`    - ${errText}`);
    }
  }
}

// 实验 3（单一真相源）：z.infer 派生类型直接约束下游源码
console.log("\n=== 实验 3（单一真相源）：z.infer 驱动下游静态类型 ===");

const localOrder: OrderItem = {
  id: "ORD-99",
  amountCents: 1200,
  category: "study",
};
console.log(`  下游纯函数安全消费：${formatOrderSummary(localOrder)}`);
