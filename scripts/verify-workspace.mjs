#!/usr/bin/env node
/**
 * 统一工作区校验脚本（零外部依赖，直接使用 Node.js >= 22 运行）
 *
 * 用法示例：
 *   node scripts/verify-workspace.mjs --all
 *   node scripts/verify-workspace.mjs --scope demos
 *   node scripts/verify-workspace.mjs --scope projects
 *   node scripts/verify-workspace.mjs --lesson L01
 *   node scripts/verify-workspace.mjs --lesson L01 --dry-run
 *
 * 校验项：
 * 1. 静态规范检查：验证目标 Demo/项目 package.json 必备脚本与规范文件存在性（如 README.md、tsconfig.json）
 * 2. 源码红线扫描：检测显式 `: any` / `as any`（除非同行附带 `// @ts-expert-allow-any:` 教学演示说明）
 * 3. 命令执行校验：依次调用 `pnpm --filter <pkg> run typecheck`、可选 `run demo` / `run test` / `run lint`
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const args = process.argv.slice(2);

const isDryRun = args.includes("--dry-run");
const isAll = args.includes("--all");
const scopeIdx = args.indexOf("--scope");
const scope = scopeIdx !== -1 ? args[scopeIdx + 1] : undefined;
const lessonIdx = args.indexOf("--lesson");
const lessonFilter = lessonIdx !== -1 ? args[lessonIdx + 1] : undefined;

if (!isAll && !scope && !lessonFilter) {
  console.log(`用法:
  pnpm run verify:all                     # 校验全部 demos 与 projects
  pnpm run verify:demos                   # 仅校验 demos/
  pnpm run verify:projects                # 仅校验 projects/
  pnpm run verify:lesson -- L01           # 仅校验前缀匹配 L01（或 lesson-01）的 Demo
  node scripts/verify-workspace.mjs --all --dry-run  # 仅列出待校验包，不执行命令`);
  process.exit(0);
}

/**
 * 收集目标 workspace 包路径
 */
function discoverPackages(baseDir) {
  const fullBase = path.join(ROOT, baseDir);
  if (!fs.existsSync(fullBase)) return [];

  const found = [];
  const entries = fs.readdirSync(fullBase, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dirPath = path.join(fullBase, entry.name);
    const pkgFile = path.join(dirPath, "package.json");
    if (fs.existsSync(pkgFile)) {
      found.push({ dirPath, relPath: path.relative(ROOT, dirPath), pkgFile });
    }

    // 支持 projects/<project>/apps/* 与 packages/* 嵌套子包
    for (const sub of ["apps", "packages"]) {
      const subDir = path.join(dirPath, sub);
      if (!fs.existsSync(subDir)) continue;
      for (const child of fs.readdirSync(subDir, { withFileTypes: true })) {
        if (!child.isDirectory()) continue;
        const childPath = path.join(subDir, child.name);
        const childPkg = path.join(childPath, "package.json");
        if (fs.existsSync(childPkg)) {
          found.push({
            dirPath: childPath,
            relPath: path.relative(ROOT, childPath),
            pkgFile: childPkg,
          });
        }
      }
    }
  }
  return found;
}

/**
 * 扫描目录下 .ts/.tsx 文件中的违规 any 使用
 */
function scanAnyViolations(dirPath) {
  const violations = [];
  const srcDir = path.join(dirPath, "src");
  if (!fs.existsSync(srcDir)) return violations;

  const anyPattern = /(:\s*any\b|\bas\s+any\b|<\s*any\s*>)/;

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "dist") continue;
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
          if (anyPattern.test(line) && !line.includes("@ts-expert-allow-any:")) {
            violations.push(`${path.relative(ROOT, full)}:${idx + 1} -> ${trimmed}`);
          }
        });
      }
    }
  }

  walk(srcDir);
  return violations;
}

function runPnpm(pkgName, scriptName) {
  const pnpmArgs = ["--filter", pkgName, "run", scriptName];
  const res =
    process.platform === "win32"
      ? spawnSync("cmd.exe", ["/d", "/s", "/c", "pnpm.cmd", ...pnpmArgs], {
          cwd: ROOT,
          stdio: "inherit",
          shell: false,
        })
      : spawnSync("pnpm", pnpmArgs, {
          cwd: ROOT,
          stdio: "inherit",
          shell: false,
        });
  if (res.error) {
    console.error(`  [ERROR] 启动 pnpm 失败: ${res.error.message}`);
  }
  return res.status === 0;
}

let targets = [];
if (isAll || scope === "demos" || lessonFilter) {
  targets.push(...discoverPackages("demos"));
}
if (isAll || scope === "projects") {
  targets.push(...discoverPackages("projects"));
}

if (lessonFilter) {
  const normalized = lessonFilter.toLowerCase();
  targets = targets.filter((t) => t.relPath.toLowerCase().includes(normalized));
}

if (targets.length === 0) {
  console.log("未发现匹配的可校验包（当前可能尚未生成课程 Demo 或项目代码）。");
  process.exit(0);
}

console.log(`发现 ${targets.length} 个待校验包：`);
let hasFailure = false;

for (const target of targets) {
  const pkg = JSON.parse(fs.readFileSync(target.pkgFile, "utf8"));
  const scripts = pkg.scripts ?? {};
  const isDemo = target.relPath.startsWith("demos");

  console.log(`\n=== [${pkg.name}] (${target.relPath}) ===`);

  // 1. 基础文件与脚本契约检查
  if (!fs.existsSync(path.join(target.dirPath, "tsconfig.json"))) {
    console.error(`  [FAIL] 缺少 tsconfig.json`);
    hasFailure = true;
  }
  if (isDemo && !fs.existsSync(path.join(target.dirPath, "README.md"))) {
    console.error(`  [FAIL] 最小化 Demo 必须包含 README.md`);
    hasFailure = true;
  }
  if (!scripts.typecheck) {
    console.error(`  [FAIL] package.json 缺少 "typecheck" 脚本`);
    hasFailure = true;
  }

  // 2. 源码 any 红线扫描
  const anyViolations = scanAnyViolations(target.dirPath);
  if (anyViolations.length > 0) {
    console.error(`  [FAIL] 检测到未声明教学豁免的 any 使用：`);
    for (const v of anyViolations) {
      console.error(`         - ${v}`);
    }
    hasFailure = true;
  }

  if (isDryRun) {
    console.log(`  [DRY-RUN] 跳过命令执行。已定义脚本: ${Object.keys(scripts).join(", ")}`);
    continue;
  }

  // 3. 执行验证命令
  const orderedScripts = ["typecheck", "lint", "test"];
  if (isDemo && scripts.start) {
    orderedScripts.push("start");
  }

  for (const scriptName of orderedScripts) {
    if (!scripts[scriptName]) continue;
    console.log(`  -> 执行 pnpm --filter ${pkg.name} run ${scriptName}`);
    const ok = runPnpm(pkg.name, scriptName);
    if (!ok) {
      console.error(`  [FAIL] 脚本 ${scriptName} 执行失败`);
      hasFailure = true;
      break;
    }
  }
}

if (hasFailure) {
  console.error("\n❌ 校验未通过，请修复上述问题后再提交或进入下一步。");
  process.exit(1);
}

console.log("\n✅ 全部校验通过！");
