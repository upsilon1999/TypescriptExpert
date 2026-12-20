import {
  createParamDecorator,
  SetMetadata,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import type {
  AuthActor,
  AuthenticatedFastifyRequest,
  Permission,
} from "./auth.types.js";

export const IS_PUBLIC_KEY = "p4_is_public";
export const REQUIRED_PERMISSIONS_KEY = "p4_required_permissions";

/** 显式标记公开接口（如 /health），豁免全局认证与权限守卫 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** 声明访问当前类或方法所需的 RBAC 权限码（方法级优先于类级） */
export const RequirePermissions = (...permissions: readonly Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/** 从已通过 AuthActorGuard 校验的请求上下文中提取强类型操作人身份 */
export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthActor => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    if (!req.authActor) {
      throw new UnauthorizedException("缺少已认证的操作人上下文");
    }
    return req.authActor;
  },
);
