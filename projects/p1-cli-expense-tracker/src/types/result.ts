// 通用可辨识结果模型（Result Pattern）：
// 泛型双占位符 <T, E> 分别承载成功数据与结构化业务错误
export interface OkResult<T> {
  readonly ok: true;
  readonly value: T;
}

export interface ErrResult<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = OkResult<T> | ErrResult<E>;

// 通用分页参数校验错误的可辨识联合（供集合分页工具与账本错误共享，保持单向无环依赖）
export type PaginationError =
  | { readonly code: "INVALID_PAGE"; readonly received: number }
  | { readonly code: "INVALID_PAGE_SIZE"; readonly received: number };

// 账本核心业务错误的可辨识联合（判别字段为 code），并入通用分页参数校验错误
export type LedgerError =
  | { readonly code: "EMPTY_ID" }
  | { readonly code: "EMPTY_DATE" }
  | { readonly code: "INVALID_AMOUNT"; readonly received: number }
  | { readonly code: "DUPLICATE_ID"; readonly id: string }
  | { readonly code: "RECORD_NOT_FOUND"; readonly id: string }
  | PaginationError;

/**
 * 穷尽性检查守卫：仅接受空集类型 never。
 * 若联合类型新增分支但 switch 漏处理，编译期立即触发 TS2345。
 */
export function assertNever(value: never, context: string): never {
  throw new Error(`[${context}] 遇到未处理的未知分支：${JSON.stringify(value)}`);
}

/**
 * 将结构化 LedgerError 格式化为面向终端用户的中文错误说明
 */
export function formatLedgerError(error: LedgerError): string {
  switch (error.code) {
    case "EMPTY_ID":
      return "账单编号（id）不能为空";
    case "EMPTY_DATE":
      return "记账日期（createdAt）不能为空";
    case "INVALID_AMOUNT":
      return `金额（amountCents）必须为正整数“分”，当前收到：${error.received}`;
    case "DUPLICATE_ID":
      return `账单编号重复，已存在 id=${error.id}`;
    case "RECORD_NOT_FOUND":
      return `未找到目标账单，无法操作 id=${error.id}`;
    case "INVALID_PAGE":
      return `页码（page）必须为正整数，当前收到：${error.received}`;
    case "INVALID_PAGE_SIZE":
      return `每页条数（pageSize）必须为正整数，当前收到：${error.received}`;
    default:
      return assertNever(error, "formatLedgerError");
  }
}
