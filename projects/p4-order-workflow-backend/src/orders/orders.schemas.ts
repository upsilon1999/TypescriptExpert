import { z } from "zod";

export const CreateOrderSchema = z
  .object({
    requesterId: z.string().trim().min(1, "申请人 ID 不能为空").max(64, "申请人 ID 过长"),
    title: z.string().trim().min(2, "订单标题至少 2 个字符").max(120, "订单标题最多 120 个字符"),
    totalCents: z
      .number({ invalid_type_error: "订单金额（分）必须是数字" })
      .int("订单金额（分）必须是整数")
      .positive("订单金额（分）必须大于 0"),
  })
  .strict();

export const OrderIdParamSchema = z
  .string()
  .trim()
  .regex(/^ord_[0-9]+$/, "订单 ID 格式不正确（示例：ord_1）");

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
