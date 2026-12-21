import { describe, expect, it } from "vitest";
import { getAllowedActions, transitionTaskState } from "./index.js";

describe("L33-D02 强类型表驱动有限状态机（FSM）", () => {
  it("应按转移表完成 6 态完整流转并精确派生可用动作", () => {
    expect(getAllowedActions("todo")).toEqual(["START_WORK", "ARCHIVE"]);
    const s1 = transitionTaskState("todo", "START_WORK");
    expect(s1).toEqual({ ok: true, from: "todo", action: "START_WORK", to: "in_progress" });

    const s2 = transitionTaskState("in_progress", "SUBMIT_REVIEW");
    expect(s2).toEqual({ ok: true, from: "in_progress", action: "SUBMIT_REVIEW", to: "in_review" });

    const s3 = transitionTaskState("in_review", "COMPLETE");
    expect(s3).toEqual({ ok: true, from: "in_review", action: "COMPLETE", to: "done" });

    const s4 = transitionTaskState("done", "ARCHIVE");
    expect(s4).toEqual({ ok: true, from: "done", action: "ARCHIVE", to: "archived" });
    expect(getAllowedActions("archived")).toEqual([]);
  });

  it("应拦截非法状态跳转与终态 archived 的复活尝试", () => {
    const illegal = transitionTaskState("todo", "COMPLETE");
    expect(illegal.ok).toBe(false);
    if (!illegal.ok) {
      expect(illegal.errorCode).toBe("ILLEGAL_TRANSITION");
      expect(illegal.allowedActions).toEqual(["START_WORK", "ARCHIVE"]);
    }

    const terminal = transitionTaskState("archived", "REOPEN");
    expect(terminal.ok).toBe(false);
    if (!terminal.ok) {
      expect(terminal.errorCode).toBe("ILLEGAL_TRANSITION");
      expect(terminal.allowedActions).toEqual([]);
    }
  });

  it("BLOCK 动作缺少非空阻塞原因时应被守卫条件拒绝", () => {
    const rejected = transitionTaskState("in_progress", "BLOCK", { reason: " " });
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.errorCode).toBe("GUARD_REJECTED");
    }

    const accepted = transitionTaskState("in_progress", "BLOCK", { reason: "等待安全评审" });
    expect(accepted).toEqual({ ok: true, from: "in_progress", action: "BLOCK", to: "blocked" });
  });
});
