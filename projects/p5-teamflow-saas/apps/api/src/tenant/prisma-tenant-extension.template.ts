import { requireTenantContext } from "./tenant-context.js";

/**
 * 生产级 Prisma Client Extension（$extends）租户自动注入蓝图 + PostgreSQL RLS 策略参考
 *
 * 说明：本文件提供零运行副作用的强类型生产参考模板，用于在接入真实 PostgreSQL + Prisma 时：
 * 1. 应用层（第一道防线）：在 query.$allModels.$allOperations 中自动注入 workspaceSlug，并阻断裸 findUnique
 * 2. 数据库层（第二道防线）：在 PostgreSQL 启用 Row-Level Security（RLS），纵深防御应用层遗漏
 */
export const TENANT_SCOPED_MODELS: ReadonlySet<string> = new Set([
  "Task",
  "WorkspaceInvite",
  "AuditEvent",
]);

export type PrismaTenantOperation =
  | "findMany"
  | "findFirst"
  | "count"
  | "updateMany"
  | "deleteMany"
  | "findUnique"
  | "findUniqueOrThrow"
  | "update"
  | "delete";

export interface PrismaQueryHookArgs {
  readonly model: string;
  readonly operation: PrismaTenantOperation;
  readonly args: { readonly where?: Readonly<Record<string, unknown>> };
  readonly query: (nextArgs: { readonly where: Readonly<Record<string, unknown>> }) => Promise<unknown>;
}

export async function runPrismaTenantQueryHook(params: PrismaQueryHookArgs): Promise<unknown> {
  if (!TENANT_SCOPED_MODELS.has(params.model)) {
    return params.query({ where: params.args.where ?? {} });
  }

  const tenant = requireTenantContext(`Prisma.${params.model}.${params.operation}`);
  if (
    params.operation === "findUnique" ||
    params.operation === "findUniqueOrThrow" ||
    params.operation === "update" ||
    params.operation === "delete"
  ) {
    throw new Error(
      `禁止对多租户模型 ${params.model} 调用裸 ${params.operation}，请改用 findFirst/updateMany/deleteMany 或复合唯一键 (workspaceSlug, id)`,
    );
  }

  return params.query({
    ...params.args,
    where: {
      ...(params.args.where ?? {}),
      workspaceSlug: tenant.workspaceSlug,
    },
  });
}

/**
 * PostgreSQL 行级安全策略（RLS）纵深防御 DDL（数据定义语句）参考：
 * 即使未来某段原生 SQL 绕过了 Prisma Extension，数据库仍会按事务会话变量 app.current_workspace 强制过滤。
 */
export const POSTGRES_RLS_POLICY_SQL = `
ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tasks" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tasks_tenant_isolation" ON "tasks"
  USING ("workspace_slug" = current_setting('app.current_workspace', true))
  WITH CHECK ("workspace_slug" = current_setting('app.current_workspace', true));
`.trim();
