# 最小化独立 Demo：`L21-D02` — N+1 查询性能爆炸 vs `include` 预加载实验室

- **关联课程**：[L21 - 关系型数据库心智与 Prisma 实战：建表、关联与迁移](../../lessons/phase-03-backend-foundations/L21-relational-db-and-prisma/02-lesson.md)
- **包名**：`@ts-expert/demo-l21-d02-n-plus-one-and-include`
- **单一教学目标**：通过监听 Prisma 6 `query` 事件实时统计 SQL 次数，直观对比“在 `for` 循环中逐条查标签（SQL 次数随书签数 `N` 线性爆炸）”与“使用 `include` 批量预加载（恒定 3 条 SQL）”的本质差异。

---

## 1. 如何运行

在仓库根目录执行（首次拉取仓库后先执行 `db:generate` 生成本包强类型 Prisma Client）：

```powershell
# 0. 生成本 Demo 的 Prisma 强类型客户端（如尚未生成）
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run db:generate

# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run typecheck

# 2. 运行本 Demo 查看 N+1 与 include 的 SQL 次数对比
pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 准备测试数据：4 条书签 + 关联标签 ===

=== 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===
书签数量 N = 4，实测发出 SQL 次数 = 9 次

=== 实验 2（正解）：使用 include 批量预加载 ===
书签数量 N = 4，实测发出 SQL 次数 = 3 次

=== 对照结论 ===
两种查询返回的业务数据是否 100% 一致: true
- 01. TypeScript 官网 -> [docs, ts]
- 02. Fastify 文档 -> [backend, http]
- 03. Prisma 指南 -> [database, ts]
- 04. PostgreSQL 手册 -> [database, sql]
```

---

## 3. 代码结构说明

- `prisma/schema.prisma`：定义 `Bookmark`、`Tag`、`BookmarkTag` 三张最小关联表。
- `src/index.ts`：借助 `prisma.$on("query", ...)` 统计两种写法的真实 SQL 执行条数，并校验两者返回的业务数据完全一致。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 光看 4 条数据的差值可能不够震撼。把数据翻倍到 8 条，亲眼看看线性增长 `O(N)` 和常量 `O(1)` 的区别！

### 实验 1：将种子书签从 4 条扩展到 8 条
1. **改动位置**：打开 `src/index.ts` 第 `15–20` 行的 `SEED_BOOKMARKS` 数组
2. **临时修改**：在数组末尾再追加 4 条书签（`bm_5` ~ `bm_8`），使总条数 `N = 8`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l21-d02-n-plus-one-and-include run start`
4. **预期观察到的输出变化**：
   ```text
   === 准备测试数据：8 条书签 + 关联标签 ===

   === 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===
   书签数量 N = 8，实测发出 SQL 次数 = 17 次

   === 实验 2（正解）：使用 include 批量预加载 ===
   书签数量 N = 8，实测发出 SQL 次数 = 3 次
   ```
5. **背后原理**：实验 1 每多 1 条书签，循环里就会多发 2 条关联 SQL（查 `BookmarkTag` + 查 `Tag`），总次数遵循 `1 + 2N` 线性爆炸；如果一页有 50 条书签，一次 HTTP 请求就会轰炸数据库 101 次！而实验 2 用 `include` 把外键 ID 打包批量查询，无论 `N` 是 4、8 还是 50，始终恒定为 3 条 SQL。
6. **还原代码**：删除临时追加的 4 条记录恢复为 4 条，再次运行 `start` 确认恢复预期输出。
