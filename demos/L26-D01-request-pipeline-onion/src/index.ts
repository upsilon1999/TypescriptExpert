import "reflect-metadata";
import {
  BadRequestException, Catch, Controller, Get, HttpException, Inject, Injectable,
  Module, Query, UseFilters, UseGuards, UseInterceptors,
  type ArgumentsHost, type CallHandler, type CanActivate, type ExceptionFilter,
  type ExecutionContext, type MiddlewareConsumer, type NestInterceptor,
  type NestMiddleware, type NestModule, type PipeTransform,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import type { IncomingMessage, ServerResponse } from "node:http";
import { map, type Observable } from "rxjs";

// 仅用于本单请求演示记录执行顺序；生产并发请求严禁在单例上存请求级状态（见 L25）
@Injectable()
export class TraceRecorder {
  private steps: string[] = [];
  reset(): void { this.steps = []; }
  push(step: string): void { this.steps.push(step); }
  snapshot(): readonly string[] { return [...this.steps]; }
}

@Injectable()
class TraceMiddleware implements NestMiddleware {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  use(_req: IncomingMessage, _res: ServerResponse, next: () => void): void {
    this.recorder.reset();
    this.recorder.push("1.Middleware");
    next();
  }
}

@Injectable()
class TraceGuard implements CanActivate {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined> }>();
    const passed = req.headers["x-demo-pass"] === "true";
    this.recorder.push(passed ? "2.Guard(pass)" : "2.Guard(block)");
    return passed;
  }
}

@Injectable()
class TraceInterceptor implements NestInterceptor {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.recorder.push("3.Interceptor(before)");
    return next.handle().pipe(
      map((data: unknown) => {
        this.recorder.push("6.Interceptor(after)");
        return { data, trace: this.recorder.snapshot() };
      }),
    );
  }
}

@Injectable()
class PositiveIntPipe implements PipeTransform<string | undefined, number> {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  transform(value: string | undefined): number {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      this.recorder.push("4.Pipe(reject)");
      throw new BadRequestException("amount 必须是正整数");
    }
    this.recorder.push("4.Pipe(transform)");
    return parsed;
  }
}

@Catch(HttpException)
class TraceExceptionFilter implements ExceptionFilter {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}
  catch(exception: HttpException, host: ArgumentsHost): void {
    const status = exception.getStatus();
    this.recorder.push(`7.Filter(catch:${status})`);
    const reply = host.switchToHttp().getResponse<{ status: (code: number) => { send: (body: unknown) => void } }>();
    reply.status(status).send({ statusCode: status, message: exception.message, trace: this.recorder.snapshot() });
  }
}

@Controller("trace")
@UseGuards(TraceGuard)
@UseInterceptors(TraceInterceptor)
@UseFilters(TraceExceptionFilter)
class TraceController {
  constructor(@Inject(TraceRecorder) private readonly recorder: TraceRecorder) {}

  @Get()
  handle(@Query("amount", PositiveIntPipe) amount: number): { readonly acceptedAmount: number } {
    this.recorder.push("5.Controller(handler)");
    return { acceptedAmount: amount };
  }
}

@Module({
  controllers: [TraceController],
  providers: [TraceRecorder, TraceGuard, TraceInterceptor, PositiveIntPipe, TraceExceptionFilter],
})
export class TraceModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TraceMiddleware).forRoutes("trace");
  }
}

export async function runPipelineExperiment(): Promise<{
  readonly ok: { readonly status: number; readonly trace: readonly string[] };
  readonly guardBlocked: { readonly status: number; readonly trace: readonly string[] };
  readonly pipeRejected: { readonly status: number; readonly trace: readonly string[] };
}> {
  const app = await NestFactory.create<NestFastifyApplication>(TraceModule, new FastifyAdapter(), { logger: false });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  try {
    const r1 = await app.inject({ method: "GET", url: "/trace?amount=500", headers: { "x-demo-pass": "true" } });
    const r2 = await app.inject({ method: "GET", url: "/trace?amount=500" });
    const r3 = await app.inject({ method: "GET", url: "/trace?amount=abc", headers: { "x-demo-pass": "true" } });
    return {
      ok: { status: r1.statusCode, trace: r1.json<{ trace: string[] }>().trace },
      guardBlocked: { status: r2.statusCode, trace: r2.json<{ trace: string[] }>().trace },
      pipeRejected: { status: r3.statusCode, trace: r3.json<{ trace: string[] }>().trace },
    };
  } finally {
    await app.close();
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  const result = await runPipelineExperiment();
  console.log("=== L26-D01：NestJS 请求全管道洋葱顺序可视化 ===");
  console.log(`[场景 1 正常通关] HTTP ${result.ok.status} => ${result.ok.trace.join(" -> ")}`);
  console.log(`[场景 2 Guard拦截] HTTP ${result.guardBlocked.status} => ${result.guardBlocked.trace.join(" -> ")}`);
  console.log(`[场景 3 Pipe 拒收] HTTP ${result.pipeRejected.status} => ${result.pipeRejected.trace.join(" -> ")}`);
}
