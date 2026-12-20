import { Injectable } from "@nestjs/common";
import { encodeOrderCursor, resolveExpectedOrderIndex } from "./order-query-sql.js";
import type {
  OrderEntity,
  OrderPageResult,
  OrderSearchFilters,
  OrderStatus,
} from "./orders.types.js";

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
  /**
   * 面向复合索引与键集游标分页的多条件检索（对应 PostgreSQL ORDER BY created_at DESC, id DESC LIMIT n+1）。
   */
  search(filters: OrderSearchFilters): OrderPageResult;
}

/** 与 PostgreSQL ORDER BY created_at DESC, id DESC 保持 100% 相同的确定性降序比较器 */
function compareOrderDesc(
  a: { readonly createdAt: string; readonly id: string },
  b: { readonly createdAt: string; readonly id: string },
): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt > b.createdAt ? -1 : 1;
  }
  if (a.id !== b.id) {
    return a.id > b.id ? -1 : 1;
  }
  return 0;
}

@Injectable()
export class InMemoryOrderRepository implements OrderRepository {
  private readonly store = new Map<string, OrderEntity>();
  /** 内存二级索引桶：模拟 status 与 requesterId 索引，避免每次检索全表扫描 */
  private readonly statusIndex = new Map<OrderStatus, Set<string>>();
  private readonly requesterIndex = new Map<string, Set<string>>();

  private syncSecondaryIndexes(previous: OrderEntity | undefined, next: OrderEntity): void {
    if (previous && previous.status !== next.status) {
      this.statusIndex.get(previous.status)?.delete(previous.id);
    }
    if (previous && previous.requesterId !== next.requesterId) {
      this.requesterIndex.get(previous.requesterId)?.delete(previous.id);
    }

    let statusBucket = this.statusIndex.get(next.status);
    if (!statusBucket) {
      statusBucket = new Set<string>();
      this.statusIndex.set(next.status, statusBucket);
    }
    statusBucket.add(next.id);

    let requesterBucket = this.requesterIndex.get(next.requesterId);
    if (!requesterBucket) {
      requesterBucket = new Set<string>();
      this.requesterIndex.set(next.requesterId, requesterBucket);
    }
    requesterBucket.add(next.id);
  }

  save(order: OrderEntity): OrderEntity {
    const previous = this.store.get(order.id);
    this.store.set(order.id, order);
    this.syncSecondaryIndexes(previous, order);
    return order;
  }

  compareAndSwap(id: string, expectedVersion: number, nextOrder: OrderEntity): OrderEntity | null {
    const current = this.store.get(id);
    if (!current || current.version !== expectedVersion) {
      return null;
    }
    this.store.set(id, nextOrder);
    this.syncSecondaryIndexes(current, nextOrder);
    return nextOrder;
  }

  findAll(): readonly OrderEntity[] {
    return Array.from(this.store.values());
  }

  findById(id: string): OrderEntity | undefined {
    return this.store.get(id);
  }

  search(filters: OrderSearchFilters): OrderPageResult {
    const totalRows = this.store.size;
    let candidateIds: Iterable<string>;
    let usedIndex = false;

    // 根据等值条件挑选更窄的二级索引桶，模拟数据库最左前缀筛选
    const statusBucket = filters.status !== undefined ? this.statusIndex.get(filters.status) : undefined;
    const requesterBucket =
      filters.requesterId !== undefined ? this.requesterIndex.get(filters.requesterId) : undefined;

    if (filters.status !== undefined && filters.requesterId !== undefined) {
      usedIndex = true;
      if (!statusBucket || !requesterBucket) {
        candidateIds = [];
      } else {
        // 取两个索引桶中较小的一个作为驱动集合
        candidateIds = statusBucket.size <= requesterBucket.size ? statusBucket : requesterBucket;
      }
    } else if (filters.status !== undefined) {
      usedIndex = true;
      candidateIds = statusBucket ?? [];
    } else if (filters.requesterId !== undefined) {
      usedIndex = true;
      candidateIds = requesterBucket ?? [];
    } else {
      candidateIds = this.store.keys();
    }

    const candidates: OrderEntity[] = [];
    let scannedRows = 0;

    for (const id of candidateIds) {
      const order = this.store.get(id);
      if (!order) continue;
      scannedRows += 1;

      if (filters.status !== undefined && order.status !== filters.status) continue;
      if (filters.requesterId !== undefined && order.requesterId !== filters.requesterId) continue;
      if (filters.excludeRequesterId !== undefined && order.requesterId === filters.excludeRequesterId) {
        continue;
      }
      if (filters.minCents !== undefined && order.totalCents < filters.minCents) continue;
      if (filters.maxCents !== undefined && order.totalCents > filters.maxCents) continue;
      if (filters.cursor !== undefined && compareOrderDesc(order, filters.cursor) <= 0) {
        continue;
      }

      candidates.push(order);
    }

    candidates.sort(compareOrderDesc);

    const hasNextPage = candidates.length > filters.limit;
    const items = hasNextPage ? candidates.slice(0, filters.limit) : candidates;
    const lastItem = items[items.length - 1];
    const nextCursor =
      hasNextPage && lastItem
        ? encodeOrderCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
        : null;

    const indexName = resolveExpectedOrderIndex(filters);
    // 注：无筛选且无游标时，内存 Map 未维护全局有序树，因此演示为 SEQ_SCAN；
    // 在真实 PostgreSQL 生产库中，该排序查询可直接走 idx_orders_created_desc 倒序取前 limit 条。
    return {
      items,
      pageInfo: {
        limit: filters.limit,
        hasNextPage,
        nextCursor,
      },
      queryPlan: {
        strategy: usedIndex || filters.cursor !== undefined ? "INDEX_SCAN" : "SEQ_SCAN",
        indexName: usedIndex || filters.cursor !== undefined ? indexName : null,
        scannedRows,
        totalRows,
        usesKeysetPagination: true,
      },
    };
  }
}
