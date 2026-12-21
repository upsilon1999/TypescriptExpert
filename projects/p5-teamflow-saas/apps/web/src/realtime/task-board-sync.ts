import {
  formatLocalizedProblem,
  parseSseTaskEvents,
  TEAMFLOW_ERROR_CODES,
  type ProblemDetails,
  type SupportedLocale,
  type TaskDto,
  type TaskRealtimeEvent,
} from "@ts-expert/p5-shared-contracts";

export interface ConflictResolutionBanner {
  readonly isVersionConflict: boolean;
  readonly message: string;
  readonly recommendedAction: "REFRESH_AND_RETRY" | "INSPECT_ERROR";
}

/**
 * 看板单条实时事件的幂等合并器（纯函数）：
 * - 若本地已存在相同工单且 incoming.task.version <= local.version，直接忽略（防止乱序/重复事件回退看板状态）
 * - 否则用更新版本替换并保持不可变集合语义
 */
export function applyRealtimeTaskEvent(
  currentTasks: readonly TaskDto[],
  event: TaskRealtimeEvent,
): readonly TaskDto[] {
  const index = currentTasks.findIndex((item) => item.id === event.task.id);
  if (index === -1) {
    return [...currentTasks, event.task];
  }
  const existing = currentTasks[index]!;
  if (event.task.version <= existing.version) {
    return currentTasks;
  }
  const next = [...currentTasks];
  next[index] = event.task;
  return next;
}

/**
 * 计算 SSE 指数退避重连等待毫秒数（1s -> 2s -> 4s -> ...，封顶 maxDelayMs）
 */
export function computeReconnectDelayMs(
  attempt: number,
  baseDelayMs = 1000,
  maxDelayMs = 30_000,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(baseDelayMs * 2 ** safeAttempt, maxDelayMs);
}

/**
 * 将后端返回的 409 VERSION_CONFLICT 转化为面向终端用户的冲突解决引导横幅
 */
export function buildConflictResolutionBanner(
  problem: ProblemDetails,
  locale: SupportedLocale = "zh-CN",
): ConflictResolutionBanner {
  const isVersionConflict = problem.code === TEAMFLOW_ERROR_CODES.VERSION_CONFLICT;
  return {
    isVersionConflict,
    message: formatLocalizedProblem(problem, locale),
    recommendedAction: isVersionConflict ? "REFRESH_AND_RETRY" : "INSPECT_ERROR",
  };
}

/**
 * 前端看板 SSE 增量同步状态机（零 DOM/浏览器全局依赖，便于单测与 React 接入）：
 * - 自动解析 text/event-stream 协议帧并跟踪 lastEventId
 * - 断线重连时自动输出应携带的 Last-Event-ID 请求头与退避等待时长
 */
export class TaskBoardRealtimeSync {
  private tasks: readonly TaskDto[];
  private lastEventId: string | undefined;
  private reconnectAttempts = 0;

  public constructor(initialTasks: readonly TaskDto[] = []) {
    this.tasks = [...initialTasks];
  }

  public getTasks(): readonly TaskDto[] {
    return this.tasks;
  }

  public getLastEventId(): string | undefined {
    return this.lastEventId;
  }

  /** 消费一段原始 SSE 协议文本流并更新看板状态，返回实际处理的新事件条数 */
  public ingestSseChunk(rawStream: string): number {
    const events = parseSseTaskEvents(rawStream);
    for (const parsed of events) {
      this.tasks = applyRealtimeTaskEvent(this.tasks, parsed.data);
      this.lastEventId = parsed.id;
    }
    if (events.length > 0) {
      this.reconnectAttempts = 0;
    }
    return events.length;
  }

  /** 连接意外中断时生成下一次重连计划（含 Last-Event-ID 与指数退避延迟） */
  public planNextReconnect(): {
    readonly delayMs: number;
    readonly headers: Readonly<Record<string, string>>;
  } {
    const delayMs = computeReconnectDelayMs(this.reconnectAttempts);
    this.reconnectAttempts += 1;
    return {
      delayMs,
      headers: this.lastEventId !== undefined ? { "Last-Event-ID": this.lastEventId } : {},
    };
  }
}
