import path from "node:path";
import { fileURLToPath } from "node:url";

export type WorkStatus = "todo" | "in_progress" | "blocked" | "done";

/** 反例：贫血模型 —— 只是一张谁都能随意涂改的裸数据表 */
export interface AnemicTask {
  id: string;
  title: string;
  status: WorkStatus;
  blockedReason: string | null;
  completedAt: string | null;
  version: number;
}

/** 领域不变量违例错误（零框架依赖） */
export class DomainInvariantError extends Error {
  public constructor(public readonly code: "INVALID_REASON" | "ILLEGAL_STATE", message: string) {
    super(message);
    this.name = "DomainInvariantError";
  }
}

/** 值对象：保证“阻塞原因”一旦创建，绝不可能是空字符串或纯空格 */
export class NonEmptyReason {
  private constructor(public readonly value: string) {}
  public static create(raw: string): NonEmptyReason {
    const trimmed = raw.trim();
    if (trimmed.length < 2) throw new DomainInvariantError("INVALID_REASON", "阻塞原因至少需要 2 个非空字符");
    return new NonEmptyReason(trimmed);
  }
}

export interface RichTaskSnapshot {
  readonly id: string;
  readonly title: string;
  readonly status: WorkStatus;
  readonly blockedReason: string | null;
  readonly completedAt: string | null;
  readonly version: number;
}

/** 正例：充血领域实体 —— 私有状态 + 受控业务动词 + 不变量守护 */
export class RichTaskEntity {
  private _status: WorkStatus = "todo";
  private _blockedReason: NonEmptyReason | null = null;
  private _completedAt: string | null = null;
  private _version = 1;

  public constructor(public readonly id: string, public readonly title: string) {
    if (title.trim().length < 2) throw new DomainInvariantError("ILLEGAL_STATE", "工单标题至少需要 2 个非空字符");
  }

  public get status(): WorkStatus {
    return this._status;
  }

  public startWork(): void {
    if (this._status !== "todo") throw new DomainInvariantError("ILLEGAL_STATE", `仅待办工单可开始开发，当前状态: ${this._status}`);
    this._status = "in_progress";
    this._version += 1;
  }

  public block(rawReason: string): void {
    if (this._status !== "in_progress") throw new DomainInvariantError("ILLEGAL_STATE", `仅进行中工单可标记阻塞，当前状态: ${this._status}`);
    this._blockedReason = NonEmptyReason.create(rawReason);
    this._status = "blocked";
    this._version += 1;
  }

  public unblock(): void {
    if (this._status !== "blocked") throw new DomainInvariantError("ILLEGAL_STATE", `仅已阻塞工单可解除阻塞，当前状态: ${this._status}`);
    this._blockedReason = null;
    this._status = "in_progress";
    this._version += 1;
  }

  public complete(nowIso: string): void {
    if (this._status !== "in_progress") throw new DomainInvariantError("ILLEGAL_STATE", `仅进行中工单可完成，当前状态: ${this._status}`);
    this._status = "done";
    this._blockedReason = null;
    this._completedAt = nowIso;
    this._version += 1;
  }

  public toSnapshot(): RichTaskSnapshot {
    return Object.freeze({
      id: this.id, title: this.title, status: this._status,
      blockedReason: this._blockedReason?.value ?? null,
      completedAt: this._completedAt, version: this._version,
    });
  }
}

export function runDemo(): void {
  console.log("=== 实验 1：贫血模型（直接改属性）制造“精神分裂”数据 ===");
  const anemic: AnemicTask = { id: "TF-1001", title: "接入支付回调验签", status: "todo", blockedReason: null, completedAt: null, version: 1 };
  anemic.status = "blocked"; // 忘了填 blockedReason！
  anemic.blockedReason = "等待运维配证书";
  anemic.status = "done"; // 跳过开发直接完工，还残留阻塞原因且 completedAt=null、version 仍是 1！
  console.log("贫血模型脏状态:", JSON.stringify(anemic));

  console.log("\n=== 实验 2：充血领域实体（不变量守护 + 受控业务方法） ===");
  const richTask = new RichTaskEntity("TF-1002", "接入支付回调验签");
  richTask.startWork();
  try { richTask.block("   "); } catch (err) {
    console.log("拦截空白阻塞原因:", err instanceof Error ? err.message : String(err));
  }
  richTask.block("等待网关证书");
  console.log("阻塞态快照:", JSON.stringify(richTask.toSnapshot()));
  richTask.unblock();
  richTask.complete("2026-12-21T10:00:00.000Z");
  console.log("完工态快照:", JSON.stringify(richTask.toSnapshot()));
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) runDemo();
