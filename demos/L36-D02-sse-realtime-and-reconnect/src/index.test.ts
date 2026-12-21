import { describe, expect, it } from "vitest";
import { applyBoardEvent, formatSseHeartbeat, parseSseFrames, TenantSseBroker } from "./index.js";

describe("L36-D02 SSE 协议帧、多租户隔离与 Last-Event-ID 断线补发", () => {
  it("正确编解码标准 text/event-stream 帧并忽略心跳注释", () => {
    const broker = new TenantSseBroker();
    const raw =
      formatSseHeartbeat() +
      broker.publish("task.updated", {
        taskId: "TF-0001",
        workspaceSlug: "acme-eng",
        status: "in_progress",
        version: 2,
      });

    const parsed = parseSseFrames(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.id).toBe("1");
    expect(parsed[0]?.event).toBe("task.updated");
    expect(parsed[0]?.data.version).toBe(2);
  });

  it("多租户 SSE 广播严格隔离，beta-labs 绝不会收到 acme-eng 的事件", () => {
    const broker = new TenantSseBroker();
    const acmeFrames: string[] = [];
    const betaFrames: string[] = [];

    broker.subscribe("acme-eng", (f) => acmeFrames.push(f));
    broker.subscribe("beta-labs", (f) => betaFrames.push(f));

    broker.publish("task.updated", {
      taskId: "TF-0001",
      workspaceSlug: "acme-eng",
      status: "done",
      version: 2,
    });

    expect(parseSseFrames(acmeFrames.join(""))).toHaveLength(1);
    expect(parseSseFrames(betaFrames.join(""))).toHaveLength(0);
  });

  it("断线重连携带 Last-Event-ID 按序补发遗漏事件，且前端版本合并免疫乱序回退", () => {
    const broker = new TenantSseBroker();
    broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "todo", version: 1 });
    broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "in_progress", version: 2 });
    broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "done", version: 3 });

    const caughtUp: string[] = [];
    broker.subscribe("acme-eng", (f) => caughtUp.push(f), "1");
    const events = parseSseFrames(caughtUp.join(""));

    expect(events.map((e) => e.id)).toEqual(["2", "3"]);

    let board = new Map<string, { readonly taskId: string; readonly workspaceSlug: string; readonly status: "todo" | "in_progress" | "done"; readonly version: number }>();
    for (const ev of events) {
      board = applyBoardEvent(board, ev.data);
    }
    // 故意投递一条迟到的旧版本 v1，验证不会回退版本
    board = applyBoardEvent(board, { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "todo", version: 1 });
    expect(board.get("TF-0001")?.version).toBe(3);
    expect(board.get("TF-0001")?.status).toBe("done");
  });
});
