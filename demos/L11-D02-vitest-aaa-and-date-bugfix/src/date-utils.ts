export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export type DateParseResult =
  | { readonly ok: true; readonly value: CalendarDate }
  | { readonly ok: false; readonly reason: string };

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 严格解析 YYYY-MM-DD 格式的真实日历日期：
 * 先校验格式，再用 Date.UTC 回核年月日，彻底堵住 JS new Date("2026-02-30") 静默滚月陷阱。
 */
export function parseIsoDate(raw: string): DateParseResult {
  const match = ISO_DATE_PATTERN.exec(raw.trim());
  if (match === null) {
    return { ok: false, reason: `日期格式必须为 YYYY-MM-DD，收到：${raw}` };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // JS 的月份从 0 开始（0 表示 1 月，1 表示 2 月），构造后再反向核对是否发生跨月顺延
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const isRealCalendarDate =
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day;

  if (!isRealCalendarDate) {
    return { ok: false, reason: `日历中不存在该日期：${raw}` };
  }

  return { ok: true, value: { year, month, day } };
}

/**
 * 判断 target 是否落在闭区间 [start, end] 内（包含首尾当天）。
 * 先对三个输入做 trim 归一化后再校验与比较；若传入非法日期或起止反转（start > end），主动抛出 RangeError。
 */
export function isWithinDateRange(
  target: string,
  start: string,
  end: string,
): boolean {
  const normalizedTarget = target.trim();
  const normalizedStart = start.trim();
  const normalizedEnd = end.trim();

  const targetParsed = parseIsoDate(normalizedTarget);
  const startParsed = parseIsoDate(normalizedStart);
  const endParsed = parseIsoDate(normalizedEnd);

  if (!targetParsed.ok || !startParsed.ok || !endParsed.ok) {
    throw new RangeError("日期区间参数必须是合法的 YYYY-MM-DD 日历日期");
  }
  if (normalizedStart > normalizedEnd) {
    throw new RangeError(
      `起始日期（${normalizedStart}）不能晚于结束日期（${normalizedEnd}）`,
    );
  }

  // 归一化后的等宽 YYYY-MM-DD 字符串，其字典序与时间先后完全一致
  return normalizedTarget >= normalizedStart && normalizedTarget <= normalizedEnd;
}
