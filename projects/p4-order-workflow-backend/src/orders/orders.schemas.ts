import { z } from "zod";

export const OrderLineItemSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .regex(/^[A-Z0-9-]{3,40}$/, "SKU 格式不正确（仅允许大写字母、数字与短横线）"),
    quantity: z
      .number({ invalid_type_error: "采购数量必须是数字" })
      .int("采购数量必须是整数")
      .min(1, "采购数量至少为 1")
      .max(1000, "单行采购数量最多为 1000"),
  })
  .strict();

export const CreateOrderSchema = z
  .object({
    title: z.string().trim().min(2, "订单标题至少 2 个字符").max(120, "订单标题最多 120 个字符"),
    totalCents: z
      .number({ invalid_type_error: "订单金额（分）必须是数字" })
      .int("订单金额（分）必须是整数")
      .positive("订单金额（分）必须大于 0"),
    items: z.array(OrderLineItemSchema).min(1, "商品明细至少包含 1 项").max(20, "单笔订单最多 20 项商品").optional(),
  })
  .strict();

export const OrderDecisionSchema = z
  .object({
    comment: z.string().trim().min(1, "审批意见不能为空白").max(300, "审批意见最多 300 个字符").optional(),
    expectedVersion: z
      .number({ invalid_type_error: "乐观锁版本号必须是数字" })
      .int("乐观锁版本号必须是整数")
      .positive("乐观锁版本号必须大于 0")
      .optional(),
  })
  .strict();

export const OrderIdParamSchema = z
  .string()
  .trim()
  .regex(/^ord_[0-9]+$/, "订单 ID 格式不正确（示例：ord_1）");

export type OrderLineItemInput = z.infer<typeof OrderLineItemSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type OrderDecisionInput = z.infer<typeof OrderDecisionSchema>;
