import { TaskSummarySchema, type TaskSummary } from "./contracts.js";

/**
 * 反例后端：在 Polyrepo 模式下私自把 assigneeName 改名为 ownerName，
 * 后端自己编译全绿，但前端还拿着旧的手抄接口类型。
 */
export function buildLegacyDriftedApiJson(): string {
  const backendResponse = {
    id: "TASK-101",
    title: "修复多租户导出超时",
    ownerName: "lin-wei",
    priority: "high",
  };
  return JSON.stringify(backendResponse);
}

/**
 * 正例后端：严格遵守共享契约 TaskSummary，并在出口经 Zod 校验。
 */
export function buildContractApiPayload(): TaskSummary {
  const payload: TaskSummary = {
    id: "TASK-101",
    title: "修复多租户导出超时",
    assigneeName: "lin-wei",
    priority: "high",
  };
  return TaskSummarySchema.parse(payload);
}
