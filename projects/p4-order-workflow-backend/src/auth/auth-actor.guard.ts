import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "./auth.decorators.js";
import {
  ACTOR_ID_HEADER,
  ACTOR_ROLE_HEADER,
  isSafeActorId,
  isValidRole,
  type AuthenticatedFastifyRequest,
} from "./auth.types.js";

function readSingleHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : undefined;
}

/**
 * 第 1 道全局守卫（认证 AuthN）：
 * 识别并校验由上游网关/测试夹具透传的已认证操作人上下文；
 * 生产环境可无缝替换为 L23 的 JWT 验签逻辑，而不影响下游 PermissionsGuard 与 Service。
 */
@Injectable()
export class AuthActorGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const actorId = readSingleHeader(req.headers?.[ACTOR_ID_HEADER]);
    const actorRole = readSingleHeader(req.headers?.[ACTOR_ROLE_HEADER]);

    if (!isSafeActorId(actorId) || !isValidRole(actorRole)) {
      throw new UnauthorizedException("请提供合法的身份认证头（x-actor-id 与 x-actor-role）");
    }

    req.authActor = { id: actorId, role: actorRole };
    return true;
  }
}
