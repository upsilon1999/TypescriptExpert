import type { FastifyInstance, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../errors/problem-details.js";
import {
  BEARER_SECURITY,
  problemDetailsSchema,
  withOpenApi,
} from "../plugins/openapi.js";
import {
  bookmarkParamsSchema,
  bookmarkResponseSchema,
  createBookmarkBodySchema,
  paginatedBookmarksResponseSchema,
  parseCreateBookmarkBody,
  parseListBookmarksQuery,
  parseUpdateBookmarkBody,
  rawListBookmarksQuerySchema,
  updateBookmarkBodySchema,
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

  app.get(
    "/",
    {
      config: withOpenApi({
        tags: ["Bookmarks"],
        summary: "分页检索当前用户的私有书签",
        description: "支持关键词大小写不敏感检索（q）、多标签 AND 筛选（tag/tags）与 Base64URL 游标分页。",
        security: BEARER_SECURITY,
        querystring: rawListBookmarksQuerySchema,
        responses: {
          200: paginatedBookmarksResponseSchema,
          400: problemDetailsSchema,
          401: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      const userId = getAuthenticatedUserId(request);
      const query = parseListBookmarksQuery(request.query);
      const page = await service.listBookmarks(userId, query);
      return paginatedBookmarksResponseSchema.parse(page);
    },
  );

  app.post(
    "/",
    {
      config: withOpenApi({
        tags: ["Bookmarks"],
        summary: "创建一条私有书签",
        security: BEARER_SECURITY,
        body: createBookmarkBodySchema,
        responses: {
          201: bookmarkResponseSchema,
          401: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request, reply) => {
      const userId = getAuthenticatedUserId(request);
      const input = parseCreateBookmarkBody(request.body);
      const created = await service.createBookmark(userId, input);
      const dto = bookmarkResponseSchema.parse(created);
      return reply
        .code(201)
        .header("Location", `/api/bookmarks/${dto.id}`)
        .send(dto);
    },
  );

  app.get(
    "/:id",
    {
      config: withOpenApi({
        tags: ["Bookmarks"],
        summary: "按 ID 查询单条私有书签",
        description: "仅返回归属于当前用户的书签；不存在或属于他人时统一返回 404 防越权探测。",
        security: BEARER_SECURITY,
        params: bookmarkParamsSchema,
        responses: {
          200: bookmarkResponseSchema,
          401: problemDetailsSchema,
          404: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      const userId = getAuthenticatedUserId(request);
      const { id } = bookmarkParamsSchema.parse(request.params);
      const found = await service.getBookmarkById(userId, id);
      return bookmarkResponseSchema.parse(found);
    },
  );

  app.patch(
    "/:id",
    {
      config: withOpenApi({
        tags: ["Bookmarks"],
        summary: "局部更新单条私有书签",
        description: "仅更新传入的字段（title/url/tags），拒绝空对象或未知字段。",
        security: BEARER_SECURITY,
        params: bookmarkParamsSchema,
        body: updateBookmarkBodySchema,
        responses: {
          200: bookmarkResponseSchema,
          401: problemDetailsSchema,
          404: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      const userId = getAuthenticatedUserId(request);
      const { id } = bookmarkParamsSchema.parse(request.params);
      const input = parseUpdateBookmarkBody(request.body);
      const updated = await service.updateBookmark(userId, id, input);
      return bookmarkResponseSchema.parse(updated);
    },
  );

  app.delete(
    "/:id",
    {
      config: withOpenApi({
        tags: ["Bookmarks"],
        summary: "删除单条私有书签",
        security: BEARER_SECURITY,
        params: bookmarkParamsSchema,
        responses: {
          204: { empty: true, description: "删除成功，无响应体" },
          401: problemDetailsSchema,
          404: problemDetailsSchema,
        },
      }),
    },
    async (request, reply) => {
      const userId = getAuthenticatedUserId(request);
      const { id } = bookmarkParamsSchema.parse(request.params);
      await service.deleteBookmark(userId, id);
      return reply.code(204).send();
    },
  );
}
