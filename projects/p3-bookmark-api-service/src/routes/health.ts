import type { FastifyInstance } from "fastify";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async (_request, reply) => {
    return reply.code(200).send({
      status: "ok",
      service: "p3-bookmark-api-service",
      runtime: "fastify",
    });
  });
}
