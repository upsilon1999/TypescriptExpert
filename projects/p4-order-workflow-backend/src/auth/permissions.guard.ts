import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY, REQUIRED_PERMISSIONS_KEY } from "./auth.decorators.js";
import {
  ROLE_PERMISSIONS,
  type AuthenticatedFastifyRequest,
  type Permission,
} from "./auth.types.js";

/**
 * 第 2 道全局守卫（RBAC 粗粒度授权 AuthZ）：
 * 严格遵循默认拒绝（Deny-by-Default）：既未标记 @Public() 又未声明 @RequirePermissions() 的路由一律 403 拦截。
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<readonly Permission[] | undefined>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      throw new ForbiddenException("默认拒绝：目标路由未声明 @RequirePermissions() 权限元数据");
    }

    const req = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const actor = req.authActor;
    if (!actor) {
      throw new ForbiddenException("缺少已认证的操作人上下文");
    }

    const owned = ROLE_PERMISSIONS[actor.role];
    const hasAllPermissions = requiredPermissions.every((perm) => owned.includes(perm));
    if (!hasAllPermissions) {
      throw new ForbiddenException(
        `权限不足：角色 ${actor.role} 缺少所需权限 [${requiredPermissions.join(", ")}]`,
      );
    }

    return true;
  }
}
