import {
  auditSqlQuery,
  compileDrizzleStyleOrderQuery,
  compilePrismaStyleOrderQuery,
  eq,
  gte,
  keysetBefore,
  lte,
  ordersTable,
  type CompiledQuery,
  type SqlAuditWarning,
} from "./query-builders.js";

function printCompiled(label: string, query: CompiledQuery, warnings: readonly SqlAuditWarning[]): void {
  console.log(`=== ${label} ===`);
  console.log(`SQL    : ${query.sql}`);
  console.log(`Params : ${JSON.stringify(query.params)}`);
  if (warnings.length === 0) {
    console.log("Audit  : PASS (0 条慢查询告警，全部值走参数化占位符)");
  } else {
    for (const w of warnings) {
      console.log(`Audit  : [WARN ${w.code}] ${w.message}`);
    }
  }
  console.log("");
}

export function runOrmComparisonExperiments(): {
  readonly prismaQuery: CompiledQuery;
  readonly prismaWarnings: readonly SqlAuditWarning[];
  readonly drizzleQuery: CompiledQuery;
  readonly drizzleWarnings: readonly SqlAuditWarning[];
  readonly badQuery: CompiledQuery;
  readonly badWarnings: readonly SqlAuditWarning[];
} {
  // 实验 1：Prisma 风格高抽象对象查询（语义等价于 prisma.order.findMany）
  const prismaQuery = compilePrismaStyleOrderQuery({
    select: ["id", "orderNo", "status", "totalCents", "createdAt"],
    where: {
      status: "PENDING_APPROVAL",
      requesterId: "emp-001",
      totalCents: { gte: 100_000, lte: 1_000_000 },
    },
    take: 20,
  });
  const prismaWarnings = auditSqlQuery(prismaQuery);

  // 实验 2：Drizzle 风格 SQL-First 链式查询（显式使用键集游标 (created_at, id) < ($5, $6) 翻页）
  const drizzleQuery = compileDrizzleStyleOrderQuery({
    columns: [
      ordersTable.id,
      ordersTable.orderNo,
      ordersTable.status,
      ordersTable.totalCents,
      ordersTable.createdAt,
    ],
    conditions: [
      eq(ordersTable.status, "PENDING_APPROVAL"),
      eq(ordersTable.requesterId, "emp-001"),
      gte(ordersTable.totalCents, 100_000),
      lte(ordersTable.totalCents, 1_000_000),
      keysetBefore(ordersTable.createdAt, ordersTable.id, "2026-12-20T10:00:00.000Z", "ord_100"),
    ],
    limit: 20,
  });
  const drizzleWarnings = auditSqlQuery(drizzleQuery);

  // 实验 3：慢查询反例（同时踩中左模糊 ILIKE '%显示器%' 与深分页 OFFSET 50000）
  const badQuery = compilePrismaStyleOrderQuery({
    select: ["id", "title", "totalCents"],
    where: {
      status: "PENDING_APPROVAL",
      titleContains: "显示器",
    },
    take: 20,
    skip: 50_000,
  });
  const badWarnings = auditSqlQuery(badQuery);

  return {
    prismaQuery,
    prismaWarnings,
    drizzleQuery,
    drizzleWarnings,
    badQuery,
    badWarnings,
  };
}

if (process.argv[1]?.endsWith("index.ts")) {
  const res = runOrmComparisonExperiments();
  printCompiled("实验 1：Prisma 风格对象查询（标准 CRUD 开发效率高）", res.prismaQuery, res.prismaWarnings);
  printCompiled(
    "实验 2：Drizzle 风格 SQL-First 查询（精准掌控键集游标与单条 SQL）",
    res.drizzleQuery,
    res.drizzleWarnings,
  );
  printCompiled("实验 3：慢查询反模式审计（左模糊 + 深分页 OFFSET）", res.badQuery, res.badWarnings);
}
