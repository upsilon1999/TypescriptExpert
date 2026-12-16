import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  DEFAULT_MAX_BODY_BYTES,
  HttpPayloadError,
  readJsonBody,
} from "./http/body-parser.js";
import { sendError, sendJson, sendNoContent } from "./http/response.js";
import {
  type BookmarkRecord,
  validateCreateBookmarkInput,
} from "./types/bookmark.js";

export interface BookmarkServerOptions {
  readonly maxBodyBytes?: number;
}

const BOOKMARK_ITEM_PREFIX = "/api/bookmarks/";

function extractBookmarkId(pathname: string): string | null {
  if (!pathname.startsWith(BOOKMARK_ITEM_PREFIX)) {
    return null;
  }
  const rawId = pathname.slice(BOOKMARK_ITEM_PREFIX.length);
  if (rawId.length === 0 || rawId.includes("/")) {
    return null;
  }
  try {
    return decodeURIComponent(rawId);
  } catch {
    return null;
  }
}

export function createBookmarkServer(options?: BookmarkServerOptions): Server {
  const maxBodyBytes = options?.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const bookmarks = new Map<string, BookmarkRecord>();
  let sequence = 1;

  async function handleRequest(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const method = req.method ?? "GET";

    if (url.pathname === "/health") {
      if (method !== "GET") {
        sendError(res, 405, "METHOD_NOT_ALLOWED", "健康检查仅支持 GET 方法", {
          Allow: "GET",
        });
        return;
      }
      sendJson(res, 200, {
        status: "ok",
        service: "p3-bookmark-api-service",
        runtime: "raw-node-http",
      });
      return;
    }

    if (url.pathname === "/api/bookmarks") {
      if (method === "GET") {
        const tagFilter = url.searchParams.get("tag")?.trim();
        const allItems = Array.from(bookmarks.values());
        const items =
          tagFilter !== undefined && tagFilter.length > 0
            ? allItems.filter((item) => item.tags.includes(tagFilter))
            : allItems;
        sendJson(res, 200, { total: items.length, items });
        return;
      }

      if (method === "POST") {
        const rawBody = await readJsonBody(req, maxBodyBytes);
        const validated = validateCreateBookmarkInput(rawBody);
        if (!validated.ok) {
          sendError(res, 400, "VALIDATION_ERROR", validated.error);
          return;
        }
        const record: BookmarkRecord = {
          id: `bm_${sequence++}`,
          title: validated.value.title,
          url: validated.value.url,
          tags: validated.value.tags,
          createdAt: new Date().toISOString(),
        };
        bookmarks.set(record.id, record);
        sendJson(res, 201, record, {
          Location: `/api/bookmarks/${record.id}`,
        });
        return;
      }

      sendError(
        res,
        405,
        "METHOD_NOT_ALLOWED",
        "/api/bookmarks 仅支持 GET 与 POST 方法",
        { Allow: "GET, POST" },
      );
      return;
    }

    const bookmarkId = extractBookmarkId(url.pathname);
    if (bookmarkId !== null) {
      if (method === "GET") {
        const found = bookmarks.get(bookmarkId);
        if (found === undefined) {
          sendError(res, 404, "BOOKMARK_NOT_FOUND", `未找到书签 ${bookmarkId}`);
          return;
        }
        sendJson(res, 200, found);
        return;
      }

      if (method === "DELETE") {
        const deleted = bookmarks.delete(bookmarkId);
        if (!deleted) {
          sendError(res, 404, "BOOKMARK_NOT_FOUND", `未找到书签 ${bookmarkId}`);
          return;
        }
        sendNoContent(res);
        return;
      }

      sendError(
        res,
        405,
        "METHOD_NOT_ALLOWED",
        "/api/bookmarks/:id 仅支持 GET 与 DELETE 方法",
        { Allow: "GET, DELETE" },
      );
      return;
    }

    sendError(res, 404, "ROUTE_NOT_FOUND", `未找到接口路径 ${url.pathname}`);
  }

  return createServer((req, res) => {
    void handleRequest(req, res).catch((error: unknown) => {
      if (error instanceof HttpPayloadError) {
        if (!res.headersSent) {
          const extraHeaders =
            error.statusCode === 413 || error.statusCode === 415
              ? { Connection: "close" }
              : undefined;
          sendError(res, error.statusCode, error.code, error.message, extraHeaders);
        }
        return;
      }

      console.error("[p3-bookmark-api-service] 未捕获异常:", error);
      if (!res.headersSent) {
        sendError(res, 500, "INTERNAL_SERVER_ERROR", "服务器内部错误");
      }
    });
  });
}
