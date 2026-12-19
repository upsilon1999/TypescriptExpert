import swagger from "@fastify/swagger";
import Fastify, { type FastifyContextConfig } from "fastify";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

/** 1. 单一真相源（SSOT）：运行时校验与 OpenAPI 3.1 文档共用同一份 Zod Schema */
const createNoteBodySchema = z.object({
  title: z.string().trim().min(1).max(80),
  tags: z.array(z.string().min(1)).max(5).default([]),
});
const noteResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  createdAt: z.string(),
});

type AnyZodSchema = z.ZodType<unknown, z.ZodTypeDef, unknown>;
interface RouteOpenApiMeta {
  readonly tags: readonly string[];
  readonly summary: string;
  readonly security?: readonly Record<string, readonly string[]>[];
  readonly body?: AnyZodSchema;
  readonly responses: Readonly<Record<number, AnyZodSchema>>;
}
declare module "fastify" {
  interface FastifyContextConfig {
    openapi?: RouteOpenApiMeta;
  }
}

function toOpenApiSchema(schema: AnyZodSchema): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = zodToJsonSchema(schema, {
    target: "openApi3",
    $refStrategy: "none",
  }) as Record<string, unknown>;
  return rest;
}
const withOpenApi = (openapi: RouteOpenApiMeta): FastifyContextConfig => ({ openapi });

async function main(): Promise<void> {
  const app = Fastify({ logger: false });
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: { title: "Notes Demo API", version: "1.0.0" },
      components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      },
    },
    transform: ({ schema, url, route }) => {
      const meta = route.config?.openapi;
      if (meta === undefined) return { schema, url };
      return {
        url,
        schema: {
          ...schema,
          tags: [...meta.tags],
          summary: meta.summary,
          ...(meta.security ? { security: [...meta.security] } : {}),
          ...(meta.body ? { body: toOpenApiSchema(meta.body) } : {}),
          response: Object.fromEntries(
            Object.entries(meta.responses).map(([k, v]) => [k, toOpenApiSchema(v)]),
          ),
        },
      };
    },
  });

  // 正常端点：严格返回符合 noteResponseSchema 契约的对象
  app.post(
    "/notes",
    {
      config: withOpenApi({
        tags: ["Notes"],
        summary: "创建一条笔记",
        security: [{ bearerAuth: [] }],
        body: createNoteBodySchema,
        responses: { 201: noteResponseSchema },
      }),
    },
    async (request, reply) => {
      const input = createNoteBodySchema.parse(request.body);
      return reply.code(201).send({
        id: "note-1",
        title: input.title,
        tags: input.tags,
        createdAt: "2026-12-19T00:00:00.000Z",
      });
    },
  );

  // 反例端点：模拟重构时偷偷漏掉 createdAt 且把 id 改成数字（契约漂移）
  app.post("/notes-drifted", async (request, reply) => {
    const input = createNoteBodySchema.parse(request.body);
    return reply.code(201).send({ id: 999, title: input.title, tags: input.tags });
  });

  await app.ready();
  console.log("=== 实验 1：从 Zod 单一真相源自动编译 OpenAPI 3.1 契约文档 ===");
  const doc = app.swagger() as {
    openapi?: string;
    components?: { securitySchemes?: Record<string, unknown> };
    paths?: Record<string, { post?: { summary?: string; requestBody?: unknown } }>;
  };
  const postNotes = doc.paths?.["/notes"]?.post;
  console.log("OpenAPI 版本:", doc.openapi);
  console.log("安全方案:", Object.keys(doc.components?.securitySchemes ?? {}));
  console.log("POST /notes 摘要:", postNotes?.summary);
  console.log("自动生成的 requestBody Schema:", JSON.stringify(postNotes?.requestBody));

  console.log("\n=== 实验 2：自动化契约一致性检测（正常端点 vs 漂移端点） ===");
  const okRes = await app.inject({ method: "POST", url: "/notes", payload: { title: "理解 OpenAPI 3.1", tags: ["openapi"] } });
  console.log("[正常端点 POST /notes] 契约校验:", noteResponseSchema.safeParse(okRes.json()).success ? "PASS" : "FAIL");
  const driftRes = await app.inject({ method: "POST", url: "/notes-drifted", payload: { title: "偷偷改坏返回结构", tags: ["drift"] } });
  const driftCheck = noteResponseSchema.safeParse(driftRes.json());
  console.log("[漂移端点 POST /notes-drifted] 契约校验:", driftCheck.success ? "PASS" : "FAIL");
  if (!driftCheck.success) {
    for (const issue of driftCheck.error.issues) console.log(`  - 违规字段 ${issue.path.join(".")}: ${issue.message}`);
  }
  await app.close();
}

void main();
