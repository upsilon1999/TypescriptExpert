import { Inject, Injectable, Optional } from "@nestjs/common";
import { Writable } from "node:stream";
import pino, { type DestinationStream, type LevelWithSilent, type Logger } from "pino";
import { getRequestContext } from "./request-context.js";

export const LOGGER_DESTINATION = Symbol("LOGGER_DESTINATION");
export const LOGGER_LEVEL = Symbol("LOGGER_LEVEL");

/**
 * 统一敏感字段脱敏基线：
 * Pino 底层 fast-redact 区分大小写且单个 `*` 仅匹配一层嵌套，
 * 因此为每类凭据与隐私键同时生成顶层、一层嵌套（*.key）与二层嵌套（*.*.key）规则。
 */
const SENSITIVE_KEYS = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
  "apiKey",
  "authorization",
  "Authorization",
  "cookie",
  "Cookie",
  "phone",
] as const;

export const DEFAULT_REDACT_PATHS: ReadonlyArray<string> = SENSITIVE_KEYS.flatMap((key) => [
  key,
  `*.${key}`,
  `*.*.${key}`,
]);

function createNullDestination(): DestinationStream {
  return new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
}

@Injectable()
export class AppLoggerService {
  private readonly logger: Logger;

  constructor(
    @Optional() @Inject(LOGGER_DESTINATION) destination?: DestinationStream,
    @Optional() @Inject(LOGGER_LEVEL) level?: LevelWithSilent,
  ) {
    const isVitest = process.env["VITEST"] === "true";
    const resolvedLevel: LevelWithSilent =
      level ?? (destination === undefined && isVitest ? "silent" : "info");
    const resolvedDestination: DestinationStream | undefined =
      destination ?? (isVitest ? createNullDestination() : undefined);

    const options = {
      level: resolvedLevel,
      base: { service: "p4-order-workflow-backend" },
      timestamp: pino.stdTimeFunctions.isoTime,
      mixin: () => {
        const ctx = getRequestContext();
        return ctx
          ? { traceId: ctx.requestId, method: ctx.method, path: ctx.path }
          : { traceId: "system" };
      },
      redact: {
        paths: [...DEFAULT_REDACT_PATHS],
        censor: "[REDACTED]",
      },
    };

    this.logger = resolvedDestination ? pino(options, resolvedDestination) : pino(options);
  }

  debug(fields: Record<string, unknown>, message: string): void {
    this.logger.debug(fields, message);
  }

  info(fields: Record<string, unknown>, message: string): void {
    this.logger.info(fields, message);
  }

  warn(fields: Record<string, unknown>, message: string): void {
    this.logger.warn(fields, message);
  }

  error(fields: Record<string, unknown>, message: string): void {
    this.logger.error(fields, message);
  }
}
