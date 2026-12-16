# 最小化独立 Demo：`L19-D02` — HTTP 请求流（Stream）、`Buffer` 防乱码与 `413` 体积上限

- **关联课程**：[L19 - 看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器](../../lessons/phase-03-backend-foundations/L19-http-and-node-network-layer/02-lesson.md)
- **包名**：`@ts-expert/demo-l19-d02-http-stream-buffer-and-limits`
- **单一教学目标**：剥离路由与业务噪音，100% 确定性复现“逐块 `.toString("utf8")` 切碎 3 字节中文产生 `�`（U+FFFD）乱码” vs “`Buffer.concat` 整包安全解码”，并在真实本地 `node:http` 服务中演练 `MAX_BODY_BYTES` 限流拦截超大请求体返回 `413 Content Too Large`。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run typecheck

# 2. 运行本 Demo 观察 UTF-8 跨分片对比与 413 限流防线
pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：汉字 UTF-8 跨分片截断对比（错误逐块转码 vs Buffer.concat） ===
原始文本 "书签" UTF-8 总字节数: 6 (十六进制: e4b9a6e7adbe)
网络切片 1: e4 (1 字节) | 网络切片 2: b9a6e7adbe (5 字节)
❌ 逐块 .toString("utf8") 拼接结果: "���签" (含 U+FFFD 乱码=true)
✅ Buffer.concat 整包解码结果     : "书签" (含 U+FFFD 乱码=false)

=== 实验 2：真实 node:http 流式读取与 413 体积上限防线（上限 128 字节） ===
正常请求 (36 字节) -> status=200, body={"receivedBytes":36,"echo":{"title":"深入理解 Node.js 流"}}
超限请求 (272 字节) -> status=413, body={"error":"请求体超过上限 128 字节","maxBytes":128}
```

---

## 3. 代码结构说明

- `src/index.ts`（111 行）：
  - 第 4–44 行：自定义 `PayloadTooLargeError`、反例 `readStreamBroken`（逐块转码）与正解 `readStreamSafely`（`Buffer[]` 收集 + 累计字节限流 + `Buffer.concat` 统一解码）；
  - 第 46–57 行：实验 1，使用 `Readable.from([slice1, slice2])` 精确在“书”（`e4 b9 a6`）第 1 字节处切分网络分包，100% 确定性对比乱码与完整解码；
  - 第 59–111 行：实验 2，在本地 `127.0.0.1` 临时端口启动 `node:http` 服务（`MAX_BODY_BYTES = 128`），对比 36 字节正常请求（`200`）与 272 字节超限请求（`413`）。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解二进制 `Buffer` 类型安全与请求体限流防线的价值。

### 实验 1（编译期护栏）：把 `Buffer[]` 错写成 `string[]`
1. **改动位置**：打开 `src/index.ts` 第 `28` 行
2. **临时修改**：将 `const chunks: Buffer[] = [];` 改为 `const chunks: string[] = [];`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(37,17): error TS2345: Argument of type 'Buffer<ArrayBufferLike>' is not assignable to parameter of type 'string'.
   src/index.ts(41,25): error TS2345: Argument of type 'string[]' is not assignable to parameter of type 'readonly Uint8Array<ArrayBufferLike>[]'.
     Type 'string' is not assignable to type 'Uint8Array<ArrayBufferLike>'.
   ```
5. **背后原理**：`Buffer` 底层是二进制字节数组（`Uint8Array` 的子类），而不是字符串。TypeScript 在编译期强制要求 `Buffer.concat(...)` 只能接收原始字节切片数组，防止我们混入提前解码过的残缺字符串（注：报错里的 `<ArrayBufferLike>` 只是 `@types/node` 类型定义中表示“底层二进制内存块”的内部泛型细节，初学者无需纠结，抓住“`string` 不能当二进制字节块 `Uint8Array` 用”即可）。
6. **还原代码**：改回 `const chunks: Buffer[] = [];`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2（运行期安全防线）：注释掉 `totalBytes > maxBytes` 限流闸门
1. **改动位置**：打开 `src/index.ts` 第 `34–36` 行
2. **临时修改**：把 `if (totalBytes > maxBytes) { throw new PayloadTooLargeError(maxBytes); }` 三行临时注释掉
3. **执行命令**：`pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run start`（注意：本实验直接运行 `start` 观察运行期行为；若此时跑 `typecheck` 还会附带触发 `TS6133` 未使用参数 `maxBytes` 提示）
4. **预期观察到的行为变化**：
   ```text
   超限请求 (272 字节) -> status=200, body={"receivedBytes":272,"echo":{"title":"AAAAAA...（260 个 A）"}}
   ```
5. **背后原理**：原生 `node:http` 默认不会帮开发者限制请求体体积。一旦失去 `totalBytes > maxBytes` 守卫，攻击者只要持续发几百 MB 垃圾 JSON 就能把 Node.js 进程内存彻底打爆（OOM / DoS 拒绝服务）。
6. **还原代码**：取消第 34–36 行注释，重新运行 `typecheck` 与 `start` 确认恢复 `413` 拦截。
