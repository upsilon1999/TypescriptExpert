import { createHash } from "node:crypto";

export interface IdempotencyScope {
  readonly workspaceSlug: string;
  readonly method: string;
  readonly path: string;
  readonly key: string;
}

export interface CachedIdempotentResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

type IdempotencyRecord =
  | {
      readonly state: "in_progress";
      readonly payloadHash: string;
      readonly expiresAtMs: number;
    }
  | {
      readonly state: "completed";
      readonly payloadHash: string;
      readonly expiresAtMs: number;
      readonly response: CachedIdempotentResponse;
    };

export type IdempotencyBeginResult =
  | {
      readonly outcome: "proceed";
      readonly scopedKey: string;
      readonly payloadHash: string;
      readonly expiresAtMs: number;
    }
  | {
      readonly outcome: "replay";
      readonly response: CachedIdempotentResponse;
    }
  | {
      readonly outcome: "conflict_payload";
      readonly message: string;
    }
  | {
      readonly outcome: "in_progress";
      readonly message: string;
    };

/** 对 JSON 载荷执行键序无关的稳定序列化，避免字段顺序不同导致误判指纹不一致 */
function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "undefined";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableSerialize(v)}`).join(",")}}`;
}

export function computePayloadFingerprint(payload: unknown): string {
  return createHash("sha256").update(stableSerialize(payload)).digest("hex");
}

/**
 * 多租户作用域幂等键存储（生产环境可无缝替换为 PostgreSQL 唯一约束表或 Redis SET NX EX）：
 * 1. 复合作用域键：(workspaceSlug, method, path, idempotencyKey)，跨租户绝对隔离
 * 2. 载荷指纹比对：同键异参返回 422，杜绝误用旧键导致的“张冠李戴”
 * 3. 在途状态保护：同键并发到达返回 409，避免穿透双写
 * 4. TTL 过期策略：防止内存/表体积无限增长
 */
export class IdempotencyStore {
  private readonly records = new Map<string, IdempotencyRecord>();

  public constructor(private readonly defaultTtlMs = 24 * 60 * 60 * 1000) {}

  public begin(
    scope: IdempotencyScope,
    rawBody: unknown,
    nowMs = Date.now(),
    ttlMs = this.defaultTtlMs,
  ): IdempotencyBeginResult {
    const scopedKey = `${scope.workspaceSlug}:${scope.method.toUpperCase()}:${scope.path}:${scope.key}`;
    const payloadHash = computePayloadFingerprint(rawBody);
    const existing = this.records.get(scopedKey);

    if (existing !== undefined) {
      if (existing.expiresAtMs <= nowMs) {
        this.records.delete(scopedKey);
      } else if (existing.payloadHash !== payloadHash) {
        return {
          outcome: "conflict_payload",
          message: `幂等键 "${scope.key}" 已绑定不同请求载荷，禁止复用`,
        };
      } else if (existing.state === "in_progress") {
        return {
          outcome: "in_progress",
          message: `幂等键 "${scope.key}" 正在处理中，请稍候重试`,
        };
      } else {
        return {
          outcome: "replay",
          response: existing.response,
        };
      }
    }

    const expiresAtMs = nowMs + ttlMs;
    this.records.set(scopedKey, {
      state: "in_progress",
      payloadHash,
      expiresAtMs,
    });
    return { outcome: "proceed", scopedKey, payloadHash, expiresAtMs };
  }

  public complete(
    scopedKey: string,
    payloadHash: string,
    expiresAtMs: number,
    response: CachedIdempotentResponse,
  ): void {
    // 仅缓存确定性结果（非 5xx 临时故障），避免把短暂服务抖动永久固化
    if (response.status >= 500) {
      this.records.delete(scopedKey);
      return;
    }
    this.records.set(scopedKey, {
      state: "completed",
      payloadHash,
      expiresAtMs,
      response,
    });
  }

  public release(scopedKey: string): void {
    this.records.delete(scopedKey);
  }
}
