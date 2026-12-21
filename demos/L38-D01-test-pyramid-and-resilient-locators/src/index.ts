// L38-D01：测试金字塔成本量化 + 脆弱选择器 vs 语义定位器 + Auto-Waiting 实验室
export interface TestSuiteMix {
  readonly name: string;
  readonly unitCount: number;
  readonly integrationCount: number;
  readonly e2eCount: number;
}

export interface SuiteCostReport {
  readonly name: string;
  readonly totalCases: number;
  readonly totalDurationSec: number;
  readonly monthlyFlakeMinutes: number;
}

// 经验单条均值：单测 0.02s、集成 0.35s、E2E 6.5s；不稳定重试成本随 E2E 数量非线性放大
export function estimateTestSuiteCost(mix: TestSuiteMix): SuiteCostReport {
  const totalCases = mix.unitCount + mix.integrationCount + mix.e2eCount;
  const totalDurationSec = Number(
    (mix.unitCount * 0.02 + mix.integrationCount * 0.35 + mix.e2eCount * 6.5).toFixed(1),
  );
  const monthlyFlakeMinutes = Number((mix.e2eCount * 1.8 + mix.integrationCount * 0.1).toFixed(1));
  return { name: mix.name, totalCases, totalDurationSec, monthlyFlakeMinutes };
}

export interface UiControlNode {
  readonly cssPath: string;
  readonly role: "button" | "textbox" | "heading" | "div";
  readonly accessibleName: string;
  readonly testId?: string;
}

// 改版前 UI（v1）与改版后 UI（v2）：样式类名变了、外层多包一层 div，但按钮语义与名称未变
export const SIMULATED_UI_V1: readonly UiControlNode[] = [
  { cssPath: ".form > div:nth-child(1) > input.input-sm", role: "textbox", accessibleName: "工单标题" },
  { cssPath: ".form > div:nth-child(2) > button.btn-blue", role: "button", accessibleName: "提交工单", testId: "submit-task-btn" },
];

export const SIMULATED_UI_V2: readonly UiControlNode[] = [
  { cssPath: ".card-shell > section > div.field > input.ring-indigo", role: "textbox", accessibleName: "工单标题" },
  { cssPath: ".card-shell > footer > div.actions > button.bg-indigo-600", role: "button", accessibleName: "提交工单", testId: "submit-task-btn" },
];

export function queryByFragileCss(nodes: readonly UiControlNode[], cssPath: string): UiControlNode | null {
  return nodes.find((node) => node.cssPath === cssPath) ?? null;
}

export function getByRole(
  nodes: readonly UiControlNode[],
  role: UiControlNode["role"],
  name: string,
): UiControlNode | null {
  const matched = nodes.filter((node) => node.role === role && node.accessibleName === name);
  if (matched.length > 1) {
    throw new Error(`strict mode violation: getByRole('${role}', { name: '${name}' }) resolved to ${matched.length} elements`);
  }
  return matched[0] ?? null;
}

export interface AutoWaitResult {
  readonly passed: boolean;
  readonly attempts: number;
  readonly elapsedMs: number;
}

export async function waitForCondition(
  check: () => boolean,
  options: { readonly timeoutMs: number; readonly pollIntervalMs: number },
): Promise<AutoWaitResult> {
  const startedAt = Date.now();
  let attempts = 0;
  while (Date.now() - startedAt <= options.timeoutMs) {
    attempts += 1;
    if (check()) {
      return { passed: true, attempts, elapsedMs: Date.now() - startedAt };
    }
    await new Promise((resolve) => setTimeout(resolve, options.pollIntervalMs));
  }
  throw new Error(
    `TimeoutError: Auto-Waiting exceeded ${options.timeoutMs}ms after ${attempts} polls`,
  );
}

export async function runDemo(): Promise<void> {
  console.log("=== 实验 1：倒金字塔（冰淇淋蛋筒）vs 黄金测试金字塔成本对比 ===");
  const iceCream = estimateTestSuiteCost({ name: "冰淇淋蛋筒反模式", unitCount: 10, integrationCount: 20, e2eCount: 70 });
  const pyramid = estimateTestSuiteCost({ name: "黄金测试金字塔", unitCount: 70, integrationCount: 20, e2eCount: 10 });
  console.log(`[${iceCream.name}] 总用例=${iceCream.totalCases} | 单次运行=${iceCream.totalDurationSec}s | 月均排查 Flaky=${iceCream.monthlyFlakeMinutes} 分钟`);
  console.log(`[${pyramid.name}]   总用例=${pyramid.totalCases} | 单次运行=${pyramid.totalDurationSec}s | 月均排查 Flaky=${pyramid.monthlyFlakeMinutes} 分钟`);

  console.log("\n=== 实验 2：UI 改版 —— 脆弱 CSS 选择器断裂 vs 语义定位器零修改通过 ===");
  const legacyCss = ".form > div:nth-child(2) > button.btn-blue";
  const cssV1 = queryByFragileCss(SIMULATED_UI_V1, legacyCss);
  const cssV2 = queryByFragileCss(SIMULATED_UI_V2, legacyCss);
  const roleV1 = getByRole(SIMULATED_UI_V1, "button", "提交工单");
  const roleV2 = getByRole(SIMULATED_UI_V2, "button", "提交工单");
  console.log(`脆弱 CSS 定位器：v1=${cssV1 ? "命中" : "断裂"} -> v2改版后=${cssV2 ? "命中" : "断裂（测试误报红灯！）"}`);
  console.log(`语义 getByRole：  v1=${roleV1 ? "命中" : "断裂"} -> v2改版后=${roleV2 ? "命中（零修改稳定通过）" : "断裂"}`);

  console.log("\n=== 实验 3：异步渲染延迟 60ms —— 盲目短等待失败 vs Auto-Waiting 自动轮询通过 ===");
  let toastVisible = false;
  setTimeout(() => { toastVisible = true; }, 60);

  await new Promise((resolve) => setTimeout(resolve, 15));
  console.log(`盲目固定 sleep(15ms) 后立刻断言：toastVisible=${toastVisible}（竞态失败！）`);

  const waitOutcome = await waitForCondition(() => toastVisible, { timeoutMs: 200, pollIntervalMs: 15 });
  console.log(`Auto-Waiting 自动轮询断言：passed=${waitOutcome.passed}（轮询稳定命中，无须手写死等）`);
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`) {
  await runDemo();
}
