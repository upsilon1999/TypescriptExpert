import { describe, expect, it } from "vitest";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/index.js";
import {
  BookmarkNotFoundError,
  ConflictError,
  EmailAlreadyRegisteredError,
  InvalidCursorError,
  UnauthorizedError,
  mapErrorToProblem,
} from "./problem-details.js";

describe("mapErrorToProblem (L22 RFC 7807 全局错误映射器)", () => {
  it("应将 AppError 子类映射为对应状态码与标准 RFC 7807 字段", () => {
    const notFound = mapErrorToProblem(
      new BookmarkNotFoundError("bm_0001"),
      "/api/bookmarks/bm_0001",
    );
    expect(notFound).toEqual({
      type: "https://api.bookmark.local/problems/bookmark-not-found",
      title: "Not Found",
      status: 404,
      detail: "未找到书签 bm_0001",
      instance: "/api/bookmarks/bm_0001",
      code: "BOOKMARK_NOT_FOUND",
    });

    const badCursor = mapErrorToProblem(
      new InvalidCursorError(),
      "/api/bookmarks?cursor=bad",
    );
    expect(badCursor.status).toBe(400);
    expect(badCursor.code).toBe("INVALID_CURSOR");

    const conflict = mapErrorToProblem(new ConflictError(), "/api/bookmarks");
    expect(conflict.status).toBe(409);
    expect(conflict.code).toBe("RESOURCE_CONFLICT");

    const unauth = mapErrorToProblem(
      new UnauthorizedError("INVALID_CREDENTIALS", "邮箱或密码错误"),
      "/api/auth/login",
    );
    expect(unauth.status).toBe(401);
    expect(unauth.code).toBe("INVALID_CREDENTIALS");

    const dupEmail = mapErrorToProblem(
      new EmailAlreadyRegisteredError(),
      "/api/auth/register",
    );
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("应将 ZodError 映射为 400 VALIDATION_ERROR 并附带字段级 errors 明细", () => {
    const schema = z.object({
      title: z.string().min(1, "标题不能为空"),
      limit: z.number().int().positive("必须是正整数"),
    });
    const parsed = schema.safeParse({ title: "", limit: -1 });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const problem = mapErrorToProblem(parsed.error, "/api/bookmarks");
    expect(problem.status).toBe(400);
    expect(problem.code).toBe("VALIDATION_ERROR");
    expect(problem.errors).toEqual([
      { field: "title", message: "标题不能为空" },
      { field: "limit", message: "必须是正整数" },
    ]);
  });

  it("应将 Prisma P2002 / P2003 映射为 409 / 400，不泄露数据库表名或约束原话", () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed on the fields: (`email`)",
      { code: "P2002", clientVersion: "6.19.0" },
    );
    const conflict = mapErrorToProblem(p2002, "/api/bookmarks");
    expect(conflict.status).toBe(409);
    expect(conflict.code).toBe("RESOURCE_CONFLICT");
    expect(conflict.detail).not.toContain("email");

    const p2003 = new Prisma.PrismaClientKnownRequestError(
      "Foreign key constraint failed on the field: `user_id`",
      { code: "P2003", clientVersion: "6.19.0" },
    );
    const badRef = mapErrorToProblem(p2003, "/api/bookmarks");
    expect(badRef.status).toBe(400);
    expect(badRef.code).toBe("INVALID_REFERENCE");
    expect(badRef.detail).not.toContain("user_id");
  });

  it("未知 500 故障必须彻底脱敏，严禁将数据库密码或堆栈泄露给客户端", () => {
    const secretError = new Error(
      'FATAL: password authentication failed for user "prod_root" at 10.0.4.12:5432',
    );
    const problem = mapErrorToProblem(secretError, "/api/bookmarks");

    expect(problem).toEqual({
      type: "https://api.bookmark.local/problems/internal-server-error",
      title: "Internal Server Error",
      status: 500,
      detail: "服务器内部开小差了，请稍后重试",
      instance: "/api/bookmarks",
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(JSON.stringify(problem)).not.toContain("prod_root");
    expect(JSON.stringify(problem)).not.toContain("10.0.4.12");
  });
});
