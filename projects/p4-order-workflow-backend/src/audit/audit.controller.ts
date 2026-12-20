import { Controller, Get, Inject } from "@nestjs/common";
import { RequirePermissions } from "../auth/auth.decorators.js";
import { AuditService } from "./audit.service.js";
import type { AuditChainVerification, AuditLogEntry } from "./audit.types.js";

@Controller("api/audit-logs")
export class AuditController {
  constructor(@Inject(AuditService) private readonly auditService: AuditService) {}

  @Get()
  @RequirePermissions("audit:read")
  listAuditLogs(): {
    readonly items: readonly AuditLogEntry[];
    readonly chainVerification: AuditChainVerification;
  } {
    return this.auditService.listAll();
  }
}
