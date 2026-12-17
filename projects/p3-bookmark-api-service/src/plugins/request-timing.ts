import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

const requestStartTimeNs = new WeakMap<object, bigint>();

/**
 * 全局请求耗时计时插件：
 * 使用 fastify-plugin (fp) 打破默认作用域隔离，使所有路由子插件的响应都能自动带上 x-response-time 响应头。
 */
export const requestTimingPlugin = fp(
  async (app: FastifyInstance): Promise<void> => {
    app.addHook("onRequest", async (request) => {
      requestStartTimeNs.set(request, process.hrtime.bigint());
    });

    app.addHook("onSend", async (request, reply, payload) => {
      const startNs = requestStartTimeNs.get(request);
      if (startNs !== undefined) {
        const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
        reply.header("x-response-time", `${elapsedMs.toFixed(2)}ms`);
      }
      return payload;
    });
  },
  { name: "request-timing-plugin" },
);
