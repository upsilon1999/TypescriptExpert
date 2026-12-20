import { Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { ProblemDetailsFilter } from "./filters/problem-details.filter.js";
import { ResponseEnvelopeInterceptor } from "./interceptors/response-envelope.interceptor.js";

/**
 * 全局切面模块：
 * 通过 APP_INTERCEPTOR / APP_FILTER Token 注册进 NestJS DI 容器，
 * 既支持向过滤器/拦截器注入其他服务，又确保测试环境装配 AppModule 时自动生效。
 */
@Module({
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: ProblemDetailsFilter,
    },
  ],
})
export class CommonModule {}
