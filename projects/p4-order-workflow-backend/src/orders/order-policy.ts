import type { AuthActor } from "../auth/auth.types.js";
import type { OrderEntity } from "./orders.types.js";

/** 部门经理单笔审批金额上限：10,000.00 元（1,000,000 分） */
export const MANAGER_APPROVAL_LIMIT_CENTS = 1_000_000;

export type OrderPolicyDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly kind: "CONFLICT" | "FORBIDDEN"; readonly reason: string };

/** ABAC 可见性策略：普通员工只能看本人提交的订单（防 BOLA 越权），管理/财务/审计角色可看全局 */
export function canViewOrder(actor: AuthActor, order: OrderEntity): boolean {
  if (actor.role === "EMPLOYEE") {
    return order.requesterId === actor.id;
  }
  return true;
}

/**
 * 纯函数 ABAC 订单审批/驳回策略引擎：
 * 1. 状态约束：仅 PENDING_APPROVAL 允许审批或驳回；
 * 2. 职责分离（SoD）：禁止审批/驳回自己提交的订单；
 * 3. 金额分层：MANAGER 审批 <= 10,000 元，FINANCE 审批 > 10,000 元。
 */
export function evaluateOrderDecisionPolicy(
  actor: AuthActor,
  order: OrderEntity,
): OrderPolicyDecision {
  if (order.status !== "PENDING_APPROVAL") {
    return {
      allowed: false,
      kind: "CONFLICT",
      reason: `订单当前状态为 ${order.status}，无法重复审批或驳回`,
    };
  }

  if (actor.id === order.requesterId) {
    return {
      allowed: false,
      kind: "FORBIDDEN",
      reason: "违反职责分离（SoD）：禁止审批或驳回自己提交的订单",
    };
  }

  if (actor.role === "MANAGER") {
    if (order.totalCents <= MANAGER_APPROVAL_LIMIT_CENTS) {
      return { allowed: true };
    }
    return {
      allowed: false,
      kind: "FORBIDDEN",
      reason: "经理审批额度上限为 10,000 元，超过额度的大额订单必须由财务（FINANCE）审批",
    };
  }

  if (actor.role === "FINANCE") {
    if (order.totalCents > MANAGER_APPROVAL_LIMIT_CENTS) {
      return { allowed: true };
    }
    return {
      allowed: false,
      kind: "FORBIDDEN",
      reason: "10,000 元及以下常规订单由部门经理（MANAGER）审批，财务仅审批大额订单",
    };
  }

  return {
    allowed: false,
    kind: "FORBIDDEN",
    reason: `角色 ${actor.role} 无权执行订单审批决策`,
  };
}
