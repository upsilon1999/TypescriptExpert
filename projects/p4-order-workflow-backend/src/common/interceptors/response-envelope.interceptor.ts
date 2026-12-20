import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from "@nestjs/common";
import { map, type Observable } from "rxjs";
import {
  getRequestId,
  REQUEST_ID_HEADER,
  type FastifyLikeRequest,
} from "../request-id.js";

interface FastifyLikeReply {
  header(name: string, value: string): unknown;
}

export interface ApiEnvelope<T> {
  readonly data: T;
  readonly meta: {
    readonly requestId: string;
    readonly durationMs: number;
  };
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiEnvelope<unknown>> {
    const startedAt = performance.now();
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyLikeRequest>();
    const reply = http.getResponse<FastifyLikeReply>();
    const requestId = getRequestId(request);

    return next.handle().pipe(
      map((data: unknown) => {
        const durationMs = Number((performance.now() - startedAt).toFixed(2));
        reply.header(REQUEST_ID_HEADER, requestId);
        return {
          data,
          meta: {
            requestId,
            durationMs,
          },
        };
      }),
    );
  }
}
