import assert from "node:assert/strict";
import Fastify from "fastify";
import { ZodError, z } from "zod";

interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly code: string;
  readonly errors?: readonly { readonly field: string; readonly message: string }[];
}

class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly title: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

const createBookmarkSchema = z.object({
  title: z.string().trim().min(1, "标题不能为空"),
  url: z.string().url("必须是合法的网址"),
});

// 出参 DTO 契约：只放行公开字段，自动剥离 passwordHash、internalNote 等数据库内部列
const publicUserSchema = z.object({ id: z.string(), name: z.string(), email: z.string().email() });

const isUniqueError = (err: unknown): boolean =>
  err instanceof Error && "code" in err && err.code === "P2002";

function mapErrorToProblem(error: unknown, instance: string): ProblemDetails {
  if (error instanceof ZodError) {
    return {
      type: "https://api.bookmark.local/problems/validation-error",
      title: "Validation Failed",
      status: 400,
      detail: "请求参数校验未通过，请检查 errors 字段明细",
      instance,
      code: "VALIDATION_ERROR",
      errors: error.issues.map((i) => ({ field: i.path.join(".") || "body", message: i.message })),
    };
  }
  if (error instanceof AppError) {
    return {
      type: `https://api.bookmark.local/problems/${error.code.toLowerCase()}`,
      title: error.title,
      status: error.status,
      detail: error.message,
      instance,
      code: error.code,
    };
  }
  if (isUniqueError(error)) {
    return {
      type: "https://api.bookmark.local/problems/resource-conflict",
      title: "Conflict",
      status: 409,
      detail: "目标资源已存在，请勿重复创建",
      instance,
      code: "RESOURCE_CONFLICT",
    };
  }
  // 未知 500 故障：仅在服务端内部日志记录详情，对外永远返回固定脱敏文案
  return {
    type: "https://api.bookmark.local/problems/internal-error",
    title: "Internal Server Error",
    status: 500,
    detail: "服务器内部开小差了，请稍后重试",
    instance,
    code: "INTERNAL_SERVER_ERROR",
  };
}

const app = Fastify({ logger: false });
app.setErrorHandler((error, request, reply) => {
  const problem = mapErrorToProblem(error, request.url);
  return reply.code(problem.status).type("application/problem+json; charset=utf-8").send(problem);
});

app.get("/users/u_1", async () => {
  const rawDbUser = {
    id: "u_1",
    name: "林小北",
    email: "xiaobei@example.com",
    passwordHash: "$argon2id$v=19$m=65536$TOP_SECRET_HASH",
    internalNote: "VIP-风控白名单",
  };
  return publicUserSchema.parse(rawDbUser);
});
app.post("/bookmarks", async (req) => createBookmarkSchema.parse(req.body));
app.get("/bookmarks/missing", async () => {
  throw new AppError(404, "BOOKMARK_NOT_FOUND", "Not Found", "未找到书签 bm_999");
});
app.post("/tags", async () => {
  throw Object.assign(new Error("Unique constraint failed on (`name`)"), { code: "P2002" });
});
app.get("/crash", async () => {
  throw new Error('FATAL: password authentication failed for user "prod_admin" at 10.0.4.12:5432');
});

async function main(): Promise<void> {
  const r1 = await app.inject({ method: "GET", url: "/users/u_1" });
  console.log("=== 实验 1：出参 DTO 守卫（剥离 passwordHash 与 internalNote）===\nstatus =", r1.statusCode, "| body =", r1.body);
  assert.equal("passwordHash" in r1.json(), false, "严禁泄露 passwordHash");
  const r2 = await app.inject({ method: "POST", url: "/bookmarks", payload: { title: "  ", url: "bad" } });
  console.log("\n=== 实验 2：Zod 入参校验失败 -> 400 RFC 7807 ===\ncontent-type =", r2.headers["content-type"], "| body =", r2.body);
  assert.equal(r2.statusCode, 400);
  const r3 = await app.inject({ method: "GET", url: "/bookmarks/missing" });
  console.log("\n=== 实验 3：业务异常 AppError -> 404 RFC 7807 ===\nstatus =", r3.statusCode, "| body =", r3.body);
  assert.equal(r3.statusCode, 404);
  const r4 = await app.inject({ method: "POST", url: "/tags" });
  console.log("\n=== 实验 4：数据库唯一冲突 P2002 -> 409 RFC 7807 ===\nstatus =", r4.statusCode, "| body =", r4.body);
  assert.equal(r4.statusCode, 409);
  const r5 = await app.inject({ method: "GET", url: "/crash" });
  console.log("\n=== 实验 5：含密码的未知崩溃 -> 500 彻底脱敏 ===\nstatus =", r5.statusCode, "| body =", r5.body);
  assert.equal(r5.body.includes("prod_admin"), false, "严禁将数据库账号泄露给客户端");
  await app.close();
}
void main();
