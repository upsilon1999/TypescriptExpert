# 最小化独立 Demo：`L25-D02` — 真实 NestJS 模块边界与 Provider 作用域

- **关联课程**：[L25 - 为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质](../../lessons/phase-04-enterprise-nestjs/L25-nestjs-ioc-and-di-essence/02-lesson.md)
- **包名**：`@ts-expert/demo-l25-d02-nestjs-module-and-scope`
- **单一教学目标**：基于真实的 `@nestjs/core` 与 `@nestjs/common`，以零端口独立应用上下文演示模块默认封装隔离（必须 `exports` + `imports`）以及 `Scope.DEFAULT` 单例 vs `Scope.TRANSIENT` 瞬态实例的区别。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run typecheck

# 2. 运行本 Demo 查看真实 NestJS 容器输出
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run start

# 3. 运行 Vitest 自动化测试
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run test
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1 & 2：真实 NestJS 模块边界 + DEFAULT vs TRANSIENT ===
跨模块下单摘要: [库存服务 #1] SKU=SKU-TS-BOOK 库存充足 | trace=#2
Scope.DEFAULT 两次获取是否同一实例: true
Scope.TRANSIENT 两次 resolve 是否不同实例: true

=== 实验 3：漏写 exports 触发真实 NestJS UnknownDependenciesException ===
捕获到真实 NestJS 报错首行: Nest can't resolve dependencies of the BrokenOrderService (?). Please make sure that the argument InventoryService at index [0] is available in the BrokenOrderAppModule module.
```

---

## 3. 代码结构说明

- `src/index.ts`：定义真实 NestJS `@Module`（`InventoryModule`、`OrderAppModule` 与漏导出的反例 `BrokenOrderAppModule`），并用 `NestFactory.createApplicationContext` 验证模块边界与作用域。
- `src/index.test.ts`：3 条 Vitest 自动化测试，断言单例/瞬态行为、单例消费者不冒泡与真实 `UnknownDependenciesException`。
- `tsconfig.json`：继承 `../../tsconfig.base.json`，并开启 `experimentalDecorators` 与 `emitDecoratorMetadata`。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手改坏作用域与模块导出清单，体会 NestJS 如何在启动期守住架构边界。

### 实验 1：去掉 `Scope.TRANSIENT` 观察瞬态退化为共享单例
1. **改动位置**：打开 `src/index.ts` 第 `16` 行
2. **临时修改**：将 `@Injectable({ scope: Scope.TRANSIENT })` 改为 `@Injectable()`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L25-D02 真实 NestJS 模块边界与作用域 > DEFAULT 单例复用同一实例，TRANSIENT 每次 resolve 创建新实例
   AssertionError: expected false to be true // Object.is equality
   expect(result.transientDifferent).toBe(true);
   ```
5. **背后原理**：不声明 `scope` 时 NestJS 默认采用 `Scope.DEFAULT`（单例），两次 `resolve` 拿到的都是同一个 `instanceId`。如果在该类实例属性上存放用户临时状态，并发请求就会互相覆盖。
6. **还原代码**：改回 `@Injectable({ scope: Scope.TRANSIENT })`，重新运行 `test` 确认恢复全绿。

### 实验 2：把 `BrokenOrderAppModule` 中漏导出的 `InventoryHiddenModule` 补上 `exports`
1. **改动位置**：打开 `src/index.ts` 第 `46` 行
2. **临时修改**：在 `InventoryHiddenModule` 的 `@Module({...})` 中补上 `exports: [InventoryService]`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run test`
4. **预期观察到的现象**：原本预期抛出 `UnknownDependenciesException` 的第 3 条测试反而会因为“启动成功了”而失败，反向证明正是 `exports` 决定了跨模块可见性。
5. **还原代码**：撤回改动，重新运行 `test` 确认 3/3 通过。
