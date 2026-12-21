import { AsyncLocalStorage } from "node:async_hooks";
import { pathToFileURL } from "node:url";

export interface TenantContext {
  readonly tenantId: string;
  readonly actorId: string;
}

export interface TaskRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly title: string;
}

export class TenantContextMissingError extends Error {
  public constructor(operation: string) {
    super(`拒绝执行 ${operation}：缺少可信租户上下文（Fail-Closed 熔断）`);
    this.name = "TenantContextMissingError";
  }
}

// 实验 1（反例）：模块顶层全局变量在并发 await 下必然串租户
let unsafeGlobalTenantId: string | null = null;
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function runUnsafeGlobalRequest(
  tenantId: string,
  waitMs: number,
): Promise<{ readonly expected: string; readonly actual: string | null }> {
  unsafeGlobalTenantId = tenantId;
  await delay(waitMs);
  return { expected: tenantId, actual: unsafeGlobalTenantId };
}

// 实验 2 & 3（正例）：AsyncLocalStorage + Fail-Closed 强制隔离仓储
const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenantContext<T>(context: TenantContext, fn: () => T): T {
  return tenantStorage.run(context, fn);
}

export function requireTenantContext(operation: string): TenantContext {
  const ctx = tenantStorage.getStore();
  if (ctx === undefined) {
    throw new TenantContextMissingError(operation);
  }
  return ctx;
}

export class TenantScopedTaskStore {
  private readonly records = new Map<string, TaskRecord>();

  public seedUnsafe(records: readonly TaskRecord[]): void {
    for (const record of records) {
      this.records.set(record.id, record);
    }
  }

  public listAll(): readonly TaskRecord[] {
    const tenant = requireTenantContext("TaskStore.listAll");
    return [...this.records.values()].filter((r) => r.tenantId === tenant.tenantId);
  }

  public findById(id: string): TaskRecord | undefined {
    const tenant = requireTenantContext("TaskStore.findById");
    const record = this.records.get(id);
    // 隐蔽式 404 隔离：非本租户记录一律返回 undefined，拒绝泄露存在性
    if (record === undefined || record.tenantId !== tenant.tenantId) {
      return undefined;
    }
    return record;
  }

  public async readAfterAsyncIo(id: string, waitMs: number): Promise<TaskRecord | undefined> {
    await delay(waitMs);
    return this.findById(id);
  }
}

async function main(): Promise<void> {
  console.log("=== 实验 1（反例）：模块全局变量在并发 await 下导致跨公司串数据 ===");
  const [acmeUnsafe, betaUnsafe] = await Promise.all([
    runUnsafeGlobalRequest("acme", 25),
    runUnsafeGlobalRequest("beta", 5),
  ]);
  console.log(`请求 A (acme) 实际读到的租户: ${acmeUnsafe.actual}（严重串味！）`);
  console.log(`请求 B (beta) 实际读到的租户: ${betaUnsafe.actual}`);

  const store = new TenantScopedTaskStore();
  store.seedUnsafe([
    { id: "TF-0001", tenantId: "acme", title: "Acme 核心结算重构" },
    { id: "TF-0002", tenantId: "beta", title: "Beta 机密新品发布" },
  ]);

  console.log("\n=== 实验 2（正例）：AsyncLocalStorage 并发租户上下文零串味 ===");
  const [acmeTask, betaTask] = await Promise.all([
    runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () => store.readAfterAsyncIo("TF-0001", 25)),
    runWithTenantContext({ tenantId: "beta", actorId: "u-bob" }, () => store.readAfterAsyncIo("TF-0002", 5)),
  ]);
  console.log(`请求 A (acme) 读到工单: ${acmeTask?.id} -> ${acmeTask?.title}`);
  console.log(`请求 B (beta) 读到工单: ${betaTask?.id} -> ${betaTask?.title}`);

  console.log("\n=== 实验 3（正例）：Fail-Closed 强制隔离（跨租户隐蔽 404 + 无上下文熔断）===");
  const crossRead = runWithTenantContext({ tenantId: "acme", actorId: "u-alice" }, () => store.findById("TF-0002"));
  console.log(`acme 尝试按 ID 偷看 beta 工单 TF-0002 -> ${String(crossRead)}（隐蔽 404）`);
  try {
    store.listAll();
  } catch (err) {
    if (err instanceof TenantContextMissingError) {
      console.log(`无租户上下文直接查询 -> 已拦截: ${err.message}`);
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
