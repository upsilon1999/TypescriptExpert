import path from "node:path";
import { fileURLToPath } from "node:url";

export type PackageLayer = "app" | "package";

export interface WorkspaceNode {
  readonly name: string;
  readonly layer: PackageLayer;
  readonly dependencies: readonly string[];
  readonly actualImports: readonly string[];
}

export interface TopologyReport {
  readonly ok: boolean;
  readonly buildOrder: readonly string[];
  readonly cyclePackages: readonly string[];
  readonly violations: readonly string[];
}

/**
 * 分析 Monorepo 依赖拓扑：校验幽灵依赖、层级方向与 Kahn 拓扑排序环检测
 */
export function analyzeWorkspaceTopology(nodes: readonly WorkspaceNode[]): TopologyReport {
  const nodeMap = new Map(nodes.map((node) => [node.name, node]));
  const violations: string[] = [];
  const inDegree = new Map<string, number>(nodes.map((node) => [node.name, 0]));
  const dependents = new Map<string, string[]>(nodes.map((node) => [node.name, []]));

  for (const node of nodes) {
    const declared = new Set(node.dependencies);
    for (const imported of node.actualImports) {
      if (!declared.has(imported)) {
        violations.push(`[幽灵依赖] ${node.name} 导入了未在 dependencies 声明的 "${imported}"`);
      }
    }
    for (const depName of node.dependencies) {
      const target = nodeMap.get(depName);
      if (!target) continue;
      if (node.layer === "package" && target.layer === "app") {
        violations.push(`[层级反向] 共享包 ${node.name} 禁止反向依赖应用包 ${target.name}`);
      }
      if (node.layer === "app" && target.layer === "app") {
        violations.push(`[平级直连] 应用包 ${node.name} 禁止直接依赖另一应用包 ${target.name}`);
      }
      inDegree.set(node.name, (inDegree.get(node.name) ?? 0) + 1);
      dependents.get(depName)?.push(node.name);
    }
  }

  const queue = nodes
    .filter((node) => (inDegree.get(node.name) ?? 0) === 0)
    .map((node) => node.name)
    .sort();
  const buildOrder: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;
    buildOrder.push(current);
    for (const consumer of [...(dependents.get(current) ?? [])].sort()) {
      const remaining = (inDegree.get(consumer) ?? 1) - 1;
      inDegree.set(consumer, remaining);
      if (remaining === 0) queue.push(consumer);
    }
  }

  const cyclePackages = nodes
    .filter((node) => (inDegree.get(node.name) ?? 0) > 0)
    .map((node) => node.name)
    .sort();
  if (cyclePackages.length > 0) {
    violations.push(`[循环依赖] 检测到无法拓扑排序的成环包集合: ${cyclePackages.join(" <-> ")}`);
  }

  return { ok: violations.length === 0, buildOrder, cyclePackages, violations };
}

export const HEALTHY_WORKSPACE: readonly WorkspaceNode[] = [
  { name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod"], actualImports: ["zod"] },
  { name: "@teamflow/api", layer: "app", dependencies: ["@teamflow/shared-contracts", "zod"], actualImports: ["@teamflow/shared-contracts", "zod"] },
  { name: "@teamflow/web", layer: "app", dependencies: ["@teamflow/shared-contracts"], actualImports: ["@teamflow/shared-contracts"] },
];

function runDemo(): void {
  console.log("=== 实验 1：健康 Monorepo（DAG）的合法构建顺序 ===");
  const healthy = analyzeWorkspaceTopology(HEALTHY_WORKSPACE);
  console.log("门禁通过:", healthy.ok);
  console.log("拓扑构建顺序:", healthy.buildOrder.join(" -> "));
  if (!healthy.ok) {
    console.log("违规记录:", healthy.violations.join(" | "));
  }

  console.log("\n=== 实验 2：包级循环依赖检测（Cycle Detection）===");
  const cyclic = analyzeWorkspaceTopology([
    { name: "@teamflow/pkg-a", layer: "package", dependencies: ["@teamflow/pkg-b"], actualImports: ["@teamflow/pkg-b"] },
    { name: "@teamflow/pkg-b", layer: "package", dependencies: ["@teamflow/pkg-a"], actualImports: ["@teamflow/pkg-a"] },
  ]);
  console.log("门禁通过:", cyclic.ok);
  console.log("违规记录:", cyclic.violations.join(" | "));

  console.log("\n=== 实验 3：层级越界与幽灵依赖（Phantom Dependency）拦截 ===");
  const broken = analyzeWorkspaceTopology([
    { name: "@teamflow/shared-contracts", layer: "package", dependencies: ["zod"], actualImports: ["zod"] },
    { name: "@teamflow/api", layer: "app", dependencies: ["@teamflow/shared-contracts"], actualImports: ["@teamflow/shared-contracts", "zod"] },
    { name: "@teamflow/web", layer: "app", dependencies: ["@teamflow/api"], actualImports: ["@teamflow/api"] },
  ]);
  console.log("门禁通过:", broken.ok);
  for (const item of broken.violations) {
    console.log(" -", item);
  }
}

const isDirectEntry =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectEntry) {
  runDemo();
}
