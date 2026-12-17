import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "../generated/prisma/index.js";

const DB_FILE_PATH = resolve(import.meta.dirname, "../prisma/.demo-l21-d02.db");

interface SeedBookmark {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly tags: readonly string[];
}

// 动手改错实验：把这里从 4 条扩展到 8 条，观察实验 1 与实验 2 的 SQL 次数变化
const SEED_BOOKMARKS: readonly SeedBookmark[] = [
  { id: "bm_1", title: "01. TypeScript 官网", url: "https://www.typescriptlang.org", tags: ["ts", "docs"] },
  { id: "bm_2", title: "02. Fastify 文档", url: "https://fastify.dev", tags: ["backend", "http"] },
  { id: "bm_3", title: "03. Prisma 指南", url: "https://www.prisma.io", tags: ["ts", "database"] },
  { id: "bm_4", title: "04. PostgreSQL 手册", url: "https://www.postgresql.org", tags: ["database", "sql"] },
];

function cleanupTempDb(): void {
  rmSync(DB_FILE_PATH, { force: true });
  rmSync(`${DB_FILE_PATH}-journal`, { force: true });
}

async function initSchema(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Bookmark" ("id" TEXT NOT NULL PRIMARY KEY, "title" TEXT NOT NULL, "url" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "Tag" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL UNIQUE);`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "BookmarkTag" ("bookmarkId" TEXT NOT NULL, "tagId" TEXT NOT NULL, PRIMARY KEY ("bookmarkId", "tagId"), CONSTRAINT "BookmarkTag_bookmarkId_fkey" FOREIGN KEY ("bookmarkId") REFERENCES "Bookmark" ("id") ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT "BookmarkTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE);`,
  );
}

async function main(): Promise<void> {
  cleanupTempDb();
  let sqlCount = 0;
  let countingEnabled = false;
  const prisma = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
  prisma.$on("query", () => {
    if (countingEnabled) sqlCount += 1;
  });

  try {
    await initSchema(prisma);
    for (const item of SEED_BOOKMARKS) {
      await prisma.bookmark.create({
        data: {
          id: item.id,
          title: item.title,
          url: item.url,
          bookmarkTags: {
            create: item.tags.map((name) => ({
              tag: { connectOrCreate: { where: { name }, create: { name } } },
            })),
          },
        },
      });
    }

    console.log(`=== 准备测试数据：${SEED_BOOKMARKS.length} 条书签 + 关联标签 ===`);

    // 实验 1（反例）：先查列表，再在 for 循环里逐条查标签 -> N+1 查询爆炸
    sqlCount = 0;
    countingEnabled = true;
    const rawList = await prisma.bookmark.findMany({ orderBy: { title: "asc" } });
    const badResult: { title: string; tags: string[] }[] = [];
    for (const bm of rawList) {
      const links = await prisma.bookmarkTag.findMany({
        where: { bookmarkId: bm.id },
        include: { tag: true },
        orderBy: { tag: { name: "asc" } },
      });
      badResult.push({ title: bm.title, tags: links.map((l) => l.tag.name) });
    }
    countingEnabled = false;
    const nPlusOneQueries = sqlCount;

    console.log("\n=== 实验 1（反例）：for 循环逐条查标签（N+1 爆炸） ===");
    console.log(`书签数量 N = ${rawList.length}，实测发出 SQL 次数 = ${nPlusOneQueries} 次`);

    // 实验 2（正解）：使用 include 一次性预加载关联数据 -> 常量级 SQL
    sqlCount = 0;
    countingEnabled = true;
    const eagerList = await prisma.bookmark.findMany({
      orderBy: { title: "asc" },
      include: {
        bookmarkTags: { include: { tag: true }, orderBy: { tag: { name: "asc" } } },
      },
    });
    countingEnabled = false;
    const includeQueries = sqlCount;
    const goodResult = eagerList.map((bm) => ({
      title: bm.title,
      tags: bm.bookmarkTags.map((bt) => bt.tag.name),
    }));

    console.log("\n=== 实验 2（正解）：使用 include 批量预加载 ===");
    console.log(`书签数量 N = ${eagerList.length}，实测发出 SQL 次数 = ${includeQueries} 次`);

    const isIdentical = JSON.stringify(badResult) === JSON.stringify(goodResult);
    console.log("\n=== 对照结论 ===");
    console.log(`两种查询返回的业务数据是否 100% 一致: ${isIdentical}`);
    for (const row of goodResult) {
      console.log(`- ${row.title} -> [${row.tags.join(", ")}]`);
    }
  } finally {
    await prisma.$disconnect();
    cleanupTempDb();
  }
}

await main();
