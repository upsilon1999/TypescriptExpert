import { MiniBullQueue } from "./queue-lab.js";

interface NotifyPayload {
  readonly orderId: string;
  readonly recipient: string;
}

interface TimeoutPayload {
  readonly orderId: string;
}

async function runExperiment1AsyncDecouple(): Promise<void> {
  console.log("=== [实验 1] 异步解耦：主请求秒回 Job ID ===");
  const queue = new MiniBullQueue<NotifyPayload>("notify");
  const job = queue.add("send-approval-email", { orderId: "ord_101", recipient: "alice@company.local" });
  console.log(`主请求立即返回: jobId=${job.id}, 待消费数量=${queue.pendingCount}（未等待发邮件！）\n`);
}

async function runExperiment2ExponentialBackoff(): Promise<void> {
  console.log("=== [实验 2] 指数退避重试：下游超时 2 次，第 3 次自动成功 ===");
  const queue = new MiniBullQueue<NotifyPayload>("email");
  queue.add(
    "send-approval-email",
    { orderId: "ord_102", recipient: "bob@company.local" },
    { attempts: 3, backoff: { type: "exponential", delayMs: 1_000 } },
  );

  let callCount = 0;
  const flakyEmailSender = async (): Promise<void> => {
    callCount += 1;
    if (callCount <= 2) {
      throw new Error("SMTP 下游网关超时");
    }
  };

  await queue.processReady(flakyEmailSender); // t=0ms：第 1 次失败，退避 1000ms
  queue.advanceTime(1_000);
  await queue.processReady(flakyEmailSender); // t=1000ms：第 2 次失败，退避 2000ms
  queue.advanceTime(2_000);
  await queue.processReady(flakyEmailSender); // t=3000ms：第 3 次成功

  for (const line of queue.logs) {
    console.log(line);
  }
  console.log(`结果 -> completed=${queue.completed.length}, dlq=${queue.dlq.length}\n`);
}

async function runExperiment3DeadLetterQueue(): Promise<void> {
  console.log("=== [实验 3] 死信队列（DLQ）：永久失败耗尽 3 次后落入 DLQ ===");
  const queue = new MiniBullQueue<NotifyPayload>("webhook");
  queue.add(
    "push-erp-webhook",
    { orderId: "ord_103", recipient: "invalid-url" },
    { attempts: 3, backoff: { type: "exponential", delayMs: 500 } },
  );

  const alwaysFail = async (): Promise<void> => {
    throw new Error("目标接口返回 400 参数永久非法");
  };

  await queue.processReady(alwaysFail); // t=0ms
  queue.advanceTime(500);
  await queue.processReady(alwaysFail); // t=500ms
  queue.advanceTime(1_000);
  await queue.processReady(alwaysFail); // t=1500ms

  for (const line of queue.logs) {
    console.log(line);
  }
  console.log(`DLQ 保留现场 -> ${JSON.stringify(queue.dlq[0])}\n`);
}

async function runExperiment4DelayedAndIdempotent(): Promise<void> {
  console.log("=== [实验 4] 延迟任务 + 消费端幂等：已审批订单自动跳过超时取消 ===");
  const orderStatus = new Map<string, "PENDING_APPROVAL" | "APPROVED" | "CANCELLED">([
    ["ord_201", "PENDING_APPROVAL"],
    ["ord_202", "PENDING_APPROVAL"],
  ]);
  const queue = new MiniBullQueue<TimeoutPayload>("order-timeout");

  queue.add("timeout-cancel", { orderId: "ord_201" }, { delayMs: 30_000 });
  queue.add("timeout-cancel", { orderId: "ord_202" }, { delayMs: 30_000 });

  // 在 10 秒时，经理提前审批通过了 ord_202
  queue.advanceTime(10_000);
  orderStatus.set("ord_202", "APPROVED");

  // 时间推进到 30 秒，延迟任务统一到期执行
  queue.advanceTime(20_000);
  await queue.processReady(async (job) => {
    const status = orderStatus.get(job.data.orderId);
    // 幂等守卫：只有仍处于 PENDING_APPROVAL 的订单才允许被超时取消
    if (status !== "PENDING_APPROVAL") {
      console.log(`幂等跳过: ${job.data.orderId} 当前已是 ${status}，不会误取消`);
      return;
    }
    orderStatus.set(job.data.orderId, "CANCELLED");
    console.log(`超时关单: ${job.data.orderId} -> CANCELLED`);
  });

  console.log(`最终状态 -> ord_201=${orderStatus.get("ord_201")}, ord_202=${orderStatus.get("ord_202")}`);
}

async function main(): Promise<void> {
  await runExperiment1AsyncDecouple();
  await runExperiment2ExponentialBackoff();
  await runExperiment3DeadLetterQueue();
  await runExperiment4DelayedAndIdempotent();
}

void main();
