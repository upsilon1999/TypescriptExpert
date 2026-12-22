# AGENTS.md — `P6`（企业级交付、可观测与 AI Spec 驱动工作台）项目级工程宪法

> 本文件约束所有在 `projects/p6-ai-spec-ops-platform` 中协作的人类工程师与 AI Coding Agents。随着 Phase 6（L38–L42）推进持续扩展。

---

## 1. 自动化测试金字塔与 Playwright E2E 红线（L38）

1. **严守测试金字塔分层比例**：
   - 纯业务规则、状态机流转、权限矩阵与边界解析必须写在毫秒级 Vitest 单元测试中；
   - API 契约与多租户隔离必须覆盖进程内/本地 HTTP 集成测试；
   - Playwright E2E 仅覆盖核心高价值主链路（认证、核心工单创建与流转、关键安全越权拦截），严禁演变为缓慢脆弱的“冰淇淋蛋筒反模式”。
2. **语义定位器优先，禁止脆弱选择器**：
   - 定位页面元素必须优先使用 `getByRole`、`getByLabel`、`getByPlaceholder`、`getByText` 或显式 `getByTestId`；
   - **严禁**使用依赖样式类名或 DOM 层级的脆弱选择器（如 `.btn-blue`、`div > div:nth-child(2)`、绝对 XPath `//div[2]/button`）。
3. **禁止盲目硬等待与绕过可操作性检查**：
   - **严禁**在 E2E 测试中编写 `page.waitForTimeout(...)` 赌时序；
   - **严禁**滥用 `{ force: true }` 绕过 Playwright 内置的可见性与遮挡检查；
   - 必须使用 Web-First 断言（`await expect(locator).toBeVisible()`）与 `page.waitForResponse(...)` 做接口与 DOM 双重断言。
4. **鉴权复用与凭证安全**：
   - 常规业务 E2E 用例必须通过 `setup` 项目生成的 `storageState` 复用登录态；
   - 认证态文件 `.playwright/.auth/*.json` 必须位于 `.gitignore` 中，严禁提交到版本库；
   - 必须对 AI 生成的 E2E 代码执行 `src/e2e-kit/e2e-audit.ts` 静态门禁扫描，0 条高危反模式方可通过。

---

## 2. 全栈性能排查、慢日志与压测红线（L39）

1. **先量测指标，禁止凭直觉瞎优化**：
   - 任何接口与页面优化前后必须以 P50/P95/P99 分位延迟、Event Loop Delay 或 Core Web Vitals（LCP/INP/CLS）为依据，严禁只看“平均耗时”掩盖长尾故障。
2. **禁止在主事件循环执行重同步计算**：
   - 严禁在 HTTP 请求路径中直接运行阻塞事件循环超过 50ms 的同步大循环、巨型正则或同步加解密；必须拆分时间片让出事件循环、异步化或卸载到 `worker_threads`。
3. **一切进程内缓存与观测队列必须有界**：
   - 严禁在模块级/单例中声明无容量上限、无 TTL 淘汰的 `Map`/`Set`/`Array`（包括日志与监控缓冲本身）；
   - 所有事件监听器与定时监控句柄（如 `monitorEventLoopDelay`）必须在请求结束或服务停机时显式 `off()` / `dispose()`。
4. **数据库连接与外部资源必须无条件在 `finally` 中释放**：
   - 任何手动获取的连接、锁或文件句柄必须在 `try/finally` 中归还，并配置合理的 `acquireTimeout` 快速失败止损。

---

## 3. 容器化与 CI/CD 生产交付红线（L40）

1. **生产镜像必须多阶段瘦身，严禁夹带 `devDependencies` 与源码**：
   - 必须拆分 `deps` → `builder` → `runner` 多阶段构建（Monorepo 使用 `pnpm deploy --prod`），且必须先 `COPY package.json pnpm-lock.yaml` 再 `pnpm install --frozen-lockfile`，严禁把 `COPY . .` 放在依赖安装之前击穿缓存。
   - 必须配备 `.dockerignore`，严禁把 `.env`、密钥、测试报告或本地 `node_modules` 拷入构建上下文。
2. **容器安全、网络监听与优雅停机基线不可妥协**：
   - 最终运行阶段必须使用 `COPY --chown=node:node` 并切换至 `USER node` 非 `root` 账号（严禁后续再切回 `USER root` 或 `USER 0`）；
   - 容器内服务必须通过 `HOST=0.0.0.0` 监听全网卡（不可硬编码仅监听 `127.0.0.1`），同时配置 `HEALTHCHECK` 探测真实 `/api/v1/health` 端点，并使用 exec 数组形式 `CMD ["node", "dist/server/start.js"]` 确保直收 `SIGTERM`。
3. **CI/CD 质量门禁严禁放水与漂移**：
   - GitHub Actions 必须声明最小权限 `permissions` 与 `concurrency` 并发控制组（且 `cancel-in-progress` 仅允许对 `pull_request` 开启，**严禁**对 `main` 主分支无条件取消以免强杀正在执行的数据库迁移与部署），安装依赖必须使用 `--frozen-lockfile`；
   - 必须严格串行守住 `Lint → Typecheck → Test → Build → Migrate → Deploy` 门禁，严禁对校验关卡开启 `continue-on-error: true` 或在配置文件中硬编码任何数据库密码与 Token。

---

## 4. Spec/Rules 驱动开发、AI Code Review 与安全治理红线（L41）

1. **任何非平凡新模块必须 Spec 先行，禁止玄学 Vibe Coding**：
   - 凡新增核心业务子模块（如 `specs/sla-alert-engine.spec.md`），必须先落盘包含“多租户/权限边界 + Zod 契约 + 确定性规则 + 验收用例矩阵”的轻量 Spec，再驱动 AI 在严格类型与测试护栏内实现。
2. **四层确定性安全网缺一不可**：
   - 严禁指望“口头提醒 AI 别犯错”；必须同步通过 **第 1 层 Spec/Rules → 第 2 层严格 `tsc --noEmit` → 第 3 层 Zod `.strict()` 运行时边界 → 第 4 层 Vitest 验收测试 + `pr-security-gate` 静态扫描**。
3. **AI PR 必须经过独立上下文对抗式审查与自动化门禁**：
   - 严禁在写代码的同一对话中让 AI 自夸放行；必须按 5 大隐蔽缺陷清单（类型逃生舱、跨租户 IDOR、TOCTOU 并发竞态、SQL/模板注入、静默吞错与永真/跳过测试）逐项核查。
4. **AI 协作数据安全与防断言放水红线**：
   - 严禁把真实 `.env`、私钥、生产 Token 贴入 AI 上下文；严禁把不可信用户输入直接拼入系统提示词（防范 Prompt Injection）；严禁 AI 通过 `it.skip`、削弱断言或 `continue-on-error: true` 伪造绿灯。

---

## 5. 架构决策记录（ADR）、技术选型与系统演进红线（L42）

1. **重大技术选型必须落盘不可变 ADR，禁止口头拍板与篡改历史**：
   - 凡涉及多租户策略、数据库/ORM 选型、服务拆分或全局治理门禁的重大决策，必须先发起 RFC 评审，拍板后在 `docs/adr/ADR-XXX-<slug>.md` 落盘标准 ADR；
   - 任何 ADR 必须包含合法状态、背景约束、至少 2 个备选方案对比、最终决策、正面收益、负面代价/风险与量化复审触发条件，并由 `src/architecture/adr-audit.ts` 自动扫描零告警；
   - 后续架构演进推翻旧决定时，严禁直接覆盖篡改旧 ADR，必须新增 `ADR-YYY` 并将旧文档标记为 `Superseded by ADR-YYY`。
2. **理性权衡选型，坚决抵制简历驱动开发（RDD）**：
   - 技术选型必须采用“加权矩阵 + 硬性否决项（Kill Criteria）”，安全隔离、合规底线与团队运维承受力属于一票否决项，严禁被其他维度的加权平均分掩盖。
3. **尊重系统演进触发门槛，禁止小团队过早微服务化**：
   - 20 人以内且无专职多人 SRE 时，优先坚守 pnpm Monorepo 模块化单体与依赖边界门禁；
   - 当单一热点子域流量分化达到 `8x+` 或发布冲突率持续超标时，采用**绞杀者模式（Strangler Fig）**按限界上下文增量抽离，严禁盲目推倒重写。
