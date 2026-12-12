// 通用可辨识结果模型（Result Pattern）：
// 尖括号里的 T（成功数据）与 E（错误详情）是类型填空占位符（详见 L08 泛型专题）
export interface OkResult<T> {
  readonly ok: true;
  readonly value: T;
}

export interface ErrResult<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = OkResult<T> | ErrResult<E>;

// 账本核心业务错误的可辨识联合（判别字段为 code）
export type LedgerError =
  | { readonly code: "EMPTY_ID" }
  | { readonly code: "EMPTY_DATE" }
  | { readonly code: "INVALID_AMOUNT"; readonly received: number }
  | { readonly code: "DUPLICATE_ID"; readonly id: string }
  | { readonly code: "RECORD_NOT_FOUND"; readonly id: string };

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
    default:
      return assertNever(error, "formatLedgerError");
  }
}
