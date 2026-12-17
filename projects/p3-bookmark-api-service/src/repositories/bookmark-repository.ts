import type { BookmarkRecord, CreateBookmarkInput } from "../types/bookmark.js";

export interface BookmarkRepository {
  findAll(tagFilter?: string): Promise<readonly BookmarkRecord[]>;
  findById(id: string): Promise<BookmarkRecord | null>;
  create(input: CreateBookmarkInput): Promise<BookmarkRecord>;
  deleteById(id: string): Promise<boolean>;
}

/**
 * 内存仓储实现（L20 阶段使用；L21 将在不改动 Route/Service 的前提下替换为 Prisma + PostgreSQL 实现）。
 */
export class InMemoryBookmarkRepository implements BookmarkRepository {
  private readonly store = new Map<string, BookmarkRecord>();
  private sequence = 1;

  async findAll(tagFilter?: string): Promise<readonly BookmarkRecord[]> {
    const allItems = Array.from(this.store.values());
    const normalizedTag = tagFilter?.trim();
    if (normalizedTag !== undefined && normalizedTag.length > 0) {
      return allItems.filter((item) => item.tags.includes(normalizedTag));
    }
    return allItems;
  }

  async findById(id: string): Promise<BookmarkRecord | null> {
    return this.store.get(id) ?? null;
  }

  async create(input: CreateBookmarkInput): Promise<BookmarkRecord> {
    const record: BookmarkRecord = {
      id: `bm_${this.sequence++}`,
      title: input.title,
      url: input.url,
      tags: [...input.tags],
      createdAt: new Date().toISOString(),
    };
    this.store.set(record.id, record);
    return record;
  }

  async deleteById(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}
