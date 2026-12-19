import Fastify, { type FastifyInstance } from "fastify";
import {
  PROBLEM_JSON_CONTENT_TYPE,
  createNotFoundProblem,
  mapErrorToProblem,
} from "./errors/problem-details.js";
import { requestTimingPlugin } from "./plugins/request-timing.js";
import {
  type BookmarkRepository,
  InMemoryBookmarkRepository,
} from "./repositories/bookmark-repository.js";
import { bookmarkRoutes } from "./routes/bookmarks.js";
import { healthRoutes } from "./routes/health.js";
import { BookmarkService } from "./services/bookmark-service.js";

export interface BuildBookmarkAppOptions {
  readonly bodyLimitBytes?: number;
  readonly logger?: boolean;
  readonly repository?: BookmarkRepository;
}

export function buildBookmarkApp(
  options?: BuildBookmarkAppOptions,
): FastifyInstance {
  const app = Fastify({
    logger: options?.logger ?? false,
    bodyLimit: options?.bodyLimitBytes ?? 65_536,
  });

  const repository = options?.repository ?? new InMemoryBookmarkRepository();
  const bookmarkService = new BookmarkService(repository);

  // 注册全局公共插件（已通过 fp() 打破封装）
  void app.register(requestTimingPlugin);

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
  void app.register(bookmarkRoutes, {
    prefix: "/api/bookmarks",
    service: bookmarkService,
  });

  return app;
}
