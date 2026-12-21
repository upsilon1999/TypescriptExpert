export interface VirtualWindowOptions {
  readonly totalCount: number;
  readonly itemHeightPx: number;
  readonly viewportHeightPx: number;
  readonly scrollTopPx: number;
  readonly overscan?: number;
}

export interface VirtualWindowMetrics {
  readonly totalHeightPx: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly visibleCount: number;
  readonly offsetTopPx: number;
  readonly paddingBottomPx: number;
}

export interface VirtualRowSlice<T> {
  readonly index: number;
  readonly topPx: number;
  readonly item: T;
}

/**
 * 固定行高虚拟列表窗口引擎（O(1) 时间复杂度）：
 * - 无论列表有 100 条还是 100,000 条，仅挂载可视区域 + 上下 overscan 缓冲行
 * - 严格保持 offsetTopPx + visibleCount * itemHeightPx + paddingBottomPx === totalHeightPx
 */
export function computeVirtualWindow(options: VirtualWindowOptions): VirtualWindowMetrics {
  const totalCount = Math.max(0, Math.floor(options.totalCount));
  const itemHeightPx = Math.max(1, Math.floor(options.itemHeightPx));
  const viewportHeightPx = Math.max(itemHeightPx, Math.floor(options.viewportHeightPx));
  const overscan = Math.max(0, Math.floor(options.overscan ?? 3));
  const totalHeightPx = totalCount * itemHeightPx;

  if (totalCount === 0) {
    return {
      totalHeightPx: 0,
      startIndex: 0,
      endIndex: 0,
      visibleCount: 0,
      offsetTopPx: 0,
      paddingBottomPx: 0,
    };
  }

  const maxScrollTop = Math.max(0, totalHeightPx - viewportHeightPx);
  const clampedScrollTop = Math.min(Math.max(0, options.scrollTopPx), maxScrollTop);
  const rawStart = Math.floor(clampedScrollTop / itemHeightPx);
  const visibleRows = Math.ceil(viewportHeightPx / itemHeightPx);

  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(totalCount, rawStart + visibleRows + overscan);
  const visibleCount = endIndex - startIndex;
  const offsetTopPx = startIndex * itemHeightPx;
  const paddingBottomPx = totalHeightPx - offsetTopPx - visibleCount * itemHeightPx;

  return {
    totalHeightPx,
    startIndex,
    endIndex,
    visibleCount,
    offsetTopPx,
    paddingBottomPx,
  };
}

/** 按计算出的窗口区间切片，只将可视窗口内的条目交给渲染层 */
export function sliceVirtualWindow<T>(
  items: readonly T[],
  metrics: VirtualWindowMetrics,
  itemHeightPx: number,
): readonly VirtualRowSlice<T>[] {
  const safeHeight = Math.max(1, Math.floor(itemHeightPx));
  const slices: VirtualRowSlice<T>[] = [];
  for (let i = metrics.startIndex; i < metrics.endIndex && i < items.length; i += 1) {
    slices.push({
      index: i,
      topPx: i * safeHeight,
      item: items[i]!,
    });
  }
  return slices;
}
