# TeamFlow SaaS (`projects/p5-teamflow-saas`)

> Phase 5（L32–L37）旗舰实战项目：**多租户研发协作与工单流转全栈 SaaS 平台**（已正式结项验收 `ACCEPTED`）。

---

## 1. 最终 Monorepo 架构全景（L32–L37 全链路闭环）

```text
projects/p5-teamflow-saas/
├── AGENTS.md                            # 项目级 AI 架构边界与工程宪法（含 6 大领域红线）
├── package.json                         # 根协调包：边界门禁 + 三包校验 + 全栈验收套件
├── tsconfig.json                        # 继承根 tsconfig.base.json，校验 tests/ 全栈验收
├── scripts/
│   └── check-boundaries.mjs             # 自动化 Monorepo 依赖拓扑与边界守卫（Kahn 环检测）
├── packages/
│   └── shared-contracts/                # @ts-expert/p5-shared-contracts（纯 TS + Zod 单一真相源）
│       └── src/
│           ├── task-contract.ts         # 6 态 FSM 转移表、TaskDto、ETag/If-Match 工具
│           ├── workspace-contract.ts    # 多租户 4 级角色与细粒度权限矩阵
│           ├── error-codes.ts           # RFC 7807 稳定机器错误码枚举
│           ├── error-i18n.ts            # zh-CN / en-US 穷尽多语言错误目录与向前兼容兜底
│           ├── api-contract.ts          # OpenAPI 3.1 生成器、FNV-1a 指纹与向后兼容比对器
│           └── realtime-contract.ts     # 标准 text/event-stream SSE 协议帧编解码器
├── apps/
│   ├── api/                             # @ts-expert/p5-api（企业级多租户后端）
│   │   └── src/
│   │       ├── domain/                  # 轻量 DDD：TaskEntity 充血实体 + BlockedReason 值对象
│   │       ├── tenant/                  # AsyncLocalStorage Fail-Closed 租户上下文 + 成员管理 + RLS 模板
│   │       ├── concurrency/             # 租户作用域 IdempotencyStore（载荷指纹 + 在途 409 + TTL）
│   │       ├── realtime/                # 多租户隔离 TaskSseBroker（环形缓冲 + Last-Event-ID）
│   │       ├── openapi/                 # TeamflowHttpRouter（OpenAPI 3.1 + 幂等 + 乐观锁 + SSE）
│   │       └── task-catalog.service.ts  # 应用服务：编排实体、租户仓储、乐观锁与 SSE 广播
│   └── web/                             # @ts-expert/p5-web（中大型企业前端工作台架构）
│       └── src/
│           ├── sdk/                     # OpenAPI 派生强类型 SDK + 契约漂移自检
│           ├── realtime/                # TaskBoardRealtimeSync（版本幂等合并 + 指数退避 + 409 横幅）
│           ├── workbench/               # 权限路由守卫 + URLSearchParams 真相源 + 虚拟列表 + 四大视图
│           └── task-view-model.ts       # 穷尽中文标签表与卡片/工作区视图模型
└── tests/
    └── p5-fullstack-acceptance.test.ts  # P5 正式结项端到端全栈验收套件
```

---

## 2. 依赖拓扑与架构红线

- **严格单向无环（DAG）**：
  - `@ts-expert/p5-api` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
  - `@ts-expert/p5-web` → `@ts-expert/p5-shared-contracts`（`workspace:*`）
- 严禁反向依赖、应用层平级直连（`web <-> api`）、跨包相对路径翻墙、幽灵依赖与契约包环境污染。
- 全部红线均由 `scripts/check-boundaries.mjs` 自动化静态拦截。

---

## 3. 一键结项验收命令

在仓库根目录执行：

```powershell
# 运行架构边界门禁 + 三包 typecheck + 三包单测 + 全栈端到端结项验收套件
pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5
```
