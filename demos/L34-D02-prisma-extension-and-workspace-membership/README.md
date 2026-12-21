# 最小化独立 Demo：`L34-D02` — Prisma Extension 租户拦截与多工作区成员策略

- **关联课程**：[L34 - 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故](../../lessons/phase-05-fullstack-monorepo/L34-multi-tenant-saas-isolation/02-lesson.md)
- **包名**：`@ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership`
- **单一教学目标**：零数据库依赖演示 Prisma Client Extension（`$extends`）如何自动覆写 `tenantId` 并阻断裸 `findUnique` 绕过，同时验证多工作区切换时的角色权限收紧与“最后一位 Owner 保护”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run typecheck

# 2. 运行本 Demo 单元测试
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Prisma Client Extension 风格拦截器自动注入 tenantId 与阻断裸 findUnique ===
改写后 where 条件: {"id":"TF-0002","tenantId":"acme"}（伪造 tenantId 已被覆盖）
裸 findUnique 拦截结果: 禁止在多租户模型 Task 上直接调用裸 findUnique，请改用 findFirst 或复合唯一键

=== 实验 2：同一用户跨工作区切换上下文，权限实时随工作区角色收紧 ===
u-alice 在 acme 角色=owner，允许归档=true
u-alice 在 beta 角色=viewer，允许归档=false

=== 实验 3：成员角色变更与“最后一位 Owner 保护”领域不变量 ===
降级最后一位 owner 拦截结果: 拒绝降级：工作区 "acme" 至少必须保留 1 位 owner
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `applyTenantExtension` 强类型拦截器（覆写伪造 `tenantId`、拦截裸 `findUnique`）以及 `WorkspaceMembershipDirectory`（多工作区成员切换与最后一位 `owner` 保护不变量）。
- `src/index.test.ts`：3 条确定性 Vitest 单元测试，覆盖查询改写、跨工作区角色实时切换与 `owner` 保护。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 ORM 拦截器为何必须阻断裸 `findUnique`。

### 实验 1：故意放行多租户模型上的裸 `findUnique`
1. **改动位置**：打开 `src/index.ts` 第 `26–30` 行
2. **临时修改**：将 `if (payload.operation === "findUnique") { throw new UnsafeTenantQueryError(...); }` 临时注释掉
3. **执行命令**：`pnpm --filter @ts-expert/demo-l34-d02-prisma-extension-and-workspace-membership run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected function to throw an error, but it didn't
   ```
5. **背后原理**：在 Prisma 中，`findUnique({ where: { id } })` 的查询条件只能包含唯一索引列，若直接往里拼非唯一列 `tenantId` 不仅会触发 Prisma 参数校验异常，一旦有人为图省事跳过拦截，就会留下“按主键直查跨租户数据”的致命后门。因此拦截器必须明确禁用裸 `findUnique`，统一改用 `findFirst` 或复合唯一键 `@@unique([workspaceSlug, id])`。
6. **还原代码**：取消注释恢复原样，再次运行 `test` 确认恢复 3/3 全绿。
