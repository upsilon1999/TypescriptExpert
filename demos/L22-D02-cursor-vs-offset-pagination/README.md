# 最小化独立 Demo：`L22-D02` — 偏移分页（Offset）vs 游标分页（Cursor）对比实验室

- **关联课程**：[L22 - 请求校验、统一错误模型与 RESTful 分页检索](../../lessons/phase-03-backend-foundations/L22-validation-errors-and-pagination/02-lesson.md)
- **包名**：`@ts-expert/demo-l22-d02-cursor-vs-offset-pagination`
- **单一教学目标**：零外部依赖，用带精确扫描行计数器的有序数据集直观对比 Offset 偏移分页的“插入重复漂移 + 深分页扫描暴涨”与 Cursor 游标分页（`(createdAt, id)` 复合锚点 + `limit + 1` + Base64URL）的零漂移恒定扫描优势。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run typecheck

# 2. 运行本 Demo 查看 4 组分页对比实验输出
pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：翻页中途顶部插入新数据（Offset 重复漂移 vs Cursor 零重复）===
Offset 第 1 页: [ 'bm_06', 'bm_05' ] -> 第 2 页: [ 'bm_05', 'bm_04' ] （bm_05 重复！）
Cursor 第 1 页: [ 'bm_06', 'bm_05' ] -> 第 2 页: [ 'bm_04', 'bm_03' ] （0 重复 0 漏行）

=== 实验 2：同毫秒并列时间戳测试（(createdAt, id) 复合锚点 0 漏行）===
第 1 页: [ 'bm_06', 'bm_05', 'bm_04' ] | 第 2 页: [ 'bm_03', 'bm_02', 'bm_01' ]

=== 实验 3：整除边界测试（6 条数据每页 3 条，limit + 1 精准输出 hasMore: false）===
第 2 页 hasMore = false | nextCursor = null

=== 实验 4：深分页扫描行数对照（模拟 10,000 条数据取最后 10 条）===
Offset(9990, 10) 扫描行数 = 10000 | Cursor(limit=10) 扫描行数 = 10
```

---

## 3. 代码结构说明

- `src/index.ts`：
  - 第 14–31 行：`Base64URL` 不透明游标编解码函数 `encodeCursor` / `decodeCursor`；
  - 第 33–73 行：`fetchOffsetPage` 与 `fetchCursorPage`（包含 `(createdAt, id)` 复合锚点比较与 `limit + 1` 判断 `hasMore`）；
  - 第 75–123 行：4 组自动化对照实验（中途插入漂移、同毫秒并列时间、整除尾页边界、10,000 条深分页扫描行数）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

### 实验 1：删除 `id` 复合锚点，复现“同毫秒记录永久漏行”Bug
1. **改动位置**：打开 `src/index.ts` 第 `48–53` 行
2. **临时修改**：将 `isStrictlyAfterCursor` 改为只比较 `createdAt`：
   ```ts
   function isStrictlyAfterCursor(item: BookmarkRow, cursor: CursorPayload): boolean {
     return item.createdAt < cursor.createdAt;
   }
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start`
4. **预期观察到的报错关键词**：
   ```text
   第 1 页: [ 'bm_06', 'bm_05', 'bm_04' ] | 第 2 页: [ 'bm_02', 'bm_01' ]
   AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
   -   'bm_03',
   ```
5. **背后原理**：当 `bm_04` 与 `bm_03` 拥有相同毫秒时间戳时，仅用 `createdAt < cursor.createdAt` 会把同毫秒的 `bm_03` 一并过滤掉，造成无法察觉的数据漏行；引入唯一主键 `id` 作为平局打破键（Tie-Breaker）才能保证严格全序。
6. **还原代码**：改回原样，再次运行 `start` 确认恢复正常。

### 实验 2：把 `limit + 1` 改成 `limit`，复现“整除时误判还有下一页”Bug
1. **改动位置**：打开 `src/index.ts` 第 `65–66` 行
2. **临时修改**：将 `const fetched = afterCursor.slice(0, limit + 1); const hasMore = fetched.length > limit;` 改为 `const fetched = afterCursor.slice(0, limit); const hasMore = fetched.length === limit;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l22-d02-cursor-vs-offset-pagination run start`
4. **预期观察到的报错关键词**：
   ```text
   第 2 页 hasMore = true | nextCursor = eyJjcmVhdGVkQXQiOiIyMDI2LTEyLTE5VDEwOjAxOjAwLjAwMFoiLCJpZCI6ImJtXzAxIn0
   AssertionError [ERR_ASSERTION]: 恰好整除时不应误判还有下一页
   true !== false
   ```
5. **背后原理**：总条数恰好是 `limit` 整数倍时，只查 `limit` 条无法分辨“刚好到底”还是“后面还有第 7 条”，导致前端多显示一次“加载更多”按钮并点出空白尾页；多查 1 条（`limit + 1`）再截断即可零额外 `COUNT(*)` 精准判定。
6. **还原代码**：改回原样，再次运行 `start` 确认恢复正常。
