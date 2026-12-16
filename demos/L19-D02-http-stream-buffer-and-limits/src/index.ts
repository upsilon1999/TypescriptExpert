import { createServer, type Server } from "node:http";
import { Readable } from "node:stream";

class PayloadTooLargeError extends Error {
  readonly maxBytes: number;
  constructor(maxBytes: number) {
    super(`请求体超过上限 ${maxBytes} 字节`);
    this.name = "PayloadTooLargeError";
    this.maxBytes = maxBytes;
  }
}

// 反例：每收到一小块 Buffer 就立刻 .toString("utf8") 拼接，会在多字节汉字边界截断产生乱码 �
async function readStreamBroken(stream: AsyncIterable<Buffer | string>): Promise<string> {
  let result = "";
  for await (const chunk of stream) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
    result += buf.toString("utf8");
  }
  return result;
}

// 正解：先用 Buffer[] 收集原始字节并实时校验总字节数，收齐后一次性 Buffer.concat 再解码为 UTF-8
async function readStreamSafely(
  stream: AsyncIterable<Buffer | string>,
  maxBytes: number,
): Promise<{ readonly text: string; readonly byteLength: number }> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of stream) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
    totalBytes += buf.byteLength;
    if (totalBytes > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    chunks.push(buf);
  }

  return {
    text: Buffer.concat(chunks, totalBytes).toString("utf8"),
    byteLength: totalBytes,
  };
}

console.log("=== 实验 1：汉字 UTF-8 跨分片截断对比（错误逐块转码 vs Buffer.concat） ===");
const rawBytes = Buffer.from("书签", "utf8");
// “书”占 3 个字节 (e4 b9 a6)，“签”占 3 个字节 (e7 ad be)；故意在第 1 字节处切开模拟网络分包
const slice1 = rawBytes.subarray(0, 1);
const slice2 = rawBytes.subarray(1);
console.log(`原始文本 "书签" UTF-8 总字节数: ${rawBytes.byteLength} (十六进制: ${rawBytes.toString("hex")})`);
console.log(`网络切片 1: ${slice1.toString("hex")} (${slice1.byteLength} 字节) | 网络切片 2: ${slice2.toString("hex")} (${slice2.byteLength} 字节)`);

const brokenText = await readStreamBroken(Readable.from([slice1, slice2]));
const safeResult = await readStreamSafely(Readable.from([slice1, slice2]), 128);
console.log(`❌ 逐块 .toString("utf8") 拼接结果: "${brokenText}" (含 U+FFFD 乱码=${brokenText.includes("\uFFFD")})`);
console.log(`✅ Buffer.concat 整包解码结果     : "${safeResult.text}" (含 U+FFFD 乱码=${safeResult.text.includes("\uFFFD")})`);

console.log("\n=== 实验 2：真实 node:http 流式读取与 413 体积上限防线（上限 128 字节） ===");
const MAX_BODY_BYTES = 128;

const server: Server = createServer((req, res) => {
  void (async () => {
    try {
      const { text, byteLength } = await readStreamSafely(req, MAX_BODY_BYTES);
      const parsed = JSON.parse(text) as unknown;
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ receivedBytes: byteLength, echo: parsed }));
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        res.writeHead(413, { "Content-Type": "application/json; charset=utf-8", Connection: "close" });
        res.end(JSON.stringify({ error: error.message, maxBytes: error.maxBytes }));
        return;
      }
      if (error instanceof SyntaxError) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "请求体不是合法 JSON" }));
        return;
      }
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "服务器内部错误" }));
      }
    }
  })();
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (address === null || typeof address === "string") throw new Error("无法获取本地监听端口");
const baseUrl = `http://127.0.0.1:${address.port}`;

try {
  const normalPayload = JSON.stringify({ title: "深入理解 Node.js 流" });
  const normalRes = await fetch(`${baseUrl}/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: normalPayload,
  });
  console.log(`正常请求 (${Buffer.byteLength(normalPayload, "utf8")} 字节) -> status=${normalRes.status}, body=${await normalRes.text()}`);

  const oversizedPayload = JSON.stringify({ title: "A".repeat(260) });
  const oversizedRes = await fetch(`${baseUrl}/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: oversizedPayload,
  });
  console.log(`超限请求 (${Buffer.byteLength(oversizedPayload, "utf8")} 字节) -> status=${oversizedRes.status}, body=${await oversizedRes.text()}`);
} finally {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}
