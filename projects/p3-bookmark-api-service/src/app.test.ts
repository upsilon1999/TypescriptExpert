import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildBookmarkApp, type BuildBookmarkAppOptions } from "./app.js";

describe("P3 Fastify 5 书签 API 服务 (L20)", () => {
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

  it("POST /api/bookmarks 创建书签后应支持列表查询、?tag 筛选与单条详情查询", async () => {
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
    expect(createRes.headers["location"]).toBe("/api/bookmarks/bm_1");
    expect(createRes.headers["x-response-time"]).toMatch(/^\d+\.\d{2}ms$/);
    expect(createRes.json()).toMatchObject({
      id: "bm_1",
      title: "Fastify 官方文档",
      url: "https://fastify.dev/docs/latest/",
      tags: ["fastify", "backend"],
    });

    const listRes = await app.inject({
      method: "GET",
      url: "/api/bookmarks?tag=backend",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()).toMatchObject({
      total: 1,
      items: [{ id: "bm_1", title: "Fastify 官方文档" }],
    });

    const detailRes = await app.inject({
      method: "GET",
      url: "/api/bookmarks/bm_1",
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json()).toMatchObject({ id: "bm_1" });
  });

  it("DELETE /api/bookmarks/:id 连续执行两次应满足幂等性：首次 204、再次 404", async () => {
    const app = createTestApp();

    await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: {
        title: "TypeScript 手册",
        url: "https://www.typescriptlang.org/",
      },
    });

    const firstDelete = await app.inject({
      method: "DELETE",
      url: "/api/bookmarks/bm_1",
    });
    expect(firstDelete.statusCode).toBe(204);
    expect(firstDelete.body).toBe("");

    const secondDelete = await app.inject({
      method: "DELETE",
      url: "/api/bookmarks/bm_1",
    });
    expect(secondDelete.statusCode).toBe(404);
    expect(secondDelete.json()).toEqual({
      error: { code: "BOOKMARK_NOT_FOUND", message: "未找到书签 bm_1" },
    });
  });

  it("应拦截非法 Content-Type(415)、坏 JSON(400)、危险协议 URL(400)、超限请求体(413)与未知路由(404)", async () => {
    const app = createTestApp({ bodyLimitBytes: 128 });

    const wrongType = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { "content-type": "application/xml" },
      payload: "<bookmark><title>hello</title></bookmark>",
    });
    expect(wrongType.statusCode).toBe(415);
    expect(wrongType.json()).toMatchObject({
      error: { code: "UNSUPPORTED_MEDIA_TYPE" },
    });

    const brokenJson = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    expect(brokenJson.statusCode).toBe(400);
    expect(brokenJson.json()).toMatchObject({
      error: { code: "INVALID_JSON" },
    });

    const unsafeUrl = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: {
        title: "XSS 链接",
        url: "javascript:alert(1)",
      },
    });
    expect(unsafeUrl.statusCode).toBe(400);
    expect(unsafeUrl.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const tooLarge = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      payload: {
        title: "超长书签".repeat(30),
        url: "https://example.com",
      },
    });
    expect(tooLarge.statusCode).toBe(413);
    expect(tooLarge.json()).toMatchObject({
      error: { code: "PAYLOAD_TOO_LARGE" },
    });

    const notFound = await app.inject({
      method: "GET",
      url: "/api/unknown",
    });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.json()).toMatchObject({
      error: { code: "ROUTE_NOT_FOUND" },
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
