import { Prisma } from "../../generated/prisma/index.js";
import type { BookmarkRecord, CreateBookmarkInput } from "../types/bookmark.js";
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
      orderBy: { createdAt: "asc" };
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

/**
 * 基于 Prisma 6 + PostgreSQL 16 的真实数据库仓储实现。
 * 严格实现 L20 定义的 BookmarkRepository 契约，从而在不改一行 Route/Service 代码的前提下完成落库切换。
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
   * L21 尚未引入多用户登录（L23 实现），先通过幂等 upsert 保证默认归属用户存在，满足 User -> Bookmark 外键约束。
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

  async findAll(tagFilter?: string): Promise<readonly BookmarkRecord[]> {
    const normalizedTag = tagFilter?.trim();
    const where: Prisma.BookmarkWhereInput =
      normalizedTag !== undefined && normalizedTag.length > 0
        ? { bookmarkTags: { some: { tag: { name: normalizedTag } } } }
        : {};

    const rows = await this.prisma.bookmark.findMany({
      where,
      orderBy: { createdAt: "asc" },
      include: BOOKMARK_INCLUDE,
    });

    return rows.map(toBookmarkRecord);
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
    // 防御性去重：即使上层绕过校验直接调用 Repository，也不会因重复标签撞上复合主键冲突
    const uniqueTags = Array.from(new Set(input.tags));
    const row = await this.prisma.bookmark.create({
      data: {
        userId: ownerId,
        title: input.title,
        url: input.url,
        bookmarkTags: {
          create: uniqueTags.map((name) => ({
            tag: {
              connectOrCreate: {
                where: { name },
                create: { name },
              },
            },
          })),
        },
      },
      include: BOOKMARK_INCLUDE,
    });

    return toBookmarkRecord(row);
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
