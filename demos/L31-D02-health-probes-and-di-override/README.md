# 最小化独立 Demo：`L31-D02` — 双健康探针（`/health/live` vs `/health/ready`）与 NestJS `overrideProvider`

- **关联课程**：[L31 - 企业级可观测基础：Pino 结构化日志、健康探针与后端架构验收](../../lessons/phase-04-enterprise-nestjs/L31-observability-health-probes-and-p4-acceptance/02-lesson.md)
- **包名**：`@ts-expert/demo-l31-d02-health-probes-and-di-override`
- **单一教学目标**：用真实 `@nestjs/testing` + `FastifyAdapter` 演练 `/health/live`（存活探针）与 `/health/ready`（就绪探针）的语义边界，并用 `overrideProvider(DEPENDENCY_CHECKER).useValue(...)` 在零代码侵入下模拟数据库故障与优雅停机 `503`。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run typecheck

# 2. 运行本 Demo 自动化单元测试（3 条）
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run test

# 3. 运行本 Demo 查看控制台三场景输出
pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 场景 1：正常就绪态（/health/live 与 /health/ready 均返回 200） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 200 {"status":"ready","checks":{"database":"up","cache":"up"}}

=== 场景 2：优雅停机排空（live 保持 200，ready 立即切为 503 摘流） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 503 {"status":"draining","detail":"实例正在优雅停机排空，暂不接收新流量"}

=== 场景 3：overrideProvider 注入数据库宕机替身（live 仍为 200，ready 返 503） ===
  GET /health/live  -> 200 {"status":"alive"}
  GET /health/ready -> 503 {"status":"not_ready","checks":{"database":"down","cache":"up"}}
```

---

## 3. 代码结构说明

- `src/index.ts`：
  - `DEPENDENCY_CHECKER` Symbol Token 与 `DefaultDependencyChecker`：封装外部依赖（DB / Cache）连通性检测契约；
  - `ProbeStateService`：维护实例的优雅停机排空标志（`draining`）；
  - `HealthProbeController`：实现 `GET /health/live`（绝不依赖 DB/Cache，恒返 `200`）与 `GET /health/ready`（检查 `draining` 与外部依赖，异常抛 `503 ServiceUnavailableException`）；
  - `createProbeTestApp()`：基于 `Test.createTestingModule()` 与 `overrideProvider()` 组装测试应用。
- `src/index.test.ts`：3 条 Vitest 集成测试，验证正常就绪态、数据库故障 503 降级与停机排空 503 摘流。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，并启用 NestJS 装饰器元数据配置。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，验证 TypeScript 如何用 `satisfies` 锁死测试替身的接口契约。

### 实验 1：构造 `overrideProvider` 替身时故意漏写 `checkCache` 方法
1. **改动位置**：打开 `src/index.ts` 第 `130–133` 行
2. **临时修改**：删掉 `brokenDbChecker` 中的 `checkCache: async () => true,` 这一行
3. **执行命令**：
   ```powershell
   pnpm --filter @ts-expert/demo-l31-d02-health-probes-and-di-override run typecheck
   ```
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(132,5): error TS1360: Type '{ checkDatabase: () => Promise<false>; }' does not satisfy the expected type 'DependencyChecker'.
     Property 'checkCache' is missing in type '{ checkDatabase: () => Promise<false>; }' but required in type 'DependencyChecker'.
   src/index.ts(133,48): error TS2345: Argument of type '{ checkDatabase: () => Promise<false>; }' is not assignable to parameter of type 'DependencyChecker'.
     Property 'checkCache' is missing in type '{ checkDatabase: () => Promise<false>; }' but required in type 'DependencyChecker'.
   ```
5. **背后原理**：因为 NestJS 的 `.useValue(...)` 参数类型较宽松，如果在构造测试替身时不使用 `satisfies DependencyChecker` 或显式类型注解，就很容易漏写方法，等到运行时才会炸出 `TypeError: this.checker.checkCache is not a function`。用 `satisfies` 把契约锁在编译期，才能保证测试替身与生产接口 100% 同步演进。
6. **还原代码**：补回 `checkCache: async () => true,`，再次运行 `typecheck` 与 `test` 确认全绿。
