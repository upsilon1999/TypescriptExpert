# 最小化独立 Demo：`L35-D01` — OpenAPI 3.1 到强类型 SDK 生成与漂移门禁实验室

- **关联课程**：[L35 - 全链路类型安全与 API 契约演进：OpenAPI SDK 生成与版本兼容](../../lessons/phase-05-fullstack-monorepo/L35-openapi-sdk-and-contract-evolution/02-lesson.md)
- **包名**：`@ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline`
- **单一教学目标**：剥离外部框架与 CLI 黑盒，用纯 TypeScript 对比“手写 `fetch` 路径 + `as` 强行断言的静默崩溃”与“由 OpenAPI 3.1 规范派生强类型 SDK 客户端 + CI 契约指纹漂移门禁”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck

# 2. 运行 Vitest 自动化测试（3 条用例）
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：反例 — 手写 fetch 路径拼错 + as 强行断言（编译全绿，上线崩溃） ===
手写调用 HTTP=404，读取 unsafeTask.title -> undefined（静默 undefined！）

=== 实验 2：正例 — OpenAPI 派生强类型 SDK 全链路锁定 ===
创建成功: TF-0001 | 打通 OpenAPI SDK (high/todo)
查询成功: TF-0001 | 修复多租户缓存隔离

=== 实验 3：CI 契约漂移门禁（Spec-SDK Drift Check） ===
当前规范同步状态: IN_SYNC (fingerprint=ee8f0b902c98eee7)
后端私改规范未重生成 SDK: DRIFT_DETECTED (live=c2b945b514440625 != sdk=ee8f0b902c98eee7)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含精简版 `OPENAPI_SPEC` 单一真相源、对标 `openapi-typescript` 产物的 `GeneratedApiPaths`、SHA-256 契约指纹漂移检查 `verifySdkSync`、内存模拟传输层 `mockServerTransport`、强类型客户端 `createTypedSdk` 以及 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 单元测试，覆盖强类型创建/查询、404 响应运行时边界拦截、CI 契约漂移检测。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 OpenAPI 派生 SDK 究竟在编译期挡住了哪些线上事故。

### 实验 1：把强类型 SDK 的请求路径故意拼错一个字母
1. **改动位置**：打开 `src/index.ts` 第 `99` 行
2. **临时修改**：将 `"/api/v1/tasks"` 改为 `"/api/v1/taks"`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(99,37): error TS2345: Argument of type '"POST"' is not assignable to parameter of type 'never'.
   src/index.ts(100,98): error TS2339: Property 'id' does not exist on type 'never'.
   ```
5. **背后原理**：强类型 SDK 的 `path` 参数被约束为 `keyof GeneratedApiPaths`，`method` 被约束为 `keyof GeneratedApiPaths[P]`。路径一拼错，TypeScript 瞬间将可用方法与返回值推导为 `never`，在敲完代码的 0.5 秒内就消灭了实验 1 那种“编译全绿、上线 404”的隐形灾难。
6. **还原代码**：改回 `"/api/v1/tasks"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：传入后端契约中不存在的优先级枚举值
1. **改动位置**：打开 `src/index.ts` 第 `99` 行
2. **临时修改**：将 `priority: "high"` 改为 `priority: "critical"`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l35-d01-openapi-sdk-codegen-pipeline run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(99,97): error TS2322: Type '"critical"' is not assignable to type '"low" | "high" | "urgent"'.
   ```
5. **背后原理**：请求体类型直接从 `GeneratedApiPaths["/api/v1/tasks"]["POST"]["body"]` 派生，前后端共享同一套合法枚举值，彻底杜绝手抄字符串拼错导致的 `400 Bad Request`。
6. **还原代码**：改回 `priority: "high"`，再次运行 `typecheck` 与 `test` 确认全绿。
