/**
 * 项目基础自定义错误类：
 * 继承 JS 内置 Error，并附加机器可读错误码（code）与底层原始错误链（cause）。
 */
export class AppError extends Error {
  readonly code: string;

  constructor(code: string, message: string, cause?: unknown) {
    // 只有当传入 cause 时才构造 { cause }，满足严格模式 exactOptionalPropertyTypes
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "AppError";
    this.code = code;
  }
}

/**
 * 专门表示底层配置存储出现不可恢复故障的子类错误
 */
export class ConfigStorageError extends AppError {
  readonly filePath: string;

  constructor(filePath: string, message: string, cause?: unknown) {
    super("CONFIG_STORAGE_ERROR", message, cause);
    this.name = "ConfigStorageError";
    this.filePath = filePath;
  }
}
