import type { IncomingMessage } from "node:http";

export type HttpPayloadErrorCode =
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "INVALID_JSON";

export class HttpPayloadError extends Error {
  readonly statusCode: 400 | 413 | 415;
  readonly code: HttpPayloadErrorCode;

  constructor(
    statusCode: 400 | 413 | 415,
    code: HttpPayloadErrorCode,
    message: string,
    cause?: unknown,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "HttpPayloadError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

function isJsonContentType(headerValue: string | undefined): boolean {
  if (headerValue === undefined) {
    return false;
  }
  const mediaType = headerValue.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

export async function readJsonBody(
  req: IncomingMessage,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES,
): Promise<unknown> {
  if (!isJsonContentType(req.headers["content-type"])) {
    throw new HttpPayloadError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "请求头 Content-Type 必须为 application/json",
    );
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
    totalBytes += buf.byteLength;
    if (totalBytes > maxBytes) {
      throw new HttpPayloadError(
        413,
        "PAYLOAD_TOO_LARGE",
        `请求体体积超过上限 ${maxBytes} 字节`,
      );
    }
    chunks.push(buf);
  }

  const rawText = Buffer.concat(chunks, totalBytes).toString("utf8").trim();
  if (rawText.length === 0) {
    throw new HttpPayloadError(400, "INVALID_JSON", "请求体不能为空，请传入合法 JSON");
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch (error) {
    throw new HttpPayloadError(
      400,
      "INVALID_JSON",
      "请求体不是合法的 JSON 格式",
      error,
    );
  }
}
