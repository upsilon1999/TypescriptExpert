import "reflect-metadata";
import {
  BadRequestException, Body, Catch, Controller, Get, HttpCode, HttpException, HttpStatus,
  Module, Post, type ArgumentsHost, type ExceptionFilter, type PipeTransform,
} from "@nestjs/common";
import { APP_FILTER, NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { z } from "zod";

const CreateTicketSchema = z
  .object({
    title: z.string().trim().min(2, "标题至少 2 个字符").max(60, "标题最多 60 个字符"),
    amountCents: z.number().int("金额必须是整数分").positive("金额必须大于 0"),
  })
  .strict();

type CreateTicketInput = z.infer<typeof CreateTicketSchema>;

export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: z.ZodType<TOutput>) {}

  transform(value: unknown): TOutput {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        path: issue.path.length > 0 ? issue.path.join(".") : "$",
        message: issue.message,
      }));
      throw new BadRequestException({ detail: "请求参数校验失败", errors });
    }
    return parsed.data;
  }
}

@Catch()
class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<{ url: string }>();
    const reply = ctx.getResponse<{
      header: (name: string, value: string) => unknown;
      status: (code: number) => { send: (body: unknown) => void };
    }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let title = "Internal Server Error";
    let detail = "服务器内部错误，请稍后重试";
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      title = HttpStatus[status] ?? "Http Error";
      const response = exception.getResponse();
      if (typeof response === "string") {
        detail = response;
      } else if (typeof response === "object" && response !== null) {
        const record = response as Record<string, unknown>;
        detail = typeof record["detail"] === "string" ? record["detail"] : exception.message;
        errors = record["errors"];
      }
    }

    reply.header("content-type", "application/problem+json; charset=utf-8");
    reply.status(status).send({
      type: `https://errors.ts-expert.dev/http-${status}`,
      title,
      status,
      detail,
      instance: request.url,
      ...(errors !== undefined ? { errors } : {}),
    });
  }
}

@Controller("tickets")
class TicketController {
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body(new ZodValidationPipe(CreateTicketSchema)) dto: CreateTicketInput) {
    return { accepted: dto };
  }

  @Get("boom")
  boom(): never {
    throw new Error("DB_FATAL: postgres://admin:S3cr3t!@10.0.0.8:5432/prod connection refused");
  }
}

@Module({
  controllers: [TicketController],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
})
class DemoModule {}

export async function runPipeAndFilterExperiment() {
  const app = await NestFactory.create<NestFastifyApplication>(DemoModule, new FastifyAdapter(), { logger: false });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  try {
    const okRes = await app.inject({
      method: "POST",
      url: "/tickets",
      payload: { title: "采购机械键盘", amountCents: 49900 },
    });
    const badRes = await app.inject({
      method: "POST",
      url: "/tickets",
      payload: { title: "A", amountCents: -10, role: "admin" },
    });
    const boomRes = await app.inject({ method: "GET", url: "/tickets/boom" });
    return {
      ok: { status: okRes.statusCode, body: okRes.json<Record<string, unknown>>() },
      bad: { status: badRes.statusCode, contentType: badRes.headers["content-type"], body: badRes.json<Record<string, unknown>>() },
      boom: { status: boomRes.statusCode, contentType: boomRes.headers["content-type"], raw: boomRes.body, body: boomRes.json<Record<string, unknown>>() },
    };
  } finally {
    await app.close();
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  const res = await runPipeAndFilterExperiment();
  console.log("=== L26-D02：ZodValidationPipe 与 RFC 7807 异常过滤器 ===");
  console.log(`[场景 1 合法入参] HTTP ${res.ok.status} => ${JSON.stringify(res.ok.body)}`);
  console.log(`[场景 2 非法+多余字段] HTTP ${res.bad.status} (${String(res.bad.contentType)}) => ${JSON.stringify(res.bad.body)}`);
  console.log(`[场景 3 500 内部崩溃脱敏] HTTP ${res.boom.status} (${String(res.boom.contentType)}) => ${JSON.stringify(res.boom.body)}`);
}
