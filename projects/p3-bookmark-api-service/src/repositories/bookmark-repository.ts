import type {
  BookmarkCursor,
  BookmarkRecord,
  CreateBookmarkInput,
  ListBookmarksQuery,
  PaginatedBookmarksResult,
  UpdateBookmarkInput,
} from "../types/bookmark.js";
import { encodeBookmarkCursor } from "../utils/cursor.js";

/**
 * 书签仓储契约（L23 强制所有读写删查绑定 userId，从数据访问层彻底杜绝 BOLA / IDOR 越权）。
 */
export interface BookmarkRepository {
  findPage(userId: string, query: ListBookmarksQuery): Promise<PaginatedBookmarksResult>;
  findById(userId: string, id: string): Promise<BookmarkRecord | null>;
  create(userId: string, input: CreateBookmarkInput): Promise<BookmarkRecord>;
  updateById(
    userId: string,
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord | null>;
  deleteById(userId: string, id: string): Promise<boolean>;
}

interface StoredBookmark extends BookmarkRecord {
  readonly userId: string;
}

function toPublicRecord(stored: StoredBookmark): BookmarkRecord {
  return {
    id: stored.id,
    title: stored.title,
    url: stored.url,
    tags: [...stored.tags],
    createdAt: stored.createdAt,
  };
}

function compareDesc(a: BookmarkRecord, b: BookmarkRecord): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt > b.createdAt ? -1 : 1;
  }
  if (a.id !== b.id) {
    return a.id > b.id ? -1 : 1;
  }
  return 0;
}

function isStrictlyAfterCursor(record: BookmarkRecord, cursor: BookmarkCursor): boolean {
  return (
    record.createdAt < cursor.createdAt ||
    (record.createdAt === cursor.createdAt && record.id < cursor.id)
  );
}

/**
 * 内存仓储实现：与 PrismaBookmarkRepository 严格遵循同一 BookmarkRepository 契约，
 * 强制按 userId 隔离私有书签，支持多标签 AND 筛选、大小写不敏感搜索与复合游标分页。
 */
export class InMemoryBookmarkRepository implements BookmarkRepository {
  private readonly store = new Map<string, StoredBookmark>();
  private sequence = 1;

  async findPage(
    userId: string,
    query: ListBookmarksQuery,
  ): Promise<PaginatedBookmarksResult> {
    const keyword = query.q?.toLowerCase();

    let filtered = Array.from(this.store.values()).filter(
      (item) => item.userId === userId,
    );

    if (query.tags.length > 0) {
      filtered = filtered.filter((item) =>
        query.tags.every((requiredTag) => item.tags.includes(requiredTag)),
      );
    }

    if (keyword !== undefined && keyword.length > 0) {
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.url.toLowerCase().includes(keyword),
      );
    }

    filtered.sort(compareDesc);

    const activeCursor = query.cursor;
    const afterCursor =
      activeCursor === undefined
        ? filtered
        : filtered.filter((item) => isStrictlyAfterCursor(item, activeCursor));

    const fetched = afterCursor.slice(0, query.limit + 1);
    const hasMore = fetched.length > query.limit;
    const items = (hasMore ? fetched.slice(0, query.limit) : fetched).map(
      toPublicRecord,
    );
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
    const found = this.store.get(id);
    if (found === undefined || found.userId !== userId) {
      return null;
    }
    return toPublicRecord(found);
  }

  async create(userId: string, input: CreateBookmarkInput): Promise<BookmarkRecord> {
    const id = `bm_${String(this.sequence++).padStart(4, "0")}`;
    const stored: StoredBookmark = {
      id,
      userId,
      title: input.title,
      url: input.url,
      tags: [...input.tags],
      createdAt: new Date().toISOString(),
    };
    this.store.set(stored.id, stored);
    return toPublicRecord(stored);
  }

  async updateById(
    userId: string,
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord | null> {
    const existing = this.store.get(id);
    if (existing === undefined || existing.userId !== userId) {
      return null;
    }

    const updated: StoredBookmark = {
      ...existing,
      title: input.title ?? existing.title,
      url: input.url ?? existing.url,
      tags: input.tags !== undefined ? [...input.tags] : existing.tags,
    };
    this.store.set(id, updated);
    return toPublicRecord(updated);
  }

  async deleteById(userId: string, id: string): Promise<boolean> {
    const existing = this.store.get(id);
    if (existing === undefined || existing.userId !== userId) {
      return false;
    }
    return this.store.delete(id);
  }
}
