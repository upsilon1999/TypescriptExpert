import { Global, Module } from "@nestjs/common";
import { InMemoryJobQueue } from "./in-memory-job-queue.js";
import { JobsController } from "./jobs.controller.js";
import { OrderWorkflowJobsService } from "./order-workflow-jobs.service.js";
import { JOB_QUEUE } from "./queue.types.js";

@Global()
@Module({
  controllers: [JobsController],
  providers: [
    InMemoryJobQueue,
    {
      provide: JOB_QUEUE,
      useExisting: InMemoryJobQueue,
    },
    OrderWorkflowJobsService,
  ],
  exports: [JOB_QUEUE, InMemoryJobQueue, OrderWorkflowJobsService],
})
export class QueueModule {}
