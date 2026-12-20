import { Injectable, Inject } from "@nestjs/common";
import { parseEnv } from "../config/env.js";
import {
  JOB_QUEUE,
  type ApprovalNotificationJobData,
  type DeadLetterEntry,
  type EnqueuedJob,
  type JobQueue,
  type OrderTimeoutJobData,
  type QueueMetrics,
  type WorkflowJobHandler,
  type WorkflowJobName,
} from "./queue.types.js";

/** 默认通知发送器（无副作用），测试中可注入会抖动/失败的替身以验证退避重试与 DLQ */
export type NotificationSender = (data: ApprovalNotificationJobData) => Promise<void>;

@Injectable()
export class OrderWorkflowJobsService {
  private readonly defaultOrderTimeoutMs = parseEnv().ORDER_TIMEOUT_MS;
  private readonly sentNotifications: ApprovalNotificationJobData[] = [];
  private notificationSender: NotificationSender = async (data) => {
    this.sentNotifications.push(data);
  };

  constructor(@Inject(JOB_QUEUE) private readonly queue: JobQueue) {
    this.queue.registerHandler("APPROVAL_NOTIFICATION", async (job) => {
      await this.notificationSender(job.data);
    });
  }

  registerTimeoutHandler(handler: WorkflowJobHandler<"ORDER_TIMEOUT_CANCEL">): void {
    this.queue.registerHandler("ORDER_TIMEOUT_CANCEL", handler);
  }

  setNotificationSenderForTesting(sender: NotificationSender): void {
    this.notificationSender = sender;
  }

  getSentNotificationsForTesting(): readonly ApprovalNotificationJobData[] {
    return this.sentNotifications.map((item) => ({ ...item }));
  }

  enqueueOrderTimeoutCancel(
    data: OrderTimeoutJobData,
    delayMs = this.defaultOrderTimeoutMs,
  ): EnqueuedJob<"ORDER_TIMEOUT_CANCEL"> {
    return this.queue.add("ORDER_TIMEOUT_CANCEL", data, {
      delayMs,
      attempts: 3,
      backoff: { type: "exponential", delayMs: 1_000 },
    });
  }

  enqueueApprovalNotification(
    data: ApprovalNotificationJobData,
  ): EnqueuedJob<"APPROVAL_NOTIFICATION"> {
    return this.queue.add("APPROVAL_NOTIFICATION", data, {
      attempts: 3,
      backoff: { type: "exponential", delayMs: 1_000 },
    });
  }

  getMetrics(): QueueMetrics {
    return this.queue.getMetrics();
  }

  getDeadLetters(): readonly DeadLetterEntry[] {
    return this.queue.getDeadLetters();
  }

  processReady(): Promise<number> {
    return this.queue.processReady();
  }

  advanceClockForTesting(deltaMs: number): void {
    this.queue.advanceClockForTesting(deltaMs);
  }

  resetForTesting(): void {
    this.sentNotifications.length = 0;
    this.queue.clearForTesting();
    this.notificationSender = async (data) => {
      this.sentNotifications.push(data);
    };
  }

  registerCustomHandlerForTesting<TName extends WorkflowJobName>(
    name: TName,
    handler: WorkflowJobHandler<TName>,
  ): void {
    this.queue.registerHandler(name, handler);
  }
}
