# `L25`：为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质

> **所属阶段**：`Phase 4 - 中大型企业级后端架构实战——NestJS 深度` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L20](../../phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)、[L21](../../phase-03-backend-foundations/L21-relational-db-and-prisma/02-lesson.md)、[L24](../../phase-03-backend-foundations/L24-openapi-and-integration-testing/02-lesson.md) | **关联 Demo**：`demos/L25-D01-mini-di-container`、`demos/L25-D02-nestjs-module-and-scope` | **关联项目**：`projects/p4-order-workflow-backend`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 结合 Phase 3 的手工装配代码，讲清中大型后端团队为什么选择 **NestJS**，并用大白话分清 **控制反转（IoC）** 与 **依赖注入（DI）** 的区别。
- [ ] 逐行读懂并运行一个零第三方依赖的 **迷你 DI 容器**（`Map` + `Symbol` 令牌 + 单例缓存 + 循环依赖拦截），彻底破除对 `@Injectable()` 等装饰器的“黑魔法”恐惧。
- [ ] 在真实 NestJS 容器中亲手复现并修复 **`UnknownDependenciesException`**（模块未 `exports` 或未 `imports`），并说清 `Scope.DEFAULT` 单例为什么必须无状态以及它与 `Scope.TRANSIENT` 的区别。
- [ ] 在 `projects/p4-order-workflow-backend` 中运行并测试基于 **NestJS 11 + Fastify 适配器 + Prisma 6 + Symbol Token 注入** 的企业级后端初始骨架。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与前序 Phase 3 处于健康状态：

```powershell
node -v; pnpm -v; pnpm run status
```

确认 Node.js `>= 22.14.0`、pnpm `>= 10.0.0`，且前序 `L01–L24` 均已就绪。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

刚刚在 Phase 3，我们用 Fastify 5 亲手做出了一个非常漂亮的 `p3-bookmark-api-service`。但你不妨回头看看它的入口装配文件 `projects/p3-bookmark-api-service/src/app.ts`——当时整个系统只有“用户认证”和“书签”两个小模块，我们靠手工 `new` 勉强串了起来：

```ts
// 当业务只有 2 个小模块时，手工 new 还能看清
const authRepo = new InMemoryAuthRepository();
const bookmarkRepo = new InMemoryBookmarkRepository();
const authService = new AuthService(authRepo, jwtConfig);
const bookmarkService = new BookmarkService(bookmarkRepo);
```

现在想象一下，你加入了一家 30 人的中大型研发团队，负责开发一个**企业级电商订单与多级审批系统（P4）**。半年后，系统里长出了 25 个 Repository、40 个 Service、权限校验、审计日志、缓存客户端、消息队列……如果还靠手工 `new`，团队很快会撞上三堵高墙：

1. **牵一发而动全身**：小张给 `OrdersService` 新增了一个依赖 `AuditLogService`，结果全仓库 18 处写着 `new OrdersService(...)` 的入口和测试文件瞬间全部爆红。
2. **创建顺序全靠人肉记忆**：必须先建数据库连接，再建仓储，再建审批服务，再建订单服务，顺序写错一行就启动崩溃。
3. **测试替身极难塞进去**：只要有新人图省事在类里面写了一句 `private readonly repo = new PrismaOrderRepository()`，单元测试想把真实 PostgreSQL 换成内存假数据都换不掉。

更要命的是：Fastify 是极佳的轻量级框架，但它故意把“目录怎么分、依赖怎么装、权限/异常/日志怎么统一”的自由全部留给了团队自己。10 个人写 Fastify，可能长出 10 种风格；而 **NestJS** 给中大型团队提供了一套**强制统一、开箱即用的企业级架构脚手架**——它背后最核心的地基，就是今天要彻底拆穿的 **IoC（控制反转）与 DI（依赖注入）**。

---

## 3. 核心概念精讲

### 3.1 控制反转（IoC）与依赖注入（DI）到底是什么？

> **新术语解释**：**控制反转（Inversion of Control, `IoC`）** —— 一种软件架构设计原则：把“谁负责创建和组装依赖对象”的控制权，从业务类自己手中**反转**交给外部容器统一管理。就像你不再自己买菜洗菜做饭，而是改由中央厨房统一配餐。

> **新术语解释**：**依赖注入（Dependency Injection, `DI`）** —— 实现 IoC 原则的具体编码手法：业务类不再在内部写 `new Xxx()`，而是通过**构造函数参数**（递餐窗口），让外部把现成依赖传进来。

看下面两段代码的直观区别：

```ts
// ❌ 紧耦合（自己掌控依赖的创建）：测试时根本换不掉真实数据库
class TightOrderService {
  private readonly repo = new PrismaOrderRepository();
}

// ✅ 依赖注入（把创建权反转给外部）：只要符合 OrderRepository 接口，真库或内存替身都能塞进来
class CleanOrderService {
  constructor(private readonly repo: OrderRepository) {}
}
```

```mermaid
flowchart LR
  subgraph Manual["Phase 3：手工胶水装配"]
    M1["app.ts 手动 new Repo"] --> M2["app.ts 手动 new Service"] --> M3["手动传给每个 Route"]
  end
  subgraph IoC["Phase 4：NestJS IoC 容器"]
    C1["业务类只声明 constructor 依赖"] --> C2["IoC 容器按依赖树自动实例化与缓存"]
  end
```

> **类比边界提醒**：中央厨房配餐可以随时口头换菜；但在 TypeScript 编译成 JavaScript 后，`interface` 会被彻底擦除（回顾 `L02`）。所以真实运行时容器无法直接凭 `interface` 名字找对象，必须靠一个运行时真实存在的**依赖令牌（Injection Token）**来识别。

---

### 3.2 IoC 容器与依赖令牌（Injection Token）

> **新术语解释**：**IoC 容器（IoC Container）** —— 负责登记“工牌 → 如何创建对象”、按依赖树递归实例化、缓存单例并检测循环依赖的“总管家”。它的本质并没有魔法，核心就是一个 `Map` 字典。

> **新术语解释**：**依赖令牌与自定义提供者（Injection Token / `@Inject()` / `useValue` / `useClass`）** —— 在运行时唯一标识某项依赖的实体工牌（可以是 Class 构造函数、字符串或 `Symbol`）。当我们面向 `interface` 编程时，用 `@Inject(ORDER_REPOSITORY)` 告诉容器“请按这张 `Symbol` 工牌给我递对应的实现”，而在模块里用 `{ provide: ORDER_REPOSITORY, useClass: InMemoryOrderRepository }`（或测试时用 `useValue`）完成绑定。

---

### 3.3 NestJS 模块（`@Module`）与提供者（Provider）封装边界

> **新术语解释**：**NestJS 模块与提供者（`@Module` / `Provider` / `@Injectable()` / `@Global()`）** —— `@Module` 是 NestJS 划分业务边界的基本封装单元；`Provider` 是可以被容器管理并注入的对象（如 Service、Repository），通常贴上 `@Injectable()` 工牌。每个模块的 `providers` **默认私有**，只有放进 `exports` 才能对外可见；`@Global()` 则把模块注册为全应用可见。

把每个 `@Module` 想象成大公司里的**独立部门**（库存部 `InventoryModule`、订单部 `OrdersModule`）：
- `providers` = 部门内部员工（默认只服务本部门，外人叫不动）；
- `exports` = 贴上“对外服务窗口牌”的员工；
- `imports` = 订单部签了对接协议，引入库存部对外开放的窗口。

```mermaid
flowchart TD
  subgraph Inv["InventoryModule (库存部门)"]
    P1["providers: InventoryService (默认私有)"]
    E1["exports: InventoryService (对外开放窗口)"]
    P1 --> E1
  end
  subgraph Ord["OrderAppModule (订单部门)"]
    I1["imports: InventoryModule"]
    S1["OrderFacadeService 成功注入 InventoryService"]
    I1 --> S1
  end
  E1 --> I1
```

> **类比边界提醒**：`@Global()` 就像全公司的“水电房/前台”（例如 `PrismaModule`），全公司各部门都能直接用而不用重复 `imports`。但**严禁**为了省事给业务模块乱加 `@Global()`，否则部门边界彻底消失，系统会退化成一锅隐式全局变量。

---

### 3.4 Provider 作用域（`Scope.DEFAULT` vs `Scope.TRANSIENT`）

> **新术语解释**：**提供者作用域（Provider Scope / `Scope.DEFAULT` / `Scope.TRANSIENT` / `Scope.REQUEST`）** —— 控制容器何时新建对象实例的策略：
> - **`Scope.DEFAULT`（默认单例）**：全应用共享同一份实例，性能最高，**必须保持无状态**；
> - **`Scope.TRANSIENT`（瞬态）**：每次被注入或 `resolve()` 时都 `new` 一个全新独立实例；
> - **`Scope.REQUEST`（请求级）**：每个 HTTP 请求新建一份实例，请求结束后由垃圾回收器销毁。

把默认单例想象成**整层楼共用的咖啡机**——千万别把写着你个人订单信息的临时草稿粘在机器屏幕上（即不要在单例 `Service` 上保存请求级 `this.currentUser` 字段），否则高并发下用户 A 的数据瞬间就会串到用户 B 的响应里！99% 的业务场景下，把请求级数据放进**方法参数与局部变量**，就能既安全又高性能。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务代码干扰，我们把本课最核心的两块硬骨头拆成了两个独立 Demo：`L25-D01` 用零依赖纯 TS 手写迷你 DI 容器破除魔法，`L25-D02` 用真实 `@nestjs/core` 验证模块边界与作用域。

### 4.1 Demo 1：零依赖手写迷你 DI 容器与测试替身注入

- **所在目录**：`demos/L25-D01-mini-di-container/`
- **本 Demo 只讲透一件事**：IoC 容器本质只是 `Map` + `Symbol` Token + 递归解析 + 单例缓存 + 循环依赖检测，且能让业务类零改动切换测试替身。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run typecheck
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run test
pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

> **新术语解释**：**循环依赖（Circular Dependency）** —— 服务 A 创建时需要 B，而 B 创建时又直接或间接需要 A，形成“鸡生蛋、蛋生鸡”的初始化死结。我们的迷你容器用 `resolvingPath` 数组记录当前正在解析的链路，一旦发现重复节点立刻拦截报错。

#### 第 2 步：逐段拆解代码（零跳步）
打开 [`demos/L25-D01-mini-di-container/src/index.ts`](../../../demos/L25-D01-mini-di-container/src/index.ts)（全文共 116 行），我们先看第 1–31 行——强类型 Token 与容器登记表：

```ts
// demos/L25-D01-mini-di-container/src/index.ts (第 1–31 行)
// 零第三方依赖迷你 DI 容器：核心代码仅约 60 行，彻底破除“装饰器黑魔法”
export interface InjectionToken<T> {
  readonly id: symbol;
  readonly name: string;
  readonly _typeTag?: T; // 仅用于编译期携带类型信息，运行时并不赋值
}

export function createToken<T>(name: string): InjectionToken<T> {
  return { id: Symbol(name), name };
}

type ProviderRecord<T> =
  | { readonly kind: "value"; readonly value: T }
  | { readonly kind: "factory"; readonly factory: (c: MiniDiContainer) => T };

export class MiniDiContainer {
  private readonly providers = new Map<symbol, ProviderRecord<unknown>>();
  private readonly singletons = new Map<symbol, unknown>();
  private readonly resolvingPath: string[] = [];

  registerValue<T>(token: InjectionToken<T>, value: T): this {
    this.providers.set(token.id, { kind: "value", value });
    this.singletons.delete(token.id);
    return this;
  }

  registerFactory<T>(token: InjectionToken<T>, factory: (c: MiniDiContainer) => T): this {
    this.providers.set(token.id, { kind: "factory", factory });
    this.singletons.delete(token.id);
    return this;
  }
```

- **第 2–6 行在做什么**：`InjectionToken<T>` 用 `Symbol(name)` 作为运行时唯一键，同时用一个叫 `_typeTag?: T` 的可选类型标记（仅在编译期替 TypeScript 记住这份工牌对应的目标类型 `T`，运行时并不给它赋值，零运行开销）。
- **第 23、29 行为什么要 `singletons.delete(token.id)`**：如果测试时重新注册了同名 Token 的替身实现，必须清掉旧单例缓存，避免拿回上次缓存的旧对象。

再看第 33–54 行——容器最核心的 `resolve()` 解析引擎：

```ts
// demos/L25-D01-mini-di-container/src/index.ts (第 33–54 行)
  resolve<T>(token: InjectionToken<T>): T {
    if (this.singletons.has(token.id)) return this.singletons.get(token.id) as T;
    const provider = this.providers.get(token.id);
    if (!provider) throw new Error(`[MiniDI] 未找到依赖 Token: Symbol(${token.name})`);
    if (provider.kind === "value") {
      this.singletons.set(token.id, provider.value);
      return provider.value as T;
    }
    const label = `Symbol(${token.name})`;
    if (this.resolvingPath.includes(label)) {
      throw new Error(`[MiniDI] 检测到循环依赖: ${[...this.resolvingPath, label].join(" -> ")}`);
    }
    this.resolvingPath.push(label);
    try {
      const instance = provider.factory(this);
      this.singletons.set(token.id, instance);
      return instance as T;
    } finally {
      this.resolvingPath.pop();
    }
  }
}
```

- **第 34 行**：先查 `singletons` 缓存，命中就直接返回同一份实例（单例本质）。
- **第 41–52 行**：调用工厂前把当前 Token 压入 `resolvingPath`，无论成功还是抛错都在 `finally` 里弹出；如果递归途中再次遇到已在链路里的 Token，直接拼出 `Symbol(A) -> Symbol(B) -> Symbol(A)` 精准报错。

最后看第 56–88 行——业务类 `OrderService` 只依赖 `Logger` 和 `OrderRepository` 接口，测试时通过 `repoOverride` 一行不动业务源码就能替换仓储：

```ts
// demos/L25-D01-mini-di-container/src/index.ts (第 56–88 行)
export interface Logger { info(message: string): void }
export interface OrderRecord { readonly id: string; readonly amountCents: number }
export interface OrderRepository { save(order: OrderRecord): void; count(): number }

export class OrderService {
  constructor(private readonly logger: Logger, private readonly repo: OrderRepository) {}

  placeOrder(id: string, amountCents: number): OrderRecord {
    const order: OrderRecord = { id, amountCents };
    this.repo.save(order);
    this.logger.info(`订单已入库: ${id} (${amountCents} 分)`);
    return order;
  }

  getTotalCount(): number { return this.repo.count(); }
}

export const TOKENS = {
  LOGGER: createToken<Logger>("LOGGER"),
  ORDER_REPO: createToken<OrderRepository>("ORDER_REPO"),
  ORDER_SERVICE: createToken<OrderService>("ORDER_SERVICE"),
};

export function createDemoContainer(repoOverride?: OrderRepository) {
  const logs: string[] = [];
  const rows: OrderRecord[] = [];
  const defaultRepo: OrderRepository = { save: (o) => rows.push(o), count: () => rows.length };
  const container = new MiniDiContainer()
    .registerValue(TOKENS.LOGGER, { info: (msg) => logs.push(msg) })
    .registerFactory(TOKENS.ORDER_REPO, () => repoOverride ?? defaultRepo)
    .registerFactory(TOKENS.ORDER_SERVICE, (c) => new OrderService(c.resolve(TOKENS.LOGGER), c.resolve(TOKENS.ORDER_REPO)));
  return { container, logs };
}
```

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L25-D01-mini-di-container/src/index.ts`，找到第 `84` 行：
   `.registerValue(TOKENS.LOGGER, { info: (msg) => logs.push(msg) })`
2. 把它临时改成不符合 `Logger` 契约的错误值：
   `.registerValue(TOKENS.LOGGER, { info: 123 })`
3. 重新运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l25-d01-mini-di-container run typecheck
   ```
4. **你会看到的报错关键词**：
   ```text
   src/index.ts(84,37): error TS2322: Type 'number' is not assignable to type '(message: string) => void'.
   ```
5. **人话翻译与底层启示**：因为 `TOKENS.LOGGER` 是 `InjectionToken<Logger>`，即使运行时键是 `Symbol`，编译器依然能挡住把错误类型塞进容器的低级失误。
6. **实验收尾**：把第 `84` 行改回原样，再运行一次 `typecheck` 确认恢复全绿。

---

### 4.2 Demo 2：真实 NestJS 模块封装边界与 Provider 作用域

- **所在目录**：`demos/L25-D02-nestjs-module-and-scope/`
- **本 Demo 只讲透一件事**：直接启动真实的 `@nestjs/core` 容器（无需占用 HTTP 端口），亲眼验证模块 `exports` 隔离机制，以及 `Scope.DEFAULT` 与 `Scope.TRANSIENT` 的实例差异。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run typecheck
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run test
pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1 & 2：真实 NestJS 模块边界 + DEFAULT vs TRANSIENT ===
跨模块下单摘要: [库存服务 #1] SKU=SKU-TS-BOOK 库存充足 | trace=#2
Scope.DEFAULT 两次获取是否同一实例: true
Scope.TRANSIENT 两次 resolve 是否不同实例: true

=== 实验 3：漏写 exports 触发真实 NestJS UnknownDependenciesException ===
捕获到真实 NestJS 报错首行: Nest can't resolve dependencies of the BrokenOrderService (?). Please make sure that the argument InventoryService at index [0] is available in the BrokenOrderAppModule module.
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 [`demos/L25-D02-nestjs-module-and-scope/src/index.ts`](../../../demos/L25-D02-nestjs-module-and-scope/src/index.ts)（全文共 110 行），先看第 1–44 行——正确的模块导出与作用域声明：

```ts
// demos/L25-D02-nestjs-module-and-scope/src/index.ts (第 1–44 行)
import "reflect-metadata";
import { Inject, Injectable, Module, Scope } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

let nextInstanceSeq = 1;

@Injectable()
export class InventoryService {
  readonly instanceId = nextInstanceSeq++;

  checkStock(sku: string): string {
    return `[库存服务 #${this.instanceId}] SKU=${sku} 库存充足`;
  }
}

@Injectable({ scope: Scope.TRANSIENT })
export class TransientTraceService {
  readonly instanceId = nextInstanceSeq++;
}

@Module({
  providers: [InventoryService, TransientTraceService],
  exports: [InventoryService, TransientTraceService],
})
export class InventoryModule {}

@Injectable()
export class OrderFacadeService {
  constructor(
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(TransientTraceService) private readonly trace: TransientTraceService,
  ) {}

  placeSampleOrder(sku: string): string {
    return `${this.inventory.checkStock(sku)} | trace=#${this.trace.instanceId}`;
  }
}

@Module({
  imports: [InventoryModule],
  providers: [OrderFacadeService],
  exports: [OrderFacadeService],
})
export class OrderAppModule {}
```

再看第 63–85 行与第 94–104 行——如何在无 HTTP 端口上下文中解析单例/瞬态实例，以及如何安全捕获初始化异常：

```ts
// demos/L25-D02-nestjs-module-and-scope/src/index.ts (第 63–85 行)
export async function runNestScopeDemo(): Promise<{
  readonly singletonSame: boolean;
  readonly transientDifferent: boolean;
  readonly orderSummary: string;
}> {
  const ctx = await NestFactory.createApplicationContext(OrderAppModule, { logger: false });
  try {
    const invA = ctx.get(InventoryService);
    const invB = ctx.get(InventoryService);
    const traceA = await ctx.resolve(TransientTraceService);
    const traceB = await ctx.resolve(TransientTraceService);
    // TRANSIENT 作用域不会向上冒泡给单例消费者，OrderFacadeService 仍是 DEFAULT 单例，可直接用同步 ctx.get()
    const facade = ctx.get(OrderFacadeService);

    return {
      singletonSame: invA.instanceId === invB.instanceId,
      transientDifferent: traceA.instanceId !== traceB.instanceId,
      orderSummary: facade.placeSampleOrder("SKU-TS-BOOK"),
    };
  } finally {
    await ctx.close();
  }
}
```

```ts
// demos/L25-D02-nestjs-module-and-scope/src/index.ts (第 94–104 行)
  console.log("\n=== 实验 3：漏写 exports 触发真实 NestJS UnknownDependenciesException ===");
  try {
    // 必须显式传入 abortOnError: false，否则 NestFactory 默认直接 process.exit(1) 终止进程
    await NestFactory.createApplicationContext(BrokenOrderAppModule, {
      logger: false,
      abortOnError: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log("捕获到真实 NestJS 报错首行:", message.split("\n")[0]);
  }
```

- **第 7–19 行**：`InventoryService` 不传参数即默认 `Scope.DEFAULT`（单例）；`TransientTraceService` 显式声明 `Scope.TRANSIENT`（每次 `resolve()` 创建全新实例）。
- **第 23 行与第 40 行**：`InventoryModule` 必须先把两个服务放进 `exports`，`OrderAppModule` 再 `imports: [InventoryModule]`，跨模块注入才能成功。
- **第 70–75 行注意 `ctx.get()` 与 `ctx.resolve()` 的区别**：获取 `Scope.DEFAULT` 单例用同步 `ctx.get(...)`；直接获取 `Scope.TRANSIENT` 或 `Scope.REQUEST` 提供者时，必须用异步 `await ctx.resolve(...)`。特别注意：`Scope.TRANSIENT` **不会**把依赖它的单例消费者也变成瞬态（因此 `OrderFacadeService` 仍是单例，直接用 `ctx.get(OrderFacadeService)` 即可），而 `Scope.REQUEST` 才会向上冒泡影响整条消费链。
- **第 97–100 行有个极易踩坑的细节**：`NestFactory.createApplicationContext(..., { logger: false, abortOnError: false })` 中必须传入 **`abortOnError: false`**——因为 NestJS 默认遇到初始化错误会直接调用 `process.exit(1)` 杀掉进程，传入 `abortOnError: false` 才会把 `UnknownDependenciesException` 正常抛给 `try/catch` 或 Vitest 断言！

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L25-D02-nestjs-module-and-scope/src/index.ts`，找到第 `16` 行：
   `@Injectable({ scope: Scope.TRANSIENT })`
2. 删掉作用域参数，临时改为默认单例：
   `@Injectable()`
3. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l25-d02-nestjs-module-and-scope run test
   ```
4. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L25-D02 真实 NestJS 模块边界与作用域 > DEFAULT 单例复用同一实例，TRANSIENT 每次 resolve 创建新实例
   AssertionError: expected false to be true // Object.is equality
   expect(result.transientDifferent).toBe(true);
   ```
5. **人话翻译与底层启示**：一旦去掉 `Scope.TRANSIENT`，两次 `resolve` 返回了同一个对象引用（`instanceId` 完全一样）。这就是为什么企业里把请求级状态误塞进默认单例 Service 会酿成并发串味事故。
6. **实验收尾**：恢复 `@Injectable({ scope: Scope.TRANSIENT })`，重新运行 `test` 确认 3/3 全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 NestJS 怎么知道构造函数要注入谁？`reflect-metadata` 与 `tsx`/`esbuild` 真相

> **新术语解释**：**装饰器元数据反射（`reflect-metadata` / `emitDecoratorMetadata` / `design:paramtypes`）** —— 当你在 `tsconfig.json` 中同时开启 `experimentalDecorators: true` 与 `emitDecoratorMetadata: true` 并使用官方 `tsc` 编译时，TypeScript 编译器会自动在类上生成一行 `__metadata("design:paramtypes", [InventoryService])`，供 NestJS 启动时读取构造函数参数类型。

但是！现代 Node 工程在开发和测试时广泛使用 **`tsx`** 和 **`Vitest`**，而它们底层的极速转译器是 **`esbuild`**——**`esbuild` 为了极致编译速度，故意不支持 `emitDecoratorMetadata`**！

```mermaid
flowchart LR
  SRC["TS 源码: constructor(private prisma: PrismaService)"] --> TSC["tsc 编译 (支持 emitDecoratorMetadata)"]
  SRC --> ESB["tsx / Vitest 底层 esbuild (不生成 design:paramtypes)"]
  TSC --> OK1["自动写入 Reflect 元数据 -> NestJS 自动识别"]
  ESB --> BAD["元数据缺失 -> 参数变成 undefined / 报错"]
  ESB --> FIX["显式写法: @Inject(PrismaService) -> 100% 兼容所有工具链"]
```

**资深工程师的黄金习惯**：
- 入口文件顶部始终保留 `import "reflect-metadata";`；
- 凡是需要在 `tsx` / `Vitest` 下直接运行的 NestJS 代码，以及所有面向接口编程的依赖，**一律显式加上 `@Inject(TokenOrClass)`**——既彻底免疫 `esbuild` 元数据缺失坑，又让阅读代码的人一眼看清依赖令牌来源，一举两得！

### 5.2 NestJS 启动期做了哪 3 件事？
1. **扫描模块依赖关系图**：从根模块 `AppModule` 出发，递归遍历所有 `imports`，画出一张“谁依赖谁”的关系网络图（术语称**拓扑图**）；
2. **校验依赖可见性（Fail-Fast）**：检查每个 Controller / Provider 的构造函数依赖是否在“本模块 `providers` + 导入模块的 `exports` + `@Global()` 模块的 `exports`”集合内，少一个立刻拒绝启动；
3. **按先后顺序实例化与生命周期托管**：顺着依赖先后顺序（先创建被依赖的底层对象、再创建依赖它的上层对象，术语称**拓扑顺序**）依次实例化所有 `DEFAULT` 单例并缓存；当进程收到退出信号（开启 `enableShutdownHooks()`）或测试调用 `app.close()` 时，依次触发每个 Provider 的 `onModuleDestroy()` 优雅释放数据库连接。

---

## 6. 实战项目集成（`projects/p4-order-workflow-backend/`）

从本课开始，我们正式启航 Phase 4 旗舰后端项目：**`projects/p4-order-workflow-backend`（企业级电商订单与多级审批后端）**。

> **新术语解释**：**HTTP 平台适配器（`FastifyAdapter` / `NestFactory`）** —— NestJS 并不重复造底层 HTTP 轮子，而是通过“适配器模式”把上层统一的模块/DI/切面架构架接在底层引擎上。使用 `FastifyAdapter` 意味着我们无缝延续了 Phase 3 的 Fastify 5 高性能内核与 `app.inject()` 零端口测试能力。

### 本课新增文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p4-order-workflow-backend/package.json` | 锁定 NestJS 11、`@nestjs/platform-fastify`、Prisma 6、Zod、Vitest 依赖与脚本 |
| `新增` | `projects/p4-order-workflow-backend/tsconfig.json` | 继承 `tsconfig.base.json`，开启装饰器与元数据支持 |
| `新增` | `projects/p4-order-workflow-backend/vitest.config.ts` | Vitest Node 测试环境配置 |
| `新增` | `projects/p4-order-workflow-backend/.env.example` | 本地开发环境变量模板 |
| `新增` | `projects/p4-order-workflow-backend/docker-compose.yml` | 本地 PostgreSQL 16（`5433`）与 Redis 7（`6380`），端口与 P3 彻底隔离 |
| `新增` | `projects/p4-order-workflow-backend/README.md` | P4 项目架构概览与本地验收指南 |
| `新增` | `projects/p4-order-workflow-backend/prisma/schema.prisma` | 预置 `Order`、`OrderItem`、`ApprovalLog` 模型与 Monorepo 隔离 `output` |
| `新增` | `projects/p4-order-workflow-backend/src/config/env.ts` & `.test.ts` | Zod Fail-Fast 配置校验（含 `STORAGE_DRIVER=prisma` 跨字段必检 `DATABASE_URL`） |
| `新增` | `projects/p4-order-workflow-backend/src/prisma/prisma.module.ts` & `prisma.service.ts` | `@Global()` 全局数据库基础设施模块与 `onModuleDestroy()` 优雅断连 |
| `新增` | `projects/p4-order-workflow-backend/src/orders/*` | `ORDER_REPOSITORY` Symbol Token、`InMemoryOrderRepository`、`OrdersService`、`OrdersController`、`OrdersModule` |
| `新增` | `projects/p4-order-workflow-backend/src/health/*` | `HealthController`（`GET /health` 注入 `PrismaService`）与 `HealthModule` |
| `新增` | `projects/p4-order-workflow-backend/src/app.module.ts` & `main.ts` | 根模块总装、`FastifyAdapter` 启动入口与 `app.enableShutdownHooks()` |
| `新增` | `projects/p4-order-workflow-backend/src/app.module.test.ts` | 真实 NestJS + Fastify `app.inject()` 端到端 DI 装配、停机释放与订单闭环测试 |

### 关键设计亮点解析

#### 1. 面向接口 + `Symbol` Token 解耦仓储（`src/orders/orders.module.ts`）
```ts
// projects/p4-order-workflow-backend/src/orders/orders.module.ts
@Module({
  controllers: [OrdersController],
  providers: [
    OrdersService,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
```
这里 `OrdersService` 只通过 `@Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository` 依赖抽象接口。到了 `L28` 接入 PostgreSQL 事务仓储时，只需要把 `useClass` 换成 `PrismaOrderRepository`，`OrdersService` 和 `OrdersController` 的业务代码一行都不用改！

#### 2. 真实 NestJS + Fastify 进程内测试（`src/app.module.test.ts`）
在 `createTestApp()` 中我们调用 `NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), { logger: false })`，随后执行 `await app.init()` 与 `await app.getHttpAdapter().getInstance().ready()`，即可用熟悉的 `app.inject()` 零端口毫秒级测完整条 NestJS + Fastify 管道，并在 `afterEach` 里统一 `await app.close()` 彻底防止测试隔离失效与连接泄漏。

### 项目级验收命令

在仓库根目录依次执行：

```powershell
# 1. 校验 L25 两个最小化独立 Demo
pnpm run verify:lesson -- L25

# 2. 校验 P4 Prisma Schema、严格类型检查与全部自动化测试
$env:DATABASE_URL="postgresql://order_dev:order_dev_only@127.0.0.1:5433/order_workflow_db?schema=public"
pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate
pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck
pnpm --filter @ts-expert/p4-order-workflow-backend run test
```

预期输出：
- `prisma validate`：`The schema at prisma\schema.prisma is valid 🚀`
- `typecheck`：0 错误退出
- `test`：**2 套测试文件、7 条测试 100% 通过**（`env.test.ts` 3 tests + `app.module.test.ts` 4 tests，覆盖健康探针停机释放、订单创建查询、非法金额 400 与空请求体判空 400）

---

## 7. 高频报错与踩坑 FAQ

### Q1：启动时报错 `Nest can't resolve dependencies of the XxxService (?). Please make sure that the argument YyyService at index [0] is available in the ZzzModule module.`
- **根因解析**：`ZzzModule` 的容器作用域里找不到 `YyyService`。
- **一步步修复法**：按“三步核对清单”逐一排查：
  1. `YyyService` 是否已经写进了它所属模块（如 `YyyModule`）的 `providers` 数组？
  2. `YyyModule` 是否把 `YyyService` 写进了 `exports` 数组？
  3. 使用方 `ZzzModule` 的 `imports` 数组里是否引入了 `YyyModule`？

### Q2：在 `tsx` 或 `Vitest` 里运行 NestJS，明明 `providers` 和 `exports` 都配对了，却报 `UnknownDependenciesException` 或构造函数拿到 `undefined`？
- **根因解析**：`tsx` 和 `Vitest` 底层默认使用 `esbuild` 转译 TS，`esbuild` 不会输出 TypeScript 的 `emitDecoratorMetadata`（`design:paramtypes`），导致 NestJS 读不到构造函数参数类型。
- **一步步修复法**：
  1. 确认入口文件和测试文件第一行写了 `import "reflect-metadata";`；
  2. 在构造函数参数前显式加上 `@Inject(PrismaService)` 或 `@Inject(ORDER_REPOSITORY)`，从此彻底摆脱对编译器隐式反射元数据的依赖。

### Q3：写单元测试测试“错误模块配置应该启动失败”时，为什么 Vitest 突然崩溃报 `ERR_IPC_CHANNEL_CLOSED`，而不是断言通过？
- **根因解析**：`NestFactory.create` / `createApplicationContext` 默认配置 `abortOnError: true`，一旦依赖解析失败会直接调用 `process.exit(1)` 杀掉当前测试子进程！
- **一步步修复法**：
  1. 在需要 `try/catch` 或 `expect(...).rejects.toThrow(...)` 捕获初始化异常的场景中，显式传入 `{ logger: false, abortOnError: false }`。

### Q4：遇到 `Circular dependency` 报错，网上说直接加 `forwardRef(() => BService)` 就好了，能直接照抄吗？
- **根因解析**：`forwardRef()` 只是临时止痛药，不是根治方案。A 和 B 互相依赖，90% 说明两者共享的底层职责没有被拆出来。
- **一步步修复法**：
  1. 画出 A 和 B 的调用方向，找出被两边共同需要的底层逻辑，抽离成第三个独立服务 C（例如 `SharedPricingService`）；
  2. 让 A → C、B → C，把环状依赖拉直成**有向无环图（DAG，Directed Acyclic Graph）**——也就是所有依赖箭头只朝一个方向走、绝不绕回起点的健康结构。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请用一句话分别说清 **IoC（控制反转）** 和 **DI（依赖注入）** 的关系，以及为什么说“TypeScript 的 `interface` 不能直接作为 NestJS 的运行时注入键”？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：IoC 是设计原则（把依赖创建和装配的控制权交给外部容器），DI 是实现 IoC 的具体手法（通过构造函数参数等入口由容器把依赖传入）。因为 TypeScript 的 `interface` 仅存在于编译期，编译成 JS 后会被彻底擦除，运行时不存在这个值，所以必须使用 `Symbol`、字符串或 Class 作为实体 Injection Token。
- **原理解析**：理解“编译期擦除 vs 运行时取值”是掌握 TypeScript + NestJS 面向接口注入的关键桥梁。

</details>

**题 2**：为什么企业开发 99% 的业务 Service 都应该保持默认的 `Scope.DEFAULT`（单例）且严禁在实例属性上保存当前请求的用户信息？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：默认单例全应用只创建 1 次，几乎零 GC 内存开销；但正因为所有并发请求共享同一个对象实例，如果在 `this.currentUserId` 这类实例属性上写请求级临时状态，高并发下 A 请求写入的值会被 B 请求瞬间覆盖，造成严重跨用户数据串味。
- **原理解析**：把请求级数据放在函数参数或局部变量中（保存在各自的调用栈帧里），就能既安全隔离又享受单例性能。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 NestJS 代码在启动时必定抛出 `UnknownDependenciesException`，请指出具体漏了哪一行配置并给出修复写法：

```ts
@Injectable()
class NotificationService {
  send(msg: string) { console.log(msg); }
}

@Module({
  providers: [NotificationService],
})
class NotificationModule {}

@Injectable()
class ApprovalService {
  constructor(@Inject(NotificationService) private readonly notifier: NotificationService) {}
}

@Module({
  imports: [NotificationModule],
  providers: [ApprovalService],
})
class ApprovalModule {}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：`NotificationModule` 只把 `NotificationService` 写进了 `providers`，**漏写了 `exports: [NotificationService]`**。由于 NestJS 模块默认封装隔离，`ApprovalModule` 即使 `imports` 了 `NotificationModule`，依然看不到其内部私有 Provider。
- **推荐修复写法**：
```ts
@Module({
  providers: [NotificationService],
  exports: [NotificationService],
})
class NotificationModule {}
```

</details>

**题 4**：请找出下面这个默认单例 Service 中的高危并发 Bug，并说明如何重构修复：

```ts
@Injectable()
export class DiscountService {
  private lastAppliedRate = 1;

  calculateFinalPrice(amountCents: number, isVip: boolean): number {
    this.lastAppliedRate = isVip ? 0.8 : 1;
    return Math.round(amountCents * this.lastAppliedRate);
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：第 3 行的 `private lastAppliedRate` 是挂载在默认单例实例上的可变状态。如果该方法变成 `async`（例如中间夹了一步查库 `await`），VIP 用户把 `this.lastAppliedRate` 改成 `0.8` 后挂起，普通用户紧接着把它改成 `1`，VIP 用户恢复后就会按原价扣款（或反向给普通用户打 8 折）！
- **推荐修复写法**：删除可变实例属性，彻底改为方法内的纯局部变量：
```ts
@Injectable()
export class DiscountService {
  calculateFinalPrice(amountCents: number, isVip: boolean): number {
    const appliedRate = isVip ? 0.8 : 1;
    return Math.round(amountCents * appliedRate);
  }
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p4-order-workflow-backend` 的 `HealthModule` 中新增一个自定义 `Symbol` Token：`APP_BUILD_INFO`，用 `useValue` 注册 `{ version: "0.1.0", framework: "nestjs-fastify" }`，在 `HealthController` 中用 `@Inject(APP_BUILD_INFO)` 注入并随 `GET /health` 一同返回；然后写出 `app.module.test.ts` 中对应的断言。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 定义强类型接口 `AppBuildInfo` 与唯一键 `export const APP_BUILD_INFO = Symbol("APP_BUILD_INFO")`；
  2. 在 `HealthModule` 的 `providers` 中添加 `{ provide: APP_BUILD_INFO, useValue: { version: "0.1.0", framework: "nestjs-fastify" } }`；
  3. 在 `HealthController` 构造函数中追加 `@Inject(APP_BUILD_INFO) private readonly buildInfo: AppBuildInfo` 并返回到响应体；
  4. 在 `app.module.test.ts` 中断言 `response.json().buildInfo` 等于预期对象。
- **参考实现**：
```ts
export interface AppBuildInfo {
  readonly version: string;
  readonly framework: string;
}

export const APP_BUILD_INFO = Symbol("APP_BUILD_INFO");

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: APP_BUILD_INFO,
      useValue: { version: "0.1.0", framework: "nestjs-fastify" } satisfies AppBuildInfo,
    },
  ],
})
export class HealthModule {}

// HealthController 注入并返回 buildInfo
@Controller("health")
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(APP_BUILD_INFO) private readonly buildInfo: AppBuildInfo,
  ) {}

  @Get()
  getHealth() {
    return {
      status: "ok" as const,
      service: "p4-order-workflow-backend" as const,
      storageDriver: this.prisma.getDriver(),
      database: this.prisma.getHealthStatus(),
      buildInfo: this.buildInfo,
    };
  }
}

// app.module.test.ts 断言片段
expect(response.json()).toMatchObject({
  status: "ok",
  buildInfo: { version: "0.1.0", framework: "nestjs-fastify" },
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **IoC 是原则，DI 是手法，容器本质是 `Map`**：把依赖创建权交给外部容器，用 `Symbol`/Class Token 登记与缓存单例，彻底告别手工 `new` 胶水地狱。
2. **模块边界必须严守“先 `exports`，再 `imports`”**：`@Global()` 只留给 `PrismaModule` 这类纯基础设施，绝不滥用给业务模块。
3. **单例 Service 必须无状态**：默认 `Scope.DEFAULT` 全应用共享同一对象，请求级数据一律放在函数参数与局部变量里。
4. **显式 `@Inject()` 免疫工具链坑**：在 `tsx`/`Vitest`（底层 `esbuild`）环境下，`emitDecoratorMetadata` 不会生效，显式 `@Inject()` 是最稳妥的企业级习惯。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 控制反转（`IoC`） | 把“谁来创建和组装依赖”的控制权从业务类反转交给外部容器统一管理 |
| 依赖注入（`DI`） | 实现 IoC 的具体手法：不自己在类里 `new`，而是通过构造函数参数把外部备好的依赖传进来 |
| IoC 容器（IoC Container） | 维护 `Token -> Provider` 字典、递归解析依赖树并管理单例缓存与循环检测的总管家 |
| 依赖令牌与自定义提供者（Injection Token / `@Inject()` / `useValue` / `useClass`） | 在运行时唯一标识依赖的实体工牌，解决 TS `interface` 编译擦除问题并支持测试替换 |
| NestJS 模块与提供者（`@Module` / `Provider` / `@Injectable()` / `@Global()`） | 划分业务封装边界的部门单位，`providers` 默认私有，跨模块须 `exports` + `imports` |
| 提供者作用域（`Scope.DEFAULT` / `Scope.TRANSIENT` / `Scope.REQUEST`） | 控制对象生命周期的策略：全局单例、每次注入新建、每请求新建 |
| 装饰器元数据反射（`reflect-metadata` / `emitDecoratorMetadata`） | `tsc` 将构造函数参数类型写入运行时元数据的机制；`esbuild` 不支持，建议显式 `@Inject()` |
| HTTP 平台适配器（`FastifyAdapter` / `NestFactory`） | 将 NestJS 上层架构架接到底层 Fastify 高性能引擎的转接层 |
| 循环依赖与有向无环图（Circular Dependency / `DAG`） | 模块或服务互相依赖形成的初始化死结，应抽离公共服务拉直为“箭头只朝单向走、不绕回起点”的有向无环图 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期 · 架构边界审查）
- **推荐这样用 AI（绿灯行为）**：
  > “我的 NestJS 启动报了 `UnknownDependenciesException`（粘贴完整报错）。这是相关的 `OrdersModule`、`InventoryModule` 和 `OrdersService` 构造函数代码。请帮我检查到底是漏了 `providers`、`exports`、`imports` 还是 `esbuild` 下缺 `@Inject()`，不要建议我加 `@Global()`。”
  > “请基于我给出的 `OrderRepository` 接口定义，为 `ORDER_REPOSITORY` Token 写一个 `useValue` 内存测试替身工厂，方便我在 Vitest 中隔离测试 `OrdersService`。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 一遇到跨模块注入报错，就听从 AI 偷懒把业务模块统统加上 `@Global()` 掩盖架构设计问题；
  - ❌ 一遇到循环依赖就盲目到处塞 `forwardRef()` 而不思考模块职责拆分。

### 下节预告
现在我们的 P4 订单审批后端已经有了清晰的 NestJS + Fastify 模块地基！但在真实企业后端里，一个 HTTP 请求进来，还要依次穿过日志追踪、登录鉴权、参数校验、响应包装和全局异常兜底——如果每个 Controller 方法都手写一遍，代码又会烂成一团。
下一课 **`L26`：NestJS 请求全管道：Middleware、Guard、Interceptor、Pipe 与 Filter**，我们将可视化一个请求穿透 5 大切面组件的精确洋葱执行顺序，并在 P4 中落地全局 `requestId` 追踪、Zod 校验管道与 RFC 7807 统一异常过滤器！
