# ADR-002：建立测试金字塔、有界可观测与 Spec 驱动四层 AI 安全门禁体系

- **状态（Status）**：`Accepted`
- **日期（Date）**：`2026-12-22`
- **关联范围（Scope）**：`projects/p6-ai-spec-ops-platform` 全生命周期质量与 AI 协作工程治理

---

## 1. 背景与约束（Context）

在引入 AI Coding Agent 参与全栈功能开发后，代码产出速度显著提升，但同时暴露出四类高频生产事故隐患：
1. AI 生成的 E2E 测试容易滥用脆弱 CSS 选择器与 `waitForTimeout` 硬等待导致流水线随机雪崩；
2. 进程内缓存与监控数组若不设容量上限，上线运行数天即触发 V8 堆内存泄漏（OOM）；
3. 单阶段 Docker 镜像体积动辄突破 `1.2GB` 且默认以 `root` 运行，CI 若配 `continue-on-error: true` 会放水劣质代码上线；
4. 无规格“氛围编程（Vibe Coding）”极易悄悄塞入 `any`、`as unknown as`、跨租户 IDOR 漏洞或 `it.skip` 伪造绿灯。

---

## 2. 备选方案（Options Considered）

1. **方案 A（入选）：测试金字塔 + 有界可观测 + 多阶段容器/CI 门禁 + Spec/Rules 四层确定性 AI 安全网**
   - 以毫秒级 Vitest 单元测试为底座、本地 HTTP 集成测试为中层、少量语义定位器 Playwright E2E 为顶层；所有监控队列采用有界环形缓冲；所有新模块先写 `specs/*.spec.md`，再用 `tsc --noEmit` + Zod `.strict()` + 静态安全扫描门禁自动拦截违规。
2. **方案 B（弃选）：纯人工 Code Review + 口头 Prompt 约束 AI**
   - 依赖工程师肉眼逐行排查，面对 AI 一次生成的数百行 Diff 极易疲劳漏检隐蔽的类型逃生舱、竞态与测试放水，且不同评审人标准不一致。
3. **方案 C（弃选）：全量依赖浏览器 E2E 测试替代单元测试（冰淇淋蛋筒反模式）**
   - 把状态机、权限矩阵与边界条件全部塞进真实浏览器跑，单次 CI 耗时超过 30 分钟且极易因 UI 样式微调大面积误报。

---

## 3. 架构决策（Decision）

正式采纳 **方案 A**：在 `P6` 仓库内将工程规范全部编码为**可机器执行的确定性门禁**：
- `src/e2e-kit/e2e-audit.ts` 审计 Playwright 选择器与硬等待反模式；
- `src/perf/slow-request-monitor.ts` 与 `src/perf/load-tester.ts` 锁定有界监控与压测 SLO；
- `src/delivery/delivery-audit.ts` 审计 Dockerfile、Compose 与 GitHub Actions 安全基线；
- `src/ai-governance/pr-security-gate.ts` 扫描 8 类高危 AI 反模式；
- `src/architecture/adr-audit.ts` 强制校验 `docs/adr/` 全部架构决策文档的必填结构。

---

## 4. 权衡与后果（Consequences）

### 正面收益（Positive）
- 任何人类或 AI 提交触碰红线（`any`、漏鉴权、硬编码密钥、`root` 容器、无代价 ADR）都会在数秒内被本地/CI 自动化测试红灯拦下；
- Vitest 核心回归套组在无外部数据库/无浏览器环境下即可秒级全绿，大幅提升日常迭代与 AI 协作反馈速度；
- 生产镜像体积压缩至 `200MB` 级别并落实非 `root` 与 `HEALTHCHECK` 安全基线。

### 负面代价与风险（Negative）
- 团队需要持续维护 `specs/*.spec.md`、`AGENTS.md` 与静态审计正则规则，初期编写新模块会多花 10–15 分钟沉淀规格文档；
- 静态规则扫描可能对极少数合法教学反例或特殊写法产生误报，必须建立显式白名单注释审计纪律；
- 离线单测无法完全替代真实 PostgreSQL 锁行为与真实浏览器渲染验证，仍需在发布前执行可选真库集成测试与 Playwright E2E。

---

## 5. 演进与复审触发条件（Review Triggers）

当以下任一条件出现时，需对本治理体系发起复审与升级：
1. 静态规则误报率超过 `5%` 或业务源码超过 `50,000` 行时，将基于正则的轻量扫描器升级为基于 TypeScript Compiler API / ESLint AST 的抽象语法树规则插件；
2. `P6` 从本地示范工作台接入线上多集群 Kubernetes 生产环境时，补充 OpenTelemetry 分布式追踪（OTel）与 Prometheus/Grafana 远程指标上报；
3. 引入真实大语言模型在线推理端点时，新增专门的 Prompt Injection 红队对抗测试集与 Token 成本熔断器。
