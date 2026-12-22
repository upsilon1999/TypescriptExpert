# `P6`：企业级交付、可观测与 AI Spec 驱动工作台 (`p6-ai-spec-ops-platform`)

> **所属阶段**：Phase 6（L38–L42）
> **项目定位**：承接 `P5`（TeamFlow 多租户 SaaS）的生产化延伸，聚焦企业级质量保障（测试金字塔 + Playwright 全栈 E2E）、性能排查、云原生 Docker/CI 交付与 Spec/Rules 驱动的 AI 工程化工作台。

---

## 1. 当前已落地能力（截至 `L41`）

- **多租户工单领域与全栈工作台服务**（`src/domain/task-ops.ts`、`src/server/app-server.ts`）：
  - 支持 `acme-eng` 与 `beta-labs` 双租户隔离、`owner`/`member`/`viewer` 三级角色权限与 6 态工单有限状态机；
  - 提供语义化 HTML 工作台（`/login`、`/workbench`）与完整 JSON REST API（`/api/v1/health`、`/api/v1/auth/login`、`/api/v1/auth/me`、`/api/v1/tasks`、`/api/v1/tasks/:id/transition`、`/api/v1/sla/alerts`、`/api/v1/sla/policy`）。
- **Spec 驱动多租户 SLA 超时预警规则引擎与 AI PR 安全门禁**（`specs/sla-alert-engine.spec.md`、`src/sla/sla-engine.ts`、`src/ai-governance/pr-security-gate.ts`、`src/sla/sla-engine.test.ts`）：
  - 示范企业级 **Spec + Rules + Automated Gate** 端到端交付闭环：先编写可执行 Spec 与验收矩阵，再以严格 TypeScript + Zod `.strict()` + 有界历史缓冲实现 SLA 引擎；
  - 暴露受多租户与 RBAC 保护的 `GET /api/v1/sla/alerts` 与仅 `owner` 可调用的 `PUT /api/v1/sla/policy`；
  - 内置 8 类高危 AI 反模式静态扫描器（`pr-security-gate.ts`），并在单元测试中对 `P6` 真实业务源码目录执行零告警门禁自检。
- **测试金字塔底层与中层测试**（`src/p6-l38.test.ts`）：
  - Vitest 领域单测 + 本地 HTTP 全栈集成测试 + AI 生成 E2E 反模式静态审计测试（`src/e2e-kit/e2e-audit.ts`）。
- **真实 Playwright 全栈 E2E 回归套件**（`playwright.config.ts`、`e2e/auth.setup.ts`、`e2e/tenant-workflow.spec.ts`）：
  - `setup` 项目一次登录落盘 `storageState`，后续业务用例零重复登录复用；
  - 覆盖核心主链路：创建工单（表单 + 接口 `201` + DOM 双重断言）、状态流转（`todo` → `in_progress`）、`viewer` 只读权限拦截（`403`）、跨租户隔离拦截（`404`/`403`）与未登录重定向；
  - 启用 `trace: "on-first-retry"` 与 `screenshot: "only-on-failure"`，支持失败后用 `npx playwright show-trace` 时间旅行回放。
- **性能监控、慢日志告警与压测诊断报告**（`src/perf/slow-request-monitor.ts`、`src/perf/load-tester.ts`、`src/perf/run-benchmark.ts`）：
  - 集成有界环形缓冲慢请求监控器与 `monitorEventLoopDelay` 实时事件循环延迟、堆内存采样；
  - 新增受鉴权保护的 `GET /api/v1/ops/perf-metrics` 观测接口；
  - 提供一键并发压测与 Markdown 慢日志诊断报告脚本（`perf:bench`）。
- **容器化与 CI/CD 生产交付套件**（`Dockerfile`、`.dockerignore`、`docker-compose.prod.yml`、`deploy/p5-monorepo.Dockerfile`、`deploy/ci-cd.github-actions.yml`、`src/delivery/delivery-audit.ts`）：
  - 落地 `tsconfig.build.json` 与 `pnpm run build` 真实生产编译产物输出（`dist/`）；
  - 提供 P6 三阶段多阶段构建 Dockerfile（`deps` → `builder` → `runner`、`USER node`、`HEALTHCHECK`、exec 形式 `CMD`）与面向 `P5` Monorepo 的 `pnpm deploy --prod` 裁剪模板；
  - 提供基于 `condition: service_healthy` 与零硬编码密钥的生产级 `docker-compose.prod.yml` 与完整 GitHub Actions CI/CD 质量门禁工作流，并内置 `delivery-audit.test.ts` 对真实交付配置文件执行零告警静态门禁自检。

---

## 2. 常用命令

在仓库根目录执行：

```powershell
# 1. TypeScript 严格类型检查（覆盖 src/、e2e/ 与 playwright.config.ts）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. 运行 Vitest 单元 + 全栈 HTTP 集成 + E2E 静态审计测试（零浏览器依赖，秒级完成）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test

# 3. 列出 Playwright 发现的所有真实 E2E 用例
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e:list

# 4. 首次运行真实浏览器 E2E 前，按需下载 Playwright 匹配的 Chromium 浏览器
pnpm --filter @ts-expert/p6-ai-spec-ops-platform exec playwright install chromium

# 5. 运行真实浏览器全栈 Playwright E2E（会自动拉起本地全栈工作台服务）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test:e2e

# 6. 运行本地并发压测并输出性能与慢日志诊断报告
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run perf:bench

# 7. 执行 TypeScript 生产编译（生成 dist/server/start.js）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build
```
