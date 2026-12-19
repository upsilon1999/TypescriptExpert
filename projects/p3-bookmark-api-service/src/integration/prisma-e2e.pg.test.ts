import type { FastifyInstance } from "fastify";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildBookmarkApp } from "../app.js";
import { createPrismaClient } from "../db/prisma.js";
import { PrismaAuthRepository } from "../repositories/prisma-auth-repository.js";
import { PrismaBookmarkRepository } from "../repositories/prisma-bookmark-repository.js";
import { paginatedBookmarksResponseSchema } from "../schemas/bookmark-schemas.js";
import {
  bearerHeader,
  createBookmarkViaApi,
  registerUserViaApi,
} from "../test/test-helpers.js";

const shouldRunPgTests = process.env["RUN_PG_TESTS"] === "1";

/**
 * 真实 PostgreSQL 16 + Fastify inject() 端到端集成测试套件。
 * 启动 Docker Compose 并执行 migration 后，设置 RUN_PG_TESTS=1 即可运行：
 *   $env:RUN_PG_TESTS="1"; pnpm --filter @ts-expert/p3-bookmark-api-service run test:pg
 */
describe.runIf(shouldRunPgTests)(
  "P3 真实 PostgreSQL 测试库 + fastify.inject() 端到端集成测试",
  () => {
    const databaseUrl =
      process.env["DATABASE_URL"] ??
      "postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public";
    const prisma = createPrismaClient(databaseUrl);
    const testRunId = `e2e-${Date.now()}`;
    const createdEmails: string[] = [];
    const createdTags: string[] = [];
    let app: FastifyInstance;

    beforeEach(() => {
      app = buildBookmarkApp({
        repository: new PrismaBookmarkRepository(prisma),
        authRepository: new PrismaAuthRepository(prisma),
        enableSwaggerUi: false,
      });
    });

    afterEach(async () => {
      await app.close();
      // 每个用例结束后精准清理本用例制造的数据，避免污染开发库与其他测试
      if (createdEmails.length > 0) {
        await prisma.user.deleteMany({
          where: { email: { in: [...createdEmails] } },
        });
        createdEmails.length = 0;
      }
      if (createdTags.length > 0) {
        await prisma.tag.deleteMany({
          where: { name: { in: [...createdTags] } },
        });
        createdTags.length = 0;
      }
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it("应通过 fastify.inject() 贯通真实 PostgreSQL 完成注册、创建书签、检索与归属隔离", async () => {
      const aliceEmail = `${testRunId}-alice@bookmark.local`;
      const bobEmail = `${testRunId}-bob@bookmark.local`;
      const uniqueTag = `${testRunId}-tag`;
      createdEmails.push(aliceEmail, bobEmail);
      createdTags.push(uniqueTag);

      const alice = await registerUserViaApi(app, {
        email: aliceEmail,
        name: "Alice RealPG",
        password: "StrongPass123",
      });
      const bob = await registerUserViaApi(app, {
        email: bobEmail,
        name: "Bob RealPG",
        password: "StrongPass123",
      });

      const created = await createBookmarkViaApi(app, alice.tokens.accessToken, {
        title: "真实 PostgreSQL 集成测试书签",
        url: "https://www.postgresql.org/",
        tags: [uniqueTag],
      });

      const listRes = await app.inject({
        method: "GET",
        url: `/api/bookmarks?tag=${encodeURIComponent(uniqueTag)}`,
        headers: bearerHeader(alice.tokens.accessToken),
      });
      expect(listRes.statusCode).toBe(200);
      const parsedPage = paginatedBookmarksResponseSchema.parse(listRes.json());
      expect(parsedPage.items.map((x) => x.id)).toEqual([created.id]);

      // Bob 无法跨用户读取 Alice 的真实库书签
      const crossRead = await app.inject({
        method: "GET",
        url: `/api/bookmarks/${created.id}`,
        headers: bearerHeader(bob.tokens.accessToken),
      });
      expect(crossRead.statusCode).toBe(404);
    });
  },
);
