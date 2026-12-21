# Step 1 单课深度分析文档：`L38` - `自动化测试金字塔与 Playwright 全栈 E2E 实战`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` |
| **课号与目录** | `L38` / `lessons/phase-06-quality-ops-and-ai-engineering/L38-test-pyramid-and-playwright-e2e/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p6-ai-spec-ops-platform`（**本课正式初始化 `P6` 工程骨架**，承接 `P5` 生产化延伸并落地多租户工单创建/流转/权限拦截主链路 Playwright E2E 回归套件与测试质量门禁） |
| **前序依赖课程** | `L11`（Vitest AAA 单元测试）、`L18`（Testing Library 面向用户行为断言与 `waitFor` 防 Flaky Test）、`L24`（`fastify.inject()` 后端集成测试与测试数据隔离）、`L33`–`L37`（`P5` 6 态 FSM、多租户隔离、权限定位与前后端契约） |
| **本课明确不讲（Scope Out）** | 1. Node.js 内存泄漏 Heap Snapshot、事件循环阻塞与 Lighthouse/Core Web Vitals 性能剖析（留待 `L39`）；<br/>2. Docker 多阶段镜像瘦身与 GitHub Actions 完整 CI/CD 流水线编排（留待 `L40`）；<br/>3. 完整 Spec/Rules 驱动开发与 AI PR 安全治理总成（留待 `L41`）；<br/>4. 视觉像素截图比对（Visual Regression / Percy）与移动端真机 Appium 测试（属专项方向，本课聚焦 Web 全栈核心主链路 E2E）。 |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能权衡测试分层成本**：能用具体耗时、排查成本与维护成本说清单元测试、集成测试与端到端测试（E2E）的黄金比例（约 `70% / 20% / 10%`），并指出“把所有用例全写成 E2E”为何会演变成缓慢且脆弱的“冰淇淋蛋筒反模式”。
2. **能编写抗 UI 改版的定位器与自动等待断言**：能在 Playwright 中优先选用 `getByRole` / `getByLabel` / `getByTestId` 语义定位器替代脆弱的 CSS 类名与绝对 XPath，并用自动等待（Auto-Waiting）+ Web-First 断言替代 `waitForTimeout(3000)` 硬编码等待。
3. **能落地鉴权状态复用与失败 Trace 定位**：能使用 Playwright `setup` 项目 + `storageState` 实现“一次登录、多用例复用”，并配置 `trace: 'on-first-retry'` 与 `screenshot: 'only-on-failure'`，借助时间旅行 Trace 精准定位网络接口失败与 DOM 异常。
4. **能初始化 `P6` 并交付多租户 E2E 回归护城河**：能搭建 `projects/p6-ai-spec-ops-platform`（含可运行本地全栈工单工作台服务、真实 `@playwright/test` 多租户 E2E 套件与 E2E 反模式静态审计器），通过全部类型检查、单元测试与 E2E 校验。
5. **能审查 AI 生成的 E2E 测试隐患**：能一眼揪出 AI 写 E2E 时最爱塞入的 3 类“定时炸弹”（脆弱 CSS/XPath 选择器、`waitForTimeout` 死等、只测页面假象不校验接口与权限边界）并亲手重构。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：测试金字塔与成本权衡<br/>Unit 70% / Integration 20% / E2E 10%"] --> K2["核心点 2：Playwright 语义定位器<br/>与自动等待机制 (Auto-Waiting)"]
  K2 --> K3["核心点 3：BrowserContext 隔离与<br/>storageState 鉴权状态复用"]
  K3 --> K4["核心点 4：网络响应断言与<br/>失败 Trace 时间旅行定位"]
  K4 --> K5["核心点 5：P6 多租户 E2E 套件落地<br/>与 AI 生成 E2E 反模式审计"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 自动化测试金字塔 vs 冰淇淋蛋筒反模式（耗时、定位精度、维护成本量化） | `L2 抽象模型` | 汽车工厂质检类比 + Mermaid 金字塔对照图 + 量化耗时模拟实验 | `是`（`D01`） |
| 2 | 脆弱 CSS/XPath 选择器 vs 语义定位器（`getByRole`/`getByLabel`/`getByTestId`）与硬编码 `sleep` vs Auto-Waiting | `L3 反直觉陷阱` | 餐厅叫号类比 + UI 改版断裂对比实验 + 动手改错实验 | `是`（`D01`） |
| 3 | `BrowserContext` 独立隔离与 `storageState` 鉴权复用（一次登录多用例免重复走登录页） | `L2 抽象模型` | 游乐园手环类比 + 序列图 + 真实本地 HTTP 全栈 Cookie 复用实验 | `是`（`D02`） |
| 4 | 全栈 E2E 闭环（登录 → 表单提交 → 接口与页面双重断言 → 跨租户越权拦截）与失败 Trace 事件快照 | `L3 反直觉陷阱` | 飞机黑匣子类比 + 真实本地服务器 E2E + 失败自动落盘 Trace 实验 | `是`（`D02`） |
| 5 | `P6` 真实 `@playwright/test` 配置、Page Object / E2E 套件落地与 AI E2E 代码反模式审计 | `L2 抽象模型` | 项目级实战集成 + 静态审计红线门禁 | `否`（落入 `P6` 项目） |

---

## 4. 弱基础学员认知盲区与卡点剖析（至少 3 条）

### 盲区 1：“既然 E2E 最接近真实用户，那把所有测试都写成 E2E 不就最省心、最保险吗？”
- **错误直觉**：很多初学者刚见识到浏览器自动点按钮的神奇效果，就会觉得单元测试和集成测试都是“多此一举”，恨不得把金额计算、权限矩阵、表单边界全塞进 E2E 测试里。
- **高频卡壳场景**：当把 200 条用例全写成 E2E 后，CI 跑一次动辄 25 分钟；随便一个接口慢了 300 毫秒或按钮改了个样式名就红成一片，排查半天才发现只是金额舍入函数少了个 `Math.round`，团队最终因为受不了慢和误报把整套 E2E 直接删掉。
- **生活化类比**：造一辆汽车时，**单元测试**是在零件车间测每颗螺丝和刹车片的承重（1 秒测完，坏了立刻知道是哪颗螺丝）；**集成测试**是把发动机和变速箱装到台架上联调；**E2E 测试**则是把整车开上真实高速路试驾一圈。你绝不会每换一颗螺丝都把整车组装好再开上高速去测它有没有滑丝。
- **类比边界提醒**：工厂零件质检和高速试驾往往由不同团队分阶段执行，而软件的单元测试、集成测试和 E2E 测试都由同一套代码仓库的 CI 自动化并行触发；此外，E2E 虽然只占总数约 10%，但它覆盖的是**核心赚钱/安全主链路**，并不是“可有可无”。

### 盲区 2：“用浏览器 DevTools 右键 Copy selector 得到的 `.btn-primary > div:nth-child(2)` 最省事，测试报错了加一行 `await page.waitForTimeout(3000)` 就稳了！”
- **错误直觉**：觉得选择器越具体越准（比如把整串 `div > div > button.bg-blue-600` 抄进去），或者看到“元素还没渲染出来就点了”报错时，本能地塞一个 `sleep(3000)` 硬等 3 秒。
- **高频卡壳场景**：前端同学只是把按钮颜色从 `bg-blue-600` 改成 `bg-indigo-600` 或多包了一层布局 `<div>`，功能完全正常，E2E 却大面积红灯；而 `waitForTimeout(3000)` 在本机跑得飞快，一到资源紧张的 CI 机器上第 3.1 秒接口才回来，测试就会随机失败（Flaky Test），就算正常时也白白浪费 3 秒。
- **生活化类比**：语义定位器（`getByRole('button', { name: '提交工单' })`）就像去餐厅按**餐品名称**点菜（“来一份宫保鸡丁”），哪怕菜单换了封面颜色、换了页码，你依然点得到；而 CSS/XPath 路径定位就像说“给我来第 2 页第 3 行蓝色字体那道菜”，菜单一改版立刻点错。至于 Auto-Waiting，就像叫号机亮灯就立刻取餐，而不是不管做好没做好都在原地干等 10 分钟。
- **类比边界提醒**：`getByRole` 依赖正确的语义化 HTML（例如真正用 `<button>` 而不是 `<div onClick>`）和无障碍名称（Accessible Name）；如果页面里同时出现两个同名按钮（比如两行工单各有一个“查看”），就需要配合容器范围限定（如 `row.getByRole(...)`）或 `data-testid` 精确消歧。

### 盲区 3：“每个 E2E 测试都从登录页重新输入账号密码最干净，而且只要页面没报错就说明全栈没问题”
- **错误直觉**：认为每个 `test(...)` 都重复走一遍“打开 `/login` → 填邮箱密码 → 点登录 → 等跳转”最规范；同时只断言按钮能点、页面没白屏，忽略了 HTTP 状态码、后端权限兜底和真实数据是否入库。
- **高频卡壳场景**：30 个 E2E 用例重复登录 30 次，白白消耗几十秒且极易触发登录接口限流；更危险的是，前端就算隐藏了“归档”按钮，攻击者或越权租户直接发 HTTP 请求可能依然返回 `200`，仅靠点界面根本测不出后端权限漏洞。
- **生活化类比**：`storageState` 就像进游乐园时在门口刷一次身份证换一张**电子手环**（保存 Cookie 与 `localStorage` 快照），后面玩 20 个项目时直接亮手环放行，不用每次都退回大门口重新排安检队；而全栈 E2E 断言既要看“游乐园屏幕显示入园成功”（DOM 断言），也要核对“后台闸机记录确实记了一笔合法入园且拒绝了假手环”（接口状态码 + 越权拦截断言）。
- **类比边界提醒**：复用 `storageState` **绝不等于多个用例共享同一块脏数据**！每个用例依然运行在 Playwright 独立隔离的 `BrowserContext`（相当于全新无痕浏览器窗口）中，只是注入了相同的登录态凭证；而且专门测试“登录页本身”或“未登录重定向”的用例，必须显式清空 `storageState: { cookies: [], origins: [] }`。

### 盲区 4：“CI 上 E2E 突然挂了，但我本地怎么跑都是绿的，根本无从下手！”
- **错误直觉**：以为 E2E 在无头模式（Headless）下失败就只能盲猜，或者往代码里狂加 `console.log` 再反复推代码到 CI 试错。
- **高频卡壳场景**：CI 服务器没有显示器，命令行只吐出一行 `Timeout 5000ms exceeded waiting for locator(...)`，学员根本不知道那一瞬间页面上是 500 报错、弹了登录过期窗，还是请求根本没发出去。
- **生活化类比**：Playwright 的 **Trace（时间旅行追踪包）** 就像飞机的**黑匣子**：平时正常飞行不占额外磁盘，一旦发生故障重试（`trace: 'on-first-retry'`），立刻把每一步点击前后的画面截图、DOM 快照、网络请求/响应体和控制台报错全部打包成 `trace.zip`，事后像看录像带一样逐帧回放定位真凶。
- **类比边界提醒**：Trace 文件里会完整记录请求头、Cookie 与响应体，因此**绝对不能**把含真实生产密码或密钥的 Trace 上传到公开仓库；而且为了节省 CI 存储空间，生产推荐配置 `trace: 'on-first-retry'` 而非对所有成功用例全量开启 `trace: 'on'`。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用零外部浏览器/外网依赖设计，保证 `pnpm run verify:lesson -- L38` 与 `pnpm run verify:all` 在任何环境下 100% 确定性秒级通过；真实 `@playwright/test` 浏览器 E2E 套件与配置则完整落盘于 `projects/p6-ai-spec-ops-platform`。

### Demo 1：`demos/L38-D01-test-pyramid-and-resilient-locators/`
- **包名**：`@ts-expert/demo-l38-d01-test-pyramid-and-resilient-locators`
- **单一教学目标**：量化对比“倒金字塔 vs 黄金测试金字塔”的反馈耗时与维护成本，并在真实 HTML 结构改版与异步延迟下对比“脆弱 CSS 选择器 + 硬编码 `sleep`”与“语义定位器（`getByRole`/`getByLabel`/`getByTestId`）+ Auto-Waiting 自动重试”的抗脆弱差异。
- **剥离的噪音与预计规模**：剥离数据库、真实浏览器进程与业务路由，仅用纯 TypeScript 实现轻量化金字塔成本计算器、HTML 控件解析定位器与可配置延迟的异步状态渲染器；核心源码 `src/index.ts` 控制在 ~115 行，配 `src/index.test.ts`（3 条 Vitest 单测）。
- **核心验证脚本**：`pnpm run verify:lesson -- L38`
- **预期输出结构**：
  - `=== 实验 1：倒金字塔（冰淇淋蛋筒）vs 黄金测试金字塔成本对比 ===`
  - `=== 实验 2：UI 样式与嵌套结构改版 —— 脆弱 CSS 选择器断裂 vs 语义定位器零修改通过 ===`
  - `=== 实验 3：接口延迟 60ms —— 盲目短等待失败 vs Auto-Waiting 自动轮询通过 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `src/index.ts` 的 `SIMULATED_UI_V2_CONTROLS` 中，将“提交工单”按钮的 `role` 从 `"button"` 误改为 `"div"`（模拟前端偷懒用 `<div onClick>` 代替语义化 `<button>`）。
  - **预期触发**：运行 `start` 或 `test` 时，`getByRole(v2, "button", "提交工单")` 返回 `null`，语义定位器立刻报“未找到语义按钮”，暴露可访问性退化。
  - **教学领悟**：语义定位器不仅让测试抗样式改版，还能反向逼迫前端写出符合无障碍标准的语义化 HTML。
  - **实验 2 动作**：在 `waitForCondition` 调用处将 `timeoutMs` 从 `200` 改为 `20`（小于异步渲染耗时 `60ms`）。
  - **预期触发**：Auto-Waiting 轮询超时并抛出明确的超时错误（含已尝试次数与等待毫秒数），而非静默通过或卡死。
  - **教学领悟**：理解 Playwright Auto-Waiting 的本质是“带超时上限的确定性轮询 + 清晰超时诊断”，而不是无限死等。

### Demo 2：`demos/L38-D02-e2e-auth-reuse-and-trace-lab/`
- **包名**：`@ts-expert/demo-l38-d02-e2e-auth-reuse-and-trace-lab`
- **单一教学目标**：启动真实本地全栈微型 HTTP 服务器（同时提供 HTML 表单页、`HttpOnly` Cookie 登录接口、工单创建 API 与多租户鉴权），演练 `storageState` 一次登录多用例复用、全栈“表单提交 + HTTP 状态码 + 页面 DOM”双重断言、跨租户越权 `403` 拦截以及失败时自动记录结构化 Trace 事件流。
- **剥离的噪音与预计规模**：使用 Node.js 内置 `node:http` 监听随机空闲端口（`port: 0`），运行结束自动 `server.close()`，零外部依赖、零端口冲突；核心源码 `src/index.ts` 控制在 ~118 行，配 `src/index.test.ts`（3 条 Vitest 测试）。
- **核心验证脚本**：`pnpm run verify:lesson -- L38`
- **预期输出结构**：
  - `=== 实验 1：Auth Setup 生成 storageState，后续 2 个隔离上下文零重复登录复用 ===`
  - `=== 实验 2：登录态表单创建工单 + 页面 DOM 与接口 201 双重断言 ===`
  - `=== 实验 3：跨租户越权访问拦截（403）与失败 Trace 事件黑匣子回放 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `src/index.ts` 创建工单请求中故意清空注入的 `storageState.cookieHeader`（模拟忘记挂载鉴权状态）。
  - **预期触发**：全栈接口返回 `401 Unauthorized`，步骤断言立刻失败并自动输出结构化 Trace 事件链（精确标出失败步骤、HTTP 状态码与响应体）。
  - **教学领悟**：亲眼验证 `storageState` 凭证传递机制与 Trace 黑匣子如何在 3 秒内定位“为什么操作失败”。
  - **实验 2 动作**：在服务端 `POST /api/tasks` 路由中故意注释掉 `session.tenantId !== targetTenantId` 跨租户校验分支。
  - **预期触发**：越权拦截用例从预期 `403` 变成返回 `201`，E2E 安全回归测试立刻亮红灯拦截。
  - **教学领悟**：领悟为什么企业级全栈 E2E 必须同时覆盖“正向主链路”和“负向安全/权限边界”。

---

## 6. 实战项目增量规划（Phase 6 · 正式初始化 `P6`）

- **目标项目**：`projects/p6-ai-spec-ops-platform/`（**本课正式初始化项目骨架**，并在 L38–L42 逐课迭代交付）
- **拟新增文件清单**：
  - `[新增]` `projects/p6-ai-spec-ops-platform/package.json` — 包名 `@ts-expert/p6-ai-spec-ops-platform`，声明 `@playwright/test@^1.51.1`、`zod@^3.24.2` 依赖，提供 `typecheck`、`test`、`start:server`、`test:e2e`、`test:e2e:list` 脚本。
  - `[新增]` `projects/p6-ai-spec-ops-platform/tsconfig.json` — 继承 `../../tsconfig.base.json`，覆盖 `src/`、`e2e/` 与 `playwright.config.ts`。
  - `[新增]` `projects/p6-ai-spec-ops-platform/AGENTS.md` — `P6` 项目级 AI 工程宪法（明确测试金字塔分层、Playwright 语义定位器与禁止 `waitForTimeout` 等红线，后续 L39–L42 持续扩展）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/README.md` — `P6` 架构定位、本地运行、单元测试与真实 Playwright E2E 运行及 Trace Viewer 查看指南。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/domain/task-ops.ts` — 面向 `P6` 的精简多租户工单领域服务与 6 态 FSM（含 `acme-eng` / `beta-labs` 双租户、`owner`/`member`/`viewer` 角色鉴权、工单创建/状态流转与跨租户 403/404 隔离）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/server/app-server.ts` — 可独立启动的全栈 HTTP + 交互式 HTML 工作台服务（托管 `/login` 登录页、`/workbench` 多租户工单工作台与 `/api/v1/health`、`/api/v1/auth/login`、`/api/v1/auth/me`、`/api/v1/tasks`、`/api/v1/tasks/:id/transition` 接口；使用语义化 HTML + `aria-label` + `data-testid` 供真实 Playwright 驱动）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/server/start.ts` — 启动本地工作台服务的 CLI 入口（支持 `PORT` 环境变量，供 Playwright `webServer` 自动拉起）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/e2e-kit/e2e-audit.ts` — 针对 AI 生成 E2E 测试代码的静态反模式审计器（自动扫描 `waitForTimeout` 硬等待、脆弱 CSS/XPath 选择器、`force: true` 绕过可操作性检查、缺少显式 `expect` 断言）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/p6-l38.test.ts` — Vitest 单元 + 全栈 HTTP 集成 + E2E 审计器测试套件（覆盖测试金字塔底层与中层，确保 `pnpm run verify:all` 离线 100% 稳定通过）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/playwright.config.ts` — 生产级 Playwright 配置（`setup` 鉴权项目 + `chromium` 复用 `storageState` 项目、`trace: 'on-first-retry'`、`screenshot: 'only-on-failure'`、`webServer` 自动启停本地全栈服务）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/e2e/auth.setup.ts` — Playwright 鉴权前置项目：使用语义定位器完成 `acme-eng` 管理员登录并将 `storageState` 落盘至 `.playwright/.auth/acme-member.json`。
  - `[新增]` `projects/p6-ai-spec-ops-platform/e2e/tenant-workflow.spec.ts` — 真实 Playwright 全栈 E2E 回归套件：覆盖① 复用 `storageState` 免登录进入工作台并创建工单（表单提交 + `waitForResponse` 201 + 页面列表断言）；② 工单从 `todo` → `in_progress` 状态流转；③ 只读 `viewer` 角色尝试越权创建/流转与跨租户访问 `beta-labs` 被 `403/404` 严格拦截；④ 未登录访客访问 `/workbench` 自动重定向至 `/login`。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck`（退出码 `0`）
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test`（Vitest 单元 + 全栈集成 + E2E 反模式审计测试全绿，退出码 `0`）
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e`（若本机已安装 Playwright Chromium，真实跑通全栈浏览器 E2E；否则运行 `test:e2e:list` 确认 Playwright 用例发现无误并在报告中诚实记录）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **自动化测试金字塔（Test Pyramid）** | 第 3.1 节 | 按“大量快单元测试为底座、适量集成测试为中层、少量核心 E2E 测试为塔尖”分层规划测试资产的经典成本优化模型 |
| **冰淇淋蛋筒反模式（Ice-Cream Cone Anti-Pattern）** | 第 3.1 节 | 与测试金字塔相反的“倒三角”测试结构：底层单测极少、全靠海量慢而脆弱的手工或 E2E 测试兜底 |
| **端到端测试（End-to-End Testing / E2E）** | 第 3.1 节 | 在真实浏览器中模拟用户完整操作路径（点击、输入、跳转、发真实网络请求），从前端到后端全链路验证核心业务主流程的自动化测试 |
| **语义定位器（Semantic Locator）** | 第 3.2 节 | 通过用户与屏幕阅读器能看懂的无障碍角色、标签文字或显式测试标识（`getByRole` / `getByLabel` / `getByTestId`）查找页面元素的定位方式 |
| **自动等待与可操作性检查（Auto-Waiting & Actionability Checks）** | 第 3.2 节 | Playwright 在点击或断言前自动等待元素可见、稳定、未被遮挡且可交互的内置轮询机制，彻底消灭手写 `sleep` |
| **浏览器上下文（`BrowserContext`）** | 第 3.3 节 | 同一个浏览器进程内彼此隔离的独立“无痕会话容器”，拥有各自独立的 Cookie、缓存与 `localStorage`，毫秒级创建 |
| **鉴权状态快照（`storageState`）** | 第 3.3 节 | 将一次登录后的 Cookie 与 `localStorage` 导出为 JSON 快照，供后续独立测试用例直接加载复用的免重复登录机制 |
| **时间旅行追踪（Playwright Trace & Trace Viewer）** | 第 3.4 节 | 测试失败时自动录制的包含逐步骤截图、DOM 快照、网络请求与控制台日志的诊断压缩包及可视化回放工具 |
| **页面对象模型（Page Object Model / POM）** | 第 3.5 节 | 将同一页面的定位器与高频交互动作封装成独立类或工具模块，避免页面微调时几十个测试用例到处改代码的测试分层模式 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. **图解 1（`flowchart TD`）**：黄金测试金字塔（Unit 70% / Integration 20% / E2E 10%）vs 冰淇淋蛋筒反模式对比，标明速度、定位精度与维护成本方向。
  2. **图解 2（`sequenceDiagram`）**：Playwright `setup` 项目生成 `storageState` → 隔离 `BrowserContext` 注入登录态 → 表单提交触发真实 HTTP API → `waitForResponse` 与 DOM 双重断言 → 失败时自动落盘 `trace.zip` 完整时序图。
- **高频报错 FAQ 预判（≥3 条）**：
  1. **`Error: strict mode violation: getByRole('button', { name: '查看' }) resolved to 3 elements`**：定位器命中多个元素导致严格模式报错 → 讲解用容器行级定位（`locator('[data-testid="task-row-TF-1001"]').getByRole(...)`）精准缩小范围。
  2. **`TimeoutError: locator.click: Timeout 5000ms exceeded` / 元素一直等不到**：常见原因（按钮被禁用、未等待登录态生效、或前端用 `<div onClick>` 代替 `<button>` 导致 `getByRole('button')` 找不到）→ 教如何打开 Trace Viewer 看快照和网络面板定位根因。
  3. **CI 上全绿/全红随机波动（Flaky E2E）或 `webServer` 端口被占用**：讲解为何禁止 `waitForTimeout`、为何应使用 `reuseExistingServer: !process.env.CI` 与独立测试数据隔离。
  4. **登录态在用例之间串味或 `storageState` 文件未生成报错**：讲解 `dependencies: ['setup']` 依赖编排与 `.playwright/.auth/` 需加入 `.gitignore` 防止泄露测试凭证。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 为什么企业不把所有表单校验和边界分支全写成 Playwright E2E？② `BrowserContext` 与 `storageState` 如何同时做到“免重复登录”又“用例互不串味”？
  - 排错/读代码题（2 题）：① 给一段含 `.card > div:nth-child(3) button` + `page.waitForTimeout(2000)` + 漏断言接口的 AI 生成 Playwright 代码，要求找出全部 3 处隐患并重写；② 面对 `strict mode violation: resolved to 2 elements` 报错，给出最小修复方案。
  - 动手拓展题（1 题）：为 `P6` 的 `e2e/tenant-workflow.spec.ts` 新增一条“工单流转到 `blocked` 时若不填阻塞原因则被 `422` 拦截并在页面展示友好提示，补填原因后流转成功”的全栈 E2E 用例，并用 `e2e-audit.ts` 审计通过。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段三·企业实战期）：
  - **绿灯用法**：先给 AI 提供页面语义结构（`role`/`label`/`data-testid`）和核心业务主链路清单（含正向与权限负向路径），让 AI 生成 Playwright 用例草稿，再运行 `e2e-audit.ts` 静态门禁与真实浏览器验证。
  - **红灯禁令**：严禁让 AI 直接靠 `Copy selector` 拼长 CSS/XPath，严禁放任 AI 用 `waitForTimeout(...)` 或 `{ force: true }` 掩盖时序与遮挡 Bug，严禁只测前端页面隐藏按钮而漏测后端 `403/404` 独立兜底。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识（已核对 `Flaky Test` 已在 L18/L24 收录，本课 9 个新术语均为首次出现）
- [x] 认知盲区 ≥ 3 条（共 4 条），且每条均说明了错误直觉、高频卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L38-D01` 与 `L38-D02`）与动手改错实验
- [x] 明确规划了 `projects/p6-ai-spec-ops-platform` 初始化骨架、真实 Playwright E2E 套件与验收命令
- [x] 本文件仅做分析设计，未越权编写正文或源码
