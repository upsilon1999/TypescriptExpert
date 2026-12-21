import { z } from "zod";
import { TaskDtoSchema, WorkspaceSlugSchema } from "./task-contract.js";

export const TaskRealtimeEventTypeSchema = z.enum(["task.created", "task.transitioned"]);

export const TaskRealtimeEventSchema = z.object({
  eventId: z.string().min(1),
  eventType: TaskRealtimeEventTypeSchema,
  workspaceSlug: WorkspaceSlugSchema,
  task: TaskDtoSchema,
  occurredAt: z.string().datetime(),
});

export type TaskRealtimeEventType = z.infer<typeof TaskRealtimeEventTypeSchema>;
export type TaskRealtimeEvent = z.infer<typeof TaskRealtimeEventSchema>;

export interface ParsedSseTaskEvent {
  readonly id: string;
  readonly event: TaskRealtimeEventType;
  readonly retryMs?: number;
  readonly data: TaskRealtimeEvent;
}

/** 编码单条标准 text/event-stream 事件帧（纯函数，零 node:* 依赖） */
export function formatSseEventFrame(
  event: TaskRealtimeEvent,
  retryMs = 3000,
): string {
  const lines = [
    `id: ${event.eventId}`,
    `event: ${event.eventType}`,
    `data: ${JSON.stringify(event)}`,
    `retry: ${retryMs}`,
  ];
  return `${lines.join("\n")}\n\n`;
}

/** 编码 SSE 心跳保活注释帧（浏览器原生忽略，用于防止代理层超时断连） */
export function formatSseHeartbeat(): string {
  return ": keep-alive\n\n";
}

/** 解析原始 text/event-stream 文本流，忽略注释行并用 Zod 校验每条业务事件 */
export function parseSseTaskEvents(rawStream: string): readonly ParsedSseTaskEvent[] {
  const normalized = rawStream.replaceAll("\r\n", "\n");
  const blocks = normalized.split("\n\n").filter((block) => block.trim().length > 0);
  const parsedEvents: ParsedSseTaskEvent[] = [];

  for (const block of blocks) {
    let id = "";
    let eventName = "";
    let retryMs: number | undefined;
    const dataLines: string[] = [];

    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("id:")) id = line.slice(3).trim();
      else if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("retry:")) {
        const value = Number(line.slice(6).trim());
        if (Number.isInteger(value) && value >= 0) retryMs = value;
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (id.length === 0 || dataLines.length === 0) continue;
    const eventTypeParsed = TaskRealtimeEventTypeSchema.safeParse(eventName);
    if (!eventTypeParsed.success) continue;

    const payload = TaskRealtimeEventSchema.parse(JSON.parse(dataLines.join("\n")));
    parsedEvents.push({
      id,
      event: eventTypeParsed.data,
      ...(retryMs !== undefined ? { retryMs } : {}),
      data: payload,
    });
  }

  return parsedEvents;
}
