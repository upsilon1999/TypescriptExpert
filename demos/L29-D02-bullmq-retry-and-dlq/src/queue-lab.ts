export interface BackoffOptions {
  readonly type: "exponential" | "fixed";
  readonly delayMs: number;
}

export interface EnqueueOptions {
  readonly attempts?: number;
  readonly backoff?: BackoffOptions;
  readonly delayMs?: number;
}

export interface JobRecord<TData> {
  readonly id: string;
  readonly name: string;
  readonly data: TData;
  readonly maxAttempts: number;
  readonly backoff: BackoffOptions;
  attemptsMade: number;
  availableAt: number;
}

export interface DeadLetterRecord<TData> {
  readonly jobId: string;
  readonly name: string;
  readonly data: TData;
  readonly attemptsMade: number;
  readonly failedReason: string;
}

/** 计算指数退避间隔：第 1 次失败等 delay，第 2 次等 2 * delay，第 3 次等 4 * delay */
export function calculateBackoffDelayMs(backoff: BackoffOptions, failedAttempt: number): number {
  if (backoff.type === "fixed") {
    return backoff.delayMs;
  }
  const exponent = Math.max(0, failedAttempt - 1);
  return backoff.delayMs * 2 ** exponent;
}

/**
 * 剥离外部 Redis 网络依赖的最小队列引擎（对齐 BullMQ 核心契约）：
 * - Producer 调用 add() 立即拿到 Job ID，绝不阻塞主请求
 * - Worker 按时间推进消费就绪任务，失败按指数退避重排
 * - 重试耗尽自动移入 DLQ（死信队列），留存现场供告警与人工重放
 */
export class MiniBullQueue<TData> {
  private seq = 1;
  private readonly waiting: Array<JobRecord<TData>> = [];
  public readonly completed: Array<{ readonly jobId: string; readonly name: string; readonly attemptsMade: number }> = [];
  public readonly dlq: Array<DeadLetterRecord<TData>> = [];
  public readonly logs: string[] = [];

  constructor(
    private readonly queueName: string,
    private nowMs = 0,
  ) {}

  add(name: string, data: TData, options: EnqueueOptions = {}): JobRecord<TData> {
    const job: JobRecord<TData> = {
      id: `${this.queueName}-job-${this.seq++}`,
      name,
      data,
      maxAttempts: Math.max(1, options.attempts ?? 1),
      backoff: options.backoff ?? { type: "exponential", delayMs: 1_000 },
      attemptsMade: 0,
      availableAt: this.nowMs + Math.max(0, options.delayMs ?? 0),
    };
    this.waiting.push(job);
    return job;
  }

  advanceTime(deltaMs: number): void {
    this.nowMs += Math.max(0, deltaMs);
  }

  get currentTimeMs(): number {
    return this.nowMs;
  }

  get pendingCount(): number {
    return this.waiting.length;
  }

  async processReady(handler: (job: JobRecord<TData>) => Promise<void>): Promise<number> {
    let processed = 0;
    while (true) {
      const readyIndex = this.waiting.findIndex((job) => job.availableAt <= this.nowMs);
      if (readyIndex === -1) {
        break;
      }
      const [job] = this.waiting.splice(readyIndex, 1);
      if (!job) {
        break;
      }
      processed += 1;
      job.attemptsMade += 1;
      try {
        await handler(job);
        this.completed.push({ jobId: job.id, name: job.name, attemptsMade: job.attemptsMade });
        this.logs.push(`[t=${this.nowMs}ms] 完成 ${job.id} (${job.name})，共尝试 ${job.attemptsMade} 次`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (job.attemptsMade < job.maxAttempts) {
          const waitMs = calculateBackoffDelayMs(job.backoff, job.attemptsMade);
          job.availableAt = this.nowMs + waitMs;
          this.waiting.push(job);
          this.logs.push(
            `[t=${this.nowMs}ms] ${job.id} 第 ${job.attemptsMade} 次失败(${message}) -> 退避 ${waitMs}ms 后重试`,
          );
        } else {
          this.dlq.push({
            jobId: job.id,
            name: job.name,
            data: job.data,
            attemptsMade: job.attemptsMade,
            failedReason: message,
          });
          this.logs.push(
            `[t=${this.nowMs}ms] ${job.id} 耗尽 ${job.maxAttempts} 次重试(${message}) -> 移入 DLQ 死信队列`,
          );
        }
      }
    }
    return processed;
  }
}
