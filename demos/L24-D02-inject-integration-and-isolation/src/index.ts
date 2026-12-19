import { createTaskApp } from "./app.js";

interface TaskListResponse {
  readonly items: readonly { readonly id: number; readonly title: string }[];
  readonly total: number;
}

async function main(): Promise<void> {
  console.log("=== 实验 1：fastify.inject() 零端口直通完整管道（无需 listen） ===");
  const probeApp = createTaskApp();
  const invalidRes = await probeApp.inject({
    method: "POST",
    url: "/tasks",
    payload: { title: "   " },
  });
  console.log("传入空白标题的状态码:", invalidRes.statusCode, "响应:", invalidRes.body);
  await probeApp.close();

  console.log("\n=== 实验 2：反例 — 共享全局 app 导致用例 2 被用例 1 的脏数据污染 ===");
  const sharedApp = createTaskApp();
  // 用例 1：往共享实例写入 1 条任务
  await sharedApp.inject({
    method: "POST",
    url: "/tasks",
    payload: { title: "用例 1 残留任务" },
  });
  // 用例 2：期望初始列表为空（total === 0），却读到了用例 1 留下的脏数据
  const pollutedRes = await sharedApp.inject({ method: "GET", url: "/tasks" });
  const pollutedData = pollutedRes.json<TaskListResponse>();
  console.log(
    "用例 2 期望 total = 0，实际读到 total =",
    pollutedData.total,
    "→ 结论:",
    pollutedData.total === 0 ? "PASS" : "FAIL（发生测试串味污染！）",
  );
  await sharedApp.close();

  console.log("\n=== 实验 3：正例 — 每个用例独立工厂实例 + close() 清理，顺序无关 ===");
  const isolatedApp1 = createTaskApp();
  await isolatedApp1.inject({
    method: "POST",
    url: "/tasks",
    payload: { title: "用例 1 专属任务" },
  });
  await isolatedApp1.close();

  const isolatedApp2 = createTaskApp();
  const cleanRes = await isolatedApp2.inject({ method: "GET", url: "/tasks" });
  const cleanData = cleanRes.json<TaskListResponse>();
  console.log(
    "用例 2 期望 total = 0，实际读到 total =",
    cleanData.total,
    "→ 结论:",
    cleanData.total === 0 ? "PASS（100% 隔离干净）" : "FAIL",
  );
  await isolatedApp2.close();
}

void main();
