import { z } from "zod";
import type {
  BookmarkRecord,
  CreateBookmarkInput,
  ListBookmarksQuery,
  PaginatedBookmarksResult,
  UpdateBookmarkInput,
} from "../types/bookmark.js";
import { decodeBookmarkCursor } from "../utils/cursor.js";

const MAX_TITLE_LENGTH = 120;
const MAX_TAGS_COUNT = 10;
const MAX_TAG_LENGTH = 30;
const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 50;

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const titleSchema = z
  .string({ required_error: "字段 title 必须为非空字符串", invalid_type_error: "字段 title 必须为字符串" })
  .trim()
  .min(1, "字段 title 必须为非空字符串")
  .max(MAX_TITLE_LENGTH, `字段 title 长度不能超过 ${MAX_TITLE_LENGTH} 个字符`);

const urlSchema = z
  .string({ required_error: "字段 url 必须为合法网址", invalid_type_error: "字段 url 必须为字符串" })
  .trim()
  .refine(isSafeHttpUrl, "字段 url 必须为合法的 http:// 或 https:// 网址");

const tagItemSchema = z
  .string({ invalid_type_error: "tags 中的每一项都必须为非空字符串" })
  .trim()
  .min(1, "tags 中的每一项都必须为非空字符串")
  .max(MAX_TAG_LENGTH, `单个标签长度不能超过 ${MAX_TAG_LENGTH} 个字符`);

const dedupedTagsSchema = z
  .array(tagItemSchema, { invalid_type_error: "字段 tags 必须为字符串数组" })
  .max(MAX_TAGS_COUNT, `标签数量不能超过 ${MAX_TAGS_COUNT} 个`)
  .transform((tags) => Array.from(new Set(tags)));

export const createBookmarkBodySchema = z.object({
  title: titleSchema,
  url: urlSchema,
  tags: dedupedTagsSchema.optional().default([]),
});

export const updateBookmarkBodySchema = z
  .object({
    title: titleSchema.optional(),
    url: urlSchema.optional(),
    tags: dedupedTagsSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.title !== undefined ||
      data.url !== undefined ||
      data.tags !== undefined,
    { message: "至少需要提供一个要更新的字段（title、url 或 tags）" },
  );

export const bookmarkParamsSchema = z.object({
  id: z.string().trim().min(1, "路径参数 id 不能为空"),
});

const strictPositiveIntQuerySchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    let parsed: number;
    if (typeof val === "number") {
      if (!Number.isInteger(val)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "参数 limit 必须为正整数" });
        return z.NEVER;
      }
      parsed = val;
    } else {
      const trimmed = val.trim();
      if (!/^\d+$/.test(trimmed)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "参数 limit 必须为正整数" });
        return z.NEVER;
      }
      parsed = Number.parseInt(trimmed, 10);
    }

    if (parsed < 1 || parsed > MAX_PAGE_LIMIT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `参数 limit 必须在 1 到 ${MAX_PAGE_LIMIT} 之间`,
      });
      return z.NEVER;
    }
    return parsed;
  });

function normalizeTagList(rawTag?: string, rawTags?: string | readonly string[]): string[] {
  const rawEntries: string[] = [];
  if (rawTag !== undefined) {
    rawEntries.push(rawTag);
  }
  if (typeof rawTags === "string") {
    rawEntries.push(rawTags);
  } else if (Array.isArray(rawTags)) {
    rawEntries.push(...rawTags);
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const entry of rawEntries) {
    for (const part of entry.split(",")) {
      const normalized = part.trim();
      if (normalized.length > 0 && !seen.has(normalized)) {
        seen.add(normalized);
        deduped.push(normalized);
      }
    }
  }
  return deduped;
}

export const rawListBookmarksQuerySchema = z.object({
  q: z.string().trim().max(100, "搜索关键词长度不能超过 100 个字符").optional(),
  tag: z.string().trim().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  limit: strictPositiveIntQuerySchema.optional(),
  cursor: z.string().trim().min(1, "参数 cursor 不能为空字符串").optional(),
});

export function parseCreateBookmarkBody(raw: unknown): CreateBookmarkInput {
  return createBookmarkBodySchema.parse(raw);
}

export function parseUpdateBookmarkBody(raw: unknown): UpdateBookmarkInput {
  const parsed = updateBookmarkBodySchema.parse(raw);
  const result: { title?: string; url?: string; tags?: readonly string[] } = {};
  if (parsed.title !== undefined) {
    result.title = parsed.title;
  }
  if (parsed.url !== undefined) {
    result.url = parsed.url;
  }
  if (parsed.tags !== undefined) {
    result.tags = parsed.tags;
  }
  return result;
}

export function parseListBookmarksQuery(raw: unknown): ListBookmarksQuery {
  const parsed = rawListBookmarksQuerySchema.parse(raw);
  const tags = normalizeTagList(parsed.tag, parsed.tags);
  const limit = parsed.limit ?? DEFAULT_PAGE_LIMIT;

  const result: {
    q?: string;
    tags: readonly string[];
    limit: number;
    cursor?: ReturnType<typeof decodeBookmarkCursor>;
  } = { tags, limit };

  if (parsed.q !== undefined && parsed.q.length > 0) {
    result.q = parsed.q;
  }
  if (parsed.cursor !== undefined) {
    result.cursor = decodeBookmarkCursor(parsed.cursor);
  }

  return result;
}

/**
 * 出参 DTO 契约：保证对外只输出公开字段，即使底层模型新增 userId/内部字段也绝不泄露。
 */
export const bookmarkResponseSchema: z.ZodType<BookmarkRecord> = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  tags: z.array(z.string()),
  createdAt: z.string(),
});

export const paginatedBookmarksResponseSchema: z.ZodType<PaginatedBookmarksResult> = z.object({
  items: z.array(bookmarkResponseSchema),
  pageInfo: z.object({
    limit: z.number().int().positive(),
    hasMore: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});
