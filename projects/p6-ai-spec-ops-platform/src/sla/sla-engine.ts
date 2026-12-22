import { z } from "zod";
import {
  TaskOpsError,
  type AuthenticatedActor,
  type OpsTaskRecord,
  type TenantSlug,
} from "../domain/task-ops.js";

export type SlaAlertLevel = "on_track" | "at_risk" | "breached" | "exempt";

export const SlaPolicyInputSchema = z
  .object({
    targetMinutes: z
      .number()
      .int("SLA 目标分钟数必须为整数")
      .min(5, "SLA 目标时长不能少于 5 分钟")
      .max(10080, "SLA 目标时长不能超过 7 天（10080 分钟）"),
    warningRatio: z
      .number()
      .finite("预警比例必须为有限数字")
      .min(0.1, "预警比例不能低于 0.1")
      .max(0.99, "预警比例必须小于 1（上限 0.99）"),
  })
  .strict();

export type SlaPolicy = z.infer<typeof SlaPolicyInputSchema>;

export interface TaskSlaEvaluation {
  readonly taskId: string;
  readonly tenantSlug: TenantSlug;
  readonly title: string;
  readonly status: OpsTaskRecord["status"];
  readonly elapsedMinutes: number;
  readonly targetMinutes: number;
  readonly remainingMinutes: number;
  readonly level: SlaAlertLevel;
}

export interface TenantSlaReport {
  readonly tenantSlug: TenantSlug;
  readonly policy: SlaPolicy;
  readonly counts: Readonly<Record<SlaAlertLevel, number>>;
  readonly items: readonly TaskSlaEvaluation[];
}

export interface SlaAlertAuditEntry {
  readonly tenantSlug: TenantSlug;
  readonly taskId: string;
  readonly level: "at_risk" | "breached";
  readonly recordedAtMs: number;
}

const DEFAULT_SLA_POLICY: SlaPolicy = {
  targetMinutes: 240,
  warningRatio: 0.75,
};

// 纯函数确定性评估：严格遵循 specs/sla-alert-engine.spec.md 规则 R1-R5
export function evaluateTaskSla(
  task: OpsTaskRecord,
  policy: SlaPolicy,
  nowMs: number,
): TaskSlaEvaluation {
  const elapsedMinutes = Math.max(0, Math.floor((nowMs - task.createdAtMs) / 60_000));

  if (task.status === "done" || task.status === "archived") {
    return {
      taskId: task.id,
      tenantSlug: task.tenantSlug,
      title: task.title,
      status: task.status,
      elapsedMinutes,
      targetMinutes: policy.targetMinutes,
      remainingMinutes: 0,
      level: "exempt",
    };
  }

  if (elapsedMinutes >= policy.targetMinutes) {
    return {
      taskId: task.id,
      tenantSlug: task.tenantSlug,
      title: task.title,
      status: task.status,
      elapsedMinutes,
      targetMinutes: policy.targetMinutes,
      remainingMinutes: 0,
      level: "breached",
    };
  }

  const remainingMinutes = policy.targetMinutes - elapsedMinutes;
  if (elapsedMinutes >= policy.targetMinutes * policy.warningRatio) {
    return {
      taskId: task.id,
      tenantSlug: task.tenantSlug,
      title: task.title,
      status: task.status,
      elapsedMinutes,
      targetMinutes: policy.targetMinutes,
      remainingMinutes,
      level: "at_risk",
    };
  }

  return {
    taskId: task.id,
    tenantSlug: task.tenantSlug,
    title: task.title,
    status: task.status,
    elapsedMinutes,
    targetMinutes: policy.targetMinutes,
    remainingMinutes,
    level: "on_track",
  };
}

export class SlaAlertEngine {
  private readonly policies = new Map<TenantSlug, SlaPolicy>();
  private readonly historyByTenant = new Map<TenantSlug, SlaAlertAuditEntry[]>();
  private readonly maxHistoryEntries: number;

  public constructor(maxHistoryEntries = 200) {
    if (!Number.isInteger(maxHistoryEntries) || maxHistoryEntries <= 0) {
      throw new Error("maxHistoryEntries 必须为正整数");
    }
    this.maxHistoryEntries = maxHistoryEntries;
  }

  public getPolicy(tenantSlug: TenantSlug): SlaPolicy {
    return this.policies.get(tenantSlug) ?? DEFAULT_SLA_POLICY;
  }

  public updatePolicy(actor: AuthenticatedActor, rawInput: unknown): SlaPolicy {
    if (actor.role !== "owner") {
      throw new TaskOpsError(403, "INSUFFICIENT_WORKSPACE_ROLE", "仅工作区 owner 有权修改 SLA 预警策略");
    }
    const parsed = SlaPolicyInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new TaskOpsError(400, "VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "SLA 策略参数非法");
    }
    this.policies.set(actor.tenantSlug, parsed.data);
    return parsed.data;
  }

  public evaluateTenantTasks(
    actor: AuthenticatedActor,
    tasks: readonly OpsTaskRecord[],
    nowMs = Date.now(),
  ): TenantSlaReport {
    const policy = this.getPolicy(actor.tenantSlug);
    const tenantTasks = tasks.filter((task) => task.tenantSlug === actor.tenantSlug);
    const items = tenantTasks.map((task) => evaluateTaskSla(task, policy, nowMs));

    const counts: Record<SlaAlertLevel, number> = {
      on_track: 0,
      at_risk: 0,
      breached: 0,
      exempt: 0,
    };

    for (const item of items) {
      counts[item.level] += 1;
      if (item.level === "at_risk" || item.level === "breached") {
        this.appendHistory(actor.tenantSlug, {
          tenantSlug: actor.tenantSlug,
          taskId: item.taskId,
          level: item.level,
          recordedAtMs: nowMs,
        });
      }
    }

    return {
      tenantSlug: actor.tenantSlug,
      policy,
      counts,
      items,
    };
  }

  public getAlertHistory(actor: AuthenticatedActor): readonly SlaAlertAuditEntry[] {
    return [...(this.historyByTenant.get(actor.tenantSlug) ?? [])];
  }

  private appendHistory(tenantSlug: TenantSlug, entry: SlaAlertAuditEntry): void {
    const bucket = this.historyByTenant.get(tenantSlug) ?? [];
    bucket.push(entry);
    if (bucket.length > this.maxHistoryEntries) {
      bucket.splice(0, bucket.length - this.maxHistoryEntries);
    }
    this.historyByTenant.set(tenantSlug, bucket);
  }
}
