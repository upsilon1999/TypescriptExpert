import Fastify, { type FastifyInstance } from "fastify";
import { DEV_ONLY_FALLBACK_JWT_SECRET } from "./config/env.js";
import {
  PROBLEM_JSON_CONTENT_TYPE,
  createNotFoundProblem,
  mapErrorToProblem,
} from "./errors/problem-details.js";
import { authenticatePlugin } from "./plugins/authenticate.js";
import { openapiPlugin } from "./plugins/openapi.js";
import { requestTimingPlugin } from "./plugins/request-timing.js";
import {
  type AuthRepository,
  InMemoryAuthRepository,
} from "./repositories/auth-repository.js";
import {
  type BookmarkRepository,
  InMemoryBookmarkRepository,
} from "./repositories/bookmark-repository.js";
import { authRoutes } from "./routes/auth.js";
import { bookmarkRoutes } from "./routes/bookmarks.js";
import { healthRoutes } from "./routes/health.js";
import { AuthService } from "./services/auth-service.js";
import { BookmarkService } from "./services/bookmark-service.js";

export interface BuildBookmarkAppOptions {
  readonly bodyLimitBytes?: number;
  readonly logger?: boolean;
  readonly repository?: BookmarkRepository;
  readonly authRepository?: AuthRepository;
  readonly jwtAccessSecret?: string;
  readonly jwtAccessTtlSeconds?: number;
  readonly refreshTokenTtlDays?: number;
  readonly enableSwaggerUi?: boolean;
}

export function buildBookmarkApp(
  options?: BuildBookmarkAppOptions,
): FastifyInstance {
  const app = Fastify({
    logger: options?.logger ?? false,
    bodyLimit: options?.bodyLimitBytes ?? 65_536,
  });

  const jwtAccessSecret =
    options?.jwtAccessSecret ?? DEV_ONLY_FALLBACK_JWT_SECRET;
  const jwtAccessTtlSeconds = options?.jwtAccessTtlSeconds ?? 900;
  const refreshTokenTtlDays = options?.refreshTokenTtlDays ?? 7;

  const repository = options?.repository ?? new InMemoryBookmarkRepository();
  const authRepository = options?.authRepository ?? new InMemoryAuthRepository();
  const bookmarkService = new BookmarkService(repository);
  const authService = new AuthService(authRepository, {
    jwtAccessSecret,
    jwtAccessTtlSeconds,
    refreshTokenTtlDays,
  });

  // 注册全局公共插件（均通过 fp() 打破封装）
  void app.register(requestTimingPlugin);
  void app.register(authenticatePlugin, { jwtAccessSecret });
  void app.register(openapiPlugin, {
    ...(options?.enableSwaggerUi !== undefined
      ? { enableSwaggerUi: options.enableSwaggerUi }
      : {}),
  });

  // 统一错误收口：映射为 RFC 7807 Problem Details (application/problem+json)
  app.setErrorHandler((error, request, reply) => {
    const problem = mapErrorToProblem(error, request.url);
    if (problem.status >= 500) {
      request.log.error({ err: error }, "Unhandled server error");
    }
    return reply
      .code(problem.status)
      .type(PROBLEM_JSON_CONTENT_TYPE)
      .send(problem);
  });

  app.setNotFoundHandler((request, reply) => {
    const problem = createNotFoundProblem(request.method, request.url);
    return reply
      .code(problem.status)
      .type(PROBLEM_JSON_CONTENT_TYPE)
      .send(problem);
  });

  // 注册隔离的业务路由插件
  void app.register(healthRoutes);
  void app.register(authRoutes, {
    prefix: "/api/auth",
    service: authService,
  });
  void app.register(bookmarkRoutes, {
    prefix: "/api/bookmarks",
    service: bookmarkService,
  });

  return app;
}
