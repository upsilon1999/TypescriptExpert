import { Inject, Injectable } from "@nestjs/common";
import { AUDIT_LOG_REPOSITORY, type AuditLogRepository } from "./audit.repository.js";
import type {
  AuditChainVerification,
  AuditLogEntry,
  RecordAuditInput,
} from "./audit.types.js";

const SENSITIVE_KEY_PATTERN = /(password|secret|token|authorization|apikey|api_key)/i;
const MAX_SANITIZE_DEPTH = 10;

function sanitizeValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth >= MAX_SANITIZE_DEPTH) {
    return "[MAX_DEPTH_EXCEEDED]";
  }
  if (seen.has(value)) {
    return "[CIRCULAR]";
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, seen));
  }

  const clean: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    clean[key] = SENSITIVE_KEY_PATTERN.test(key)
      ? "[REDACTED]"
      : sanitizeValue(nested, depth + 1, seen);
  }
  return clean;
}

function sanitizeSnapshot(
  snapshot: Readonly<Record<string, unknown>> | undefined,
): Readonly<Record<string, unknown>> | undefined {
  if (!snapshot) {
    return undefined;
  }
  return sanitizeValue(snapshot, 0, new WeakSet<object>()) as Readonly<Record<string, unknown>>;
}

@Injectable()
export class AuditService {
  constructor(
    @Inject(AUDIT_LOG_REPOSITORY) private readonly repo: AuditLogRepository,
  ) {}

  record(input: RecordAuditInput): AuditLogEntry {
    const beforeSnapshot = sanitizeSnapshot(input.beforeSnapshot);
    const afterSnapshot = sanitizeSnapshot(input.afterSnapshot);
    return this.repo.append({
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
    });
  }

  listAll(): {
    readonly items: readonly AuditLogEntry[];
    readonly chainVerification: AuditChainVerification;
  } {
    const items = this.repo.findAll();
    return {
      items,
      chainVerification: this.repo.verifyChain(items),
    };
  }

  verifyChain(entries?: readonly AuditLogEntry[]): AuditChainVerification {
    return this.repo.verifyChain(entries);
  }
}
