import type {
  BookmarkCursor,
  BookmarkRecord,
  CreateBookmarkInput,
  ListBookmarksQuery,
  PaginatedBookmarksResult,
  UpdateBookmarkInput,
} from "../types/bookmark.js";
import { encodeBookmarkCursor } from "../utils/cursor.js";

export interface BookmarkRepository {
  findPage(query: ListBookmarksQuery): Promise<PaginatedBookmarksResult>;
  findById(id: string): Promise<BookmarkRecord | null>;
  create(input: CreateBookmarkInput): Promise<BookmarkRecord>;
  updateById(id: string, input: UpdateBookmarkInput): Promise<BookmarkRecord | null>;
  deleteById(id: string): Promise<boolean>;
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
 * 支持多标签 AND 筛选、大小写不敏感关键词搜索、(createdAt, id) 复合游标分页与局部更新。
 */
export class InMemoryBookmarkRepository implements BookmarkRepository {
  private readonly store = new Map<string, BookmarkRecord>();
  private sequence = 1;

  async findPage(query: ListBookmarksQuery): Promise<PaginatedBookmarksResult> {
    const keyword = query.q?.toLowerCase();

    let filtered = Array.from(this.store.values());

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
    const items = hasMore ? fetched.slice(0, query.limit) : fetched;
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
    return this.store.get(id) ?? null;
  }

  async create(input: CreateBookmarkInput): Promise<BookmarkRecord> {
    const id = `bm_${String(this.sequence++).padStart(4, "0")}`;
    const record: BookmarkRecord = {
      id,
      title: input.title,
      url: input.url,
      tags: [...input.tags],
      createdAt: new Date().toISOString(),
    };
    this.store.set(record.id, record);
    return record;
  }

  async updateById(
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord | null> {
    const existing = this.store.get(id);
    if (existing === undefined) {
      return null;
    }

    const updated: BookmarkRecord = {
      ...existing,
      title: input.title ?? existing.title,
      url: input.url ?? existing.url,
      tags: input.tags !== undefined ? [...input.tags] : existing.tags,
    };
    this.store.set(id, updated);
    return updated;
  }

  async deleteById(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}
