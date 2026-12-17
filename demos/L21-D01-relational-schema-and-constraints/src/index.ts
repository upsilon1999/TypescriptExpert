import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma, PrismaClient } from "../generated/prisma/index.js";

const DB_FILE_PATH = resolve(import.meta.dirname, "../prisma/.demo-l21-d01.db");

function cleanupTempDb(): void {
  rmSync(DB_FILE_PATH, { force: true });
  rmSync(`${DB_FILE_PATH}-journal`, { force: true });
}

async function initSchema(prisma: PrismaClient): Promise<void> {
  // SQLite 默认关闭外键检查，开启后才会与 PostgreSQL 一样严格拦截 P2003
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "User" ("id" TEXT NOT NULL PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Bookmark" ("id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "title" TEXT NOT NULL, "url" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Tag" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL UNIQUE, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "BookmarkTag" ("bookmarkId" TEXT NOT NULL, "tagId" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY ("bookmarkId", "tagId"), CONSTRAINT "BookmarkTag_bookmarkId_fkey" FOREIGN KEY ("bookmarkId") REFERENCES "Bookmark" ("id") ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT "BookmarkTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
}

async function main(): Promise<void> {
  cleanupTempDb();
  const prisma = new PrismaClient();

  try {
    await initSchema(prisma);

    console.log("=== 实验 1：创建用户、书签与多对多标签（1:N + N:M connectOrCreate） ===");
    const alice = await prisma.user.create({
      data: { id: "u_alice", email: "alice@example.com", name: "Alice" },
    });

    const bm1 = await prisma.bookmark.create({
      data: {
        id: "bm_1",
        userId: alice.id,
        title: "Prisma 6 官方文档",
        url: "https://www.prisma.io/docs",
        bookmarkTags: {
          create: ["typescript", "prisma"].map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
      include: { bookmarkTags: { include: { tag: true } } },
    });

    await prisma.bookmark.create({
      data: {
        id: "bm_2",
        userId: alice.id,
        title: "TypeScript 手册",
        url: "https://www.typescriptlang.org/docs/",
        bookmarkTags: {
          create: [{ tag: { connectOrCreate: { where: { name: "typescript" }, create: { name: "typescript" } } } }],
        },
      },
    });

    const allTags = await prisma.tag.findMany({ orderBy: { name: "asc" } });
    console.log(`书签 1 标签: ${bm1.bookmarkTags.map((bt) => bt.tag.name).join(", ")}`);
    console.log(`全局 Tag 表去重后总数: ${allTags.length} (${allTags.map((t) => t.name).join(", ")})`);

    console.log("\n=== 实验 2：唯一约束拦截重复邮箱（触发真实 Prisma P2002） ===");
    try {
      await prisma.user.create({
        data: { email: "alice@example.com", name: "冒牌 Alice" },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        console.log(`成功拦截重复邮箱 -> 错误码: ${error.code} (Unique constraint failed)`);
      }
    }

    console.log("\n=== 实验 3：外键约束拦截幽灵 userId（触发真实 Prisma P2003） ===");
    try {
      await prisma.bookmark.create({
        data: { userId: "user_ghost_999", title: "幽灵书签", url: "https://example.com/ghost" },
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        console.log(`成功拦截非法外键 -> 错误码: ${error.code} (Foreign key constraint failed)`);
      }
    }

    console.log("\n=== 实验 4：级联删除验证（删书签清中间表，但公共 Tag 完好保留） ===");
    const beforeLinks = await prisma.bookmarkTag.count();
    await prisma.bookmark.delete({ where: { id: bm1.id } });
    const afterLinks = await prisma.bookmarkTag.count();
    const remainingTags = await prisma.tag.findMany({ orderBy: { name: "asc" } });

    console.log(`删除 bm_1 前 BookmarkTag 行数: ${beforeLinks} -> 删除后: ${afterLinks}`);
    console.log(`删除书签后公共 Tag 仍保留: ${remainingTags.map((t) => t.name).join(", ")}`);
  } finally {
    await prisma.$disconnect();
    cleanupTempDb();
  }
}

await main();
