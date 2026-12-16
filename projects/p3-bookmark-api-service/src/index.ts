import { createBookmarkServer } from "./server.js";

function parsePort(rawPort: string | undefined): number {
  if (rawPort === undefined || rawPort.trim() === "") {
    return 3000;
  }
  if (!/^\d+$/.test(rawPort.trim())) {
    throw new Error(`环境变量 PORT 必须为 0–65535 之间的整数，当前值: "${rawPort}"`);
  }
  const port = Number(rawPort.trim());
  if (port < 0 || port > 65535) {
    throw new Error(`环境变量 PORT 超出有效范围 (0–65535)，当前值: ${port}`);
  }
  return port;
}

const host = process.env["HOST"]?.trim() || "127.0.0.1";
const port = parsePort(process.env["PORT"]);
const server = createBookmarkServer();

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`端口 ${host}:${port} 已被其他进程占用，请先关闭旧服务或通过 PORT=3001 更换端口。`);
  } else {
    console.error("服务启动失败:", error.message);
  }
  process.exitCode = 1;
});

server.listen(port, host, () => {
  const address = server.address();
  const actualPort = address !== null && typeof address !== "string" ? address.port : port;
  console.log(`[p3-bookmark-api-service] 原生 node:http 服务已启动: http://${host}:${actualPort}`);
  console.log(`健康检查: GET http://${host}:${actualPort}/health`);
});

let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`\n收到退出信号 ${signal}，正在等待在途请求完成并关闭端口...`);
  server.close((error) => {
    if (error !== undefined) {
      console.error("优雅停机失败:", error.message);
      process.exitCode = 1;
      return;
    }
    console.log("服务已安全关闭。");
  });
  server.closeIdleConnections();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
