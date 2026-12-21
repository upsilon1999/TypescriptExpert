import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

export interface TaskRecord {
  readonly id: string;
  readonly workspaceSlug: string;
  readonly title: string;
  readonly status: "todo" | "in_progress" | "done";
  readonly version: number;
  readonly etag: string;
}

export type CreateResult =
  | { readonly status: 201; readonly replayed: boolean; readonly task: TaskRecord }
  | { readonly status: 409; readonly code: "IDEMPOTENCY_IN_PROGRESS"; readonly message: string }
  | { readonly status: 422; readonly code: "IDEMPOTENCY_PAYLOAD_MISMATCH"; readonly message: string };

export type UpdateResult =
  | { readonly status: 200; readonly task: TaskRecord }
  | { readonly status: 404; readonly code: "TASK_NOT_FOUND" }
  | { readonly status: 409; readonly code: "VERSION_CONFLICT"; readonly latest: TaskRecord };

type IdempotencyEntry =
  | { readonly state: "in_progress"; readonly payloadHash: string; readonly expiresAtMs: number }
  | { readonly state: "completed"; readonly payloadHash: string; readonly expiresAtMs: number; readonly task: TaskRecord };

function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

export class ConcurrencyLabService {
  private seq = 1;
  private readonly tasks = new Map<string, TaskRecord>();
  private readonly idempotencyStore = new Map<string, IdempotencyEntry>();

  /** 反例：无幂等键，弱网超时重试必然重复建单 */
  public createTaskUnsafe(workspaceSlug: string, title: string): TaskRecord {
    const id = `TF-${String(this.seq++).padStart(4, "0")}`;
    const record: TaskRecord = { id, workspaceSlug, title, status: "todo", version: 1, etag: '"v1"' };
    this.tasks.set(id, record);
    return record;
  }

  /** 正解：租户作用域 + 请求体指纹 + 状态机 + TTL 幂等创建 */
  public createTaskIdempotent(
    workspaceSlug: string,
    idempotencyKey: string,
    title: string,
    nowMs = Date.now(),
    ttlMs = 24 * 60 * 60 * 1000,
  ): CreateResult {
    const scopedKey = `${workspaceSlug}:POST:/api/v1/tasks:${idempotencyKey}`;
    const payloadHash = hashPayload({ title });
    const existing = this.idempotencyStore.get(scopedKey);

    if (existing !== undefined && existing.expiresAtMs > nowMs) {
      if (existing.payloadHash !== payloadHash) {
        return {
          status: 422,
          code: "IDEMPOTENCY_PAYLOAD_MISMATCH",
          message: `幂等键 "${idempotencyKey}" 已被用于不同请求体，拒绝复用`,
        };
      }
      if (existing.state === "in_progress") {
        return {
          status: 409,
          code: "IDEMPOTENCY_IN_PROGRESS",
          message: `幂等键 "${idempotencyKey}" 正在处理中，请稍后重试`,
        };
      }
      return { status: 201, replayed: true, task: existing.task };
    }

    this.idempotencyStore.set(scopedKey, { state: "in_progress", payloadHash, expiresAtMs: nowMs + ttlMs });
    const task = this.createTaskUnsafe(workspaceSlug, title);
    this.idempotencyStore.set(scopedKey, { state: "completed", payloadHash, expiresAtMs: nowMs + ttlMs, task });
    return { status: 201, replayed: false, task };
  }

  /** 模拟并发在途占位（用于测试同键并发到达时返回 409） */
  public seedInProgressKey(workspaceSlug: string, idempotencyKey: string, title: string, nowMs = Date.now()): void {
    const scopedKey = `${workspaceSlug}:POST:/api/v1/tasks:${idempotencyKey}`;
    this.idempotencyStore.set(scopedKey, {
      state: "in_progress",
      payloadHash: hashPayload({ title }),
      expiresAtMs: nowMs + 60_000,
    });
  }

  /** 反例：无乐观锁直接覆盖，静默吞掉前一位同事的修改（丢失更新） */
  public updateStatusUnsafe(taskId: string, nextStatus: TaskRecord["status"]): TaskRecord {
    const current = this.tasks.get(taskId);
    if (current === undefined) throw new Error(`工单不存在: ${taskId}`);
    const nextVersion = current.version + 1;
    const updated: TaskRecord = { ...current, status: nextStatus, version: nextVersion, etag: `"v${nextVersion}"` };
    this.tasks.set(taskId, updated);
    return updated;
  }

  /** 正解：基于 ETag / If-Match 的乐观锁更新，过期版本触发 409 并返回最新快照 */
  public updateStatusWithIfMatch(taskId: string, ifMatch: string, nextStatus: TaskRecord["status"]): UpdateResult {
    const current = this.tasks.get(taskId);
    if (current === undefined) return { status: 404, code: "TASK_NOT_FOUND" };
    if (current.etag !== ifMatch) {
      return { status: 409, code: "VERSION_CONFLICT", latest: current };
    }
    return { status: 200, task: this.updateStatusUnsafe(taskId, nextStatus) };
  }
}

export function runDemo(): void {
  const lab = new ConcurrencyLabService();
  console.log("=== 实验 1：弱网重试 — 无幂等键 vs Idempotency-Key ===");
  const dup1 = lab.createTaskUnsafe("acme-eng", "修复登录超时");
  const dup2 = lab.createTaskUnsafe("acme-eng", "修复登录超时");
  console.log(`[反例] 无幂等键重发 2 次 -> 创建了 2 张重复工单: ${dup1.id}, ${dup2.id}`);

  const idem1 = lab.createTaskIdempotent("acme-eng", "req-uuid-001", "接入支付回调");
  const idem2 = lab.createTaskIdempotent("acme-eng", "req-uuid-001", "接入支付回调");
  const idemConflict = lab.createTaskIdempotent("acme-eng", "req-uuid-001", "偷偷改了标题");
  if (idem1.status === 201 && idem2.status === 201) {
    console.log(`[正解] 首次创建: ${idem1.task.id} (replayed=${idem1.replayed})`);
    console.log(`[正解] 同键重放: ${idem2.task.id} (replayed=${idem2.replayed}, ID完全一致=${idem1.task.id === idem2.task.id})`);
  }
  console.log(`[防误用] 同键异参 -> HTTP ${idemConflict.status} ${idemConflict.status !== 201 ? idemConflict.code : ""}`);

  console.log("\n=== 实验 2：多人并发编辑 — 无锁覆盖 vs ETag/If-Match 乐观锁 ===");
  const baseTask = lab.createTaskUnsafe("acme-eng", "重构权限守卫");
  const alice = lab.updateStatusWithIfMatch(baseTask.id, '"v1"', "in_progress");
  const bob = lab.updateStatusWithIfMatch(baseTask.id, '"v1"', "done");
  if (alice.status === 200) {
    console.log(`[Alice 提交] If-Match="v1" -> HTTP 200, 新状态=${alice.task.status}, 新 ETag=${alice.task.etag}`);
  }
  if (bob.status === 409) {
    console.log(`[Bob 并发提交] If-Match="v1" -> HTTP 409 ${bob.code}, 服务端最新状态=${bob.latest.status} (${bob.latest.etag})`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDemo();
}
