import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  AuditChainVerification,
  AuditLogEntry,
  RecordAuditInput,
} from "./audit.types.js";

export const AUDIT_LOG_REPOSITORY = Symbol("AUDIT_LOG_REPOSITORY");
const GENESIS_HASH = "GENESIS";

/**
 * 不可篡改审计仓储契约（Append-Only）：
 * 刻意不声明 update / delete 方法，从 TypeScript 接口边界防止业务代码误改历史审计证据。
 */
export interface AuditLogRepository {
  append(input: RecordAuditInput): AuditLogEntry;
  findAll(): readonly AuditLogEntry[];
  findByResource(resourceId: string): readonly AuditLogEntry[];
  verifyChain(entries?: readonly AuditLogEntry[]): AuditChainVerification;
}

function computeAuditHash(payload: Omit<AuditLogEntry, "entryHash">): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function deepCloneAndFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    const clonedArray = value.map((item) => deepCloneAndFreeze(item));
    return Object.freeze(clonedArray) as unknown as T;
  }
  const clonedObj: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    clonedObj[key] = deepCloneAndFreeze(nested);
  }
  return Object.freeze(clonedObj) as unknown as T;
}

function freezeSnapshot(
  snapshot: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> | undefined {
  if (!snapshot) {
    return undefined;
  }
  return deepCloneAndFreeze(snapshot);
}

@Injectable()
export class InMemoryAuditLogRepository implements AuditLogRepository {
  private readonly entries: AuditLogEntry[] = [];

  append(input: RecordAuditInput): AuditLogEntry {
    const seq = this.entries.length + 1;
    const prevHash = this.entries.at(-1)?.entryHash ?? GENESIS_HASH;
    const beforeSnapshot = freezeSnapshot(input.beforeSnapshot);
    const afterSnapshot = freezeSnapshot(input.afterSnapshot);

    const base: Omit<AuditLogEntry, "entryHash"> = {
      id: `aud_${seq}`,
      seq,
      requestId: input.requestId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      outcome: input.outcome,
      ...(input.reason !== undefined ? { reason: input.reason } : {}),
      ...(beforeSnapshot !== undefined ? { beforeSnapshot } : {}),
      ...(afterSnapshot !== undefined ? { afterSnapshot } : {}),
      prevHash,
      createdAt: new Date().toISOString(),
    };

    const entry: AuditLogEntry = Object.freeze({
      ...base,
      entryHash: computeAuditHash(base),
    });
    this.entries.push(entry);
    return entry;
  }

  findAll(): readonly AuditLogEntry[] {
    return [...this.entries];
  }

  findByResource(resourceId: string): readonly AuditLogEntry[] {
    return this.entries.filter((entry) => entry.resourceId === resourceId);
  }

  verifyChain(entries: readonly AuditLogEntry[] = this.entries): AuditChainVerification {
    let expectedPrevHash = GENESIS_HASH;
    for (const entry of entries) {
      const { entryHash, ...base } = entry;
      if (entry.prevHash !== expectedPrevHash || computeAuditHash(base) !== entryHash) {
        return {
          valid: false,
          totalEntries: entries.length,
          brokenAtSeq: entry.seq,
        };
      }
      expectedPrevHash = entryHash;
    }
    return {
      valid: true,
      totalEntries: entries.length,
    };
  }
}
