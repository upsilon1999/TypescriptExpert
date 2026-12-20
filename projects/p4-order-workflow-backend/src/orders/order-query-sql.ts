import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import type { OrderCursorPayload, OrderSearchFilters } from "./orders.types.js";

const CursorPayloadSchema = z
  .object({
    createdAt: z.string().datetime({ message: "游标 createdAt 必须是合法 ISO 时间" }),
    id: z.string().regex(/^ord_[0-9]+$/, "游标 id 格式无效"),
  })
  .strict();

/** 将 (createdAt, id) 编码为 URL 安全的 Base64URL 键集游标 */
export function encodeOrderCursor(payload: OrderCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/** 解码并严格校验客户端传入的 Base64URL 游标，防畸形输入 */
export function decodeOrderCursor(rawCursor: string): OrderCursorPayload {
  try {
    const json = Buffer.from(rawCursor, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    const result = CursorPayloadSchema.safeParse(parsed);
    if (!result.success) {
      throw new BadRequestException("游标 cursor 载荷格式无效");
    }
    return result.data;
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException("游标 cursor 无法解析，请使用接口返回的 nextCursor");
  }
}

export interface BuiltOrderSearchSql {
  readonly sql: string;
  readonly explainSql: string;
  readonly params: readonly (string | number)[];
  readonly recommendedIndex: string;
}

/** 按最左前缀与排序方向规则，推导查询在 PostgreSQL 中预期命中的复合索引 */
export function resolveExpectedOrderIndex(filters: OrderSearchFilters): string {
  if (filters.status !== undefined && filters.requesterId !== undefined) {
    return "idx_orders_status_requester_created_desc";
  }
  if (filters.status !== undefined && (filters.minCents !== undefined || filters.maxCents !== undefined)) {
    return "idx_orders_status_amount_created_desc";
  }
  if (filters.status !== undefined) {
    return "idx_orders_status_requester_created_desc";
  }
  if (filters.requesterId !== undefined) {
    return "idx_orders_requester_created_desc";
  }
  return "idx_orders_created_desc";
}

/**
 * 生产级 PostgreSQL 参数化原生 SQL 构造器（对应 Prisma $queryRawUnsafe / Drizzle SQL-First）：
 * 1. 所有外部输入 100% 走 $1, $2... 参数化占位符，彻底杜绝 SQL 注入；
 * 2. 使用 (created_at, id) < ($n, $m) 键集游标与 LIMIT (limit + 1)，彻底消灭深分页 OFFSET 扫描爆炸。
 */
export function buildOrderSearchSql(filters: OrderSearchFilters): BuiltOrderSearchSql {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters.status !== undefined) {
    params.push(filters.status);
    clauses.push(`status = $${params.length}::"OrderStatus"`);
  }
  if (filters.requesterId !== undefined) {
    params.push(filters.requesterId);
    clauses.push(`requester_id = $${params.length}`);
  }
  if (filters.excludeRequesterId !== undefined) {
    params.push(filters.excludeRequesterId);
    clauses.push(`requester_id <> $${params.length}`);
  }
  if (filters.minCents !== undefined) {
    params.push(filters.minCents);
    clauses.push(`total_cents >= $${params.length}`);
  }
  if (filters.maxCents !== undefined) {
    params.push(filters.maxCents);
    clauses.push(`total_cents <= $${params.length}`);
  }
  if (filters.cursor !== undefined) {
    params.push(filters.cursor.createdAt, filters.cursor.id);
    clauses.push(`(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length})`);
  }

  // 多取 1 条用于准确判断 hasNextPage，避免额外执行一次昂贵的 COUNT(*)
  params.push(filters.limit + 1);
  const limitPlaceholder = `$${params.length}`;
  const whereSql = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";

  const sql =
    `SELECT id, order_no, requester_id, title, total_cents, status, version, created_at ` +
    `FROM orders${whereSql} ` +
    `ORDER BY created_at DESC, id DESC ` +
    `LIMIT ${limitPlaceholder}`;

  return {
    sql,
    explainSql: `EXPLAIN (ANALYZE, BUFFERS) ${sql}`,
    params,
    recommendedIndex: resolveExpectedOrderIndex(filters),
  };
}
