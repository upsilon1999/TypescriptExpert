import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import { buildBookmarkApp, type BuildBookmarkAppOptions } from "./app.js";
import { PROBLEM_JSON_CONTENT_TYPE } from "./errors/problem-details.js";
import type { BookmarkRepository } from "./repositories/bookmark-repository.js";

interface AuthResponsePayload {
  user: {
    id: string;
    email: string;
    name: string;
    createdAt: string;
    passwordHash?: string;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    tokenType: "Bearer";
    expiresIn: number;
  };
}

describe("P3 Fastify 5 书签 API 服务 (L23 认证安全基线 + 归属隔离 + 游标分页)", () => {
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

  async function registerUser(
    app: FastifyInstance,
    email: string,
    name: string,
    password: string,
  ): Promise<AuthResponsePayload> {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email, name, password },
    });
    expect(res.statusCode).toBe(201);
    return res.json<AuthResponsePayload>();
  }

  function bearerHeader(accessToken: string): { authorization: string } {
    return { authorization: `Bearer ${accessToken}` };
  }

  it("GET /health 无需认证即可返回 200 OK 与 x-response-time 耗时头", async () => {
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

  it("认证闭环：注册、防重复邮箱 409、登录、防枚举 401、/me、Refresh 轮换、重放吊销整族与登出", async () => {
    const app = createTestApp();

    // 1. 注册成功，出参 DTO 严禁泄露 passwordHash
    const registered = await registerUser(
      app,
      "Alice@Example.com",
      "Alice",
      "StrongPass123",
    );
    expect(registered.user.email).toBe("alice@example.com");
    expect(registered.user.passwordHash).toBeUndefined();
    expect(registered.tokens.tokenType).toBe("Bearer");

    // 2. 重复邮箱注册（大小写变体）应返回 409 EMAIL_ALREADY_REGISTERED
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "alice@example.com",
        name: "Alice 2",
        password: "StrongPass123",
      },
    });
    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(dupRes.json()).toMatchObject({ code: "EMAIL_ALREADY_REGISTERED" });

    // 3. 登录防枚举：密码错误与不存在邮箱返回完全相同的 401 INVALID_CREDENTIALS
    const wrongPassRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "alice@example.com", password: "WrongPassword9" },
    });
    const missingUserRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "nobody@example.com", password: "WrongPassword9" },
    });
    expect(wrongPassRes.statusCode).toBe(401);
    expect(missingUserRes.statusCode).toBe(401);
    expect(wrongPassRes.json()).toMatchObject({
      code: "INVALID_CREDENTIALS",
      detail: "邮箱或密码错误",
    });
    expect(missingUserRes.json()).toMatchObject({
      code: "INVALID_CREDENTIALS",
      detail: "邮箱或密码错误",
    });

    // 4. 正确登录并携带 Access Token 访问 GET /api/auth/me
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "alice@example.com", password: "StrongPass123" },
    });
    expect(loginRes.statusCode).toBe(200);
    const session = loginRes.json<AuthResponsePayload>();

    const meRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: bearerHeader(session.tokens.accessToken),
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json()).toMatchObject({
      id: session.user.id,
      email: "alice@example.com",
      name: "Alice",
    });

    // 5. Refresh Token 轮换（RT1 -> RT2），随后模拟黑客重放旧 RT1 触发整族吊销
    const rt1 = session.tokens.refreshToken;
    const refresh1 = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: rt1 },
    });
    expect(refresh1.statusCode).toBe(200);
    const rt2 = refresh1.json<{ refreshToken: string }>().refreshToken;
    expect(rt2).not.toBe(rt1);

    const reuseRes = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: rt1 },
    });
    expect(reuseRes.statusCode).toBe(401);
    expect(reuseRes.json()).toMatchObject({ code: "TOKEN_REUSE_DETECTED" });

    // 整族被吊销后，正主手里的 RT2 也被强制拦截，要求重新登录
    const afterRevokeRes = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: rt2 },
    });
    expect(afterRevokeRes.statusCode).toBe(401);
    expect(afterRevokeRes.json()).toMatchObject({ code: "TOKEN_REUSE_DETECTED" });

    // 6. 并发重放竞态防护：两个并发请求携带同一有效 RT 刷新时，仅允许 1 次消费成功，另 1 次触发整族吊销
    const concurrentLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "alice@example.com", password: "StrongPass123" },
    });
    const concurrentRt = concurrentLogin.json<AuthResponsePayload>().tokens.refreshToken;
    const [raceA, raceB] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/api/auth/refresh",
        payload: { refreshToken: concurrentRt },
      }),
      app.inject({
        method: "POST",
        url: "/api/auth/refresh",
        payload: { refreshToken: concurrentRt },
      }),
    ]);
    const raceStatuses = [raceA.statusCode, raceB.statusCode].sort();
    expect(raceStatuses).toEqual([200, 401]);
    const failedRace = raceA.statusCode === 401 ? raceA : raceB;
    const winnerRace = raceA.statusCode === 200 ? raceA : raceB;
    expect(failedRace.json()).toMatchObject({ code: "TOKEN_REUSE_DETECTED" });
    // 并发重放已吊销整族，连获胜者刚换出的新 RT 也应失效
    const winnerToken = winnerRace.json<{ refreshToken: string }>().refreshToken;
    const winnerAfterRace = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: winnerToken },
    });
    expect(winnerAfterRace.statusCode).toBe(401);

    // 7. 主动登出吊销会话：使用最初注册拿到的 Refresh Token 登出后无法再刷新
    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      payload: { refreshToken: registered.tokens.refreshToken },
    });
    expect(logoutRes.statusCode).toBe(204);

    const refreshAfterLogout = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: registered.tokens.refreshToken },
    });
    expect(refreshAfterLogout.statusCode).toBe(401);
  });

  it("私有书签归属隔离（防 BOLA / IDOR）：未登录 401，用户 B 访问/修改/删除用户 A 书签统一 404", async () => {
    const app = createTestApp();

    // 未带 Token 访问书签接口被 401 拦截
    const unauthRes = await app.inject({ method: "GET", url: "/api/bookmarks" });
    expect(unauthRes.statusCode).toBe(401);
    expect(unauthRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(unauthRes.json()).toMatchObject({ code: "MISSING_ACCESS_TOKEN" });

    const alice = await registerUser(
      app,
      "alice-iso@example.com",
      "Alice",
      "AlicePass123",
    );
    const bob = await registerUser(app, "bob-iso@example.com", "Bob", "BobPass123");

    // Alice 创建一条私有书签
    const createRes = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: bearerHeader(alice.tokens.accessToken),
      payload: {
        title: "Alice 的私密学习笔记",
        url: "https://example.com/alice-secret",
        tags: ["private"],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const aliceBookmarkId = createRes.json<{ id: string }>().id;

    // Bob 的列表看不到 Alice 的书签
    const bobList = await app.inject({
      method: "GET",
      url: "/api/bookmarks",
      headers: bearerHeader(bob.tokens.accessToken),
    });
    expect(bobList.statusCode).toBe(200);
    expect(bobList.json<{ items: unknown[] }>().items).toEqual([]);

    // Bob 试图 GET / PATCH / DELETE Alice 的书签，全部统一返回 404 BOOKMARK_NOT_FOUND
    const bobGet = await app.inject({
      method: "GET",
      url: `/api/bookmarks/${aliceBookmarkId}`,
      headers: bearerHeader(bob.tokens.accessToken),
    });
    expect(bobGet.statusCode).toBe(404);
    expect(bobGet.json()).toMatchObject({ code: "BOOKMARK_NOT_FOUND" });

    const bobPatch = await app.inject({
      method: "PATCH",
      url: `/api/bookmarks/${aliceBookmarkId}`,
      headers: bearerHeader(bob.tokens.accessToken),
      payload: { title: "被 Bob 篡改" },
    });
    expect(bobPatch.statusCode).toBe(404);

    const bobDelete = await app.inject({
      method: "DELETE",
      url: `/api/bookmarks/${aliceBookmarkId}`,
      headers: bearerHeader(bob.tokens.accessToken),
    });
    expect(bobDelete.statusCode).toBe(404);

    // 确认 Alice 的书签完好无损
    const aliceVerify = await app.inject({
      method: "GET",
      url: `/api/bookmarks/${aliceBookmarkId}`,
      headers: bearerHeader(alice.tokens.accessToken),
    });
    expect(aliceVerify.statusCode).toBe(200);
    expect(aliceVerify.json()).toMatchObject({
      id: aliceBookmarkId,
      title: "Alice 的私密学习笔记",
    });
  });

  it("已登录用户的书签 CRUD、多标签 AND 筛选、大小写不敏感搜索与复合游标翻页应完整可用", async () => {
    const app = createTestApp();
    const alice = await registerUser(
      app,
      "alice-crud@example.com",
      "Alice",
      "AlicePass123",
    );
    const headers = bearerHeader(alice.tokens.accessToken);

    const seeds = [
      { title: "TypeScript 5.8 手册", url: "https://www.typescriptlang.org/", tags: ["ts", "docs"] },
      { title: "Prisma 6 迁移指南", url: "https://www.prisma.io/docs", tags: ["ts", "backend", "db"] },
      { title: "Fastify 插件架构", url: "https://fastify.dev/", tags: ["ts", "backend"] },
      { title: "PostgreSQL 索引调优", url: "https://www.postgresql.org/", tags: ["backend", "db"] },
      { title: "Zod 边界校验实战", url: "https://zod.dev/", tags: ["ts", "backend"] },
    ];

    for (const seed of seeds) {
      const res = await app.inject({
        method: "POST",
        url: "/api/bookmarks",
        headers,
        payload: seed,
      });
      expect(res.statusCode).toBe(201);
    }

    const page1Res = await app.inject({
      method: "GET",
      url: "/api/bookmarks?tags=ts,backend&limit=2",
      headers,
    });
    expect(page1Res.statusCode).toBe(200);
    const page1 = page1Res.json<{
      items: { id: string }[];
      pageInfo: { limit: number; hasMore: boolean; nextCursor: string | null };
    }>();
    expect(page1.items.map((x) => x.id)).toEqual(["bm_0005", "bm_0003"]);
    expect(page1.pageInfo.hasMore).toBe(true);

    const page2Res = await app.inject({
      method: "GET",
      url: `/api/bookmarks?tags=ts,backend&limit=2&cursor=${page1.pageInfo.nextCursor}`,
      headers,
    });
    expect(page2Res.statusCode).toBe(200);
    expect(page2Res.json()).toMatchObject({
      items: [{ id: "bm_0002" }],
      pageInfo: { hasMore: false, nextCursor: null },
    });

    const patchRes = await app.inject({
      method: "PATCH",
      url: "/api/bookmarks/bm_0002",
      headers,
      payload: { title: "Prisma 6 安全迁移指南", tags: [] },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json()).toMatchObject({
      id: "bm_0002",
      title: "Prisma 6 安全迁移指南",
      tags: [],
    });

    const searchRes = await app.inject({
      method: "GET",
      url: "/api/bookmarks?q=PRISMA",
      headers,
    });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.json()).toMatchObject({
      items: [{ id: "bm_0002", title: "Prisma 6 安全迁移指南" }],
    });

    const delRes = await app.inject({
      method: "DELETE",
      url: "/api/bookmarks/bm_0002",
      headers,
    });
    expect(delRes.statusCode).toBe(204);
  });

  it("应以 RFC 7807 拦截非法参数、坏游标、415/413/400/404 以及脱敏后的 500 未知异常", async () => {
    const app = createTestApp({ bodyLimitBytes: 256 });
    const alice = await registerUser(
      app,
      "alice-err@example.com",
      "Alice",
      "AlicePass123",
    );
    const headers = bearerHeader(alice.tokens.accessToken);

    const badLimit = await app.inject({
      method: "GET",
      url: "/api/bookmarks?limit=abc",
      headers,
    });
    expect(badLimit.statusCode).toBe(400);
    expect(badLimit.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(badLimit.json()).toMatchObject({ code: "VALIDATION_ERROR" });

    const badCursor = await app.inject({
      method: "GET",
      url: "/api/bookmarks?cursor=broken-token",
      headers,
    });
    expect(badCursor.statusCode).toBe(400);
    expect(badCursor.json()).toMatchObject({ code: "INVALID_CURSOR" });

    const wrongType = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { ...headers, "content-type": "application/xml" },
      payload: "<bookmark><title>hello</title></bookmark>",
    });
    expect(wrongType.statusCode).toBe(415);
    expect(wrongType.json()).toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE" });

    const brokenJson = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers: { ...headers, "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    expect(brokenJson.statusCode).toBe(400);
    expect(brokenJson.json()).toMatchObject({ code: "INVALID_JSON" });

    const tooLarge = await app.inject({
      method: "POST",
      url: "/api/bookmarks",
      headers,
      payload: { title: "超长书签".repeat(40), url: "https://example.com" },
    });
    expect(tooLarge.statusCode).toBe(413);
    expect(tooLarge.json()).toMatchObject({ code: "PAYLOAD_TOO_LARGE" });

    const notFound = await app.inject({ method: "GET", url: "/api/unknown" });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.json()).toMatchObject({ code: "ROUTE_NOT_FOUND" });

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
    const crashUser = await registerUser(
      crashApp,
      "crash@example.com",
      "Crash",
      "CrashPass123",
    );
    const crashRes = await crashApp.inject({
      method: "GET",
      url: "/api/bookmarks",
      headers: bearerHeader(crashUser.tokens.accessToken),
    });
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
