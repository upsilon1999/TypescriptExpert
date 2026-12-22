# Step 1 单课深度分析文档：`L40` - 容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` |
| **课号与目录** | `L40` / `lessons/phase-06-quality-ops-and-ai-engineering/L40-docker-multistage-and-ci-cd/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p6-ai-spec-ops-platform`（含面向 `P5` Monorepo 的多阶段裁剪交付模板） |
| **前序依赖课程** | `L01/L02`（编译产物 `dist/` 与运行期依赖）、`L19`（Docker/容器/Compose 基础认知）、`L21`（Prisma 迁移概念）、`L31`（`/health/live` 与 `/health/ready` 探针及优雅停机 `SIGTERM`）、`L32`（pnpm Monorepo 与 `workspace:*` 拓扑）、`L38/L39`（自动化测试门禁与 P6 服务骨架） |
| **本课明确不讲（Scope Out）** | 不讲 Kubernetes 集群 YAML 编排、Service Mesh、Terraform 基础设施即代码与多云灰度流量切分（超出全栈核心交付边界，在 `L42` 架构演进中仅做选型坐标定位）；不讲 AI Spec 驱动全流程治理（留待 `L41` 专题展开） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **解释多阶段瘦身原理**：能讲清为什么单阶段镜像会膨胀到 `1.2GB+` 且泄露源码与构建工具，并说出 `deps` → `builder` → `runner` 三阶段与 `.dockerignore` 如何把生产镜像压缩到 `200MB` 以内。
2. **编写生产安全基线 Dockerfile**：能在独立 Demo 与 `P6` 项目中写出符合非 `root` 运行（`USER node`）、精确层缓存排序（先锁文件后源码）、`pnpm deploy --prod` Monorepo 裁剪与 `HEALTHCHECK` 探针的生产级 `Dockerfile`。
3. **编排生产级 Compose 与零硬编码密钥**：能配置基于 `condition: service_healthy` 的服务启动依赖顺序与环境变量注入，杜绝把 `.env` 或数据库密码打进镜像层。
4. **构建自动化 CI/CD 质量门禁**：能设计并审计包含 `concurrency` 并发取消、`--frozen-lockfile` 锁定安装与 `Lint → Typecheck → Test → Build → Migrate → Deploy` 串并行门禁的 GitHub Actions 工作流，并通过 `P6` 自动化交付审计测试与真实 `tsc` 生产构建验证。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：生产镜像为何臃肿与危险\n(devDependencies + 构建工具 + root + 层残留)"] --> K2["核心点 2：Docker 多阶段构建与层缓存\n(deps -> builder -> runner + .dockerignore)"]
  K2 --> K3["核心点 3：pnpm Monorepo 裁剪与安全基线\n(pnpm deploy --prod + USER node + HEALTHCHECK)"]
  K3 --> K4["核心点 4：Compose 生产编排与 CI/CD 门禁\n(service_healthy + GitHub Actions DAG + Migrate)"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 镜像层（Image Layer）只增不减机制与单阶段膨胀陷阱 | `L2 抽象模型` | 透明叠放胶片类比 + Mermaid 体积对比图 | 是（归入 `L40-D01`） |
| 2 | Docker 多阶段构建（Multi-Stage Build）与构建缓存命中排序 | `L3 反直觉陷阱` | 装修毛坯房 vs 精装交付类比 + 量化体积模拟 + 改错实验 | 是（`L40-D01`） |
| 3 | pnpm Monorepo 裁剪（`pnpm deploy --prod`）、非 `root` 基线与 `.dockerignore` | `L3 反直觉陷阱` | 拆箱装柜类比 + 安全审计门禁 + 改错实验 | 是（`L40-D01`） |
| 4 | CI/CD 质量门禁流水线（GitHub Actions DAG、`--frozen-lockfile`、迁移与发布阻断） | `L3 反直觉陷阱` | 汽车出厂质检流水线类比 + Mermaid DAG + 流水线模拟与改错实验 | 是（`L40-D02`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为在 Dockerfile 后面加一句 `RUN rm -rf src .env` 就能把体积变小、把密钥抹掉
- **错误直觉**：觉得容器镜像就像普通文件夹，前面 `COPY . .` 把密钥和源码拷进去了，后面再 `RUN rm -rf` 删掉，最终镜像里就干净无痕了。
- **高频卡壳场景**：学员在单阶段 Dockerfile 末尾删了 `node_modules` 或 `.env`，结果 `docker images` 一看体积几乎一分没少，安全扫描依然报出密钥泄露。
- **生活化类比**：镜像的每一条指令就像**一摞按顺序叠在一起的透明硫酸纸**。你在第 3 张纸上用黑笔写了密码，第 5 张纸上涂了白漆把它盖住，从顶上看好像看不见了，但只要别人把第 3 张纸单独抽出来（`docker history` / 解包 layer tar），黑字依然一清二楚，而且两张纸的重量都要算进总重。
- **类比边界提醒**：容器文件系统实际采用的是写时复制联合挂载（OverlayFS，删除操作是在上层写入一个 `whiteout` 遮罩标记文件）；只有通过**多阶段构建**另起一张干净的新基底（`FROM node:22-alpine AS runner`）并只 `COPY --from=builder` 最终产物，旧阶段的中间层才会彻底丢弃、不进入最终镜像。

### 盲区 2：以为 `COPY . .` 写在最前面省事，导致改一行代码每次构建都要重装 5 分钟依赖
- **错误直觉**：觉得 Dockerfile 只是按顺序执行脚本，先把所有文件 `COPY . .` 进去再 `pnpm install`，逻辑最简单直接。
- **高频卡壳场景**：在本地或 GitHub Actions 里只改了一行文案注释，结果 Docker 构建重新下载并编译所有 npm 依赖，每次 CI 耗时暴涨。
- **生活化类比**：就像**搭乐高积木塔**。每一层都会记录“下面所有层都没变才能直接复用”。如果你把每天都在变的业务代码（第 2 层）压在几乎不变的 `package.json` 依赖安装（第 3 层）下面，一旦第 2 层变了，上面所有积木（第 3、4、5 层）全得推倒重搭。
- **类比边界提醒**：Docker BuildKit 的层缓存还依赖文件校验和与元数据（如 `COPY package.json pnpm-lock.yaml ./` 仅在这两个文件内容变化时失效），并且配合 `--mount=type=cache` 可以进一步跨构建复用 pnpm 全局存储目录。

### 盲区 3：以为容器已经是“隔离沙盒”，默认 `root` 跑 Node 进程无所谓
- **错误直觉**：认为“反正容器在沙盒里，出事也出不去”，懒得切用户，或者一加上 `USER node` 遇到目录权限 `EACCES` 报错就立刻把 `USER node` 删回去图省事。
- **高频卡壳场景**：应用一旦存在任意文件读取或命令注入漏洞，攻击者以容器内 UID 0（`root`）运行，结合宿主机挂载卷或内核逃逸风险会造成灾难后果；而直接写 `USER node` 却忘了 `COPY --chown=node:node`，导致进程写日志/临时目录时报权限拒绝。
- **生活化类比**：给来家里修水管的师傅开门（容器隔离），并不代表要把保险柜密码和房产证全摊在客厅桌上（`root` 权限）。应该只给他开放厨房水阀权限（非 `root` 用户 `node` + 只读文件系统）。
- **类比边界提醒**：Linux 容器共享宿主机内核，隔离主要靠 Namespace 与 Cgroups 实现而非完整硬件虚拟机；生产最佳实践是镜像内指定 `USER node` 并配合 `--chown=node:node`，同时在编排层叠加 `security_opt: ["no-new-privileges:true"]`。

### 盲区 4：以为 CI 只要把测试跑过就行，或者为了赶上线给失败步骤加 `continue-on-error: true`
- **错误直觉**：把 CI/CD 当成“自动把代码打包上传的脚本”，忽视 `--frozen-lockfile` 依赖锁死、忽视并发推送导致的旧版本覆盖新版本，甚至在流水线里把 `prisma migrate deploy` 和应用镜像构建混在一起、或者直接放开测试失败继续部署。
- **高频卡壳场景**：CI 里裸跑 `pnpm install` 悄悄拉了新版小依赖导致线上崩溃；PR 连续推两次触发两个部署任务互相踩踏；单测挂了但流水线配置不当依然把坏包推上了生产。
- **生活化类比**：CI/CD 门禁就像**飞机起飞前的强制核对单（Pre-flight Checklist）**。任何一项红灯（机翼检查、油量、仪表自检）都必须立刻中止起飞（Fail-Fast），绝不可能贴一张“忽略告警继续起飞”的便条；而且登机口同一时刻只能放行最新一班校验通过的指令（`concurrency`）。
- **类比边界提醒**：真实企业 CI/CD 还区分“PR 合并前 CI 校验（不触发生产迁移）”与“主分支合并/打 Tag 后 CD 发布（先执行向后兼容的数据库迁移，再滚动替换容器，失败支持快速回滚旧镜像 Tag）”。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均采用零外部守护进程依赖设计（无需本机安装或启动 Docker Desktop 即可 100% 确定性运行与单测），聚焦拆解最易踩坑的容器构建与 CI/CD 门禁底层原理。

### Demo 1：`demos/L40-D01-dockerfile-multistage-audit/`
- **包名**：`@ts-expert/demo-l40-d01-dockerfile-multistage-audit`
- **单一教学目标**：用纯 TypeScript 镜像层体积模拟器与安全/缓存审计器，量化对比“单阶段肥胖 Dockerfile（~1,240 MB，含 `devDependencies`/源码/`root`/缓存失效）”与“多阶段瘦身 Dockerfile（~168 MB，`deps`→`builder`→`runner` + `USER node` + `HEALTHCHECK`）”。
- **剥离的噪音与预计规模**：剥离 Docker Desktop 宿主机守护进程与外网拉取基础镜像的不确定性，纯内存解析真实 Dockerfile 指令序列并计算层体积、层缓存命中与安全门禁；核心文件 `src/index.ts` 预计约 115 行，配 `src/index.test.ts`（3 条 Vitest 断言）。
- **核心验证脚本**：`pnpm run verify:lesson -- L40`
- **预期输出结构**：
  - `[实验 1]` 反面教材：单阶段肥胖 Dockerfile 体积明细（总计 `1240 MB`）与 4 条安全/性能告警；
  - `[实验 2]` 生产规范：多阶段瘦身 Dockerfile 体积明细（总计 `168 MB`，瘦身 `86.5%`）、缓存命中状态与 `0` 条违规通过；
  - `[实验 3]` 改写 `COPY` 顺序后的构建层缓存失效模拟对比（热构建从 `12s` 退化为 `185s`）。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（安全基线）**：删除 `GOOD_MULTISTAGE_DOCKERFILE` 中的 `USER node` 行 → 运行 `pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test` → 触发单测失败，审计器报出 `MISSING_NON_ROOT_USER`（最终阶段以 `root` 运行）→ 领悟为什么非 `root` 必须作为硬性门禁。
  - **实验 2（缓存顺序）**：把 `GOOD_MULTISTAGE_DOCKERFILE` 中 `COPY package.json pnpm-lock.yaml ./` 改成直接先 `COPY . .` 再 `RUN pnpm install --frozen-lockfile` → 运行 `start` / `test` → 触发 `CACHE_BUST_COPY_BEFORE_INSTALL` 告警，热构建耗时飙升 → 领悟 Docker 层缓存失效的传导机制。

### Demo 2：`demos/L40-D02-ci-cd-pipeline-gate/`
- **包名**：`@ts-expert/demo-l40-d02-ci-cd-pipeline-gate`
- **单一教学目标**：用纯 TypeScript CI/CD 流水线 DAG 执行引擎与 GitHub Actions 门禁审计器，直观演示 `Lint → Typecheck → Test → Build → Migrate → Deploy` 的 Fail-Fast 阻断机制、依赖锁文件校验与禁止绕过门禁规则。
- **剥离的噪音与预计规模**：剥离 GitHub 远端 Runner 与真实云厂商凭据，纯内存执行 DAG 任务图与 YAML 规则审计；核心文件 `src/index.ts` 预计约 115 行，配 `src/index.test.ts`（3 条 Vitest 断言）。
- **核心验证脚本**：`pnpm run verify:lesson -- L40`
- **预期输出结构**：
  - `[实验 1]` 全绿交付路径：`lint` → `typecheck` → `test` → `build` → `migrate` → `deploy` 按拓扑顺序全部通过；
  - `[实验 2]` Fail-Fast 阻断演练：当 `test` 阶段失败时，`build`/`migrate`/`deploy` 全部被标记为 `SKIPPED_BY_UPSTREAM_FAILURE`，绝不执行数据库迁移与上线；
  - `[实验 3]` 反模式流水线安全审计：拦截裸 `pnpm install`（缺 `--frozen-lockfile`）、`continue-on-error: true` 放水、硬编码密钥与过宽权限 `permissions: write-all`。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（门禁绕过）**：把 `PROD_WORKFLOW_YAML` 里的 `pnpm install --frozen-lockfile` 改为裸 `pnpm install` → 运行 `test` → 审计器拦截并报 `MISSING_FROZEN_LOCKFILE` → 领悟为什么 CI 必须锁死依赖树防止“本地绿、CI 莫名炸”。
  - **实验 2（迁移前置断裂）**：把流水线中 `deploy` 任务的依赖 `needs: ["build", "migrate"]` 改成只依赖 `["build"]`（跳过迁移前置）或给 `test` 加上 `continue-on-error: true` → 运行 `test` → 触发 `BYPASS_TEST_GATE` / `DEPLOY_WITHOUT_MIGRATE` 告警 → 领悟生产发布门禁的不可妥协性。

---

## 6. 实战项目增量规划

- **目标项目**：`projects/p6-ai-spec-ops-platform/`（同时产出面向 `P5` Monorepo 的多阶段裁剪 Dockerfile 模板，不侵入已结项验收的 `P5` 源码）
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p6-ai-spec-ops-platform/tsconfig.build.json` — 生产编译配置（仅编译 `src/`、排除 `*.test.ts` 与 `e2e/`，输出至 `dist/`，严格继承 `tsconfig.base.json`）
  - `[修改]` `projects/p6-ai-spec-ops-platform/package.json` — 新增 `build`（`tsc -p tsconfig.build.json`）与 `start:prod`（`node dist/server/start.js`）脚本
  - `[新增]` `projects/p6-ai-spec-ops-platform/.dockerignore` — 排除 `node_modules`、`dist`、`.git`、`.env*`、`.playwright`、`playwright-report`、`*.test.ts` 与 `e2e/`
  - `[新增]` `projects/p6-ai-spec-ops-platform/Dockerfile` — 生产级 3 阶段多阶段构建（`deps` → `builder` → `runner`：`node:22.14.0-alpine`、`--frozen-lockfile`、`pnpm prune --prod`、`COPY --chown=node:node`、`USER node`、`HEALTHCHECK` 探测 `/health`、`CMD ["node", "dist/server/start.js"]`）
  - `[新增]` `projects/p6-ai-spec-ops-platform/docker-compose.prod.yml` — 生产级编排（`app` + `postgres:16-alpine` + `redis:7-alpine`，全套 `healthcheck` + `depends_on: condition: service_healthy`、`no-new-privileges:true`、环境变量占位符零硬编码密钥、命名数据卷）
  - `[新增]` `projects/p6-ai-spec-ops-platform/deploy/p5-monorepo.Dockerfile` — 面向 `P5` pnpm Monorepo 的生产级多阶段裁剪 Dockerfile（使用 `pnpm deploy --filter=@ts-expert/p5-api --prod /prod/api` 提取最小运行子集 + `USER node` + `HEALTHCHECK`）
  - `[新增]` `projects/p6-ai-spec-ops-platform/deploy/ci-cd.github-actions.yml` — 完整企业级 GitHub Actions 流水线（`permissions: contents: read`、`concurrency` 取消过期运行、pnpm 缓存、`--frozen-lockfile`、`Lint/边界 → Typecheck → Unit/Integration Test → Build & Docker Smoke → Migrate → Deploy`）
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.ts` — 纯 TS 生产交付物静态审计引擎（审计 Dockerfile 多阶段/非 root/`HEALTHCHECK`/无密钥、`docker-compose.prod.yml` 健康依赖/安全选项/无明文密码、GitHub Actions 门禁完整性与锁文件规范）
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.test.ts` — Vitest 自动化测试（含正反用例 + 对本仓库真实落盘的 4 份交付配置文件执行零告警自检）
  - `[修改]` `projects/p6-ai-spec-ops-platform/AGENTS.md` — 追加第 3 节：容器化与 CI/CD 交付红线
  - `[修改]` `projects/p6-ai-spec-ops-platform/README.md` — 补充 L40 生产构建、容器化交付与 CI/CD 门禁指引
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck` → 退出码 `0`
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build` → 真实生成 `dist/server/start.js` 且退出码 `0`
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test` → 原有 9 条 + 新增交付审计测试全部绿灯通过
  - `pnpm run verify:lesson -- L40` 与 `pnpm run verify:all` → 全仓退出码 `0`

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| **多阶段构建（Multi-Stage Build）** | 第 3.1 节 | 在同一份 Dockerfile 里拆分构建阶段与运行阶段，只把编译好的最小产物拷进最终轻量镜像的技术 |
| **镜像层与构建缓存（Image Layer & Build Cache）** | 第 3.1 节 | 镜像由只读文件层逐层叠加而成；前面的层内容不变时，Docker 直接复用缓存层跳过重做 |
| **构建上下文与忽略清单（Build Context & `.dockerignore`）** | 第 3.2 节 | 执行 `docker build` 时发给构建引擎的目录打包快照，`.dockerignore` 用来把 `node_modules`/`.env`/`.git` 挡在门外 |
| **非 Root 容器运行（Non-Root Container User）** | 第 3.3 节 | 在生产镜像中显式切换到普通低权限账号（如 `USER node`）运行服务，收窄漏洞利用后的破坏半径 |
| **健康检查指令（`HEALTHCHECK`）** | 第 3.3 节 | 写在 Dockerfile 或 Compose 中的定时探测命令，让容器引擎自动判断服务是否真正存活可接流 |
| **Monorepo 生产裁剪（`pnpm deploy --prod`）** | 第 3.3 节 | 从 pnpm Monorepo 中只抽取某个目标子包及其必需生产依赖到独立目录，避免把整个大仓库全打进镜像 |
| **持续集成与持续交付（CI/CD）** | 第 4.1 节 | 每次提交代码自动跑静态检查/测试/构建（CI），并通过门禁后自动推进迁移与上线（CD）的工程流水线 |
| **质量门禁与快速失败（Quality Gate & Fail-Fast）** | 第 4.1 节 | 流水线中强制达标才能放行的检查关卡；任一前序关卡挂掉立刻红灯阻断，绝不带病进入后续部署 |
| **锁文件冻结安装（`--frozen-lockfile`）** | 第 4.2 节 | 强制 CI 严格按 `pnpm-lock.yaml` 精确版本安装依赖，发现与 `package.json` 不一致直接报错阻止漂移 |
| **并发控制组（GitHub Actions `concurrency`）** | 第 4.2 节 | 同一分支短时间连续推送多次时，自动取消排队中的旧 CI 任务或串行化部署任务，防止旧包覆盖新包 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：单阶段肥胖镜像（1,240 MB）vs 三阶段瘦身镜像（`deps` → `builder` → `runner`，168 MB）文件流向与体积对比图；
  2. `flowchart LR`：企业级 GitHub Actions CI/CD 质量门禁 DAG（`Lint/Boundary` + `Typecheck` + `Test` 并行门禁 → `Build & Docker Smoke` → `Migrate` → `Deploy`）及 Fail-Fast 阻断路径。
- **高频报错 FAQ 预判（≥3 条）**：
  1. **加了 `USER node` 后容器启动报 `EACCES: permission denied` 怎么办？**（原因：`COPY` 默认属主是 `root`，需用 `COPY --chown=node:node`）
  2. **为什么 Docker 镜像在本地 `pnpm start` 能跑，进容器用 `npm start` 或 shell 形式 `CMD npm start` 却收不到 `SIGTERM` 优雅停机信号？**（原因：shell 包装层 `sh -c` 成了 PID 1 吞掉信号，必须用 exec 数组形式 `CMD ["node", "dist/server/start.js"]`）
  3. **为什么 CI 里 `pnpm install --frozen-lockfile` 突然红灯报错 `ERR_PNPM_OUTDATED_LOCKFILE`？**（原因：本地改了 `package.json` 没提交更新后的 `pnpm-lock.yaml`，禁止为了图省事删掉 `--frozen-lockfile`）
  4. **为什么 `docker compose up` 时应用容器总是先连不上 PostgreSQL 崩溃？**（原因：只写了 `depends_on: [postgres]` 只等容器启动不等数据库就绪，必须配合 `healthcheck` 与 `condition: service_healthy`）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 为什么单阶段 Dockerfile 末尾加 `RUN rm -rf` 既瘦身失败又藏密钥隐患？② `CMD ["node", "dist/server/start.js"]` 与 `CMD node dist/server/start.js` 在容器停机时的本质差异。
  - 排错/读代码题（2 题）：① 挑出一段含 3 处生产缺陷（`COPY . .` 在 `install` 前、无 `USER node`、明文 `ENV DB_PASSWORD=...`）的 Dockerfile 问题并修复；② 挑出一段含 2 处 CI 致命漏洞（裸 `pnpm install` + `continue-on-error: true` 绕过单测）的 GitHub Actions YAML 问题。
  - 动手拓展题（1 题）：为 `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.ts` 新增一条审计规则（拦截 Dockerfile 使用浮动标签 `FROM node:latest` 或未锁定大版本），并在 `delivery-audit.test.ts` 中补齐对应单测。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段三 · 企业实战期）：
  - **推荐用法**：先写清约束清单（基础镜像锁定版本、三阶段瘦身、`USER node`、`HEALTHCHECK`、零硬编码密钥、`--frozen-lockfile`、最小权限 `permissions`），让 AI 起草 Dockerfile / GitHub Actions YAML 后，必须通过本地 `delivery-audit` 静态门禁与真实构建验证；
  - **严格禁令**：严禁直接让 AI 生成“万能单阶段 Dockerfile”或为了消除 CI 报错听从 AI 加 `continue-on-error: true` / 删 `--frozen-lockfile` / 把密钥硬编码进 YAML。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（2 个）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
