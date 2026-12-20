import { Injectable } from "@nestjs/common";
import type { OrderEntity } from "./orders.types.js";

/**
 * 自定义依赖令牌（Injection Token）：
 * TypeScript 的 interface 在编译成 JS 后会被擦除，
 * 因此必须用 Symbol Token 作为运行时注入标识，实现“面向接口编程”。
 */
export const ORDER_REPOSITORY = Symbol("ORDER_REPOSITORY");

export interface OrderRepository {
  save(order: OrderEntity): OrderEntity;
  /**
   * 乐观锁原子条件更新（等价于 SQL: UPDATE orders SET ..., version = version + 1 WHERE id = ? AND version = expectedVersion）：
   * 仅当当前存储记录存在且版本号与 expectedVersion 完全一致时才写入并返回新实体，否则返回 null。
   */
  compareAndSwap(id: string, expectedVersion: number, nextOrder: OrderEntity): OrderEntity | null;
  findAll(): readonly OrderEntity[];
  findById(id: string): OrderEntity | undefined;
}

@Injectable()
export class InMemoryOrderRepository implements OrderRepository {
  private readonly store = new Map<string, OrderEntity>();

  save(order: OrderEntity): OrderEntity {
    this.store.set(order.id, order);
    return order;
  }

  compareAndSwap(id: string, expectedVersion: number, nextOrder: OrderEntity): OrderEntity | null {
    const current = this.store.get(id);
    if (!current || current.version !== expectedVersion) {
      return null;
    }
    this.store.set(id, nextOrder);
    return nextOrder;
  }

  findAll(): readonly OrderEntity[] {
    return Array.from(this.store.values());
  }

  findById(id: string): OrderEntity | undefined {
    return this.store.get(id);
  }
}
