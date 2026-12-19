import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../db/prisma.js";
import { PrismaBookmarkRepository } from "./prisma-bookmark-repository.js";

const shouldRunPgTests = process.env["RUN_PG_TESTS"] === "1";

describe.runIf(shouldRunPgTests)(
  "PrismaBookmarkRepository 真实 PostgreSQL 16 集成测试 (需先启动 Docker Compose)",
  () => {
    const databaseUrl =
      process.env["DATABASE_URL"] ??
      "postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public";
    const prisma = createPrismaClient(databaseUrl);
    const testOwnerEmail = `pg-test-${Date.now()}@bookmark.local`;
    const repo = new PrismaBookmarkRepository(prisma, {
      defaultOwnerEmail: testOwnerEmail,
      defaultOwnerName: "PG Integration Test",
    });

    afterAll(async () => {
      await prisma.user.deleteMany({ where: { email: testOwnerEmail } });
      await prisma.$disconnect();
    });

    it("应完成真实 PostgreSQL 建库写入、多标签检索、局部更新与幂等删除", async () => {
      const uniqueTag = `l22-pg-${Date.now()}`;
      const created = await repo.create({
        title: "真实 PostgreSQL 集成书签",
        url: "https://www.postgresql.org/",
        tags: [uniqueTag, "prisma"],
      });

      expect(created.tags).toEqual([uniqueTag, "prisma"].sort());

      const page = await repo.findPage({
        q: "postgresql",
        tags: [uniqueTag, "prisma"],
        limit: 10,
      });
      expect(page.items.some((item) => item.id === created.id)).toBe(true);

      const updated = await repo.updateById(created.id, {
        title: "更新后的 PostgreSQL 书签",
      });
      expect(updated?.title).toBe("更新后的 PostgreSQL 书签");

      const found = await repo.findById(created.id);
      expect(found?.title).toBe("更新后的 PostgreSQL 书签");

      expect(await repo.deleteById(created.id)).toBe(true);
      expect(await repo.deleteById(created.id)).toBe(false);

      // 删书签后，公共 Tag 仍应存在
      const tagRow = await prisma.tag.findUnique({ where: { name: uniqueTag } });
      expect(tagRow).not.toBeNull();
      await prisma.tag.delete({ where: { name: uniqueTag } });
    });
  },
);
