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

function main(): void {
  console.log("=== 实验 1：迷你 DI 容器解析与单例缓存 ===");
  const { container, logs } = createDemoContainer();
  const svc1 = container.resolve(TOKENS.ORDER_SERVICE);
  const svc2 = container.resolve(TOKENS.ORDER_SERVICE);
  console.log("两次 resolve 是否同一单例:", svc1 === svc2);
  svc1.placeOrder("ORD-1001", 9900);
  console.log("当前订单总数:", svc1.getTotalCount());
  console.log("收集到的日志:", logs);

  console.log("\n=== 实验 2：零改动业务类注入测试替身 ===");
  const fakeSaved: OrderRecord[] = [];
  const fake = createDemoContainer({ save: (o) => fakeSaved.push(o), count: () => 999 });
  const fakeSvc = fake.container.resolve(TOKENS.ORDER_SERVICE);
  fakeSvc.placeOrder("ORD-FAKE", 100);
  console.log("测试替身捕获订单:", fakeSaved[0]);
  console.log("测试替身固定返回计数:", fakeSvc.getTotalCount());

  console.log("\n=== 实验 3：未注册依赖与循环依赖拦截 ===");
  const broken = new MiniDiContainer();
  try { broken.resolve(TOKENS.ORDER_REPO); } catch (e) { console.log("缺依赖拦截:", (e as Error).message); }
  const a = createToken<string>("A"), b = createToken<string>("B");
  broken.registerFactory(a, (c) => c.resolve(b)).registerFactory(b, (c) => c.resolve(a));
  try { broken.resolve(a); } catch (e) { console.log("循环依赖拦截:", (e as Error).message); }
}

if (process.argv[1]?.includes("index.ts")) main();
