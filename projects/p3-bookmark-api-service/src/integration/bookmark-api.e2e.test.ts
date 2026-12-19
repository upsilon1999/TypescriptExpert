import { afterEach, describe, expect, it } from "vitest";
import { PROBLEM_JSON_CONTENT_TYPE } from "../errors/problem-details.js";
import {
  authSessionResponseSchema,
  authUserResponseSchema,
  tokenPairResponseSchema,
} from "../schemas/auth-schemas.js";
import {
  bookmarkResponseSchema,
  paginatedBookmarksResponseSchema,
} from "../schemas/bookmark-schemas.js";
import {
  bearerHeader,
  createBookmarkViaApi,
  createTestAppTracker,
  registerUserViaApi,
} from "../test/test-helpers.js";

describe("P3 书签 API 端到端集成测试闭环（契约校验 + 业务全链路 + 测试隔离）", () => {
  const tracker = createTestAppTracker();

  afterEach(async () => {
    await tracker.closeAll();
  });

  it("完整用户生命周期：注册 → 登录 → /me → 创建/检索/游标翻页/局部更新/删除书签 → 刷新轮换 → 登出", async () => {
    const app = tracker.createApp();

    // 1. 注册并校验返回体严格满足 Zod 契约（无 passwordHash 泄露）
    const registered = await registerUserViaApi(app, {
      email: "e2e-alice@example.com",
      name: "Alice E2E",
      password: "Password123",
    });
    expect(authSessionResponseSchema.safeParse(registered).success).toBe(true);
    expect(registered.user.passwordHash).toBeUndefined();

    // 1.5 使用刚注册的账号真实登录，验证 POST /api/auth/login 闭环
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        email: "e2e-alice@example.com",
        password: "Password123",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const session = authSessionResponseSchema.parse(loginRes.json());
    expect(session.user.id).toBe(registered.user.id);

    // 2. 用 Access Token 访问 /api/auth/me
    const meRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: bearerHeader(session.tokens.accessToken),
    });
    expect(meRes.statusCode).toBe(200);
    expect(authUserResponseSchema.parse(meRes.json()).email).toBe("e2e-alice@example.com");

    // 3. 连续创建 3 条书签用于验证检索与游标分页
    const bm1 = await createBookmarkViaApi(app, session.tokens.accessToken, {
      title: "Fastify 官方文档",
      url: "https://fastify.dev/",
      tags: ["backend", "fastify"],
    });
    const bm2 = await createBookmarkViaApi(app, session.tokens.accessToken, {
      title: "Prisma 6 建模指南",
      url: "https://www.prisma.io/docs",
      tags: ["backend", "prisma"],
    });
    const bm3 = await createBookmarkViaApi(app, session.tokens.accessToken, {
      title: "OpenAPI 3.1 规范",
      url: "https://spec.openapis.org/oas/v3.1.0",
      tags: ["backend", "openapi"],
    });
    expect(bookmarkResponseSchema.safeParse(bm1).success).toBe(true);

    // 4. 多标签 AND + 大小写不敏感关键词检索
    const filterRes = await app.inject({
      method: "GET",
      url: "/api/bookmarks?tag=backend&tags=prisma&q=PRISMA",
      headers: bearerHeader(session.tokens.accessToken),
    });
    expect(filterRes.statusCode).toBe(200);
    const filtered = paginatedBookmarksResponseSchema.parse(filterRes.json());
    expect(filtered.items.map((item) => item.id)).toEqual([bm2.id]);
    expect(filtered.pageInfo.hasMore).toBe(false);

    // 5. 游标分页翻到底（每页 2 条，共 3 条应正好分 2 页且无重复/漏行）
    const page1Res = await app.inject({
      method: "GET",
      url: "/api/bookmarks?limit=2",
      headers: bearerHeader(session.tokens.accessToken),
    });
    const page1 = paginatedBookmarksResponseSchema.parse(page1Res.json());
    expect(page1.items).toHaveLength(2);
    expect(page1.pageInfo.hasMore).toBe(true);
    expect(page1.pageInfo.nextCursor).not.toBeNull();

    const page2Res = await app.inject({
      method: "GET",
      url: `/api/bookmarks?limit=2&cursor=${encodeURIComponent(page1.pageInfo.nextCursor ?? "")}`,
      headers: bearerHeader(session.tokens.accessToken),
    });
    const page2 = paginatedBookmarksResponseSchema.parse(page2Res.json());
    expect(page2.items).toHaveLength(1);
    expect(page2.pageInfo.hasMore).toBe(false);
    expect(new Set([...page1.items, ...page2.items].map((b) => b.id))).toEqual(
      new Set([bm1.id, bm2.id, bm3.id]),
    );

    // 6. PATCH 局部更新并校验契约
    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/bookmarks/${bm3.id}`,
      headers: bearerHeader(session.tokens.accessToken),
      payload: { title: "OpenAPI 3.1.0 正式规范" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(bookmarkResponseSchema.parse(patchRes.json()).title).toBe("OpenAPI 3.1.0 正式规范");

    // 7. DELETE 删除返回 204，再查返回 404 RFC 7807
    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/bookmarks/${bm3.id}`,
      headers: bearerHeader(session.tokens.accessToken),
    });
    expect(delRes.statusCode).toBe(204);

    const afterDelRes = await app.inject({
      method: "GET",
      url: `/api/bookmarks/${bm3.id}`,
      headers: bearerHeader(session.tokens.accessToken),
    });
    expect(afterDelRes.statusCode).toBe(404);
    expect(afterDelRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);

    // 8. Refresh Token 轮换 + 重放旧令牌触发整族吊销 + 登出后令牌失效
    const refreshRes = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: session.tokens.refreshToken },
    });
    expect(refreshRes.statusCode).toBe(200);
    const rotated = tokenPairResponseSchema.parse(refreshRes.json());
    expect(rotated.refreshToken).not.toBe(session.tokens.refreshToken);

    // 重放已被轮换作废的旧 Refresh Token → 必须返回 401 TOKEN_REUSE_DETECTED 并吊销整族
    const reuseRes = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: session.tokens.refreshToken },
    });
    expect(reuseRes.statusCode).toBe(401);
    expect(reuseRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
    expect(reuseRes.json()).toMatchObject({ code: "TOKEN_REUSE_DETECTED" });

    // 同族新令牌 rotated.refreshToken 也被连带吊销
    const revokedFamilyRes = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: rotated.refreshToken },
    });
    expect(revokedFamilyRes.statusCode).toBe(401);
    expect(revokedFamilyRes.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);

    // 针对注册时签发的独立家族执行登出，并验证登出后该刷新令牌立即失效
    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      payload: { refreshToken: registered.tokens.refreshToken },
    });
    expect(logoutRes.statusCode).toBe(204);

    const afterLogoutRefresh = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: registered.tokens.refreshToken },
    });
    expect(afterLogoutRefresh.statusCode).toBe(401);
    expect(afterLogoutRefresh.headers["content-type"]).toBe(PROBLEM_JSON_CONTENT_TYPE);
  });

  it("测试隔离验证：相同邮箱在独立用例中可干净重注册，且跨用户 BOLA 越权被严格拦截为 404", async () => {
    const app = tracker.createApp();

    // 故意复用上一个用例相同的邮箱，证明用例间 100% 状态隔离无串味
    const alice = await registerUserViaApi(app, {
      email: "e2e-alice@example.com",
      name: "Alice Isolated",
      password: "Password123",
    });
    const bob = await registerUserViaApi(app, {
      email: "e2e-bob@example.com",
      name: "Bob Isolated",
      password: "Password123",
    });

    const aliceBookmark = await createBookmarkViaApi(app, alice.tokens.accessToken, {
      title: "Alice 私有书签",
      url: "https://example.com/private",
      tags: ["secret"],
    });

    // Bob 尝试读取、更新、删除 Alice 的书签均应返回 404（不暴露资源存在性）
    const getRes = await app.inject({
      method: "GET",
      url: `/api/bookmarks/${aliceBookmark.id}`,
      headers: bearerHeader(bob.tokens.accessToken),
    });
    expect(getRes.statusCode).toBe(404);

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/bookmarks/${aliceBookmark.id}`,
      headers: bearerHeader(bob.tokens.accessToken),
      payload: { title: "恶意篡改" },
    });
    expect(patchRes.statusCode).toBe(404);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: `/api/bookmarks/${aliceBookmark.id}`,
      headers: bearerHeader(bob.tokens.accessToken),
    });
    expect(deleteRes.statusCode).toBe(404);
  });
});
