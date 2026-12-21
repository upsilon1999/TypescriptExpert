# 最小化独立 Demo：`L37-D01` — 权限路由守卫与 `URLSearchParams` 筛选真相源实验室

- **关联课程**：[L37 - 中大型前端工作台架构：权限路由、状态切分与渲染性能治理](../../lessons/phase-05-fullstack-monorepo/L37-enterprise-frontend-workbench/02-lesson.md)
- **包名**：`@ts-expert/demo-l37-d01-permission-routes-and-url-state`
- **单一教学目标**：零浏览器与外部框架依赖，一屏演示“角色权限矩阵驱动的路由级守卫 + 按钮级裁剪 vs 后端独立兜底”以及“`URLSearchParams` 作为筛选与详情抽屉深链接唯一真相源及恶意篡改参数白名单回退”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run typecheck

# 2. 运行 Vitest 自动化单元测试
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run test

# 3. 运行本 Demo 查看三组实验对照输出
pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：路由级权限守卫（同一路由，不同角色） ===
  [viewer] -> 403 角色 viewer 缺少 member:manage_role 权限，禁止进入 permissions
  [member] -> 403 角色 member 缺少 member:manage_role 权限，禁止进入 permissions
  [admin ] -> 403 角色 admin 缺少 member:manage_role 权限，禁止进入 permissions
  [owner ] -> 200 放行 (permissions)

=== 实验 2：按钮级权限裁剪 vs 后端独立兜底 ===
  [viewer] 可见按钮: (仅只读查看)
  [member] 可见按钮: 新建工单
  [owner ] 可见按钮: 新建工单 / 归档工单 / 成员权限配置
  [绕过UI直调] member 直接 curl 改角色 -> { status: 403, message: '后端硬拦截：403 权限不足（即使绕过前端按钮也无法越权）' }

=== 实验 3：URLSearchParams 筛选/抽屉深链接与恶意参数安全回退 ===
  正常深链解析: {"view":"list","status":"blocked","q":"支付","taskId":"TF-0042"}
  回写规范化 URL: ?view=list&status=blocked&q=%E6%94%AF%E4%BB%98&taskId=TF-0042
  恶意篡改 URL 解析（安全回退）: {"view":"board","status":"all","q":"超时","taskId":null}
  回写净化后 URL: ?q=%E8%B6%85%E6%97%B6
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `ROLE_PERMISSIONS` 穷尽权限矩阵、路由级守卫 `evaluateRouteGuard`、按钮级裁剪 `getVisibleToolbarActions`、后端硬拦截对照 `simulateBackendManageRole`，以及 `parseFilterFromSearchParams` / `serializeFilterToSearchParams` URL 真相源双向编解码器。
- `src/index.test.ts`：3 条 Vitest 单元测试，锁定权限路由、按钮/后端双重防线与恶意 URL 参数净化行为。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解编译期穷尽校验与运行时 URL 白名单究竟在保护什么。

### 实验 1：故意漏写 `viewer` 角色的权限映射
1. **改动位置**：打开 `src/index.ts` 第 `13` 行
2. **临时修改**：将 `viewer: ["task:read"],` 注释掉改为 `// viewer: ["task:read"],`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(9,14): error TS2741: Property 'viewer' is missing in type '{ owner: ...; admin: ...; member: ...; }' but required in type 'Readonly<Record<WorkspaceRole, readonly Permission[]>>'.
   ```
5. **背后原理**：`Record<WorkspaceRole, ...>` 在编译期强制穷尽所有角色；以后团队新增一个角色（如 `auditor`），前端权限矩阵与菜单不会漏配而静默崩溃。
6. **还原代码**：取消第 `13` 行注释，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：去掉 URL 筛选白名单，盲信 `as TaskStatusFilter`
1. **改动位置**：打开 `src/index.ts` 第 `88` 行
2. **临时修改**：将 `status: rawStatus !== null && VALID_STATUSES.has(rawStatus) ? (rawStatus as TaskStatusFilter) : "all",` 临时改为 `status: (rawStatus ?? "all") as TaskStatusFilter,`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l37-d01-permission-routes-and-url-state run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected { view: 'board', …(3) } to deeply equal { view: 'board', status: 'all', …(2) }
   -   "status": "all",
   +   "status": "HACKED",
   ```
5. **背后原理**：浏览器地址栏属于用户可任意篡改的外部不可信输入边界。`as TaskStatusFilter` 在运行时会被完全擦除，非法值 `"HACKED"` 会直接穿透进入状态与界面，导致筛选异常或文案查表为 `undefined`。
6. **还原代码**：改回原样，再次运行 `test` 确认全部 3 条测试恢复通过。
