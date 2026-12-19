import assert from "node:assert/strict";

interface BookmarkRow {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
}

interface CursorPayload {
  readonly createdAt: string;
  readonly id: string;
}

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeCursor(raw: string): CursorPayload {
  const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("createdAt" in parsed) ||
    !("id" in parsed) ||
    typeof parsed.createdAt !== "string" ||
    typeof parsed.id !== "string"
  ) {
    throw new Error("无效游标");
  }
  return { createdAt: parsed.createdAt, id: parsed.id };
}

// 统一全序排序：先按 createdAt 倒序，同毫秒再按 id 倒序打破平局（Tie-Breaker）
function sortDesc(rows: readonly BookmarkRow[]): BookmarkRow[] {
  return [...rows].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
}

function fetchOffsetPage(rows: readonly BookmarkRow[], offset: number, limit: number) {
  const sorted = sortDesc(rows);
  // 模拟数据库 OFFSET 引擎：必须从头数过 offset + limit 行再丢弃前 offset 行
  const scannedRows = Math.min(sorted.length, offset + limit);
  const items = sorted.slice(offset, offset + limit);
  return { items, scannedRows };
}

function isStrictlyAfterCursor(item: BookmarkRow, cursor: CursorPayload): boolean {
  return (
    item.createdAt < cursor.createdAt ||
    (item.createdAt === cursor.createdAt && item.id < cursor.id)
  );
}

function fetchCursorPage(
  rows: readonly BookmarkRow[],
  limit: number,
  cursorToken?: string,
) {
  const sorted = sortDesc(rows);
  const cursor = cursorToken === undefined ? undefined : decodeCursor(cursorToken);
  const afterCursor =
    cursor === undefined ? sorted : sorted.filter((item) => isStrictlyAfterCursor(item, cursor));
  // 经典技巧：多查 1 条（limit + 1）精准判断是否有下一页，避免整数倍时出现空尾页
  const fetched = afterCursor.slice(0, limit + 1);
  const hasMore = fetched.length > limit;
  const items = hasMore ? fetched.slice(0, limit) : fetched;
  const last = items.at(-1);
  const nextCursor =
    hasMore && last !== undefined ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null;
  // 在数据库有 (created_at, id) 复合索引时，B-Tree 直接跳到游标位置，只读 fetched.length 行
  return { items, hasMore, nextCursor, scannedRows: fetched.length };
}

// 构造 6 条记录，故意让 bm_04 与 bm_03 共享完全相同的毫秒时间戳
const dataset: BookmarkRow[] = [
  { id: "bm_06", title: "第 6 条：Zod 边界", createdAt: "2026-12-19T10:06:00.000Z" },
  { id: "bm_05", title: "第 5 条：RFC 7807", createdAt: "2026-12-19T10:05:00.000Z" },
  { id: "bm_04", title: "第 4 条：同毫秒 A", createdAt: "2026-12-19T10:04:00.000Z" },
  { id: "bm_03", title: "第 3 条：同毫秒 B", createdAt: "2026-12-19T10:04:00.000Z" },
  { id: "bm_02", title: "第 2 条：Prisma 索引", createdAt: "2026-12-19T10:02:00.000Z" },
  { id: "bm_01", title: "第 1 条：Fastify 钩子", createdAt: "2026-12-19T10:01:00.000Z" },
];

console.log("=== 实验 1：翻页中途顶部插入新数据（Offset 重复漂移 vs Cursor 零重复）===");
const offsetP1 = fetchOffsetPage(dataset, 0, 2);
const cursorP1 = fetchCursorPage(dataset, 2);
const mutatedDataset: BookmarkRow[] = [
  { id: "bm_07", title: "新插入的顶置书签", createdAt: "2026-12-19T10:07:00.000Z" },
  ...dataset,
];
const offsetP2 = fetchOffsetPage(mutatedDataset, 2, 2);
const cursorP2 = fetchCursorPage(mutatedDataset, 2, cursorP1.nextCursor ?? undefined);
console.log("Offset 第 1 页:", offsetP1.items.map((x) => x.id), "-> 第 2 页:", offsetP2.items.map((x) => x.id), "（bm_05 重复！）");
console.log("Cursor 第 1 页:", cursorP1.items.map((x) => x.id), "-> 第 2 页:", cursorP2.items.map((x) => x.id), "（0 重复 0 漏行）");
assert.equal(offsetP2.items[0]?.id, "bm_05");
assert.deepEqual(cursorP2.items.map((x) => x.id), ["bm_04", "bm_03"]);

console.log("\n=== 实验 2：同毫秒并列时间戳测试（(createdAt, id) 复合锚点 0 漏行）===");
const pA = fetchCursorPage(dataset, 3); // [bm_06, bm_05, bm_04]
const pB = fetchCursorPage(dataset, 3, pA.nextCursor ?? undefined); // 必须命中同毫秒的 bm_03
console.log("第 1 页:", pA.items.map((x) => x.id), "| 第 2 页:", pB.items.map((x) => x.id));
assert.deepEqual([...pA.items, ...pB.items].map((x) => x.id), ["bm_06", "bm_05", "bm_04", "bm_03", "bm_02", "bm_01"]);

console.log("\n=== 实验 3：整除边界测试（6 条数据每页 3 条，limit + 1 精准输出 hasMore: false）===");
console.log("第 2 页 hasMore =", pB.hasMore, "| nextCursor =", pB.nextCursor);
assert.equal(pB.hasMore, false, "恰好整除时不应误判还有下一页");
assert.equal(pB.nextCursor, null);

console.log("\n=== 实验 4：深分页扫描行数对照（模拟 10,000 条数据取最后 10 条）===");
const largeDataset: BookmarkRow[] = Array.from({ length: 10_000 }, (_, i) => ({
  id: `bm_${String(i + 1).padStart(5, "0")}`,
  title: `书签 #${i + 1}`,
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
}));
const deepOffset = fetchOffsetPage(largeDataset, 9_990, 10);
const anchorRow = largeDataset[10];
assert.ok(anchorRow !== undefined);
const anchorToken = encodeCursor({ createdAt: anchorRow.createdAt, id: anchorRow.id });
const deepCursor = fetchCursorPage(largeDataset, 10, anchorToken);
console.log(`Offset(9990, 10) 扫描行数 = ${deepOffset.scannedRows} | Cursor(limit=10) 扫描行数 = ${deepCursor.scannedRows}`);
assert.equal(deepOffset.scannedRows, 10_000);
assert.equal(deepCursor.scannedRows, 10);
