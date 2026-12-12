#!/usr/bin/env node
/**
 * 课程开发真实进度扫描脚本（零外部依赖）
 *
 * 用法：
 *   pnpm run status
 *
 * 功能：直接扫描磁盘上的 lessons/、demos/、projects/ 真实文件状态，
 * 输出当前已完成课数、每课三步走落盘情况、最新评审裁决与下一步建议，
 * 防止人工进度表遗漏更新。
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TOTAL_LESSONS = 42;

function scanLessons() {
  const lessonsRoot = path.join(ROOT, "lessons");
  if (!fs.existsSync(lessonsRoot)) return [];

  const records = [];
  for (const phaseEntry of fs.readdirSync(lessonsRoot, { withFileTypes: true })) {
    if (!phaseEntry.isDirectory() || !phaseEntry.name.startsWith("phase-")) continue;
    const phaseDir = path.join(lessonsRoot, phaseEntry.name);

    for (const lessonEntry of fs.readdirSync(phaseDir, { withFileTypes: true })) {
      if (!lessonEntry.isDirectory() || !/^L\d{2}-/.test(lessonEntry.name)) continue;
      const lessonDir = path.join(phaseDir, lessonEntry.name);
      const code = lessonEntry.name.slice(0, 3);
      const hasS1 = fs.existsSync(path.join(lessonDir, "01-analysis.md"));
      const hasS2 = fs.existsSync(path.join(lessonDir, "02-lesson.md"));
      const s3Path = path.join(lessonDir, "03-self-check-report.md");
      const hasS3 = fs.existsSync(s3Path);

      let verdict = "—";
      let score = "—";
      if (hasS3) {
        const report = fs.readFileSync(s3Path, "utf8");
        const verdictMatch = report.match(/\*\*最终裁决\*\*\s*\|\s*`?(PASSED|REJECTED|ESCALATED)`?/);
        if (verdictMatch) verdict = verdictMatch[1];
        const scoreMatch = report.match(/\*\*总分\*\*\s*\|\s*`?(\d+(?:\.\d+)?\s*\/\s*100)`?/);
        if (scoreMatch) score = scoreMatch[1].replace(/\s+/g, "");
      }

      records.push({
        code,
        dir: path.relative(ROOT, lessonDir),
        hasS1,
        hasS2,
        hasS3,
        verdict,
        score,
      });
    }
  }

  return records.sort((a, b) => a.code.localeCompare(b.code));
}

function countPackages(dirName) {
  const full = path.join(ROOT, dirName);
  if (!fs.existsSync(full)) return 0;
  return fs
    .readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(full, d.name, "package.json"))).length;
}

const lessons = scanLessons();
const passed = lessons.filter((l) => l.verdict === "PASSED");
const inProgress = lessons.filter((l) => l.verdict !== "PASSED");
const demoCount = countPackages("demos");
const projectCount = countPackages("projects");

console.log("============================================================");
console.log("  TypeScript 全栈自学教程 — 真实磁盘进度快照");
console.log("============================================================");
console.log(`  已通过课程 : ${passed.length} / ${TOTAL_LESSONS} (${((passed.length / TOTAL_LESSONS) * 100).toFixed(1)}%)`);
console.log(`  进行中课程 : ${inProgress.length}`);
console.log(`  独立 Demo  : ${demoCount} 个`);
console.log(`  实战项目包 : ${projectCount} 个（不含嵌套子包）`);
console.log("------------------------------------------------------------");

if (lessons.length === 0) {
  console.log("  当前尚未生成任何课程文档。");
  console.log("  👉 建议下一步：按 AGENTS.md 启动 L01（Step 1：深度分析）");
} else {
  for (const item of lessons) {
    const s1 = item.hasS1 ? "S1:OK" : "S1:--";
    const s2 = item.hasS2 ? "S2:OK" : "S2:--";
    const s3 = item.hasS3 ? `S3:${item.verdict}(${item.score})` : "S3:--";
    console.log(`  [${item.code}] ${s1} | ${s2} | ${s3}  (${item.dir})`);
  }
  console.log("------------------------------------------------------------");
  if (inProgress.length > 0) {
    const next = inProgress[0];
    const stage = !next.hasS2 ? "Step 2" : next.verdict === "REJECTED" ? "Step 2 整改" : "Step 3 评审";
    console.log(`  👉 检测到未完成课程：请优先续做 [${next.code}] 的 ${stage}`);
  } else {
    const lastNum = Number(passed[passed.length - 1].code.slice(1));
    const nextCode = `L${String(lastNum + 1).padStart(2, "0")}`;
    console.log(`  👉 建议下一步：按 AGENTS.md 启动 [${nextCode}]（Step 1：深度分析）`);
  }
}
console.log("============================================================");
