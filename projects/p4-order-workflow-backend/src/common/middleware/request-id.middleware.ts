import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import { runWithRequestContext } from "../../observability/request-context.js";
import {
  attachRequestId,
  REQUEST_ID_HEADER,
  resolveOrCreateRequestId,
} from "../request-id.js";

/**
 * 全局请求追踪中间件：
 * 1. 解析并清洗 x-request-id（防 CRLF/非法字符注入），写入响应头；
 * 2. 通过 AsyncLocalStorage 将 requestId/method/path 绑定到整条异步请求链路，
 *    后续所有 Pino 日志自动携带同一 traceId，无需手工层层传参。
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    const requestId = resolveOrCreateRequestId(req.headers[REQUEST_ID_HEADER]);
    attachRequestId(req, requestId);
    res.setHeader(REQUEST_ID_HEADER, requestId);

    runWithRequestContext(
      {
        requestId,
        method: req.method ?? "UNKNOWN",
        path: req.url ?? "/",
      },
      () => {
        next();
      },
    );
  }
}
