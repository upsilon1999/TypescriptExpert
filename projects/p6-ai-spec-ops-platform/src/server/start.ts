import { startP6OpsServer } from "./app-server.js";

const requestedPort = Number(process.env["PORT"] ?? "4178");
const port = Number.isInteger(requestedPort) && requestedPort >= 0 ? requestedPort : 4178;

const handle = await startP6OpsServer(port);
console.log(`[p6-ai-spec-ops-platform] 全栈工作台已启动: ${handle.baseUrl}`);

const shutdown = async () => {
  await handle.close();
  process.exit(0);
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});
