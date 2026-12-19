import { describe, expect, it } from "vitest";
import { InvalidCursorError } from "../errors/problem-details.js";
import { decodeBookmarkCursor, encodeBookmarkCursor } from "./cursor.js";

describe("Bookmark Cursor Base64URL 编解码器 (L22)", () => {
  it("应对合法 (createdAt, id) 锚点实现无损往返编码，且不含 + / = 非 URL 安全字符", () => {
    const original = {
      createdAt: "2026-12-19T08:30:00.123Z",
      id: "bm_0042",
    };

    const token = encodeBookmarkCursor(original);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeBookmarkCursor(token)).toEqual(original);
  });

  it("遇到空字符串、非 Base64URL、截断 JSON 或非法时间戳时应统一抛出 InvalidCursorError", () => {
    expect(() => decodeBookmarkCursor("")).toThrow(InvalidCursorError);
    expect(() => decodeBookmarkCursor("   ")).toThrow(InvalidCursorError);
    expect(() => decodeBookmarkCursor("not+valid/base64=")).toThrow(InvalidCursorError);
    expect(() => decodeBookmarkCursor("e30")).toThrow(InvalidCursorError); // {}

    const badDateToken = Buffer.from(
      JSON.stringify({ createdAt: "not-a-date", id: "bm_0001" }),
      "utf8",
    ).toString("base64url");
    expect(() => decodeBookmarkCursor(badDateToken)).toThrow(InvalidCursorError);
  });
});
