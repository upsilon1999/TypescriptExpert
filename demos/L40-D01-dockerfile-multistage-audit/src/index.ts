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
