import { fileURLToPath } from "node:url";

export interface BoardEventPayload {
  readonly taskId: string;
  readonly workspaceSlug: string;
  readonly status: "todo" | "in_progress" | "done";
  readonly version: number;
}

export interface ParsedSseEvent {
  readonly id: string;
  readonly event: string;
  readonly data: BoardEventPayload;
}

/** 将结构化业务事件编码为标准 HTTP text/event-stream 协议帧（必须以 \n\n 结尾） */
export function formatSseFrame(id: string, event: string, data: BoardEventPayload, retryMs?: number): string {
  const lines = [`id: ${id}`, `event: ${event}`, `data: ${JSON.stringify(data)}`];
  if (retryMs !== undefined) lines.push(`retry: ${retryMs}`);
  return `${lines.join("\n")}\n\n`;
}

/** 心跳保活注释帧：冒号开头，浏览器 EventSource 自动忽略但可防止代理网关断开空闲连接 */
export function formatSseHeartbeat(): string {
  return ": keep-alive\n\n";
}

/** 解析原始 SSE 文本流，忽略注释行并提取完整事件帧 */
export function parseSseFrames(rawStream: string): readonly ParsedSseEvent[] {
  const blocks = rawStream.split("\n\n").filter((block) => block.trim().length > 0);
  const events: ParsedSseEvent[] = [];
  for (const block of blocks) {
    let id = "";
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("id:")) id = line.slice(3).trim();
      else if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (id.length > 0 && dataLines.length > 0) {
      events.push({ id, event, data: JSON.parse(dataLines.join("\n")) as BoardEventPayload });
    }
  }
  return events;
}

interface StoredEvent {
  readonly seq: number;
  readonly id: string;
  readonly workspaceSlug: string;
  readonly frame: string;
}

interface Subscriber {
  readonly workspaceSlug: string;
  readonly onFrame: (frame: string) => void;
}

export class TenantSseBroker {
  private seq = 0;
  private readonly history: StoredEvent[] = [];
  private readonly subscribers = new Set<Subscriber>();

  public constructor(private readonly maxHistorySize = 50) {}

  /** 发布事件：严格按 workspaceSlug 广播，绝不跨租户串台 */
  public publish(eventName: string, payload: BoardEventPayload): string {
    this.seq += 1;
    const id = String(this.seq);
    const frame = formatSseFrame(id, eventName, payload, 3000);
    this.history.push({ seq: this.seq, id, workspaceSlug: payload.workspaceSlug, frame });
    if (this.history.length > this.maxHistorySize) this.history.shift();

    for (const sub of this.subscribers) {
      if (sub.workspaceSlug !== payload.workspaceSlug) continue;
      sub.onFrame(frame);
    }
    return frame;
  }

  /** 建立订阅：若携带 Last-Event-ID，先按租户补发断线期间遗漏的历史帧 */
  public subscribe(workspaceSlug: string, onFrame: (frame: string) => void, lastEventId?: string): () => void {
    const parsedLastSeq = lastEventId !== undefined ? Number(lastEventId) : 0;
    if (Number.isInteger(parsedLastSeq) && parsedLastSeq > 0) {
      for (const item of this.history) {
        if (item.workspaceSlug === workspaceSlug && item.seq > parsedLastSeq) {
          onFrame(item.frame);
        }
      }
    }
    const sub: Subscriber = { workspaceSlug, onFrame };
    this.subscribers.add(sub);
    return () => {
      this.subscribers.delete(sub);
    };
  }
}

/** 前端看板版本幂等合并：忽略 version <= 本地版本的旧/重复事件 */
export function applyBoardEvent(
  board: ReadonlyMap<string, BoardEventPayload>,
  incoming: BoardEventPayload,
): Map<string, BoardEventPayload> {
  const next = new Map(board);
  const existing = next.get(incoming.taskId);
  if (existing !== undefined && incoming.version <= existing.version) return next;
  next.set(incoming.taskId, incoming);
  return next;
}

export function runDemo(): void {
  const broker = new TenantSseBroker();
  const acmeChunks: string[] = [];
  const betaChunks: string[] = [];

  console.log("=== 实验 1：标准 SSE 协议帧与多租户零串台广播 ===");
  const unsubAcme = broker.subscribe("acme-eng", (frame) => acmeChunks.push(frame));
  broker.subscribe("beta-labs", (frame) => betaChunks.push(frame));

  broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "todo", version: 1 });
  const acmeFirst = parseSseFrames(acmeChunks.join("") + formatSseHeartbeat());
  console.log(`[Acme 收到事件数] ${acmeFirst.length}, 最新ID=${acmeFirst[0]?.id}, 状态=${acmeFirst[0]?.data.status}`);
  console.log(`[Beta 收到事件数] ${parseSseFrames(betaChunks.join("")).length}（多租户严格隔离）`);

  console.log("\n=== 实验 2：客户端断线 2 条事件后携带 Last-Event-ID 重连自动补发 ===");
  unsubAcme();
  const lastSeenId = acmeFirst[acmeFirst.length - 1]?.id ?? "0";
  broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "in_progress", version: 2 });
  broker.publish("task.updated", { taskId: "TF-0001", workspaceSlug: "acme-eng", status: "done", version: 3 });

  const replayedChunks: string[] = [];
  broker.subscribe("acme-eng", (frame) => replayedChunks.push(frame), lastSeenId);
  const replayed = parseSseFrames(replayedChunks.join(""));
  console.log(`[携带 Last-Event-ID=${lastSeenId} 重连] 补发事件数=${replayed.length}, 最终版本=v${replayed[replayed.length - 1]?.data.version}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDemo();
}
