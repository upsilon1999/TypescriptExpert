# 实战项目 P3：书签与知识标签 REST API 服务 (`@ts-expert/p3-bookmark-api-service`)

> **所属阶段**：Phase 3（`L19`–`L24`）
> **当前演进阶段**：`L20` Fastify 5 架构升级 — Route / Service / Repository 分层骨架、`fastify-plugin` 全局计时、Zod 环境变量 Fail-Fast 校验与 `app.inject()` 测试闭环（后续 `L21` 接入 Prisma + PostgreSQL、`L22` 补全 Zod Schema 校验与分页、`L23` 接入 JWT 认证、`L24` 补全 OpenAPI 与集成测试验收）。

---

## 1. 目录结构（L20）

```text
projects/p3-bookmark-api-service/
├── package.json                          # 包配置与 typecheck / test / start 脚本
├── tsconfig.json                         # 继承根目录 tsconfig.base.json 全严格模式
├── docker-compose.yml                    # PostgreSQL 16 Alpine 本地容器编排（含数据卷与健康检查）
├── .env.example                          # 本地开发环境变量模板（不含真实生产密钥）
├── README.md                             # 本说明文档
└── src/
    ├── config/
    │   ├── env.ts                        # Zod 环境变量 Fail-Fast 启动校验
    │   └── env.test.ts                   # 环境变量校验单元测试
    ├── types/
    │   └── bookmark.ts                   # 书签领域类型与基础运行期校验守卫（含 http/https 白名单）
    ├── repositories/
    │   └── bookmark-repository.ts        # BookmarkRepository 接口与 InMemoryBookmarkRepository 实现
    ├── services/
    │   └── bookmark-service.ts           # BookmarkService 业务逻辑层与 BookmarkNotFoundError
    ├── plugins/
    │   └── request-timing.ts             # 基于 fastify-plugin 的全局请求耗时与 x-response-time 插件
    ├── routes/
    │   ├── health.ts                     # GET /health 路由插件
    │   └── bookmarks.ts                  # /api/bookmarks 书签 REST 路由插件
    ├── app.ts                            # buildBookmarkApp() 工厂函数与统一错误映射
    ├── app.test.ts                       # app.inject() + 真实 TCP 端口集成测试套件
    └── index.ts                          # 进程入口（Fail-Fast 校验 + Fastify 启动 + 优雅停机）
```

---

## 2. 本地校验与启动命令

在仓库根目录执行：

```powershell
# 1. TypeScript 严格模式类型检查
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 2. 运行 Vitest 自动化测试（含环境变量单测、app.inject() 与真实端口集成测试）
pnpm --filter @ts-expert/p3-bookmark-api-service run test

# 3. 启动本地 Fastify 5 服务器（默认 http://127.0.0.1:3000，按 Ctrl+C 优雅停机）
pnpm --filter @ts-expert/p3-bookmark-api-service run start
```

---

## 3. 启动本地 PostgreSQL 16 容器（Docker Compose）

在 `projects/p3-bookmark-api-service` 目录下执行（需本机已安装并启动 Docker Desktop）：

```powershell
# 后台启动 PostgreSQL 16 容器
docker compose up -d

# 查看容器运行状态与 healthcheck（等待状态变为 healthy）
docker compose ps

# 停止容器（保留持久化命名卷 p3_postgres_data 中的数据）
docker compose down
```
