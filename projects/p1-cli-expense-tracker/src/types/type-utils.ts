import type { ErrResult, OkResult } from "./result.js";

/**
 * 递归深层只读：
 * 优先放行函数（函数在 TypeScript 中也属于 object），再逐层将对象与数组锁定为编译期只读。
 */
export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

/**
 * 从对象类型 T 中筛选出所有属性值满足类型 V 的字段名联合（1 层映射 + 索引访问，清晰可控）。
 */
export type KeysOfValueType<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never;
}[keyof T];

/**
 * 借助分布式条件类型 + infer，从 Result<T, E> 联合中提取成功分支携带的数据类型 T。
 * 注意：必须匹配 OkResult<infer T> 而非宽泛 Result<infer T, unknown>，避免失败分支干扰推断。
 */
export type ExtractOkValue<R> = R extends OkResult<infer T> ? T : never;

/**
 * 借助分布式条件类型 + infer，从 Result<T, E> 联合中提取失败分支错误类型 E。
 */
export type ExtractErrValue<R> = R extends ErrResult<infer E> ? E : never;
