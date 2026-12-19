import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyContextConfig, FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

export type AnyZodSchema = z.ZodType<unknown, z.ZodTypeDef, unknown>;

export interface OpenApiEmptyResponse {
  readonly empty: true;
  readonly description: string;
}

export type OpenApiResponseSpec = AnyZodSchema | OpenApiEmptyResponse;

export interface RouteOpenApiConfig {
  readonly tags: readonly string[];
  readonly summary: string;
  readonly description?: string;
  readonly security?: readonly Record<string, readonly string[]>[];
  readonly body?: AnyZodSchema;
  readonly params?: AnyZodSchema;
  readonly querystring?: AnyZodSchema;
  readonly responses: Readonly<Record<number, OpenApiResponseSpec>>;
}

declare module "fastify" {
  interface FastifyContextConfig {
    openapi?: RouteOpenApiConfig;
  }
}

/** 公共 RFC 7807 Problem Details 错误响应契约（供 OpenAPI 3.1 复用） */
export const problemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string(),
  code: z.string(),
  errors: z
    .array(
      z.object({
        field: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
});

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  runtime: z.string(),
});

export const BEARER_SECURITY: readonly Record<string, readonly string[]>[] = [
  { bearerAuth: [] },
];

export function withOpenApi(openapi: RouteOpenApiConfig): FastifyContextConfig {
  return { openapi };
}

function isEmptyResponse(spec: OpenApiResponseSpec): spec is OpenApiEmptyResponse {
  return "empty" in spec && spec.empty === true;
}

function toOpenApiJsonSchema(schema: AnyZodSchema): Record<string, unknown> {
  const converted = zodToJsonSchema(schema, {
    target: "openApi3",
    $refStrategy: "none",
    errorMessages: false,
  }) as Record<string, unknown>;
  const { $schema: _ignored, ...rest } = converted;
  return rest;
}

export interface OpenApiPluginOptions {
  readonly enableSwaggerUi?: boolean;
}

/**
 * 全局 OpenAPI 3.1 + Swagger UI 插件（使用 fp() 打破 Fastify 封装，扫描全应用所有业务路由）。
 *
 * 设计关键：
 * 1. 路由把已有 Zod Schema 挂在 config.openapi 中，不覆盖 Fastify 默认校验管道；
 * 2. 运行时仍由 Zod parseXxx() 唯一兜底校验并保留 L22 定制的中文 RFC 7807 错误信息；
 * 3. @fastify/swagger 的 transform 回调在生成 OpenAPI 3.1 文档时自动翻译 Zod Schema，
 *    做到真正的“单一真相源（SSOT）”。
 */
export const openapiPlugin = fp<OpenApiPluginOptions>(
  async function openapiPluginImpl(
    app: FastifyInstance,
    options: OpenApiPluginOptions,
  ): Promise<void> {
    await app.register(swagger, {
      openapi: {
        openapi: "3.1.0",
        info: {
          title: "P3 Bookmark & Tag REST API",
          description:
            "Phase 3 实战项目 P3：基于 Fastify 5 + Zod + Prisma 6 + PostgreSQL 16 的多用户私有书签与标签服务。",
          version: "1.0.0",
        },
        tags: [
          { name: "Health", description: "服务存活与健康状态探针" },
          {
            name: "Auth",
            description: "注册、登录、Refresh Token 轮换与当前用户信息",
          },
          {
            name: "Bookmarks",
            description: "需 Bearer JWT 认证的私有书签 CRUD、多标签检索与游标分页",
          },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
              description: "在右侧填入登录或注册返回的 accessToken（无需手动加 Bearer 前缀）",
            },
          },
          schemas: {
            ProblemDetails: toOpenApiJsonSchema(problemDetailsSchema),
          },
        },
      },
      transform: ({ schema, url, route }) => {
        const meta = route.config?.openapi;
        if (meta === undefined) {
          return { schema, url };
        }

        const responseMap: Record<string, unknown> = {};
        for (const [statusCode, spec] of Object.entries(meta.responses)) {
          if (isEmptyResponse(spec)) {
            responseMap[statusCode] = {
              type: "null",
              description: spec.description,
            };
          } else {
            responseMap[statusCode] = toOpenApiJsonSchema(spec);
          }
        }

        const nextSchema: Record<string, unknown> = {
          ...schema,
          tags: [...meta.tags],
          summary: meta.summary,
          ...(meta.description !== undefined
            ? { description: meta.description }
            : {}),
          ...(meta.security !== undefined
            ? { security: [...meta.security] }
            : {}),
          ...(meta.body !== undefined
            ? { body: toOpenApiJsonSchema(meta.body) }
            : {}),
          ...(meta.params !== undefined
            ? { params: toOpenApiJsonSchema(meta.params) }
            : {}),
          ...(meta.querystring !== undefined
            ? { querystring: toOpenApiJsonSchema(meta.querystring) }
            : {}),
          response: responseMap,
        };

        return { schema: nextSchema, url };
      },
    });

    if (options.enableSwaggerUi !== false) {
      await app.register(swaggerUi, {
        routePrefix: "/docs",
        uiConfig: {
          docExpansion: "list",
          deepLinking: true,
        },
      });
    }
  },
  { name: "p3-openapi-plugin" },
);
