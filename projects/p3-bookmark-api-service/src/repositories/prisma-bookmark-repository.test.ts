import { describe, expect, it, vi } from "vitest";
import { Prisma } from "../../generated/prisma/index.js";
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
  const deleteFn = vi.fn<BookmarkPrismaClient["bookmark"]["delete"]>();

  const client: BookmarkPrismaClient = {
    user: { upsert: userUpsert },
    bookmark: {
      findMany,
      findUnique,
      create,
      delete: deleteFn,
    },
  };

  return { client, userUpsert, findMany, findUnique, create, deleteFn };
}

describe("PrismaBookmarkRepository (L21 仓储层契约与错误映射)", () => {
  it("findAll 无过滤条件时应使用 include 预加载标签并映射为标准 BookmarkRecord", async () => {
    const { client, findMany } = createFakePrismaClient();
    const createdAt = new Date("2026-12-17T08:00:00.000Z");
    const fakeRow: BookmarkWithTagsRow = {
      id: "bm_pg_1",
      title: "Prisma 6 指南",
      url: "https://www.prisma.io/docs",
      createdAt,
      bookmarkTags: [{ tag: { name: "database" } }, { tag: { name: "ts" } }],
    };

    findMany.mockResolvedValueOnce([fakeRow]);

    const repo = new PrismaBookmarkRepository(client);
    const items = await repo.findAll();

    expect(findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: { createdAt: "asc" },
      include: {
        bookmarkTags: {
          include: { tag: true },
          orderBy: { tag: { name: "asc" } },
        },
      },
    });
    expect(items).toEqual([
      {
        id: "bm_pg_1",
        title: "Prisma 6 指南",
        url: "https://www.prisma.io/docs",
        tags: ["database", "ts"],
        createdAt: "2026-12-17T08:00:00.000Z",
      },
    ]);
  });

  it("findAll 传入带空白的 tagFilter 时应 trim 并生成嵌套 some 过滤条件", async () => {
    const { client, findMany } = createFakePrismaClient();
    findMany.mockResolvedValueOnce([]);

    const repo = new PrismaBookmarkRepository(client);
    await repo.findAll("  prisma  ");

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { bookmarkTags: { some: { tag: { name: "prisma" } } } },
      }),
    );
  });

  it("findById 未找到记录时应返回 null", async () => {
    const { client, findUnique } = createFakePrismaClient();
    findUnique.mockResolvedValueOnce(null);

    const repo = new PrismaBookmarkRepository(client);
    const found = await repo.findById("bm_missing");

    expect(found).toBeNull();
  });

  it("create 应先 upsert 默认归属用户，再通过 connectOrCreate 关联标签", async () => {
    const { client, userUpsert, create } = createFakePrismaClient();
    const createdAt = new Date("2026-12-17T09:30:00.000Z");

    userUpsert.mockResolvedValueOnce({ id: "u_default_1" });

    const createdRow: BookmarkWithTagsRow = {
      id: "bm_pg_2",
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      createdAt,
      bookmarkTags: [{ tag: { name: "postgres" } }, { tag: { name: "sql" } }],
    };
    create.mockResolvedValueOnce(createdRow);

    const repo = new PrismaBookmarkRepository(client);
    const record = await repo.create({
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      tags: ["postgres", "sql", "postgres"],
    });

    expect(userUpsert).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: "u_default_1",
          title: "PostgreSQL 官方手册",
          url: "https://www.postgresql.org/docs/",
          bookmarkTags: {
            create: [
              {
                tag: {
                  connectOrCreate: {
                    where: { name: "postgres" },
                    create: { name: "postgres" },
                  },
                },
              },
              {
                tag: {
                  connectOrCreate: {
                    where: { name: "sql" },
                    create: { name: "sql" },
                  },
                },
              },
            ],
          },
        },
      }),
    );
    expect(record).toEqual({
      id: "bm_pg_2",
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      tags: ["postgres", "sql"],
      createdAt: "2026-12-17T09:30:00.000Z",
    });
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
