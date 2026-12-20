# 最小化独立 Demo：`L25-D01` — 零依赖手写迷你 DI 容器与测试替身注入

- **关联课程**：[L25 - 为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质](../../lessons/phase-04-enterprise-nestjs/L25-nestjs-ioc-and-di-essence/02-lesson.md)
- **包名**：`@ts-expert/demo-l25-d01-mini-di-container`
- **单一教学目标**：用零第三方依赖的迷你 DI 容器（`Map` 注册表 + `Symbol` Token + 单例缓存 + 循环依赖检测），证明 IoC/DI 只是清晰的普通 TypeScript 代码，并演示零改业务代码无缝注入测试替身。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run start

# 3. 运行自动化单元测试
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run test
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：迷你 DI 容器解析与单例缓存 ===
两次 resolve 是否同一单例: true
当前订单总数: 1
收集到的日志: [ '订单已入库: ORD-1001 (9900 分)' ]

=== 实验 2：零改动业务类注入测试替身 ===
测试替身捕获订单: { id: 'ORD-FAKE', amountCents: 100 }
测试替身固定返回计数: 999

=== 实验 3：未注册依赖与循环依赖拦截 ===
缺依赖拦截: [MiniDI] 未找到依赖 Token: Symbol(ORDER_REPO)
循环依赖拦截: [MiniDI] 检测到循环依赖: Symbol(A) -> Symbol(B) -> Symbol(A)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `InjectionToken<T>`、`MiniDiContainer` 核心实现、`OrderService` 业务类以及 3 组对照实验。
- `src/index.test.ts`：3 条 Vitest 自动化单测，覆盖单例缓存、测试替身替换、缺依赖与循环依赖拦截。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解强类型 Token 与 IoC 容器底层究竟在保护什么。

### 实验 1：注册与 Token 契约不匹配的对象（触发编译期拦截）
1. **改动位置**：打开 `src/index.ts` 第 `84` 行
2. **临时修改**：将 `.registerValue(TOKENS.LOGGER, { info: (msg) => logs.push(msg) })` 改为 `.registerValue(TOKENS.LOGGER, { info: 123 })`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(84,37): error TS2322: Type 'number' is not assignable to type '(message: string) => void'.
   ```
5. **背后原理**：虽然运行时我们靠 `Symbol` 作为 `Map` 的键，但借助泛型 `InjectionToken<T>`（通过 `_typeTag?: T` 在编译期携带类型信息、运行时并不赋值），TypeScript 依然能在编译期锁死“注册的值必须满足 `Logger` 接口”，防止把错误对象塞进容器。
6. **还原代码**：改回原样，再次运行 `typecheck` 确认恢复无报错。

### 实验 2：在 `createDemoContainer` 中漏注册 `TOKENS.ORDER_REPO`（触发运行时缺依赖拦截）
1. **改动位置**：打开 `src/index.ts` 第 `85` 行
2. **临时修改**：临时注释掉 `.registerFactory(TOKENS.ORDER_REPO, () => repoOverride ?? defaultRepo)`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run start`
4. **预期观察到的报错关键词**：
   ```text
   Error: [MiniDI] 未找到依赖 Token: Symbol(ORDER_REPO)
   ```
5. **背后原理**：当容器解析 `ORDER_SERVICE` 时，会递归去 `providers` 字典里查 `ORDER_REPO`；查无此项时立刻抛出明确错误，这正是 NestJS `UnknownDependenciesException` 的底层原型。
6. **还原代码**：取消注释，再次运行 `start` 与 `test` 确认恢复全绿。
