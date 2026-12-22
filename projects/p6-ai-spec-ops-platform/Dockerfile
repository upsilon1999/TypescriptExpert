# syntax=docker/dockerfile:1.7
# ============================================================
# P6 生产级多阶段构建 Dockerfile（Monorepo 根上下文 + 三阶段瘦身 + 非 root 安全基线）
# 在仓库根目录执行：docker build -f projects/p6-ai-spec-ops-platform/Dockerfile -t p6-ops:local .
# ============================================================

# ---------- 阶段 1：deps（仅复制工作区锁文件与目标包清单，最大化层缓存命中） ----------
FROM node:22.14.0-alpine AS deps
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@10.22.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY projects/p6-ai-spec-ops-platform/package.json ./projects/p6-ai-spec-ops-platform/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @ts-expert/p6-ai-spec-ops-platform...

# ---------- 阶段 2：builder（编译 TS 源码并用 pnpm deploy 裁剪出纯净生产子集） ----------
FROM deps AS builder
COPY tsconfig.base.json ./
COPY projects/p6-ai-spec-ops-platform/tsconfig.json \
     projects/p6-ai-spec-ops-platform/tsconfig.build.json \
     ./projects/p6-ai-spec-ops-platform/
COPY projects/p6-ai-spec-ops-platform/src ./projects/p6-ai-spec-ops-platform/src
RUN pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build \
 && pnpm --filter @ts-expert/p6-ai-spec-ops-platform --prod deploy /prod/p6

# ---------- 阶段 3：runner（纯净生产运行基底，仅含 dist/ 与生产依赖） ----------
FROM node:22.14.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4178

COPY --from=builder --chown=node:node /prod/p6 ./

# 强制切换至非 root 低权限账号运行，收窄容器逃逸与越权风险
USER node

EXPOSE 4178

# 容器级健康探针：探测应用真实存活状态（与 L31 探针体系衔接）
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4178/api/v1/health || exit 1

# 必须使用 exec 数组形式，确保 Node.js 进程作为 PID 1 直接接收 SIGTERM 优雅停机
CMD ["node", "dist/server/start.js"]
