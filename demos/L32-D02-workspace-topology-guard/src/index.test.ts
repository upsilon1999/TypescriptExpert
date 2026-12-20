import { describe, expect, it } from "vitest";
import { analyzeWorkspaceTopology, HEALTHY_WORKSPACE } from "./index.js";

describe("L32-D02 Monorepo 依赖拓扑与边界门禁", () => {
  it("健康 DAG 应返回合法构建顺序且无违规", () => {
    const report = analyzeWorkspaceTopology(HEALTHY_WORKSPACE);
    expect(report.ok).toBe(true);
    expect(report.cyclePackages).toEqual([]);
    expect(report.violations).toEqual([]);
    expect(report.buildOrder[0]).toBe("@teamflow/shared-contracts");
    expect(report.buildOrder).toHaveLength(3);
  });

  it("包级循环依赖应被 Kahn 拓扑排序拦截并列出成环包", () => {
    const report = analyzeWorkspaceTopology([
      { name: "@teamflow/a", layer: "package", dependencies: ["@teamflow/b"], actualImports: ["@teamflow/b"] },
      { name: "@teamflow/b", layer: "package", dependencies: ["@teamflow/a"], actualImports: ["@teamflow/a"] },
    ]);
    expect(report.ok).toBe(false);
    expect(report.cyclePackages).toEqual(["@teamflow/a", "@teamflow/b"]);
    expect(report.violations.some((v) => v.includes("[循环依赖]"))).toBe(true);
  });

  it("应同时拦截幽灵依赖、平级应用直连与共享包反向依赖应用包", () => {
    const report = analyzeWorkspaceTopology([
      { name: "@teamflow/shared", layer: "package", dependencies: ["@teamflow/api"], actualImports: ["@teamflow/api"] },
      { name: "@teamflow/api", layer: "app", dependencies: [], actualImports: ["zod"] },
      { name: "@teamflow/web", layer: "app", dependencies: ["@teamflow/api"], actualImports: ["@teamflow/api"] },
    ]);
    expect(report.ok).toBe(false);
    expect(report.violations.some((v) => v.includes("[层级反向]"))).toBe(true);
    expect(report.violations.some((v) => v.includes("[幽灵依赖]"))).toBe(true);
    expect(report.violations.some((v) => v.includes("[平级直连]"))).toBe(true);
  });
});
