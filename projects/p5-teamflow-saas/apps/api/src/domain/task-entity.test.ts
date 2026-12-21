import { describe, expect, it } from "vitest";
import { TEAMFLOW_ERROR_CODES } from "@ts-expert/p5-shared-contracts";
import { TaskDomainError } from "./task-domain-error.js";
import { TaskEntity } from "./task-entity.js";

function createSampleTask(): TaskEntity {
  return TaskEntity.create(
    "TF-0001",
    {
      workspaceSlug: "acme-eng",
      title: "落地强类型工单状态机",
      priority: "high",
      assigneeName: "lin-wei",
    },
    "2026-12-21T08:00:00.000Z",
  );
}

describe("@ts-expert/p5-api TaskEntity 领域实体与有限状态机", () => {
  it("应完成 6 态完整流转并自动维护 blockedReason、completedAt、version 与领域事件", () => {
    const task = createSampleTask();

    task.transition({ action: "START_WORK" }, "2026-12-21T09:00:00.000Z");
    task.transition({ action: "BLOCK", reason: "  等待上游 OpenAPI 定稿  " }, "2026-12-21T09:30:00.000Z");
    expect(task.toDto().status).toBe("blocked");
    expect(task.toDto().blockedReason).toBe("等待上游 OpenAPI 定稿");
    expect(task.version).toBe(3);

    task.transition({ action: "UNBLOCK" }, "2026-12-21T10:00:00.000Z");
    expect(task.toDto().blockedReason).toBeNull();

    task.transition({ action: "SUBMIT_REVIEW" }, "2026-12-21T11:00:00.000Z");
    task.transition({ action: "REQUEST_CHANGES", actorName: "tech-lead" }, "2026-12-21T11:30:00.000Z");
    task.transition({ action: "SUBMIT_REVIEW" }, "2026-12-21T12:00:00.000Z");
    task.transition({ action: "COMPLETE", actorName: "tech-lead" }, "2026-12-21T13:00:00.000Z");
    expect(task.toDto().completedAt).toBe("2026-12-21T13:00:00.000Z");

    task.transition({ action: "REOPEN" }, "2026-12-21T14:00:00.000Z");
    expect(task.toDto().status).toBe("in_progress");
    expect(task.toDto().completedAt).toBeNull();

    task.transition({ action: "ARCHIVE" }, "2026-12-21T15:00:00.000Z");
    expect(task.toDto().status).toBe("archived");
    expect(task.getAllowedActions()).toEqual([]);

    const events = task.pullDomainEvents();
    expect(events).toHaveLength(9);
    expect(task.version).toBe(10);
    expect(events[1]?.reason).toBe("等待上游 OpenAPI 定稿");
    expect(events[8]?.toStatus).toBe("archived");
    expect(task.pullDomainEvents()).toHaveLength(0);
  });

  it("BLOCK 缺少非空阻塞原因时应抛出 422 不变量错误且保持原状态与版本不变", () => {
    const task = createSampleTask();
    task.transition({ action: "START_WORK" }, "2026-12-21T09:00:00.000Z");

    try {
      task.transition({ action: "BLOCK", reason: "   " }, "2026-12-21T09:05:00.000Z");
      expect.unreachable("应抛出 TaskDomainError");
    } catch (err) {
      expect(err).toBeInstanceOf(TaskDomainError);
      if (err instanceof TaskDomainError) {
        expect(err.code).toBe(TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION);
        expect(err.httpStatus).toBe(422);
      }
    }

    expect(task.status).toBe("in_progress");
    expect(task.version).toBe(2);
    expect(task.pullDomainEvents()).toHaveLength(1);
  });

  it("应拦截 todo 直接 COMPLETE 以及 archived 终态的任何操作（409 Conflict）", () => {
    const task = createSampleTask();

    expect(() => task.transition({ action: "COMPLETE" }, "2026-12-21T09:00:00.000Z")).toThrow(TaskDomainError);

    task.transition({ action: "ARCHIVE" }, "2026-12-21T09:10:00.000Z");
    try {
      task.transition({ action: "START_WORK" }, "2026-12-21T09:20:00.000Z");
      expect.unreachable("archived 终态不应允许复活");
    } catch (err) {
      expect(err).toBeInstanceOf(TaskDomainError);
      if (err instanceof TaskDomainError) {
        expect(err.code).toBe(TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION);
        expect(err.httpStatus).toBe(409);
      }
    }
  });
});
