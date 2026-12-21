import {
  buildTeamflowOpenApiDocument,
  computeOpenApiFingerprint,
  formatLocalizedProblem,
  HealthSummarySchema,
  ProblemDetailsSchema,
  TaskDtoSchema,
  TaskListResponseSchema,
  TransitionTaskResponseSchema,
  WorkspaceListResponseSchema,
  type ProblemDetails,
  type SupportedLocale,
} from "@ts-expert/p5-shared-contracts";
import {
  GENERATED_OPENAPI_FINGERPRINT,
  type TeamflowApiPaths,
} from "./generated-api-types.js";

export interface SdkHttpRequest {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

export interface SdkHttpResponse {
  readonly status: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export type SdkTransport = (req: SdkHttpRequest) => Promise<SdkHttpResponse>;

export interface SdkOptionalHeaders {
  readonly headers?: Readonly<Record<string, string>>;
}

export type SdkResult<T> =
  | {
      readonly ok: true;
      readonly status: number;
      readonly data: T;
      readonly deprecated: boolean;
      readonly etag?: string;
      readonly idempotentReplayed: boolean;
    }
  | {
      readonly ok: false;
      readonly status: number;
      readonly problem: ProblemDetails;
      readonly userBanner: string;
    };

type OperationOf<
  P extends keyof TeamflowApiPaths,
  M extends keyof TeamflowApiPaths[P],
> = TeamflowApiPaths[P][M];

type RequestOptionsOf<Op> = (Op extends { readonly params: infer Pa }
  ? { readonly params: Pa }
  : Record<never, never>) &
  (Op extends { readonly body: infer B } ? { readonly body: B } : Record<never, never>);

type ResponseOf<Op> = Op extends { readonly response: infer R } ? R : never;

const RESPONSE_PARSERS: Readonly<Record<string, { parse: (input: unknown) => unknown }>> = {
  "GET /api/v1/health": HealthSummarySchema,
  "GET /api/v1/tasks": TaskListResponseSchema,
  "POST /api/v1/tasks": TaskDtoSchema,
  "POST /api/v1/tasks/{taskId}/transitions": TransitionTaskResponseSchema,
  "GET /api/v1/workspaces": WorkspaceListResponseSchema,
};

/**
 * CI / 单元测试漂移门禁：核对前端生成产物指纹是否与当前共享 OpenAPI 3.1 契约完全一致
 */
export function assertSdkInSyncWithOpenApi(): {
  readonly inSync: boolean;
  readonly expectedFingerprint: string;
  readonly liveFingerprint: string;
} {
  const liveFingerprint = computeOpenApiFingerprint(buildTeamflowOpenApiDocument());
  return {
    inSync: liveFingerprint === GENERATED_OPENAPI_FINGERPRINT,
    expectedFingerprint: GENERATED_OPENAPI_FINGERPRINT,
    liveFingerprint,
  };
}

/**
 * 强类型全栈 API Client SDK（对标 openapi-fetch 工作流）：
 * - 编译期：路径、HTTP 方法、路径参数、请求体与响应体全部由 TeamflowApiPaths 自动推导，彻底消除手写 URL 与 as 断言
 * - 运行期：所有成功响应必须通过对应 Zod Schema 校验，所有失败响应自动归一化为 RFC 7807 + 多语言友好提示
 */
export function createTeamflowApiClient(
  transport: SdkTransport,
  locale: SupportedLocale = "zh-CN",
) {
  return {
    async request<
      P extends keyof TeamflowApiPaths,
      M extends keyof TeamflowApiPaths[P] & ("GET" | "POST"),
    >(
      method: M,
      path: P,
      ...args: keyof RequestOptionsOf<OperationOf<P, M>> extends never
        ? [options?: SdkOptionalHeaders]
        : [options: RequestOptionsOf<OperationOf<P, M>> & SdkOptionalHeaders]
    ): Promise<SdkResult<ResponseOf<OperationOf<P, M>>>> {
      const options = (args[0] ?? {}) as {
        readonly params?: Readonly<Record<string, string>>;
        readonly body?: unknown;
        readonly headers?: Readonly<Record<string, string>>;
      };

      let resolvedPath: string = path;
      if (options.params !== undefined) {
        for (const [key, value] of Object.entries(options.params)) {
          resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(value));
        }
      }

      const raw = await transport({
        method,
        path: resolvedPath,
        ...(options.headers !== undefined ? { headers: options.headers } : {}),
        ...(options.body !== undefined ? { body: options.body } : {}),
      });

      if (raw.status >= 400) {
        const parsedProblem = ProblemDetailsSchema.safeParse(raw.body);
        if (parsedProblem.success) {
          return {
            ok: false,
            status: raw.status,
            problem: parsedProblem.data,
            userBanner: formatLocalizedProblem(parsedProblem.data, locale),
          };
        }

        // 向前兼容兜底：即使服务端或网关返回未知错误码/非标准错误体，前端依然给出安全提示而不崩溃
        const fallbackCode =
          typeof raw.body === "object" &&
          raw.body !== null &&
          "code" in raw.body &&
          typeof (raw.body as { readonly code?: unknown }).code === "string"
            ? (raw.body as { readonly code: string }).code
            : "TEAMFLOW_UNKNOWN_ERROR";
        const fallbackProblem: ProblemDetails = {
          type: "https://teamflow.example.com/errors/unknown",
          title: "请求失败",
          status: Math.min(Math.max(raw.status, 400), 599),
          detail: `HTTP ${raw.status} (${fallbackCode})`,
          code: "TEAMFLOW_VALIDATION_FAILED",
        };
        return {
          ok: false,
          status: raw.status,
          problem: fallbackProblem,
          userBanner: formatLocalizedProblem({ code: fallbackCode }, locale),
        };
      }

      const parserKey = `${method} ${path}`;
      const parser = RESPONSE_PARSERS[parserKey];
      if (parser === undefined) {
        throw new Error(`未注册响应校验器：${parserKey}`);
      }

      const validatedData = parser.parse(raw.body) as ResponseOf<OperationOf<P, M>>;
      const deprecated = raw.headers?.deprecation === "true";
      const etag = raw.headers?.etag;
      const idempotentReplayed = raw.headers?.["x-idempotent-replayed"] === "true";
      return {
        ok: true,
        status: raw.status,
        data: validatedData,
        deprecated,
        ...(etag !== undefined ? { etag } : {}),
        idempotentReplayed,
      };
    },
  };
}
