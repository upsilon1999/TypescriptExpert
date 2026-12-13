import { isWithinDateRange, parseIsoDate } from "./date-utils.js";

console.log("=== 实验 1：JS 原生 Date.UTC 静默滚月陷阱 vs parseIsoDate 严格拦截 ===");
const naiveRollover = new Date(Date.UTC(2026, 1, 30)).toISOString().slice(0, 10);
console.log(`  原生 Date.UTC(2026, 1, 30) 静默滚月结果：${naiveRollover}（根本没报错！）`);

const samples = ["2024-02-29", "2025-02-29", "2026-02-30"];
for (const sample of samples) {
  const checked = parseIsoDate(sample);
  if (checked.ok) {
    const { year, month, day } = checked.value;
    console.log(`  parseIsoDate("${sample}") -> 合法（${year} 年 ${month} 月 ${day} 日）`);
  } else {
    console.log(`  parseIsoDate("${sample}") -> 拦截：${checked.reason}`);
  }
}

console.log("\n=== 实验 2：闭区间日期边界判断 [2026-12-01, 2026-12-31] ===");
for (const day of ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"]) {
  console.log(
    `  ${day} 是否在区间内：${isWithinDateRange(day, "2026-12-01", "2026-12-31")}`,
  );
}
