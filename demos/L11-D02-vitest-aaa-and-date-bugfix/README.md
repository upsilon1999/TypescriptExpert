# 最小化独立 Demo：`L11-D02` — Vitest AAA 单元测试驱动修复日期边界 Bug

- **关联课程**：[L11 - 模块化、错误处理与 Vitest 单元测试实战（P1 验收）](../../lessons/phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)
- **包名**：`@ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix`
- **单一教学目标**：用 Vitest 的 `describe` / `it` / `expect` 与 AAA（Arrange-Act-Assert）三段式，通过边界条件单元测试彻底堵住 JS 原生 `Date` 静默滚月（`2026-02-30` → `2026-03-02`）与日期区间临界漏等号两类高频 Bug，并实测 `toBe` vs `toEqual` 的引用区别。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run typecheck

# 2. 运行 Vitest 单元测试套件
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test

# 3. 运行控制台对照演示脚本
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run start
```

---

## 2. 预期输出

运行 `test` 时，你的终端应看到 8 条边界单元测试全部通过（具体毫秒耗时与运行时间随机器略有不同）：

```text
 ✓ src/date-utils.test.ts (8 tests)

 Test Files  1 passed (1)
      Tests  8 passed (8)
```

运行 `start` 时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：JS 原生 Date.UTC 静默滚月陷阱 vs parseIsoDate 严格拦截 ===
  原生 Date.UTC(2026, 1, 30) 静默滚月结果：2026-03-02（根本没报错！）
  parseIsoDate("2024-02-29") -> 合法（2024 年 2 月 29 日）
  parseIsoDate("2025-02-29") -> 拦截：日历中不存在该日期：2025-02-29
  parseIsoDate("2026-02-30") -> 拦截：日历中不存在该日期：2026-02-30

=== 实验 2：闭区间日期边界判断 [2026-12-01, 2026-12-31] ===
  2026-11-30 是否在区间内：false
  2026-12-01 是否在区间内：true
  2026-12-31 是否在区间内：true
  2027-01-01 是否在区间内：false
```

---

## 3. 代码结构说明

- `src/date-utils.ts`：实现严格日历解析纯函数 `parseIsoDate`（`Date.UTC` 构造后反向核对年/月/日防静默滚月）与闭区间判断纯函数 `isWithinDateRange`。
- `src/date-utils.test.ts`：按标准 AAA（Arrange-Act-Assert）三段式编写的 8 条 Vitest 单元测试，覆盖闰年/平年 2 月 29 日、滚月陷阱、格式错误、首尾空白归一化、边界当天、非法日期与反转区间抛 `RangeError`。
- `src/index.ts`：控制台演示脚本，直观展示 JS 原生 `Date.UTC` 滚月现象与严格拦截对照。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手把逻辑改错或错用断言匹配器，看 Vitest 如何在 1 秒内红灯告警并定位到精确行号！

### 实验 1：故意把闭区间 `<=` 漏写等号，看边界测试 1 秒抓虫
1. **改动位置**：打开 `src/date-utils.ts` 第 `68` 行
2. **临时修改**：将 `return normalizedTarget >= normalizedStart && normalizedTarget <= normalizedEnd;` 改为 `return normalizedTarget > normalizedStart && normalizedTarget < normalizedEnd;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/date-utils.test.ts > isWithinDateRange — 闭区间边界与异常拦截 > 处于区间内部与恰好落在起始/结束边界当天时，均应返回 true
   AssertionError: expected false to be true // Object.is equality

   - Expected
   + Received

   - true
   + false

    ❯ src/date-utils.test.ts:67:57
   ```
5. **背后原理**：类型检查拦不住把 `>=` 误写成 `>` 的逻辑 Bug；有了针对起始日 `2026-12-01` 和结束日 `2026-12-31` 的边界单测，任何临界条件退化都会在 1 秒内被红灯拦截。
6. **还原代码**：改回 `return normalizedTarget >= normalizedStart && normalizedTarget <= normalizedEnd;`，再运行 `test` 确认恢复 8 条全绿。

### 实验 2：把对象断言 `.toEqual(...)` 误写成 `.toBe(...)`
1. **改动位置**：打开 `src/date-utils.test.ts` 第 `13` 行
2. **临时修改**：将 `expect(result).toEqual({` 改为 `expect(result).toBe({`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected { ok: true, …(1) } to be { ok: true, …(1) } // Object.is equality

   If it should pass with deep equality, replace "toBe" with "toStrictEqual"

   Expected: { ok: true, …(1) }
   Received: serializes to the same string

   Compared values have no visual difference.
   ```
5. **背后原理**：这正是 `L04` 学过的“引用相等 vs 值相等”：`toBe` 底层使用 `Object.is` 比较堆内存地址，两个内容完全相同的独立对象永远不是同一把钥匙；比较对象或数组内容必须使用 `toEqual`（或更严格的 `toStrictEqual`）。
6. **还原代码**：改回 `.toEqual({`，再运行 `test` 确认恢复全绿。
