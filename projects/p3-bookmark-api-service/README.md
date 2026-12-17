# 实战项目 P3：书签与知识标签 REST API 服务 (`@ts-expert/p3-bookmark-api-service`)

> **所属阶段**：Phase 3（`L19`–`L24`）
> **当前演进阶段**：`L21` Prisma 6 + PostgreSQL 16 关系型数据库接入 — 完成 `User` / `Bookmark` / `Tag` / `BookmarkTag` 四表建模、初始迁移 SQL、`PrismaBookmarkRepository` 无缝替换内存仓储、`STORAGE_DRIVER` Fail-Fast 校验与连接池优雅释放（后续 `L22` 补全 Zod 请求校验、统一错误模型与游标分页、`L23` 接入 JWT 认证、`L24` 补全 OpenAPI 与集成测试验收）。

---

## 1. 目录结构（L21）

```text
projects/p3-bookmark-api-service/
├── package.json                          # 包配置与 db:* / typecheck / test / test:pg / start 脚本
├── tsconfig.json                         # 继承根目录 tsconfig.base.json 全严格模式
├── docker-compose.yml                    # PostgreSQL 16 Alpine 本地容器编排（含数据卷与健康检查）
├── .env.example                          # 本地开发环境变量模板（含 STORAGE_DRIVER 与 DATABASE_URL）
├── README.md                             # 本说明文档
├── prisma/
│   ├── schema.prisma                     # PostgreSQL 16 四表模型（User / Bookmark / Tag / BookmarkTag）
│   └── migrations/
│       ├── migration_lock.toml           # Prisma 迁移锁定文件（postgresql）
│       └── 20261217000000_init_bookmark_schema/
│           └── migration.sql             # 初始建表、约束、索引与级联外键 SQL
└── src/
    ├── config/
    │   ├── env.ts                        # Zod 环境变量 Fail-Fast 校验（含 STORAGE_DRIVER + DATABASE_URL 联动）
    │   └── env.test.ts                   # 环境变量校验单元测试（5 条）
    ├── db/
    │   └── prisma.ts                     # PrismaClient 工厂函数与连接池管理说明
    ├── types/
    │   └── bookmark.ts                   # 书签领域类型与基础运行期校验守卫（含 http/https 白名单）
    ├── repositories/
    │   ├── bookmark-repository.ts        # BookmarkRepository 接口与 InMemoryBookmarkRepository 实现
    │   ├── prisma-bookmark-repository.ts # 基于 Prisma 6 的 PostgreSQL 持久化仓储实现
    │   ├── prisma-bookmark-repository.test.ts    # 仓储契约与 P2025 错误映射单元测试（5 条）
    │   └── prisma-bookmark-repository.pg.test.ts # 可选真实 PostgreSQL 16 端到端集成测试（RUN_PG_TESTS=1）
    ├── services/
    │   └── bookmark-service.ts           # BookmarkService 业务逻辑层与 BookmarkNotFoundError（L21 零改动！）
    ├── plugins/
    │   └── request-timing.ts             # 基于 fastify-plugin 的全局请求耗时与 x-response-time 插件
    ├── routes/
    │   ├── health.ts                     # GET /health 路由插件
    │   └── bookmarks.ts                  # /api/bookmarks 书签 REST 路由插件（L21 零改动！）
    ├── app.ts                            # buildBookmarkApp() 工厂函数与统一错误映射
    ├── app.test.ts                       # app.inject() + 真实 TCP 端口集成测试套件（5 条）
    └── index.ts                          # 进程入口（Fail-Fast 校验 + 驱动装配 + 优雅停机释放连接池）
```

---

## 2. 本地校验与启动命令

在仓库根目录执行：

```powershell
# 1. 生成 Prisma 6 强类型客户端（输出至包内 generated/prisma）
pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate

# 2. TypeScript 严格模式类型检查
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 3. 运行 Vitest 自动化测试（15 条离线单测与集成测试）
pnpm --filter @ts-expert/p3-bookmark-api-service run test

# 4. 默认零依赖内存模式启动 Fastify 5 服务（http://127.0.0.1:3000）
pnpm --filter @ts-expert/p3-bookmark-api-service run start
```

---

## 3. 连接本地 Docker PostgreSQL 16 并执行迁移

需先在本机启动 Docker Desktop，然后在 `projects/p3-bookmark-api-service` 目录下执行：

```powershell
# 1. 后台启动 PostgreSQL 16 容器并等待状态变为 healthy
docker compose up -d
docker compose ps

# 2. 复制环境变量模板为本地 .env（包含 DATABASE_URL 与 STORAGE_DRIVER=prisma）
Copy-Item .env.example .env

# 3. 执行 Prisma 迁移，将 4 张表与外键约束建入 PostgreSQL 16
pnpm --filter @ts-expert/p3-bookmark-api-service run db:migrate:deploy

# 4. 可选：运行真实 PostgreSQL 16 集成测试
$env:RUN_PG_TESTS="1"
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg

# 5. 以 Prisma + PostgreSQL 模式启动服务（注意：tsx src/index.ts 不会自动读取 .env，需在当前终端显式注入 DATABASE_URL 与 STORAGE_DRIVER；停机时自动调用 prisma.$disconnect() 释放连接池）
$env:STORAGE_DRIVER="prisma"
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run start

# 6. 停止容器（保留持久化命名卷 p3_postgres_data 中的数据）
docker compose down
```
