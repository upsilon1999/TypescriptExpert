import { AsyncLocalStorage } from "node:async_hooks";
import {
  TEAMFLOW_ERROR_CODES,
  type WorkspaceRole,
} from "@ts-expert/p5-shared-contracts";

export interface TenantRequestContext {
  readonly workspaceSlug: string;
  readonly userId: string;
  readonly displayName: string;
  readonly role: WorkspaceRole;
}

export class TenantContextError extends Error {
  public readonly code = TEAMFLOW_ERROR_CODES.TENANT_CONTEXT_MISSING;
  public readonly httpStatus = 500;

  public constructor(operation: string) {
    super(`拒绝执行 ${operation}：当前异步调用链缺少可信租户上下文（Fail-Closed 熔断）`);
    this.name = "TenantContextError";
  }
}

const tenantContextStorage = new AsyncLocalStorage<TenantRequestContext>();

/** 在独立异步上下文中运行回调，确保并发请求之间租户信息 100% 隔离 */
export function runWithTenantContext<T>(context: TenantRequestContext, fn: () => T): T {
  return tenantContextStorage.run(Object.freeze({ ...context }), fn);
}

/** 读取当前租户上下文（仅用于诊断或日志打点，严禁用于绕过业务隔离） */
export function getTenantContext(): TenantRequestContext | undefined {
  return tenantContextStorage.getStore();
}

/** Fail-Closed 强约束：任何业务仓储/服务必须通过此方法获取可信租户，缺失立即熔断 */
export function requireTenantContext(operation: string): TenantRequestContext {
  const ctx = tenantContextStorage.getStore();
  if (ctx === undefined) {
    throw new TenantContextError(operation);
  }
  return ctx;
}
