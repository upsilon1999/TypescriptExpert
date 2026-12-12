/**
 * L01-D02：浏览器 vs Node.js 运行环境工具箱对比
 *
 * 本 Demo 只聚焦 1 件事：
 * 证明“浏览器和 Node.js 运行同一门语言，但各自提供的全局工具箱完全不同”。
 */

import path from "node:path";

// === 实验 1：探测当前运行环境有没有浏览器专属工具 ===
console.log("=== 实验 1：探测当前运行环境有没有浏览器专属工具 ===");

// globalThis 代表“当前运行环境默认自带的全局工具箱”
const hasBrowserWindow = "window" in globalThis;
const hasBrowserDocument = "document" in globalThis;

console.log(`有没有浏览器窗口对象 (window)？  ${hasBrowserWindow ? "有" : "没有（不在浏览器里）"}`);
console.log(`有没有网页文档对象 (document)？ ${hasBrowserDocument ? "有" : "没有（不在浏览器里）"}`);

// === 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===
console.log("\n=== 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===");

const hasNodeProcess = "process" in globalThis;
const rawNodeVersion = process.versions.node;
const majorVersionText = rawNodeVersion.split(".")[0] ?? "0";
const majorVersion = Number(majorVersionText);
const isNodeVersionReady = Number.isInteger(majorVersion) && majorVersion >= 22;

console.log(`有没有 Node.js 进程对象 (process)？ ${hasNodeProcess ? "有" : "没有"}`);
console.log(`Node.js 主版本是否 >= 22？         ${isNodeVersionReady ? "达标 (>= 22)" : "未达标 (< 22)"}`);

// === 实验 3：使用 Node.js 内置工具拼装跨平台标准路径 ===
console.log("\n=== 实验 3：使用 Node.js 内置 path 工具拼装路径 ===");

const lessonPath = path.posix.join("lessons", "phase-00-mindset-and-setup", "L01-how-code-runs-and-setup");
console.log(`拼装出的标准课程路径：${lessonPath}`);
