#!/usr/bin/env node
/**
 * TeamFlow Monorepo 架构边界与依赖拓扑门禁脚本（零外部依赖）
 *
 * 校验 4 条架构红线：
 * 1. 分层方向：packages/* 禁止依赖 apps/*；apps/* 禁止直接依赖其他 apps/*；内部依赖必须使用 workspace:* 协议
 * 2. 依赖无环：使用 Kahn 拓扑排序确保内部包依赖图为有向无环图（DAG）
 * 3. 源码边界：禁止跨包相对路径翻墙导入；禁止未在 package.json 声明的幽灵依赖
 * 4. 契约纯净：packages/shared-contracts 禁止在 package.json 或源码中引入 Node 内置模块或前端/后端重型框架
 */

import fs from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

const NODE_BUILTINS = new Set(
  builtinModules.flatMap((mod) => (mod.startsWith("node:") ? [mod, mod.slice(5)] : [mod, `node:${mod}`])),
);

const FORBIDDEN_CONTRACT_EXACT_PKGS = new Set(["react", "react-dom", "fastify", "prisma"]);
const FORBIDDEN_CONTRACT_SCOPES = ["@nestjs/", "@prisma/"];

function isForbiddenContractPkg(pkgName) {
  return (
    FORBIDDEN_CONTRACT_EXACT_PKGS.has(pkgName) ||
    FORBIDDEN_CONTRACT_SCOPES.some((scope) => pkgName.startsWith(scope))
  );
}

function discoverSubPackages() {
  const packages = [];
  for (const layerDir of ["packages", "apps"]) {
    const fullDir = path.join(PROJECT_ROOT, layerDir);
    if (!fs.existsSync(fullDir)) continue;
    for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgDir = path.join(fullDir, entry.name);
      const pkgJsonPath = path.join(pkgDir, "package.json");
      if (!fs.existsSync(pkgJsonPath)) continue;
      const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
      packages.push({
        name: pkgJson.name,
        layer: layerDir === "apps" ? "app" : "package",
        dir: pkgDir,
        relDir: path.relative(PROJECT_ROOT, pkgDir).replace(/\\/g, "/"),
        dependencies: pkgJson.dependencies ?? {},
        devDependencies: pkgJson.devDependencies ?? {},
      });
    }
  }
  return packages;
}

function collectTsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      files.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

/**
 * 先剥离单行与块级注释，再分别提取：
 * 1) 静态 import / export ... from "..."
 * 2) 副作用 import "..."
 * 3) 动态 import("...")
 */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function extractImportSpecifiers(source) {
  const cleaned = stripComments(source);
  const specs = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[^;'"]+?\s+from\s+)["']([^"']+)["']/g,
    /(?:^|[;\n])\s*import\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    let match = pattern.exec(cleaned);
    while (match !== null) {
      if (match[1]) specs.push(match[1]);
      match = pattern.exec(cleaned);
    }
  }
  return specs;
}

function toPackageName(specifier) {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split("/")[0] ?? specifier;
}

const subPackages = discoverSubPackages();
const pkgByName = new Map(subPackages.map((p) => [p.name, p]));
const violations = [];
const inDegree = new Map(subPackages.map((p) => [p.name, 0]));
const dependents = new Map(subPackages.map((p) => [p.name, []]));

for (const pkg of subPackages) {
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [depName, versionRange] of Object.entries(allDeps)) {
    if (pkg.relDir === "packages/shared-contracts" && isForbiddenContractPkg(depName)) {
      violations.push(`[环境污染] ${pkg.relDir}/package.json 禁止声明框架依赖 "${depName}"`);
    }

    const target = pkgByName.get(depName);
    if (!target) continue;

    if (typeof versionRange !== "string" || !versionRange.startsWith("workspace:")) {
      violations.push(
        `[协议违规] ${pkg.name} 依赖内部包 ${depName} 必须使用 workspace:* 协议（当前为 ${String(versionRange)}）`,
      );
    }
    if (pkg.layer === "package" && target.layer === "app") {
      violations.push(`[层级反向] 共享包 ${pkg.name} 禁止反向依赖应用包 ${target.name}`);
    }
    if (pkg.layer === "app" && target.layer === "app") {
      violations.push(`[平级直连] 应用包 ${pkg.name} 禁止直接依赖另一应用包 ${target.name}`);
    }

    inDegree.set(pkg.name, (inDegree.get(pkg.name) ?? 0) + 1);
    dependents.get(depName)?.push(pkg.name);
  }

  // 扫描源码导入边界
  const srcFiles = collectTsFiles(path.join(pkg.dir, "src"));
  const declaredDeps = new Set([
    ...Object.keys(pkg.dependencies),
    ...Object.keys(pkg.devDependencies),
    "vitest", // 根工作区公共测试框架
  ]);

  for (const file of srcFiles) {
    const relFile = path.relative(PROJECT_ROOT, file).replace(/\\/g, "/");
    const content = fs.readFileSync(file, "utf8");
    const specifiers = extractImportSpecifiers(content);

    for (const spec of specifiers) {
      if (spec.startsWith(".")) {
        const resolved = path.resolve(path.dirname(file), spec);
        const relToPkg = path.relative(pkg.dir, resolved);
        if (relToPkg.startsWith("..") || path.isAbsolute(relToPkg)) {
          violations.push(`[跨包翻墙] ${relFile} 使用相对路径 "${spec}" 越界访问包外文件`);
        }
        continue;
      }

      if (spec.startsWith("node:") || NODE_BUILTINS.has(spec)) {
        if (pkg.relDir === "packages/shared-contracts") {
          violations.push(`[环境污染] 共享契约包 ${relFile} 禁止导入 Node 内置模块 "${spec}"`);
        }
        continue;
      }

      const depPkgName = toPackageName(spec);
      if (pkg.relDir === "packages/shared-contracts" && isForbiddenContractPkg(depPkgName)) {
        violations.push(`[环境污染] 共享契约包 ${relFile} 禁止依赖框架包 "${spec}"`);
      }

      if (!declaredDeps.has(depPkgName)) {
        violations.push(`[幽灵依赖] ${relFile} 导入了未在 ${pkg.relDir}/package.json 声明的 "${depPkgName}"`);
      }
    }
  }
}

// Kahn 拓扑排序检测循环依赖
const queue = subPackages
  .filter((p) => (inDegree.get(p.name) ?? 0) === 0)
  .map((p) => p.name)
  .sort();
const buildOrder = [];

while (queue.length > 0) {
  const current = queue.shift();
  buildOrder.push(current);
  for (const next of [...(dependents.get(current) ?? [])].sort()) {
    const remain = (inDegree.get(next) ?? 1) - 1;
    inDegree.set(next, remain);
    if (remain === 0) queue.push(next);
  }
}

const cyclePackages = subPackages
  .filter((p) => (inDegree.get(p.name) ?? 0) > 0)
  .map((p) => p.name)
  .sort();
if (cyclePackages.length > 0) {
  violations.push(`[循环依赖] 检测到包级循环依赖: ${cyclePackages.join(" <-> ")}`);
}

if (violations.length > 0) {
  console.error("❌ TeamFlow Monorepo 架构边界检查未通过：");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`✅ TeamFlow Monorepo 架构边界检查通过（共 ${subPackages.length} 个子包）`);
console.log(`   拓扑构建顺序: ${buildOrder.join(" -> ")}`);
