/**
 * 生产级 Redis Cache-Aside + BullMQ Queue/Worker 对照模板
 *
 * 说明：P4 默认以 InMemoryCacheStore + InMemoryJobQueue 在本地零容器依赖下运行并通过全部测试；
 * 切换真实 Docker Compose Redis 7（端口 6380）时，只需安装 `ioredis` 与 `bullmq`，
 * 按以下契约替换对应 Symbol Token 的 Provider，业务层 OrdersService 一行都不用改。
 */

export interface BullMqRedisTemplateConfig {
  readonly redisUrl: string;
  readonly queueName: "order-workflow";
  readonly defaultAttempts: 3;
  readonly defaultBackoffMs: 1_000;
}

export const PRODUCTION_BULLMQ_RECIPE = `
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

// 1. 共享 Redis 连接（注意：BullMQ Worker 必须设置 maxRetriesPerRequest: null）
const connection = new IORedis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

// 2. 生产者：提交订单时入队延迟超时取消任务（30 分钟后触发）
export const orderWorkflowQueue = new Queue("order-workflow", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 1_000 },
    removeOnComplete: 1_000,
    removeOnFail: false, // 失败任务保留在 failed 集合中供 DLQ 告警与人工重放
  },
});

// 3. 消费者：独立进程/Worker 消费，务必做幂等校验 + 配合乐观锁 CAS
export const orderWorkflowWorker = new Worker(
  "order-workflow",
  async (job) => {
    if (job.name === "ORDER_TIMEOUT_CANCEL") {
      await ordersService.cancelExpiredOrder(
        job.data.orderId,
        job.data.reason,
        job.data.requestId,
      );
      return;
    }
    if (job.name === "APPROVAL_NOTIFICATION") {
      await mailGateway.send(job.data);
    }
  },
  { connection, concurrency: 5 },
);
`.trim();
