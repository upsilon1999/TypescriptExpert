import type { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { UnauthorizedError } from "../errors/problem-details.js";
import { verifyAccessToken } from "../security/jwt.js";
import type { AuthenticatedUser } from "../types/auth.js";

export interface AuthenticatePluginOptions {
  readonly jwtAccessSecret: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser: AuthenticatedUser | null;
  }

  interface FastifyInstance {
    requireAuth: (request: FastifyRequest) => Promise<void>;
  }
}

/**
 * 认证公共插件（使用 fp() 打破 Fastify 封装隔离，使所有业务路由均可复用 app.requireAuth）。
 * 解析请求头 `Authorization: Bearer <accessToken>`，校验签名与有效期并挂载 request.authUser。
 */
export const authenticatePlugin = fp<AuthenticatePluginOptions>(
  async (app: FastifyInstance, options: AuthenticatePluginOptions) => {
    app.decorateRequest("authUser", null);

    app.decorate("requireAuth", async (request: FastifyRequest): Promise<void> => {
      const authHeader = request.headers.authorization;
      if (authHeader === undefined) {
        throw new UnauthorizedError(
          "MISSING_ACCESS_TOKEN",
          "缺少 Authorization 请求头，请先登录",
        );
      }

      const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
      const rawToken = match?.[1];
      if (rawToken === undefined || rawToken.length === 0) {
        throw new UnauthorizedError(
          "INVALID_AUTHORIZATION_HEADER",
          "Authorization 请求头格式必须为 Bearer <accessToken>",
        );
      }

      const claims = verifyAccessToken(rawToken, {
        secret: options.jwtAccessSecret,
      });
      request.authUser = {
        userId: claims.sub,
        email: claims.email,
      };
    });
  },
  { name: "authenticate-plugin" },
);
