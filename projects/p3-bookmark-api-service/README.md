# 实战项目 P3：书签与知识标签 REST API 服务 (`@ts-expert/p3-bookmark-api-service`)

> **所属阶段**：Phase 3（`L19`–`L24`）
> **当前演进阶段**：`L23` 认证与安全基线 — 完成 `scrypt` 随机盐慢哈希 + `timingSafeEqual`、HS256 短命 Access Token、高熵 Refresh Token 哈希持久化 + Rotation 轮换 + Reuse Detection 整族吊销、生产密钥 Fail-Fast 强校验、`/api/auth/*` 认证路由与私有书签归属隔离（防 BOLA/IDOR）（后续 `L24` 补全 OpenAPI 3.1 文档与端到端集成测试验收）。

---

## 1. 目录结构（L23）

```text
projects/p3-bookmark-api-service/
├── package.json                          # 包配置与 db:* / typecheck / test / test:pg / start 脚本
├── tsconfig.json                         # 继承根目录 tsconfig.base.json 全严格模式
├── docker-compose.yml                    # PostgreSQL 16 Alpine 本地容器编排（含数据卷与健康检查）
├── .env.example                          # 本地开发环境变量模板（含 JWT_ACCESS_SECRET 与 DATABASE_URL）
├── README.md                             # 本说明文档
├── prisma/
│   ├── schema.prisma                     # PostgreSQL 16 五表模型（User / RefreshToken / Bookmark / Tag / BookmarkTag）
│   └── migrations/
│       ├── migration_lock.toml           # Prisma 迁移锁定文件（postgresql）
│       ├── 20261217000000_init_bookmark_schema/migration.sql
│       └── 20261219000000_add_user_auth_and_refresh_tokens/migration.sql
└── src/
    ├── config/
    │   ├── env.ts                        # Zod Fail-Fast 校验（含生产 JWT_ACCESS_SECRET 强校验）
    │   └── env.test.ts                   # 环境变量校验单元测试（6 条）
    ├── db/
    │   └── prisma.ts                     # PrismaClient 工厂函数与连接池管理
    ├── errors/
    │   ├── problem-details.ts            # RFC 7807 Problem Details、AppError 子类与全局错误映射器
    │   └── problem-details.test.ts       # 错误映射与 500 脱敏单元测试（4 条）
    ├── security/
    │   ├── password.ts                   # scrypt 随机盐慢哈希 + timingSafeEqual 校验
    │   ├── password.test.ts              # 密码哈希安全单元测试（2 条）
    │   ├── jwt.ts                        # HS256 Access Token 签发/验签 + Refresh Token 哈希工具
    │   └── jwt.test.ts                   # JWT 防篡改/alg:none/过期与刷新令牌单元测试（3 条）
    ├── schemas/
    │   ├── auth-schemas.ts               # 注册/登录/刷新/登出入参校验与出参 DTO（严禁返回 passwordHash）
    │   └── bookmark-schemas.ts           # 书签入参（Params/Query/Body）与出参 DTO 裁剪 Schema
    ├── utils/
    │   ├── cursor.ts                     # Base64URL 复合游标 (createdAt, id) 编解码与严格校验
    │   └── cursor.test.ts                # 游标往返与畸形游标拦截单元测试（2 条）
    ├── types/
    │   ├── auth.ts                       # 用户、刷新令牌、认证上下文与令牌对类型
    │   └── bookmark.ts                   # 书签领域类型、分页查询与结果类型
    ├── repositories/
    │   ├── auth-repository.ts            # AuthRepository 接口与 InMemoryAuthRepository
    │   ├── prisma-auth-repository.ts     # PrismaAuthRepository（用户与 RefreshToken 持久化）
    │   ├── prisma-auth-repository.test.ts        # 认证仓储单元测试（2 条）
    │   ├── bookmark-repository.ts        # BookmarkRepository 接口（全方法绑定 userId）与内存实现
    │   ├── prisma-bookmark-repository.ts # 基于 Prisma 6 的私有书签归属隔离与游标分页仓储
    │   ├── prisma-bookmark-repository.test.ts    # 书签仓储归属隔离与游标单元测试（5 条）
    │   └── prisma-bookmark-repository.pg.test.ts # 可选真实 PostgreSQL 16 集成测试（RUN_PG_TESTS=1）
    ├── services/
    │   ├── auth-service.ts               # 注册/登录/防枚举/刷新轮换/重放吊销整族/登出服务
    │   └── bookmark-service.ts           # 书签业务服务层（所有操作限定在当前 userId 名下）
    ├── plugins/
    │   ├── authenticate.ts               # 基于 fp() 的全局 requireAuth 钩子与 request.authUser 装饰
    │   └── request-timing.ts             # 基于 fp() 的全局请求耗时与 x-response-time 插件
    ├── routes/
    │   ├── health.ts                     # GET /health 路由插件
    │   ├── auth.ts                       # /api/auth/* 认证路由插件
    │   └── bookmarks.ts                  # /api/bookmarks/* 私有书签路由插件（全接口 requireAuth）
    ├── app.ts                            # buildBookmarkApp() 工厂函数与 RFC 7807 全局错误收口
    ├── app.test.ts                       # app.inject() 认证/轮换/越权隔离/CRUD 与 TCP 集成测试（6 条）
    └── index.ts                          # 进程入口（Fail-Fast 校验 + 驱动装配 + 优雅停机释放连接池）
```

---

## 2. REST API 端点速览（L23）

| 方法与路径 | 是否需 Bearer 鉴权 | 功能说明 | 成功状态码 |
| :--- | :---: | :--- | :---: |
| `GET /health` | 否 | 服务健康探针 | `200` |
| `POST /api/auth/register` | 否 | 用户注册（邮箱归一化小写、密码加盐 `scrypt`、签发双 Token） | `201` |
| `POST /api/auth/login` | 否 | 邮箱密码登录（防枚举统一返回 `401 INVALID_CREDENTIALS`） | `200` |
| `POST /api/auth/refresh` | 否 | Refresh Token 轮换换新（重放旧令牌触发整族吊销） | `200` |
| `POST /api/auth/logout` | 否 | 主动登出（吊销该 Refresh Token 家族） | `204` |
| `GET /api/auth/me` | **是** | 获取当前登录用户安全资料（不含 `passwordHash`） | `200` |
| `GET /api/bookmarks` | **是** | 查询**当前用户**私有书签（多标签 `AND`/关键词/游标分页） | `200` |
| `POST /api/bookmarks` | **是** | 为**当前用户**创建书签 | `201` |
| `GET /api/bookmarks/:id` | **是** | 获取单条私有书签（访问他人书签统一返回 `404`） | `200` |
| `PATCH /api/bookmarks/:id` | **是** | 局部更新自己的私有书签 | `200` |
| `DELETE /api/bookmarks/:id` | **是** | 幂等删除自己的私有书签 | `204` |

> 所有错误响应均严格遵循 **RFC 7807 Problem Details**，返回 `Content-Type: application/problem+json; charset=utf-8`。

---

## 3. 本地校验与启动命令

在仓库根目录执行：

```powershell
# 1. 生成 Prisma 6 强类型客户端（输出至包内 generated/prisma）
pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate

# 2. TypeScript 严格模式类型检查
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 3. 运行 Vitest 自动化测试（30 条离线单测与集成测试）
pnpm --filter @ts-expert/p3-bookmark-api-service run test

# 4. 默认零依赖内存模式启动 Fastify 5 服务（http://127.0.0.1:3000）
pnpm --filter @ts-expert/p3-bookmark-api-service run start
```

---

## 4. 连接本地 Docker PostgreSQL 16 并执行迁移

需先在本机启动 Docker Desktop，然后在 `projects/p3-bookmark-api-service` 目录下执行：

```powershell
# 1. 后台启动 PostgreSQL 16 容器并等待状态变为 healthy
docker compose up -d
docker compose ps

# 2. 复制环境变量模板为本地 .env（包含 DATABASE_URL、STORAGE_DRIVER=prisma 与 JWT_ACCESS_SECRET）
Copy-Item .env.example .env

# 3. 执行 Prisma 迁移，将 5 张表与外键约束建入 PostgreSQL 16
pnpm --filter @ts-expert/p3-bookmark-api-service run db:migrate:deploy

# 4. 可选：运行真实 PostgreSQL 16 集成测试
$env:RUN_PG_TESTS="1"
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg

# 5. 以 Prisma + PostgreSQL 模式启动服务
$env:STORAGE_DRIVER="prisma"
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run start

# 6. 停止容器（保留持久化命名卷 p3_postgres_data 中的数据）
docker compose down
```
