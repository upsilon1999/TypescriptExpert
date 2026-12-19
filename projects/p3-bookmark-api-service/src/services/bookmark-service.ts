import { BookmarkNotFoundError } from "../errors/problem-details.js";
import type { BookmarkRepository } from "../repositories/bookmark-repository.js";
import type {
  BookmarkRecord,
  CreateBookmarkInput,
  ListBookmarksQuery,
  PaginatedBookmarksResult,
  UpdateBookmarkInput,
} from "../types/bookmark.js";

export { BookmarkNotFoundError };

/**
 * 书签业务服务层：只处理业务规则与领域异常，完全不感知 HTTP/Fastify 对象。
 */
export class BookmarkService {
  constructor(private readonly repository: BookmarkRepository) {}

  async listBookmarks(
    query: ListBookmarksQuery,
  ): Promise<PaginatedBookmarksResult> {
    return this.repository.findPage(query);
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

  async updateBookmark(
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord> {
    const updated = await this.repository.updateById(id, input);
    if (updated === null) {
      throw new BookmarkNotFoundError(id);
    }
    return updated;
  }

  async deleteBookmark(id: string): Promise<void> {
    const deleted = await this.repository.deleteById(id);
    if (!deleted) {
      throw new BookmarkNotFoundError(id);
    }
  }
}
