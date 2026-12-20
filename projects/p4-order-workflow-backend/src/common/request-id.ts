import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";

export const REQUEST_ID_HEADER = "x-request-id";

// 仅允许安全字符与合理长度，防止客户端在请求头中注入换行符（CRLF）或超大垃圾负载
const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export interface RequestIdCarrier extends IncomingMessage {
  requestId?: string;
}

export interface FastifyLikeRequest {
  readonly url: string;
  readonly headers?: Record<string, string | string[] | undefined>;
  readonly raw?: RequestIdCarrier;
}

export function resolveOrCreateRequestId(headerValue: string | string[] | undefined): string {
  const rawValue = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (SAFE_REQUEST_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export function attachRequestId(req: IncomingMessage, requestId: string): void {
  (req as RequestIdCarrier).requestId = requestId;
}

export function getRequestId(request: FastifyLikeRequest): string {
  if (typeof request.raw?.requestId === "string" && request.raw.requestId.length > 0) {
    return request.raw.requestId;
  }
  return resolveOrCreateRequestId(request.headers?.[REQUEST_ID_HEADER]);
}
