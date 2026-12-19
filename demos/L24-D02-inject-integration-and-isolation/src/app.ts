import Fastify, { type FastifyInstance } from "fastify";
import { ZodError, z } from "zod";

export interface TaskItem {
  readonly id: number;
  readonly title: string;
}

const createTaskBodySchema = z.object({
  title: z.string().trim().min(1, "任务标题不能为空"),
});

/**
 * 应用工厂函数：每次调用都创建全新的 Fastify 实例与独立内存任务列表，
 * 从源头保证每个测试用例互不污染。
 */
export function createTaskApp(): FastifyInstance {
  const app = Fastify({ logger: false });
  const tasks: TaskItem[] = [];

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        message: error.issues[0]?.message ?? "参数校验失败",
      });
    }
    return reply.code(500).send({ code: "INTERNAL_ERROR" });
  });

  app.get("/tasks", async () => {
    return { items: [...tasks], total: tasks.length };
  });

  app.post("/tasks", async (request, reply) => {
    const { title } = createTaskBodySchema.parse(request.body);
    const created: TaskItem = { id: tasks.length + 1, title };
    tasks.push(created);
    return reply.code(201).send(created);
  });

  return app;
}
