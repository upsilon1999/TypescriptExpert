/**
 * L01-D01：你的第一行会说话的 TypeScript 程序
 *
 * 本 Demo 只聚焦 1 件事：
 * 亲眼见证“源码文件 -> tsc 类型检查 -> tsx 交给 Node.js 执行 -> 终端按顺序打印结果”的完整过程。
 */

// === 实验 1：定义几条基本信息，让程序在终端开口说话 ===
console.log("=== 实验 1：你的第一行会说话的 TypeScript 代码 ===");

const learnerName = "TypeScript 新同学";
const totalLessons = 42;
const completedLessons = 1;
const remainingLessons = totalLessons - completedLessons;

console.log(`你好，${learnerName}！欢迎来到 TypeScript 全栈学习之旅。`);
console.log(
  `全套课程共 ${totalLessons} 课，你正在拿下第 ${completedLessons} 课，距离结业还有 ${remainingLessons} 课。`,
);

// === 实验 2：计算机像流水线一样，严格从上到下逐行执行 ===
console.log("\n=== 实验 2：计算机像流水线一样从上到下执行 ===");

const step1 = "步骤 1：读懂源代码里的文字和符号";
const step2 = "步骤 2：按从上到下的顺序逐条算出结果";
const step3 = "步骤 3：把结果打印到终端屏幕上给你看";

console.log(step1);
console.log(step2);
console.log(step3);

// === 实验 3：明确告知程序已安全执行到最后一行 ===
console.log("\n=== 实验 3：检查程序是否成功到达终点 ===");
console.log("状态：程序已顺利执行完毕（没有中途崩溃）。");
