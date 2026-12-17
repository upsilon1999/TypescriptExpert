import type { FastifyInstance } from "fastify";
import type { BookmarkService } from "../services/bookmark-service.js";
import { validateCreateBookmarkInput } from "../types/bookmark.js";

export interface BookmarkRoutesOptions {
  readonly service: BookmarkService;
}

interface ListBookmarksQuery {
  readonly tag?: string;
}

interface BookmarkParams {
  readonly id: string;
}

/**
 * 书签 REST 路由插件（注意：业务路由插件不要包 fastify-plugin，以保持路径前缀与钩子隔离）。
 */
export async function bookmarkRoutes(
  app: FastifyInstance,
  options: BookmarkRoutesOptions,
): Promise<void> {
  const { service } = options;

  app.get<{ Querystring: ListBookmarksQuery }>("/", async (request) => {
    return service.listBookmarks(request.query.tag);
  });

  app.post("/", async (request, reply) => {
    const validated = validateCreateBookmarkInput(request.body);
    if (!validated.ok) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: validated.error,
        },
      });
    }

    const created = await service.createBookmark(validated.value);
    return reply
      .code(201)
      .header("Location", `/api/bookmarks/${created.id}`)
      .send(created);
  });

  app.get<{ Params: BookmarkParams }>("/:id", async (request) => {
    return service.getBookmarkById(request.params.id);
  });

  app.delete<{ Params: BookmarkParams }>("/:id", async (request, reply) => {
    await service.deleteBookmark(request.params.id);
    return reply.code(204).send();
  });
}
