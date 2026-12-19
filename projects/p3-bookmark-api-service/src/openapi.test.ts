import { afterEach, describe, expect, it } from "vitest";
import { createTestAppTracker } from "./test/test-helpers.js";

interface OpenApiOperation {
  readonly tags?: readonly string[];
  readonly summary?: string;
  readonly security?: readonly Record<string, readonly string[]>[];
  readonly requestBody?: {
    readonly content?: Record<string, { readonly schema?: Record<string, unknown> }>;
  };
  readonly responses?: Record<string, unknown>;
}

interface OpenApiDocument {
  readonly openapi: string;
  readonly info: { readonly title: string; readonly version: string };
  readonly components?: {
    readonly securitySchemes?: Record<string, { readonly type?: string; readonly scheme?: string }>;
    readonly schemas?: Record<string, unknown>;
  };
  readonly paths: Record<string, Record<string, OpenApiOperation>>;
}

describe("P3 OpenAPI 3.1 契约文档与 Swagger UI 集成测试", () => {
  const tracker = createTestAppTracker();

  afterEach(async () => {
    await tracker.closeAll();
  });

  it("GET /docs/json 应输出合法的 OpenAPI 3.1.0 规范，包含 bearerAuth、ProblemDetails 与全部 11 个业务端点", async () => {
    const app = tracker.createApp();
    const res = await app.inject({ method: "GET", url: "/docs/json" });

    expect(res.statusCode).toBe(200);
    const doc = res.json<OpenApiDocument>();

    expect(doc.openapi).toBe("3.1.0");
    expect(doc.info.title).toBe("P3 Bookmark & Tag REST API");
    expect(doc.components?.securitySchemes?.["bearerAuth"]).toMatchObject({
      type: "http",
      scheme: "bearer",
    });
    expect(doc.components?.schemas?.["ProblemDetails"]).toBeDefined();

    // 断言全部 11 个核心路由端点均已自动收录，防止新增路由漏写文档
    const expectedOperations: readonly (readonly [string, string])[] = [
      ["/health", "get"],
      ["/api/auth/register", "post"],
      ["/api/auth/login", "post"],
      ["/api/auth/refresh", "post"],
      ["/api/auth/logout", "post"],
      ["/api/auth/me", "get"],
      ["/api/bookmarks/", "get"],
      ["/api/bookmarks/", "post"],
      ["/api/bookmarks/{id}", "get"],
      ["/api/bookmarks/{id}", "patch"],
      ["/api/bookmarks/{id}", "delete"],
    ];

    for (const [path, method] of expectedOperations) {
      const op = doc.paths[path]?.[method];
      expect(op, `缺少 OpenAPI 端点声明: ${method.toUpperCase()} ${path}`).toBeDefined();
      expect(op?.summary).toBeTruthy();
      expect(op?.responses).toBeDefined();
    }

    // 全量校验 6 个需鉴权端点均声明了 bearerAuth 安全要求
    const protectedOperations: readonly (readonly [string, string])[] = [
      ["/api/auth/me", "get"],
      ["/api/bookmarks/", "get"],
      ["/api/bookmarks/", "post"],
      ["/api/bookmarks/{id}", "get"],
      ["/api/bookmarks/{id}", "patch"],
      ["/api/bookmarks/{id}", "delete"],
    ];
    for (const [path, method] of protectedOperations) {
      expect(
        doc.paths[path]?.[method]?.security,
        `受保护端点缺少 bearerAuth 声明: ${method.toUpperCase()} ${path}`,
      ).toEqual([{ bearerAuth: [] }]);
    }

    // 全量校验 5 个公开端点均不要求 bearerAuth
    const publicOperations: readonly (readonly [string, string])[] = [
      ["/health", "get"],
      ["/api/auth/register", "post"],
      ["/api/auth/login", "post"],
      ["/api/auth/refresh", "post"],
      ["/api/auth/logout", "post"],
    ];
    for (const [path, method] of publicOperations) {
      expect(
        doc.paths[path]?.[method]?.security,
        `公开端点不应声明 security: ${method.toUpperCase()} ${path}`,
      ).toBeUndefined();
    }

    // 校验由 Zod 自动编译出的请求体 Schema（单一真相源）
    const registerBodySchema =
      doc.paths["/api/auth/register"]?.["post"]?.requestBody?.content?.["application/json"]?.schema;
    expect(registerBodySchema).toMatchObject({
      type: "object",
      required: expect.arrayContaining(["email", "name", "password"]),
    });
  });

  it("GET /docs 应成功返回交互式 Swagger UI HTML 页面", async () => {
    const app = tracker.createApp();
    // @fastify/swagger-ui 在 /docs 返回 302 重定向到 /docs/static/index.html 或直接提供 /docs/
    const uiRes = await app.inject({ method: "GET", url: "/docs/" });

    expect(uiRes.statusCode).toBe(200);
    expect(uiRes.headers["content-type"]).toContain("text/html");
    expect(uiRes.body.toLowerCase()).toContain("swagger");
  });
});
