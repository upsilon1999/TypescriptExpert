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

    it("应完成真实 PostgreSQL 建库写入、标签筛选与幂等删除（含级联清理中间表）", async () => {
      const uniqueTag = `l21-pg-${Date.now()}`;
      const created = await repo.create({
        title: "真实 PostgreSQL 集成书签",
        url: "https://www.postgresql.org/",
        tags: [uniqueTag, "prisma"],
      });

      expect(created.tags).toEqual([uniqueTag, "prisma"].sort());

      const filtered = await repo.findAll(uniqueTag);
      expect(filtered.some((item) => item.id === created.id)).toBe(true);

      const found = await repo.findById(created.id);
      expect(found?.id).toBe(created.id);

      expect(await repo.deleteById(created.id)).toBe(true);
      expect(await repo.deleteById(created.id)).toBe(false);

      // 删书签后，公共 Tag 仍应存在
      const tagRow = await prisma.tag.findUnique({ where: { name: uniqueTag } });
      expect(tagRow).not.toBeNull();
      await prisma.tag.delete({ where: { name: uniqueTag } });
    });
  },
);
