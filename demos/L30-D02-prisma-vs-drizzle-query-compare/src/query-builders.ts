export interface ColumnRef<TName extends string, TValue> {
  readonly sqlName: TName;
  readonly _typeBrand?: TValue;
}

/** 模拟 Drizzle pgTable(...) 的强类型表结构定义：代码即 Schema，拼错列名编译期直接报错 */
export const ordersTable = {
  id: { sqlName: "id" } as ColumnRef<"id", string>,
  orderNo: { sqlName: "order_no" } as ColumnRef<"order_no", string>,
  requesterId: { sqlName: "requester_id" } as ColumnRef<"requester_id", string>,
  status: { sqlName: "status" } as ColumnRef<"status", "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED">,
  totalCents: { sqlName: "total_cents" } as ColumnRef<"total_cents", number>,
  title: { sqlName: "title" } as ColumnRef<"title", string>,
  createdAt: { sqlName: "created_at" } as ColumnRef<"created_at", string>,
} as const;

export interface SqlCondition {
  readonly kind: "eq" | "gte" | "lte" | "lt_tuple" | "ilike";
  readonly columnSql: string;
  readonly values: readonly (string | number)[];
}

export function eq<TName extends string, TValue extends string | number>(
  col: ColumnRef<TName, TValue>,
  value: TValue,
): SqlCondition {
  return { kind: "eq", columnSql: col.sqlName, values: [value] };
}

export function gte<TName extends string, TValue extends string | number>(
  col: ColumnRef<TName, TValue>,
  value: TValue,
): SqlCondition {
  return { kind: "gte", columnSql: col.sqlName, values: [value] };
}

export function lte<TName extends string, TValue extends string | number>(
  col: ColumnRef<TName, TValue>,
  value: TValue,
): SqlCondition {
  return { kind: "lte", columnSql: col.sqlName, values: [value] };
}

export function keysetBefore(
  createdAtCol: ColumnRef<"created_at", string>,
  idCol: ColumnRef<"id", string>,
  cursorCreatedAt: string,
  cursorId: string,
): SqlCondition {
  return {
    kind: "lt_tuple",
    columnSql: `(${createdAtCol.sqlName}, ${idCol.sqlName})`,
    values: [cursorCreatedAt, cursorId],
  };
}

export interface CompiledQuery {
  readonly ormStyle: "PRISMA_STYLE" | "DRIZZLE_STYLE";
  readonly sql: string;
  readonly params: readonly (string | number)[];
  readonly offsetUsed: number;
}

export interface PrismaFindManyArgs {
  readonly select: readonly (keyof typeof ordersTable)[];
  readonly where: {
    readonly status?: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";
    readonly requesterId?: string;
    readonly totalCents?: { readonly gte?: number; readonly lte?: number };
    readonly titleContains?: string;
  };
  readonly take: number;
  readonly skip?: number;
}

/** 模拟 Prisma Client 对象声明式查询编译出的参数化 PostgreSQL SQL */
export function compilePrismaStyleOrderQuery(args: PrismaFindManyArgs): CompiledQuery {
  const selectSql = args.select.map((k) => `"orders"."${ordersTable[k].sqlName}"`).join(", ");
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (args.where.status !== undefined) {
    params.push(args.where.status);
    clauses.push(`"orders"."status" = $${params.length}`);
  }
  if (args.where.requesterId !== undefined) {
    params.push(args.where.requesterId);
    clauses.push(`"orders"."requester_id" = $${params.length}`);
  }
  if (args.where.totalCents?.gte !== undefined) {
    params.push(args.where.totalCents.gte);
    clauses.push(`"orders"."total_cents" >= $${params.length}`);
  }
  if (args.where.totalCents?.lte !== undefined) {
    params.push(args.where.totalCents.lte);
    clauses.push(`"orders"."total_cents" <= $${params.length}`);
  }
  if (args.where.titleContains !== undefined) {
    params.push(`%${args.where.titleContains}%`);
    clauses.push(`"orders"."title" ILIKE $${params.length}`);
  }

  params.push(args.take);
  const limitParam = `$${params.length}`;
  const offsetUsed = args.skip ?? 0;
  let offsetClause = "";
  if (offsetUsed > 0) {
    params.push(offsetUsed);
    offsetClause = ` OFFSET $${params.length}`;
  }

  const whereSql = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
  const sql = `SELECT ${selectSql} FROM "orders"${whereSql} ORDER BY "orders"."created_at" DESC, "orders"."id" DESC LIMIT ${limitParam}${offsetClause}`;
  return { ormStyle: "PRISMA_STYLE", sql, params, offsetUsed };
}

export interface DrizzleSelectSpec {
  readonly columns: readonly ColumnRef<string, string | number>[];
  readonly conditions: readonly SqlCondition[];
  readonly limit: number;
}

/** 模拟 Drizzle SQL-First 链式查询编译出的透明单条参数化 SQL */
export function compileDrizzleStyleOrderQuery(spec: DrizzleSelectSpec): CompiledQuery {
  const selectSql = spec.columns.map((c) => c.sqlName).join(", ");
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  for (const cond of spec.conditions) {
    if (cond.kind === "eq") {
      params.push(cond.values[0] ?? "");
      clauses.push(`${cond.columnSql} = $${params.length}`);
    } else if (cond.kind === "gte") {
      params.push(cond.values[0] ?? 0);
      clauses.push(`${cond.columnSql} >= $${params.length}`);
    } else if (cond.kind === "lte") {
      params.push(cond.values[0] ?? 0);
      clauses.push(`${cond.columnSql} <= $${params.length}`);
    } else if (cond.kind === "lt_tuple") {
      params.push(cond.values[0] ?? "", cond.values[1] ?? "");
      clauses.push(`${cond.columnSql} < ($${params.length - 1}, $${params.length})`);
    } else if (cond.kind === "ilike") {
      params.push(cond.values[0] ?? "");
      clauses.push(`${cond.columnSql} ILIKE $${params.length}`);
    }
  }

  params.push(spec.limit);
  const whereSql = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
  const sql = `SELECT ${selectSql} FROM orders${whereSql} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`;
  return { ormStyle: "DRIZZLE_STYLE", sql, params, offsetUsed: 0 };
}

export interface SqlAuditWarning {
  readonly code: "LEADING_WILDCARD_LIKE" | "OFFSET_DEEP_PAGINATION";
  readonly message: string;
}

/** 静态慢查询审计：提前拦截左模糊与深分页 OFFSET 陷阱 */
export function auditSqlQuery(query: CompiledQuery): readonly SqlAuditWarning[] {
  const warnings: SqlAuditWarning[] = [];

  const hasLeadingWildcard = query.params.some(
    (p) => typeof p === "string" && p.startsWith("%"),
  );
  if (query.sql.includes("ILIKE") && hasLeadingWildcard) {
    warnings.push({
      code: "LEADING_WILDCARD_LIKE",
      message: "检测到左模糊匹配 (ILIKE '%...')：B-Tree 索引无法命中，大数据量将退化为全表扫描",
    });
  }

  if (query.offsetUsed >= 1000) {
    warnings.push({
      code: "OFFSET_DEEP_PAGINATION",
      message: `检测到深分页 OFFSET ${query.offsetUsed}：数据库仍需扫描并丢弃前 ${query.offsetUsed} 行，请改用键集游标分页`,
    });
  }

  return warnings;
}
