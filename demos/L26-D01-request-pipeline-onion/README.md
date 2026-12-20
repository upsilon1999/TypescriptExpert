# 最小化独立 Demo：`L26-D01` — NestJS 请求全管道洋葱顺序可视化

- **关联课程**：[L26 - NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter](../../lessons/phase-04-enterprise-nestjs/L26-nestjs-request-lifecycle-pipeline/02-lesson.md)
- **包名**：`@ts-expert/demo-l26-d01-request-pipeline-onion`
- **单一教学目标**：剥离数据库与复杂业务逻辑，在真实 `@nestjs/core` + `FastifyAdapter` 中可视化单个 HTTP 请求穿透 5 大切面组件（Middleware → Guard → Interceptor → Pipe → Controller → Interceptor(after)）的精确洋葱顺序，以及 Guard（403）和 Pipe（400）拦截时的短路路径。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run typecheck

# 2. 运行自动化顺序断言测试
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run test

# 3. 运行本 Demo 查看控制台可视化轨迹
pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== L26-D01：NestJS 请求全管道洋葱顺序可视化 ===
[场景 1 正常通关] HTTP 200 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(transform) -> 5.Controller(handler) -> 6.Interceptor(after)
[场景 2 Guard拦截] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
[场景 3 Pipe 拒收] HTTP 400 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(reject) -> 7.Filter(catch:400)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `TraceRecorder`、`TraceMiddleware`、`TraceGuard`、`TraceInterceptor`、`PositiveIntPipe`、`TraceExceptionFilter`、`TraceController`、`TraceModule` 以及基于 `app.inject()` 的 3 组场景对照实验。
- `src/index.test.ts`：使用 Vitest 自动断言 3 组场景的 HTTP 状态码与精确切面轨迹。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，开启 `experimentalDecorators` 与 `emitDecoratorMetadata`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察执行轨迹变化，才能真正理解 NestJS 5 大管道组件的短路边界。

### 实验 1：让 Guard 恒定拦截，验证后续切面彻底短路
1. **改动位置**：打开 `src/index.ts` 第 `37–38` 行（`TraceGuard.canActivate` 内）
2. **临时修改**：将 `const passed = req.headers["x-demo-pass"] === "true";` 改为 `const passed = false;`（并加一行 `void req;` 避免未用变量告警）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start`
4. **预期观察到的输出变化**：
   ```text
   [场景 1 正常通关] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   [场景 2 Guard拦截] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   [场景 3 Pipe 拒收] HTTP 403 => 1.Middleware -> 2.Guard(block) -> 7.Filter(catch:403)
   ```
5. **背后原理**：一旦 `Guard.canActivate()` 返回 `false`，NestJS 立刻抛出 `ForbiddenException`（403），`Interceptor`、`Pipe`、`Controller` 全部跳过不执行，直接移交给 `ExceptionFilter` 兜底，从而把无权限流量挡在业务逻辑之前。
6. **还原代码**：改回原样，再次运行 `test` 确认 3 条测试全部恢复通过。

### 实验 2：撤掉 Pipe 校验分支，观察脏参数 `"abc"` 直接穿透进 Controller
1. **改动位置**：打开 `src/index.ts` 第 `63–66` 行（`PositiveIntPipe.transform` 内的 `if` 校验块）
2. **临时修改**：删除 `if (!Number.isInteger(parsed) || parsed <= 0) { ... }` 整个 `if` 块，直接把 `parsed` 返回给 Controller
3. **执行命令**：`pnpm --filter @ts-expert/demo-l26-d01-request-pipeline-onion run start`
4. **预期观察到的输出变化**：
   ```text
   [场景 3 Pipe 拒收] HTTP 200 => 1.Middleware -> 2.Guard(pass) -> 3.Interceptor(before) -> 4.Pipe(transform) -> 5.Controller(handler) -> 6.Interceptor(after)
   ```
5. **背后原理**：TypeScript 的 `amount: number` 类型标注在运行时会被擦除；如果没有 `Pipe` 在 Controller 门前拦住非法的 `"abc"`，`Number("abc")` 产生的 `NaN` 就会直接穿透进业务层并把原本应该 400 拦截的脏请求当成 `200` 处理！
6. **还原代码**：改回原样，再次运行 `typecheck`、`test` 与 `start` 确认恢复正常。
