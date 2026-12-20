# 最小化独立 Demo：`L32-D02` — Monorepo 依赖拓扑与边界门禁实验室

- **关联课程**：[L32 - pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包](../../lessons/phase-05-fullstack-monorepo/L32-pnpm-monorepo-and-shared-contracts/02-lesson.md)
- **包名**：`@ts-expert/demo-l32-d02-workspace-topology-guard`
- **单一教学目标**：用零依赖纯 TypeScript 实现 Kahn 拓扑排序与架构边界门禁，直观演示健康 DAG 构建顺序、包级循环依赖检测、层级反向依赖与幽灵依赖拦截。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run typecheck

# 2. 运行单元测试（3 条自动化断言）
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run test

# 3. 运行本 Demo 查看拓扑分析输出
pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===
门禁通过: true
拓扑构建顺序: @teamflow/shared-contracts -> @teamflow/api -> @teamflow/web

=== 实验 2：包级循环依赖检测（Cycle Detection）===
门禁通过: false
违规记录: [循环依赖] 检测到无法拓扑排序的成环包集合: @teamflow/pkg-a <-> @teamflow/pkg-b

=== 实验 3：层级越界与幽灵依赖（Phantom Dependency）拦截 ===
门禁通过: false
 - [幽灵依赖] @teamflow/api 导入了未在 dependencies 声明的 "zod"
 - [平级直连] 应用包 @teamflow/web 禁止直接依赖另一应用包 @teamflow/api
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `analyzeWorkspaceTopology`（层级方向校验、幽灵依赖校验、Kahn 拓扑排序与环检测）及 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化测试。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手制造一次“共享包反向依赖应用包”，观察拓扑门禁如何同时抓出层级违规与循环依赖。

### 实验 1：让共享契约包反向依赖后端应用包
1. **改动位置**：打开 `src/index.ts` 第 `79` 行（`HEALTHY_WORKSPACE` 第 1 个元素）
2. **临时修改**：将
   `{ name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod"], actualImports: ["zod"] },`
   改为
   `{ name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod", "@teamflow/api"], actualImports: ["zod"] },`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l32-d02-workspace-topology-guard run start`
4. **预期观察到的报错关键词**：
   ```text
   === 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===
   门禁通过: false
   拓扑构建顺序: 
   违规记录: [层级反向] 共享包 @teamflow/shared-contracts 禁止反向依赖应用包 @teamflow/api | [循环依赖] 检测到无法拓扑排序的成环包集合: @teamflow/api <-> @teamflow/shared-contracts <-> @teamflow/web
   ```
5. **背后原理**：`@teamflow/api` 已经依赖了 `@teamflow/shared-contracts`，一旦共享包反向依赖 `@teamflow/api`，二者立刻形成死环（`@teamflow/web` 也被连带卡住无法入队），Kahn 拓扑排序队列为空、构建顺序直接坍塌。
6. **还原代码**：改回 `dependencies: ["zod"]`，再次运行 `start` 与 `test` 确认恢复全绿。
