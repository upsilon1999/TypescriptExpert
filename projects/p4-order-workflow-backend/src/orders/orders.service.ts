import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ORDER_REPOSITORY, type OrderRepository } from "./orders.repository.js";
import type { CreateOrderInput, OrderEntity } from "./orders.types.js";

@Injectable()
export class OrdersService {
  // 仅用于当前内存演示阶段生成模拟递增单号；L28 接入 PostgreSQL 后将由数据库主键/序列接管。
  // 注意：企业级单例 Service 严禁存放请求级用户状态（如 currentUserId）以防并发串味。
  private sequence = 1;

  constructor(@Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository) {}

  createOrder(input: CreateOrderInput): OrderEntity {
    const title = input.title.trim();
    if (!title) {
      throw new BadRequestException("订单标题不能为空");
    }
    if (!Number.isInteger(input.totalCents) || input.totalCents <= 0) {
      throw new BadRequestException("订单金额（分）必须是大于 0 的整数");
    }

    const seq = this.sequence++;
    const order: OrderEntity = {
      id: `ord_${seq}`,
      orderNo: `PO-2026-${String(seq).padStart(4, "0")}`,
      requesterId: input.requesterId.trim(),
      title,
      totalCents: input.totalCents,
      status: "PENDING_APPROVAL",
      createdAt: new Date().toISOString(),
    };
    return this.repo.save(order);
  }

  listOrders(): readonly OrderEntity[] {
    return this.repo.findAll();
  }

  getOrderById(id: string): OrderEntity {
    const found = this.repo.findById(id);
    if (!found) {
      throw new NotFoundException(`订单 ${id} 不存在`);
    }
    return found;
  }
}
