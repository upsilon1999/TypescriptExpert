import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { InventoryItemEntity } from "./orders.types.js";

export const INVENTORY_REPOSITORY = Symbol("INVENTORY_REPOSITORY");

export interface InventoryRepository {
  findAll(): readonly InventoryItemEntity[];
  findBySku(sku: string): InventoryItemEntity | undefined;
  /**
   * 按 SKU 字典序加行级排他锁（防死锁）并在回调内提供原子回滚保障：
   * 若回调抛出任何异常，本事务期间修改的所有库存行自动恢复到加锁前的快照。
   */
  runWithRowLocks<T>(skus: readonly string[], task: () => Promise<T>): Promise<T>;
  reserveStock(sku: string, quantity: number): Promise<InventoryItemEntity>;
  commitReservedStock(sku: string, quantity: number): Promise<InventoryItemEntity>;
  releaseReservedStock(sku: string, quantity: number): Promise<InventoryItemEntity>;
}

const DEFAULT_INVENTORY: readonly InventoryItemEntity[] = [
  { sku: "SKU-LAPTOP-PRO", name: "开发工作站笔记本", availableStock: 10, reservedStock: 0, version: 1 },
  { sku: "SKU-MONITOR-4K", name: "4K 专业显示器", availableStock: 5, reservedStock: 0, version: 1 },
];

@Injectable()
export class InMemoryInventoryRepository implements InventoryRepository {
  private readonly store = new Map<string, InventoryItemEntity>();
  private readonly lockTails = new Map<string, Promise<void>>();
  private ioDelayMs = 0;

  constructor() {
    for (const item of DEFAULT_INVENTORY) {
      this.store.set(item.sku, { ...item });
    }
  }

  /** 仅用于并发集成测试：重置指定 SKU 库存以精准构造 20 并发抢 5 件压测 */
  setStockForTesting(sku: string, availableStock: number, reservedStock = 0): void {
    const existing = this.store.get(sku);
    this.store.set(sku, {
      sku,
      name: existing?.name ?? sku,
      availableStock,
      reservedStock,
      version: (existing?.version ?? 0) + 1,
    });
  }

  /** 仅用于并发集成测试：注入模拟数据库 I/O 延迟，显式暴露异步并发交错窗口 */
  setIoDelayMsForTesting(delayMs: number): void {
    this.ioDelayMs = Math.max(0, delayMs);
  }

  findAll(): readonly InventoryItemEntity[] {
    return Array.from(this.store.values()).map((item) => ({ ...item }));
  }

  findBySku(sku: string): InventoryItemEntity | undefined {
    const found = this.store.get(sku);
    return found ? { ...found } : undefined;
  }

  async runWithRowLocks<T>(skus: readonly string[], task: () => Promise<T>): Promise<T> {
    // 严格按 SKU 字典序加锁，彻底杜绝多商品批量下单时的环路死锁（Deadlock）
    const orderedSkus = [...new Set(skus)].sort();
    const releases: Array<() => void> = [];

    for (const sku of orderedSkus) {
      const prev = this.lockTails.get(sku) ?? Promise.resolve();
      let release!: () => void;
      const next = new Promise<void>((resolve) => {
        release = resolve;
      });
      this.lockTails.set(sku, prev.then(() => next));
      await prev;
      releases.push(release);
    }

    // 拍下已锁定 SKU 的事务前快照，用于异常时全量回滚
    const rollbackSnapshots = new Map<string, InventoryItemEntity>();
    for (const sku of orderedSkus) {
      const current = this.store.get(sku);
      if (current) {
        rollbackSnapshots.set(sku, { ...current });
      }
    }

    try {
      return await task();
    } catch (error) {
      for (const [sku, snapshot] of rollbackSnapshots.entries()) {
        this.store.set(sku, { ...snapshot });
      }
      throw error;
    } finally {
      for (const release of releases.reverse()) {
        release();
      }
    }
  }

  async reserveStock(sku: string, quantity: number): Promise<InventoryItemEntity> {
    const current = this.store.get(sku);
    if (!current) {
      throw new NotFoundException(`库存商品 ${sku} 不存在`);
    }
    await this.simulateIo();
    if (current.availableStock < quantity) {
      throw new ConflictException(
        `商品 ${sku} 可用库存不足（当前可用 ${current.availableStock}，申请 ${quantity}）`,
      );
    }
    const updated: InventoryItemEntity = {
      ...current,
      availableStock: current.availableStock - quantity,
      reservedStock: current.reservedStock + quantity,
      version: current.version + 1,
    };
    this.store.set(sku, updated);
    return { ...updated };
  }

  async commitReservedStock(sku: string, quantity: number): Promise<InventoryItemEntity> {
    const current = this.store.get(sku);
    if (!current) {
      throw new NotFoundException(`库存商品 ${sku} 不存在`);
    }
    await this.simulateIo();
    if (current.reservedStock < quantity) {
      throw new ConflictException(
        `商品 ${sku} 预占库存异常（当前预占 ${current.reservedStock}，待核销 ${quantity}）`,
      );
    }
    const updated: InventoryItemEntity = {
      ...current,
      reservedStock: current.reservedStock - quantity,
      version: current.version + 1,
    };
    this.store.set(sku, updated);
    return { ...updated };
  }

  async releaseReservedStock(sku: string, quantity: number): Promise<InventoryItemEntity> {
    const current = this.store.get(sku);
    if (!current) {
      throw new NotFoundException(`库存商品 ${sku} 不存在`);
    }
    await this.simulateIo();
    if (current.reservedStock < quantity) {
      throw new ConflictException(
        `商品 ${sku} 预占库存异常（当前预占 ${current.reservedStock}，待释放 ${quantity}）`,
      );
    }
    const updated: InventoryItemEntity = {
      ...current,
      availableStock: current.availableStock + quantity,
      reservedStock: current.reservedStock - quantity,
      version: current.version + 1,
    };
    this.store.set(sku, updated);
    return { ...updated };
  }

  private async simulateIo(): Promise<void> {
    if (this.ioDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.ioDelayMs));
    }
  }
}
