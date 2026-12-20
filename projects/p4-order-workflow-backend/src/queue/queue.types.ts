export const JOB_QUEUE = Symbol("JOB_QUEUE");

export interface BackoffPolicy {
  readonly type: "exponential" | "fixed";
  readonly delayMs: number;
}

export interface JobEnqueueOptions {
  readonly attempts?: number;
  readonly backoff?: BackoffPolicy;
  readonly delayMs?: number;
}

export interface OrderTimeoutJobData {
  readonly orderId: string;
  readonly requestId: string;
  readonly reason: string;
}

export interface ApprovalNotificationJobData {
  readonly orderId: string;
  readonly orderNo: string;
  readonly decision: "APPROVED" | "REJECTED";
  readonly decidedBy: string;
  readonly requesterId: string;
  readonly requestId: string;
}

export type WorkflowJobMap = {
  readonly ORDER_TIMEOUT_CANCEL: OrderTimeoutJobData;
  readonly APPROVAL_NOTIFICATION: ApprovalNotificationJobData;
};

export type WorkflowJobName = keyof WorkflowJobMap;

export interface EnqueuedJob<TName extends WorkflowJobName = WorkflowJobName> {
  readonly id: string;
  readonly name: TName;
  readonly data: WorkflowJobMap[TName];
  readonly maxAttempts: number;
  readonly backoff: BackoffPolicy;
  attemptsMade: number;
  availableAt: number;
}

export interface DeadLetterEntry {
  readonly jobId: string;
  readonly name: WorkflowJobName;
  readonly data: WorkflowJobMap[WorkflowJobName];
  readonly attemptsMade: number;
  readonly failedReason: string;
  readonly failedAt: string;
}

export interface QueueMetrics {
  readonly pendingCount: number;
  readonly completedCount: number;
  readonly retriedCount: number;
  readonly deadLetterCount: number;
}

export type WorkflowJobHandler<TName extends WorkflowJobName> = (
  job: EnqueuedJob<TName>,
) => Promise<void>;

export interface JobQueue {
  registerHandler<TName extends WorkflowJobName>(
    name: TName,
    handler: WorkflowJobHandler<TName>,
  ): void;
  add<TName extends WorkflowJobName>(
    name: TName,
    data: WorkflowJobMap[TName],
    options?: JobEnqueueOptions,
  ): EnqueuedJob<TName>;
  processReady(): Promise<number>;
  getMetrics(): QueueMetrics;
  getDeadLetters(): readonly DeadLetterEntry[];
  advanceClockForTesting(deltaMs: number): void;
  clearForTesting(): void;
}
