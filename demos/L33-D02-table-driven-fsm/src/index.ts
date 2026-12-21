import path from "node:path";
import { fileURLToPath } from "node:url";

export type TaskState = "todo" | "in_progress" | "in_review" | "blocked" | "done" | "archived";
export type TaskAction =
  | "START_WORK" | "SUBMIT_REVIEW" | "REQUEST_CHANGES"
  | "BLOCK" | "UNBLOCK" | "COMPLETE" | "REOPEN" | "ARCHIVE";

/**
 * 强类型状态转移表：
 * 外层 Record<TaskState, ...> 强制编译器检查 6 个状态一行都不能漏！
 */
export const TRANSITION_TABLE: Readonly<
  Record<TaskState, Readonly<Partial<Record<TaskAction, TaskState>>>>
> = {
  todo: { START_WORK: "in_progress", ARCHIVE: "archived" },
  in_progress: { SUBMIT_REVIEW: "in_review", BLOCK: "blocked", ARCHIVE: "archived" },
  in_review: { COMPLETE: "done", REQUEST_CHANGES: "in_progress", BLOCK: "blocked" },
  blocked: { UNBLOCK: "in_progress", ARCHIVE: "archived" },
  done: { REOPEN: "in_progress", ARCHIVE: "archived" },
  archived: {}, // 终态：不允许任何出边
};

export interface TransitionContext {
  readonly reason?: string;
}

export type TransitionResult =
  | { readonly ok: true; readonly from: TaskState; readonly action: TaskAction; readonly to: TaskState }
  | {
      readonly ok: false;
      readonly errorCode: "ILLEGAL_TRANSITION" | "GUARD_REJECTED";
      readonly message: string;
      readonly allowedActions: readonly TaskAction[];
    };

/** 自动派生当前状态允许执行的动作清单（前端按钮与后端提示共用同一真相源） */
export function getAllowedActions(state: TaskState): readonly TaskAction[] {
  return Object.keys(TRANSITION_TABLE[state]) as TaskAction[];
}

/** O(1) 查表 + 守卫条件校验的纯函数状态机引擎 */
export function transitionTaskState(
  current: TaskState,
  action: TaskAction,
  context: TransitionContext = {},
): TransitionResult {
  const allowedActions = getAllowedActions(current);
  const nextState = TRANSITION_TABLE[current][action];

  if (nextState === undefined) {
    return {
      ok: false,
      errorCode: "ILLEGAL_TRANSITION",
      message: `状态 "${current}" 不允许执行动作 "${action}"（允许动作: ${allowedActions.join(", ") || "无/终态已锁定"}）`,
      allowedActions,
    };
  }

  if (action === "BLOCK" && (context.reason === undefined || context.reason.trim().length < 2)) {
    return {
      ok: false,
      errorCode: "GUARD_REJECTED",
      message: "执行 BLOCK 动作必须提供至少 2 个非空字符的阻塞原因",
      allowedActions,
    };
  }

  return { ok: true, from: current, action, to: nextState };
}

export function runDemo(): void {
  console.log("=== 实验 1：合法 6 态完整流转路径与自动派生可用动作 ===");
  let current: TaskState = "todo";
  const steps: ReadonlyArray<{ action: TaskAction; ctx?: TransitionContext }> = [
    { action: "START_WORK" },
    { action: "BLOCK", ctx: { reason: "等待上游接口文档" } },
    { action: "UNBLOCK" },
    { action: "SUBMIT_REVIEW" },
    { action: "COMPLETE" },
    { action: "ARCHIVE" },
  ];

  for (const step of steps) {
    const allowedBefore = getAllowedActions(current).join(", ");
    const res = transitionTaskState(current, step.action, step.ctx);
    if (!res.ok) {
      console.log(`流转失败: ${res.message}`);
      break;
    }
    console.log(`[${res.from}] (可执行: ${allowedBefore}) --${res.action}--> [${res.to}]`);
    current = res.to;
  }

  console.log("\n=== 实验 2：非法跳转、守卫拦截与终态锁定 ===");
  console.log("1) todo 直接 COMPLETE:", JSON.stringify(transitionTaskState("todo", "COMPLETE")));
  console.log("2) in_progress 漏填原因 BLOCK:", JSON.stringify(transitionTaskState("in_progress", "BLOCK")));
  console.log("3) archived 终态强行 REOPEN:", JSON.stringify(transitionTaskState("archived", "REOPEN")));
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) runDemo();
