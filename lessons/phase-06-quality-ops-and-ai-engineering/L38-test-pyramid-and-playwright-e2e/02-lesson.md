# `L38`：自动化测试金字塔与 Playwright 全栈 E2E 实战

> **所属阶段**：`Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L11（Vitest 单元测试）](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)、[L18（Testing Library 组件测试）](../../phase-02-modern-frontend/L18-testing-library-styles-and-build/02-lesson.md)、[L24（后端集成测试）](../../phase-03-backend-foundations/L24-openapi-and-integration-testing/02-lesson.md)、[L37（P5 结项验收）](../../phase-05-fullstack-monorepo/L37-enterprise-frontend-workbench/02-lesson.md)
> **关联 Demo**：`demos/L38-D01-test-pyramid-and-resilient-locators`、`demos/L38-D02-e2e-auth-reuse-and-trace-lab`
> **关联项目**：`projects/p6-ai-spec-ops-platform`（**本课正式初始化 `P6` 工程骨架**）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **权衡三层测试成本**：能用耗时、定位精度与维护成本说清单元测试、集成测试与端到端测试（E2E）的黄金比例，避免把项目拖垮成“冰淇淋蛋筒反模式”。
- [ ] **写出抗 UI 改版的定位器与自动等待断言**：能在 Playwright 中优先使用 `getByRole`、`getByLabel`、`getByTestId` 语义定位器替代脆弱 CSS/XPath，并用 Auto-Waiting 自动等待彻底消灭 `waitForTimeout`。
- [ ] **落地鉴权复用与失败 Trace 排障**：能使用 `setup` 项目 + `storageState` 实现“一次登录、多用例隔离复用”，并配置 `trace: 'on-first-retry'` 快速还原 CI 失败现场。
- [ ] **初始化 `P6` 并交付多租户 E2E 回归护城河**：完成 `projects/p6-ai-spec-ops-platform` 全栈工作台、Vitest 单元/集成测试、真实 `@playwright/test` 多租户回归套件与 AI E2E 静态反模式审计器。
- [ ] **审查 AI 生成的 E2E 代码隐患**：能一眼揪出 AI 写 E2E 最常见的 4 类反模式并亲手重构。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境正常：

```powershell
node -v; pnpm -v
pnpm run verify:lesson -- L38
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上完 Phase 5，你的 TeamFlow 多租户工作台已经有 44 条 Vitest 单元和内存集成测试全绿。周五下午 5 点，你自信地把“修改登录 Cookie `SameSite` 属性 + 升级工单按钮样式”合入主干。本地单测 0.8 秒全绿，上线 10 分钟后客户群炸了：

1. 浏览器里点击“创建工单”后，Cookie 因为跨域/路径配置偏差根本没带上，接口全部返回 `401`——但之前的内存测试是手写 Header 注入的，压根没经过真实浏览器；
2. 团队紧急补了 80 条浏览器自动化脚本，结果下周前端把按钮颜色从 `bg-blue-600` 改成 `bg-indigo-600`，80 条脚本因为全是 `.card > div:nth-child(2) > button.bg-blue-600` 瞬间红了 62 条，跑一轮还要 18 分钟，大家干脆把测试门禁关掉了。

这就是中大型全栈团队最痛的两个极端：**没有真实浏览器 E2E，就会漏掉前后端串联与浏览器真实行为的致命 Bug；而乱写 E2E，又会让测试套件慢如蜗牛、动不动误报红灯**。今天这节课，我们就用“测试金字塔 + Playwright 最佳实践”彻底解决这个两难问题。

---

## 3. 核心概念精讲

### 3.1 自动化测试金字塔 vs 冰淇淋蛋筒反模式

> **新术语解释**：**端到端测试（End-to-End Testing / E2E）** —— 启动真实浏览器模拟用户完整操作路径（打开页面、输入表单、点击按钮、发送真实 HTTP 请求并渲染响应），从最前端到最后端全链路验收核心业务主流程的自动化测试。

> **新术语解释**：**自动化测试金字塔（Test Pyramid）** —— 按“大量毫秒级单元测试作底座（约 70%）、适量接口/组件集成测试作中层（约 20%）、少量核心主链路 E2E 测试作塔尖（约 10%）”分层配置测试资产的经典成本模型。

> **新术语解释**：**冰淇淋蛋筒反模式（Ice-Cream Cone Anti-Pattern）** —— 与测试金字塔完全倒置的“头重脚轻”结构：底层单测寥寥无几，把大量边界校验、表单分支全堆在最慢、最脆的 E2E 或手工回归里。

**生活化类比**：想象一家汽车制造厂的质量检验体系：
- **单元测试（底座 70%）** = 在零件车间单独测每颗螺丝的承重与刹车片耐磨度。测 1000 颗只要几秒钟，哪颗坏了一秒锁定；
- **集成测试（中层 20%）** = 把发动机、变速箱和传动轴装到台架上联调，确认接口咬合正常；
- **E2E 测试（塔尖 10%）** = 把整车开上真实测试跑道试驾一圈，验证油门、方向盘、仪表盘和刹车联动无误。

如果每次改一颗螺丝都要把整车组装好再开上高速试驾，工厂早破产了——这就是“冰淇淋蛋筒反模式”。

```mermaid
flowchart TD
  subgraph Good["黄金测试金字塔（快、稳、定位准）"]
    direction TB
    G1["塔尖 ~10%：Playwright E2E<br/>仅覆盖核心登录/下单/越权拦截主链路"]
    G2["中层 ~20%：集成与组件测试<br/>HTTP 路由 + 数据库 + Testing Library"]
    G3["底座 ~70%：Vitest 单元测试<br/>纯函数 / 状态机 / 权限矩阵 / 边界校验"]
    G1 --> G2 --> G3
  end

  subgraph Bad["冰淇淋蛋筒反模式（慢、脆、难排错）"]
    direction TB
    B1["顶层 ~70%：海量脆弱 E2E<br/>动辄跑 20 分钟，改样式就大面积误报"]
    B2["中层 ~20%：零散集成测试"]
    B3["底层 ~10%：几乎没有单元测试"]
    B1 --> B2 --> B3
  end
```

> **类比边界提醒**：工厂质检往往由不同车间串联执行，而现代软件 CI 可以同时并行跑单元、集成与 E2E；另外，“E2E 只占约 10%”绝不代表它不重要——恰恰相反，这 10% 守卫的是**系统最值钱、出事就是 P0 事故的核心主链路**。

---

### 3.2 语义定位器与自动等待（消灭脆弱选择器与 `sleep`）

> **新术语解释**：**语义定位器（Semantic Locator）** —— 不靠 CSS 类名或 DOM 嵌套层级，而是像真实用户和屏幕阅读器一样，通过控件的无障碍角色（`getByRole`）、表单标签（`getByLabel`）或显式测试标识（`getByTestId`）查找元素的定位方式。

> **新术语解释**：**自动等待与可操作性检查（Auto-Waiting & Actionability Checks）** —— Playwright 在执行 `click()`、`fill()` 或 Web-First 断言（如 `await expect(locator).toBeVisible()`）前，会自动循环轮询并确认元素已挂载、可见、位置稳定、未被遮挡且处于可用状态，无需开发者手写 `sleep`。

**生活化类比**：
- 用 `.card > div:nth-child(2) > button.btn-blue` 找按钮，就像去餐厅点菜时说：“给我来菜单第 2 页第 3 行蓝色字体的菜”。老板只要换个菜单排版或把字改成紫色，你就立刻点错；
- 用 `page.getByRole("button", { name: "提交工单" })` 就像直接说“来一份宫保鸡丁”——哪怕菜单换了封面、调了顺序，你依然精准点到；
- 至于 `Auto-Waiting`，就像餐厅叫号屏一亮就立刻取餐，而不是不管菜做好没做好都闭眼干等 5 分钟（`waitForTimeout(5000)`）。

> **类比边界提醒**：`getByRole` 依赖前端写出规范的语义化 HTML（例如真正用 `<button>` 而不是 `<div onClick>`）。当同一页面出现多个同名按钮（比如工单列表里每行都有一个“开始处理”）时，Playwright 的**严格模式（Strict Mode）**会主动报错拒绝猜测，此时应先锁定具体行容器再查找按钮，例如：`page.getByTestId("task-row-TF-1001").getByRole("button", { name: "开始处理" })`。

---

### 3.3 `BrowserContext` 隔离与 `storageState` 鉴权复用

> **新术语解释**：**浏览器上下文（`BrowserContext`）** —— 在同一个浏览器进程内以毫秒级开销创建出来的独立“无痕窗口环境”，每个上下文拥有完全隔离的 Cookie、`localStorage` 与缓存，互不串味。

> **新术语解释**：**鉴权状态快照（`storageState`）** —— 将一次成功登录后的 Cookie 与 `localStorage` 序列化保存为 JSON 文件，让后续独立的 `BrowserContext` 启动时直接加载这份登录凭证，从而免去每个用例重复走登录页的耗时。

**生活化类比**：`storageState` 就像进游乐园时在门口刷一次身份证换一张**电子手环**。接下来玩 20 个项目时直接亮手环放行，不用每次都退回大门口重新排队安检。

> **类比边界提醒**：复用 `storageState` 只是复用“门票凭证”，每个 `test(...)` 依然运行在全新的 `BrowserContext` 中，页面内存和临时 DOM 完全隔离。此外，专门测试“未登录重定向”或“另一角色权限”的用例，必须显式清空 `storageState: { cookies: [], origins: [] }`，防止误用默认登录态。

---

### 3.4 失败诊断黑匣子：Trace 与时间旅行回放

> **新术语解释**：**时间旅行追踪（Playwright Trace & Trace Viewer）** —— 当测试失败重试时，Playwright 自动将每一步操作前后的截图、完整可交互 DOM 快照、所有 HTTP 请求/响应以及控制台日志打包为 `trace.zip`，事后可用可视化工具逐帧回放定位故障。

> **新术语解释**：**页面对象模型（Page Object Model / POM）** —— 把同一个页面的核心定位器与常用业务操作（如 `loginAs(email, password)`、`createTask(title)`）封装到独立的类或模块中，当页面文案微调时只需改一处而无需翻修几十个测试文件。

> **新术语解释**：**网络拦截与响应断言（`waitForResponse` & `page.route`）** —— 在真实 E2E 中用 `page.waitForResponse(...)` 精确捕获并断言后端接口状态码与响应体，或在需要模拟第三方支付网关超时/500 时用 `page.route(...)` 按需拦截。

下面用一张时序图串起 Playwright 生产级全栈 E2E 的完整闭环：

```mermaid
sequenceDiagram
  autonumber
  participant Setup as setup 项目 (auth.setup.ts)
  participant File as .playwright/.auth/*.json
  participant Ctx as 独立 BrowserContext (业务用例)
  participant App as 本地全栈服务 (HTML + API)
  participant Trace as 失败黑匣子 (trace.zip)

  Setup->>App: 访问 /login，输入账号密码并 POST /api/v1/auth/login
  App-->>Setup: 200 OK + Set-Cookie (HttpOnly Session)
  Setup->>File: context.storageState() 落盘登录态快照

  Ctx->>File: 启动用例前自动注入 storageState
  Ctx->>App: 直接访问 /workbench（零重复登录）
  Ctx->>App: 填写表单点击提交 -> POST /api/v1/tasks
  App-->>Ctx: 201 Created + 列表刷新渲染新工单
  Ctx->>Ctx: 双重断言：waitForResponse(201) + DOM 可见

  alt 用例失败并触发重试 (trace: on-first-retry)
    Ctx->>Trace: 自动记录逐步骤截图、DOM 快照与网络包
  end
```

---

## 4. 最小化独立 Demo 演练

> 为了不让浏览器二进制下载和复杂业务淹没核心机制，我们先用两个零外部依赖、100% 确定性秒级运行的独立 Demo 把核心原理吃透，再在第 6 节接入真实 `@playwright/test` 浏览器套件。

### 4.1 Demo 1：测试金字塔成本量化与抗脆弱定位器 / Auto-Waiting 实验室

- **所在目录**：`demos/L38-D01-test-pyramid-and-resilient-locators/`
- **本 Demo 只讲透一件事**：定量对比测试金字塔与倒金字塔成本，并直观对比 UI 改版与异步延迟下“脆弱选择器 + `sleep`”与“语义定位器 + Auto-Waiting”的生死差异。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run typecheck
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run test
pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L38-D01-test-pyramid-and-resilient-locators/src/index.ts`：

```ts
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
```

- **第 16–23 行在做什么**：同等 100 条测试用例，倒金字塔（70 条 E2E）单次跑完要 462.2 秒（近 8 分钟），而黄金金字塔（70 条单测 + 20 条集成 + 10 条 E2E）只要 73.4 秒，速度快 6 倍以上，Flaky 排查成本也压降 84%。
- **第 48–57 行为什么加入 `matched.length > 1` 抛错**：这正是 Playwright **Strict Mode（严格模式）** 的核心保护——如果页面上不小心出现两个同名按钮，宁可立刻报错让你缩小容器范围，也绝不静默乱点第一个。
- **第 65–81 行在做什么**：揭示了 Auto-Waiting 的朴素真相——不是魔法，而是“在明确 `timeoutMs` 上限内周期性轮询条件，条件一成立立刻返回，超时则抛出带诊断信息的 `TimeoutError`”。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：把语义 `<button>` 偷懒改成普通 `<div>`**
1. 打开 `demos/L38-D01-test-pyramid-and-resilient-locators/src/index.ts` 第 `41` 行，把 `role: "button"` 临时改成 `role: "div"`。
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run test
   ```
3. **你会看到的真实报错关键词**：
   ```text
   FAIL  src/index.test.ts > L38-D01 测试金字塔与抗脆弱定位器 > UI 样式与 DOM 嵌套改版后，脆弱 CSS 选择器断裂而语义 getByRole 保持稳定
   AssertionError: expected undefined to be 'submit-task-btn' // Object.is equality
   ```
4. **底层启示**：语义定位器不仅防样式改版误报，还天然兼任“无障碍质检员”，一旦有人把按钮降级成不可聚焦的 `<div>`，测试立刻拦截。改回 `"button"` 后继续。

**实验 2：把 Auto-Waiting 超时上限压低到 `20ms`（小于 `60ms` 渲染耗时）**
1. 打开同一文件第 `107` 行，将 `timeoutMs: 200` 临时改为 `timeoutMs: 20`。
2. 运行 `pnpm --filter @ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators run start`。
3. **你会看到的真实报错关键词**：
   ```text
   Error: TimeoutError: Auto-Waiting exceeded 20ms after 2 polls
   ```
4. **底层启示**：Auto-Waiting 会在超时边界干净退出并报告轮询次数，防止 CI 任务无限挂死。改回 `200` 恢复全绿。

---

### 4.2 Demo 2：`storageState` 鉴权复用、全栈双重断言与失败 Trace 黑匣子实验室

- **所在目录**：`demos/L38-D02-e2e-auth-reuse-and-trace-lab/`
- **本 Demo 只讲透一件事**：启动真实 `node:http` 全栈服务（随机端口 `0`，零端口冲突），验证 `storageState` 零重复登录复用、接口 `201` + DOM 双重断言、跨租户 `403` 安全拦截与 Trace 事件流记录。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run typecheck
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run test
pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run start
```

**预期输出：**

```text
=== 实验 1：Auth Setup 生成 storageState，后续 2 个隔离上下文零重复登录复用 ===
storageState 已生成：cookie=session=sess-acme-001 | 登录接口累计调用=1 次

=== 实验 2：复用登录态提交工单 + 接口 201 与页面 DOM 双重断言 ===
接口状态码=201 | DOM 渲染断言=true | 登录接口仍仅调用=1 次

=== 实验 3：跨租户越权访问拦截（403）与 Trace 黑匣子事件回放 ===
跨租户写入响应：HTTP 403 (CROSS_TENANT_FORBIDDEN)
Trace 事件回放： [{"step":"提交工单表单","method":"POST","path":"/api/tasks","status":201,"note":"created=TF-1001"},{"step":"跨租户越权探测","method":"POST","path":"/api/tasks","status":403,"note":"CROSS_TENANT_FORBIDDEN"}]
```

#### 第 2 步：关键代码拆解
打开 `demos/L38-D02-e2e-auth-reuse-and-trace-lab/src/index.ts`（重点看第 87–126 行）：

```ts
export async function runAuthSetup(baseUrl: string): Promise<StorageStateSnapshot> {
  const resp = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "alice@acme.dev", password: "secret-123" }),
  });
  const cookiePair = (resp.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  if (resp.status !== 200 || !cookiePair) throw new Error(`Auth setup failed with HTTP ${resp.status}`);
  return { cookieHeader: cookiePair, savedAtOrigin: baseUrl };
}
```

- `runAuthSetup` 只调用 1 次 `POST /api/login`，从响应头提取 `HttpOnly` Cookie 存入 `StorageStateSnapshot`。
- 随后实验 2（创建工单并拉取 `/workbench` 验证 HTML 渲染）和实验 3（探测跨租户写入 `beta-labs`）都直接携带该快照，`getLoginCallCount()` 始终为 `1`。
- 同时，每一步操作都被追加到 `traceLog`（记录步骤名、HTTP 方法、路径、状态码与业务备注），一旦某步异常，回看这条事件链立刻定位根因。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1：忘记挂载 `storageState` Cookie**
1. 打开 `demos/L38-D02-e2e-auth-reuse-and-trace-lab/src/index.ts` 第 `108` 行与第 `118` 行，把 `cookie: storageState.cookieHeader` 临时改成 `cookie: ""`。
2. 运行 `pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run start`。
3. **你会看到的真实输出变化**：
   ```text
   接口状态码=401 | DOM 渲染断言=false | 登录接口仍仅调用=1 次
   跨租户写入响应：HTTP 401 (UNAUTHENTICATED)
   Trace 事件回放： [{"step":"提交工单表单","method":"POST","path":"/api/tasks","status":401,"note":"created=undefined"},{"step":"跨租户越权探测","method":"POST","path":"/api/tasks","status":401,"note":"UNAUTHENTICATED"}]
   ```
4. **底层启示**：哪怕页面 DOM 没渲染出来，借助 Trace 里的 `status: 401` 你 1 秒就能断定是鉴权 Cookie 没传上，而不是前端模板写坏了。改回原样后继续。

**实验 2：故意注释后端跨租户隔离校验**
1. 打开同一文件第 `61`–`64` 行，注释掉 `if (targetTenantId !== session.tenantId)` 整段检查。
2. 运行 `pnpm --filter @ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab run test`。
3. **你会看到的真实报错关键词**：
   ```text
   FAIL  src/index.test.ts > L38-D02 storageState 鉴权复用与全栈 E2E 闭环 > 已登录 acme-eng 租户试图向 beta-labs 写入工单时被 403 严格拦截
   AssertionError: expected 201 to be 403 // Object.is equality
   ```
4. **底层启示**：安全边界回归测试是防止多租户串数据的最后一道自动化铁闸。取消注释并重跑 `test` 恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **为什么 Playwright 比传统 Selenium 更快更稳？**
   - 传统 WebDriver 每次点击、查元素都要走一轮 HTTP 请求-响应；而 Playwright 通过**持久化 WebSocket 双向长连接**直接对接浏览器底层调试协议（如 Chromium 的 CDP），能实时监听 DOM 变更、网络事件与页面导航，延迟降低一个数量级。
2. **为什么 Playwright 敢让每个用例都开独立环境而不卡顿？**
   - 启动一个全新浏览器进程（`browser`）需要几百毫秒到数秒；但 Playwright 只启动 1 个浏览器进程，为每个用例创建轻量级 **`BrowserContext`**（约 10–30 毫秒），既实现了 100% 的 Cookie/Storage 隔离，又保持了极高的并发吞吐。
3. **Auto-Waiting 底层到底检查了哪 6 件事？**
   - 当你执行 `await page.getByRole("button", { name: "创建工单" }).click()` 时，Playwright 不会傻傻直接发鼠标事件，而是先自动确认目标元素：① 已挂载在 DOM 树（Attached）；② 肉眼可见（Visible，宽高非 0 且非 `display:none`）；③ 动画已静止、坐标不再漂移（Stable）；④ 没有被弹窗/Loading 遮罩层挡住（Receives Events）；⑤ 未被 `disabled` 禁用（Enabled）；⑥ 仅匹配唯一 1 个元素（Strict Mode）。
   - 这也是为什么 **`{ force: true }` 是高危禁令**：它直接跳过上述检查硬点坐标，可能让一个“真实用户根本点不到的被遮挡按钮”在测试里假装通过！
4. **为什么企业级 E2E 必须坚持“接口 + DOM 双重断言”？**
   - 仅断言前端 DOM 容易被乐观更新或假数据骗过（比如接口其实报了 500，但前端忘了回滚列表）；仅断言接口则测不出前端渲染崩溃或 Cookie 没写入浏览器。把 `page.waitForResponse(...)` 与 `expect(locator).toContainText(...)` 配对使用，才能真正锁死全栈闭环。

---

## 6. 实战项目集成（正式初始化 `projects/p6-ai-spec-ops-platform/`）

从本课起，我们正式开启 **Phase 6 终极实战项目 `P6`（`projects/p6-ai-spec-ops-platform`）**。它承接 `P5` 的多租户工单业务领域，但在工程维度上全面升级为生产级交付、性能排查与 AI Spec 驱动工作台。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p6-ai-spec-ops-platform/package.json` | 声明 `@ts-expert/p6-ai-spec-ops-platform`、`@playwright/test`、`zod` 与全套测试脚本 |
| `新增` | `projects/p6-ai-spec-ops-platform/tsconfig.json` | 继承根 `tsconfig.base.json`，同时严格类型检查 `src/`、`e2e/` 与 `playwright.config.ts` |
| `新增` | `projects/p6-ai-spec-ops-platform/vitest.config.ts` | 显式限定 Vitest 仅运行 `src/**/*.test.ts` 并排除 `e2e/**`，避免误扫 Playwright `.spec.ts` |
| `新增` | `projects/p6-ai-spec-ops-platform/.gitignore` | 忽略 `.playwright/` 认证态文件与 `test-results/`、`playwright-report/` 诊断产物 |
| `新增` | `projects/p6-ai-spec-ops-platform/AGENTS.md` | `P6` 项目级 AI 工程宪法（第 1 节：测试金字塔与 Playwright E2E 红线） |
| `新增` | `projects/p6-ai-spec-ops-platform/README.md` | `P6` 项目说明与本地运行/测试/Trace 回放指南 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/domain/task-ops.ts` | 多租户工单领域服务与 6 态 FSM（`acme-eng`/`beta-labs`、`owner`/`member`/`viewer` 鉴权与隐蔽 404） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/server/app-server.ts` | 可独立启动的全栈 HTTP + 语义化 HTML 工作台服务（`/login`、`/workbench` 与 `/api/v1/*`） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/server/start.ts` | 供 Playwright `webServer` 自动拉起的服务启动入口 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/e2e-kit/e2e-audit.ts` | AI 生成 E2E 测试静态反模式审计器（拦截 `waitForTimeout`、脆弱选择器、`force:true`、缺断言） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/p6-l38.test.ts` | 测试金字塔底层单测 + 中层本地 HTTP 全栈集成测试 + 自审 `e2e/` 目录 0 违规门禁 |
| `新增` | `projects/p6-ai-spec-ops-platform/playwright.config.ts` | 生产级 Playwright 配置（`setup` 依赖编排、`storageState`、`trace: "on-first-retry"`、`webServer`） |
| `新增` | `projects/p6-ai-spec-ops-platform/e2e/auth.setup.ts` | 一次登录并生成 `.playwright/.auth/acme-member.json` 的前置鉴权脚本 |
| `新增` | `projects/p6-ai-spec-ops-platform/e2e/tenant-workflow.spec.ts` | 核心多租户 E2E 回归套件（创建工单、状态流转、跨租户 403/404、`viewer` 只读拦截、未登录重定向） |

### 关键实现解析

1. **生产级 `playwright.config.ts` 的 4 个核心配置**（`projects/p6-ai-spec-ops-platform/playwright.config.ts`）：
   ```ts
   use: {
     baseURL: "http://127.0.0.1:4178",
     trace: "on-first-retry",       // 成功不占磁盘，首次失败重试自动录制黑匣子
     screenshot: "only-on-failure", // 失败自动截屏
     video: "retain-on-failure",    // 失败自动保留录像
   },
   webServer: {
     command: "pnpm run start:server",
     url: "http://127.0.0.1:4178/api/v1/health",
     reuseExistingServer: !process.env["CI"],
     timeout: 15_000,
   },
   projects: [
     { name: "setup", testMatch: /.*\.setup\.ts/ },
     {
       name: "chromium",
       use: { ...devices["Desktop Chrome"], storageState: ACME_AUTH_FILE },
       dependencies: ["setup"], // 确保先跑完一次登录，再启动所有业务用例
     },
   ],
   ```
2. **AI 生成 E2E 静态门禁（`src/e2e-kit/e2e-audit.ts`）**：
   我们在 `src/p6-l38.test.ts` 里专门加了一条自我审计测试：读取本项目真实的 `e2e/auth.setup.ts` 与 `e2e/tenant-workflow.spec.ts`，要求 `auditPlaywrightTestSource(source)` 必须返回空数组 `[]`。这样只要以后任何人或 AI 偷偷塞进一句 `waitForTimeout(2000)` 或 `.locator("div > div:nth-child(2)")`，毫秒级 Vitest 单测就会立刻亮红灯拦下！

### 项目级验收命令

```powershell
# 1. 类型检查（覆盖 src/、e2e/ 与 playwright.config.ts）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. 运行 Vitest 测试金字塔底层/中层与 E2E 静态审计门禁（5 条全绿）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test

# 3. 校验 Playwright 发现的全部 6 条真实 E2E 用例（1 条 setup + 5 条 chromium）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e:list

# 4. 首次运行真实浏览器 E2E 前，按需下载当前 Playwright 版本匹配的 Chromium（一次性操作）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform exec playwright install chromium

# 5. 运行真实浏览器全栈 Playwright E2E（失败时可用 npx playwright show-trace 查看黑匣子）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：`Error: strict mode violation: getByRole('button', { name: '开始处理' }) resolved to 2 elements`
- **根因解析**：页面工单列表里有多行工单，每行都有一个叫“开始处理”的按钮。Playwright 严格模式拒绝替你猜要点哪一行，所以主动抛错。
- **一步步修复法**：
  1. 给每行工单容器加上唯一的 `data-testid="task-row-${task.id}"`；
  2. 在测试里先锁定目标行，再在行内查找按钮：`await page.getByTestId("task-row-TF-1001").getByRole("button", { name: "开始处理" }).click()`。

### Q2：在同一个包里同时装了 Vitest 和 Playwright，跑 `vitest run` 时报 `Playwright Test did not expect test.describe() to be called here`
- **根因解析**：Vitest 默认会扫描整个仓库所有 `*.test.ts` 和 `*.spec.ts` 文件，结果把 `e2e/*.spec.ts` 当成 Vitest 用例加载了，导致 Playwright 的 `test.describe()` 在非 Playwright 运行器环境中报错。
- **一步步修复法**：
  1. 在项目根目录新建 `vitest.config.ts`；
  2. 显式配置 `test: { include: ["src/**/*.test.ts"], exclude: ["e2e/**", "node_modules/**"] }`，让 Vitest 与 Playwright 各司其职。

### Q3：`Error: browserType.launch: Executable doesn't exist at .../chrome-headless-shell.exe`
- **根因解析**：`pnpm install` 只会安装 `@playwright/test` 的 Node.js 包，为了避免每个项目重复下载几百 MB，Playwright 不会自动下载对应版本的浏览器二进制文件（或者你升级了 Playwright 版本，本地旧缓存版本号不匹配）。
- **一步步修复法**：
  1. 执行 `pnpm --filter @ts-expert/p6-ai-spec-ops-platform exec playwright install chromium` 下载匹配的 Chromium；
  2. 在 GitHub Actions 等 CI 环境中，同样把 `pnpm exec playwright install --with-deps chromium` 写入 E2E Job 步骤中。

### Q4：测试在本地 100% 绿，一到 CI 就随机报 `TimeoutError: locator.click: Timeout 5000ms exceeded`
- **根因解析**：通常是两类原因之一：① 代码里混进了 `waitForTimeout(1000)` 赌本地网速快，到了 CI 机器负载高时接口慢了 200ms 就挂；② 前端接口返回了 401/500 导致按钮根本没渲染出来。
- **一步步修复法**：
  1. 先删除所有 `waitForTimeout`，改用 `page.waitForResponse(...)` 和 Web-First 断言；
  2. 确保 `playwright.config.ts` 开启了 `trace: "on-first-retry"`，从 CI 产物下载 `trace.zip` 并执行 `pnpm exec playwright show-trace trace.zip`，打开 Network 与 Snapshot 面板 10 秒内即可定位真凶。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：某团队刚接入 Playwright，测试负责人提议：“把表单的 30 种邮箱格式校验、6 态状态机的 36 种合法/非法流转组合全部写成 Playwright E2E，删掉单元测试省得维护两套。”请指出这个方案的 2 个核心致命问题，并给出合理分层方案。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **反馈极慢且维护成本爆炸（冰淇淋蛋筒反模式）**：30 种格式 + 36 种状态流转在 Vitest 单元测试里跑完不到 0.1 秒，但塞进真实浏览器 E2E 要跑好几分钟，且页面任何文案/布局微调都会导致几十条用例同时误报；
  2. **故障定位精度暴跌**：当某条 E2E 报红时，你无法立刻判断是前端校验、网络超时、登录态失效还是状态机逻辑写错。
- **合理分层**：把 30 种格式与 36 种状态转移全放进毫秒级 **Vitest 单元测试**（底座），API 状态码映射放进 **HTTP 集成测试**（中层），Playwright E2E（塔尖）只需保留 3–5 条高价值全栈主链路（登录、核心创建与流转、关键权限越权拦截）。

</details>

**题 2**：为什么说“在 `setup` 项目里生成 `storageState` 并被 10 个 E2E 用例复用”既能大幅提速，又不会让这 10 个用例的浏览器状态互相污染？在测试“未登录重定向”用例时要注意什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  - `storageState` 只是把一次登录后的 Cookie/`localStorage` 凭证存成 JSON 文件；Playwright 运行每个 `test(...)` 时依然会为其创建全新的独立 **`BrowserContext`**，只是把同一份凭证注入进去，因此各用例的页面 DOM、内存变量与标签页完全隔离，同时省去了 9 次重复登录开销。
  - 测试“未登录重定向”或“切换为 `viewer` 只读角色”的用例，必须在用例或 `test.describe` 上显式声明 `test.use({ storageState: { cookies: [], origins: [] } })`（或通过 `browser.newContext({ storageState: { cookies: [], origins: [] } })` 创建干净上下文），否则会默认继承管理员登录态导致测试失效。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面是一段 AI 帮新人写的 Playwright 用例，里面暗藏了 **4 处工程反模式**。请逐一揪出并给出符合企业级规范的重写版本：

```ts
test("创建工单", async ({ page }) => {
  await page.goto("/workbench");
  await page.locator("main > form > div:nth-child(1) > input").fill("修复告警");
  await page.locator("//button[contains(@class, 'btn-primary')]").click({ force: true });
  await page.waitForTimeout(3000);
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **4 处隐患**：
  1. `main > form > div:nth-child(1) > input` 与 `//button[contains(@class, 'btn-primary')]`：脆弱的 DOM 层级与样式类名 XPath 选择器，改版即断；
  2. `{ force: true }`：绕过 Playwright 可操作性检查，会掩盖按钮被禁用或被弹窗遮挡的真实 Bug；
  3. `page.waitForTimeout(3000)`：盲目死等 3 秒，既拖慢 CI 又在接口超过 3 秒时触发 Flaky 失败；
  4. **全程没有任何 `expect(...)` 断言**：哪怕接口返回 500、页面白屏，这条测试依然会报“通过”（永真假测试）。
- **推荐重写**：
```ts
test("创建工单并完成接口与 DOM 双重断言", async ({ page }) => {
  await page.goto("/workbench");
  await page.getByLabel("工单标题").fill("修复告警");

  const respPromise = page.waitForResponse(
    (resp) => resp.url().includes("/api/v1/tasks") && resp.request().method() === "POST",
  );
  await page.getByRole("button", { name: "创建工单" }).click();

  const resp = await respPromise;
  expect(resp.status()).toBe(201);
  await expect(page.getByRole("list", { name: "工单列表" })).toContainText("修复告警");
});
```

</details>

**题 4**：运行下面这行 Playwright 代码时，报错 `strict mode violation: getByRole('button', { name: '删除' }) resolved to 3 elements`。请问这是为什么？应该如何最小化修复？

```ts
await page.getByRole("button", { name: "删除" }).click();
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **原因**：页面上同时存在 3 个名为“删除”的按钮（例如 3 行记录各有一个删除按钮），Playwright 严格模式拒绝猜测你要点哪一个。
- **最小修复**：先用唯一的行容器（如 `getByTestId("task-row-TF-1001")` 或 `getByRole("listitem").filter({ hasText: "TF-1001" })`）缩小定位范围，再链式调用 `.getByRole("button", { name: "删除" }).click()`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p6-ai-spec-ops-platform/e2e/tenant-workflow.spec.ts` 中，新增一条安全/不变量回归用例：向 `/api/v1/tasks/TF-1001/transition` 发送 `{ action: "block" }`（不填 `reason`），断言服务端返回 `422` 且 `code === "BLOCKED_REASON_REQUIRED"`；再补填 `{ action: "block", reason: "等待上游证书签发" }`，断言返回 `200` 且响应体 `status === "blocked"`，最后运行 `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test` 确保静态审计 0 违规。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 复用当前用例已注入的 `acme-eng` 认证态 `page.request` 直接验证状态机不变量契约；
  2. 先测负向（缺原因被 `422` 拦截），再测正向（带原因 `200` 成功）；
  3. 跑 `typecheck` 和 `test`（自动触发 `e2e-audit.ts` 审计）确认零违规。
- **参考实现**：
```ts
test("状态机不变量：流转至 blocked 缺原因被 422 拦截，补填原因后 200 成功", async ({ page }) => {
  const missingReason = await page.request.post("/api/v1/tasks/TF-1001/transition", {
    data: { action: "block" },
  });
  expect(missingReason.status()).toBe(422);
  const errBody = (await missingReason.json()) as { code: string };
  expect(errBody.code).toBe("BLOCKED_REASON_REQUIRED");

  const withReason = await page.request.post("/api/v1/tasks/TF-1001/transition", {
    data: { action: "block", reason: "等待上游证书签发" },
  });
  expect(withReason.status()).toBe(200);
  const okBody = (await withReason.json()) as { status: string; blockedReason: string };
  expect(okBody.status).toBe("blocked");
  expect(okBody.blockedReason).toBe("等待上游证书签发");
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **牢记 70 / 20 / 10 测试金字塔**：单测保逻辑与边界，集成测保接口与数据，Playwright E2E 只守最核心的端到端主链路与安全红线。
2. **定位器按“语义优先”选型**：`getByRole` / `getByLabel` > `getByTestId` >> 永远远离脆弱的 CSS 类名与深层 XPath。
3. **彻底戒掉 `waitForTimeout` 与 `{ force: true }`**：把时序交给 Playwright Auto-Waiting、Web-First 断言和 `waitForResponse`。
4. **用 `storageState` 加速、用 `BrowserContext` 隔离、用 `trace: 'on-first-retry'` 排障**：让 E2E 既跑得快、又不串味、挂了还能看黑匣子录像。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **自动化测试金字塔（Test Pyramid）** | 底层大量快单测、中层适量集成测、塔尖少量核心 E2E 的分层测试成本模型 |
| **冰淇淋蛋筒反模式（Ice-Cream Cone Anti-Pattern）** | 单测极少、全靠海量慢而脆的 E2E 或手工测试兜底的倒三角反模式 |
| **端到端测试（End-to-End Testing / E2E）** | 在真实浏览器里模拟用户完整点击、输入与真实网络请求的全链路自动化测试 |
| **语义定位器（Semantic Locator）** | 按无障碍角色、标签文字或显式 `data-testid` 找元素的抗改版定位方式 |
| **自动等待与可操作性检查（Auto-Waiting & Actionability Checks）** | 操作前自动轮询确认元素可见、稳定、未被遮挡且可点击的内置机制 |
| **浏览器上下文（`BrowserContext`）** | 同进程内毫秒级创建的独立“无痕会话容器”，彻底隔离用例间 Cookie 与存储 |
| **鉴权状态快照（`storageState`）** | 一次登录后导出的 Cookie/`localStorage` JSON 快照，供后续用例免重复登录复用 |
| **时间旅行追踪（Playwright Trace & Trace Viewer）** | 失败时录制的含截图、DOM 快照、网络与日志的诊断黑匣子与逐帧回放器 |
| **页面对象模型（Page Object Model / POM）** | 将同页面的定位器与高频动作封装成独立模块以降低维护成本的测试分层模式 |

### 本课 AI 辅助学习/开发守则（阶段三 · 企业实战期）
- **推荐这样用 AI（可直接复制的 Prompt）**：
  > “请基于 `projects/p6-ai-spec-ops-platform/AGENTS.md` 中的 Playwright E2E 红线，为 `/workbench` 编写 1 条覆盖‘创建工单 → 流转状态 → 越权拦截’的 Playwright 测试。硬性要求：① 只允许使用 `getByRole` / `getByLabel` / `getByTestId`；② 严禁出现 `waitForTimeout` 和 `{ force: true }`；③ 必须同时断言 HTTP 响应状态码（`waitForResponse`）与页面 DOM 结果。生成后请说明如何用 `e2e-audit.ts` 验证 0 违规。”
- **本课严禁这样用 AI**：
  - ❌ 直接把页面 HTML 贴给 AI 让它“随便写个能跑通的 Playwright 脚本”，不审查就合入大量 CSS 选择器和 `waitForTimeout(3000)`；
  - ❌ 遇到 E2E 失败就让 AI 加 `{ force: true }` 或删掉断言来“凑绿灯”。

### 下节预告
测试护城河建好了，但如果系统功能 100% 正确、测试全绿，上线后一遇流量高峰却**内存一路飙涨直到 OOM 崩溃**，或者**接口突然卡死 5 秒不响应**，你该从哪下手？下一课 **`L39`：全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析**，我们将亲手制造内存泄漏与 CPU 阻塞，用诊断工具把真凶抓个正着！
