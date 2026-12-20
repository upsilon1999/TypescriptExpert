export type Role = "EMPLOYEE" | "MANAGER" | "FINANCE" | "ADMIN";

export type Permission =
  | "order:create"
  | "order:read"
  | "order:approve"
  | "order:reject"
  | "audit:read";

export const VALID_ROLES: readonly Role[] = ["EMPLOYEE", "MANAGER", "FINANCE", "ADMIN"];

/**
 * RBAC 角色 -> 权限码映射矩阵（遵循最小权限原则 PoLP）：
 * - EMPLOYEE：提交与查看本人订单
 * - MANAGER ：提交、查看、审批/驳回 1 万元及以下订单（受 ABAC 约束）
 * - FINANCE ：查看、审批/驳回 1 万元以上大额订单（受 ABAC 约束）
 * - ADMIN   ：全局查看订单与全链路审计日志，不直接参与业务审批流
 */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  EMPLOYEE: ["order:create", "order:read"],
  MANAGER: ["order:create", "order:read", "order:approve", "order:reject"],
  FINANCE: ["order:read", "order:approve", "order:reject"],
  ADMIN: ["order:read", "audit:read"],
};

export interface AuthActor {
  readonly id: string;
  readonly role: Role;
}

export const ACTOR_ID_HEADER = "x-actor-id";
export const ACTOR_ROLE_HEADER = "x-actor-role";

const SAFE_ACTOR_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (VALID_ROLES as readonly string[]).includes(value);
}

export function isSafeActorId(value: unknown): value is string {
  return typeof value === "string" && SAFE_ACTOR_ID_PATTERN.test(value);
}

export interface AuthenticatedFastifyRequest {
  readonly url: string;
  readonly headers?: Record<string, string | string[] | undefined>;
  authActor?: AuthActor;
}
