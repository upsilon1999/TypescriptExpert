# 最小化独立 Demo：`L30-D02` — Prisma vs Drizzle 风格查询编译与慢查询审计

- **关联课程**：[L30 - 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比](../../lessons/phase-04-enterprise-nestjs/L30-sql-explain-indexes-and-prisma-vs-drizzle/02-lesson.md)
- **包名**：`@ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare`
- **单一教学目标**：本 Demo 剥离了外部数据库连接噪音，在同一个多条件订单审批检索场景下，直观对比 Prisma 风格对象查询与 Drizzle 风格 SQL-First 链式查询的编译期列校验、参数化 SQL 透明度，以及对左模糊与深分页 `OFFSET` 慢查询反模式的自动审计拦截。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run typecheck

# 2. 运行自动化单元测试
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Prisma 风格对象查询（标准 CRUD 开发效率高） ===
SQL    : SELECT "orders"."id", "orders"."order_no", "orders"."status", "orders"."total_cents", "orders"."created_at" FROM "orders" WHERE "orders"."status" = $1 AND "orders"."requester_id" = $2 AND "orders"."total_cents" >= $3 AND "orders"."total_cents" <= $4 ORDER BY "orders"."created_at" DESC, "orders"."id" DESC LIMIT $5
Params : ["PENDING_APPROVAL","emp-001",100000,1000000,20]
Audit  : PASS (0 条慢查询告警，全部值走参数化占位符)

=== 实验 2：Drizzle 风格 SQL-First 查询（精准掌控键集游标与单条 SQL） ===
SQL    : SELECT id, order_no, status, total_cents, created_at FROM orders WHERE status = $1 AND requester_id = $2 AND total_cents >= $3 AND total_cents <= $4 AND (created_at, id) < ($5, $6) ORDER BY created_at DESC, id DESC LIMIT $7
Params : ["PENDING_APPROVAL","emp-001",100000,1000000,"2026-12-20T10:00:00.000Z","ord_100",20]
Audit  : PASS (0 条慢查询告警，全部值走参数化占位符)

=== 实验 3：慢查询反模式审计（左模糊 + 深分页 OFFSET） ===
SQL    : SELECT "orders"."id", "orders"."title", "orders"."total_cents" FROM "orders" WHERE "orders"."status" = $1 AND "orders"."title" ILIKE $2 ORDER BY "orders"."created_at" DESC, "orders"."id" DESC LIMIT $3 OFFSET $4
Params : ["PENDING_APPROVAL","%显示器%",20,50000]
Audit  : [WARN LEADING_WILDCARD_LIKE] 检测到左模糊匹配 (ILIKE '%...')：B-Tree 索引无法命中，大数据量将退化为全表扫描
Audit  : [WARN OFFSET_DEEP_PAGINATION] 检测到深分页 OFFSET 50000：数据库仍需扫描并丢弃前 50000 行，请改用键集游标分页
```

---

## 3. 代码结构说明

- `src/query-builders.ts`：定义强类型表结构 `ordersTable`、Prisma 风格对象编译器、Drizzle 风格 SQL-First 链式编译器以及慢查询静态审计器。
- `src/index.ts`：演示 3 组对比实验（Prisma 标准查询、Drizzle 键集游标查询、左模糊 + `OFFSET` 反模式审计）。
- `src/index.test.ts`：3 条 Vitest 自动化测试，校验参数化占位符防注入、键集分页 SQL 结构与慢查询告警拦截。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手拼错列名触发编译器拦截，感受强类型 SQL-First 构造器与脆弱手拼字符串 SQL 的本质区别。

### 实验 1：在 Drizzle 风格查询中故意拼错列名 `totalAmount`
1. **改动位置**：打开 `src/index.ts` 第 `54` 行
2. **临时修改**：将 `ordersTable.totalCents,` 改为 `ordersTable.totalAmount,`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l30-d02-prisma-vs-drizzle-query-compare run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(54,19): error TS2339: Property 'totalAmount' does not exist on type '{ readonly id: ColumnRef<"id", string>; readonly orderNo: ColumnRef<"order_no", string>; readonly requesterId: ColumnRef<"requester_id", string>; readonly status: ColumnRef<...>; readonly totalCents: ColumnRef<...>; readonly title: ColumnRef<...>; readonly createdAt: ColumnRef<...>; }'.
   ```
5. **背后原理**：如果直接手写裸 SQL 字符串 `SELECT total_amount FROM orders`，TypeScript 编译器完全看不出拼错，直到上线运行查库才炸 `500`；而通过强类型 `ordersTable` 列引用，错误在保存文件瞬间就被 `TS2339` 拦下。
6. **还原代码**：改回 `ordersTable.totalCents,`，再次运行 `typecheck` 确认恢复无报错。
