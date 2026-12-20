import "reflect-metadata";
import {
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Injectable,
  Module,
  Post,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { APP_GUARD, NestFactory, Reflector } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";

type Role = "employee" | "manager" | "admin";
type Permission = "doc:read" | "doc:approve" | "audit:read";

const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  employee: ["doc:read"],
  manager: ["doc:read", "doc:approve"],
  admin: ["doc:read", "doc:approve", "audit:read"],
};

const IS_PUBLIC_KEY = "demo_is_public";
const PERMISSIONS_KEY = "demo_required_permissions";

const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
const RequirePermissions = (...perms: readonly Permission[]) => SetMetadata(PERMISSIONS_KEY, perms);

interface DemoRequest {
  readonly headers: Record<string, string | string[] | undefined>;
  actorRole?: Role;
}

@Injectable()
class DemoAuthGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<DemoRequest>();
    const rawRole = req.headers["x-demo-role"];
    if (rawRole !== "employee" && rawRole !== "manager" && rawRole !== "admin") {
      throw new UnauthorizedException("缺少或非法的 x-demo-role 身份头");
    }
    req.actorRole = rawRole;
    return true;
  }
}

@Injectable()
class DemoPermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // 关键顺序：方法级（getHandler）优先于类级（getClass），确保更严格的方法权限覆写类默认权限
    const required = this.reflector.getAllAndOverride<readonly Permission[] | undefined>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    // 默认拒绝（Deny-by-Default）：既非 @Public() 又未声明权限码的路由一律拦截
    if (!required || required.length === 0) {
      throw new ForbiddenException("默认拒绝：该接口未声明 @RequirePermissions() 或 @Public()");
    }

    const req = context.switchToHttp().getRequest<DemoRequest>();
    const owned = req.actorRole ? ROLE_PERMISSIONS[req.actorRole] : [];
    const allowed = required.every((perm) => owned.includes(perm));
    if (!allowed) {
      throw new ForbiddenException(`权限不足：需要 [${required.join(", ")}]`);
    }
    return true;
  }
}

@Controller("docs")
@RequirePermissions("doc:read")
class DocsController {
  @Get("ping")
  @Public()
  ping(): { readonly ok: true } {
    return { ok: true };
  }

  @Get()
  list(): { readonly action: "list" } {
    return { action: "list" };
  }

  @Post("approve")
  @HttpCode(HttpStatus.OK)
  @RequirePermissions("doc:approve")
  approve(): { readonly action: "approved" } {
    return { action: "approved" };
  }
}

@Controller("secret")
class UnprotectedSecretController {
  // 故意遗漏 @RequirePermissions() 与 @Public()，用于验证默认拒绝防线
  @Get()
  leak(): { readonly secret: string } {
    return { secret: "TOP_SECRET" };
  }
}

@Module({
  controllers: [DocsController, UnprotectedSecretController],
  providers: [
    // 全局 APP_GUARD 按注册顺序执行：必须先 Auth 认证（401），再 Permissions 授权（403）
    { provide: APP_GUARD, useClass: DemoAuthGuard },
    { provide: APP_GUARD, useClass: DemoPermissionsGuard },
  ],
})
export class DemoRbacModule {}

export async function runRbacExperiment(): Promise<{
  readonly publicPing: number;
  readonly anonymousBlocked: number;
  readonly employeeList: number;
  readonly employeeApproveBlocked: number;
  readonly managerApproveOk: number;
  readonly forgotDecoratorBlocked: number;
}> {
  const app = await NestFactory.create<NestFastifyApplication>(
    DemoRbacModule,
    new FastifyAdapter(),
    { logger: false },
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  try {
    const r1 = await app.inject({ method: "GET", url: "/docs/ping" });
    const r2 = await app.inject({ method: "GET", url: "/docs" });
    const r3 = await app.inject({ method: "GET", url: "/docs", headers: { "x-demo-role": "employee" } });
    const r4 = await app.inject({ method: "POST", url: "/docs/approve", headers: { "x-demo-role": "employee" } });
    const r5 = await app.inject({ method: "POST", url: "/docs/approve", headers: { "x-demo-role": "manager" } });
    const r6 = await app.inject({ method: "GET", url: "/secret", headers: { "x-demo-role": "employee" } });
    return {
      publicPing: r1.statusCode,
      anonymousBlocked: r2.statusCode,
      employeeList: r3.statusCode,
      employeeApproveBlocked: r4.statusCode,
      managerApproveOk: r5.statusCode,
      forgotDecoratorBlocked: r6.statusCode,
    };
  } finally {
    await app.close();
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  const res = await runRbacExperiment();
  console.log("=== L27-D01: Reflector RBAC 守卫与默认拒绝实验 ===");
  console.log(`1. @Public() 放行 (/docs/ping)                -> HTTP ${res.publicPing}`);
  console.log(`2. 匿名访问受保护路由 (/docs)                 -> HTTP ${res.anonymousBlocked} (AuthGuard 拦截)`);
  console.log(`3. employee 继承类级 doc:read (/docs)         -> HTTP ${res.employeeList}`);
  console.log(`4. employee 撞方法级 doc:approve (/approve)   -> HTTP ${res.employeeApproveBlocked} (方法覆写类)`);
  console.log(`5. manager 拥有 doc:approve (/approve)        -> HTTP ${res.managerApproveOk}`);
  console.log(`6. 漏贴装饰器的敏感路由 (/secret)             -> HTTP ${res.forgotDecoratorBlocked} (Deny-by-Default)`);
}
