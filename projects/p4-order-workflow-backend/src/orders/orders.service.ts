import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import type { AuthActor } from "../auth/auth.types.js";
import { CACHE_STORE, type CacheStore } from "../cache/cache.types.js";
import { parseEnv } from "../config/env.js";
import { OrderWorkflowJobsService } from "../queue/order-workflow-jobs.service.js";
import { INVENTORY_REPOSITORY, type InventoryRepository } from "./inventory.repository.js";
import {
  canViewOrder,
  evaluateOrderDecisionPolicy,
  MANAGER_APPROVAL_LIMIT_CENTS,
} from "./order-policy.js";
import { decodeOrderCursor } from "./order-query-sql.js";
import { ORDER_REPOSITORY, type OrderRepository } from "./orders.repository.js";
import type {
  ApprovalQueueQueryInput,
  CreateOrderInput,
  InventoryItemEntity,
  ListOrdersQueryInput,
  OrderDecisionInput,
  OrderEntity,
  OrderLineItem,
  OrderPageResult,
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

const INVENTORY_CACHE_KEY = "inventory:all";
const DEFAULT_CACHE_JITTER_MS = 5_000;
const DEFAULT_NULL_CACHE_TTL_MS = 5_000;

function orderCacheKey(orderId: string): string {
  return `order:${orderId}`;
}

@Injectable()
export class OrdersService implements OnModuleInit {
  // 仅用于当前内存演示阶段生成模拟递增单号；接真库时由数据库主键/序列接管。
  // 注意：企业级单例 Service 严禁存放请求级用户状态（如 currentUserId）以防并发串味。
  private sequence = 1;
  private readonly cacheTtlMs = parseEnv().CACHE_TTL_MS;

  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository,
    @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepo: InventoryRepository,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(CACHE_STORE) private readonly cacheStore: CacheStore,
    @Inject(OrderWorkflowJobsService) private readonly jobsService: OrderWorkflowJobsService,
  ) {}

  onModuleInit(): void {
    // 避免 QueueModule 与 OrdersModule 相互循环依赖：在模块初始化时向队列注册超时取消处理器
    this.jobsService.registerTimeoutHandler(async (job) => {
      await this.cancelExpiredOrder(job.data.orderId, job.data.reason, job.data.requestId);
    });
  }

  async listInventory(): Promise<readonly InventoryItemEntity[]> {
    const cached = await this.cacheStore.getOrLoad<readonly InventoryItemEntity[]>(
      INVENTORY_CACHE_KEY,
      async () => this.inventoryRepo.findAll(),
      {
        ttlMs: this.cacheTtlMs,
        jitterMs: DEFAULT_CACHE_JITTER_MS,
        useSingleflight: true,
      },
    );
    return cached ?? [];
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

    // 写后删缓存（Cache-Aside）：事务/行锁提交成功后再失效库存与订单缓存
    this.cacheStore.del(INVENTORY_CACHE_KEY);
    this.cacheStore.del(orderCacheKey(saved.id));

    // 异步解耦：必须在数据库锁释放后再入队延迟超时取消任务
    this.jobsService.enqueueOrderTimeoutCancel({
      orderId: saved.id,
      requestId,
      reason: "订单超过审批时限未处理，系统自动取消并释放预占库存",
    });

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

  listOrders(
    actor: AuthActor,
    query: ListOrdersQueryInput,
    requestId: string,
  ): OrderPageResult {
    // 安全下推（BOLA 防越权）：普通员工严禁筛选他人订单，未传 requesterId 时强制绑定为 actor.id
    let effectiveRequesterId = query.requesterId;
    if (actor.role === "EMPLOYEE") {
      if (query.requesterId !== undefined && query.requesterId !== actor.id) {
        this.auditService.record({
          requestId,
          actorId: actor.id,
          actorRole: actor.role,
          action: "ORDER_VIEW_DENIED",
          resourceType: "ORDER",
          resourceId: `requester:${query.requesterId}`,
          outcome: "DENIED",
          reason: "BOLA 归属隔离拦截：员工不可按他人 requesterId 筛选订单列表",
        });
        throw new ForbiddenException("员工无权查询他人提交的订单列表");
      }
      effectiveRequesterId = actor.id;
    }

    const decodedCursor = query.cursor !== undefined ? decodeOrderCursor(query.cursor) : undefined;
    return this.repo.search({
      ...(query.status !== undefined ? { status: query.status } : {}),
      ...(effectiveRequesterId !== undefined ? { requesterId: effectiveRequesterId } : {}),
      ...(query.minCents !== undefined ? { minCents: query.minCents } : {}),
      ...(query.maxCents !== undefined ? { maxCents: query.maxCents } : {}),
      ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
      limit: query.limit,
    });
  }

  /**
   * 审批待办队列（查询下推 Predicate Pushdown）：
   * 将 ABAC 金额分层规则与 SoD 禁止自审直接下推到复合索引 (status, totalCents, createdAt DESC) 检索，
   * 彻底消灭“全表拉进内存再 Array.filter”的性能灾难。
   */
  listApprovalQueue(actor: AuthActor, query: ApprovalQueueQueryInput): OrderPageResult {
    const decodedCursor = query.cursor !== undefined ? decodeOrderCursor(query.cursor) : undefined;
    if (actor.role === "MANAGER") {
      return this.repo.search({
        status: "PENDING_APPROVAL",
        excludeRequesterId: actor.id,
        maxCents: MANAGER_APPROVAL_LIMIT_CENTS,
        ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
        limit: query.limit,
      });
    }
    if (actor.role === "FINANCE") {
      return this.repo.search({
        status: "PENDING_APPROVAL",
        excludeRequesterId: actor.id,
        minCents: MANAGER_APPROVAL_LIMIT_CENTS + 1,
        ...(decodedCursor !== undefined ? { cursor: decodedCursor } : {}),
        limit: query.limit,
      });
    }
    throw new ForbiddenException(`角色 ${actor.role} 无权拉取审批待办队列`);
  }

  async getOrderById(actor: AuthActor, id: string, requestId: string): Promise<OrderEntity> {
    const found = await this.cacheStore.getOrLoad<OrderEntity>(
      orderCacheKey(id),
      async () => this.repo.findById(id) ?? null,
      {
        ttlMs: this.cacheTtlMs,
        nullTtlMs: DEFAULT_NULL_CACHE_TTL_MS,
        jitterMs: DEFAULT_CACHE_JITTER_MS,
        cacheNullValue: true,
        useSingleflight: true,
      },
    );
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

  /**
   * 延迟超时自动取消处理器（由 BullMQ / InMemoryJobQueue Worker 异步调用）：
   * 必须先做消费端幂等检查（仅 PENDING_APPROVAL 允许取消），再配合乐观锁 CAS 与行锁释放预占库存。
   */
  async cancelExpiredOrder(
    orderId: string,
    reason: string,
    requestId: string,
  ): Promise<"CANCELLED" | "SKIPPED"> {
    const existing = this.repo.findById(orderId);
    if (!existing || existing.status !== "PENDING_APPROVAL") {
      return "SKIPPED";
    }

    const updated: OrderEntity = {
      ...existing,
      status: "CANCELLED",
      version: existing.version + 1,
      decidedBy: "system:timeout-worker",
      decisionComment: reason,
      decidedAt: new Date().toISOString(),
    };

    const items = existing.items ?? [];
    const saved =
      items.length > 0
        ? await this.inventoryRepo.runWithRowLocks(
            items.map((item) => item.sku),
            async () => {
              const swapped = this.repo.compareAndSwap(existing.id, existing.version, updated);
              if (!swapped) {
                return null;
              }
              try {
                for (const item of items) {
                  await this.inventoryRepo.releaseReservedStock(item.sku, item.quantity);
                }
                return swapped;
              } catch (error) {
                this.repo.save(existing);
                throw error;
              }
            },
          )
        : this.repo.compareAndSwap(existing.id, existing.version, updated);

    if (!saved) {
      return "SKIPPED";
    }

    this.cacheStore.del(orderCacheKey(saved.id));
    if (items.length > 0) {
      this.cacheStore.del(INVENTORY_CACHE_KEY);
    }

    this.auditService.record({
      requestId,
      actorId: "system-timeout-worker",
      actorRole: "ADMIN",
      action: "ORDER_AUTO_CANCELLED",
      resourceType: "ORDER",
      resourceId: saved.id,
      outcome: "SUCCESS",
      reason,
      beforeSnapshot: toOrderSnapshot(existing),
      afterSnapshot: toOrderSnapshot(saved),
    });

    return "CANCELLED";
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

    // 写后删缓存（Cache-Aside）：保证下次读取拉取最新审批态与库存
    this.cacheStore.del(orderCacheKey(saved.id));
    if (items.length > 0) {
      this.cacheStore.del(INVENTORY_CACHE_KEY);
    }

    // 异步解耦：必须在数据库锁与事务提交之后再投递审批通知，绝不阻塞主请求
    this.jobsService.enqueueApprovalNotification({
      orderId: saved.id,
      orderNo: saved.orderNo,
      decision: targetStatus,
      decidedBy: actor.id,
      requesterId: saved.requesterId,
      requestId,
    });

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
