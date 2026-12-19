import type { FastifyInstance } from "fastify";
import { UnauthorizedError } from "../errors/problem-details.js";
import {
  BEARER_SECURITY,
  problemDetailsSchema,
  withOpenApi,
} from "../plugins/openapi.js";
import {
  authSessionResponseSchema,
  authUserResponseSchema,
  loginBodySchema,
  parseLoginBody,
  parseRefreshBody,
  parseRegisterBody,
  refreshBodySchema,
  registerBodySchema,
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

  app.post(
    "/register",
    {
      config: withOpenApi({
        tags: ["Auth"],
        summary: "用户注册",
        description: "创建新账号并立即签发 Access Token 与 Refresh Token 令牌对。",
        body: registerBodySchema,
        responses: {
          201: authSessionResponseSchema,
          409: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request, reply) => {
      const input = parseRegisterBody(request.body);
      const session = await service.register(input);
      const dto = authSessionResponseSchema.parse(session);
      return reply.code(201).send(dto);
    },
  );

  app.post(
    "/login",
    {
      config: withOpenApi({
        tags: ["Auth"],
        summary: "用户登录",
        description: "校验邮箱与密码，失败统一返回 401 防范账号枚举。",
        body: loginBodySchema,
        responses: {
          200: authSessionResponseSchema,
          401: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      const input = parseLoginBody(request.body);
      const session = await service.login(input);
      return authSessionResponseSchema.parse(session);
    },
  );

  app.post(
    "/refresh",
    {
      config: withOpenApi({
        tags: ["Auth"],
        summary: "刷新令牌（支持轮换与重放检测）",
        description:
          "提交有效 Refresh Token 换发新令牌对并作废旧令牌；若检测到已作废令牌被重放，立即吊销整族会话。",
        body: refreshBodySchema,
        responses: {
          200: tokenPairResponseSchema,
          401: problemDetailsSchema,
          422: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      const { refreshToken } = parseRefreshBody(request.body);
      const tokens = await service.refresh(refreshToken);
      return tokenPairResponseSchema.parse(tokens);
    },
  );

  app.post(
    "/logout",
    {
      config: withOpenApi({
        tags: ["Auth"],
        summary: "退出登录（吊销刷新令牌）",
        body: refreshBodySchema,
        responses: {
          204: { empty: true, description: "退出成功，无响应体" },
          422: problemDetailsSchema,
        },
      }),
    },
    async (request, reply) => {
      const { refreshToken } = parseRefreshBody(request.body);
      await service.logout(refreshToken);
      return reply.code(204).send();
    },
  );

  app.get(
    "/me",
    {
      preHandler: app.requireAuth,
      config: withOpenApi({
        tags: ["Auth"],
        summary: "获取当前登录用户信息",
        security: BEARER_SECURITY,
        responses: {
          200: authUserResponseSchema,
          401: problemDetailsSchema,
        },
      }),
    },
    async (request) => {
      if (request.authUser === null) {
        throw new UnauthorizedError();
      }
      const user = await service.getCurrentUser(request.authUser.userId);
      return authUserResponseSchema.parse(user);
    },
  );
}
