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
import { canViewOrder, evaluateOrderDecisionPolicy } from "./order-policy.js";
import { ORDER_REPOSITORY, type OrderRepository } from "./orders.repository.js";
import type { CreateOrderInput, OrderDecisionInput, OrderEntity } from "./orders.types.js";

function toOrderSnapshot(order: OrderEntity): Readonly<Record<string, unknown>> {
  return {
    id: order.id,
    orderNo: order.orderNo,
    requesterId: order.requesterId,
    title: order.title,
    totalCents: order.totalCents,
    status: order.status,
    ...(order.decidedBy !== undefined ? { decidedBy: order.decidedBy } : {}),
    ...(order.decisionComment !== undefined ? { decisionComment: order.decisionComment } : {}),
    ...(order.decidedAt !== undefined ? { decidedAt: order.decidedAt } : {}),
  };
}

@Injectable()
export class OrdersService {
  // 仅用于当前内存演示阶段生成模拟递增单号；L28 接入 PostgreSQL 后将由数据库主键/序列接管。
  // 注意：企业级单例 Service 严禁存放请求级用户状态（如 currentUserId）以防并发串味。
  private sequence = 1;

  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  createOrder(actor: AuthActor, input: CreateOrderInput, requestId: string): OrderEntity {
    const title = input.title.trim();
    if (!title) {
      throw new BadRequestException("订单标题不能为空");
    }
    if (!Number.isInteger(input.totalCents) || input.totalCents <= 0) {
      throw new BadRequestException("订单金额（分）必须是大于 0 的整数");
    }

    const seq = this.sequence++;
    // 安全铁律：requesterId 强制取自服务端已认证的 actor.id，绝不信任客户端 Body 传入
    const order: OrderEntity = {
      id: `ord_${seq}`,
      orderNo: `PO-2026-${String(seq).padStart(4, "0")}`,
      requesterId: actor.id,
      title,
      totalCents: input.totalCents,
      status: "PENDING_APPROVAL",
      createdAt: new Date().toISOString(),
    };
    const saved = this.repo.save(order);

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

  approveOrder(
    actor: AuthActor,
    id: string,
    decision: OrderDecisionInput,
    requestId: string,
  ): OrderEntity {
    return this.decideOrder(actor, id, "APPROVED", decision, requestId);
  }

  rejectOrder(
    actor: AuthActor,
    id: string,
    decision: OrderDecisionInput,
    requestId: string,
  ): OrderEntity {
    return this.decideOrder(actor, id, "REJECTED", decision, requestId);
  }

  private decideOrder(
    actor: AuthActor,
    id: string,
    targetStatus: "APPROVED" | "REJECTED",
    decision: OrderDecisionInput,
    requestId: string,
  ): OrderEntity {
    const existing = this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException(`订单 ${id} 不存在`);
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
      decidedBy: actor.id,
      ...(decision.comment !== undefined ? { decisionComment: decision.comment } : {}),
      decidedAt: new Date().toISOString(),
    };
    const saved = this.repo.save(updated);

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
