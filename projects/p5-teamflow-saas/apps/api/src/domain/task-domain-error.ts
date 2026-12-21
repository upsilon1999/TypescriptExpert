import type { TeamflowErrorCode } from "@ts-expert/p5-shared-contracts";

/**
 * 轻量 DDD 领域层错误：
 * - 零 HTTP/框架依赖，仅表达业务规则违例（非法状态流转 / 领域不变量违例）
 * - 由应用层（Application Service）统一映射为 RFC 7807 ProblemDetails
 */
export class TaskDomainError extends Error {
  public constructor(
    public readonly code: Extract<
      TeamflowErrorCode,
      "TEAMFLOW_ILLEGAL_TASK_TRANSITION" | "TEAMFLOW_DOMAIN_INVARIANT_VIOLATION"
    >,
    public readonly httpStatus: 409 | 422,
    public readonly title: string,
    message: string,
  ) {
    super(message);
    this.name = "TaskDomainError";
  }
}
