# 最小化独立 Demo：`L34-D01` — 租户上下文（`AsyncLocalStorage`）与 Fail-Closed 强制隔离

- **关联课程**：[L34 - 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故](../../lessons/phase-05-fullstack-monorepo/L34-multi-tenant-saas-isolation/02-lesson.md)
- **包名**：`@ts-expert/demo-l34-d01-tenant-context-and-forced-isolation`
- **单一教学目标**：剥离 HTTP 框架与数据库驱动噪音，只用 `node:async_hooks` 与内存仓储对比“模块全局变量并发串租户”与“`AsyncLocalStorage` + Fail-Closed 强制隔离 + 隐蔽 404”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run typecheck

# 2. 运行本 Demo 单元测试
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1（反例）：模块全局变量在并发 await 下导致跨公司串数据 ===
请求 A (acme) 实际读到的租户: beta（严重串味！）
请求 B (beta) 实际读到的租户: beta

=== 实验 2（正例）：AsyncLocalStorage 并发租户上下文零串味 ===
请求 A (acme) 读到工单: TF-0001 -> Acme 核心结算重构
请求 B (beta) 读到工单: TF-0002 -> Beta 机密新品发布

=== 实验 3（正例）：Fail-Closed 强制隔离（跨租户隐蔽 404 + 无上下文熔断）===
acme 尝试按 ID 偷看 beta 工单 TF-0002 -> undefined（隐蔽 404）
无租户上下文直接查询 -> 已拦截: 拒绝执行 TaskStore.listAll：缺少可信租户上下文（Fail-Closed 熔断）
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组对照实验——模块全局变量并发串味反例、`AsyncLocalStorage` 异步隔离正例、以及强制校验租户归属与无上下文抛错熔断的 `TenantScopedTaskStore`。
- `src/index.test.ts`：3 条确定性 Vitest 单元测试，锁定并发零串味、跨租户隐蔽 404 与 Fail-Closed 熔断行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 与强制隔离仓储究竟在保护什么。

### 实验 1：故意删掉 `findById` 中的租户归属比对
1. **改动位置**：打开 `src/index.ts` 第 `68` 行
2. **临时修改**：将 `if (record === undefined || record.tenantId !== tenant.tenantId) {` 改为 `if (record === undefined) {`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected { id: 'TF-0002', …(2) } to be undefined

   - Expected:
   undefined

   + Received:
   {
     "id": "TF-0002",
     "tenantId": "beta",
     "title": "Beta 机密新品发布",
   }
   ```
5. **背后原理**：按主键 ID 直接查找记录而不核对当前租户，是 SaaS 平台最常见的 BOLA/跨租户泄密根因。将租户过滤收口到唯一仓储方法并配合跨租户自动化单测，可一劳永逸杜绝漏写 `where`。
6. **还原代码**：改回原样，再次运行 `test` 确认恢复 3/3 全绿。

### 实验 2：故意注释掉 `requireTenantContext` 的空上下文熔断守卫
1. **改动位置**：打开 `src/index.ts` 第 `44–46` 行
2. **临时修改**：将 `if (ctx === undefined) { throw new TenantContextMissingError(operation); }` 临时注释掉
3. **执行命令**：`pnpm --filter @ts-expert/demo-l34-d01-tenant-context-and-forced-isolation run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(42,38): error TS6133: 'operation' is declared but its value is never read.
   src/index.ts(47,3): error TS2322: Type 'TenantContext | undefined' is not assignable to type 'TenantContext'.
     Type 'undefined' is not assignable to type 'TenantContext'.
   ```
5. **背后原理**：`AsyncLocalStorage.getStore()` 在严格模式下返回 `TenantContext | undefined`。只要函数签名承诺返回非空 `TenantContext`，TypeScript 编译期就会倒逼你必须处理 `undefined` 分支（Fail-Closed 抛错），杜绝“无租户上下文继续裸查全库”的隐患。
6. **还原代码**：取消注释恢复原样，再次运行 `typecheck` 确认恢复无报错。
