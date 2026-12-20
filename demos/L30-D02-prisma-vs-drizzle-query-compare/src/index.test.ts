import { describe, expect, it } from "vitest";
import { runOrmComparisonExperiments } from "./index.js";

describe("L30-D02: Prisma vs Drizzle 风格查询编译与慢查询审计", () => {
  it("Prisma 风格与 Drizzle 风格均强制走参数化占位符 ($1, $2...) 且 0 告警", () => {
    const { prismaQuery, prismaWarnings, drizzleQuery, drizzleWarnings } = runOrmComparisonExperiments();

    expect(prismaWarnings).toEqual([]);
    expect(drizzleWarnings).toEqual([]);

    expect(prismaQuery.sql).toContain("$1");
    expect(prismaQuery.sql).not.toContain("emp-001");
    expect(prismaQuery.params).toContain("emp-001");

    expect(drizzleQuery.sql).toContain("(created_at, id) < ($5, $6)");
    expect(drizzleQuery.sql).not.toContain("ord_100");
    expect(drizzleQuery.params).toContain("ord_100");
  });

  it("Drizzle 风格天然支持透明键集元组条件，避免 OFFSET 扫描退化", () => {
    const { drizzleQuery } = runOrmComparisonExperiments();
    expect(drizzleQuery.offsetUsed).toBe(0);
    expect(drizzleQuery.sql).toContain("ORDER BY created_at DESC, id DESC LIMIT $7");
  });

  it("审计器能精准拦截左模糊 ILIKE '%...' 与深分页 OFFSET 50000 双重慢查询陷阱", () => {
    const { badWarnings } = runOrmComparisonExperiments();
    const codes = badWarnings.map((w) => w.code);
    expect(codes).toContain("LEADING_WILDCARD_LIKE");
    expect(codes).toContain("OFFSET_DEEP_PAGINATION");
  });
});
