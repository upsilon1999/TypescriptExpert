# TeamFlow SaaS (`projects/p5-teamflow-saas`)

> Phase 5（L32–L37）旗舰实战项目：**多租户研发协作与工单流转全栈 SaaS 平台**。

## 1. 当前 Monorepo 结构（截至 L33）

```text
projects/p5-teamflow-saas/
├── AGENTS.md                        # 项目级 AI 架构边界与工程宪法
├── package.json                     # 根项目协调与边界门禁脚本
├── tsconfig.json                    # 继承仓库根 tsconfig.base.json
├── scripts/
│   └── check-boundaries.mjs         # 自动化 Monorepo 依赖拓扑与边界守卫
├── packages/
│   └── shared-contracts/            # @ts-expert/p5-shared-contracts（共享 Zod 契约 + 6 态 FSM 转移表）
└── apps/
    ├── api/                         # @ts-expert/p5-api（轻量 DDD 领域实体 TaskEntity + 应用服务）
    │   └── src/
    │       ├── domain/
    │       │   ├── task-domain-error.ts
    │       │   ├── task-entity.ts
    │       │   └── task-entity.test.ts
    │       ├── task-catalog.service.ts
    │       └── task-catalog.service.test.ts
    └── web/                         # @ts-expert/p5-web（共享契约与状态动作按钮派生视图模型）
```

## 2. 依赖拓扑与轻量 DDD 分层

- `@ts-expert/p5-api` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
- `@ts-expert/p5-web` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
- `apps/api/src/domain/` 保持零框架、零数据库依赖：`TaskEntity` 封装私有状态、`BlockedReason` 值对象、不变量保护与领域事件；`TaskCatalogService` 作为应用服务仅负责入参校验、实体编排与 RFC 7807 错误映射。
- 严禁反向依赖、应用间直连、跨包相对路径导入与环境污染。

## 3. 本地校验命令

在仓库根目录执行：

```powershell
# 一键运行架构边界门禁 + 三包 typecheck + 三包 Vitest 单元测试
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```
