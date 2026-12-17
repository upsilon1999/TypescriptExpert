# 最小化独立 Demo：`L21-D01` — 关系型数据库约束、多对多中间表与级联删除实验室

- **关联课程**：[L21 - 关系型数据库心智与 Prisma 实战：建表、关联与迁移](../../lessons/phase-03-backend-foundations/L21-relational-db-and-prisma/02-lesson.md)
- **包名**：`@ts-expert/demo-l21-d01-relational-schema-and-constraints`
- **单一教学目标**：剥离 Fastify 路由与 Docker 容器配置，用真实 Prisma 6 Client + 本地临时 SQLite 数据库，亲眼验证 `1:N`/`N:M` 关联建模、唯一约束（`P2002`）、外键约束（`P2003`）以及 `onDelete: Cascade` 级联删除“删书签清中间表但保留公共标签”的真实行为。

---

## 1. 如何运行

在仓库根目录执行（首次拉取仓库后先执行 `db:generate` 生成本包强类型 Prisma Client）：

```powershell
# 0. 生成本 Demo 的 Prisma 强类型客户端（如尚未生成）
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run db:generate

# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run typecheck

# 2. 运行本 Demo 查看控制台输出（运行结束会自动清理临时 .db 文件）
pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：创建用户、书签与多对多标签（1:N + N:M connectOrCreate） ===
书签 1 标签: typescript, prisma
全局 Tag 表去重后总数: 2 (prisma, typescript)

=== 实验 2：唯一约束拦截重复邮箱（触发真实 Prisma P2002） ===
成功拦截重复邮箱 -> 错误码: P2002 (Unique constraint failed)

=== 实验 3：外键约束拦截幽灵 userId（触发真实 Prisma P2003） ===
成功拦截非法外键 -> 错误码: P2003 (Foreign key constraint failed)

=== 实验 4：级联删除验证（删书签清中间表，但公共 Tag 完好保留） ===
删除 bm_1 前 BookmarkTag 行数: 3 -> 删除后: 1
删除书签后公共 Tag 仍保留: prisma, typescript
```

---

## 3. 代码结构说明

- `prisma/schema.prisma`：定义 `User`、`Bookmark`、`Tag`、`BookmarkTag` 四张关系表及 `@unique`、`@@id`、`onDelete: Cascade` 约束，客户端输出隔离在 `generated/prisma`。
- `src/index.ts`：包含 4 个递进实验（`connectOrCreate` 标签去重、`P2002` 唯一约束拦截、`P2003` 外键约束拦截、级联删除验证）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 Prisma 编译期类型安全网究竟在保护什么。

### 实验 1：故意给外键字段传入错误类型
1. **改动位置**：打开 `src/index.ts` 第 `44` 行
2. **临时修改**：将 `userId: alice.id,` 改为 `userId: 123,`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l21-d01-relational-schema-and-constraints run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(44,9): error TS2322: Type 'number' is not assignable to type 'string'.
   ```
5. **背后原理**：`prisma generate` 会根据 `schema.prisma` 中 `Bookmark.userId String` 的定义，自动生成精确到每个字段的 TypeScript 输入类型。在连数据库之前，编译器就先把类型不匹配扼杀在摇篮里。
6. **还原代码**：把 `123` 改回 `alice.id`，再次运行 `typecheck` 确认恢复 0 报错。
