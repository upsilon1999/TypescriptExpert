import { Module } from "@nestjs/common";
import { AuditController } from "./audit.controller.js";
import {
  AUDIT_LOG_REPOSITORY,
  InMemoryAuditLogRepository,
} from "./audit.repository.js";
import { AuditService } from "./audit.service.js";

@Module({
  controllers: [AuditController],
  providers: [
    AuditService,
    {
      provide: AUDIT_LOG_REPOSITORY,
      useClass: InMemoryAuditLogRepository,
    },
  ],
  exports: [AuditService, AUDIT_LOG_REPOSITORY],
})
export class AuditModule {}
