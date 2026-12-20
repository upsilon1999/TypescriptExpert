import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { AuthActorGuard } from "../auth/auth-actor.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { ProblemDetailsFilter } from "./filters/problem-details.filter.js";
import { ResponseEnvelopeInterceptor } from "./interceptors/response-envelope.interceptor.js";

/**
 * 全局切面模块：
 * 通过 APP_GUARD / APP_INTERCEPTOR / APP_FILTER Token 注册进 NestJS DI 容器。
 * 注意 APP_GUARD 的注册顺序：必须先 AuthActorGuard（401 身份识别），再 PermissionsGuard（403 RBAC 默认拒绝）。
 */
@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthActorGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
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
