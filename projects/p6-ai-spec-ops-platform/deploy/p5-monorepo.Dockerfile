# syntax=docker/dockerfile:1.7
# ============================================================
# P5 pnpm Monorepo 生产级多阶段裁剪 Dockerfile 参考模板
# 适用场景：将 P5 作为独立 Monorepo 拆仓上线且在子包中补齐 `build` 脚本后的生产构建范式
# 利用 `pnpm deploy --filter=<pkg> --prod` 仅抽取目标子包及最小生产依赖
# ============================================================

# ---------- 阶段 1：deps（按 Monorepo 锁文件安装工作区依赖） ----------
FROM node:22.14.0-alpine AS deps
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@10.22.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared-contracts/package.json ./packages/shared-contracts/
COPY apps/api/package.json ./apps/api/
RUN --mount=type=cache,id=pnpm-monorepo-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ---------- 阶段 2：builder（构建共享契约与 API，再用 pnpm deploy 裁剪孤立产物） ----------
FROM deps AS builder
COPY tsconfig.base.json ./
COPY packages/shared-contracts ./packages/shared-contracts
COPY apps/api ./apps/api

RUN pnpm --filter @ts-expert/p5-shared-contracts run build \
 && pnpm --filter @ts-expert/p5-api run build \
 && pnpm --filter @ts-expert/p5-api --prod deploy /prod/api

# ---------- 阶段 3：runner（仅拷入裁剪后的 /prod/api，完全剥离其他子包与 devDependencies） ----------
FROM node:22.14.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

COPY --from=builder --chown=node:node /prod/api ./

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health || exit 1

CMD ["node", "dist/index.js"]
