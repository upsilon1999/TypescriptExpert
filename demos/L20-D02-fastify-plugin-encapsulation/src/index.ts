import Fastify, { type FastifyInstance } from "fastify";
import fp from "fastify-plugin";

// 扩展 FastifyInstance 类型声明，让 TypeScript 识别我们挂载的装饰器
declare module "fastify" {
  interface FastifyInstance {
    readonly secretHelper?: string;
    readonly sharedVersion?: string;
  }
}

// 1. 普通插件（未用 fp 包裹）：被关在“独立部门办公室”，装饰器与 Hook 对外不可见
async function isolatedPluginA(app: FastifyInstance): Promise<void> {
  app.decorate("secretHelper", "PluginA-Only-Tool");
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-plugin-a", "active");
    return payload;
  });

  app.get("/a", async () => ({
    route: "/a",
    hasSecretHelper: app.hasDecorator("secretHelper"),
    secretHelper: app.secretHelper ?? null,
  }));
}

// 兄弟插件 B：无法看见插件 A 内部注册的装饰器与 Hook
async function siblingPluginB(app: FastifyInstance): Promise<void> {
  app.get("/b", async () => ({
    route: "/b",
    hasSecretHelper: app.hasDecorator("secretHelper"),
    secretHelper: app.secretHelper ?? null,
  }));
}

// 2. 使用 fastify-plugin (fp) 打破封装：向父级与所有兄弟插件共享工具与 Hook
const sharedGlobalPlugin = fp(async (app: FastifyInstance): Promise<void> => {
  app.decorate("sharedVersion", "v5-shared");
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-shared-hook", "yes");
    return payload;
  });
});

// 兄弟插件 C：注册在 sharedGlobalPlugin 之后，可以无缝读取共享装饰器
async function siblingPluginC(app: FastifyInstance): Promise<void> {
  app.get("/c", async () => ({
    route: "/c",
    hasSharedVersion: app.hasDecorator("sharedVersion"),
    sharedVersion: app.sharedVersion ?? null,
  }));
}

async function runEncapsulationDemo(): Promise<void> {
  const app = Fastify({ logger: false });

  // 实验 1 作用域：注册两个普通兄弟插件 A 与 B
  await app.register(isolatedPluginA);
  await app.register(siblingPluginB);

  // 实验 2 作用域：先注册 fp() 公共插件，再注册兄弟业务插件 C
  await app.register(sharedGlobalPlugin);
  await app.register(siblingPluginC);

  console.log("=== 实验 1：默认封装隔离（插件 A 的装饰器与 Hook 对兄弟插件 B 不可见） ===");
  const resA = await app.inject({ method: "GET", url: "/a" });
  console.log("GET /a -> body:", resA.json(), "| x-plugin-a:", resA.headers["x-plugin-a"] ?? "无");

  const resB = await app.inject({ method: "GET", url: "/b" });
  console.log("GET /b -> body:", resB.json(), "| x-plugin-a:", resB.headers["x-plugin-a"] ?? "无");

  console.log("\n=== 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与兄弟插件共享） ===");
  const resC = await app.inject({ method: "GET", url: "/c" });
  console.log("GET /c -> body:", resC.json(), "| x-shared-hook:", resC.headers["x-shared-hook"] ?? "无");

  await app.close();
}

await runEncapsulationDemo();
