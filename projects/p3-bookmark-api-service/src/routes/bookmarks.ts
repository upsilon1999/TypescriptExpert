import type { FastifyInstance } from "fastify";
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

/**
 * 书签 REST 路由插件（注意：业务路由插件不要包 fastify-plugin，以保持路径前缀与钩子隔离）。
 * 统一在进门处用 Zod 解析 Params / Querystring / Body，在出门处用响应 DTO Schema 裁剪输出。
 */
export async function bookmarkRoutes(
  app: FastifyInstance,
  options: BookmarkRoutesOptions,
): Promise<void> {
  const { service } = options;

  app.get("/", async (request) => {
    const query = parseListBookmarksQuery(request.query);
    const page = await service.listBookmarks(query);
    return paginatedBookmarksResponseSchema.parse(page);
  });

  app.post("/", async (request, reply) => {
    const input = parseCreateBookmarkBody(request.body);
    const created = await service.createBookmark(input);
    const dto = bookmarkResponseSchema.parse(created);
    return reply
      .code(201)
      .header("Location", `/api/bookmarks/${dto.id}`)
      .send(dto);
  });

  app.get("/:id", async (request) => {
    const { id } = bookmarkParamsSchema.parse(request.params);
    const found = await service.getBookmarkById(id);
    return bookmarkResponseSchema.parse(found);
  });

  app.patch("/:id", async (request) => {
    const { id } = bookmarkParamsSchema.parse(request.params);
    const input = parseUpdateBookmarkBody(request.body);
    const updated = await service.updateBookmark(id, input);
    return bookmarkResponseSchema.parse(updated);
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = bookmarkParamsSchema.parse(request.params);
    await service.deleteBookmark(id);
    return reply.code(204).send();
  });
}
