import type { ServerResponse } from "node:http";

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders?: Readonly<Record<string, string>>,
): void {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

export function sendNoContent(res: ServerResponse): void {
  res.writeHead(204);
  res.end();
}

export function sendError(
  res: ServerResponse,
  statusCode: number,
  code: string,
  message: string,
  extraHeaders?: Readonly<Record<string, string>>,
): void {
  sendJson(res, statusCode, { error: { code, message } }, extraHeaders);
}
