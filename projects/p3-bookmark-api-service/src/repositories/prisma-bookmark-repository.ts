import { Prisma } from "../../generated/prisma/index.js";
import type {
  BookmarkRecord,
  CreateBookmarkInput,
  ListBookmarksQuery,
  PaginatedBookmarksResult,
  UpdateBookmarkInput,
} from "../types/bookmark.js";
import { encodeBookmarkCursor } from "../utils/cursor.js";
import type { BookmarkRepository } from "./bookmark-repository.js";

export interface BookmarkWithTagsRow {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly createdAt: Date;
  readonly bookmarkTags: readonly {
    readonly tag: {
      readonly name: string;
    };
  }[];
}

export interface BookmarkIncludeConfig {
  readonly bookmarkTags: {
    readonly include: { readonly tag: true };
    readonly orderBy: { readonly tag: { readonly name: "asc" } };
  };
}

/**
 * 供 PrismaBookmarkRepository 依赖的最小强类型客户端契约（真实 PrismaClient 天然结构化满足），
 * L23 起全面要求所有查询、更新与删除绑定 userId，防止跨用户越权（BOLA / IDOR）。
 */
export interface BookmarkPrismaClient {
  readonly bookmark: {
    findMany(args: {
      where: Prisma.BookmarkWhereInput;
      orderBy: [{ createdAt: "desc" }, { id: "desc" }];
      take: number;
      include: BookmarkIncludeConfig;
    }): Promise<BookmarkWithTagsRow[]>;
    findFirst(args: {
      where: { id: string; userId: string };
      include: BookmarkIncludeConfig;
    }): Promise<BookmarkWithTagsRow | null>;
    create(args: {
      data: {
        userId: string;
        title: string;
        url: string;
        bookmarkTags: {
          create: {
            tag: {
              connectOrCreate: {
                where: { name: string };
                create: { name: string };
              };
            };
          }[];
        };
      };
      include: BookmarkIncludeConfig;
    }): Promise<BookmarkWithTagsRow>;
    update(args: {
      where: { id: string; userId: string };
      data: {
        title?: string;
        url?: string;
        bookmarkTags?: {
          deleteMany: Record<string, never>;
          create: {
            tag: {
              connectOrCreate: {
                where: { name: string };
                create: { name: string };
              };
            };
          }[];
        };
      };
      include: BookmarkIncludeConfig;
    }): Promise<BookmarkWithTagsRow>;
    delete(args: { where: { id: string; userId: string } }): Promise<unknown>;
  };
}

const BOOKMARK_INCLUDE: BookmarkIncludeConfig = {
  bookmarkTags: {
    include: { tag: true },
    orderBy: { tag: { name: "asc" } },
  },
};

function toBookmarkRecord(row: BookmarkWithTagsRow): BookmarkRecord {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    tags: row.bookmarkTags.map((bt) => bt.tag.name),
    createdAt: row.createdAt.toISOString(),
  };
}

function isPrismaNotFoundError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2025";
  }
  return false;
}

function buildTagConnectOrCreate(tags: readonly string[]) {
  const uniqueTags = Array.from(new Set(tags));
  return uniqueTags.map((name) => ({
    tag: {
      connectOrCreate: {
        where: { name },
        create: { name },
      },
    },
  }));
}

/**
 * 基于 Prisma 6 + PostgreSQL 16 的真实数据库仓储实现。
 * L23 起移除临时默认用户，所有操作强制绑定当前已认证用户的 userId 实现私有归属隔离。
 */
export class PrismaBookmarkRepository implements BookmarkRepository {
  constructor(private readonly prisma: BookmarkPrismaClient) {}

  async findPage(
    userId: string,
    query: ListBookmarksQuery,
  ): Promise<PaginatedBookmarksResult> {
    const andConditions: Prisma.BookmarkWhereInput[] = [{ userId }];

    for (const tagName of query.tags) {
      andConditions.push({
        bookmarkTags: { some: { tag: { name: tagName } } },
      });
    }

    if (query.q !== undefined && query.q.length > 0) {
      andConditions.push({
        OR: [
          { title: { contains: query.q, mode: "insensitive" } },
          { url: { contains: query.q, mode: "insensitive" } },
        ],
      });
    }

    if (query.cursor !== undefined) {
      const cursorDate = new Date(query.cursor.createdAt);
      andConditions.push({
        OR: [
          { createdAt: { lt: cursorDate } },
          {
            AND: [
              { createdAt: { equals: cursorDate } },
              { id: { lt: query.cursor.id } },
            ],
          },
        ],
      });
    }

    const rows = await this.prisma.bookmark.findMany({
      where: { AND: andConditions },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      include: BOOKMARK_INCLUDE,
    });

    const hasMore = rows.length > query.limit;
    const sliced = hasMore ? rows.slice(0, query.limit) : rows;
    const items = sliced.map(toBookmarkRecord);
    const lastItem = items.at(-1);
    const nextCursor =
      hasMore && lastItem !== undefined
        ? encodeBookmarkCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
        : null;

    return {
      items,
      pageInfo: {
        limit: query.limit,
        hasMore,
        nextCursor,
      },
    };
  }

  async findById(userId: string, id: string): Promise<BookmarkRecord | null> {
    const row = await this.prisma.bookmark.findFirst({
      where: { id, userId },
      include: BOOKMARK_INCLUDE,
    });

    return row === null ? null : toBookmarkRecord(row);
  }

  async create(userId: string, input: CreateBookmarkInput): Promise<BookmarkRecord> {
    const row = await this.prisma.bookmark.create({
      data: {
        userId,
        title: input.title,
        url: input.url,
        bookmarkTags: {
          create: buildTagConnectOrCreate(input.tags),
        },
      },
      include: BOOKMARK_INCLUDE,
    });

    return toBookmarkRecord(row);
  }

  async updateById(
    userId: string,
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord | null> {
    const data: {
      title?: string;
      url?: string;
      bookmarkTags?: {
        deleteMany: Record<string, never>;
        create: ReturnType<typeof buildTagConnectOrCreate>;
      };
    } = {};

    if (input.title !== undefined) {
      data.title = input.title;
    }
    if (input.url !== undefined) {
      data.url = input.url;
    }
    if (input.tags !== undefined) {
      data.bookmarkTags = {
        deleteMany: {},
        create: buildTagConnectOrCreate(input.tags),
      };
    }

    try {
      const row = await this.prisma.bookmark.update({
        where: { id, userId },
        data,
        include: BOOKMARK_INCLUDE,
      });
      return toBookmarkRecord(row);
    } catch (error: unknown) {
      if (isPrismaNotFoundError(error)) {
        return null;
      }
      throw error;
    }
  }

  async deleteById(userId: string, id: string): Promise<boolean> {
    try {
      await this.prisma.bookmark.delete({ where: { id, userId } });
      return true;
    } catch (error: unknown) {
      if (isPrismaNotFoundError(error)) {
        return false;
      }
      throw error;
    }
  }
}
