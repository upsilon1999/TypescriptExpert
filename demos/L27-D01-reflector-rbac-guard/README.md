# 最小化独立 Demo：`L27-D01` — 基于 `Reflector` 的 RBAC 权限守卫与默认拒绝实验

- **关联课程**：[L27 - 企业级权限模型（RBAC/ABAC）与全链路审计日志](../../lessons/phase-04-enterprise-nestjs/L27-rbac-abac-and-audit-logging/02-lesson.md)
- **包名**：`@ts-expert/demo-l27-d01-reflector-rbac-guard`
- **单一教学目标**：剥离数据库与复杂业务，基于真实 `@nestjs/core` + `FastifyAdapter` 演练 `SetMetadata`、`Reflector.getAllAndOverride()`、双全局 `APP_GUARD` 执行顺序与 **Deny-by-Default（默认拒绝）** 防线。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run typecheck

# 2. 运行 Vitest 自动化测试
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== L27-D01: Reflector RBAC 守卫与默认拒绝实验 ===
1. @Public() 放行 (/docs/ping)                -> HTTP 200
2. 匿名访问受保护路由 (/docs)                 -> HTTP 401 (AuthGuard 拦截)
3. employee 继承类级 doc:read (/docs)         -> HTTP 200
4. employee 撞方法级 doc:approve (/approve)   -> HTTP 403 (方法覆写类)
5. manager 拥有 doc:approve (/approve)        -> HTTP 200
6. 漏贴装饰器的敏感路由 (/secret)             -> HTTP 403 (Deny-by-Default)
```

---

## 3. 代码结构说明

- `src/index.ts`：定义 `ROLE_PERMISSIONS` 角色权限表、`@Public()` 与 `@RequirePermissions()` 元数据装饰器、`DemoAuthGuard`（401 身份识别）与 `DemoPermissionsGuard`（403 默认拒绝授权），并通过 `app.inject()` 实测 6 种访问场景。
- `src/index.test.ts`：3 条 Vitest 自动化测试，覆盖 `@Public()` / 匿名 401、方法覆写类级权限、以及漏贴装饰器默认拒绝 403。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，开启 `experimentalDecorators` 与 `emitDecoratorMetadata`。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察测试红灯，才能真正记住 `Reflector` 查找顺序与默认拒绝原则为什么是企业安全铁律。

### 实验 1：反转 `Reflector.getAllAndOverride` 的查找优先级
1. **改动位置**：打开 `src/index.ts` 第 `75` 行（`getAllAndOverride` 调用的第 `73–76` 行）
2. **临时修改**：将 `[context.getHandler(), context.getClass()]` 改为 `[context.getClass(), context.getHandler()]`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D01: Reflector RBAC 守卫与默认拒绝 > 方法级 @RequirePermissions 覆盖类级权限：employee 可读不可批，manager 可批
   AssertionError: expected 200 to be 403 // Object.is equality
   - Expected: 403
   + Received: 200
   ```
5. **背后原理**：`getAllAndOverride` 谁排在数组前面就优先取谁。把 `getClass()` 放在前面后，类上的宽松权限 `doc:read` 吞掉了方法上的严格权限 `doc:approve`，导致普通员工越权审批成功。
6. **还原代码**：改回 `[context.getHandler(), context.getClass()]`，再次运行 `test` 确认 3 条全绿。

### 实验 2：把默认拒绝（Deny-by-Default）改成默认放行
1. **改动位置**：打开 `src/index.ts` 第 `79` 行（`if (!required || required.length === 0)` 的第 `78–80` 行）
2. **临时修改**：将 `throw new ForbiddenException("默认拒绝：该接口未声明 @RequirePermissions() 或 @Public()");` 临时改为 `return true;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l27-d01-reflector-rbac-guard run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L27-D01: Reflector RBAC 守卫与默认拒绝 > Deny-by-Default 生效：遗漏权限装饰器的敏感路由默认返回 403 拒绝访问
   AssertionError: expected 200 to be 403 // Object.is equality
   - Expected: 403
   + Received: 200
   ```
5. **背后原理**：一旦改成默认放行，任何开发同学忘记贴 `@RequirePermissions()` 的敏感接口（如 `/secret`）都会直接对所有已登录用户敞开大门。默认拒绝能在漏配时第一时间安全拦截。
6. **还原代码**：恢复 `throw new ForbiddenException(...)`，重跑 `test` 确认恢复全绿。
