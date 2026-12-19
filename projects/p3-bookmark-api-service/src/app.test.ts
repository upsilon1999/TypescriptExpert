import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildBookmarkApp, type BuildBookmarkAppOptions } from "./app.js";
import { PROBLEM_JSON_CONTENT_TYPE } from "./errors/problem-details.js";
import type { BookmarkRepository } from "./repositories/bookmark-repository.js";

describe("P3 Fastify 5 书签 API 服务 (L22 校验、RFC 7807 与游标分页检索)", () => {
  const activeApps: FastifyInstance[] = [];

  afterEach(async () => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app !== undefined) {
        await app.close();
      }
    }
  });

  function createTestApp(options?: BuildBookmarkAppOptions): FastifyInstance {
    const app = buildBookmarkApp(options);
    activeApps.push(app);
    return app;
  }

  it("GET /health 应返回 200 OK、Fastify 运行时标识与 x-response-time 耗时头", async () => {
    const app = createTestApp();
    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("application/json; charset=utf-8");
    expect(res.headers["x-response-time"]).toMatch(/^\d+\.\d{2}ms$/);
    expect(res.json()).toEqual({
      status: "ok",
      service: "p3-bookmark-api-service",
      runtime: "fastify",
    });
  });

  it("POST / GET / PATCH / DELETE 完整 CRUD 闭环应正常，且 PATCH 支持局部更新与清空标签", async () => {
    const app = createTestApp();

    const createRes = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: {
        title: "Fastify 官方文档",
        url: "https://fastify.dev/docs/latest/",
        tags: ["fastify", "backend", "fastify"],
      },
    });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.headers["location"]).toBe("/api/bookmarks/bm_0001");
    expect(createRes.json()).toMatchObject({
      id: "bm_0001",
      title: "Fastify 官方文档",
      url: "https://fastify.dev/docs/latest/",
      tags: ["fastify", "backend"],
    });

    // 局部更新仅改标题，保留原有 url 和 tags
    const patchTitleRes = await app.inject({
      method: "PATCH",
      url: "/api/bookmarks/bm_0001",
      payload: { title: "Fastify 5 官方指南" },
    });
    expect(patchTitleRes.statusCode).toBe(200);
    expect(patchTitleRes.json()).toMatchObject({
      id: "bm_0001",
      title: "Fastify 5 官方指南",
      url: "https://fastify.dev/docs/latest/",
      tags: ["fastify", "backend"],
    });

    // 显式传 tags: [] 应清空标签
    const clearTagsRes = await app.inject({
      method: "PATCH",
      url: "/api/bookmarks/bm_0001",
      payload: { tags: [] },
    });
    expect(clearTagsRes.statusCode).toBe(200);
    expect(clearTagsRes.json()).toMatchObject({
      id: "bm_0001",
      title: "Fastify 5 官方指南",
      tags: [],
    });

    // 空 PATCH 对象与未知字段应被 Zod 拦截返回 RFC 7807 400
    const emptyPatchRes = await app.inject({
      method: "PATCH",
      url: "/api/bookmarks/bm_0001",
      payload: {},
    });
    expect(emptyPatchRes.statusCode).toBe(400);
    expect(emptyPatchRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(emptyPatchRes.json()).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
    });

    const firstDelete = await app.inject({
      method: "DELETE",
      url: "/api/bookmarks/bm_0001",
    });
    expect(firstDelete.statusCode).toBe(204);
    expect(firstDelete.body).toBe("");

    const secondDelete = await app.inject({
      method: "DELETE",
      url: "/api/bookmarks/bm_0001",
    });
    expect(secondDelete.statusCode).toBe(404);
    expect(secondDelete.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(secondDelete.json()).toMatchObject({
      type: "https://api.bookmark.local/problems/bookmark-not-found",
      title: "Not Found",
      status: 404,
      code: "BOOKMARK_NOT_FOUND",
      detail: "未找到书签 bm_0001",
      instance: "/api/bookmarks/bm_0001",
    });
  });

  it("GET /api/bookmarks 应支持多标签 AND 筛选、大小写不敏感关键词搜索与完整游标翻页", async () => {
    const app = createTestApp();

    const seeds = [
      { title: "TypeScript 5.8 手册", url: "https://www.typescriptlang.org/", tags: ["ts", "docs"] },
      { title: "Prisma 6 迁移指南", url: "https://www.prisma.io/docs", tags: ["ts", "backend", "db"] },
      { title: "Fastify 插件架构", url: "https://fastify.dev/", tags: ["ts", "backend"] },
      { title: "PostgreSQL 索引调优", url: "https://www.postgresql.org/", tags: ["backend", "db"] },
      { title: "Zod 边界校验实战", url: "https://zod.dev/", tags: ["ts", "backend"] },
    ];

    for (const seed of seeds) {
      await app.inject({ method: "POST", url: "/api/bookmarks", payload: seed });
    }

    // 1. 多标签 AND 筛选：同时具备 ts 与 backend 的书签共 3 条（bm_0005, bm_0003, bm_0002）
    const page1Res = await app.inject({
      method: "GET",
      url: "/api/bookmarks?tags=ts,backend&limit=2",
    });
    expect(page1Res.statusCode).toBe(200);
    const page1 = page1Res.json<{
      items: { id: string; title: string }[];
      pageInfo: { limit: number; hasMore: boolean; nextCursor: string | null };
    }>();
    expect(page1.items.map((x) => x.id)).toEqual(["bm_0005", "bm_0003"]);
    expect(page1.pageInfo.limit).toBe(2);
    expect(page1.pageInfo.hasMore).toBe(true);
    expect(page1.pageInfo.nextCursor).toBeTypeOf("string");

    // 2. 携带 nextCursor 翻第 2 页，应精确返回最后 1 条且 hasMore=false
    const page2Res = await app.inject({
      method: "GET",
      url: `/api/bookmarks?tags=ts,backend&limit=2&cursor=${page1.pageInfo.nextCursor}`,
    });
    expect(page2Res.statusCode).toBe(200);
    const page2 = page2Res.json<{
      items: { id: string }[];
      pageInfo: { hasMore: boolean; nextCursor: string | null };
    }>();
    expect(page2.items.map((x) => x.id)).toEqual(["bm_0002"]);
    expect(page2.pageInfo.hasMore).toBe(false);
    expect(page2.pageInfo.nextCursor).toBeNull();

    // 3. 大小写不敏感关键词搜索（命中 URL 或标题）
    const searchRes = await app.inject({
      method: "GET",
      url: "/api/bookmarks?q=PRISMA",
    });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.json()).toMatchObject({
      items: [{ id: "bm_0002", title: "Prisma 6 迁移指南" }],
      pageInfo: { hasMore: false, nextCursor: null },
    });
  });

  it("应以 RFC 7807 拦截非法参数、坏游标、415/413/400/404 以及脱敏后的 500 未知异常", async () => {
    const app = createTestApp({ bodyLimitBytes: 128 });

    const badLimit = await app.inject({
      method: "GET",
      url: "/api/bookmarks?limit=abc",
    });
    expect(badLimit.statusCode).toBe(400);
    expect(badLimit.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(badLimit.json()).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      errors: [{ field: "limit" }],
    });

    const badCursor = await app.inject({
      method: "GET",
      url: "/api/bookmarks?cursor=broken-token",
    });
    expect(badCursor.statusCode).toBe(400);
    expect(badCursor.json()).toMatchObject({
      status: 400,
      code: "INVALID_CURSOR",
    });

    const wrongType = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { "content-type": "application/xml" },
      payload: "<bookmark><title>hello</title></bookmark>",
    });
    expect(wrongType.statusCode).toBe(415);
    expect(wrongType.json()).toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE" });

    const brokenJson = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    expect(brokenJson.statusCode).toBe(400);
    expect(brokenJson.json()).toMatchObject({ code: "INVALID_JSON" });

    const unsafeUrl = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: { title: "XSS 链接", url: "javascript:alert(1)" },
    });
    expect(unsafeUrl.statusCode).toBe(400);
    expect(unsafeUrl.json()).toMatchObject({
      code: "VALIDATION_ERROR",
      errors: [{ field: "url" }],
    });

    const tooLarge = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: { title: "超长书签".repeat(30), url: "https://example.com" },
    });
    expect(tooLarge.statusCode).toBe(413);
    expect(tooLarge.json()).toMatchObject({ code: "PAYLOAD_TOO_LARGE" });

    const notFound = await app.inject({ method: "GET", url: "/api/unknown" });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(notFound.json()).toMatchObject({ code: "ROUTE_NOT_FOUND" });

    // 模拟仓储抛出含数据库敏感凭据的未知异常 -> 必须脱敏返回 500
    const crashingRepo: BookmarkRepository = {
      async findPage() {
        throw new Error('FATAL: password failed for user "db_secret_admin"');
      },
      async findById() {
        return null;
      },
      async create() {
        throw new Error("not implemented");
      },
      async updateById() {
        return null;
      },
      async deleteById() {
        return false;
      },
    };
    const crashApp = createTestApp({ repository: crashingRepo });
    const crashRes = await crashApp.inject({ method: "GET", url: "/api/bookmarks" });
    expect(crashRes.statusCode).toBe(500);
    expect(crashRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(crashRes.body).not.toContain("db_secret_admin");
    expect(crashRes.json()).toMatchObject({
      status: 500,
      code: "INTERNAL_SERVER_ERROR",
      detail: "服务器内部开小差了，请稍后重试",
    });
  });

  it("真实 TCP 端口监听 (listen port 0) + fetch() 全链路通信应正常", async () => {
    const app = createTestApp();
    const baseUrl = await app.listen({ host: "127.0.0.1", port: 0 });
    const res = await fetch(`${baseUrl}/health`);

    expect(res.status).toBe(200);
    expect(res.headers.get("x-response-time")).toMatch(/^\d+\.\d{2}ms$/);
    expect(await res.json()).toEqual({
      status: "ok",
      service: "p3-bookmark-api-service",
      runtime: "fastify",
    });
  });
});
