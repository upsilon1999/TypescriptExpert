# TeamFlow SaaS (`projects/p5-teamflow-saas`)

> Phase 5（L32–L37）旗舰实战项目：**多租户研发协作与工单流转全栈 SaaS 平台**。

## 1. 当前 Monorepo 结构（L32 骨架）

```text
projects/p5-teamflow-saas/
├── AGENTS.md                        # 项目级 AI 架构边界与工程宪法
├── package.json                     # 根项目协调与边界门禁脚本
├── tsconfig.json                    # 继承仓库根 tsconfig.base.json
├── scripts/
│   └── check-boundaries.mjs         # 自动化 Monorepo 依赖拓扑与边界守卫
├── packages/
│   └── shared-contracts/            # @ts-expert/p5-shared-contracts（前后端共享 Zod 契约包）
└── apps/
    ├── api/                         # @ts-expert/p5-api（后端契约消费与服务骨架）
    └── web/                         # @ts-expert/p5-web（前端契约消费与视图模型骨架）
```

## 2. 依赖拓扑（单向无环图 DAG）

- `@ts-expert/p5-api` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
- `@ts-expert/p5-web` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
- 严禁反向依赖、应用间直连、跨包相对路径导入与环境污染。

## 3. 本地校验命令

在仓库根目录执行：

```powershell
# 1. 运行架构边界与依赖拓扑门禁
pnpm --filter @ts-expert/p5-teamflow-saas run check:boundaries

# 2. 分别校验共享契约包、后端与前端
pnpm --filter @ts-expert/p5-shared-contracts run typecheck
pnpm --filter @ts-expert/p5-shared-contracts run test
pnpm --filter @ts-expert/p5-api run typecheck
pnpm --filter @ts-expert/p5-api run test
pnpm --filter @ts-expert/p5-web run typecheck
pnpm --filter @ts-expert/p5-web run test
```
