# Step 1 单课深度分析文档：`L19` - `看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程` |
| **课号与目录** | `L19` / `lessons/phase-03-backend-foundations/L19-http-and-node-network-layer/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★☆☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service`（书签与知识标签 REST API 服务 — 本课完成工程骨架、原生 `node:http` 初代原型与 Docker Compose PostgreSQL 容器配置） |
| **前序依赖课程** | `L01`（Node.js 宿主环境与 `node:` 内置模块）、`L10`（`Promise`/`async`/`await`、事件循环、`JSON.parse` 外部边界与 `utf8` 编码）、`L11`（自定义错误类、`throw` vs `Result` 与 Vitest 单元测试）、`L14`/`L17`（浏览器 `fetch`、`URL`/`pathname`、`REST API` 概念与 HTTP `404`/`500` 直觉） |
| **本课明确不讲（Scope Out）** | ① **Fastify 框架路由、插件封装与生命周期钩子**（留待 `L20`，本课只亲手踩痛原生 `node:http` 铺垫动机）；② **PostgreSQL 建表 SQL、Prisma Schema 与数据库迁移**（留待 `L21`，本课仅配置 Docker Compose 启动空数据库容器并确认连通架构）；③ **Zod 完整入参/出参接口校验与 RFC 7807 统一错误协议**（留待 `L22`，本课仅做最底层的 JSON 语法/对象结构与体积上限防线）；④ **密码哈希、JWT 认证、CORS/CSRF 完整安全攻防**（留待 `L23`）；⑤ **HTTPS/TLS 握手加密细节、HTTP/2 多路复用二进制帧与 TCP 拥塞控制**（仅一句话点明位置，避免网络底层过载） |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能像看快递面单一样拆解一份完整的 HTTP 请求与响应报文**，准确指认请求行、请求头、请求体、状态行、状态码家族（2xx/3xx/4xx/5xx）以及 `GET`/`POST`/`PUT`/`PATCH`/`DELETE` 的语义与 HTTP 幂等性边界。
2. **能亲手运行并逐行读懂约 60 行核心逻辑的原生 `node:http` 迷你服务器 Demo**，说明 `req.url` 解析、路由分发、JSON 响应与 `ERR_HTTP_HEADERS_SENT` 二次写头异常的触发原因。
3. **能解释为什么 Node.js 请求体是 `Stream`（可读流）与 `Buffer`（二进制字节切片）而不是现成字符串**，并能用 `for await (const chunk of req)` + `Buffer.concat` + `MAX_BODY_BYTES` 限流同时防止 UTF-8 中文截断乱码与超大请求体打爆内存（OOM）。
4. **能说出裸写原生 `node:http` 在中大型业务中的 5 大痛点**，从而真正理解下一课（`L20`）引入后端框架 Fastify 的工程必然性。
5. **能完成实战项目 `projects/p3-bookmark-api-service` 的初始化**（含 `docker-compose.yml` PostgreSQL 16 本地容器配置、原生 `node:http` 书签 API 初代原型与全绿的 Vitest 真实 HTTP 协议集成单测）。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：客户端-服务端与 HTTP 报文解剖<br/>(IP/端口、请求行/头/体、无状态)"] --> K2["核心点 2：HTTP 方法、状态码家族与幂等性<br/>(GET/POST/PUT/DELETE 与 2xx/4xx/5xx)"]
  K2 --> K3["核心点 3：Node.js node:http 与 Stream/Buffer 真相<br/>(分片到达、UTF-8 截断乱码、413 体积限流)"]
  K3 --> K4["核心点 4：60 行原生路由器与为何需要后端框架<br/>(路由拆参、JSON 解析、ERR_HTTP_HEADERS_SENT)"]
  K4 --> K5["核心点 5：初始化 P3 工程与 Docker Compose 容器底座<br/>(p3-bookmark-api-service + PostgreSQL 16 配置)"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 客户端-服务端、IP/端口（`127.0.0.1`）与 HTTP 纯文本报文结构 | `L1 基础事实` → `L2 抽象模型` | 餐厅点餐/快递面单生活类比 + Mermaid 时序图 + 真实报文 ASCII 拆解 | 融入 `D01` |
| 2 | HTTP 方法语义、状态码家族（2xx/3xx/4xx/5xx）与 HTTP 幂等性 | `L2 抽象模型` | 电梯按钮 vs 自动售货机投币类比 + 状态码分诊表 + `D01` `POST` vs `DELETE` 实测对照 | 是（`D01`） |
| 3 | 原生 `node:http` 手写迷你路由、JSON 解析与 `ERR_HTTP_HEADERS_SENT` | `L3 反直觉陷阱` | 60 行核心代码最小服务器 Demo + 编译期/运行期动手改错实验 | 是（`D01`） |
| 4 | `Readable` Stream 可读流、`Buffer` 字节切片、UTF-8 多字节截断乱码与 `413` 限流 | `L3 反直觉陷阱` | 传送带运乐高/拼汉字类比 + Mermaid 数据流图 + 独立分片乱码与限流 Demo + 改错实验 | 是（`D02`） |
| 5 | 裸写 `node:http` 的 5 大工程痛点与 P3 + Docker Compose 初始化 | `L2 抽象模型` | 集装箱厨房类比（Docker）+ 痛点对照表 + `projects/p3-bookmark-api-service` 真实原型与单测 | 否（落入 `projects/p3`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（至少 3 条）

### 盲区 1：以为“后端接口”是某种神秘黑盒魔法，分不清浏览器（客户端）和 Node.js 服务器（服务端）谁在干活、端口有什么用
- **错误直觉**：学完 Phase 2 前端后，以为 `fetch("/api/bookmarks")` 就像调用本地函数一样“瞬间传对象过去”，不理解中间必须把对象序列化成纯文本/字节流，沿着 IP 地址和端口号跨进程送达另一台（或本机另一个）正在监听端口的服务器程序；也不知道为什么地址栏常写 `127.0.0.1:3000` 或 `localhost:3000`。
- **高频卡壳场景**：① 启动服务器后终端卡住不动（其实是在正常监听端口等待请求），学员误以为程序死机，手忙脚乱狂按键盘或关掉终端后再去发请求报 `ECONNREFUSED`；② 端口被旧终端占着再启动时报 `EADDRINUSE` 不知怎么排查。
- **生活化类比**：**一栋写字楼（IP 地址）里的不同工位窗口（端口号 `Port`）**。`127.0.0.1`（别名 `localhost`）就是“本机这栋大楼自己”；前端 Vite 开发服坐在 `5173` 号窗口，后端 API 服务器坐在 `3000` 号窗口，数据库 PostgreSQL 坐在 `5432` 号窗口。服务启动后终端停住，不是死机，而是窗口挂出“营业中”牌子开始值班待客。
- **类比边界提醒**：现实中一个物理窗口一次只能接待一位客人，而 Node.js 借助事件循环与操作系统网络缓冲区，同一个 `3000` 端口可以同时承接成百上千个并发的 TCP 连接请求（但同一台机器同一时刻仍不能让两个程序同时抢占同一个端口号，否则报 `EADDRINUSE`）。

### 盲区 2：把“HTTP 幂等性（Idempotency）”误解为“每次返回一模一样的 JSON 结果”，或搞混 `POST` 与 `PUT`/`DELETE`
- **错误直觉**：以为幂等的意思是“我发两次请求，服务器必须两次都返回一模一样的 `200 OK` 和完全相同的 JSON”，于是疑惑：“我 `DELETE /api/bookmarks/1` 第一次返回 `204` 删除成功，第二次删同一条已经不存在了返回 `404`，返回码变了，这还算幂等吗？”
- **高频卡壳场景**：设计或调用接口时，把“创建书签”误用 `GET`（甚至放进 URL 查询参数），或者在前端重试超时请求时把非幂等的 `POST` 无脑重发，导致数据库凭空多出两条一模一样的订单或书签。
- **生活化类比**：**电梯上楼按钮 vs 投币自动售货机**。电梯的“↑”按钮按 1 次和连按 10 次，结果都是“电梯被叫到这一层”（**幂等**）；即使第二次按时按钮灯已经亮着（响应提示不同），电梯最终状态完全没变。而自动售货机每投一次币（`POST`），就会多掉出一瓶饮料，连投 3 次就扣 3 份钱掉 3 瓶（**非幂等**）。
- **类比边界提醒**：HTTP 幂等性描述的是**服务端资源最终状态**在“无其他并发干扰下，执行 1 次与重复执行 N 次一致”，**并不要求每次返回的 HTTP 状态码或时间戳完全一样**；同时，幂等是协议语义契约而非网络自动魔法——如果后端程序员自己把 `DELETE` 写成“每次删掉列表最后一条”，就会亲手破坏幂等性。

### 盲区 3：以为 `req.body` 像前端函数参数一样现成摆在那里，不理解为什么 Node.js 要把请求体拆成二进制 `Stream` + `Buffer` 切片，更想不到直接拼字符串会把中文切碎
- **错误直觉**：觉得既然客户端发了一段 JSON 字符串，Node.js 的 `req` 对象上就应该直接有个 `req.body` 属性可以读取；即便看到要监听流，也顺手写 `let text = ""; for await (const chunk of req) { text += chunk.toString("utf8"); }`，以为每块分别转文字再拼接一定没问题。
- **高频卡壳场景**：① 在 TS 里直接写 `req.body` 立刻触发 `TS2339: Property 'body' does not exist on type 'IncomingMessage'`；② 网络把一个 3 字节 UTF-8 汉字（如 `"书"` 的 `E4 B9 A6`）拆在两个相邻切片边缘时，逐块 `.toString("utf8")` 会把残缺字节变成乱码替换字符 ``（`U+FFFD`），导致后续 `JSON.parse` 莫名损坏数据；③ 忘记限制请求体总字节数，被恶意超大请求直接撑爆进程内存（OOM）。
- **生活化类比**：**码头集装箱拆箱 vs 把一整幅拼图拆成多辆小货车运送**。客户端发大文件或长 JSON 时，网络底层不会等 100MB 全部攒齐才搬运，而是切成一个个小包裹（`chunk` 字节块）沿着传送带（`Stream` 流）源源不断送进 Node.js 仓库。如果一个 3 块拼图才能拼出的汉字被拆在 1 号车（1 块）和 2 号车（2 块）上，1 号车刚到就强行认字，必然认成乱码 ``；正确做法是先验货称重（不超过仓库限重 `MAX_BODY_BYTES`），把所有字节块收齐进 `Buffer[]` 再一次性 `Buffer.concat` 整幅解码成 UTF-8 文本！
- **类比边界提醒**：流式处理还有一个更高级的威力——面对几 GB 视频上传时，可以边收边写硬盘（管道 `pipe`）而根本不把全部内容攒进内存；本课针对轻量 JSON API（几十 KB 以内）才采用“带上限的 `Buffer.concat` 全量收集”，大文件流式落盘需用真正背压管道而非全攒内存。

### 盲区 4：以为 `res.end()` 像函数 `return` 一样会自动中断当前函数执行，频繁踩坑 `ERR_HTTP_HEADERS_SENT`
- **错误直觉**：写了 `if (!found) { res.writeHead(404); res.end("Not Found"); }` 却忘了紧跟 `return;`，以为 `res.end()` 调用完这个路由函数就自动退出了。
- **高频卡壳场景**：代码继续往下跑到正常分支再次执行 `res.writeHead(200)`，终端瞬间炸出令新手发懵的 `Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client`，甚至导致服务器进程崩溃。
- **生活化类比**：**把快递箱封箱交给快递员寄走后，又冲上去想改快递面单地址**。调用 `res.end()` 只是“封箱发货”，并不会帮你结束当前 JavaScript 函数；如果不写 `return` 离开函数，后面的代码还会继续往下跑，试图给已经寄走的箱子重写一份面单（`writeHead`），Node.js 只能当场拉响 `ERR_HTTP_HEADERS_SENT` 警报。
- **类比边界提醒**：在异步路由处理中，如果某个分支已经开始发送响应，后续 `catch` 兜底块也要先检查 `if (!res.headersSent)` 再决定是否写入 `500` 响应头，避免二次异常把进程打崩。

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。两个 Demo 均采用“同进程绑定 `127.0.0.1` 临时空闲端口 `0` → 真实 `fetch` 交互验证 → `server.close()` 优雅退出”模式，确保零外网依赖、零端口冲突、Windows/macOS/Linux 100% 确定性通过 `pnpm run verify:lesson -- L19`。

### Demo 1：`demos/L19-D01-raw-http-mini-server/`
- **包名**：`@ts-expert/demo-l19-d01-raw-http-mini-server`
- **单一教学目标**：不用任何框架，用约 60 行原生 `node:http` 核心处理逻辑手写迷你路由器与 JSON 解析器，现场验证 HTTP 请求行/头/体、状态码（`200`/`201`/`400`/`404`/`405`）以及 `POST`（非幂等）vs `DELETE`（幂等）的真实网络行为。
- **剥离的噪音与预计规模**：剥离数据库、磁盘文件、鉴权与第三方依赖（0 外部运行时依赖，纯 Node.js 标准库 `node:http`），使用内存数组存放极简 2 字段便签；源码单文件 `src/index.ts` 预计 **105–118 行**（其中服务器核心逻辑约 60 行，后半段为同进程 `fetch` 实测驱动脚本）。
- **核心验证脚本**：`pnpm run verify:lesson -- L19`
- **预期输出结构**：
  - `=== 实验 1：GET /health 与 GET /notes 观察响应状态行与 Content-Type ===`（`200 OK` + `application/json; charset=utf-8`）
  - `=== 实验 2：POST /notes 连续发送 2 次相同请求（非幂等验证） ===`（两次均为 `201 Created`，分别生成 `id=1` 与 `id=2`，列表长度变为 `2`）
  - `=== 实验 3：DELETE /notes/1 连续发送 2 次（幂等验证：最终状态一致） ===`（第 1 次 `204 No Content`，第 2 次 `404 Not Found`，两次之后列表始终只剩 `id=2`）
  - `=== 实验 4：坏 JSON 触发 400、错误方法触发 405、未知路径触发 404 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（编译期严格模式护栏）**：
    - **实验动作**：把 `new URL(req.url ?? "/", "http://127.0.0.1")` 中的 `?? "/"` 删掉，直接写 `new URL(req.url, "http://127.0.0.1")`，执行 `pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run typecheck`。
    - **预期触发**：触发 `TS2345`（`string | undefined` 不能赋给 `string | URL` 参数，实测确认精确文案）。
    - **教学领悟**：原生 `IncomingMessage.url` 在类型层面是可选的，严格模式强迫我们在网络边界做好空值兜底。
  - **实验 B（运行期高危陷阱：`ERR_HTTP_HEADERS_SENT`）**：
    - **实验动作**：把 `GET /health` 分支里的 `return;` 删掉，重新运行 `pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run start`。
    - **预期触发**：程序继续掉进后面的 404 分支尝试再次调用 `res.writeHead(...)`，当场抛出真实 Node.js 运行时错误 `ERR_HTTP_HEADERS_SENT`（“Cannot set headers after they are sent to the client”）。
    - **教学领悟**：彻底破除“`res.end()` 等于 `return`”的错觉，牢记发送完响应后必须立刻 `return` 退出处理函数。

### Demo 2：`demos/L19-D02-http-stream-buffer-and-limits/`
- **包名**：`@ts-expert/demo-l19-d02-http-stream-buffer-and-limits`
- **单一教学目标**：揭秘 Node.js `Stream` 可读流与 `Buffer` 二进制切片的底层真相，确定性对比“逐块 `.toString('utf8')` 把 3 字节汉字拆断变 `` 乱码” vs “`Buffer.concat` 整包安全解码”，并在真实本地 `node:http` 服务中验证 `MAX_BODY_BYTES` 限流拦截超大负载返回 `413 Content Too Large`。
- **剥离的噪音与预计规模**：剥离所有路由与业务数据结构，纯标准库 `node:http` + `node:stream`；核心源码单文件 `src/index.ts` 预计 **95–115 行**。实验 1 用 `Readable.from([slice1, slice2])` 100% 确定性地将 UTF-8 文本 `"书签"` 的首字 3 字节 `[0xE4, 0xB9, 0xA6]` 从中间切为 `[0xE4]` + `[0xB9, 0xA6, ...]` 两块避开本机 TCP 合并干扰；实验 2 在真实本地 `node:http` 服务器上对比正常 36 字节 JSON（`200`）与超限 300 字节恶意负载（`413 Content Too Large`，设定 `MAX_BODY_BYTES = 128` 便于直观演示）。
- **核心验证脚本**：`pnpm run verify:lesson -- L19`
- **预期输出结构**：
  - `=== 实验 1：汉字 UTF-8 跨分片截断对比（错误逐块转码 vs Buffer.concat） ===`（清晰打印 3 字节十六进制、错误结果含 ``、正确结果完整还原 `"书签"`）
  - `=== 实验 2：真实 node:http 流式读取与 413 体积上限防线（上限 128 字节） ===`（正常负载 `200 OK`、超限负载 `413 Content Too Large` 且未吃进完整恶意流）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（编译期类型护栏）**：
    - **实验动作**：把存放分片的 `const chunks: Buffer[] = [];` 改成 `const chunks: string[] = [];`，运行 `pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run typecheck`。
    - **预期触发**：`Buffer.concat(chunks)` 立刻触发编译期报错 `TS2345`（`string[]` 不能赋给 `readonly Uint8Array[]`）。
    - **教学领悟**：`Buffer` 本质是二进制字节数组（`Uint8Array` 子类）而非字符串，类型系统帮我们守住“先收齐字节再统一解码”的边界。
  - **实验 B（运行期安全防线失效体验）**：
    - **实验动作**：临时把 `if (totalBytes > maxBytes)` 限流守卫注释掉，重新运行 `start`。
    - **预期触发**：原本应被拦在 `413 Content Too Large` 的 300 字节超限请求直接变成了 `200 OK` 全量吃进内存。
    - **教学领悟**：原生 `node:http` 默认不会帮你限制请求体大小，不写字节上限等于给攻击者敞开打爆服务器内存（OOM / DoS）的后门。

---

## 6. 实战项目增量规划（Phase 3 启航）

- **目标项目**：`projects/p3-bookmark-api-service/`（包名：`@ts-expert/p3-bookmark-api-service`）
- **本课增量定位**：搭建 P3 独立后端工程骨架、Docker Compose 本地 PostgreSQL 16 基础设施配置，以及一个零第三方框架的原生 `node:http` 书签 API 初代原型（支持健康检查 + 内存版书签增查删，带 JSON 限流/状态码/优雅停机），供下一课（`L20`）无缝对比并演进为 Fastify 架构。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p3-bookmark-api-service/package.json` — 定义 `@ts-expert/p3-bookmark-api-service`、`type: "module"`、`typecheck`/`test`/`start` 脚本（仅复用根目录 `typescript`/`tsx`/`vitest`/`@types/node`，本课零提前引入 Fastify/Prisma）
  - `[新增]` `projects/p3-bookmark-api-service/tsconfig.json` — 继承 `../../tsconfig.base.json`，保持全套严格模式
  - `[新增]` `projects/p3-bookmark-api-service/docker-compose.yml` — 本地开发 PostgreSQL 16 Alpine 容器编排（映射 `5432:5432`、持久化命名卷 `p3_pg_data`、`pg_isready` 健康检查、支持 `.env` 变量覆盖）
  - `[新增]` `projects/p3-bookmark-api-service/.env.example` — 本地开发环境变量示范模板（`PORT`、`HOST`、`POSTGRES_*`、`DATABASE_URL`，提醒绝不把真实生产秘钥提交 Git）
  - `[新增]` `projects/p3-bookmark-api-service/README.md` — P3 项目说明、Docker Compose 启停命令、原生 HTTP 初代原型接口表与本地测试指令
  - `[新增]` `projects/p3-bookmark-api-service/src/types/bookmark.ts` — 书签只读领域类型（`BookmarkRecord`、`CreateBookmarkInput`）与基础运行期校验守卫（不提前透支 `L22` Zod Schema）
  - `[新增]` `projects/p3-bookmark-api-service/src/http/body-parser.ts` — 带字节上限（默认 64KB）与 `Content-Type` 核验的流式 JSON 读取器，配合自定义 `HttpPayloadError` 精准区分 `415`/`413`/`400`
  - `[新增]` `projects/p3-bookmark-api-service/src/http/response.ts` — 统一 JSON 响应发送助手（含 `application/json; charset=utf-8` 与 `204 No Content` 辅助）
  - `[新增]` `projects/p3-bookmark-api-service/src/server.ts` — 导出 `createBookmarkServer()` 工厂函数（纯原生 `node:http`，提供 `GET /health`、`GET /api/bookmarks`、`POST /api/bookmarks`、`GET /api/bookmarks/:id`、`DELETE /api/bookmarks/:id`，每实例独立内存状态便于单测完全隔离，异常兜底检查 `res.headersSent`）
  - `[新增]` `projects/p3-bookmark-api-service/src/index.ts` — 服务启动入口：读取 `PORT`/`HOST` 环境变量、启动监听、注册 `SIGINT`/`SIGTERM` 优雅停机
  - `[新增]` `projects/p3-bookmark-api-service/src/server.test.ts` — Vitest 自动化 HTTP 协议集成单测（绑定临时端口 `0`，真实 `fetch` 覆盖 `200`/`201`/`204`/`400`/`404`/`405`/`413`/`415`、UTF-8 中文标题、非法协议 URL 拒绝与 `DELETE` 幂等性）
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` → 退出码 `0`，0 类型报错
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test` → 退出码 `0`，全部 Vitest 真实 HTTP 协议集成测试通过
  - `pnpm run verify:all` → 全仓所有 Demo + P1 + P2 + P3 全部通过

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 客户端与服务端（Client / Server） | 第 3.1 节 | 主动发起请求索取或提交数据的程序叫客户端（如浏览器、`fetch`）；持续值班监听端口并返回结果的程序叫服务端 |
| HTTP 协议与无状态协议（HTTP / Stateless Protocol） | 第 3.1 节 | 客户端与服务端沟通的标准“快递单规范”；无状态指服务器默认不靠连接记忆上一单是谁，每单必须自带完整身份与指令信息 |
| IP 地址、本地环回地址与端口号（IP Address / Loopback `127.0.0.1` / `localhost` / Port / Ephemeral Port `0`） | 第 3.1 节 | IP 是大楼门牌号，`127.0.0.1`（别名 `localhost`）永远指向本机；端口是楼内窗口号，传 `0` 可让系统自动分配空闲临时端口 |
| HTTP 报文结构（HTTP Message：Request Line / Status Line / Headers / Body） | 第 3.1 节 | 一次 HTTP 通信传输的完整纯文本/字节包裹：首行写明动作或结果码，头信息写键值对元数据，空行后正文装业务数据 |
| 媒体类型与 `Content-Type`（MIME Type / `application/json` / Query String / `URLSearchParams`） | 第 3.1 节 | `Content-Type` 声明包裹正文格式（如 JSON + UTF-8 编码）；URL 问号后的键值对叫查询字符串，可用 `URLSearchParams` 解析 |
| HTTP 请求方法与安全方法（HTTP Method：`GET`/`POST`/`PUT`/`PATCH`/`DELETE` / Safe Method） | 第 3.2 节 | 标明操作意图的动词：`GET` 只读安全查询、`POST` 创建、`PUT` 全量替换、`PATCH` 局部修改、`DELETE` 删除 |
| HTTP 状态码家族（Status Code：2xx/3xx/4xx/5xx，含 `200`/`201`/`204`/`400`/`401`/`403`/`404`/`405`/`413`/`415`/`500`） | 第 3.2 节 | 3 位数字回执：2xx 成功、3xx 重定向、4xx 客户端传错或越权、5xx 服务端内部故障 |
| HTTP 幂等性（HTTP Idempotency） | 第 3.2 节 | 同一网络请求执行 1 次还是重复发 N 次，服务端资源的最终状态完全一致（`GET`/`PUT`/`DELETE` 幂等，`POST` 通常非幂等） |
| Node.js 原生 HTTP 模块（`node:http` / `createServer` / `IncomingMessage` / `ServerResponse` / `writeHead` / `end` / `AddressInfo`） | 第 3.3 节 | Node.js 内置的网络服务器模块，提供请求对象 `IncomingMessage`、响应对象 `ServerResponse` 与端口监听能力 |
| 流与异步迭代（Stream / `node:stream` / `Readable` / `Readable.from` / `for await...of`） | 第 3.3 节 | 数据像自来水一样分块陆续到达的通道模型；`for await...of` 按顺序逐块等待并消费异步数据流 |
| 字节缓冲区与 UTF-8 替换字符（`Buffer` / `Buffer.concat` / `Uint8Array` / `byteLength` / `` `U+FFFD`） | 第 3.3 节 | Node.js 专门存放原始二进制字节的容器；把多字节中文拆块强行解码会变成乱码替换字符 ``，必须先 `Buffer.concat` 再解码 |
| 拒绝服务攻击、内存溢出与请求体限流（DoS / OOM / Body Size Limit） | 第 3.3 节 | 恶意发送海量或超大请求把服务拖垮叫 DoS，进程内存耗尽崩溃叫 OOM；读流时必须设字节上限防爆内存 |
| 响应头已发送异常与语法错误（`ERR_HTTP_HEADERS_SENT` / `res.headersSent` / `SyntaxError`） | 第 4.1 节 | 响应寄出后再次写头触发的 Node 运行时异常；解析损坏 JSON 时 `JSON.parse` 抛出内置 `SyntaxError` |
| 进程信号与优雅停机（Process Signal：`SIGINT`/`SIGTERM` / Graceful Shutdown / `EADDRINUSE` / `ECONNREFUSED`） | 第 6 节 | `Ctrl+C` 或容器停止发给进程的退场信号；优雅停机先拒新单再等在途请求收尾关闭端口；`EADDRINUSE` 为端口冲突，`ECONNREFUSED` 为目标端口未开 |
| Docker、镜像、容器与 Docker Compose（Docker / Image / Container / `docker-compose.yml` / Port Mapping / Volume / Healthcheck / PostgreSQL） | 第 6 节 | Docker 把数据库等软件打成标准集装箱（镜像→运行中的容器），Compose 用 YAML 一键编排容器、端口映射、数据卷与健康探针；PostgreSQL 为企业级关系型数据库 |
| 后端 Web 框架与路由参数（Backend Framework / Route Parameter） | 第 5 节 | 封装路由拆参、流解析、插件、校验与错误处理的基础设施库（如 Fastify）；路径中代表动态 ID 的片段（如 `/api/bookmarks/:id`）称路由参数 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（共 2 张 Mermaid 图 + 1 段 HTTP 原始报文 ASCII 拆解）**：
  1. `sequenceDiagram`：**一次完整 HTTP 请求/响应时序图**（客户端 `fetch` → 本机端口 `127.0.0.1:PORT` → `node:http` 解析请求行/头 → 流式 `Buffer` 组装请求体 → 路由分支 → `writeHead` + `end` 返回 JSON 响应报文）
  2. `flowchart LR`：**Stream 分片与 `Buffer.concat` 防乱码/防 413 流水线图**（请求流 `chunk 1`/`chunk 2` → 累计 `totalBytes` 闸门（超限直出 `413`）→ `Buffer[]` 暂存 → `Buffer.concat` 整包拼接 → `.toString("utf8")` → `JSON.parse` 边界校验）
- **高频报错 FAQ 预判（4 条）**：
  1. `Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client`（漏写 `return` 导致响应结束后继续写头）
  2. `Error: listen EADDRINUSE: address already in use 127.0.0.1:3000`（旧终端服务未关，端口被占）
  3. `TypeError: fetch failed` + `cause: ECONNREFUSED`（还没启动服务器，或访问错了端口号/主机名）
  4. `SyntaxError: Unexpected token ... is not valid JSON` 或 `Content-Type` 不对导致客户端拿不到对象（未处理损坏请求体或漏设响应头）
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 给 4 个业务动作选最恰当的 HTTP Method + 状态码并判断幂等性；② 解释为何不能逐块对 `chunk.toString("utf8")` 拼接中文请求体以及为何必须设 `MAX_BODY_BYTES`。
  - 排错/读代码题（2 题）：① 找出一段原生 `node:http` 处理器中藏着的 4 处典型漏洞（漏 `return` 致 `ERR_HTTP_HEADERS_SENT`、无字节上限、未 `try/catch` 包 `JSON.parse`、漏判 `req.url` 空值）；② 判断 `DELETE /api/bookmarks/99` 第 1 次 `204`、第 2 次 `404` 是否符合幂等定义并说明原因。
  - 动手拓展题（1 题）：为 P3 原生 `node:http` 原型扩展一个 `PATCH /api/bookmarks/:id`（更新书签标题）或支持 `GET /api/bookmarks?tag=ts` 按标签查询参数筛选，并用 Vitest 写出对应真实 `fetch` 测试验证 `200`/`400`/`404`。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期：受约束的初级结对搭档）：
  - **绿灯用法**：先自己画出接口的 Method/URL/状态码/错误边界表，再让 AI 审查你写的底层流解析或路由代码是否存在 4 类隐患（① 未设请求体字节上限引发 OOM；② `res.end()` 后漏 `return` 触发 `ERR_HTTP_HEADERS_SENT`；③ `JSON.parse()` 结果直接 `as MyType` 裸奔；④ `docker-compose.yml` 忘记健康检查或把弱密码硬编码为生产默认）。
  - **红灯禁令**：严禁直接让 AI 生成“自带 `any` 或跳过错误处理的原生 HTTP 路由代码”后不经单测直接合入；严禁在还没分清状态码与请求流原理前，就让 AI 提前塞入 Express/Fastify 混淆底层认知。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且每条均说明了错误直觉、高频卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L19-D01` 与 `L19-D02`）与编译期+运行期动手改错实验
- [x] 已明确定义 P3 项目初始化文件清单、验收命令与 Docker Compose 本地 PostgreSQL 基础设施边界
- [x] 本文件仅做分析设计，未越权编写正文或源码
