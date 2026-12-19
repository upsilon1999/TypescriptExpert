export interface BookmarkRecord {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly tags: readonly string[];
  readonly createdAt: string;
}

export interface CreateBookmarkInput {
  readonly title: string;
  readonly url: string;
  readonly tags: readonly string[];
}

export interface UpdateBookmarkInput {
  readonly title?: string;
  readonly url?: string;
  readonly tags?: readonly string[];
}

export interface BookmarkCursor {
  readonly createdAt: string;
  readonly id: string;
}

export interface ListBookmarksQuery {
  readonly q?: string;
  readonly tags: readonly string[];
  readonly limit: number;
  readonly cursor?: BookmarkCursor;
}

export interface PaginatedBookmarksResult {
  readonly items: readonly BookmarkRecord[];
  readonly pageInfo: {
    readonly limit: number;
    readonly hasMore: boolean;
    readonly nextCursor: string | null;
  };
}
