import { Injectable } from "@nestjs/common";
import type {
  BackoffPolicy,
  DeadLetterEntry,
  EnqueuedJob,
  JobEnqueueOptions,
  JobQueue,
  QueueMetrics,
  WorkflowJobHandler,
  WorkflowJobMap,
  WorkflowJobName,
} from "./queue.types.js";

function computeBackoffDelayMs(policy: BackoffPolicy, failedAttempt: number): number {
  if (policy.type === "fixed") {
    return policy.delayMs;
  }
  return policy.delayMs * 2 ** Math.max(0, failedAttempt - 1);
}

@Injectable()
export class InMemoryJobQueue implements JobQueue {
  private seq = 1;
  private virtualNowMs = Date.now();
  private readonly waiting: Array<EnqueuedJob> = [];
  private readonly handlers = new Map<WorkflowJobName, (job: EnqueuedJob) => Promise<void>>();
  private readonly deadLetters: DeadLetterEntry[] = [];
  private completedCount = 0;
  private retriedCount = 0;

  registerHandler<TName extends WorkflowJobName>(
    name: TName,
    handler: WorkflowJobHandler<TName>,
  ): void {
    this.handlers.set(name, async (job) => {
      // 运行时已在 add/processReady 中按 job.name 精确分派，此处收敛泛型以适配异构 Map 存储
      await handler(job as EnqueuedJob<TName>);
    });
  }

  add<TName extends WorkflowJobName>(
    name: TName,
    data: WorkflowJobMap[TName],
    options: JobEnqueueOptions = {},
  ): EnqueuedJob<TName> {
    const job: EnqueuedJob<TName> = {
      id: `job_${this.seq++}`,
      name,
      data,
      maxAttempts: Math.max(1, options.attempts ?? 3),
      backoff: options.backoff ?? { type: "exponential", delayMs: 1_000 },
      attemptsMade: 0,
      availableAt: this.virtualNowMs + Math.max(0, options.delayMs ?? 0),
    };
    // 内部等待队列以联合类型统一存放各类任务，入队前已通过 WorkflowJobMap 约束 name 与 data 严格配对
    this.waiting.push(job as EnqueuedJob);
    return job;
  }

  async processReady(): Promise<number> {
    let processed = 0;
    while (true) {
      const idx = this.waiting.findIndex((job) => job.availableAt <= this.virtualNowMs);
      if (idx === -1) {
        break;
      }
      const [job] = this.waiting.splice(idx, 1);
      if (!job) {
        break;
      }
      const handler = this.handlers.get(job.name);
      if (!handler) {
        this.deadLetters.push({
          jobId: job.id,
          name: job.name,
          data: job.data,
          attemptsMade: job.attemptsMade,
          failedReason: `未注册任务处理器: ${job.name}`,
          failedAt: new Date(this.virtualNowMs).toISOString(),
        });
        continue;
      }

      processed += 1;
      job.attemptsMade += 1;
      try {
        await handler(job);
        this.completedCount += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (job.attemptsMade < job.maxAttempts) {
          this.retriedCount += 1;
          job.availableAt = this.virtualNowMs + computeBackoffDelayMs(job.backoff, job.attemptsMade);
          this.waiting.push(job);
        } else {
          this.deadLetters.push({
            jobId: job.id,
            name: job.name,
            data: job.data,
            attemptsMade: job.attemptsMade,
            failedReason: message,
            failedAt: new Date(this.virtualNowMs).toISOString(),
          });
        }
      }
    }
    return processed;
  }

  getMetrics(): QueueMetrics {
    return {
      pendingCount: this.waiting.length,
      completedCount: this.completedCount,
      retriedCount: this.retriedCount,
      deadLetterCount: this.deadLetters.length,
    };
  }

  getDeadLetters(): readonly DeadLetterEntry[] {
    return this.deadLetters.map((entry) => ({ ...entry }));
  }

  advanceClockForTesting(deltaMs: number): void {
    this.virtualNowMs += Math.max(0, deltaMs);
  }

  clearForTesting(): void {
    this.waiting.length = 0;
    this.deadLetters.length = 0;
    this.completedCount = 0;
    this.retriedCount = 0;
  }
}
