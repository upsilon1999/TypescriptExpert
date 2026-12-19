import type { FastifyError } from "fastify";
import { ZodError } from "zod";
import { Prisma } from "../../generated/prisma/index.js";

export const PROBLEM_JSON_CONTENT_TYPE = "application/problem+json; charset=utf-8";

export interface ValidationIssue {
  readonly field: string;
  readonly message: string;
}

/**
 * RFC 7807 Problem Details 标准错误信封（辅以企业常用业务码 code 与字段校验明细 errors）。
 */
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: string;
  readonly errors?: readonly ValidationIssue[];
}

const PROBLEM_BASE_URI = "https://api.bookmark.local/problems";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly title: string,
    message: string,
    readonly errors?: readonly ValidationIssue[],
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class BookmarkNotFoundError extends AppError {
  constructor(bookmarkId: string) {
    super(404, "BOOKMARK_NOT_FOUND", "Not Found", `未找到书签 ${bookmarkId}`);
    this.name = "BookmarkNotFoundError";
  }
}

export class InvalidCursorError extends AppError {
  constructor(detail = "分页游标 cursor 格式无效或已损坏") {
    super(400, "INVALID_CURSOR", "Bad Request", detail);
    this.name = "InvalidCursorError";
  }
}

export class ConflictError extends AppError {
  constructor(detail = "目标资源已存在，请勿重复创建") {
    super(409, "RESOURCE_CONFLICT", "Conflict", detail);
    this.name = "ConflictError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    code = "UNAUTHORIZED",
    detail = "未提供有效身份凭证，请先登录",
  ) {
    super(401, code, "Unauthorized", detail);
    this.name = "UnauthorizedError";
  }
}

export class EmailAlreadyRegisteredError extends AppError {
  constructor(detail = "该邮箱已被注册，请直接登录或更换邮箱") {
    super(409, "EMAIL_ALREADY_REGISTERED", "Conflict", detail);
    this.name = "EmailAlreadyRegisteredError";
  }
}

function isFastifyError(error: unknown): error is FastifyError {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code.startsWith("FST_")
  );
}

function buildProblem(
  status: number,
  code: string,
  title: string,
  detail: string,
  instance: string,
  errors?: readonly ValidationIssue[],
): ProblemDetails {
  const base: ProblemDetails = {
    type: `${PROBLEM_BASE_URI}/${code.toLowerCase().replaceAll("_", "-")}`,
    title,
    status,
    detail,
    instance,
    code,
  };
  return errors !== undefined && errors.length > 0 ? { ...base, errors } : base;
}

export function createNotFoundProblem(method: string, url: string): ProblemDetails {
  return buildProblem(
    404,
    "ROUTE_NOT_FOUND",
    "Not Found",
    `未找到路由 ${method} ${url}`,
    url,
  );
}

/**
 * 全局错误映射器：把业务异常、Zod 校验失败、Fastify 协议错误、Prisma 数据库错误与未知 500 统一翻译为 RFC 7807。
 * 铁律：绝不把未知异常的 error.message、堆栈或数据库内部细节泄露给客户端。
 */
export function mapErrorToProblem(error: unknown, instance: string): ProblemDetails {
  if (error instanceof AppError) {
    return buildProblem(
      error.status,
      error.code,
      error.title,
      error.message,
      instance,
      error.errors,
    );
  }

  if (error instanceof ZodError) {
    const issues: ValidationIssue[] = error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "input",
      message: issue.message,
    }));
    return buildProblem(
      400,
      "VALIDATION_ERROR",
      "Validation Failed",
      "请求参数校验未通过，请检查 errors 字段明细",
      instance,
      issues,
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return buildProblem(
        409,
        "RESOURCE_CONFLICT",
        "Conflict",
        "目标资源已存在，违反唯一约束",
        instance,
      );
    }
    if (error.code === "P2003") {
      return buildProblem(
        400,
        "INVALID_REFERENCE",
        "Bad Request",
        "关联的目标资源不存在，请检查引用关系",
        instance,
      );
    }
  }

  if (isFastifyError(error)) {
    if (error.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
      return buildProblem(
        413,
        "PAYLOAD_TOO_LARGE",
        "Payload Too Large",
        "请求体超过大小限制",
        instance,
      );
    }
    if (error.code === "FST_ERR_CTP_INVALID_MEDIA_TYPE") {
      return buildProblem(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Unsupported Media Type",
        "仅支持 application/json 请求体",
        instance,
      );
    }
    if (
      error.code === "FST_ERR_CTP_INVALID_JSON_BODY" ||
      error.code === "FST_ERR_CTP_EMPTY_JSON_BODY" ||
      error.statusCode === 400
    ) {
      return buildProblem(
        400,
        "INVALID_JSON",
        "Bad Request",
        "请求体不是合法的 JSON 格式",
        instance,
      );
    }
  }

  return buildProblem(
    500,
    "INTERNAL_SERVER_ERROR",
    "Internal Server Error",
    "服务器内部开小差了，请稍后重试",
    instance,
  );
}
