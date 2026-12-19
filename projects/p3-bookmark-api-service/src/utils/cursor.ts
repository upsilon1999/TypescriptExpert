import { z } from "zod";
import { InvalidCursorError } from "../errors/problem-details.js";
import type { BookmarkCursor } from "../types/bookmark.js";

const cursorPayloadSchema = z.object({
  createdAt: z.string().datetime({ offset: true }),
  id: z.string().min(1),
});

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * 将 (createdAt, id) 复合排序锚点编码为前端无需关心的 Base64URL 不透明游标。
 */
export function encodeBookmarkCursor(cursor: BookmarkCursor): string {
  const json = JSON.stringify({
    createdAt: cursor.createdAt,
    id: cursor.id,
  });
  return Buffer.from(json, "utf8").toString("base64url");
}

/**
 * 解码并严格校验 Base64URL 游标；任何截断、篡改或非 ISO 时间戳均抛出 InvalidCursorError (400)。
 */
export function decodeBookmarkCursor(rawCursor: string): BookmarkCursor {
  const trimmed = rawCursor.trim();
  if (trimmed.length === 0 || !BASE64URL_PATTERN.test(trimmed)) {
    throw new InvalidCursorError();
  }

  let parsedJson: unknown;
  try {
    const decoded = Buffer.from(trimmed, "base64url").toString("utf8");
    parsedJson = JSON.parse(decoded);
  } catch {
    throw new InvalidCursorError();
  }

  const validated = cursorPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new InvalidCursorError();
  }

  return validated.data;
}
