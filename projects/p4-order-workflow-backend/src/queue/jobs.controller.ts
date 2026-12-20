import { Controller, Get, Inject } from "@nestjs/common";
import { RequirePermissions } from "../auth/auth.decorators.js";
import { OrderWorkflowJobsService } from "./order-workflow-jobs.service.js";
import type { DeadLetterEntry, QueueMetrics } from "./queue.types.js";

/**
 * 异步队列运维观测端点：
 * 受 RBAC 最小权限保护，仅具备 audit:read（如 ADMIN）的角色可查看队列积压与死信队列（DLQ）。
 */
@Controller("api/jobs")
@RequirePermissions("audit:read")
export class JobsController {
  constructor(
    @Inject(OrderWorkflowJobsService)
    private readonly jobsService: OrderWorkflowJobsService,
  ) {}

  @Get("metrics")
  getMetrics(): QueueMetrics {
    return this.jobsService.getMetrics();
  }

  @Get("dlq")
  getDeadLetters(): { readonly items: readonly DeadLetterEntry[] } {
    return { items: this.jobsService.getDeadLetters() };
  }
}
