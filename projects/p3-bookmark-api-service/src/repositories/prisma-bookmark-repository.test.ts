import { describe, expect, it, vi } from "vitest";
import { Prisma } from "../../generated/prisma/index.js";
import { decodeBookmarkCursor } from "../utils/cursor.js";
import {
  type BookmarkPrismaClient,
  type BookmarkWithTagsRow,
  PrismaBookmarkRepository,
} from "./prisma-bookmark-repository.js";

function createFakePrismaClient() {
  const userUpsert = vi.fn<BookmarkPrismaClient["user"]["upsert"]>();
  const findMany = vi.fn<BookmarkPrismaClient["bookmark"]["findMany"]>();
  const findUnique = vi.fn<BookmarkPrismaClient["bookmark"]["findUnique"]>();
  const create = vi.fn<BookmarkPrismaClient["bookmark"]["create"]>();
  const update = vi.fn<BookmarkPrismaClient["bookmark"]["update"]>();
  const deleteFn = vi.fn<BookmarkPrismaClient["bookmark"]["delete"]>();

  const client: BookmarkPrismaClient = {
    user: { upsert: userUpsert },
    bookmark: {
      findMany,
      findUnique,
      create,
      update,
      delete: deleteFn,
    },
  };

  return { client, userUpsert, findMany, findUnique, create, update, deleteFn };
}

describe("PrismaBookmarkRepository (L22 多标签/关键词/游标分页与局部更新)", () => {
  it("findPage 应使用 take: limit + 1、复合倒序与 include 预加载，并在超限时生成 Base64URL nextCursor", async () => {
    const { client, findMany } = createFakePrismaClient();
    const row1: BookmarkWithTagsRow = {
      id: "bm_pg_2",
      title: "Prisma 6 指南",
      url: "https://www.prisma.io/docs",
      createdAt: new Date("2026-12-19T08:02:00.000Z"),
      bookmarkTags: [{ tag: { name: "db" } }, { tag: { name: "ts" } }],
    };
    const row2: BookmarkWithTagsRow = {
      id: "bm_pg_1",
      title: "Fastify 5 文档",
      url: "https://fastify.dev/",
      createdAt: new Date("2026-12-19T08:01:00.000Z"),
      bookmarkTags: [{ tag: { name: "ts" } }],
    };

    // limit = 1 时返回 2 条 -> hasMore = true，只输出第 1 条
    findMany.mockResolvedValueOnce([row1, row2]);

    const repo = new PrismaBookmarkRepository(client);
    const page = await repo.findPage({
      q: "prisma",
      tags: ["ts", "db"],
      limit: 1,
      cursor: { createdAt: "2026-12-19T09:00:00.000Z", id: "bm_pg_9" },
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { bookmarkTags: { some: { tag: { name: "ts" } } } },
          { bookmarkTags: { some: { tag: { name: "db" } } } },
          {
            OR: [
              { title: { contains: "prisma", mode: "insensitive" } },
              { url: { contains: "prisma", mode: "insensitive" } },
            ],
          },
          {
            OR: [
              { createdAt: { lt: new Date("2026-12-19T09:00:00.000Z") } },
              {
                AND: [
                  { createdAt: { equals: new Date("2026-12-19T09:00:00.000Z") } },
                  { id: { lt: "bm_pg_9" } },
                ],
              },
            ],
          },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 2,
      include: {
        bookmarkTags: {
          include: { tag: true },
          orderBy: { tag: { name: "asc" } },
        },
      },
    });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe("bm_pg_2");
    expect(page.pageInfo.hasMore).toBe(true);
    const nextCursor = page.pageInfo.nextCursor;
    expect(nextCursor).not.toBeNull();
    if (nextCursor === null) {
      throw new Error("expected non-null nextCursor");
    }
    expect(decodeBookmarkCursor(nextCursor)).toEqual({
      createdAt: "2026-12-19T08:02:00.000Z",
      id: "bm_pg_2",
    });
  });

  it("findById 未找到记录时应返回 null", async () => {
    const { client, findUnique } = createFakePrismaClient();
    findUnique.mockResolvedValueOnce(null);

    const repo = new PrismaBookmarkRepository(client);
    expect(await repo.findById("bm_missing")).toBeNull();
  });

  it("create 应先 upsert 默认归属用户，再通过 connectOrCreate 关联去重后的标签", async () => {
    const { client, userUpsert, create } = createFakePrismaClient();
    const createdAt = new Date("2026-12-17T09:30:00.000Z");

    userUpsert.mockResolvedValueOnce({ id: "u_default_1" });
    create.mockResolvedValueOnce({
      id: "bm_pg_2",
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      createdAt,
      bookmarkTags: [{ tag: { name: "postgres" } }, { tag: { name: "sql" } }],
    });

    const repo = new PrismaBookmarkRepository(client);
    const record = await repo.create({
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      tags: ["postgres", "sql", "postgres"],
    });

    expect(userUpsert).toHaveBeenCalledTimes(1);
    expect(record.tags).toEqual(["postgres", "sql"]);
  });

  it("updateById 应支持局部更新并在命中 P2025 时返回 null、其他异常向上透传", async () => {
    const { client, update } = createFakePrismaClient();
    const repo = new PrismaBookmarkRepository(client);

    update.mockResolvedValueOnce({
      id: "bm_pg_3",
      title: "新标题",
      url: "https://example.com",
      createdAt: new Date("2026-12-19T08:00:00.000Z"),
      bookmarkTags: [{ tag: { name: "new-tag" } }],
    });

    const updated = await repo.updateById("bm_pg_3", {
      title: "新标题",
      tags: ["new-tag"],
    });
    expect(updated?.title).toBe("新标题");
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bm_pg_3" },
        data: {
          title: "新标题",
          bookmarkTags: {
            deleteMany: {},
            create: [
              {
                tag: {
                  connectOrCreate: {
                    where: { name: "new-tag" },
                    create: { name: "new-tag" },
                  },
                },
              },
            ],
          },
        },
      }),
    );

    const p2025 = new Prisma.PrismaClientKnownRequestError("Record not found", {
      code: "P2025",
      clientVersion: "6.19.0",
    });
    update.mockRejectedValueOnce(p2025);
    expect(await repo.updateById("bm_missing", { title: "x" })).toBeNull();

    const dbDown = new Error("Connection lost");
    update.mockRejectedValueOnce(dbDown);
    await expect(repo.updateById("bm_error", { title: "x" })).rejects.toThrow(
      "Connection lost",
    );
  });

  it("deleteById 命中 P2025 应返回 false，其他数据库异常必须向上透传", async () => {
    const { client, deleteFn } = createFakePrismaClient();
    const repo = new PrismaBookmarkRepository(client);

    const p2025 = new Prisma.PrismaClientKnownRequestError(
      "Record to delete does not exist.",
      { code: "P2025", clientVersion: "6.19.0" },
    );
    deleteFn.mockRejectedValueOnce(p2025);
    expect(await repo.deleteById("bm_not_found")).toBe(false);

    const dbDown = new Error("Connection terminated unexpectedly");
    deleteFn.mockRejectedValueOnce(dbDown);
    await expect(repo.deleteById("bm_error")).rejects.toThrow(
      "Connection terminated unexpectedly",
    );
  });
});
