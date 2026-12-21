import { describe, expect, it } from "vitest";
import {
  formatSseEventFrame,
  formatSseHeartbeat,
  TEAMFLOW_ERROR_CODES,
  type TaskDto,
} from "@ts-expert/p5-shared-contracts";
import {
  buildConflictResolutionBanner,
  computeReconnectDelayMs,
  TaskBoardRealtimeSync,
} from "./task-board-sync.js";

function makeTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: "TF-0001",
    workspaceSlug: "acme-eng",
    title: "实时看板同步",
    status: "todo",
    priority: "high",
    assigneeName: "Alice",
    blockedReason: null,
    completedAt: null,
    version: 1,
    createdAt: "2026-12-21T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    ...overrides,
  };
}

describe("@ts-expert/p5-web TaskBoardRealtimeSync (SSE 与乐观锁冲突提示)", () => {
  it("应解析 SSE 事件帧、按版本幂等更新看板，并忽略乱序到达的旧版本事件", () => {
    const sync = new TaskBoardRealtimeSync();
    const frame1 = formatSseEventFrame({
      eventId: "1",
      eventType: "task.created",
      workspaceSlug: "acme-eng",
      task: makeTask({ status: "todo", version: 1 }),
      occurredAt: "2026-12-21T10:00:00.000Z",
    });
    const frame2 = formatSseEventFrame({
      eventId: "2",
      eventType: "task.transitioned",
      workspaceSlug: "acme-eng",
      task: makeTask({ status: "in_progress", version: 2 }),
      occurredAt: "2026-12-21T10:01:00.000Z",
    });

    expect(sync.ingestSseChunk(`${formatSseHeartbeat()}${frame1}${frame2}`)).toBe(2);
    expect(sync.getLastEventId()).toBe("2");
    expect(sync.getTasks()[0]?.status).toBe("in_progress");
    expect(sync.getTasks()[0]?.version).toBe(2);

    // 故意重放一条旧版本 v1 事件，验证不会把本地 v2 回退成 v1
    const staleFrame = formatSseEventFrame({
      eventId: "3",
      eventType: "task.created",
      workspaceSlug: "acme-eng",
      task: makeTask({ status: "todo", version: 1 }),
      occurredAt: "2026-12-21T10:00:00.000Z",
    });
    sync.ingestSseChunk(staleFrame);
    expect(sync.getTasks()[0]?.version).toBe(2);
    expect(sync.getTasks()[0]?.status).toBe("in_progress");
  });

  it("断线重连计划应自动附带 Last-Event-ID 并按指数退避封顶 30 秒", () => {
    const sync = new TaskBoardRealtimeSync();
    sync.ingestSseChunk(
      formatSseEventFrame({
        eventId: "7",
        eventType: "task.created",
        workspaceSlug: "acme-eng",
        task: makeTask(),
        occurredAt: "2026-12-21T10:00:00.000Z",
      }),
    );

    const first = sync.planNextReconnect();
    const second = sync.planNextReconnect();
    expect(first.delayMs).toBe(1000);
    expect(first.headers).toEqual({ "Last-Event-ID": "7" });
    expect(second.delayMs).toBe(2000);
    expect(computeReconnectDelayMs(10)).toBe(30_000);
  });

  it("面对 409 VERSION_CONFLICT 应生成刷新重试冲突引导横幅", () => {
    const banner = buildConflictResolutionBanner(
      {
        type: "https://teamflow.example.com/errors/version-conflict",
        title: "版本冲突",
        status: 409,
        detail: "expected v1 got v2",
        code: TEAMFLOW_ERROR_CODES.VERSION_CONFLICT,
      },
      "zh-CN",
    );
    expect(banner.isVersionConflict).toBe(true);
    expect(banner.recommendedAction).toBe("REFRESH_AND_RETRY");
    expect(banner.message).toContain("同事更新");
  });
});
