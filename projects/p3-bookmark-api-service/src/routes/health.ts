import type { FastifyInstance } from "fastify";
import { healthResponseSchema, withOpenApi } from "../plugins/openapi.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/health",
    {
      config: withOpenApi({
        tags: ["Health"],
        summary: "服务健康检查",
        description: "无需认证即可调用，用于探活与容器就绪检测。",
        responses: {
          200: healthResponseSchema,
        },
      }),
    },
    async (_request, reply) => {
      return reply.code(200).send({
        status: "ok",
        service: "p3-bookmark-api-service",
        runtime: "fastify",
      });
    },
  );
}
