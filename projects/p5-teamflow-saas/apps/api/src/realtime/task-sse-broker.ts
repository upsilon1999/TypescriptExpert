import {
  formatSseEventFrame,
  formatSseHeartbeat,
  TaskRealtimeEventSchema,
  type TaskDto,
  type TaskRealtimeEvent,
  type TaskRealtimeEventType,
} from "@ts-expert/p5-shared-contracts";

interface StoredSseEntry {
  readonly seq: number;
  readonly event: TaskRealtimeEvent;
  readonly frame: string;
}

interface WorkspaceSubscriber {
  readonly workspaceSlug: string;
  readonly onFrame: (frame: string) => void;
}

/**
 * 多租户严格隔离的 SSE 实时事件代理（单机内存实现，生产多实例可对接 Redis Streams / PubSub）：
 * 1. 按 workspaceSlug 独立维护环形事件缓冲区，绝不跨租户泄露历史或实时事件
 * 2. 每条事件分配单调递增数字 ID，支持客户端断线后凭 Last-Event-ID 精准补发
 */
export class TaskSseBroker {
  private readonly workspaceSeq = new Map<string, number>();
  private readonly workspaceHistory = new Map<string, StoredSseEntry[]>();
  private readonly subscribers = new Set<WorkspaceSubscriber>();

  public constructor(private readonly maxHistoryPerWorkspace = 100) {}

  public publish(
    eventType: TaskRealtimeEventType,
    task: TaskDto,
    occurredAt = new Date().toISOString(),
  ): TaskRealtimeEvent {
    const nextSeq = (this.workspaceSeq.get(task.workspaceSlug) ?? 0) + 1;
    this.workspaceSeq.set(task.workspaceSlug, nextSeq);

    const event = TaskRealtimeEventSchema.parse({
      eventId: String(nextSeq),
      eventType,
      workspaceSlug: task.workspaceSlug,
      task,
      occurredAt,
    });
    const frame = formatSseEventFrame(event);

    const history = this.workspaceHistory.get(task.workspaceSlug) ?? [];
    history.push({ seq: nextSeq, event, frame });
    if (history.length > this.maxHistoryPerWorkspace) {
      history.shift();
    }
    this.workspaceHistory.set(task.workspaceSlug, history);

    for (const subscriber of this.subscribers) {
      if (subscriber.workspaceSlug !== task.workspaceSlug) continue;
      subscriber.onFrame(frame);
    }

    return event;
  }

  /**
   * 订阅指定工作区的实时 SSE 帧；若提供合法 Last-Event-ID，先按序补发遗漏帧再接收实时推送
   */
  public subscribe(
    workspaceSlug: string,
    onFrame: (frame: string) => void,
    lastEventId?: string,
  ): () => void {
    const missedFrames = this.collectMissedFrames(workspaceSlug, lastEventId);
    for (const frame of missedFrames) {
      onFrame(frame);
    }

    const subscriber: WorkspaceSubscriber = { workspaceSlug, onFrame };
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  /** 为同步 HTTP 路由生成包含补发帧与心跳的 SSE 协议文本快照 */
  public buildReconnectStream(workspaceSlug: string, lastEventId?: string): string {
    const missedFrames = this.collectMissedFrames(workspaceSlug, lastEventId);
    return `${formatSseHeartbeat()}${missedFrames.join("")}`;
  }

  private collectMissedFrames(workspaceSlug: string, lastEventId?: string): readonly string[] {
    const history = this.workspaceHistory.get(workspaceSlug);
    if (history === undefined || history.length === 0) return [];

    const parsedLastSeq = lastEventId !== undefined ? Number(lastEventId.trim()) : 0;
    const afterSeq = Number.isInteger(parsedLastSeq) && parsedLastSeq > 0 ? parsedLastSeq : 0;
    return history.filter((entry) => entry.seq > afterSeq).map((entry) => entry.frame);
  }
}
