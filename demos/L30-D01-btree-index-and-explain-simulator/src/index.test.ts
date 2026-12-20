import { describe, expect, it } from "vitest";
import { runIndexExplainExperiments } from "./index.js";
import { buildCompositeIndex, executeWithExplain, generateOrderDataset } from "./mini-query-engine.js";

describe("L30-D01: B-Tree 联合索引、最左前缀与覆盖索引模拟器", () => {
  it("4 种执行策略返回的订单 ID 列表完全一致，但扫描行数与读页数差距悬殊", () => {
    const { seqScan, fnFallback, indexScan, coveringScan } = runIndexExplainExperiments();

    const seqIds = seqScan.rows.map((r) => r.id);
    const fnIds = fnFallback.rows.map((r) => r.id);
    const idxIds = indexScan.rows.map((r) => r.id);
    const covIds = coveringScan.rows.map((r) => r.id);

    expect(seqIds.length).toBeGreaterThan(0);
    expect(fnIds).toEqual(seqIds);
    expect(idxIds).toEqual(seqIds);
    expect(covIds).toEqual(seqIds);

    expect(seqScan.planNode).toBe("Seq Scan");
    expect(seqScan.rowsScanned).toBe(100_000);
    expect(indexScan.planNode).toBe("Index Scan");
    expect(indexScan.rowsScanned).toBeLessThan(100);
    expect(indexScan.heapFetches).toBe(indexScan.rowsReturned);

    expect(coveringScan.planNode).toBe("Index Only Scan");
    expect(coveringScan.heapFetches).toBe(0);
    expect(coveringScan.sharedHitBuffers).toBeLessThan(indexScan.sharedHitBuffers);
  });

  it("对索引列套用 LOWER() 函数时，执行计划退化为全表扫描", () => {
    const { fnFallback } = runIndexExplainExperiments();
    expect(fnFallback.planNode).toBe("Seq Scan");
    expect(fnFallback.fallbackReason).toContain("LOWER(status)");
    expect(fnFallback.rowsScanned).toBe(100_000);
  });

  it("跳过联合索引最左列 status 仅按 requesterId 查询时，违反最左前缀并退化为全表扫描", () => {
    const dataset = generateOrderDataset(10_000);
    const index = buildCompositeIndex(dataset, {
      name: "idx_status_requester_day",
      keyColumns: ["status", "requesterId", "createdAtDay"],
      includeColumns: ["id"],
    });

    const result = executeWithExplain(dataset, index, {
      where: { requesterId: "emp-001", minCreatedAtDay: 300 },
      select: ["id", "requesterId"],
      limit: 10,
    });

    expect(result.planNode).toBe("Seq Scan");
    expect(result.fallbackReason).toContain("违反最左前缀原则");
    expect(result.rowsScanned).toBe(10_000);
  });
});
