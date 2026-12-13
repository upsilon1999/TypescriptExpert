// L10-D01：事件循环三层顺序（同步 → 微任务 → 宏任务）与 Promise 并发控制实验

// 模拟耗时 delayMs 毫秒的异步评分查询（零外网依赖，100% 本地确定性）
function fetchMockScore(courseName: string, score: number, delayMs: number): Promise<number> {
  return new Promise((resolve) => {
    setTimeout(() => {
      console.log(`    -> [${courseName}] 异步查询完成，得分：${score}`);
      resolve(score);
    }, delayMs);
  });
}

// 模拟可能成功或失败的远程子任务，用于对比 Promise.all 与 Promise.allSettled
function fetchMockService(serviceName: string, shouldFail: boolean, delayMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) {
        reject(new Error(`${serviceName}数据源响应超时`));
        return;
      }
      resolve(`${serviceName}加载成功`);
    }, delayMs);
  });
}

// 实验 1：亲眼验证 JS 事件循环顺序（调用栈同步代码 → 全部微任务 → 宏任务）
function runEventLoopOrderLab(): Promise<void> {
  return new Promise((resolve) => {
    console.log("=== 实验 1：事件循环三层排队顺序（同步 → 微任务 → 宏任务） ===");
    const timeline: string[] = [];

    timeline.push("1. [同步] 调用栈开始执行");
    setTimeout(() => {
      timeline.push("5. [宏任务] setTimeout(..., 0) 等微任务全部清完才轮到");
      for (const entry of timeline) {
        console.log(`  ${entry}`);
      }
      resolve();
    }, 0);

    queueMicrotask(() => {
      timeline.push("3. [微任务] queueMicrotask 抢在 setTimeout(0) 之前执行");
    });
    Promise.resolve().then(() => {
      timeline.push("4. [微任务] Promise.then 同样抢在 setTimeout(0) 之前执行");
    });
    timeline.push("2. [同步] 调用栈同步代码执行完毕（接下来清空微任务队列）");
  });
}

// 实验 2：对比串行 await 瀑布流（共 150ms）与 Promise.all 并发执行（仅 80ms 且严格保序）
async function runConcurrencyLab(): Promise<void> {
  console.log("\n=== 实验 2：串行 await 瀑布流 vs Promise.all 并发执行 ===");

  console.log("  [模式 A：串行 await（3 项各 50ms，依次排队约 150ms）]");
  const scoreA = await fetchMockScore("TS基础", 92, 50);
  const scoreB = await fetchMockScore("异步边界", 88, 50);
  const scoreC = await fetchMockScore("工程实战", 95, 50);
  const serialTotal = scoreA + scoreB + scoreC;
  console.log(`  串行总分：${serialTotal} 分（3 项任务严格排队，依次完成）`);

  console.log("  [模式 B：Promise.all 并发（80ms / 50ms / 20ms 同时出发，总等待仅约 80ms）]");
  const [pScoreA, pScoreB, pScoreC] = await Promise.all([
    fetchMockScore("TS基础", 92, 80),
    fetchMockScore("异步边界", 88, 50),
    fetchMockScore("工程实战", 95, 20),
  ]);
  const parallelTotal = pScoreA + pScoreB + pScoreC;
  console.log(
    `  解构保序验证：TS基础=${pScoreA}, 异步边界=${pScoreB}, 工程实战=${pScoreC}（虽倒序完成，返回数组仍按传入顺序排列）`,
  );
  console.log(`  并发总分：${parallelTotal} 分（仅等最慢一项 80ms，远快于串行 150ms）`);
}

// 实验 3：单任务失败时，对比 Promise.all（快速失败）与 Promise.allSettled（部分成功隔离）
async function runFailureIsolationLab(): Promise<void> {
  console.log("\n=== 实验 3：单任务失败时 Promise.all vs Promise.allSettled ===");

  try {
    await Promise.all([
      fetchMockService("用户档案", false, 10),
      fetchMockService("账单汇总", true, 15),
      fetchMockService("通知角标", false, 20),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(
      `  [Promise.all 快速失败] 任一项出错即整体中止：${message}（其余 2 项成功结果一并丢失）`,
    );
  }

  const settledList = await Promise.allSettled([
    fetchMockService("用户档案", false, 10),
    fetchMockService("账单汇总", true, 15),
    fetchMockService("通知角标", false, 20),
  ]);

  let okCount = 0;
  let failCount = 0;
  for (const item of settledList) {
    if (item.status === "fulfilled") {
      okCount += 1;
      console.log(`  [Promise.allSettled 成功项] ${item.value}`);
    } else {
      failCount += 1;
      const reason: unknown = item.reason;
      const detail = reason instanceof Error ? reason.message : String(reason);
      console.log(`  [Promise.allSettled 失败项] 已隔离错误：${detail}`);
    }
  }
  console.log(`  [汇总] 共 ${okCount} 项成功、${failCount} 项失败，失败项未拖垮整批结果`);
}

await runEventLoopOrderLab();
await runConcurrencyLab();
await runFailureIsolationLab();
