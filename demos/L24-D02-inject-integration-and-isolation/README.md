# 最小化独立 Demo：`L24-D02` — `fastify.inject()` 零端口集成测试与测试数据隔离实验室

- **关联课程**：[L24 - OpenAPI 契约文档与后端集成测试闭环（P3 验收）](../../lessons/phase-03-backend-foundations/L24-openapi-and-integration-testing/02-lesson.md)
- **包名**：`@ts-expert/demo-l24-d02-inject-integration-and-isolation`
- **单一教学目标**：剥离外部数据库与网络端口占用，证明 `fastify.inject()` 完整穿过真实 Fastify 管道，并通过正反对照揭露“共享全局测试实例导致串味（Flaky Test）”的根因与隔离修复法。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run typecheck

# 2. 运行演示脚本查看共享状态污染 vs 独立工厂隔离对比
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run start

# 3. 运行 Vitest 零端口自动化集成测试
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run test
```

---

## 2. 预期输出

运行 `start` 时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：fastify.inject() 零端口直通完整管道（无需 listen） ===
传入空白标题的状态码: 400 响应: {"code":"VALIDATION_ERROR","message":"任务标题不能为空"}

=== 实验 2：反例 — 共享全局 app 导致用例 2 被用例 1 的脏数据污染 ===
用例 2 期望 total = 0，实际读到 total = 1 → 结论: FAIL（发生测试串味污染！）

=== 实验 3：正例 — 每个用例独立工厂实例 + close() 清理，顺序无关 ===
用例 2 期望 total = 0，实际读到 total = 0 → 结论: PASS（100% 隔离干净）
```

运行 `test` 时，3 条隔离测试全部毫秒级通过：

```text
 ✓ src/index.test.ts (3 tests)
 Test Files  1 passed (1)
      Tests  3 passed (3)
```

---

## 3. 代码结构说明

- `src/app.ts`（43 行）：极简 `createTaskApp()` 工厂函数，每次调用都分配独立 Fastify 实例与独立内存数组，挂载 `POST /tasks`、`GET /tasks` 与 Zod 全局错误处理器。
- `src/index.ts`（59 行）：依次演练 `fastify.inject()` 校验拦截、共享全局 `sharedApp` 串味翻车与独立实例隔离正例。
- `src/index.test.ts`（48 行）：使用 `beforeEach` 新建实例 + `afterEach` 调用 `app.close()` 的标准 Vitest 集成测试套件。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手破坏一次测试隔离，看看共享状态如何在一秒内把原本正确的用例变成 Flaky Test。

### 实验 1：把 `beforeEach` 改成共享单个 `app`，亲眼复现测试串味失败
1. **改动位置**：打开 `src/index.test.ts` 第 6–15 行
2. **临时修改**：将 `let app` + `beforeEach` + `afterEach` 替换为顶层共享的 `const app: FastifyInstance = createTaskApp();`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L24-D02: fastify.inject() 零端口集成测试与隔离 > 用例 2：GET /tasks 在独立隔离环境下初始总数为 0（不受用例 1 影响）
   AssertionError: expected { Object (items, total) } to deeply equal { items: [], total: +0 }
   -   "items": [],
   -   "total": 0,
   +   "items": [
   +     {
   +       "id": 1,
   +       "title": "编写 OpenAPI 契约测试",
   +     },
   +   ],
   +   "total": 1,
   ```
5. **背后原理**：共享同一个 `app` 时，用例 1 写入的内存数据残留在闭包数组里，污染了后面所有用例的初始条件。只要用例顺序一调换或单独跑某条用例，测试结果就会时好时坏（Flaky Test）。
6. **还原代码**：改回 `beforeEach(() => { app = createTaskApp(); })` 与 `afterEach(async () => { await app.close(); })`，重跑 `test` 确认恢复 3/3 全绿。

### 实验 2：向 `fastify.inject()` 传入合法标题，验证其真实走完业务与序列化管道
1. **改动位置**：打开 `src/index.ts` 第 11–15 行（修改第 14 行）
2. **临时修改**：把 `payload: { title: "   " }` 改为 `payload: { title: "通过安检的任务" }`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run start`
4. **预期观察到的输出关键词**：
   ```text
   传入空白标题的状态码: 201 响应: {"id":1,"title":"通过安检的任务"}
   ```
5. **背后原理**：`fastify.inject()` 并非“跳步假测试”——它不绑定真实端口，却 100% 穿过 Fastify 的路由匹配、JSON 解析、Zod 校验、业务处理、状态码设置与全局错误处理。
6. **还原代码**：改回 `payload: { title: "   " }`，重新运行 `typecheck`、`start`、`test` 确认全绿。
