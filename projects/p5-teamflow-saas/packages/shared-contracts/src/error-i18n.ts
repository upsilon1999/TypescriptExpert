import { TEAMFLOW_ERROR_CODES, type TeamflowErrorCode } from "./error-codes.js";

export type SupportedLocale = "zh-CN" | "en-US";

/**
 * 前后端共享统一错误码多语言友好提示目录：
 * - 编译期：Record<SupportedLocale, Readonly<Record<TeamflowErrorCode, string>>> 强制全语种穷尽覆盖
 * - 运行期：配合 formatLocalizedProblem 为未来后端新增的未知错误码提供安全兜底
 */
export const ERROR_I18N_CATALOG: Readonly<
  Record<SupportedLocale, Readonly<Record<TeamflowErrorCode, string>>>
> = {
  "zh-CN": {
    [TEAMFLOW_ERROR_CODES.VALIDATION_FAILED]: "提交内容格式不符合要求，请检查标红字段。",
    [TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND]: "目标工单不存在或已被归档清理。",
    [TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED]: "你当前没有权限访问该工作区数据。",
    [TEAMFLOW_ERROR_CODES.TENANT_CONTEXT_MISSING]: "当前工作区会话已失效，请重新选择工作区后再试。",
    [TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE]: "你在当前工作区的角色权限不足，无法执行此操作。",
    [TEAMFLOW_ERROR_CODES.INVITE_INVALID_OR_EXPIRED]: "工作区邀请链接无效、已过期或与当前账号邮箱不匹配。",
    [TEAMFLOW_ERROR_CODES.VERSION_CONFLICT]: "该工单已被同事更新，请刷新最新内容后重试。",
    [TEAMFLOW_ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT]: "检测到重复的请求凭证号与不同提交内容，请刷新页面后重新发起操作。",
    [TEAMFLOW_ERROR_CODES.IDEMPOTENCY_IN_PROGRESS]: "相同的操作正在处理中，请稍候片刻再查看结果。",
    [TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION]: "当前工单状态不允许执行此操作，请刷新后查看可用动作。",
    [TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION]: "操作未满足业务规则要求（例如标记阻塞时必须填写阻塞原因）。",
  },
  "en-US": {
    [TEAMFLOW_ERROR_CODES.VALIDATION_FAILED]: "Invalid input format. Please review the highlighted fields.",
    [TEAMFLOW_ERROR_CODES.TASK_NOT_FOUND]: "The requested task does not exist or is no longer available.",
    [TEAMFLOW_ERROR_CODES.WORKSPACE_ACCESS_DENIED]: "You do not have access to this workspace.",
    [TEAMFLOW_ERROR_CODES.TENANT_CONTEXT_MISSING]: "Your workspace session has expired. Please re-select a workspace.",
    [TEAMFLOW_ERROR_CODES.INSUFFICIENT_WORKSPACE_ROLE]: "Your current workspace role does not permit this action.",
    [TEAMFLOW_ERROR_CODES.INVITE_INVALID_OR_EXPIRED]: "This workspace invite is invalid, expired, or meant for another email.",
    [TEAMFLOW_ERROR_CODES.VERSION_CONFLICT]: "This task was updated by a teammate. Please refresh and try again.",
    [TEAMFLOW_ERROR_CODES.IDEMPOTENCY_KEY_CONFLICT]: "This Idempotency-Key was already used with a different payload. Please submit a new request.",
    [TEAMFLOW_ERROR_CODES.IDEMPOTENCY_IN_PROGRESS]: "An identical request is currently being processed. Please wait a moment.",
    [TEAMFLOW_ERROR_CODES.ILLEGAL_TASK_TRANSITION]: "This action is not allowed in the task's current status.",
    [TEAMFLOW_ERROR_CODES.DOMAIN_INVARIANT_VIOLATION]: "Business rule check failed (for example, blocking requires a reason).",
  },
};

const UNKNOWN_ERROR_FALLBACK: Readonly<Record<SupportedLocale, string>> = {
  "zh-CN": "操作暂时无法完成，请稍后重试或联系管理员。",
  "en-US": "Unable to complete this request right now. Please retry or contact support.",
};

/**
 * 向前兼容的多语言错误文案解析器：
 * 即使旧版前端收到新版后端未来新增的未知错误码，也绝不返回 undefined 或崩溃。
 */
export function resolveLocalizedErrorMessage(
  errorCode: string,
  locale: SupportedLocale = "zh-CN",
): string {
  const catalog = ERROR_I18N_CATALOG[locale] as Readonly<Record<string, string | undefined>>;
  return catalog[errorCode] ?? UNKNOWN_ERROR_FALLBACK[locale];
}

export function formatLocalizedProblem(
  problem: { readonly code: string },
  locale: SupportedLocale = "zh-CN",
): string {
  const message = resolveLocalizedErrorMessage(problem.code, locale);
  return locale === "zh-CN"
    ? `${message}（错误码：${problem.code}）`
    : `${message} (Error code: ${problem.code})`;
}
