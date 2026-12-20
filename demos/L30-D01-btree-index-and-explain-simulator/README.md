# 最小化独立 Demo：`L30-D01` — B-Tree 联合索引、最左前缀与覆盖索引执行计划模拟器

- **关联课程**：[L30 - 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比](../../lessons/phase-04-enterprise-nestjs/L30-sql-explain-indexes-and-prisma-vs-drizzle/02-lesson.md)
- **包名**：`@ts-expert/demo-l30-d01-btree-index-and-explain-simulator`
- **单一教学目标**：本 Demo 剥离了 Docker 与数据库安装噪音，在 100,000 条确定性模拟订单数据上，量化对比全表扫描（`Seq Scan`）、索引列套函数失效、联合索引回表（`Index Scan`）与覆盖索引免回表（`Index Only Scan`）的扫描行数与读页数差异。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run typecheck

# 2. 运行自动化单元测试（验证 4 种计划结果集完全等价）
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：无索引全表扫描 (Seq Scan) ===
Plan Node        : Seq Scan
Fallback Reason  : 未建立任何索引，被迫执行全表扫描
Rows Scanned     : 100000
Rows Returned    : 20
Heap Fetches     : 100000 (回表次数)
Shared Buffers   : 2000 pages (8KB/页)

=== 实验 2：索引列套 LOWER() 函数导致索引失效 ===
Plan Node        : Seq Scan
Fallback Reason  : 索引列 status 被 LOWER(status) 函数包裹，B-Tree 索引失效
Rows Scanned     : 100000
Rows Returned    : 20
Heap Fetches     : 100000 (回表次数)
Shared Buffers   : 2000 pages (8KB/页)

=== 实验 3：命中复合索引 + 查 title 触发回表 (Index Scan) ===
Plan Node        : Index Scan using idx_orders_status_requester_day_inc_id_amount
Rows Scanned     : 20
Rows Returned    : 20
Heap Fetches     : 20 (回表次数)
Shared Buffers   : 24 pages (8KB/页)

=== 实验 4：覆盖索引免回表 (Index Only Scan) ===
Plan Node        : Index Only Scan using idx_orders_status_requester_day_inc_id_amount
Rows Scanned     : 20
Rows Returned    : 20
Heap Fetches     : 0 (回表次数)
Shared Buffers   : 4 pages (8KB/页)

=== 4 种方案核心指标对比 ===
全表扫描 vs 覆盖索引扫描行数下降倍数 : 5000x
全表扫描 vs 覆盖索引读页数下降倍数   : 500x
Index Scan 回表次数 vs 覆盖索引回表 : 20 -> 0
```

---

## 3. 代码结构说明

- `src/mini-query-engine.ts`：确定性生成 10 万条订单数据、按联合键构建有序索引并实现二分前缀定位与覆盖索引判断。
- `src/index.ts`：分别运行无索引全表扫描、套 `LOWER()` 函数失效、复合索引回表与覆盖索引免回表 4 组对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化测试，断言 4 种策略返回结果完全等价以及最左前缀失效行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察执行计划退化，才能真正理解最左前缀与覆盖索引在保护什么。

### 实验 1：故意跳过联合索引最左列 `status`
1. **改动位置**：打开 `src/index.ts` 第 `57` 行（实验 3 的 `where` 条件）
2. **临时修改**：将 `where: { status: "PENDING_APPROVAL", requesterId: "emp-001", minCreatedAtDay: 300 },` 改为 `where: { requesterId: "emp-001", minCreatedAtDay: 300 },`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start`
4. **预期观察到的输出变化**：
   ```text
   === 实验 3：命中复合索引 + 查 title 触发回表 (Index Scan) ===
   Plan Node        : Seq Scan
   Fallback Reason  : 违反最左前缀原则：索引首列为 status，但查询条件缺少 status
   Rows Scanned     : 100000
   ```
5. **背后原理**：联合索引 `(status, requesterId, createdAtDay)` 像按“省→市→日”排序的电话簿，跳过最左列 `status` 无法直接二分定位，数据库被迫退化为 100,000 行全表扫描。
6. **还原代码**：改回原样，再次运行 `test` 确认恢复全绿。

### 实验 2：在覆盖索引查询中多选一个未包含在索引中的列 `title`
1. **改动位置**：打开 `src/index.ts` 第 `65` 行（实验 4 的 `select` 字段列表）
2. **临时修改**：将 `select: ["id", "status", "totalCents"],` 改为 `select: ["id", "status", "totalCents", "title"],`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l30-d01-btree-index-and-explain-simulator run start`
4. **预期观察到的输出变化**：
   ```text
   === 实验 4：覆盖索引免回表 (Index Only Scan) ===
   Plan Node        : Index Scan using idx_orders_status_requester_day_inc_id_amount
   Rows Scanned     : 20
   Rows Returned    : 20
   Heap Fetches     : 20 (回表次数)
   Shared Buffers   : 24 pages (8KB/页)
   ```
5. **背后原理**：`title` 既不在索引键里也不在 `INCLUDE` 列表里，数据库被迫对每一条命中记录额外回主表（Heap）取一次字段，导致 `Index Only Scan` 退化为 `Index Scan`，读页数从 `4` 页涨到 `24` 页。
6. **还原代码**：改回原样，再次运行 `test` 确认恢复全绿。
