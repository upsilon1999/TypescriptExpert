import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { requestTimingPlugin } from "./plugins/request-timing.js";
import {
  type BookmarkRepository,
  InMemoryBookmarkRepository,
} from "./repositories/bookmark-repository.js";
import { healthRoutes } from "./routes/health.js";
import { bookmarkRoutes } from "./routes/bookmarks.js";
import {
  BookmarkNotFoundError,
  BookmarkService,
} from "./services/bookmark-service.js";

export interface BuildBookmarkAppOptions {
  readonly bodyLimitBytes?: number;
  readonly logger?: boolean;
  readonly repository?: BookmarkRepository;
}

function isFastifyError(error: unknown): error is FastifyError {
  return error instanceof Error && "code" in error;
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

  // 统一错误收口：把底层 Fastify 解析错误与领域异常映射为标准 HTTP 错误信封
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof BookmarkNotFoundError) {
      return reply.code(404).send({
        error: { code: error.code, message: error.message },
      });
    }

    if (isFastifyError(error)) {
      if (error.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
        return reply.code(413).send({
          error: { code: "PAYLOAD_TOO_LARGE", message: "请求体超过大小限制" },
        });
      }
      if (error.code === "FST_ERR_CTP_INVALID_MEDIA_TYPE") {
        return reply.code(415).send({
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            message: "仅支持 application/json 请求体",
          },
        });
      }
      if (
        error.code === "FST_ERR_CTP_INVALID_JSON_BODY" ||
        error.statusCode === 400
      ) {
        return reply.code(400).send({
          error: { code: "INVALID_JSON", message: "请求体不是合法的 JSON 格式" },
        });
      }
    }

    return reply.code(500).send({
      error: { code: "INTERNAL_SERVER_ERROR", message: "服务器内部开小差了" },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.code(404).send({
      error: {
        code: "ROUTE_NOT_FOUND",
        message: `未找到路由 ${request.method} ${request.url}`,
      },
    });
  });

  // 注册隔离的业务路由插件
  void app.register(healthRoutes);
  void app.register(bookmarkRoutes, {
    prefix: "/api/bookmarks",
    service: bookmarkService,
  });

  return app;
}
