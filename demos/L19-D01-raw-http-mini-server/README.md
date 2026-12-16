# 最小化独立 Demo：`L19-D01` — 原生 `node:http` 迷你服务器、路由与幂等性实测

- **关联课程**：[L19 - 看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器](../../lessons/phase-03-backend-foundations/L19-http-and-node-network-layer/02-lesson.md)
- **包名**：`@ts-expert/demo-l19-d01-raw-http-mini-server`
- **单一教学目标**：剥离数据库、鉴权与第三方框架，用约 60 行原生 `node:http` 核心逻辑手写迷你路由器与 JSON 解析器，在单进程内通过真实 `fetch` 直观验证 HTTP 状态码（`200`/`201`/`204`/`400`/`404`/`405`）、`Content-Type` 响应头以及 `POST`（非幂等）与 `DELETE`（幂等）的区别。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run typecheck

# 2. 运行本 Demo 查看 4 组真实 HTTP 请求/响应输出
pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：GET /health 与 GET /notes 观察状态码与 Content-Type ===
GET /health -> status=200, content-type=application/json; charset=utf-8, body={"status":"ok","server":"raw-node-http"}
GET /notes  -> status=200, body={"total":0,"items":[]}

=== 实验 2：POST /notes 连发 2 次相同请求（非幂等：每次都新建一条） ===
第 1 次 POST -> status=201, body={"id":1,"title":"看懂 HTTP 报文"}
第 2 次 POST -> status=201, body={"id":2,"title":"看懂 HTTP 报文"}

=== 实验 3：DELETE /notes/1 连发 2 次（幂等：资源最终状态一致） ===
第 1 次 DELETE -> status=204 (无响应体)
第 2 次 DELETE -> status=404, body={"error":"未找到 id=1 的便签"}
两次 DELETE 后列表 -> {"total":1,"items":[{"id":2,"title":"看懂 HTTP 报文"}]}

=== 实验 4：坏 JSON 报 400、错误方法报 405、未知路径报 404 ===
POST 坏 JSON -> status=400, body={"error":"请求体不是合法的 JSON 格式"}
PUT /health  -> status=405, allow=GET, body={"error":"仅允许 GET 方法"}
GET /unknown -> status=404, body={"error":"路径 /unknown 不存在"}
```

---

## 3. 代码结构说明

- `src/index.ts`（116 行）：
  - 第 1–22 行：数据结构 `NoteItem`、统一 JSON 响应助手 `sendJson` 与流式 JSON 读取函数 `readJsonBody`；
  - 第 24–69 行：约 46 行核心 `handleRequest` 原生路由器（含 `/health`、`/notes`、`/notes/:id`、400/404/405 分流）；
  - 第 71–116 行：创建本地 `127.0.0.1` 随机空闲端口（`listen(0)`）服务器、执行 4 组真实 `fetch` 实验并在 `finally` 中优雅关闭服务器。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript 与 Node.js 网络底层究竟在保护什么。

### 实验 1（编译期护栏）：删掉 `req.url ?? "/"` 的空值兜底
1. **改动位置**：打开 `src/index.ts` 第 `26` 行
2. **临时修改**：将 `const url = new URL(req.url ?? "/", "http://127.0.0.1");` 改为 `const url = new URL(req.url, "http://127.0.0.1");`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(26,23): error TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string | { toString: () => string; }'.
     Type 'undefined' is not assignable to type 'string | { toString: () => string; }'.
   ```
5. **背后原理**：Node.js 原生类型定义中 `IncomingMessage.url` 的类型是 `string | undefined`，TypeScript 严格模式逼着我们在解析 URL 前显式提供兜底路径 `"/"`，避免运行时把 `undefined` 塞给 `new URL()` 触发意外异常。
6. **还原代码**：改回 `req.url ?? "/"`，再次运行 `typecheck` 确认恢复无报错。

### 实验 2（运行期陷阱）：删掉 `/health` 分支的 `return;` 触发 `ERR_HTTP_HEADERS_SENT`
1. **改动位置**：打开 `src/index.ts` 第 `35` 行
2. **临时修改**：将 `/health` 成功分支中 `sendJson(res, 200, ...);` 下一行的 `return;` 临时注释掉（`// return;`）
3. **执行命令**：`pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run start`
4. **预期观察到的报错关键词**：
   ```text
   [服务器未捕获异常] Error [ERR_HTTP_HEADERS_SENT]: Cannot write headers after they are sent to the client
   ```
   （并且进程以非零退出码 `Exit status 1` 失败退出）
5. **背后原理**：`res.end()` 只是“把响应封箱寄出”，并不会像 `return` 那样中断当前函数。漏写 `return;` 后，代码会继续穿透到函数末尾的 `404` 分支并再次调用 `res.writeHead(404, ...)`，Node.js 当场拦截并抛出经典的 `ERR_HTTP_HEADERS_SENT` 异常。
6. **还原代码**：取消 `return;` 的注释，再次运行 `start` 确认恢复正常且退出码为 `0`。
