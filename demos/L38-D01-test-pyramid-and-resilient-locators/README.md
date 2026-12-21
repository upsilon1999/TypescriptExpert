# 最小化独立 Demo：`L38-D01` — 测试金字塔成本量化与抗脆弱定位器 / Auto-Waiting 实验室

- **关联课程**：[L38 - 自动化测试金字塔与 Playwright 全栈 E2E 实战](../../lessons/phase-06-quality-ops-and-ai-engineering/L38-test-pyramid-and-playwright-e2e/02-lesson.md)
- **包名**：`@ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators`
- **单一教学目标**：剥离真实浏览器进程与数据库噪音，定量对比“倒金字塔 vs 黄金测试金字塔”的耗时与维护成本，并在 UI 改版和异步延迟下对比“脆弱 CSS 选择器 + 硬编码 `sleep`”与“语义定位器（`getByRole`）+ Auto-Waiting 自动轮询”的抗脆弱差异。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run typecheck

# 2. 运行本 Demo 配套的 3 条自动化单元测试
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run test

# 3. 运行本 Demo 查看控制台对照输出
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：倒金字塔（冰淇淋蛋筒）vs 黄金测试金字塔成本对比 ===
[冰淇淋蛋筒反模式] 总用例=100 | 单次运行=462.2s | 月均排查 Flaky=128 分钟
[黄金测试金字塔]   总用例=100 | 单次运行=73.4s | 月均排查 Flaky=20 分钟

=== 实验 2：UI 改版 —— 脆弱 CSS 选择器断裂 vs 语义定位器零修改通过 ===
脆弱 CSS 定位器：v1=命中 -> v2改版后=断裂（测试误报红灯！）
语义 getByRole：  v1=命中 -> v2改版后=命中（零修改稳定通过）

=== 实验 3：异步渲染延迟 60ms —— 盲目短等待失败 vs Auto-Waiting 自动轮询通过 ===
盲目固定 sleep(15ms) 后立刻断言：toastVisible=false（竞态失败！）
Auto-Waiting 自动轮询断言：passed=true（轮询稳定命中，无须手写死等）
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 3 组对照实验：测试金字塔成本估算器、UI 改版前后脆弱 CSS 定位器 vs 语义 `getByRole`（含 strict mode 多命中拦截）对比，以及盲目固定 `sleep` vs Auto-Waiting 自动轮询。
- `src/index.test.ts`：3 条 Vitest 单元测试，覆盖金字塔成本比、UI 改版稳定性及 Auto-Waiting 成功/超时两条路径。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解语义定位器与 Auto-Waiting 底层究竟在保护什么。

### 实验 1：把语义按钮 `<button>` 偷懒改成普通 `<div>`
1. **改动位置**：打开 `src/index.ts` 第 `41` 行
2. **临时修改**：将 `SIMULATED_UI_V2` 中“提交工单”按钮的 `role: "button"` 改为 `role: "div"`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L38-D01 测试金字塔与抗脆弱定位器 > UI 样式与 DOM 嵌套改版后，脆弱 CSS 选择器断裂而语义 getByRole 保持稳定
   AssertionError: expected undefined to be 'submit-task-btn' // Object.is equality
   ```
5. **背后原理**：`getByRole("button", "提交工单")` 依赖语义化无障碍角色。如果前端偷懒用 `<div onClick>` 代替 `<button>`，不仅键盘和读屏器用户无法操作，语义定位器也会立刻亮红灯拦下这类可访问性退化。
6. **还原代码**：把 `role` 改回 `"button"`，再次运行 `test` 确认恢复全绿。

### 实验 2：把 Auto-Waiting 超时上限压低到小于异步渲染耗时
1. **改动位置**：打开 `src/index.ts` 第 `107` 行
2. **临时修改**：将 `waitForCondition(() => toastVisible, { timeoutMs: 200, pollIntervalMs: 15 })` 中的 `timeoutMs: 200` 改为 `timeoutMs: 20`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run start`
4. **预期观察到的报错关键词**：
   ```text
   Error: TimeoutError: Auto-Waiting exceeded 20ms after 2 polls
   ```
5. **背后原理**：Auto-Waiting 并不是无限期死等，而是“在明确超时上限内持续轮询，就绪即立刻通过、超时则抛出含明确毫秒数与轮询次数的诊断异常”。
6. **还原代码**：把 `timeoutMs` 改回 `200`，再次运行 `start` 确认恢复正常输出。
