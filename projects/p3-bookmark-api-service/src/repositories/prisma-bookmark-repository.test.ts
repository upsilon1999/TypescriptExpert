import { describe, expect, it, vi } from "vitest";
import { Prisma } from "../../generated/prisma/index.js";
import { decodeBookmarkCursor } from "../utils/cursor.js";
import {
  type BookmarkPrismaClient,
  type BookmarkWithTagsRow,
  PrismaBookmarkRepository,
} from "./prisma-bookmark-repository.js";

function createFakePrismaClient() {
  const findMany = vi.fn<BookmarkPrismaClient["bookmark"]["findMany"]>();
  const findFirst = vi.fn<BookmarkPrismaClient["bookmark"]["findFirst"]>();
  const create = vi.fn<BookmarkPrismaClient["bookmark"]["create"]>();
  const update = vi.fn<BookmarkPrismaClient["bookmark"]["update"]>();
  const deleteFn = vi.fn<BookmarkPrismaClient["bookmark"]["delete"]>();

  const client: BookmarkPrismaClient = {
    bookmark: {
      findMany,
      findFirst,
      create,
      update,
      delete: deleteFn,
    },
  };

  return { client, findMany, findFirst, create, update, deleteFn };
}

describe("PrismaBookmarkRepository (L23 私有书签归属隔离 + 游标分页检索)", () => {
  it("findPage 应强制附带 userId 过滤，并使用 take: limit + 1、复合倒序与 include 预加载", async () => {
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

    findMany.mockResolvedValueOnce([row1, row2]);

    const repo = new PrismaBookmarkRepository(client);
    const page = await repo.findPage("usr_alice", {
      q: "prisma",
      tags: ["ts", "db"],
      limit: 1,
      cursor: { createdAt: "2026-12-19T09:00:00.000Z", id: "bm_pg_9" },
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { userId: "usr_alice" },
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

  it("findById 应按 { id, userId } 联合条件查询，未命中或不属于当前用户时返回 null", async () => {
    const { client, findFirst } = createFakePrismaClient();
    findFirst.mockResolvedValueOnce(null);

    const repo = new PrismaBookmarkRepository(client);
    expect(await repo.findById("usr_bob", "bm_alice_1")).toBeNull();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bm_alice_1", userId: "usr_bob" },
      }),
    );
  });

  it("create 应使用传入的已认证 userId 并通过 connectOrCreate 关联去重标签", async () => {
    const { client, create } = createFakePrismaClient();
    const createdAt = new Date("2026-12-17T09:30:00.000Z");

    create.mockResolvedValueOnce({
      id: "bm_pg_2",
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      createdAt,
      bookmarkTags: [{ tag: { name: "postgres" } }, { tag: { name: "sql" } }],
    });

    const repo = new PrismaBookmarkRepository(client);
    const record = await repo.create("usr_alice", {
      title: "PostgreSQL 官方手册",
      url: "https://www.postgresql.org/docs/",
      tags: ["postgres", "sql", "postgres"],
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "usr_alice" }),
      }),
    );
    expect(record.tags).toEqual(["postgres", "sql"]);
  });

  it("updateById 应带 { id, userId } 条件，命中 P2025 返回 null、其他异常向上透传", async () => {
    const { client, update } = createFakePrismaClient();
    const repo = new PrismaBookmarkRepository(client);

    update.mockResolvedValueOnce({
      id: "bm_pg_3",
      title: "新标题",
      url: "https://example.com",
      createdAt: new Date("2026-12-19T08:00:00.000Z"),
      bookmarkTags: [{ tag: { name: "new-tag" } }],
    });

    const updated = await repo.updateById("usr_alice", "bm_pg_3", {
      title: "新标题",
      tags: ["new-tag"],
    });
    expect(updated?.title).toBe("新标题");
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bm_pg_3", userId: "usr_alice" },
      }),
    );

    const p2025 = new Prisma.PrismaClientKnownRequestError("Record not found", {
      code: "P2025",
      clientVersion: "6.19.0",
    });
    update.mockRejectedValueOnce(p2025);
    expect(await repo.updateById("usr_bob", "bm_pg_3", { title: "x" })).toBeNull();

    const dbDown = new Error("Connection lost");
    update.mockRejectedValueOnce(dbDown);
    await expect(
      repo.updateById("usr_alice", "bm_error", { title: "x" }),
    ).rejects.toThrow("Connection lost");
  });

  it("deleteById 应带 { id, userId } 条件，命中 P2025 返回 false、其他异常向上透传", async () => {
    const { client, deleteFn } = createFakePrismaClient();
    const repo = new PrismaBookmarkRepository(client);

    const p2025 = new Prisma.PrismaClientKnownRequestError(
      "Record to delete does not exist.",
      { code: "P2025", clientVersion: "6.19.0" },
    );
    deleteFn.mockRejectedValueOnce(p2025);
    expect(await repo.deleteById("usr_bob", "bm_alice_1")).toBe(false);
    expect(deleteFn).toHaveBeenCalledWith({
      where: { id: "bm_alice_1", userId: "usr_bob" },
    });

    const dbDown = new Error("Connection terminated unexpectedly");
    deleteFn.mockRejectedValueOnce(dbDown);
    await expect(repo.deleteById("usr_alice", "bm_error")).rejects.toThrow(
      "Connection terminated unexpectedly",
    );
  });
});
