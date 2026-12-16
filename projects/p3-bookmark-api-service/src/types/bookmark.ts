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

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

const MAX_TITLE_LENGTH = 120;
const MAX_TAGS_COUNT = 10;
const MAX_TAG_LENGTH = 30;

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCreateBookmarkInput(
  raw: unknown,
): ValidationResult<CreateBookmarkInput> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "请求体必须是一个 JSON 对象" };
  }

  const rawTitle: unknown = "title" in raw ? raw.title : undefined;
  if (typeof rawTitle !== "string" || rawTitle.trim().length === 0) {
    return { ok: false, error: "字段 title 必须为非空字符串" };
  }
  const title = rawTitle.trim();
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `字段 title 长度不能超过 ${MAX_TITLE_LENGTH} 个字符` };
  }

  const rawUrl: unknown = "url" in raw ? raw.url : undefined;
  if (typeof rawUrl !== "string" || !isSafeHttpUrl(rawUrl.trim())) {
    return { ok: false, error: "字段 url 必须为合法的 http:// 或 https:// 网址" };
  }
  const url = rawUrl.trim();

  const rawTags: unknown = "tags" in raw ? raw.tags : undefined;
  if (rawTags === undefined) {
    return { ok: true, value: { title, url, tags: [] } };
  }
  if (!Array.isArray(rawTags)) {
    return { ok: false, error: "字段 tags 必须为字符串数组" };
  }
  if (rawTags.length > MAX_TAGS_COUNT) {
    return { ok: false, error: `标签数量不能超过 ${MAX_TAGS_COUNT} 个` };
  }

  const dedupedTags: string[] = [];
  const seen = new Set<string>();
  for (const item of rawTags) {
    if (typeof item !== "string" || item.trim().length === 0) {
      return { ok: false, error: "tags 中的每一项都必须为非空字符串" };
    }
    const normalized = item.trim();
    if (normalized.length > MAX_TAG_LENGTH) {
      return { ok: false, error: `单个标签长度不能超过 ${MAX_TAG_LENGTH} 个字符` };
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      dedupedTags.push(normalized);
    }
  }

  return { ok: true, value: { title, url, tags: dedupedTags } };
}
