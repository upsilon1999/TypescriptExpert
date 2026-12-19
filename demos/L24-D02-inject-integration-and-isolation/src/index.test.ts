import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTaskApp } from "./app.js";

describe("L24-D02: fastify.inject() 零端口集成测试与隔离", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    // 每个测试用例开跑前，创建全新隔离的实例
    app = createTaskApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("用例 1：POST /tasks 应创建任务并返回 201", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "编写 OpenAPI 契约测试" },
    });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.json()).toEqual({ id: 1, title: "编写 OpenAPI 契约测试" });
  });

  it("用例 2：GET /tasks 在独立隔离环境下初始总数为 0（不受用例 1 影响）", async () => {
    const listRes = await app.inject({ method: "GET", url: "/tasks" });

    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()).toEqual({ items: [], total: 0 });
  });

  it("用例 3：非法空白标题应完整经过校验与全局错误处理器返回 400", async () => {
    const badRes = await app.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "" },
    });

    expect(badRes.statusCode).toBe(400);
    expect(badRes.json()).toEqual({
      code: "VALIDATION_ERROR",
      message: "任务标题不能为空",
    });
  });
});
