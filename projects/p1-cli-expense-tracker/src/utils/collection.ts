import type { PaginationError, Result } from "../types/result.js";

export type { PaginationError };

// 通用分页参数契约（与具体业务领域完全解耦）
export interface PaginationOptions {
  readonly page: number;
  readonly pageSize: number;
}

// 通用泛型分页结果容器：T 可以是 ExpenseRecord，也可以是任意未来业务实体
export interface PageResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasPrev: boolean;
  readonly hasNext: boolean;
}

/**
 * 通用泛型条件筛选纯函数：接收只读数组与谓词函数（返回 boolean 的判断规则）
 */
export function filterItems<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
): readonly T[] {
  return items.filter(predicate);
}

/**
 * 通用泛型分页纯函数：校验正整数页码与每页条数，无副作用切片并返回 PageResult<T>
 */
export function paginateItems<T>(
  items: readonly T[],
  options: PaginationOptions,
): Result<PageResult<T>, PaginationError> {
  if (!Number.isInteger(options.page) || options.page <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_PAGE", received: options.page },
    };
  }
  if (!Number.isInteger(options.pageSize) || options.pageSize <= 0) {
    return {
      ok: false,
      error: { code: "INVALID_PAGE_SIZE", received: options.pageSize },
    };
  }

  const totalItems = items.length;
  const totalPages =
    totalItems === 0 ? 0 : Math.ceil(totalItems / options.pageSize);
  const startIndex = (options.page - 1) * options.pageSize;
  const pageItems = items.slice(startIndex, startIndex + options.pageSize);

  return {
    ok: true,
    value: {
      items: pageItems,
      page: options.page,
      pageSize: options.pageSize,
      totalItems,
      totalPages,
      // 仅当请求页落在有效页码范围内且非第 1 页时才存在上一页，越界空页返回 false
      hasPrev: options.page > 1 && options.page <= totalPages,
      hasNext: options.page < totalPages,
    },
  };
}

/**
 * 通用泛型分组纯函数：
 * K extends string 约束分组键为字符串或其字面量联合；
 * 返回 Partial<Record<K, readonly T[]>>，因为某些分类在当前数据里可能暂时为 0 条。
 */
export function groupBy<T, K extends string>(
  items: readonly T[],
  selectKey: (item: T) => K,
): Partial<Record<K, readonly T[]>> {
  const groups: Partial<Record<K, T[]>> = {};

  for (const item of items) {
    const key = selectKey(item);
    // 读取用 Object.hasOwn 避开原型上的 toString 等方法；
    // 写入新键用 Object.defineProperty 定义为自有数据属性，彻底防住 key === "__proto__" 触发原型篡改
    const bucket = Object.hasOwn(groups, key) ? groups[key] : undefined;
    if (bucket === undefined) {
      Object.defineProperty(groups, key, {
        value: [item],
        enumerable: true,
        writable: true,
        configurable: true,
      });
    } else {
      bucket.push(item);
    }
  }

  return groups;
}
