import {
  Catch,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Optional,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { AppLoggerService } from "../../observability/app-logger.service.js";
import {
  getRequestId,
  REQUEST_ID_HEADER,
  type FastifyLikeRequest,
} from "../request-id.js";

interface FastifyLikeReply {
  header(name: string, value: string): unknown;
  status(code: number): { send(body: unknown): void };
}

export interface ProblemDetailsBody {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
  readonly requestId: string;
  readonly errors?: unknown;
}

const HTTP_TITLES: Readonly<Record<number, string>> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  422: "Unprocessable Content",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

@Injectable()
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(
    @Optional() @Inject(AppLoggerService) private readonly logger?: AppLoggerService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyLikeRequest>();
    const reply = ctx.getResponse<FastifyLikeReply>();
    const requestId = getRequestId(request);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let detail = "服务器内部错误，请稍后重试";
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === "string") {
        detail = response;
      } else if (typeof response === "object" && response !== null) {
        const record = response as Record<string, unknown>;
        if (typeof record["detail"] === "string") {
          detail = record["detail"];
        } else if (typeof record["message"] === "string") {
          detail = record["message"];
        } else {
          detail = exception.message;
        }
        errors = record["errors"];
      }
    }

    if (status >= 500) {
      this.logger?.error(
        {
          event: "http.request.failed",
          statusCode: status,
          instance: request.url,
          errorName: exception instanceof Error ? exception.name : "UnknownError",
        },
        "HTTP 请求发生服务端异常",
      );
    } else {
      this.logger?.warn(
        {
          event: "http.request.rejected",
          statusCode: status,
          instance: request.url,
          detail,
        },
        "HTTP 请求被业务或安全规则拒绝",
      );
    }

    const body: ProblemDetailsBody = {
      type: `https://errors.ts-expert.dev/http-${status}`,
      title: HTTP_TITLES[status] ?? (HttpStatus[status] ?? "Http Error"),
      status,
      detail,
      instance: request.url,
      requestId,
      ...(errors !== undefined ? { errors } : {}),
    };

    reply.header(REQUEST_ID_HEADER, requestId);
    reply.header("content-type", "application/problem+json; charset=utf-8");
    reply.status(status).send(body);
  }
}
