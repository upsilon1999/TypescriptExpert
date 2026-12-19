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
 * 书签业务服务层：只处理业务规则、归属隔离与领域异常，完全不感知 HTTP/Fastify 对象。
 * 跨用户访问他人书签时，仓储层返回 null/false，服务层统一抛 404 防止泄露资源存在性。
 */
export class BookmarkService {
  constructor(private readonly repository: BookmarkRepository) {}

  async listBookmarks(
    userId: string,
    query: ListBookmarksQuery,
  ): Promise<PaginatedBookmarksResult> {
    return this.repository.findPage(userId, query);
  }

  async getBookmarkById(userId: string, id: string): Promise<BookmarkRecord> {
    const found = await this.repository.findById(userId, id);
    if (found === null) {
      throw new BookmarkNotFoundError(id);
    }
    return found;
  }

  async createBookmark(
    userId: string,
    input: CreateBookmarkInput,
  ): Promise<BookmarkRecord> {
    return this.repository.create(userId, input);
  }

  async updateBookmark(
    userId: string,
    id: string,
    input: UpdateBookmarkInput,
  ): Promise<BookmarkRecord> {
    const updated = await this.repository.updateById(userId, id, input);
    if (updated === null) {
      throw new BookmarkNotFoundError(id);
    }
    return updated;
  }

  async deleteBookmark(userId: string, id: string): Promise<void> {
    const deleted = await this.repository.deleteById(userId, id);
    if (!deleted) {
      throw new BookmarkNotFoundError(id);
    }
  }
}
