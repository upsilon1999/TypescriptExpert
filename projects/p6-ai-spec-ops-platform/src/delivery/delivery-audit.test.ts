import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  auditGithubActionsWorkflow,
  auditProductionCompose,
  auditProductionDockerfile,
} from "./delivery-audit.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("P6 生产容器化与 CI/CD 交付物静态审计门禁（L40）", () => {
  it("真实落盘的 P6 生产 Dockerfile 与 P5 Monorepo 裁剪 Dockerfile 均通过 0 违规审计", () => {
    const p6Dockerfile = fs.readFileSync(path.join(projectRoot, "Dockerfile"), "utf8");
    const p5Dockerfile = fs.readFileSync(
      path.join(projectRoot, "deploy/p5-monorepo.Dockerfile"),
      "utf8",
    );

    expect(auditProductionDockerfile(p6Dockerfile)).toEqual({
      passed: true,
      violations: [],
    });
    expect(auditProductionDockerfile(p5Dockerfile)).toEqual({
      passed: true,
      violations: [],
    });
  });

  it("真实落盘的 docker-compose.prod.yml 与 GitHub Actions 工作流均通过 0 违规审计", () => {
    const composeYaml = fs.readFileSync(
      path.join(projectRoot, "docker-compose.prod.yml"),
      "utf8",
    );
    const workflowYaml = fs.readFileSync(
      path.join(projectRoot, "deploy/ci-cd.github-actions.yml"),
      "utf8",
    );

    expect(auditProductionCompose(composeYaml)).toEqual({
      passed: true,
      violations: [],
    });
    expect(auditGithubActionsWorkflow(workflowYaml)).toEqual({
      passed: true,
      violations: [],
    });
  });

  it("能精准拦截高危 Dockerfile、明文密码 Compose 与放水版 CI 工作流", () => {
    const badDocker = `
FROM node:22
WORKDIR /app
COPY . .
COPY .env .env
RUN pnpm install
CMD node dist/server/start.js
`;
    const dockerAudit = auditProductionDockerfile(badDocker);
    expect(dockerAudit.passed).toBe(false);
    expect(dockerAudit.violations.map((v) => v.code)).toEqual([
      "DOCKER_SINGLE_STAGE",
      "DOCKER_MISSING_NON_ROOT_USER",
      "DOCKER_COPY_ALL_BEFORE_INSTALL",
      "DOCKER_SECRET_OR_ENV_LAYER",
      "DOCKER_MISSING_HEALTHCHECK",
      "DOCKER_SHELL_FORM_CMD",
    ]);

    const badCompose = `
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_PASSWORD: plain-password-123
  app:
    depends_on:
      - postgres
`;
    const composeAudit = auditProductionCompose(badCompose);
    expect(composeAudit.passed).toBe(false);
    expect(composeAudit.violations.map((v) => v.code)).toEqual([
      "COMPOSE_MISSING_HEALTHY_DEPENDS",
      "COMPOSE_HARDCODED_PASSWORD",
      "COMPOSE_MISSING_NO_NEW_PRIVILEGES",
    ]);

    const badCi = `
name: Bad CI
permissions: write-all
jobs:
  run:
    steps:
      - run: pnpm install
      - run: pnpm test
        continue-on-error: true
      - run: echo "postgresql://admin:leak123@db/prod"
`;
    const ciAudit = auditGithubActionsWorkflow(badCi);
    expect(ciAudit.passed).toBe(false);
    expect(ciAudit.violations.map((v) => v.code)).toEqual([
      "CI_MISSING_FROZEN_LOCKFILE",
      "CI_CONTINUE_ON_ERROR_BYPASS",
      "CI_MISSING_MINIMAL_PERMISSIONS",
      "CI_MISSING_CONCURRENCY",
      "CI_HARDCODED_SECRET",
      "CI_MISSING_GATE_ORDER",
    ]);
  });

  it("当 Dockerfile 先切 USER node 后又切回 USER root 或 USER 0 时，审计器必须拦截", () => {
    const revertedToRoot = `
FROM node:22.14.0-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile && pnpm run build

FROM node:22.14.0-alpine AS runner
WORKDIR /app
USER node
USER 0
HEALTHCHECK CMD wget -qO- http://127.0.0.1:4178/api/v1/health || exit 1
CMD ["node", "dist/server/start.js"]
`;
    const result = auditProductionDockerfile(revertedToRoot);
    expect(result.passed).toBe(false);
    expect(result.violations.map((v) => v.code)).toContain("DOCKER_MISSING_NON_ROOT_USER");
  });
});
