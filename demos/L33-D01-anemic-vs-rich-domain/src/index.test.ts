import { describe, expect, it } from "vitest";
import { DomainInvariantError, NonEmptyReason, RichTaskEntity } from "./index.js";

describe("L33-D01 贫血模型 vs 充血领域实体与不变量守护", () => {
  it("应通过受控业务方法维护版本、阻塞原因与完工时间不变量", () => {
    const task = new RichTaskEntity("TF-2001", "重构工单状态机");
    task.startWork();
    task.block("等待 DBA 审批索引");
    expect(task.toSnapshot()).toEqual({
      id: "TF-2001",
      title: "重构工单状态机",
      status: "blocked",
      blockedReason: "等待 DBA 审批索引",
      completedAt: null,
      version: 3,
    });

    task.unblock();
    task.complete("2026-12-21T12:00:00.000Z");
    expect(task.toSnapshot()).toEqual({
      id: "TF-2001",
      title: "重构工单状态机",
      status: "done",
      blockedReason: null,
      completedAt: "2026-12-21T12:00:00.000Z",
      version: 5,
    });
  });

  it("传入纯空格阻塞原因时应抛出 DomainInvariantError 且不污染实体状态", () => {
    const task = new RichTaskEntity("TF-2002", "修复缓存雪崩");
    task.startWork();
    expect(() => task.block("   ")).toThrow(DomainInvariantError);
    expect(() => NonEmptyReason.create("a")).toThrow("至少需要 2 个非空字符");
    expect(task.toSnapshot().status).toBe("in_progress");
    expect(task.toSnapshot().version).toBe(2);
  });

  it("禁止待办状态跳过开发直接标记完成", () => {
    const task = new RichTaskEntity("TF-2003", "编写审计单测");
    expect(() => task.complete("2026-12-21T12:00:00.000Z")).toThrow(DomainInvariantError);
    expect(task.status).toBe("todo");
  });
});
