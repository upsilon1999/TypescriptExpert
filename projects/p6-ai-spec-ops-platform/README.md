# `P6`：企业级交付、可观测与 AI Spec 驱动工作台 (`p6-ai-spec-ops-platform`)

> **所属阶段**：Phase 6（L38–L42） | **验收状态**：`ACCEPTED`（已正式结项验收）
> **项目定位**：承接 `P5`（TeamFlow 多租户 SaaS）的生产化延伸，聚焦企业级质量保障（测试金字塔 + Playwright 全栈 E2E）、性能排查、云原生 Docker/CI 交付、Spec/Rules 驱动的 AI 工程治理与架构决策（ADR）验收闭环。

---

## 1. 全套已验收能力清单（L38–L42 五大工程支柱）

- **支柱 1 · 测试金字塔与 Playwright 全栈 E2E（`L38`）**：
  - 多租户工单工作台服务（`src/domain/task-ops.ts`、`src/server/app-server.ts`）支持 `acme-eng`/`beta-labs` 隔离、三级 RBAC 与 6 态工单 FSM；
  - 真实 Playwright 套件（`playwright.config.ts`、`e2e/auth.setup.ts`、`e2e/tenant-workflow.spec.ts` 共 6 条用例）落实 `storageState` 零重复登录复用、语义定位器与接口/DOM 双重断言，并配备 `src/e2e-kit/e2e-audit.ts` 静态门禁。
- **支柱 2 · 全栈性能监控、慢日志告警与压测 SLO（`L39`）**：
  - 落地有界环形缓冲慢请求监控器与 `monitorEventLoopDelay` 实时采样（`src/perf/slow-request-monitor.ts`），暴露受鉴权保护的 `GET /api/v1/ops/perf-metrics`；
  - 提供一键并发压测与 Markdown 慢日志诊断报告脚本（`src/perf/load-tester.ts`、`src/perf/run-benchmark.ts`）。
- **支柱 3 · 容器化与 CI/CD 生产交付门禁（`L40`）**：
  - 落地 `tsconfig.build.json` 真实生产编译（`dist/`）、三阶段非 `root` 瘦身 `Dockerfile`、`.dockerignore`、`docker-compose.prod.yml`、`deploy/p5-monorepo.Dockerfile` 与完整 `deploy/ci-cd.github-actions.yml` 质量门禁流水线；
  - 配备 `src/delivery/delivery-audit.ts` 对真实交付配置文件执行零告警静态审计。
- **支柱 4 · Spec/Rules 驱动开发与 AI 安全治理（`L41`）**：
  - 按 `specs/sla-alert-engine.spec.md` 端到端落地多租户 SLA 超时预警规则引擎（`src/sla/sla-engine.ts`、`GET /api/v1/sla/alerts`、`PUT /api/v1/sla/policy`）；
  - 配备 `src/ai-governance/pr-security-gate.ts` 8 类高危 AI 反模式全目录扫描门禁，确保 `src/` 与测试代码零违规。
- **支柱 5 · 架构决策记录（ADR）与终极结业验收闭环（`L42`）**：
  - 沉淀 `docs/adr/ADR-001-modular-monolith-and-multi-tenant-isolation.md` 与 `docs/adr/ADR-002-quality-gates-and-spec-driven-ai-governance.md` 两份企业级架构决策记录及 `docs/P6-ACCEPTANCE-REPORT.md` 结业验收报告；
  - 落地 `src/architecture/adr-audit.ts` ADR 完整性自动化门禁与 `src/p6-acceptance.test.ts` 终极综合验收套件。

---

## 2. 常用与终极验收命令

在仓库根目录执行：

```powershell
# 1. TypeScript 严格类型检查（覆盖 src/、e2e/ 与 playwright.config.ts）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. TypeScript 生产编译（生成 dist/server/start.js）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build

# 3. 运行全套 Vitest 验收测试（5 套共 22 条测试：单测/集成/性能/交付/SLA与AI安全/P6终极综合验收）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test

# 4. 运行本地并发压测并输出性能与慢日志诊断报告
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run perf:bench

# 5. 列出 Playwright 发现的所有真实 E2E 用例（首次跑真实浏览器需先执行 playwright install chromium）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e:list
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e
```
