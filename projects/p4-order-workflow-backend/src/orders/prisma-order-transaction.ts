import { ConflictException, NotFoundException } from "@nestjs/common";
import type { OrderLineItem, OrderStatus } from "./orders.types.js";

/**
 * 生产级 PostgreSQL + Prisma 交互式事务精简契约：
 * 让业务层既能零耦合对接真实 PrismaClient.$transaction(async (tx) => ...)，
 * 也能在无外部数据库环境下完成严格 TypeScript 编译检查与单测验证。
 */
export interface PrismaOrderTxClient {
  $queryRawUnsafe<T>(query: string, ...values: readonly unknown[]): Promise<T>;
  inventoryItem: {
    updateMany(args: {
      where: { sku: string; availableStock?: { gte: number }; reservedStock?: { gte: number } };
      data: {
        availableStock?: { decrement?: number; increment?: number };
        reservedStock?: { increment?: number; decrement?: number };
        version: { increment: number };
      };
    }): Promise<{ count: number }>;
  };
  order: {
    updateMany(args: {
      where: { id: string; status: OrderStatus; version: number };
      data: { status: OrderStatus; version: { increment: number } };
    }): Promise<{ count: number }>;
  };
}

export interface PrismaTransactionHost {
  $transaction<T>(
    fn: (tx: PrismaOrderTxClient) => Promise<T>,
    options?: { readonly maxWait?: number; readonly timeout?: number },
  ): Promise<T>;
}

/**
 * 真实 PostgreSQL 悲观锁下单扣库存事务模板：
 * 1. 所有 SKU 先按字典序排序再用 SELECT ... FOR UPDATE 锁行，防止死锁；
 * 2. 所有读写全部严格通过回调参数 tx 执行（绝不碰外部 prisma）；
 * 3. 任一 SKU 库存不足直接抛 ConflictException，触发整个事务自动回滚。
 */
/** 合并重复 SKU 并按确定性码点序排序（与 Array.prototype.sort 一致，不依赖系统 locale） */
function normalizeItemsForLocking(items: readonly OrderLineItem[]): readonly OrderLineItem[] {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.sku, (merged.get(item.sku) ?? 0) + item.quantity);
  }
  return Array.from(merged.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([sku, quantity]) => ({ sku, quantity }));
}

export async function reserveInventoryInPrismaTx(
  prisma: PrismaTransactionHost,
  items: readonly OrderLineItem[],
): Promise<void> {
  const ordered = normalizeItemsForLocking(items);

  await prisma.$transaction(
    async (tx) => {
      for (const item of ordered) {
        const lockedRows = await tx.$queryRawUnsafe<Array<{ sku: string; available_stock: number }>>(
          `SELECT sku, available_stock FROM inventory_items WHERE sku = $1 FOR UPDATE`,
          item.sku,
        );
        const row = lockedRows[0];
        if (!row) {
          throw new NotFoundException(`库存商品 ${item.sku} 不存在`);
        }
        if (row.available_stock < item.quantity) {
          throw new ConflictException(
            `商品 ${item.sku} 可用库存不足（当前可用 ${row.available_stock}，申请 ${item.quantity}）`,
          );
        }

        const updated = await tx.inventoryItem.updateMany({
          where: { sku: item.sku, availableStock: { gte: item.quantity } },
          data: {
            availableStock: { decrement: item.quantity },
            reservedStock: { increment: item.quantity },
            version: { increment: 1 },
          },
        });
        if (updated.count === 0) {
          throw new ConflictException(`商品 ${item.sku} 并发扣减冲突，请重试`);
        }
      }
    },
    { maxWait: 3_000, timeout: 5_000 },
  );
}

/**
 * 真实 PostgreSQL 乐观锁订单审批与库存核销/回滚事务模板：
 * 通过 WHERE id = ? AND status = 'PENDING_APPROVAL' AND version = expectedVersion
 * 保证同一笔订单在并发双审批下绝对只能有 1 次生效。
 */
export async function decideOrderInPrismaTx(
  prisma: PrismaTransactionHost,
  params: {
    readonly orderId: string;
    readonly expectedVersion: number;
    readonly targetStatus: "APPROVED" | "REJECTED";
    readonly items: readonly OrderLineItem[];
  },
): Promise<void> {
  const ordered = normalizeItemsForLocking(params.items);

  await prisma.$transaction(
    async (tx) => {
      const result = await tx.order.updateMany({
        where: {
          id: params.orderId,
          status: "PENDING_APPROVAL",
          version: params.expectedVersion,
        },
        data: {
          status: params.targetStatus,
          version: { increment: 1 },
        },
      });
      if (result.count === 0) {
        throw new ConflictException("订单状态或版本号已变更，请刷新后重试（乐观锁冲突）");
      }

      for (const item of ordered) {
        const stockUpdate =
          params.targetStatus === "APPROVED"
            ? await tx.inventoryItem.updateMany({
                where: { sku: item.sku, reservedStock: { gte: item.quantity } },
                data: { reservedStock: { decrement: item.quantity }, version: { increment: 1 } },
              })
            : await tx.inventoryItem.updateMany({
                where: { sku: item.sku, reservedStock: { gte: item.quantity } },
                data: {
                  availableStock: { increment: item.quantity },
                  reservedStock: { decrement: item.quantity },
                  version: { increment: 1 },
                },
              });

        if (stockUpdate.count === 0) {
          throw new ConflictException(`商品 ${item.sku} 预占库存核销/释放失败，事务已自动回滚`);
        }
      }
    },
    { maxWait: 3_000, timeout: 5_000 },
  );
}
