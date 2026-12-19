import type { FastifyInstance, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../errors/problem-details.js";
import {
  bookmarkParamsSchema,
  bookmarkResponseSchema,
  paginatedBookmarksResponseSchema,
  parseCreateBookmarkBody,
  parseListBookmarksQuery,
  parseUpdateBookmarkBody,
} from "../schemas/bookmark-schemas.js";
import type { BookmarkService } from "../services/bookmark-service.js";

export interface BookmarkRoutesOptions {
  readonly service: BookmarkService;
}

function getAuthenticatedUserId(request: FastifyRequest): string {
  if (request.authUser === null) {
    throw new UnauthorizedError();
  }
  return request.authUser.userId;
}

/**
 * 书签 REST 路由插件（不包 fastify-plugin，保持 /api/bookmarks 前缀与局部钩子隔离）。
 * 在插件级统一挂载 requireAuth 钩子，所有书签操作严格限定在当前登录用户本人名下。
 */
export async function bookmarkRoutes(
  app: FastifyInstance,
  options: BookmarkRoutesOptions,
): Promise<void> {
  const { service } = options;

  app.addHook("preHandler", app.requireAuth);

  app.get("/", async (request) => {
    const userId = getAuthenticatedUserId(request);
    const query = parseListBookmarksQuery(request.query);
    const page = await service.listBookmarks(userId, query);
    return paginatedBookmarksResponseSchema.parse(page);
  });

  app.post("/", async (request, reply) => {
    const userId = getAuthenticatedUserId(request);
    const input = parseCreateBookmarkBody(request.body);
    const created = await service.createBookmark(userId, input);
    const dto = bookmarkResponseSchema.parse(created);
    return reply
      .code(201)
      .header("Location", `/api/bookmarks/${dto.id}`)
      .send(dto);
  });

  app.get("/:id", async (request) => {
    const userId = getAuthenticatedUserId(request);
    const { id } = bookmarkParamsSchema.parse(request.params);
    const found = await service.getBookmarkById(userId, id);
    return bookmarkResponseSchema.parse(found);
  });

  app.patch("/:id", async (request) => {
    const userId = getAuthenticatedUserId(request);
    const { id } = bookmarkParamsSchema.parse(request.params);
    const input = parseUpdateBookmarkBody(request.body);
    const updated = await service.updateBookmark(userId, id, input);
    return bookmarkResponseSchema.parse(updated);
  });

  app.delete("/:id", async (request, reply) => {
    const userId = getAuthenticatedUserId(request);
    const { id } = bookmarkParamsSchema.parse(request.params);
    await service.deleteBookmark(userId, id);
    return reply.code(204).send();
  });
}
