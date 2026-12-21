# 最小化独立 Demo：`L38-D02` — `storageState` 鉴权复用、全栈双重断言与失败 Trace 黑匣子实验室

- **关联课程**：[L38 - 自动化测试金字塔与 Playwright 全栈 E2E 实战](../../lessons/phase-06-quality-ops-and-ai-engineering/L38-test-pyramid-and-playwright-e2e/02-lesson.md)
- **包名**：`@ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab`
- **单一教学目标**：使用 Node.js 内置 `node:http` 启动零端口冲突的本地微型全栈服务，实战演示一次 `Auth Setup` 生成 `storageState` 后跨多步免重复登录、提交工单时接口 `201` + 页面 DOM 双重断言、跨租户越权 `403` 拦截与 Trace 事件黑匣子回放。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run typecheck

# 2. 运行本 Demo 配套的 3 条全栈自动化测试
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run test

# 3. 运行本 Demo 查看控制台全栈闭环输出
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：Auth Setup 生成 storageState，后续 2 个隔离上下文零重复登录复用 ===
storageState 已生成：cookie=session=sess-acme-001 | 登录接口累计调用=1 次

=== 实验 2：复用登录态提交工单 + 接口 201 与页面 DOM 双重断言 ===
接口状态码=201 | DOM 渲染断言=true | 登录接口仍仅调用=1 次

=== 实验 3：跨租户越权访问拦截（403）与 Trace 黑匣子事件回放 ===
跨租户写入响应：HTTP 403 (CROSS_TENANT_FORBIDDEN)
Trace 事件回放： [{"step":"提交工单表单","method":"POST","path":"/api/tasks","status":201,"note":"created=TF-1001"},{"step":"跨租户越权探测","method":"POST","path":"/api/tasks","status":403,"note":"CROSS_TENANT_FORBIDDEN"}]
```

---

## 3. 代码结构说明

- `src/index.ts`：启动监听 `127.0.0.1:0` 随机空闲端口的本地全栈服务（提供 `POST /api/login`、`POST /api/tasks`、`GET /workbench`），并在 `finally` 中自动关闭，零外部依赖、零端口冲突。
- `src/index.test.ts`：3 条 Vitest 全栈测试，验证 `storageState` 零重复登录、无 Cookie 触发 `401` 以及跨租户写入触发 `403 CROSS_TENANT_FORBIDDEN`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手制造一次“忘带登录态”和一次“后端漏校验跨租户”，体验 Trace 黑匣子与安全回归测试的价值。

### 实验 1：忘记注入 `storageState` Cookie
1. **改动位置**：打开 `src/index.ts` 第 `108` 行与第 `118` 行
2. **临时修改**：将 `cookie: storageState.cookieHeader` 临时改为空字符串 `cookie: ""`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run start`
4. **预期观察到的报错关键词**：
   ```text
   接口状态码=401 | DOM 渲染断言=false | 登录接口仍仅调用=1 次
   跨租户写入响应：HTTP 401 (UNAUTHENTICATED)
   Trace 事件回放： [{"step":"提交工单表单","method":"POST","path":"/api/tasks","status":401,"note":"created=undefined"},{"step":"跨租户越权探测","method":"POST","path":"/api/tasks","status":401,"note":"UNAUTHENTICATED"}]
   ```
5. **背后原理**：未挂载 `storageState` 时，虽然页面请求发出了，但服务端直接返回 `401`，借助 Trace 事件流能一眼定位是鉴权态缺失而不是表单渲染 Bug。
6. **还原代码**：改回 `cookie: storageState.cookieHeader`，再次运行 `start` 确认恢复 `201` 与 `403`。

### 实验 2：故意注释后端跨租户隔离校验
1. **改动位置**：打开 `src/index.ts` 第 `61`–`64` 行
2. **临时修改**：将 `if (targetTenantId !== session.tenantId)` 整段校验注释掉
3. **执行命令**：`pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L38-D02 storageState 鉴权复用与全栈 E2E 闭环 > 已登录 acme-eng 租户试图向 beta-labs 写入工单时被 403 严格拦截
   AssertionError: expected 201 to be 403 // Object.is equality
   ```
5. **背后原理**：哪怕前端界面隐藏了切换其他公司的入口，一旦后端漏掉跨租户校验，攻击者直接发包就会写入成功（返回 `201`）；负向安全 E2E 用例能在上线前当场亮红灯阻断 P0 泄密事故。
6. **还原代码**：取消注释，再次运行 `test` 确认 3 条测试恢复全绿。
