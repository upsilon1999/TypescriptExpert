import { describe, expect, it } from "vitest";
import { MiniBullQueue } from "./queue-lab.js";

describe("L29-D02 BullMQ 指数退避重试、DLQ 与延迟任务幂等", () => {
  it("应在下游连续超时 2 次后通过指数退避在第 3 次自动成功", async () => {
    const queue = new MiniBullQueue<{ readonly orderId: string }>("email");
    queue.add(
      "send-email",
      { orderId: "ord_1" },
      { attempts: 3, backoff: { type: "exponential", delayMs: 1_000 } },
    );

    let count = 0;
    const handler = async (): Promise<void> => {
      count += 1;
      if (count < 3) {
        throw new Error("timeout");
      }
    };

    await queue.processReady(handler);
    expect(queue.completed).toHaveLength(0);
    expect(queue.pendingCount).toBe(1);

    // 退避不足 1000ms 时不会提前重试
    queue.advanceTime(999);
    expect(await queue.processReady(handler)).toBe(0);

    queue.advanceTime(1);
    await queue.processReady(handler);
    expect(queue.completed).toHaveLength(0);

    // 第 2 次失败后应退避 2000ms
    queue.advanceTime(2_000);
    await queue.processReady(handler);
    expect(queue.completed).toHaveLength(1);
    expect(queue.completed[0]?.attemptsMade).toBe(3);
    expect(queue.dlq).toHaveLength(0);
  });

  it("应在重试次数耗尽后将永久失败任务移入 DLQ 死信队列", async () => {
    const queue = new MiniBullQueue<{ readonly orderId: string }>("webhook");
    queue.add(
      "push",
      { orderId: "ord_bad" },
      { attempts: 2, backoff: { type: "exponential", delayMs: 200 } },
    );

    const alwaysFail = async (): Promise<void> => {
      throw new Error("400 bad payload");
    };

    await queue.processReady(alwaysFail);
    queue.advanceTime(200);
    await queue.processReady(alwaysFail);

    expect(queue.pendingCount).toBe(0);
    expect(queue.completed).toHaveLength(0);
    expect(queue.dlq).toHaveLength(1);
    expect(queue.dlq[0]?.attemptsMade).toBe(2);
    expect(queue.dlq[0]?.failedReason).toContain("400 bad payload");
  });

  it("延迟超时任务应仅取消仍为 PENDING_APPROVAL 的订单并幂等跳过已审批订单", async () => {
    const statuses = new Map<string, "PENDING_APPROVAL" | "APPROVED" | "CANCELLED">([
      ["ord_pending", "PENDING_APPROVAL"],
      ["ord_done", "APPROVED"],
    ]);
    const queue = new MiniBullQueue<{ readonly orderId: string }>("timeout");
    queue.add("cancel", { orderId: "ord_pending" }, { delayMs: 5_000 });
    queue.add("cancel", { orderId: "ord_done" }, { delayMs: 5_000 });

    queue.advanceTime(4_999);
    expect(await queue.processReady(async () => {})).toBe(0);

    queue.advanceTime(1);
    await queue.processReady(async (job) => {
      if (statuses.get(job.data.orderId) !== "PENDING_APPROVAL") {
        return;
      }
      statuses.set(job.data.orderId, "CANCELLED");
    });

    expect(statuses.get("ord_pending")).toBe("CANCELLED");
    expect(statuses.get("ord_done")).toBe("APPROVED");
  });
});
