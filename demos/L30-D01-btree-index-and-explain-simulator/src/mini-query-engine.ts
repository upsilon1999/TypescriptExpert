export type OrderStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";

export type OrderColumn = "id" | "status" | "requesterId" | "createdAtDay" | "totalCents" | "title";

export interface OrderRow {
  readonly id: number;
  readonly status: OrderStatus;
  readonly requesterId: string;
  readonly createdAtDay: number;
  readonly totalCents: number;
  readonly title: string;
}

export interface CompositeIndexSpec {
  readonly name: string;
  readonly keyColumns: readonly ("status" | "requesterId" | "createdAtDay")[];
  readonly includeColumns: readonly OrderColumn[];
}

type MutablePartialOrderRow = { -readonly [K in keyof OrderRow]?: OrderRow[K] };

interface IndexEntry {
  readonly status: OrderStatus;
  readonly requesterId: string;
  readonly createdAtDay: number;
  readonly rowIndex: number;
  readonly included: Partial<Pick<OrderRow, OrderColumn>>;
}

export interface BuiltCompositeIndex {
  readonly spec: CompositeIndexSpec;
  readonly entries: readonly IndexEntry[];
}

export interface OrderQuerySpec {
  readonly where: {
    readonly status?: OrderStatus;
    readonly requesterId?: string;
    readonly minCreatedAtDay?: number;
    readonly wrapStatusWithLowerFn?: boolean;
  };
  readonly select: readonly OrderColumn[];
  readonly limit: number;
}

export interface ExplainResult {
  readonly planNode: "Seq Scan" | "Index Scan" | "Index Only Scan";
  readonly indexUsed: string | null;
  readonly fallbackReason: string | null;
  readonly rowsScanned: number;
  readonly rowsReturned: number;
  readonly heapFetches: number;
  readonly sharedHitBuffers: number;
  readonly rows: readonly Partial<OrderRow>[];
}

const STATUSES: readonly OrderStatus[] = ["PENDING_APPROVAL", "APPROVED", "REJECTED", "CANCELLED"];
const ROWS_PER_HEAP_PAGE = 50;
const ENTRIES_PER_INDEX_PAGE = 250;

/** 生成确定性的 10 万条订单测试数据，保证每次运行结果 100% 一致 */
export function generateOrderDataset(totalRows = 100_000): readonly OrderRow[] {
  const rows: OrderRow[] = new Array<OrderRow>(totalRows);
  for (let i = 0; i < totalRows; i += 1) {
    const id = i + 1;
    const status = STATUSES[i % STATUSES.length] ?? "PENDING_APPROVAL";
    const requesterNum = (i % 500) + 1;
    const requesterId = `emp-${String(requesterNum).padStart(3, "0")}`;
    const createdAtDay = (i % 365) + 1;
    const totalCents = ((i % 200) + 1) * 10_000;
    rows[i] = {
      id,
      status,
      requesterId,
      createdAtDay,
      totalCents,
      title: `办公设备采购单 #${id}`,
    };
  }
  return rows;
}

function compareEntries(
  a: Pick<OrderRow, "status" | "requesterId" | "createdAtDay">,
  b: Pick<OrderRow, "status" | "requesterId" | "createdAtDay">,
  keyColumns: readonly ("status" | "requesterId" | "createdAtDay")[],
): number {
  for (const col of keyColumns) {
    const av = a[col];
    const bv = b[col];
    if (av < bv) return -1;
    if (av > bv) return 1;
  }
  return 0;
}

/** 按指定联合键顺序构建模拟 B-Tree 叶子层（有序数组 + 二分查找） */
export function buildCompositeIndex(
  rows: readonly OrderRow[],
  spec: CompositeIndexSpec,
): BuiltCompositeIndex {
  const entries: IndexEntry[] = rows.map((row, rowIndex) => {
    const included: MutablePartialOrderRow = {};
    for (const col of spec.includeColumns) {
      if (col === "id") included.id = row.id;
      if (col === "status") included.status = row.status;
      if (col === "requesterId") included.requesterId = row.requesterId;
      if (col === "createdAtDay") included.createdAtDay = row.createdAtDay;
      if (col === "totalCents") included.totalCents = row.totalCents;
      if (col === "title") included.title = row.title;
    }
    return {
      status: row.status,
      requesterId: row.requesterId,
      createdAtDay: row.createdAtDay,
      rowIndex,
      included,
    };
  });

  entries.sort((a, b) => compareEntries(a, b, spec.keyColumns) || a.rowIndex - b.rowIndex);
  return { spec, entries };
}

function projectRow(row: OrderRow, select: readonly OrderColumn[]): Partial<OrderRow> {
  const out: MutablePartialOrderRow = {};
  for (const col of select) {
    if (col === "id") out.id = row.id;
    if (col === "status") out.status = row.status;
    if (col === "requesterId") out.requesterId = row.requesterId;
    if (col === "createdAtDay") out.createdAtDay = row.createdAtDay;
    if (col === "totalCents") out.totalCents = row.totalCents;
    if (col === "title") out.title = row.title;
  }
  return out;
}

function matchesWhere(row: OrderRow, where: OrderQuerySpec["where"]): boolean {
  if (where.status !== undefined) {
    if (where.wrapStatusWithLowerFn) {
      if (row.status.toLowerCase() !== where.status.toLowerCase()) return false;
    } else if (row.status !== where.status) {
      return false;
    }
  }
  if (where.requesterId !== undefined && row.requesterId !== where.requesterId) return false;
  if (where.minCreatedAtDay !== undefined && row.createdAtDay < where.minCreatedAtDay) return false;
  return true;
}

function findPrefixStart(
  entries: readonly IndexEntry[],
  prefixCols: readonly ("status" | "requesterId" | "createdAtDay")[],
  target: Partial<Pick<OrderRow, "status" | "requesterId" | "createdAtDay">>,
): number {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const entry = entries[mid];
    if (!entry) break;
    let cmp = 0;
    for (const col of prefixCols) {
      const tv = target[col];
      if (tv === undefined) break;
      if (entry[col] < tv) {
        cmp = -1;
        break;
      }
      if (entry[col] > tv) {
        cmp = 1;
        break;
      }
    }
    if (cmp < 0) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** 模拟 PostgreSQL 查询优化器：按最左前缀与覆盖列自动选择执行计划 */
export function executeWithExplain(
  rows: readonly OrderRow[],
  index: BuiltCompositeIndex | null,
  query: OrderQuerySpec,
): ExplainResult {
  const canUseStatus = query.where.status !== undefined && !query.where.wrapStatusWithLowerFn;
  let fallbackReason: string | null = null;

  if (index) {
    const firstCol = index.spec.keyColumns[0];
    if (firstCol === "status" && query.where.wrapStatusWithLowerFn) {
      fallbackReason = "索引列 status 被 LOWER(status) 函数包裹，B-Tree 索引失效";
    } else if (firstCol === "status" && !canUseStatus) {
      fallbackReason = `违反最左前缀原则：索引首列为 ${firstCol}，但查询条件缺少 ${firstCol}`;
    } else if (firstCol === "requesterId" && query.where.requesterId === undefined) {
      fallbackReason = `违反最左前缀原则：索引首列为 ${firstCol}，但查询条件缺少 ${firstCol}`;
    } else if (firstCol === "createdAtDay" && query.where.minCreatedAtDay === undefined) {
      fallbackReason = `违反最左前缀原则：索引首列为 ${firstCol}，但查询条件缺少 ${firstCol}`;
    }
  } else {
    fallbackReason = "未建立任何索引，被迫执行全表扫描";
  }

  if (!index || fallbackReason !== null) {
    // 模拟真实 PostgreSQL Seq Scan + Sort (ORDER BY created_at_day ASC, id ASC) + LIMIT
    const matchedRows: OrderRow[] = [];
    for (const row of rows) {
      if (matchesWhere(row, query.where)) {
        matchedRows.push(row);
      }
    }
    matchedRows.sort((a, b) => a.createdAtDay - b.createdAtDay || a.id - b.id);
    const limited = matchedRows.slice(0, query.limit).map((r) => projectRow(r, query.select));
    return {
      planNode: "Seq Scan",
      indexUsed: null,
      fallbackReason,
      rowsScanned: rows.length,
      rowsReturned: limited.length,
      heapFetches: rows.length,
      sharedHitBuffers: Math.ceil(rows.length / ROWS_PER_HEAP_PAGE),
      rows: limited,
    };
  }

  const matchedPrefixCols: ("status" | "requesterId" | "createdAtDay")[] = [];
  for (const col of index.spec.keyColumns) {
    if (col === "status" && canUseStatus) {
      matchedPrefixCols.push(col);
    } else if (col === "requesterId" && query.where.requesterId !== undefined) {
      matchedPrefixCols.push(col);
    } else if (col === "createdAtDay" && query.where.minCreatedAtDay !== undefined) {
      matchedPrefixCols.push(col);
      // 范围列之后右侧索引列不再参与有序精确前缀定位
      break;
    } else {
      break;
    }
  }

  const startIdx = findPrefixStart(index.entries, matchedPrefixCols, {
    ...(query.where.status !== undefined ? { status: query.where.status } : {}),
    ...(query.where.requesterId !== undefined ? { requesterId: query.where.requesterId } : {}),
    ...(query.where.minCreatedAtDay !== undefined ? { createdAtDay: query.where.minCreatedAtDay } : {}),
  });

  const coveredColumns = new Set<OrderColumn>([
    ...index.spec.keyColumns,
    ...index.spec.includeColumns,
  ]);
  const isCovering = query.select.every((col) => coveredColumns.has(col));

  const results: Partial<OrderRow>[] = [];
  let rowsScanned = 0;
  let heapFetches = 0;

  for (let i = startIdx; i < index.entries.length; i += 1) {
    const entry = index.entries[i];
    if (!entry) break;
    // 检查等值前缀是否已越界，越界即立刻停止扫描
    if (matchedPrefixCols.includes("status") && entry.status !== query.where.status) break;
    if (matchedPrefixCols.includes("requesterId") && entry.requesterId !== query.where.requesterId) break;

    rowsScanned += 1;
    if (query.where.status !== undefined && entry.status !== query.where.status) continue;
    if (query.where.requesterId !== undefined && entry.requesterId !== query.where.requesterId) continue;
    if (query.where.minCreatedAtDay !== undefined && entry.createdAtDay < query.where.minCreatedAtDay) continue;

    if (isCovering) {
      const projected: MutablePartialOrderRow = {};
      for (const col of query.select) {
        if (col === "status") projected.status = entry.status;
        else if (col === "requesterId") projected.requesterId = entry.requesterId;
        else if (col === "createdAtDay") projected.createdAtDay = entry.createdAtDay;
        else if (col === "id" && entry.included.id !== undefined) projected.id = entry.included.id;
        else if (col === "totalCents" && entry.included.totalCents !== undefined) {
          projected.totalCents = entry.included.totalCents;
        } else if (col === "title" && entry.included.title !== undefined) {
          projected.title = entry.included.title;
        }
      }
      results.push(projected);
    } else {
      const row = rows[entry.rowIndex];
      if (!row) continue;
      heapFetches += 1;
      results.push(projectRow(row, query.select));
    }

    if (results.length >= query.limit) break;
  }

  // B-Tree 树高固定 3 页 + 叶子扫描页 + 回表随机页读取
  const indexBuffers = 3 + Math.ceil(rowsScanned / ENTRIES_PER_INDEX_PAGE);
  return {
    planNode: isCovering ? "Index Only Scan" : "Index Scan",
    indexUsed: index.spec.name,
    fallbackReason: null,
    rowsScanned,
    rowsReturned: results.length,
    heapFetches,
    sharedHitBuffers: indexBuffers + heapFetches,
    rows: results,
  };
}
