import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import type { AuthActor } from "../auth/auth.types.js";
import { INVENTORY_REPOSITORY, type InventoryRepository } from "./inventory.repository.js";
import { canViewOrder, evaluateOrderDecisionPolicy } from "./order-policy.js";
import { ORDER_REPOSITORY, type OrderRepository } from "./orders.repository.js";
import type {
  CreateOrderInput,
  InventoryItemEntity,
  OrderDecisionInput,
  OrderEntity,
  OrderLineItem,
} from "./orders.types.js";

function toOrderSnapshot(order: OrderEntity): Readonly<Record<string, unknown>> {
  return {
    id: order.id,
    orderNo: order.orderNo,
    requesterId: order.requesterId,
    title: order.title,
    totalCents: order.totalCents,
    status: order.status,
    version: order.version,
    ...(order.items !== undefined ? { items: order.items } : {}),
    ...(order.decidedBy !== undefined ? { decidedBy: order.decidedBy } : {}),
    ...(order.decisionComment !== undefined ? { decisionComment: order.decisionComment } : {}),
    ...(order.decidedAt !== undefined ? { decidedAt: order.decidedAt } : {}),
  };
}

/** 合并重复 SKU 并按 SKU 字典序排序，确保批量加锁顺序全局唯一（从根源防死锁） */
function normalizeOrderItems(items: readonly OrderLineItem[] | undefined): readonly OrderLineItem[] | undefined {
  if (!items || items.length === 0) {
    return undefined;
  }
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.sku, (merged.get(item.sku) ?? 0) + item.quantity);
  }
  return Array.from(merged.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([sku, quantity]) => ({ sku, quantity }));
}

@Injectable()
export class OrdersService {
  // 仅用于当前内存演示阶段生成模拟递增单号；接真库时由数据库主键/序列接管。
  // 注意：企业级单例 Service 严禁存放请求级用户状态（如 currentUserId）以防并发串味。
  private sequence = 1;

  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository,
    @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepo: InventoryRepository,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  listInventory(): readonly InventoryItemEntity[] {
    return this.inventoryRepo.findAll();
  }

  async createOrder(
    actor: AuthActor,
    input: CreateOrderInput,
    requestId: string,
  ): Promise<OrderEntity> {
    const title = input.title.trim();
    if (!title) {
      throw new BadRequestException("订单标题不能为空");
    }
    if (!Number.isInteger(input.totalCents) || input.totalCents <= 0) {
      throw new BadRequestException("订单金额（分）必须是大于 0 的整数");
    }

    const normalizedItems = normalizeOrderItems(input.items);

    const createAndPersist = (): OrderEntity => {
      const seq = this.sequence++;
      // 安全铁律：requesterId 强制取自服务端已认证的 actor.id，绝不信任客户端 Body 传入
      const order: OrderEntity = {
        id: `ord_${seq}`,
        orderNo: `PO-2026-${String(seq).padStart(4, "0")}`,
        requesterId: actor.id,
        title,
        totalCents: input.totalCents,
        status: "PENDING_APPROVAL",
        version: 1,
        ...(normalizedItems ? { items: normalizedItems } : {}),
        createdAt: new Date().toISOString(),
      };
      return this.repo.save(order);
    };

    let saved: OrderEntity;
    if (normalizedItems && normalizedItems.length > 0) {
      const skus = normalizedItems.map((item) => item.sku);
      // 悲观行锁 + 原子回滚边界：按 SKU 字典序锁行，任一 SKU 库存不足则前序扣减全部自动回滚
      saved = await this.inventoryRepo.runWithRowLocks(skus, async () => {
        for (const item of normalizedItems) {
          await this.inventoryRepo.reserveStock(item.sku, item.quantity);
        }
        return createAndPersist();
      });
    } else {
      saved = createAndPersist();
    }

    this.auditService.record({
      requestId,
      actorId: actor.id,
      actorRole: actor.role,
      action: "ORDER_CREATED",
      resourceType: "ORDER",
      resourceId: saved.id,
      outcome: "SUCCESS",
      afterSnapshot: toOrderSnapshot(saved),
    });

    return saved;
  }

  listOrders(actor: AuthActor): readonly OrderEntity[] {
    const all = this.repo.findAll();
    return all.filter((order) => canViewOrder(actor, order));
  }

  getOrderById(actor: AuthActor, id: string, requestId: string): OrderEntity {
    const found = this.repo.findById(id);
    if (!found) {
      throw new NotFoundException(`订单 ${id} 不存在`);
    }
    if (!canViewOrder(actor, found)) {
      this.auditService.record({
        requestId,
        actorId: actor.id,
        actorRole: actor.role,
        action: "ORDER_VIEW_DENIED",
        resourceType: "ORDER",
        resourceId: found.id,
        outcome: "DENIED",
        reason: "BOLA 归属隔离拦截：员工不可查看他人订单",
      });
      // 防 IDOR/BOLA 探测：对无权查看的私有资源统一返回 404，不暴露订单号存在与否
      throw new NotFoundException(`订单 ${id} 不存在`);
    }
    return found;
  }

  async approveOrder(
    actor: AuthActor,
    id: string,
    decision: OrderDecisionInput,
    requestId: string,
  ): Promise<OrderEntity> {
    return this.decideOrder(actor, id, "APPROVED", decision, requestId);
  }

  async rejectOrder(
    actor: AuthActor,
    id: string,
    decision: OrderDecisionInput,
    requestId: string,
  ): Promise<OrderEntity> {
    return this.decideOrder(actor, id, "REJECTED", decision, requestId);
  }

  private async decideOrder(
    actor: AuthActor,
    id: string,
    targetStatus: "APPROVED" | "REJECTED",
    decision: OrderDecisionInput,
    requestId: string,
  ): Promise<OrderEntity> {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`订单 ${id} 不存在`);
    }

    const expectedVersion = decision.expectedVersion ?? existing.version;
    if (existing.version !== expectedVersion) {
      const conflictReason = `乐观锁冲突：订单当前版本为 v${existing.version}，请求携带版本为 v${expectedVersion}`;
      this.auditService.record({
        requestId,
        actorId: actor.id,
        actorRole: actor.role,
        action: targetStatus === "APPROVED" ? "ORDER_APPROVE_DENIED" : "ORDER_REJECT_DENIED",
        resourceType: "ORDER",
        resourceId: existing.id,
        outcome: "DENIED",
        reason: conflictReason,
        beforeSnapshot: toOrderSnapshot(existing),
      });
      throw new ConflictException(conflictReason);
    }

    const policy = evaluateOrderDecisionPolicy(actor, existing);
    if (!policy.allowed) {
      this.auditService.record({
        requestId,
        actorId: actor.id,
        actorRole: actor.role,
        action: targetStatus === "APPROVED" ? "ORDER_APPROVE_DENIED" : "ORDER_REJECT_DENIED",
        resourceType: "ORDER",
        resourceId: existing.id,
        outcome: "DENIED",
        reason: policy.reason,
        beforeSnapshot: toOrderSnapshot(existing),
      });
      if (policy.kind === "CONFLICT") {
        throw new ConflictException(policy.reason);
      }
      throw new ForbiddenException(policy.reason);
    }

    const updated: OrderEntity = {
      ...existing,
      status: targetStatus,
      version: existing.version + 1,
      decidedBy: actor.id,
      ...(decision.comment !== undefined ? { decisionComment: decision.comment } : {}),
      decidedAt: new Date().toISOString(),
    };

    const items = existing.items ?? [];
    let saved: OrderEntity | null = null;

    if (items.length > 0) {
      const skus = items.map((item) => item.sku);
      saved = await this.inventoryRepo.runWithRowLocks(skus, async () => {
        // 乐观锁 CAS：仅当订单版本仍为 expectedVersion 时才推进状态，防止并发双审批重复核销/释放库存
        const swapped = this.repo.compareAndSwap(existing.id, expectedVersion, updated);
        if (!swapped) {
          return null;
        }
        try {
          for (const item of items) {
            if (targetStatus === "APPROVED") {
              await this.inventoryRepo.commitReservedStock(item.sku, item.quantity);
            } else {
              await this.inventoryRepo.releaseReservedStock(item.sku, item.quantity);
            }
          }
          return swapped;
        } catch (error) {
          // 若库存核销/释放中途失败，同时回滚订单状态到事务前快照
          this.repo.save(existing);
          throw error;
        }
      });
    } else {
      // 让出一次微任务调度，确保并发调用下由乐观锁 compareAndSwap 承担原子仲裁
      await Promise.resolve();
      saved = this.repo.compareAndSwap(existing.id, expectedVersion, updated);
    }

    if (!saved) {
      const conflictReason = "订单已被其他审批人并发处理（乐观锁版本冲突），请刷新后重试";
      this.auditService.record({
        requestId,
        actorId: actor.id,
        actorRole: actor.role,
        action: targetStatus === "APPROVED" ? "ORDER_APPROVE_DENIED" : "ORDER_REJECT_DENIED",
        resourceType: "ORDER",
        resourceId: existing.id,
        outcome: "DENIED",
        reason: conflictReason,
        beforeSnapshot: toOrderSnapshot(existing),
      });
      throw new ConflictException(conflictReason);
    }

    this.auditService.record({
      requestId,
      actorId: actor.id,
      actorRole: actor.role,
      action: targetStatus === "APPROVED" ? "ORDER_APPROVED" : "ORDER_REJECTED",
      resourceType: "ORDER",
      resourceId: saved.id,
      outcome: "SUCCESS",
      ...(decision.comment !== undefined ? { reason: decision.comment } : {}),
      beforeSnapshot: toOrderSnapshot(existing),
      afterSnapshot: toOrderSnapshot(saved),
    });

    return saved;
  }
}
