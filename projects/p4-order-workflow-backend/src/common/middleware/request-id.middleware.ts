import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  attachRequestId,
  REQUEST_ID_HEADER,
  resolveOrCreateRequestId,
} from "../request-id.js";

/**
 * 全局请求追踪中间件：
 * 注意在 FastifyAdapter 下，NestJS Middleware 底层接收的是原生 Node.js
 * IncomingMessage / ServerResponse（即 Fastify 的 req.raw / res.raw），
 * 因此这里使用标准 res.setHeader() 而非 Fastify 专属的 reply.header()。
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: IncomingMessage, res: ServerResponse, next: () => void): void {
    const requestId = resolveOrCreateRequestId(req.headers[REQUEST_ID_HEADER]);
    attachRequestId(req, requestId);
    res.setHeader(REQUEST_ID_HEADER, requestId);
    next();
  }
}
