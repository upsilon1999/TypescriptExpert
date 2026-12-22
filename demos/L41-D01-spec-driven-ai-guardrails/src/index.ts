import { fileURLToPath } from "node:url";

export type TaskStatus = "todo" | "in_progress" | "done" | "archived";
export type SlaLevel = "on_track" | "at_risk" | "breached" | "exempt";

export interface SlaSpecInput {
  readonly taskId: string;
  readonly actorTenant: string;
  readonly taskTenant: string;
  readonly status: TaskStatus;
  readonly elapsedMinutes: number;
  readonly targetMinutes: number;
  readonly warningRatio: number;
}

export type SlaSpecResult =
  | { readonly ok: true; readonly level: SlaLevel; readonly remainingMinutes: number }
  | { readonly ok: false; readonly code: "INVALID_INPUT" | "CROSS_TENANT_FORBIDDEN" };

// ❌ 反例：模拟“只给一句模糊 Prompt”生成的 Vibe Coding 产物
// 缺陷：不检租户归属、不校验负数与 NaN、不管 done/archived 终态豁免、且把 >= 错写成 >
export function evaluateSlaVibeCoding(raw: Record<string, unknown>): SlaSpecResult {
  const elapsed = Number(raw["elapsedMinutes"] ?? 0);
  const target = Number(raw["targetMinutes"] ?? 60);
  const ratio = Number(raw["warningRatio"] ?? 0.8);
  if (elapsed > target) {
    return { ok: true, level: "breached", remainingMinutes: target - elapsed };
  }
  if (elapsed > target * ratio) {
    return { ok: true, level: "at_risk", remainingMinutes: target - elapsed };
  }
  return { ok: true, level: "on_track", remainingMinutes: target - elapsed };
}

const VALID_STATUSES: ReadonlySet<string> = new Set(["todo", "in_progress", "done", "archived"]);

// 第 3 层安全网：运行时边界契约守卫（拒绝负数、非有限数、非法状态与缺失字段）
export function parseSlaSpecInput(raw: unknown): SlaSpecInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const { taskId, actorTenant, taskTenant, status, elapsedMinutes, targetMinutes, warningRatio } = obj;
  if (
    typeof taskId !== "string" ||
    taskId.trim().length === 0 ||
    typeof actorTenant !== "string" ||
    typeof taskTenant !== "string" ||
    typeof status !== "string" ||
    !VALID_STATUSES.has(status) ||
    typeof elapsedMinutes !== "number" ||
    !Number.isFinite(elapsedMinutes) ||
    elapsedMinutes < 0 ||
    typeof targetMinutes !== "number" ||
    !Number.isFinite(targetMinutes) ||
    targetMinutes <= 0 ||
    typeof warningRatio !== "number" ||
    !Number.isFinite(warningRatio) ||
    warningRatio <= 0 ||
    warningRatio >= 1
  ) {
    return null;
  }
  return {
    taskId: taskId.trim(),
    actorTenant,
    taskTenant,
    status: status as TaskStatus,
    elapsedMinutes,
    targetMinutes,
    warningRatio,
  };
}

// ✅ 正例：严格按 Spec + 契约 + 边界守卫实现的确定性 SLA 判定引擎
export function evaluateSlaBySpec(raw: unknown): SlaSpecResult {
  const input = parseSlaSpecInput(raw);
  if (!input) {
    return { ok: false, code: "INVALID_INPUT" };
  }
  if (input.actorTenant !== input.taskTenant) {
    return { ok: false, code: "CROSS_TENANT_FORBIDDEN" };
  }
  // Spec 规则 R1：终态工单（done / archived）永久豁免超时预警
  if (input.status === "done" || input.status === "archived") {
    return { ok: true, level: "exempt", remainingMinutes: 0 };
  }
  const remainingMinutes = Math.max(0, input.targetMinutes - input.elapsedMinutes);
  // Spec 规则 R2：达到或超过目标耗时（>=）即触发 breached
  if (input.elapsedMinutes >= input.targetMinutes) {
    return { ok: true, level: "breached", remainingMinutes: 0 };
  }
  // Spec 规则 R3：达到或超过预警比例阈值即触发 at_risk
  if (input.elapsedMinutes >= input.targetMinutes * input.warningRatio) {
    return { ok: true, level: "at_risk", remainingMinutes };
  }
  return { ok: true, level: "on_track", remainingMinutes };
}

export interface AcceptanceCase {
  readonly id: string;
  readonly description: string;
  readonly payload: Record<string, unknown>;
  readonly expected: SlaSpecResult;
}

export const SPEC_ACCEPTANCE_MATRIX: readonly AcceptanceCase[] = [
  {
    id: "AC-01",
    description: "正常处理中工单未达预警线 -> on_track",
    payload: { taskId: "TF-1", actorTenant: "acme", taskTenant: "acme", status: "in_progress", elapsedMinutes: 30, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: true, level: "on_track", remainingMinutes: 70 },
  },
  {
    id: "AC-02",
    description: "恰好踩中 80% 预警线（边界 >=） -> at_risk",
    payload: { taskId: "TF-2", actorTenant: "acme", taskTenant: "acme", status: "in_progress", elapsedMinutes: 80, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: true, level: "at_risk", remainingMinutes: 20 },
  },
  {
    id: "AC-03",
    description: "恰好踩中 100% 超时线（边界 >=） -> breached",
    payload: { taskId: "TF-3", actorTenant: "acme", taskTenant: "acme", status: "todo", elapsedMinutes: 100, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: true, level: "breached", remainingMinutes: 0 },
  },
  {
    id: "AC-04",
    description: "已归档终态工单即使耗时超标也必须豁免 -> exempt",
    payload: { taskId: "TF-4", actorTenant: "acme", taskTenant: "acme", status: "archived", elapsedMinutes: 500, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: true, level: "exempt", remainingMinutes: 0 },
  },
  {
    id: "AC-05",
    description: "跨租户越权查询必须拒绝 -> CROSS_TENANT_FORBIDDEN",
    payload: { taskId: "TF-5", actorTenant: "acme", taskTenant: "beta", status: "todo", elapsedMinutes: 10, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: false, code: "CROSS_TENANT_FORBIDDEN" },
  },
  {
    id: "AC-06",
    description: "非法负数耗时必须被边界守卫拦下 -> INVALID_INPUT",
    payload: { taskId: "TF-6", actorTenant: "acme", taskTenant: "acme", status: "todo", elapsedMinutes: -15, targetMinutes: 100, warningRatio: 0.8 },
    expected: { ok: false, code: "INVALID_INPUT" },
  },
];

export function runAcceptanceMatrix(evaluator: (raw: Record<string, unknown>) => SlaSpecResult): {
  readonly passed: number;
  readonly total: number;
  readonly failedIds: readonly string[];
} {
  const failedIds: string[] = [];
  for (const item of SPEC_ACCEPTANCE_MATRIX) {
    const actual = evaluator(item.payload);
    if (JSON.stringify(actual) !== JSON.stringify(item.expected)) {
      failedIds.push(item.id);
    }
  }
  return {
    passed: SPEC_ACCEPTANCE_MATRIX.length - failedIds.length,
    total: SPEC_ACCEPTANCE_MATRIX.length,
    failedIds,
  };
}

function main(): void {
  const vibeSummary = runAcceptanceMatrix(evaluateSlaVibeCoding);
  console.log("=== 实验 1：Vibe Coding（无 Spec / 无边界校验）跑 Spec 验收矩阵 ===");
  console.log(`通过率: ${vibeSummary.passed}/${vibeSummary.total} | 失败用例: ${vibeSummary.failedIds.join(", ")}`);

  const specSummary = runAcceptanceMatrix((payload) => evaluateSlaBySpec(payload));
  console.log("\n=== 实验 2：Spec + 运行时契约守卫 + 严格 TS 引擎跑同一份验收矩阵 ===");
  console.log(`通过率: ${specSummary.passed}/${specSummary.total} | 失败用例: ${specSummary.failedIds.length === 0 ? "无（全绿放行）" : specSummary.failedIds.join(", ")}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
