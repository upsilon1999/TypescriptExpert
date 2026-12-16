# 实战项目 P3：书签与知识标签 REST API 服务 (`@ts-expert/p3-bookmark-api-service`)

> **所属阶段**：Phase 3（`L19`–`L24`）
> **当前演进阶段**：`L19` 初代骨架 — 原生 `node:http` 零框架书签 API 原型 + Docker Compose 本地 PostgreSQL 16 容器底座（后续 `L20` 将升级为 Fastify、`L21` 接入 Prisma + PostgreSQL、`L22` 补全 Zod 校验与游标分页、`L23` 接入 JWT 认证、`L24` 补全 OpenAPI 与集成测试验收）。

---

## 1. 目录结构（L19）

```text
projects/p3-bookmark-api-service/
├── package.json              # 包配置与 typecheck / test / start 脚本
├── tsconfig.json             # 继承根目录 tsconfig.base.json 全严格模式
├── docker-compose.yml        # PostgreSQL 16 Alpine 本地容器编排（含数据卷与健康检查）
├── .env.example              # 本地开发环境变量模板（不含真实生产密钥）
├── README.md                 # 本说明文档
└── src/
    ├── types/bookmark.ts     # 书签领域类型与基础运行期校验守卫（含 http/https 白名单）
    ├── http/body-parser.ts   # 带 64KB 上限与 Content-Type 核验的流式 JSON 读取器
    ├── http/response.ts      # 统一 UTF-8 JSON / 204 / 错误体响应助手
    ├── server.ts             # createBookmarkServer() 原生 node:http 路由与错误处理
    ├── server.test.ts        # Vitest 真实 HTTP 协议自动化测试套件
    └── index.ts              # 进程入口（环境变量端口校验 + SIGINT/SIGTERM 优雅停机）
```

---

## 2. 本地校验与启动命令

在仓库根目录执行：

```powershell
# 1. TypeScript 严格模式类型检查
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 2. 运行 Vitest 真实 HTTP 协议自动化测试（自动分配空闲端口，零端口冲突）
pnpm --filter @ts-expert/p3-bookmark-api-service run test

# 3. 启动本地原生 node:http 服务器（默认 http://127.0.0.1:3000，按 Ctrl+C 优雅停机）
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

---

## 4. L19 原生 HTTP 初代接口契约

| 方法 | 路径 | 说明 | 成功状态码 | 典型错误码 |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/health` | 服务健康检查 | `200` | `405` |
| `GET` | `/api/bookmarks` | 获取书签列表（支持 `?tag=标签名` 精确筛选） | `200` | `405` |
| `POST` | `/api/bookmarks` | 创建一条新书签（需 `Content-Type: application/json`） | `201`（含 `Location` 头） | `400` / `413` / `415` |
| `GET` | `/api/bookmarks/:id` | 按 ID 查询单条书签 | `200` | `404` / `405` |
| `DELETE` | `/api/bookmarks/:id` | 按 ID 删除书签（幂等） | `204` | `404` / `405` |
