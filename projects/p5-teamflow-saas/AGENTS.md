# AGENTS.md — TeamFlow SaaS (`p5-teamflow-saas`) 架构边界与 AI 协作宪法

> 本文件是 `projects/p5-teamflow-saas` 的项目级工程规范，适用于所有人类工程师与 AI 编码助手。任何新增功能或重构均须先遵守以下硬性边界。

## 1. Monorepo 分层与单向依赖拓扑（DAG）

```text
apps/web  (@ts-expert/p5-web)  ──┐
                                  ├──▶  packages/shared-contracts (@ts-expert/p5-shared-contracts)
apps/api  (@ts-expert/p5-api)  ──┘
```

1. **只允许单向向下依赖**：`apps/*` 可通过 `"workspace:*"` 依赖 `packages/*`；严禁 `packages/*` 反向依赖 `apps/*`。
2. **禁止应用层平级直连**：严禁 `apps/web` 直接依赖或导入 `apps/api` 的任何代码，反之亦然。
3. **禁止跨包相对路径翻墙**：严禁使用 `../../packages/...` 或 `../../apps/...` 绕过 `package.json` 的 `exports` 白名单导入文件。
4. **严防共享契约包环境污染**：`packages/shared-contracts` 只能包含纯 TypeScript 类型、Zod Schema、常量与纯校验函数；严禁引入 `node:*` 内置模块、React/DOM API、NestJS、Fastify 或 Prisma 客户端。

## 2. 依赖声明与类型安全红线

1. **杜绝幽灵依赖**：任何子包在 `src/` 中直接导入的第三方或工作区包，必须显式声明在该子包自身的 `package.json` 中。
2. **严格类型与零随意 `any`**：所有子包必须继承根 `tsconfig.base.json`，严禁使用 `: any`、`as any` 或 `@ts-ignore`。
3. **契约单一真相源（SSOT）**：所有前后端共享的 DTO、枚举、错误码必须定义在 `@ts-expert/p5-shared-contracts` 中，前端与后端禁止私自手抄重复接口类型。

## 3. 多租户数据隔离与 AI Code Review 安全红线（L34 新增）

1. **严禁信任客户端 `workspaceSlug`/`tenantId`**：所有业务写操作必须核对客户端入参与 `AsyncLocalStorage` 可信租户上下文一致，严禁直接按请求体里的工作区标识入库或查库。
2. **严禁使用模块全局变量保存当前租户**：必须通过 `runWithTenantContext()` + `requireTenantContext()`（Fail-Closed）透传租户上下文；跨异步队列/进程边界必须显式传递租户标识并在消费者入口重新 `runWithTenantContext()`。
3. **严禁裸 `findUnique` 绕过租户过滤**：所有多租户模型读写必须经过 `TenantScopedTaskRepository` 或 Prisma Client Extension（`$extends`）强制注入 `workspaceSlug`，并对跨租户资源读取统一返回隐蔽式 `404`。
4. **租户内角色变更不变量**：工作区至少必须保留 1 位 `owner`，严禁跳过最后一位 `owner` 保护或省略 `WorkspaceMembership` 归属校验。

## 4. API 契约演进与 OpenAPI SDK 同步红线（L35 新增）

1. **禁止手改生成产物**：`apps/web/src/sdk/generated-api-types.ts` 视作 OpenAPI 3.1 Codegen 生成产物，任何接口变更必须先修改 `packages/shared-contracts` 中的 OpenAPI 契约并同步更新指纹，严禁直接手改生成文件凑编译通过。
2. **禁止裸 `fetch` + `as Dto`**：前端调用业务接口必须经由 `createTeamflowApiClient`，严禁手写硬编码 URL 路径或使用 `as TaskDto` 跳过 Zod 运行时响应校验。
3. **强制向后兼容演进**：在 `/api/v1` 大版本内，严禁一步删除或重命名响应字段、严禁给已有接口新增必填入参；字段更名或废弃必须走 **Expand-Contract** 并存周期，并在弃用响应中输出 `Deprecation` 与 `Sunset` 响应头。
4. **错误提示多语言与向前兼容**：后端仅返回稳定机器错误码，前端必须通过 `ERROR_I18N_CATALOG` / `formatLocalizedProblem` 映射友好文案，并对未来未知错误码保留安全兜底。

## 5. 并发冲突、幂等性与 SSE 实时协同红线（L36 新增）

1. **关键写接口强制支持 `Idempotency-Key`**：幂等键存储必须绑定 `(workspaceSlug, method, path, key)` 租户作用域、校验请求载荷指纹（同键异参返回 `422`）、拦截在途并发（返回 `409`）并配置有限 TTL（严禁无 TTL 无限增长内存 `Map`）。
2. **状态变更支持乐观锁防丢失更新**：`POST /api/v1/tasks/{taskId}/transitions` 支持 `If-Match` / 可选 `expectedVersion` 校验，版本过期必须返回 `409 TEAMFLOW_VERSION_CONFLICT` 引导前端刷新重试，严禁静默覆盖。
3. **SSE 实时推送严守租户隔离与协议规范**：`GET /api/v1/events/tasks` 必须先经成员资格校验并按 `workspaceSlug` 独立分发与补发历史帧；每条事件必须携带递增 `id:` 并以 `\n\n` 结束，支持 `Last-Event-ID` 断线补发与心跳保活，严禁全局广播跨租户泄密。
4. **前端看板事件合并必须版本幂等**：前端消费 SSE 事件时必须比较 `incoming.version > local.version`，避免乱序或重连重放导致看板状态倒退。

## 6. 前端工作台权限路由、状态切分与渲染性能红线（L37 新增）

1. **前端权限是体验层，后端鉴权是安全底线**：工作台必须基于共享 `WORKSPACE_ROLE_PERMISSIONS` 实施路由级守卫（无权显式返回 `403` 提示页，禁止静默白屏）与按钮级裁剪，但严禁因为前端藏了按钮就省略后端权限校验。
2. **四类状态清晰切分与 URL 真相源**：筛选条件、视图切换与详情抽屉深链接（`?taskId=`）必须以 `URLSearchParams` 为唯一真相源，严禁在本地 `useState` 抄存副本再写 `useEffect` 双向同步；解析 URL 参数必须做白名单校验与安全回退，严禁裸写 `as TaskStatus`。
3. **万级数据强制虚拟列表与状态下沉**：面对千级以上列表必须走 `computeVirtualWindow` 固定行高窗口化渲染（保持总高度守恒与 O(1) 可视节点数）；高频局部草稿（如搜索输入框未提交字符）必须状态下沉，严禁放进顶层大 Store 引爆整树重渲染。
4. **首屏体积预算与按需代码分割**：管理类低频路由（如权限配置页）必须配置为懒加载分包，确保首屏同步包体不超过 `250 KB` 预算红线。

## 7. 提交前强制自动化门禁

每次改动（含 AI 协助生成的代码）必须依次执行并通过：

```powershell
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```

> **AI 红灯禁令**：严禁为凑通过而放宽 `scripts/check-boundaries.mjs` 规则、删除测试断言或关闭严格 TS 选项。
