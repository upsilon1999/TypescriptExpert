# `L40`：容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions

> **所属阶段**：`Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L19](../../phase-03-backend-foundations/L19-http-and-node-network-layer/02-lesson.md) · [L31](../../phase-04-enterprise-nestjs/L31-observability-health-probes-and-p4-acceptance/02-lesson.md) · [L32](../../phase-05-fullstack-monorepo/L32-pnpm-monorepo-and-shared-contracts/02-lesson.md) · [L38](../L38-test-pyramid-and-playwright-e2e/02-lesson.md) · [L39](../L39-fullstack-performance-troubleshooting/02-lesson.md) | **关联 Demo**：`demos/L40-D01-dockerfile-multistage-audit`、`demos/L40-D02-ci-cd-pipeline-gate` | **关联项目**：`projects/p6-ai-spec-ops-platform`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清楚单阶段生产镜像为什么动辄膨胀到 `1.2GB+` 且暗藏密钥残留风险，并掌握 `deps` → `builder` → `runner` 三阶段瘦身到 `200MB` 以内的方法。
- [ ] 独立编写符合生产安全基线的 `Dockerfile`（精准层缓存排序、`.dockerignore`、`pnpm deploy --prod` Monorepo 裁剪、`USER node` 非 `root` 运行、`HEALTHCHECK` 与 exec 数组形式 `CMD`）。
- [ ] 配置基于 `condition: service_healthy` 与零硬编码密钥的生产级 `docker-compose.prod.yml`。
- [ ] 设计并审计包含 `permissions` 最小权限、`concurrency` 并发控制、`--frozen-lockfile` 与 `Lint → Typecheck → Test → Build → Migrate → Deploy` 质量门禁的 GitHub Actions 流水线。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与前序 `P6` 测试正常：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

设想一个真实的周五傍晚发布现场：你的全栈服务在本地测试全绿、性能压测也达标了。为了赶紧上线，你让同事随手写了一份 8 行单阶段 `Dockerfile`：直接 `FROM node:22`，紧接着 `COPY . .`、`COPY .env .env`、`RUN pnpm install`、`RUN pnpm run build`，最后顺手加了一句 `RUN rm -rf src .env` 以为这样就“既删了源码又抹掉了密钥”。

镜像推上生产集群后，**四场事故同时爆发**：
1. **拉镜像慢如蜗牛**：镜像体积高达 **1.24 GB**（完整 Debian 操作系统 + TypeScript 编译器 + Playwright/Vitest 等全部 `devDependencies`），紧急扩容一台新机器要拉 4 分钟；
2. **安全扫描直接拉响最高警报**：虽然最后执行了 `rm -rf .env`，但安全团队用 `docker history` 抽出前面一层，把明文数据库密码读了个一干二净，而且容器以 `root` 最高权限运行；
3. **CI 慢到没人愿意提 PR**：因为 `COPY . .` 写在 `pnpm install` 前面，哪怕只改了一个错别字，每次构建都要重新安装全部依赖；
4. **坏代码一路畅通推上生产**：有人嫌 CI 里一条单测偶尔报错烦人，随手加了 `continue-on-error: true` 并删了 `--frozen-lockfile`，结果把不兼容的新依赖直接带进了线上。

今天这节课，我们就用企业级工程化手段，把**容器瘦身与安全基线**和**不可绕过的 CI/CD 质量门禁**彻底焊死在交付流水线上。

---

## 3. 核心概念精讲

### 3.1 镜像层与多阶段构建：为什么不能把 `devDependencies` 打进生产镜像？

> **新术语解释**：**镜像层与构建缓存（Image Layer & Build Cache）** —— Docker 镜像并不是一整块单一文件，而是像一摞按顺序叠放的只读透明胶片，每一条 `COPY`/`RUN` 指令都会生成一层；只要前面所有层的内容没变，Docker 就会直接复用旧缓存跳过重做。
>
> **新术语解释**：**多阶段构建（Multi-Stage Build）** —— 在同一份 `Dockerfile` 里写多个 `FROM ... AS <阶段名>`，前几个阶段专门用来装全量工具和编译代码，最后一个阶段另起一张干净的轻底座，只用 `COPY --from=builder` 把编译好的最小运行产物拷进来，彻底丢弃编译工具和中间垃圾层。

#### 生活化类比：毛坯房装修 vs 精装交付
- **单阶段构建**就像装修完新房后，把电钻、脚手架、水泥袋、施工图纸（`typescript`、`vitest`、`@playwright/test`、原始 `.ts` 文件）统统留在客厅里，再把房子打包运给业主——又重又不安全。就算你拿一块白布把水泥袋盖起来（在后面加 `RUN rm -rf`），前面那张“透明胶片”上依然印着它的完整内容，总重量一克也没减。
- **多阶段构建**则是先在施工车间（`deps` + `builder` 阶段）用全套电钻把家具做好，然后只把成品家具搬进一间全新空旷的精装公寓（`runner` 阶段）。车间里的废料和工具留在原地销毁，完全不进交付镜像。

```mermaid
flowchart LR
  subgraph BAD["单阶段肥胖镜像 (~1240 MB)"]
    B1["node:22 完整 Debian (~910 MB)"] --> B2["COPY . . & .env (密钥残留层)"] --> B3["全量 devDeps + 源码 (~330 MB)"]
  end

  subgraph GOOD["三阶段瘦身镜像 (~168 MB)"]
    G1["阶段 1: deps\nnode:22.14.0-alpine\n仅复制锁文件安装"] --> G2["阶段 2: builder\n编译 dist/ 并执行\npnpm prune --prod"] --> G3["阶段 3: runner\n干净 alpine + 仅拷 dist/ 与生产依赖\nUSER node + HEALTHCHECK"]
  end
```

> **类比边界提醒**：真实容器文件系统底层是 Linux 联合挂载（OverlayFS）。上层执行 `rm` 时并不是物理擦除下层数据，而是写入一个叫 `whiteout` 的隐藏遮罩标记；因此**只有换一个全新的 `FROM` 运行阶段，才能真正把体积和敏感层历史彻底清零**。

---

### 3.2 构建上下文、`.dockerignore` 与层缓存排序铁律

> **新术语解释**：**构建上下文与忽略清单（Build Context & `.dockerignore`）** —— 当你执行 `docker build .` 时，Docker CLI 会先将当前目录打包发给构建引擎，这份打包快照就是构建上下文；`.dockerignore` 的作用和 `.gitignore` 类似，专门把本地庞大的 `node_modules`、`.git`、`.env*`、测试报告提前拦在门外，不让它们进构建快照。

#### 为什么层缓存排序能让热构建从 3 分钟缩到 12 秒？
把构建想象成**搭乐高积木塔**：只要第 2 块积木换了，第 3、4、5 块全得推倒重搭。
- **错误顺序**：一上来就 `COPY . .`，再 `RUN pnpm install`。业务源码每天改几十次，导致下面的 `pnpm install` 缓存天天失效。
- **正确顺序**：
  1. 先复制极少变动的依赖清单：`COPY package.json pnpm-lock.yaml ./`
  2. 执行锁定安装：`RUN pnpm install --frozen-lockfile`（这一层会被稳稳缓存数周！）
  3. 最后才复制高频变动的业务源码：`COPY src ./src` 与 `RUN pnpm run build`。

> **新术语解释**：**Docker 新一代构建引擎（Docker BuildKit）** —— Docker 内置的现代并发构建引擎，支持多阶段并行构建、`--mount=type=cache` 跨构建缓存挂载，以及自动跳过最终镜像不需要的无关阶段。
>
> **新术语解释**：**Node.js 包管理器协调器（Corepack）** —— Node.js 内置的包管理器版本协调工具；在精简版 `node:22-alpine` 镜像里没有预装 `pnpm`，执行 `corepack enable && corepack prepare pnpm@10.22.0 --activate` 即可按锁定版本启用 `pnpm`，无需额外全局安装。

> **类比边界提醒**：Docker BuildKit 判断缓存是否命中看的是**指令文本 + 复制文件的校验和**。配合 `--mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store` 挂载持久化缓存目录，即使 `pnpm-lock.yaml` 新增了一个小包，也只需增量下载那 1 个包，无需重拉整个仓库依赖。

---

### 3.3 非 `root` 安全基线、`HEALTHCHECK` 与 pnpm Monorepo 裁剪

> **新术语解释**：**非 Root 容器运行（Non-Root Container User）** —— 容器镜像默认以操作系统最高权限账号 `root`（UID 0）启动进程；生产规范要求在最终运行阶段使用 `USER node` 切换到普通低权限用户，把应用漏洞的破坏半径锁死在最低限度。
>
> **新术语解释**：**健康检查指令（`HEALTHCHECK`）** —— 写在 `Dockerfile` 或 Compose 中的定时探测命令（如每隔 30 秒请求一次 `/api/v1/health`），连续失败达到阈值时将容器标记为 `unhealthy`，便于编排层自动重启或摘除流量。
>
> **新术语解释**：**Monorepo 生产裁剪（`pnpm deploy --prod`）** —— 在 `L32` 学过的 pnpm Monorepo 中，仓库里同时放着前端、后端与共享包；`pnpm --filter <目标包> --prod deploy /prod/api` 会只把这一个目标服务及其必需的 `dependencies` 抽离到独立纯净目录，不带走其他子包和任何 `devDependencies`。

#### 安全基线三件套（缺一不可）
1. **文件归属与降权**：先用 `COPY --from=builder --chown=node:node` 把产物所有权交给 `node` 用户，再写 `USER node`。
2. **零硬编码密钥**：绝对禁止在 `Dockerfile` 里写 `COPY .env` 或 `ENV DB_PASSWORD=xxx`；所有密钥必须在容器启动时由编排层或密钥管理系统通过环境变量注入。
3. **exec 数组形式启动**：启动命令必须写成 `CMD ["node", "dist/server/start.js"]`，不能写成 shell 字符串形式 `CMD node dist/server/start.js`（原因我们会在第 5 节底层原理中拆透）。

---

### 3.4 CI/CD 质量门禁流水线与 GitHub Actions 核心机制

> **新术语解释**：**持续集成与持续交付（CI/CD）** —— 每次提交代码或发起 PR 时，自动在干净云端环境运行代码检查、类型校验、测试与构建称为持续集成（CI）；验证全绿后自动按规范推进数据库迁移与生产发布称为持续交付（CD）。
>
> **新术语解释**：**质量门禁与快速失败（Quality Gate & Fail-Fast）** —— 流水线中每一道必须全绿才放行的安检关卡（Lint、Typecheck、Test、Build、Migrate）；只要前序任何一关红灯，后续迁移与上线立刻全部熔断跳过，绝不带病发版。
>
> **新术语解释**：**锁文件冻结安装（`--frozen-lockfile`）** —— 强制 `pnpm install` 严格按 `pnpm-lock.yaml` 里记录的精确版本树安装依赖；如果 `package.json` 改了但忘了更新锁文件，CI 直接报错拦截，防止偷偷装进未经测试的新版小依赖。
>
> **新术语解释**：**并发控制组（GitHub Actions `concurrency`）** —— 给同一分支或 PR 的流水线贴上同一个组名。在 PR 阶段连续推送时，通过 `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` 自动取消过期的旧校验任务节省算力；而在 `main` 主分支执行数据库迁移与部署时，必须保持 `cancel-in-progress: false` 串行排队，**严禁中途强杀正在执行的 `prisma migrate deploy` 与滚动发布**。

```mermaid
flowchart LR
  P["PR / Push 触发\n(permissions: read\nconcurrency 控制)"] --> Q["关卡 1: quality-gate\n--frozen-lockfile\nLint -> Typecheck -> Test"]
  Q -- "任一失败: Fail-Fast 阻断" --> X["红灯拦截\n禁止迁移与上线"]
  Q -- "全绿放行" --> B["关卡 2: build-and-container-check\ntsc 生产编译 + 多阶段 Docker 验真"]
  B -- "仅 main 分支" --> M["关卡 3: migrate\nprisma migrate deploy\n(secrets 注入)"]
  M -- "迁移成功" --> D["关卡 4: deploy\n不可变 Commit SHA Tag\n零宕机滚动上线"]
```

> **类比边界提醒**：质量门禁就像**飞机起飞前的强制核对单**——任何一项红灯都必须中止起飞。但真实生产发布还要额外区分：PR 阶段只跑到关卡 2（验证构建与镜像能打通，绝不触碰生产库），只有合入 `main` 分支并通过环境审批后，才串行进入关卡 3（迁移）与关卡 4（部署）。

---

## 4. 最小化独立 Demo 演练

> 为了避免被宿主机 Docker Desktop 环境差异或外网网速干扰，我们把本课最核心的两大机制拆成了 2 个零外部依赖、100% 确定性的 TypeScript 独立实验室，你可以秒级运行并亲手把配置“改坏”来观察门禁拦截。

### 4.1 Demo 1：Docker 多阶段瘦身与层缓存安全审计实验室

- **所在目录**：`demos/L40-D01-dockerfile-multistage-audit/`
- **本 Demo 只讲透一件事**：用纯 TypeScript 镜像层体积模拟器与安全/缓存审计器，量化对比单阶段肥胖 Dockerfile（1,240 MB）与三阶段瘦身 Dockerfile（168 MB），并实测 `COPY` 顺序破坏缓存的代价。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run typecheck
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test
pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== [实验 1] 反面教材：单阶段肥胖 Dockerfile ===
阶段数: 1 | 估算体积: 1240 MB | 热构建耗时: 185s | 非 root: false
命中告警 (5): SINGLE_STAGE_BLOAT, MISSING_NON_ROOT_USER, CACHE_BUST_COPY_BEFORE_INSTALL, SECRET_OR_ENV_IN_LAYER, MISSING_HEALTHCHECK

=== [实验 2] 生产规范：三阶段瘦身 Dockerfile ===
阶段数: 3 | 估算体积: 168 MB (瘦身 86.5%) | 热构建耗时: 12s | 非 root: true
命中告警 (0): NONE (通过)

=== [实验 3] 缓存排序破坏对照（COPY . . 提前到 pnpm install 之前） ===
热构建耗时变化: 12s -> 185s | 命中告警: CACHE_BUST_COPY_BEFORE_INSTALL
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L40-D01-dockerfile-multistage-audit/src/index.ts`：

```ts
import path from "node:path";
import { fileURLToPath } from "node:url";

export type AuditCode =
  | "SINGLE_STAGE_BLOAT"
  | "MISSING_NON_ROOT_USER"
  | "CACHE_BUST_COPY_BEFORE_INSTALL"
  | "SECRET_OR_ENV_IN_LAYER"
  | "MISSING_HEALTHCHECK";

export interface ImageAuditReport {
  readonly stageCount: number;
  readonly finalSizeMb: number;
  readonly warmRebuildSeconds: number;
  readonly runsAsNonRoot: boolean;
  readonly findings: readonly AuditCode[];
}

// 反面教材：单阶段肥胖 Dockerfile（包含完整 Debian 基底、devDependencies、源码、密钥层且以 root 运行）
export const BAD_SINGLE_STAGE_DOCKERFILE = `
FROM node:22
WORKDIR /app
COPY . .
COPY .env .env
RUN pnpm install
RUN pnpm run build
RUN rm -rf src .env
CMD ["node", "dist/server/start.js"]
`.trim();

// 生产规范：三阶段瘦身 Dockerfile（deps -> builder -> runner + 层缓存顺序 + USER node + HEALTHCHECK）
export const GOOD_MULTISTAGE_DOCKERFILE = `
FROM node:22.14.0-alpine AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

FROM deps AS builder
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN pnpm run build && pnpm prune --prod

FROM node:22.14.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/package.json ./package.json
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:4178/api/v1/health || exit 1
CMD ["node", "dist/server/start.js"]
`.trim();

interface ParsedStage {
  readonly baseImage: string;
  readonly lines: readonly string[];
}

function splitStages(dockerfile: string): readonly ParsedStage[] {
  const stages: { baseImage: string; lines: string[] }[] = [];
  for (const rawLine of dockerfile.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const fromMatch = /^FROM\s+(\S+)/i.exec(line);
    if (fromMatch?.[1]) {
      stages.push({ baseImage: fromMatch[1], lines: [line] });
    } else if (stages.length > 0) {
      stages[stages.length - 1]!.lines.push(line);
    }
  }
  return stages;
}

export function auditDockerfile(dockerfile: string): ImageAuditReport {
  const stages = splitStages(dockerfile);
  const findings: AuditCode[] = [];
  const finalStage = stages[stages.length - 1];
  const finalLines = finalStage?.lines ?? [];

  // 1. 估算最终镜像体积（MB）：Alpine 基底远小于完整 Debian；单阶段会残留 devDependencies 与工具链
  const baseMb = finalStage?.baseImage.includes("alpine") ? 132 : 910;
  const hasPruneOrDeploy = stages.some((s) =>
    s.lines.some((l) => /pnpm\s+(prune\s+--prod|deploy\s+--prod)/i.test(l)),
  );
  const depsMb = stages.length >= 2 && hasPruneOrDeploy ? 28 : 260;
  const appAndLayersMb = stages.length >= 2 ? 8 : 70;
  const finalSizeMb = baseMb + depsMb + appAndLayersMb;

  if (stages.length < 2) findings.push("SINGLE_STAGE_BLOAT");

  // 2. 检查最终运行阶段最后一条生效的 USER 是否为非 root/非 0 用户（防止先 USER node 又切回 root）
  const userLines = finalLines.filter((l) => /^USER\s+\S+/i.test(l));
  const lastUserSpec = /^USER\s+(\S+)/i.exec(userLines[userLines.length - 1] ?? "")?.[1];
  const runsAsNonRoot = lastUserSpec !== undefined && !/^(root|0)(:.*)?$/i.test(lastUserSpec);
  if (!runsAsNonRoot) findings.push("MISSING_NON_ROOT_USER");

  // 3. 检查层缓存排序：若在 pnpm install 之前就执行 COPY . .，改一行业务代码就会击穿依赖缓存
  let cacheBusted = false;
  for (const stage of stages) {
    const copyAllIdx = stage.lines.findIndex((l) => /^COPY\s+\.\s+\./i.test(l));
    const installIdx = stage.lines.findIndex((l) => /pnpm\s+install/i.test(l));
    if (copyAllIdx !== -1 && installIdx !== -1 && copyAllIdx < installIdx) {
      cacheBusted = true;
    }
  }
  if (cacheBusted) findings.push("CACHE_BUST_COPY_BEFORE_INSTALL");

  // 4. 检查密钥/环境文件泄露到镜像层（即便后续 RUN rm -rf 也无法抹去下层记录）
  const hasSecretLayer = stages.some((s) =>
    s.lines.some((l) => /^COPY\s+.*\.env\b|^ENV\s+\S*(SECRET|PASSWORD|TOKEN)=/i.test(l)),
  );
  if (hasSecretLayer) findings.push("SECRET_OR_ENV_IN_LAYER");

  // 5. 检查最终运行阶段是否配置 HEALTHCHECK
  const hasHealthcheck = finalLines.some((l) => /^HEALTHCHECK\b/i.test(l));
  if (!hasHealthcheck) findings.push("MISSING_HEALTHCHECK");

  return {
    stageCount: stages.length,
    finalSizeMb,
    warmRebuildSeconds: cacheBusted ? 185 : 12,
    runsAsNonRoot,
    findings,
  };
}

function runDemo(): void {
  const bad = auditDockerfile(BAD_SINGLE_STAGE_DOCKERFILE);
  const good = auditDockerfile(GOOD_MULTISTAGE_DOCKERFILE);
  const reductionPct = (((bad.finalSizeMb - good.finalSizeMb) / bad.finalSizeMb) * 100).toFixed(1);

  console.log("=== [实验 1] 反面教材：单阶段肥胖 Dockerfile ===");
  console.log(
    `阶段数: ${bad.stageCount} | 估算体积: ${bad.finalSizeMb} MB | 热构建耗时: ${bad.warmRebuildSeconds}s | 非 root: ${bad.runsAsNonRoot}`,
  );
  console.log(`命中告警 (${bad.findings.length}): ${bad.findings.join(", ")}`);

  console.log("\n=== [实验 2] 生产规范：三阶段瘦身 Dockerfile ===");
  console.log(
    `阶段数: ${good.stageCount} | 估算体积: ${good.finalSizeMb} MB (瘦身 ${reductionPct}%) | 热构建耗时: ${good.warmRebuildSeconds}s | 非 root: ${good.runsAsNonRoot}`,
  );
  console.log(`命中告警 (${good.findings.length}): ${good.findings.length === 0 ? "NONE (通过)" : good.findings.join(", ")}`);

  console.log("\n=== [实验 3] 缓存排序破坏对照（COPY . . 提前到 pnpm install 之前） ===");
  const brokenCacheDockerfile = GOOD_MULTISTAGE_DOCKERFILE.replace(
    "COPY package.json pnpm-lock.yaml ./",
    "COPY . .",
  );
  const broken = auditDockerfile(brokenCacheDockerfile);
  console.log(
    `热构建耗时变化: ${good.warmRebuildSeconds}s -> ${broken.warmRebuildSeconds}s | 命中告警: ${broken.findings.join(", ")}`,
  );
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  runDemo();
}
```

- **第 20–29 行在做什么**：`BAD_SINGLE_STAGE_DOCKERFILE` 复现了新手最常写的 5 大陷阱（完整 `node:22` 基底、把 `COPY . .` 写在 `pnpm install` 前面、把 `.env` 拷进镜像层指望后面 `rm` 删掉、未切非 `root`、无 `HEALTHCHECK`）。
- **第 32–52 行在做什么**：`GOOD_MULTISTAGE_DOCKERFILE` 用 `deps`、`builder`、`runner` 三阶段把最终体积从 `1240 MB` 压到 `168 MB`（瘦身 `86.5%`），且全流程满足安全与缓存基线。
- **第 74–125 行在做什么**：`auditDockerfile()` 把 Dockerfile 按 `FROM` 拆成阶段数组，并针对体积、最后生效的非 `root` 用户、缓存排序、密钥层和健康探针执行 5 项确定性规则审计。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（删掉 `USER node` 触发安全门禁拦截）：**
1. 打开 `demos/L40-D01-dockerfile-multistage-audit/src/index.ts`，找到第 `49` 行的 `USER node` 并临时删除。
2. 重新运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l40-d01-dockerfile-multistage-audit run test
   ```
3. **你会看到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L40-D01: Docker 多阶段瘦身与安全缓存审计 > 三阶段瘦身 Dockerfile 体积小于 200MB、非 root 运行且 0 告警通过
   AssertionError: expected false to be true // Object.is equality
   ```
4. **人话翻译与底层启示**：删除 `USER node` 后最终镜像退回以 UID 0（`root`）运行，测试门禁在本地就立刻亮红灯拦住。
5. **实验收尾**：补回 `USER node`，再跑一次 `test` 确认恢复全绿。

**实验 2（把 `COPY . .` 提前到 `pnpm install` 之前击穿缓存）：**
1. 打开 `demos/L40-D01-dockerfile-multistage-audit/src/index.ts`，找到第 `35` 行 `COPY package.json pnpm-lock.yaml ./`，临时改成 `COPY . .`。
2. 重新运行 `test`，你会看到热构建耗时从 `12s` 飙升到 `185s` 并报错：
   ```text
   AssertionError: expected 185 to be 12 // Object.is equality
   ```
3. **实验收尾**：改回 `COPY package.json pnpm-lock.yaml ./`，再次运行 `test` 确认恢复全绿。

---

### 4.2 Demo 2：CI/CD 质量门禁有向无环图（DAG）与 GitHub Actions 安全审计实验室

- **所在目录**：`demos/L40-D02-ci-cd-pipeline-gate/`
- **本 Demo 只讲透一件事**：演示 `Lint → Typecheck → Test → Build → Migrate → Deploy` 的 Fail-Fast 阻断，以及拦截裸 `pnpm install`、`continue-on-error: true` 放水和明文密钥的工作流安全审计。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run typecheck
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run test
pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L40-D02-ci-cd-pipeline-gate/src/index.ts`：

```ts
import path from "node:path";
import { fileURLToPath } from "node:url";

export type JobId = "lint" | "typecheck" | "test" | "build" | "migrate" | "deploy";
export type JobOutcome = "PASSED" | "FAILED" | "SKIPPED_BY_UPSTREAM_FAILURE";

export interface PipelineJob {
  readonly id: JobId;
  readonly needs: readonly JobId[];
  readonly willFail?: boolean;
}

export interface PipelineRunResult {
  readonly released: boolean;
  readonly outcomes: Readonly<Record<JobId, JobOutcome>>;
}

export type WorkflowFinding =
  | "MISSING_FROZEN_LOCKFILE"
  | "BYPASS_GATE_CONTINUE_ON_ERROR"
  | "OVERPRIVILEGED_PERMISSIONS"
  | "MISSING_CONCURRENCY_GUARD"
  | "HARDCODED_SECRET_IN_YAML";

// 生产级 GitHub Actions 流水线核心片段
export const PROD_WORKFLOW_YAML = `
name: Production CI/CD
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}
jobs:
  quality-gate:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm install --frozen-lockfile
      - run: pnpm run lint
      - run: pnpm run typecheck
      - run: pnpm run test
  build-and-migrate:
    needs: [quality-gate]
    steps:
      - run: pnpm run build
      - run: pnpm prisma migrate deploy
        env:
          DATABASE_URL: \${{ secrets.PROD_DATABASE_URL }}
`.trim();

// 反面教材：含 5 处高危配置缺陷的流水线
export const RISKY_WORKFLOW_YAML = `
name: Risky Deploy
permissions: write-all
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm install
      - run: pnpm run test
        continue-on-error: true
      - run: echo "DATABASE_URL=postgres://admin:SuperSecret123@db/prod"
`.trim();

export function createStandardPipeline(failingJob?: JobId): readonly PipelineJob[] {
  return [
    { id: "lint", needs: [], willFail: failingJob === "lint" },
    { id: "typecheck", needs: [], willFail: failingJob === "typecheck" },
    { id: "test", needs: ["lint", "typecheck"], willFail: failingJob === "test" },
    { id: "build", needs: ["test"], willFail: failingJob === "build" },
    { id: "migrate", needs: ["build"], willFail: failingJob === "migrate" },
    { id: "deploy", needs: ["build", "migrate"], willFail: failingJob === "deploy" },
  ];
}

export function executePipeline(jobs: readonly PipelineJob[]): PipelineRunResult {
  const outcomes: Record<JobId, JobOutcome> = {
    lint: "SKIPPED_BY_UPSTREAM_FAILURE",
    typecheck: "SKIPPED_BY_UPSTREAM_FAILURE",
    test: "SKIPPED_BY_UPSTREAM_FAILURE",
    build: "SKIPPED_BY_UPSTREAM_FAILURE",
    migrate: "SKIPPED_BY_UPSTREAM_FAILURE",
    deploy: "SKIPPED_BY_UPSTREAM_FAILURE",
  };
  for (const job of jobs) {
    const upstreamBroken = job.needs.some((dep) => outcomes[dep] !== "PASSED");
    if (upstreamBroken) {
      outcomes[job.id] = "SKIPPED_BY_UPSTREAM_FAILURE";
      continue;
    }
    outcomes[job.id] = job.willFail ? "FAILED" : "PASSED";
  }
  return {
    released: outcomes.deploy === "PASSED",
    outcomes,
  };
}

export function auditWorkflowYaml(yamlText: string): readonly WorkflowFinding[] {
  const findings: WorkflowFinding[] = [];
  if (/pnpm\s+install\b(?![^\n]*--frozen-lockfile)/i.test(yamlText)) {
    findings.push("MISSING_FROZEN_LOCKFILE");
  }
  if (/continue-on-error\s*:\s*true/i.test(yamlText)) {
    findings.push("BYPASS_GATE_CONTINUE_ON_ERROR");
  }
  if (/permissions\s*:\s*write-all/i.test(yamlText)) {
    findings.push("OVERPRIVILEGED_PERMISSIONS");
  }
  if (!/^concurrency\s*:/m.test(yamlText)) {
    findings.push("MISSING_CONCURRENCY_GUARD");
  }
  if (/postgres:\/\/[^:\s]+:[^$\s{]+@/i.test(yamlText)) {
    findings.push("HARDCODED_SECRET_IN_YAML");
  }
  return findings;
}

function runDemo(): void {
  const green = executePipeline(createStandardPipeline());
  console.log("=== [实验 1] 全绿交付路径（Lint -> Typecheck -> Test -> Build -> Migrate -> Deploy） ===");
  console.log(`最终上线状态: ${green.released ? "RELEASED" : "BLOCKED"}`);
  console.log(JSON.stringify(green.outcomes));

  const blocked = executePipeline(createStandardPipeline("test"));
  console.log("\n=== [实验 2] Fail-Fast 质量门禁阻断（Test 失败，严禁迁移与上线） ===");
  console.log(`最终上线状态: ${blocked.released ? "RELEASED" : "BLOCKED"}`);
  console.log(JSON.stringify(blocked.outcomes));

  const prodFindings = auditWorkflowYaml(PROD_WORKFLOW_YAML);
  const riskyFindings = auditWorkflowYaml(RISKY_WORKFLOW_YAML);
  console.log("\n=== [实验 3] GitHub Actions 工作流安全门禁审计 ===");
  console.log(`生产规范模板告警数: ${prodFindings.length} (${prodFindings.length === 0 ? "PASS" : prodFindings.join(", ")})`);
  console.log(`反面教材模板告警数: ${riskyFindings.length} (${riskyFindings.join(", ")})`);
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  runDemo();
}
```

- **第 64–96 行在做什么**：`createStandardPipeline()` 与 `executePipeline()` 建模了真实 GitHub Actions 的 `needs` 依赖图（且全程零 `as` 类型断言）——只要 `test` 挂掉，`build`、`migrate`、`deploy` 全部因上游失败而被跳过，守住“坏代码绝不触碰生产库”的底线。
- **第 98–116 行在做什么**：`auditWorkflowYaml()` 扫描 5 类最常见的 CI/CD 高危反模式，确保流水线本身不会变成安全漏洞。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（删掉 `--frozen-lockfile` 触发依赖漂移告警）：**
1. 打开 `demos/L40-D02-ci-cd-pipeline-gate/src/index.ts`，把第 `37` 行的 `- run: pnpm install --frozen-lockfile` 临时改成 `- run: pnpm install`。
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l40-d02-ci-cd-pipeline-gate run test
   ```
3. **你会看到的报错关键词**：
   ```text
   AssertionError: expected [ 'MISSING_FROZEN_LOCKFILE' ] to deeply equal []
   ```
4. **实验收尾**：改回 `--frozen-lockfile`，确认恢复全绿。

**实验 2（给单测加 `continue-on-error: true` 试图放水）：**
1. 打开 `demos/L40-D02-ci-cd-pipeline-gate/src/index.ts`，在第 `40` 行 `- run: pnpm run test` 下方临时加一行 `        continue-on-error: true`。
2. 运行 `test`，你会看到拦截报错：
   ```text
   AssertionError: expected [ 'BYPASS_GATE_CONTINUE_ON_ERROR' ] to deeply equal []
   ```
3. **实验收尾**：删掉这行，再次运行 `test` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么 `CMD ["node", "dist/server/start.js"]` 和 `CMD node dist/server/start.js` 停机天差地别？

在 `L31` 我们学过优雅停机：发布新版本时，容器平台会先向容器里的 **1 号进程（PID 1）** 发送 `SIGTERM` 信号，给应用 30 秒把正在处理的 HTTP 请求和数据库事务收尾，超时才强杀 `SIGKILL`。
- **如果你写成 shell 字符串形式** `CMD node dist/server/start.js`：Docker 会悄悄把它包装成 `/bin/sh -c "node dist/server/start.js"`。此时 `/bin/sh` 成了 PID 1，而 `node` 只是它的子进程。`/bin/sh` 默认**不会把 `SIGTERM` 转发给子进程**！结果每次发版容器都会白白硬扛 30 秒，然后被 `SIGKILL` 粗暴掐死，正在支付或写库的请求瞬间中断。
- **写成 exec JSON 数组形式** `CMD ["node", "dist/server/start.js"]`：`node` 进程自己就是 PID 1，我们在 `src/server/start.ts` 里注册的 `process.on("SIGTERM", ...)` 会毫秒级收到信号并优雅关闭连接池与 HTTP 服务。

### 5.2 为什么必须先 `migrate` 再 `deploy`，且迁移必须向后兼容？

在滚动发布（Rolling Update）的几十秒切换窗口里，**旧版本容器和新版本容器会同时连接同一个生产数据库**：
- 如果你先上线新容器再跑迁移，新代码一启动就查一个还没建出来的新列，瞬间全站 `500`；
- 如果你在一次迁移里直接把旧代码还在读的列删掉（破坏性变更），迁移刚跑完，还没下线的旧容器瞬间全站 `500`；
- 因此企业标准做法必须结合 `L35` 学过的 **Expand-Contract（扩展-迁移-收缩）** 模式：本次发布的迁移只做向后兼容的增量（如加可空列、加新表、建并发索引 `CREATE INDEX CONCURRENTLY`），在流水线中先执行 `prisma migrate deploy`，成功后再用不可变的 Commit SHA 镜像标签（如 `registry/p6-app:<git-sha>`，**绝不用 `:latest`**）滚动上线，万一新版本有 Bug 可在 10 秒内切回上一个 SHA 镜像实现秒级回滚。

---

## 6. 实战项目集成（`projects/p6-ai-spec-ops-platform/`）

本课我们为 `P6` 补齐了真实的 TypeScript 生产编译输出、生产级三阶段 `Dockerfile`、`docker-compose.prod.yml`、面向 `P5` pnpm Monorepo 的裁剪 `Dockerfile` 模板、完整 GitHub Actions CI/CD 流水线，以及一套对真实落盘交付物自动执行的静态审计测试套件。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p6-ai-spec-ops-platform/tsconfig.build.json` | 生产编译配置，仅编译 `src/`（排除 `*.test.ts`）输出至 `dist/` |
| `修改` | `projects/p6-ai-spec-ops-platform/package.json` | 新增 `build` 与 `start:prod` 生产构建与启动脚本 |
| `修改` | `projects/p6-ai-spec-ops-platform/.gitignore` | 忽略编译产物目录 `dist/` |
| `新增` | `projects/p6-ai-spec-ops-platform/.dockerignore` | 隔离 `node_modules`、`.env*`、`.git`、`.playwright` 与测试文件 |
| `修改` | `projects/p6-ai-spec-ops-platform/src/server/app-server.ts` & `start.ts` | 支持可配置的 `HOST` 监听地址（本地默认 `127.0.0.1`，容器内通过 `HOST=0.0.0.0` 对宿主机暴露端口） |
| `新增` | `projects/p6-ai-spec-ops-platform/Dockerfile` | P6 三阶段瘦身生产 Dockerfile（Monorepo 根上下文 + `pnpm deploy --prod` + `HOST=0.0.0.0` + `USER node` + `HEALTHCHECK`） |
| `新增` | `projects/p6-ai-spec-ops-platform/docker-compose.prod.yml` | 生产级 Compose 编排（PG 16 + Redis 7 `REDISCLI_AUTH` 健康依赖、`no-new-privileges`、零明文密码） |
| `新增` | `projects/p6-ai-spec-ops-platform/deploy/p5-monorepo.Dockerfile` | 面向 `P5` 独立 Monorepo 拆仓并补齐子包 `build` 脚本后的 `pnpm deploy --prod` 生产参考模板 |
| `新增` | `projects/p6-ai-spec-ops-platform/deploy/ci-cd.github-actions.yml` | 完整企业级 GitHub Actions 流水线（PR 级 `cancel-in-progress` + `Lint → Typecheck → Test → Build → Migrate → Deploy`） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.ts` | 纯 TS 容器与 CI/CD 交付物静态审计门禁引擎（校验最后生效的非 `root`/非 `0` 用户） |
| `新增` | `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.test.ts` | 4 条 Vitest 测试，直接读取本仓库真实交付配置执行 0 违规自检并验证防 `USER 0` 绕过 |
| `修改` | `projects/p6-ai-spec-ops-platform/AGENTS.md` | 新增第 3 节：容器化与 CI/CD 生产交付红线 |
| `修改` | `projects/p6-ai-spec-ops-platform/README.md` | 补充 L40 生产构建与容器/CI 交付说明 |

### 关键实现解析

1. **为什么 Monorepo 里的 `Dockerfile` 必须以仓库根目录作为构建上下文？**
   在 pnpm Monorepo 中，`pnpm-lock.yaml`、`pnpm-workspace.yaml` 和根 `tsconfig.base.json` 都放在仓库根目录，子目录 `projects/p6-ai-spec-ops-platform/` 里并没有独立的锁文件和 `typescript` 依赖。如果盲目把构建上下文设在子目录，`COPY pnpm-lock.yaml` 和 `extends: "../../tsconfig.base.json"` 会直接报错。因此我们在 `docker-compose.prod.yml`（`context: ../..`）与 GitHub Actions（`context: .`）中统一使用仓库根上下文，配合 `pnpm --filter @ts-expert/p6-ai-spec-ops-platform --prod deploy /prod/p6` 精准裁剪出最小运行目录。（而 `deploy/p5-monorepo.Dockerfile` 则是面向将 `P5` 独立拆仓并补齐子包 `build` 脚本后的生产参考模板。）
2. **为什么容器内必须监听 `HOST=0.0.0.0`，而不能硬编码 `127.0.0.1`？**
   每个 Docker 容器都有独立的网络命名空间。如果 Node.js 服务写死 `server.listen(port, "127.0.0.1")`，那么它只接受容器内部的回环流量，宿主机通过 `-p 4178:4178` 转发进来的所有请求都会直接被拒（`Connection reset`）。因此我们在 `src/server/app-server.ts` 与 `start.ts` 中支持读取 `HOST` 环境变量（本地默认安全监听 `127.0.0.1`），并在 `Dockerfile` 与 `docker-compose.prod.yml` 中显式设置 `HOST=0.0.0.0`。
3. **为什么 `delivery-audit.ts` 既要合并续行，又要校验“最后一条生效的 `USER`”？**
   - 真实 Dockerfile 经常把长指令写成反斜杠续行（例如 `HEALTHCHECK ... \` 下一行紧跟 `CMD wget ...`），因此 `parseDockerfileStages()` 先用 `content.replace(/\\\r?\n\s*/g, " ")` 合并续行，避免把健康检查里的 `CMD` 误判成 shell 形式启动命令；
   - 如果有人先写了 `USER node` 之后又切回 `USER root` 或 `USER 0`，仅用 `.some()` 会被绕过，因此审计器专门取最终阶段最后一条 `USER` 指令并拦截 `root`/`0`。
   - 同时在 `docker-compose.prod.yml` 的 `redis` 服务中，我们通过 `environment: REDISCLI_AUTH: ${REDIS_PASSWORD:?...}` 给容器注入探针认证变量，确保 `redis-cli ping` 健康检查顺利通过、绝不会因为 `NOAUTH` 死锁 `app` 启动。

### 项目级验收命令

```powershell
# 1. TypeScript 严格类型检查
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. 真实编译生产产物（生成 dist/server/start.js）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build

# 3. 运行全套 Vitest 测试（含 L38 领域/HTTP/E2E 审计 + L39 性能压测 + L40 真实交付物自检，共 13 条）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test
```

预期终端输出 3 个测试文件共 **13 条测试全部通过**（退出码 `0`）。

---

## 7. 高频报错与踩坑 FAQ

### Q1：在 `Dockerfile` 里加上 `USER node` 后，容器启动报 `EACCES: permission denied` 怎么办？
- **根因解析**：`COPY` 指令默认把文件属主设成 `root:root`。如果运行阶段的 `node` 用户需要写入日志目录、临时缓存或读取权限受限的文件，就会触发权限拒绝。
- **一步步修复法**：
  1. 把运行阶段的复制指令统一改为 `COPY --from=builder --chown=node:node ...`；
  2. 如果容器同时启用了只读根文件系统（`read_only: true`），在 `docker-compose.prod.yml` 里把可写临时目录显式挂载为内存盘 `tmpfs: ["/tmp"]`，且尽量把日志打到标准输出 `stdout`（由宿主机采集，不在容器内写磁盘文件）。

### Q2：为什么容器内运行 `node` 服务，执行 `docker stop` 每次都要卡死整整 10 秒才退出？
- **根因解析**：几乎 100% 是因为 `Dockerfile` 的 `CMD` 写成了 shell 形式（如 `CMD pnpm start` 或 `CMD node dist/server/start.js`），导致 `/bin/sh` 占了 PID 1 且未把 `SIGTERM` 转发给 Node.js 进程，Docker 等满默认超时后只好发 `SIGKILL` 强杀。
- **一步步修复法**：
  1. 将 `CMD` 改为 JSON exec 数组形式：`CMD ["node", "dist/server/start.js"]`；
  2. 确认入口代码（如 `src/server/start.ts`）已监听 `process.on("SIGTERM", ...)` 并优雅关闭 HTTP 服务与数据库连接。

### Q3：为什么 CI 里 `pnpm install --frozen-lockfile` 突然报错 `ERR_PNPM_OUTDATED_LOCKFILE`？
- **根因解析**：这说明你修改了某个包的 `package.json`（新增、升级或删掉了依赖），却忘了在本地跑一次 `pnpm install` 并把更新后的 `pnpm-lock.yaml` 一起提交到 Git。
- **一步步修复法**：
  1. **严禁**为了图省事把 CI 里的 `--frozen-lockfile` 删掉；
  2. 在本地重新运行 `pnpm install`，确认 `git diff pnpm-lock.yaml` 合理后，将锁文件一并提交推送即可恢复绿灯。

### Q4：为什么 `docker compose up` 时应用容器总是第一次启动报 `ECONNREFUSED 5432` 崩溃重启？
- **根因解析**：Compose 里如果只写 `depends_on: [postgres]`，Docker 只保证 PostgreSQL 容器“进程启动了”，并不保证数据库引擎已经初始化完成并开始监听 5432 端口。
- **一步步修复法**：
  1. 在 `postgres` 服务下配置真实健康检查 `healthcheck`（使用 `pg_isready`）；
  2. 在 `app` 服务的 `depends_on` 下显式声明 `condition: service_healthy`，确保数据库真正就绪后再拉起 Node.js 应用。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：有人在单阶段 `Dockerfile` 的最后加了一行 `RUN rm -rf src .env node_modules/.cache`，声称这样既能让镜像体积减半又能彻底清除 `.env` 里的密钥。这种说法为什么是错的？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为 Docker 镜像层是**只增不减**的只读层堆栈。
- **原理解析**：前面 `COPY .env .env` 生成的层依然完整保存在镜像历史中；后面 `RUN rm -rf` 只是在更上面新增一层写入“遮罩标记（whiteout）”让最终挂载视图看不见它，既不会释放下面那层占用的磁盘空间，也挡不住任何拿到镜像的人解包历史层直接读出明文密钥。唯一正解是：用 `.dockerignore` 阻断敏感文件进入上下文，并通过多阶段构建开启全新的 `runner` 阶段。

</details>

**题 2**：为什么生产级 GitHub Actions 流水线在 `main` 分支合入后要拆成 `build-and-container-check` → `migrate` → `deploy`，而不是把 `prisma migrate deploy` 直接写进容器启动命令（`CMD`）里？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：把迁移塞进容器启动命令会在多实例扩容时引发并发迁移锁冲突，且失败时导致所有容器陷入无限重启循环（CrashLoop）。
- **原理解析**：生产环境往往同时运行多个应用副本；把数据库迁移抽为 CI/CD 流水线中**单次、串行、有前置构建门禁保护的独立关卡**，可以确保迁移只执行一次、日志集中可审计，且一旦迁移失败就立刻阻断上线，旧版本容器继续平稳对外提供服务。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这份 `Dockerfile` 藏着 **3 处严重生产缺陷**，请逐一指出并写出修复思路：

```dockerfile
FROM node:22
WORKDIR /app
COPY . .
ENV DATABASE_URL=postgresql://admin:ProdPass123@db:5432/app
RUN pnpm install --frozen-lockfile && pnpm run build
CMD node dist/server/start.js
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **缺陷 1（单阶段肥胖 + 缓存击穿）**：基于完整 Debian `node:22` 且未做多阶段裁剪，同时把 `COPY . .` 写在 `pnpm install` 之前，每次改业务代码都会击穿依赖安装缓存。
- **缺陷 2（密钥硬编码进镜像层 + 默认 `root` 运行）**：`ENV DATABASE_URL=...ProdPass123...` 会把明文密码永久写死在镜像元数据里；且未切 `USER node`。
- **缺陷 3（shell 形式 `CMD` 吞掉 `SIGTERM`）**：`CMD node ...` 会套一层 `/bin/sh -c`，阻断容器优雅停机信号。
- **推荐修复思路**：改写为 `deps` → `builder` → `runner` 三阶段 `node:22.14.0-alpine`；先 `COPY package.json pnpm-lock.yaml` 再装依赖；删除 `ENV` 里的明文密码改由运行时注入；增加 `COPY --chown=node:node`、`USER node`、`HEALTHCHECK` 和 `CMD ["node", "dist/server/start.js"]`。

</details>

**题 4**：下面这段 GitHub Actions 配置在表面上“每次推代码都能绿灯上线”，却藏着 **2 处致命工程漏洞**，请直接指出来：

```yaml
name: Fast Ship
permissions: write-all
jobs:
  ship:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install
      - run: pnpm run test
        continue-on-error: true
      - run: pnpm run deploy
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **漏洞 1（依赖未锁死 + 权限过大）**：裸 `pnpm install` 缺少 `--frozen-lockfile`，允许 CI 悄悄装入漂移的新依赖；`permissions: write-all` 违背最小权限原则。
- **漏洞 2（门禁放水）**：测试步骤配置了 `continue-on-error: true`，就算全站核心测试全挂也会被静默吞掉，继续把带病代码执行 `pnpm run deploy` 推向生产。同时缺少 `concurrency` 控制组与 `typecheck`/`build` 关卡。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p6-ai-spec-ops-platform/src/delivery/delivery-audit.ts` 中新增一条规则代码 `"DOCKER_FLOATING_LATEST_TAG"`：只要 Dockerfile 中任意 `FROM` 阶段使用了 `:latest`（如 `FROM node:latest`）或完全省略了镜像版本号标签（如 `FROM node`），审计器就将其拦截为 `high` 级别违规，并在 `delivery-audit.test.ts` 中补充对应单测验证。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `DeliveryViolationCode` 联合类型中追加 `"DOCKER_FLOATING_LATEST_TAG"`；
  2. 在 `auditProductionDockerfile()` 中遍历每个 `stage` 的首行 `FROM <image>`，用正则检查是否以 `:latest` 结尾或完全不含 `:` 版本标签；
  3. 在 `delivery-audit.test.ts` 中构造一份使用 `FROM node:latest` 的片段，断言返回的 `violations` 包含 `"DOCKER_FLOATING_LATEST_TAG"`。
- **参考核心代码片段**：
```ts
const hasFloatingTag = stages.some((stage) => {
  const fromLine = stage.lines[0] ?? "";
  const imageRef = /^FROM\s+(\S+)/i.exec(fromLine)?.[1] ?? "";
  return !imageRef.includes(":") || /:latest$/i.test(imageRef);
});
if (hasFloatingTag) {
  violations.push({
    code: "DOCKER_FLOATING_LATEST_TAG",
    severity: "high",
    message: "基础镜像禁止使用 :latest 或省略版本号，必须锁定明确版本（如 node:22.14.0-alpine）确保构建可复现",
  });
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **多阶段瘦身是标配**：用 `deps` → `builder` → `runner`（Monorepo 用 `pnpm deploy --prod`）彻底甩掉 `devDependencies` 与历史层，镜像体积稳压 `200MB` 以内。
2. **层缓存排序 + `.dockerignore` 提效 10 倍**：永远先复制 `package.json` + `pnpm-lock.yaml` 安装依赖，再复制业务源码；绝不把本地 `node_modules` 和 `.env` 送进构建上下文。
3. **非 `root`、`HEALTHCHECK` 与 exec `CMD` 守住容器底线**：`COPY --chown=node:node` + `USER node` + 真实健康探针 + JSON 数组形式启动命令，缺一不可。
4. **CI/CD 门禁宁可红灯阻断，绝不带病上线**：锁定 `--frozen-lockfile`、声明最小 `permissions` 与 `concurrency`、严禁对门禁开启 `continue-on-error: true`，严格按 `Lint → Typecheck → Test → Build → Migrate → Deploy` 推进。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **多阶段构建（Multi-Stage Build）** | 同一份 Dockerfile 拆出构建阶段与干净运行阶段，只拷最终编译产物大幅瘦身镜像 |
| **镜像层与构建缓存（Image Layer & Build Cache）** | 镜像由只读文件层逐层叠加，前面层不变时直接复用缓存跳过重做 |
| **构建上下文与忽略清单（Build Context & `.dockerignore`）** | `docker build` 发给引擎的目录快照，`.dockerignore` 把 `node_modules`/`.env`/`.git` 挡在门外 |
| **非 Root 容器运行（Non-Root Container User）** | 生产容器显式切到低权限账号（`USER node`），收窄漏洞利用后的破坏半径 |
| **健康检查指令（`HEALTHCHECK`）** | 定时探测应用真实健康接口的容器指令，异常时标记不健康以便自动摘流重启 |
| **Monorepo 生产裁剪（`pnpm deploy --prod`）** | 从 pnpm Monorepo 仅抽取单个目标子包及必需生产依赖，不带走整仓冗余包 |
| **持续集成与持续交付（CI/CD）** | 每次提交自动跑安检测试构建（CI），全绿后自动推进迁移与上线（CD）的工程流水线 |
| **质量门禁与快速失败（Quality Gate & Fail-Fast）** | 强制达标才放行的检查关卡，任一前序失败立刻熔断后续迁移与发布 |
| **锁文件冻结安装（`--frozen-lockfile`）** | 强制 CI 严格按 `pnpm-lock.yaml` 精确版本装包，防止依赖悄悄漂移 |
| **并发控制组（GitHub Actions `concurrency`）** | 连续推送时在 PR 阶段取消旧校验任务、在 `main` 主分支串行排队防止中途强杀迁移与发布 |
| **Docker 新一代构建引擎（Docker BuildKit）** | 支持多阶段并发构建与 `--mount=type=cache` 持久化缓存挂载的现代 Docker 构建引擎 |
| **Node.js 包管理器协调器（Corepack）** | Node.js 内置的包管理器版本工具，在 Alpine 镜像中用 `corepack enable` 即可锁定精准 `pnpm` 版本 |

### 本课 AI 辅助学习/开发守则（阶段三 · 企业实战期）
- **推荐这样用 AI（可直接复制的 Prompt）**：
  > “请扮演资深云原生与 DevOps 工程师，帮我为 `projects/p6-ai-spec-ops-platform` 起草生产级 `Dockerfile` 与 GitHub Actions 工作流。硬性约束：1）必须三阶段多阶段构建并锁定 `node:22.14.0-alpine`；2）先复制锁文件并配 `--frozen-lockfile`；3）最终阶段必须 `USER node`、`HEALTHCHECK` 和 exec 数组形式 `CMD`；4）CI 必须声明最小 `permissions` 与 `concurrency`，严禁 `continue-on-error: true` 与明文密钥。生成后请给出逐项对照自检表。”
- **本课严禁这样用 AI**：
  - ❌ 直接让 AI “帮我写个能跑起来的 Dockerfile” 而不加任何多阶段与非 `root` 约束（AI 极易给出单阶段 `root` 肥胖模板）；
  - ❌ 遇到 CI 红灯就听从 AI “先加 `continue-on-error: true` 或删掉 `--frozen-lockfile` 让流水线绿起来”的危险妥协建议。

### 下节预告
到现在为止，我们的全栈项目已经集齐了**自动化测试金字塔 + 性能压测诊断 + Docker 多阶段与 CI/CD 质量门禁**全套企业级工程护栏。那么，在 AI 编程时代，资深全栈工程师究竟该怎样用 **Spec（规格说明书）+ Rules（工程宪法）+ 自动化门禁** 驾驭 AI 高效交付复杂新业务，又能火眼金睛抓出 AI PR 里的隐蔽类型擦除、并发竞态与注入漏洞？下一课 **`L41`：【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理**，我们将进入实战 Review 靶场，并端到端交付一个全新的企业级业务子模块！
