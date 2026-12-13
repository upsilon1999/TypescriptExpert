/**
 * CLI 顶层不可恢复系统异常类：
 * 用于在程序最外层统一收口非预期崩溃，携带结构化错误码、退出码与底层原始 cause 链。
 */
export class CliFatalError extends Error {
  readonly code: string;
  readonly exitCode: number;

  constructor(
    code: string,
    message: string,
    cause?: unknown,
    exitCode = 1,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "CliFatalError";
    this.code = code;
    this.exitCode = exitCode;
  }
}
