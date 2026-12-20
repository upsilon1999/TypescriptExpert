import { Module } from "@nestjs/common";
import { AuthActorGuard } from "./auth-actor.guard.js";
import { PermissionsGuard } from "./permissions.guard.js";

@Module({
  providers: [AuthActorGuard, PermissionsGuard],
  exports: [AuthActorGuard, PermissionsGuard],
})
export class AuthModule {}
