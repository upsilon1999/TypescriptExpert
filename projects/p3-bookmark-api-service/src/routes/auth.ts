import type { FastifyInstance } from "fastify";
import { UnauthorizedError } from "../errors/problem-details.js";
import {
  authSessionResponseSchema,
  authUserResponseSchema,
  parseLoginBody,
  parseRefreshBody,
  parseRegisterBody,
  tokenPairResponseSchema,
} from "../schemas/auth-schemas.js";
import type { AuthService } from "../services/auth-service.js";

export interface AuthRoutesOptions {
  readonly service: AuthService;
}

/**
 * 认证路由插件（不包 fastify-plugin，保持 /api/auth 路径前缀隔离）。
 * 所有响应均通过 Zod 白名单出参 Schema 裁剪，严禁泄露 passwordHash。
 */
export async function authRoutes(
  app: FastifyInstance,
  options: AuthRoutesOptions,
): Promise<void> {
  const { service } = options;

  app.post("/register", async (request, reply) => {
    const input = parseRegisterBody(request.body);
    const session = await service.register(input);
    const dto = authSessionResponseSchema.parse(session);
    return reply.code(201).send(dto);
  });

  app.post("/login", async (request) => {
    const input = parseLoginBody(request.body);
    const session = await service.login(input);
    return authSessionResponseSchema.parse(session);
  });

  app.post("/refresh", async (request) => {
    const { refreshToken } = parseRefreshBody(request.body);
    const tokens = await service.refresh(refreshToken);
    return tokenPairResponseSchema.parse(tokens);
  });

  app.post("/logout", async (request, reply) => {
    const { refreshToken } = parseRefreshBody(request.body);
    await service.logout(refreshToken);
    return reply.code(204).send();
  });

  app.get("/me", { preHandler: app.requireAuth }, async (request) => {
    if (request.authUser === null) {
      throw new UnauthorizedError();
    }
    const user = await service.getCurrentUser(request.authUser.userId);
    return authUserResponseSchema.parse(user);
  });
}
