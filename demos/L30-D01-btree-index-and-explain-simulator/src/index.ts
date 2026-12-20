import {
  buildCompositeIndex,
  executeWithExplain,
  generateOrderDataset,
  type ExplainResult,
} from "./mini-query-engine.js";

function printPlan(label: string, result: ExplainResult): void {
  console.log(`=== ${label} ===`);
  console.log(`Plan Node        : ${result.planNode}${result.indexUsed ? ` using ${result.indexUsed}` : ""}`);
  if (result.fallbackReason) {
    console.log(`Fallback Reason  : ${result.fallbackReason}`);
  }
  console.log(`Rows Scanned     : ${result.rowsScanned}`);
  console.log(`Rows Returned    : ${result.rowsReturned}`);
  console.log(`Heap Fetches     : ${result.heapFetches} (回表次数)`);
  console.log(`Shared Buffers   : ${result.sharedHitBuffers} pages (8KB/页)`);
  console.log("");
}

export function runIndexExplainExperiments(): {
  readonly seqScan: ExplainResult;
  readonly fnFallback: ExplainResult;
  readonly indexScan: ExplainResult;
  readonly coveringScan: ExplainResult;
} {
  const dataset = generateOrderDataset(100_000);

  // 联合索引：等值列 (status, requesterId) 在前，范围列 (createdAtDay) 在后，INCLUDE 附加列实现覆盖索引
  const compositeIndex = buildCompositeIndex(dataset, {
    name: "idx_orders_status_requester_day_inc_id_amount",
    keyColumns: ["status", "requesterId", "createdAtDay"],
    includeColumns: ["id", "totalCents"],
  });

  // 实验 1：无索引全表扫描
  const seqScan = executeWithExplain(dataset, null, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 2：对最左索引列 status 套用 LOWER(status) 函数导致索引失效
  const fnFallback = executeWithExplain(dataset, compositeIndex, {
    where: {
      status: "PENDING_APPROVAL",
      requesterId: "emp-001",
      minCreatedAtDay: 300,
      wrapStatusWithLowerFn: true,
    },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 3：命中复合索引，但查询了不在索引里的 title 字段，需要回表（Index Scan）
  const indexScan = executeWithExplain(dataset, compositeIndex, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents", "title"],
    limit: 20,
  });

  // 实验 4：只查索引键与 INCLUDE 附加列，彻底免回表（Index Only Scan）
  const coveringScan = executeWithExplain(dataset, compositeIndex, {
    where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },
    select: ["id", "status", "totalCents"],
    limit: 20,
  });

  return { seqScan, fnFallback, indexScan, coveringScan };
}

// 仅在直接运行时打印，避免 Vitest 导入时刷屏
if (process.argv[1]?.endsWith("index.ts")) {
  const { seqScan, fnFallback, indexScan, coveringScan } = runIndexExplainExperiments();
  printPlan("实验 1：无索引全表扫描 (Seq Scan)", seqScan);
  printPlan("实验 2：索引列套 LOWER() 函数导致索引失效", fnFallback);
  printPlan("实验 3：命中复合索引 + 查 title 触发回表 (Index Scan)", indexScan);
  printPlan("实验 4：覆盖索引免回表 (Index Only Scan)", coveringScan);

  console.log("=== 4 种方案核心指标对比 ===");
  console.log(`全表扫描 vs 覆盖索引扫描行数下降倍数 : ${Math.round(seqScan.rowsScanned / coveringScan.rowsScanned)}x`);
  console.log(`全表扫描 vs 覆盖索引读页数下降倍数   : ${Math.round(seqScan.sharedHitBuffers / coveringScan.sharedHitBuffers)}x`);
  console.log(`Index Scan 回表次数 vs 覆盖索引回表 : ${indexScan.heapFetches} -> ${coveringScan.heapFetches}`);
}
