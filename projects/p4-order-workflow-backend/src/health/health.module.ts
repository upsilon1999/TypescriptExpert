import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import {
  DefaultHealthDependencyChecker,
  HEALTH_DEPENDENCY_CHECKER,
  HealthService,
} from "./health.service.js";

@Module({
  controllers: [HealthController],
  providers: [
    DefaultHealthDependencyChecker,
    {
      provide: HEALTH_DEPENDENCY_CHECKER,
      useExisting: DefaultHealthDependencyChecker,
    },
    HealthService,
  ],
  exports: [HealthService, HEALTH_DEPENDENCY_CHECKER],
})
export class HealthModule {}
