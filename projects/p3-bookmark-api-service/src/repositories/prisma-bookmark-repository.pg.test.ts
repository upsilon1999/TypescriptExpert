import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../db/prisma.js";
import { hashPassword } from "../security/password.js";
import { PrismaAuthRepository } from "./prisma-auth-repository.js";
import { PrismaBookmarkRepository } from "./prisma-bookmark-repository.js";

const shouldRunPgTests = process.env["RUN_PG_TESTS"] === "1";

describe.runIf(shouldRunPgTests)(
  "PrismaBookmarkRepository 真实 PostgreSQL 16 集成测试 (需先启动 Docker Compose)",
  () => {
    const databaseUrl =
      process.env["DATABASE_URL"] ??
      "postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public";
    const prisma = createPrismaClient(databaseUrl);
    const authRepo = new PrismaAuthRepository(prisma);
    const bookmarkRepo = new PrismaBookmarkRepository(prisma);
    const suffix = Date.now();
    const aliceEmail = `pg-alice-${suffix}@bookmark.local`;
    const bobEmail = `pg-bob-${suffix}@bookmark.local`;

    afterAll(async () => {
      await prisma.user.deleteMany({
        where: { email: { in: [aliceEmail, bobEmail] } },
      });
      await prisma.$disconnect();
    });

    it("应完成真实 PostgreSQL 用户建库、书签 CRUD 与跨用户归属隔离", async () => {
      const alice = await authRepo.createUser({
        email: aliceEmail,
        name: "Alice PG",
        passwordHash: await hashPassword("AlicePass123"),
      });
      const bob = await authRepo.createUser({
        email: bobEmail,
        name: "Bob PG",
        passwordHash: await hashPassword("BobPass123"),
      });

      const uniqueTag = `l23-pg-${suffix}`;
      const created = await bookmarkRepo.create(alice.id, {
        title: "Alice 的真实 PostgreSQL 书签",
        url: "https://www.postgresql.org/",
        tags: [uniqueTag, "prisma"],
      });

      expect(created.tags).toEqual([uniqueTag, "prisma"].sort());

      // Bob 无法读取、更新或删除 Alice 的书签
      expect(await bookmarkRepo.findById(bob.id, created.id)).toBeNull();
      expect(
        await bookmarkRepo.updateById(bob.id, created.id, { title: "篡改" }),
      ).toBeNull();
      expect(await bookmarkRepo.deleteById(bob.id, created.id)).toBe(false);

      const page = await bookmarkRepo.findPage(alice.id, {
        q: "postgresql",
        tags: [uniqueTag, "prisma"],
        limit: 10,
      });
      expect(page.items.some((item) => item.id === created.id)).toBe(true);

      const updated = await bookmarkRepo.updateById(alice.id, created.id, {
        title: "更新后的 PostgreSQL 书签",
      });
      expect(updated?.title).toBe("更新后的 PostgreSQL 书签");

      expect(await bookmarkRepo.deleteById(alice.id, created.id)).toBe(true);
      expect(await bookmarkRepo.deleteById(alice.id, created.id)).toBe(false);

      const tagRow = await prisma.tag.findUnique({ where: { name: uniqueTag } });
      expect(tagRow).not.toBeNull();
      await prisma.tag.delete({ where: { name: uniqueTag } });
    });
  },
);
