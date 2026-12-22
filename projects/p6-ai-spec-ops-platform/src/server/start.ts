import { startP6OpsServer } from "./app-server.js";

const requestedPort = Number(process.env["PORT"] ?? "4178");
const port = Number.isInteger(requestedPort) && requestedPort >= 0 ? requestedPort : 4178;
const host = process.env["HOST"] ?? "127.0.0.1";

const handle = await startP6OpsServer(port, { host });
console.log(`[p6-ai-spec-ops-platform] 全栈工作台已启动: ${handle.baseUrl} (监听 ${handle.host}:${handle.port})`);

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
