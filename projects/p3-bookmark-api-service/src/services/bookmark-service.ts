import type { BookmarkRepository } from "../repositories/bookmark-repository.js";
import type { BookmarkRecord, CreateBookmarkInput } from "../types/bookmark.js";

export class BookmarkNotFoundError extends Error {
  readonly code = "BOOKMARK_NOT_FOUND";
  readonly statusCode = 404;

  constructor(bookmarkId: string) {
    super(`未找到书签 ${bookmarkId}`);
    this.name = "BookmarkNotFoundError";
  }
}

/**
 * 书签业务服务层：只处理业务规则与领域异常，完全不感知 HTTP/Fastify 对象。
 */
export class BookmarkService {
  constructor(private readonly repository: BookmarkRepository) {}

  async listBookmarks(tagFilter?: string): Promise<{
    readonly total: number;
    readonly items: readonly BookmarkRecord[];
  }> {
    const items = await this.repository.findAll(tagFilter);
    return { total: items.length, items };
  }

  async getBookmarkById(id: string): Promise<BookmarkRecord> {
    const found = await this.repository.findById(id);
    if (found === null) {
      throw new BookmarkNotFoundError(id);
    }
    return found;
  }

  async createBookmark(input: CreateBookmarkInput): Promise<BookmarkRecord> {
    return this.repository.create(input);
  }

  async deleteBookmark(id: string): Promise<void> {
    const deleted = await this.repository.deleteById(id);
    if (!deleted) {
      throw new BookmarkNotFoundError(id);
    }
  }
}
