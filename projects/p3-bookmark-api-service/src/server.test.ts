import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createBookmarkServer, type BookmarkServerOptions } from "./server.js";

async function startTestServer(options?: BookmarkServerOptions): Promise<{
  readonly server: Server;
  readonly baseUrl: string;
}> {
  const server = createBookmarkServer(options);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("无法获取测试服务器监听地址");
  }
  return { server, baseUrl: `http://127.0.0.1:${address.port}` };
}

async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error !== undefined) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

describe("P3 原生 node:http 书签 API 初代原型 (L19)", () => {
  const activeServers: Server[] = [];

  afterEach(async () => {
    while (activeServers.length > 0) {
      const server = activeServers.pop();
      if (server !== undefined) {
        await closeServer(server);
      }
    }
  });

  async function spawn(options?: BookmarkServerOptions): Promise<string> {
    const { server, baseUrl } = await startTestServer(options);
    activeServers.push(server);
    return baseUrl;
  }

  it("GET /health 应返回 200 OK 与标准 UTF-8 JSON 响应头", async () => {
    const baseUrl = await spawn();
    const res = await fetch(`${baseUrl}/health`);

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(await res.json()).toEqual({
      status: "ok",
      service: "p3-bookmark-api-service",
      runtime: "raw-node-http",
    });
  });

  it("POST /api/bookmarks 创建中文书签后，应支持列表查询、?tag 筛选与单条详情查询", async () => {
    const baseUrl = await spawn();

    const createRes = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        title: "TypeScript 官方手册",
        url: "https://www.typescriptlang.org/docs/",
        tags: ["typescript", "backend", "typescript"],
      }),
    });

    expect(createRes.status).toBe(201);
    expect(createRes.headers.get("location")).toBe("/api/bookmarks/bm_1");
    const created: unknown = await createRes.json();
    expect(created).toMatchObject({
      id: "bm_1",
      title: "TypeScript 官方手册",
      url: "https://www.typescriptlang.org/docs/",
      tags: ["typescript", "backend"],
    });

    const listRes = await fetch(`${baseUrl}/api/bookmarks?tag=backend`);
    expect(listRes.status).toBe(200);
    expect(await listRes.json()).toMatchObject({
      total: 1,
      items: [{ id: "bm_1", title: "TypeScript 官方手册" }],
    });

    const emptyFilterRes = await fetch(`${baseUrl}/api/bookmarks?tag=react`);
    expect(emptyFilterRes.status).toBe(200);
    expect(await emptyFilterRes.json()).toEqual({ total: 0, items: [] });

    const detailRes = await fetch(`${baseUrl}/api/bookmarks/bm_1`);
    expect(detailRes.status).toBe(200);
    expect(await detailRes.json()).toMatchObject({ id: "bm_1" });
  });

  it("DELETE /api/bookmarks/:id 连续执行两次应满足 HTTP 幂等性：首次 204、再次 404 且资源最终为空", async () => {
    const baseUrl = await spawn();

    const createRes = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Node.js HTTP 文档",
        url: "https://nodejs.org/api/http.html",
      }),
    });
    expect(createRes.status).toBe(201);

    const firstDelete = await fetch(`${baseUrl}/api/bookmarks/bm_1`, {
      method: "DELETE",
    });
    expect(firstDelete.status).toBe(204);
    expect(await firstDelete.text()).toBe("");

    const secondDelete = await fetch(`${baseUrl}/api/bookmarks/bm_1`, {
      method: "DELETE",
    });
    expect(secondDelete.status).toBe(404);
    expect(await secondDelete.json()).toEqual({
      error: { code: "BOOKMARK_NOT_FOUND", message: "未找到书签 bm_1" },
    });

    const listRes = await fetch(`${baseUrl}/api/bookmarks`);
    expect(await listRes.json()).toEqual({ total: 0, items: [] });
  });

  it("应拦截非法 Content-Type(415)、坏 JSON(400)、危险协议 URL(400) 与超长请求体(413)", async () => {
    const baseUrl = await spawn({ maxBodyBytes: 128 });

    const wrongType = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "hello",
    });
    expect(wrongType.status).toBe(415);
    expect(wrongType.headers.get("connection")).toBe("close");
    expect(await wrongType.json()).toMatchObject({
      error: { code: "UNSUPPORTED_MEDIA_TYPE" },
    });

    const brokenJson = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-valid-json",
    });
    expect(brokenJson.status).toBe(400);
    expect(await brokenJson.json()).toMatchObject({
      error: { code: "INVALID_JSON" },
    });

    const dangerousUrl = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "恶意链接",
        url: "javascript:alert(1)",
      }),
    });
    expect(dangerousUrl.status).toBe(400);
    expect(await dangerousUrl.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const tooLarge = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "超长标题".repeat(40),
        url: "https://example.com",
      }),
    });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.headers.get("connection")).toBe("close");
    expect(await tooLarge.json()).toMatchObject({
      error: { code: "PAYLOAD_TOO_LARGE" },
    });
  });

  it("不允许的方法应返回 405 与 Allow 头，未知路径应返回 404", async () => {
    const baseUrl = await spawn();

    const putHealth = await fetch(`${baseUrl}/health`, { method: "PUT" });
    expect(putHealth.status).toBe(405);
    expect(putHealth.headers.get("allow")).toBe("GET");

    const delCollection = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "DELETE",
    });
    expect(delCollection.status).toBe(405);
    expect(delCollection.headers.get("allow")).toBe("GET, POST");

    const unknownRoute = await fetch(`${baseUrl}/api/bookmarks/bm_1/extra`);
    expect(unknownRoute.status).toBe(404);
    expect(await unknownRoute.json()).toMatchObject({
      error: { code: "ROUTE_NOT_FOUND" },
    });

    const malformedPercent = await fetch(`${baseUrl}/api/bookmarks/%E0%A4%A`);
    expect(malformedPercent.status).toBe(404);
    expect(await malformedPercent.json()).toMatchObject({
      error: { code: "ROUTE_NOT_FOUND" },
    });
  });

  it("空请求体与非对象 JSON（如数组）应返回 400 校验错误", async () => {
    const baseUrl = await spawn();

    const emptyBody = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "   ",
    });
    expect(emptyBody.status).toBe(400);
    expect(await emptyBody.json()).toMatchObject({
      error: { code: "INVALID_JSON" },
    });

    const arrayBody = await fetch(`${baseUrl}/api/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(["not-an-object"]),
    });
    expect(arrayBody.status).toBe(400);
    expect(await arrayBody.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });
});
