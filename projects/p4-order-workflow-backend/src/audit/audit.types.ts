import type { Role } from "../auth/auth.types.js";

export type AuditOutcome = "SUCCESS" | "DENIED";

export type AuditAction =
  | "ORDER_CREATED"
  | "ORDER_VIEW_DENIED"
  | "ORDER_APPROVED"
  | "ORDER_APPROVE_DENIED"
  | "ORDER_REJECTED"
  | "ORDER_REJECT_DENIED"
  | "ORDER_AUTO_CANCELLED";

export interface AuditLogEntry {
  readonly id: string;
  readonly seq: number;
  readonly requestId: string;
  readonly actorId: string;
  readonly actorRole: Role;
  readonly action: AuditAction;
  readonly resourceType: "ORDER";
  readonly resourceId: string;
  readonly outcome: AuditOutcome;
  readonly reason?: string;
  readonly beforeSnapshot?: Readonly<Record<string, unknown>>;
  readonly afterSnapshot?: Readonly<Record<string, unknown>>;
  readonly prevHash: string;
  readonly entryHash: string;
  readonly createdAt: string;
}

export interface RecordAuditInput {
  readonly requestId: string;
  readonly actorId: string;
  readonly actorRole: Role;
  readonly action: AuditAction;
  readonly resourceType: "ORDER";
  readonly resourceId: string;
  readonly outcome: AuditOutcome;
  readonly reason?: string;
  readonly beforeSnapshot?: Readonly<Record<string, unknown>>;
  readonly afterSnapshot?: Readonly<Record<string, unknown>>;
}

export type AuditChainVerification =
  | { readonly valid: true; readonly totalEntries: number }
  | { readonly valid: false; readonly totalEntries: number; readonly brokenAtSeq: number };
