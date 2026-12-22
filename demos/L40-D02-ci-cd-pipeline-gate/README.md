# 最小化独立 Demo：`L40-D02` — CI/CD 质量门禁 DAG 与 GitHub Actions 安全审计实验室

- **关联课程**：[L40 - 容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions](../../lessons/phase-06-quality-ops-and-ai-engineering/L40-docker-multistage-and-ci-cd/02-lesson.md)
- **包名**：`@ts-expert/demo-l40-d02-ci-cd-pipeline-gate`
- **单一教学目标**：剥离远端 GitHub Runner 与云厂商凭据，用纯 TypeScript DAG 执行器与工作流审计器，直观演示 `Lint → Typecheck → Test → Build → Migrate → Deploy` 的 Fail-Fast 阻断与 `--frozen-lockfile` / 禁放水红线。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run typecheck

# 2. 运行 Vitest 自动化测试（3 条核心断言）
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== [实验 1] 全绿交付路径（Lint -> Typecheck -> Test -> Build -> Migrate -> Deploy） ===
最终上线状态: RELEASED
{"lint":"PASSED","typecheck":"PASSED","test":"PASSED","build":"PASSED","migrate":"PASSED","deploy":"PASSED"}

=== [实验 2] Fail-Fast 质量门禁阻断（Test 失败，严禁迁移与上线） ===
最终上线状态: BLOCKED
{"lint":"PASSED","typecheck":"PASSED","test":"FAILED","build":"SKIPPED_BY_UPSTREAM_FAILURE","migrate":"SKIPPED_BY_UPSTREAM_FAILURE","deploy":"SKIPPED_BY_UPSTREAM_FAILURE"}

=== [实验 3] GitHub Actions 工作流安全门禁审计 ===
生产规范模板告警数: 0 (PASS)
反面教材模板告警数: 5 (MISSING_FROZEN_LOCKFILE, BYPASS_GATE_CONTINUE_ON_ERROR, OVERPRIVILEGED_PERMISSIONS, MISSING_CONCURRENCY_GUARD, HARDCODED_SECRET_IN_YAML)
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 6 阶段 CI/CD 流水线 DAG 执行器 `executePipeline()`、工作流 YAML 安全门禁审计器 `auditWorkflowYaml()`、生产规范模板 `PROD_WORKFLOW_YAML` 与反面教材 `RISKY_WORKFLOW_YAML`。
- `src/index.test.ts`：3 条 Vitest 自动化断言，验证全绿放行、Fail-Fast 阻断与 5 类高危 YAML 配置拦截。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手破坏流水线安全红线，直观感受自动化质量门禁如何防止带病上线。

### 实验 1：把 `pnpm install --frozen-lockfile` 改为裸 `pnpm install`
1. **改动位置**：打开 `src/index.ts` 第 `37` 行
2. **临时修改**：将 `- run: pnpm install --frozen-lockfile` 改为 `- run: pnpm install`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L40-D02: CI/CD 质量门禁 DAG 与 GitHub Actions 安全审计 > 生产工作流模板 0 告警通过，反面教材被精准拦截全部 5 项违规
   AssertionError: expected [ 'MISSING_FROZEN_LOCKFILE' ] to deeply equal []
   ```
5. **背后原理**：CI 里若不带 `--frozen-lockfile`，包管理器会悄悄解析并安装与本地锁文件不同的小版本依赖，制造“本地全绿、线上莫名崩溃”的漂移事故。
6. **还原代码**：改回 `- run: pnpm install --frozen-lockfile`，再次运行 `test` 确认恢复全绿。

### 实验 2：给测试步骤加上 `continue-on-error: true` 试图放水上线
1. **改动位置**：打开 `src/index.ts` 第 `40` 行（`- run: pnpm run test` 下方）
2. **临时修改**：在 `- run: pnpm run test` 下一行追加 `        continue-on-error: true`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L40-D02: CI/CD 质量门禁 DAG 与 GitHub Actions 安全审计 > 生产工作流模板 0 告警通过，反面教材被精准拦截全部 5 项违规
   AssertionError: expected [ 'BYPASS_GATE_CONTINUE_ON_ERROR' ] to deeply equal []
   ```
5. **背后原理**：对质量门禁步骤开启 `continue-on-error: true` 会让红灯测试被静默吞掉，后续迁移与部署继续放行，形同拆掉飞机起飞前的安检警报。
6. **还原代码**：删掉临时添加的 `continue-on-error: true`，再次运行 `test` 确认恢复全绿。
