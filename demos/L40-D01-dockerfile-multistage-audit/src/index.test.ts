import { describe, expect, it } from "vitest";
import {
  auditDockerfile,
  BAD_SINGLE_STAGE_DOCKERFILE,
  GOOD_MULTISTAGE_DOCKERFILE,
} from "./index.js";

describe("L40-D01: Docker 多阶段瘦身与安全缓存审计", () => {
  it("单阶段肥胖 Dockerfile 体积超过 1200MB 且触发 5 项安全/缓存告警", () => {
    const report = auditDockerfile(BAD_SINGLE_STAGE_DOCKERFILE);
    expect(report.stageCount).toBe(1);
    expect(report.finalSizeMb).toBe(1240);
    expect(report.runsAsNonRoot).toBe(false);
    expect(report.findings).toEqual([
      "SINGLE_STAGE_BLOAT",
      "MISSING_NON_ROOT_USER",
      "CACHE_BUST_COPY_BEFORE_INSTALL",
      "SECRET_OR_ENV_IN_LAYER",
      "MISSING_HEALTHCHECK",
    ]);
  });

  it("三阶段瘦身 Dockerfile 体积小于 200MB、非 root 运行且 0 告警通过", () => {
    const report = auditDockerfile(GOOD_MULTISTAGE_DOCKERFILE);
    expect(report.stageCount).toBe(3);
    expect(report.finalSizeMb).toBeLessThan(200);
    expect(report.warmRebuildSeconds).toBe(12);
    expect(report.runsAsNonRoot).toBe(true);
    expect(report.findings).toEqual([]);
  });

  it("把 COPY . . 提前到 pnpm install 之前会立刻击穿缓存并触发告警", () => {
    const broken = GOOD_MULTISTAGE_DOCKERFILE.replace(
      "COPY package.json pnpm-lock.yaml ./",
      "COPY . .",
    );
    const report = auditDockerfile(broken);
    expect(report.warmRebuildSeconds).toBe(185);
    expect(report.findings).toContain("CACHE_BUST_COPY_BEFORE_INSTALL");
  });
});
