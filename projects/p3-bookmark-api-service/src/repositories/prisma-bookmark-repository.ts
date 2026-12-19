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
 * 既保证零 any，又方便在无外部 PostgreSQL 容器时编写严格类型的单元测试。
 */
export interface BookmarkPrismaClient {
  readonly user: {
    upsert(args: {
      where: { email: string };
      update: Record<string, never>;
      create: { email: string; name: string };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  readonly bookmark: {
    findMany(args: {
      where: Prisma.BookmarkWhereInput;
      orderBy: [{ createdAt: "desc" }, { id: "desc" }];
      take: number;
      include: BookmarkIncludeConfig;
    }): Promise<BookmarkWithTagsRow[]>;
    findUnique(args: {
      where: { id: string };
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
      where: { id: string };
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
    delete(args: { where: { id: string } }): Promise<unknown>;
  };
}

export interface PrismaBookmarkRepositoryOptions {
  readonly defaultOwnerEmail?: string;
  readonly defaultOwnerName?: string;
}

const DEFAULT_OWNER_EMAIL = "demo@bookmark.local";
const DEFAULT_OWNER_NAME = "Demo Owner";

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
 * 支持多标签 AND 筛选、大小写不敏感关键词检索、(createdAt DESC, id DESC) 游标分页与局部更新。
 */
export class PrismaBookmarkRepository implements BookmarkRepository {
  private readonly defaultOwnerEmail: string;
  private readonly defaultOwnerName: string;

  constructor(
    private readonly prisma: BookmarkPrismaClient,
    options?: PrismaBookmarkRepositoryOptions,
  ) {
    this.defaultOwnerEmail = options?.defaultOwnerEmail ?? DEFAULT_OWNER_EMAIL;
    this.defaultOwnerName = options?.defaultOwnerName ?? DEFAULT_OWNER_NAME;
  }

  /**
   * L21–L22 尚未引入多用户登录（L23 实现），先通过幂等 upsert 保证默认归属用户存在，满足外键约束。
   */
  private async ensureDefaultOwnerId(): Promise<string> {
    const owner = await this.prisma.user.upsert({
      where: { email: this.defaultOwnerEmail },
      update: {},
      create: {
        email: this.defaultOwnerEmail,
        name: this.defaultOwnerName,
      },
      select: { id: true },
    });
    return owner.id;
  }

  async findPage(query: ListBookmarksQuery): Promise<PaginatedBookmarksResult> {
    const andConditions: Prisma.BookmarkWhereInput[] = [];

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

    const where: Prisma.BookmarkWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const rows = await this.prisma.bookmark.findMany({
      where,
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

  async findById(id: string): Promise<BookmarkRecord | null> {
    const row = await this.prisma.bookmark.findUnique({
      where: { id },
      include: BOOKMARK_INCLUDE,
    });

    return row === null ? null : toBookmarkRecord(row);
  }

  async create(input: CreateBookmarkInput): Promise<BookmarkRecord> {
    const ownerId = await this.ensureDefaultOwnerId();
    const row = await this.prisma.bookmark.create({
      data: {
        userId: ownerId,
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
        where: { id },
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

  async deleteById(id: string): Promise<boolean> {
    try {
      await this.prisma.bookmark.delete({ where: { id } });
      return true;
    } catch (error: unknown) {
      if (isPrismaNotFoundError(error)) {
        return false;
      }
      throw error;
    }
  }
}
