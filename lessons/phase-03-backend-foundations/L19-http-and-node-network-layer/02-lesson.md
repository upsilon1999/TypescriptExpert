# `L19`：`看透 HTTP 与 Node.js 网络层：不用框架手写迷你服务器`

> **所属阶段**：`Phase 3 - Node.js 后端底层原理与轻量级 API 工程` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L01](../../phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md)、[L10](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L11](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)、[L17](../../phase-02-modern-frontend/L17-routing-and-server-state/02-lesson.md) | **关联 Demo**：`demos/L19-D01-raw-http-mini-server/`、`demos/L19-D02-http-stream-buffer-and-limits/` | **关联项目**：`projects/p3-bookmark-api-service/`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 能像读懂一张快递面单一样，逐行拆解完整的 **HTTP 请求报文与响应报文**，分清 IP、端口号（`127.0.0.1` / `localhost`）、请求行、请求头、请求体与响应状态行。
- [ ] 能准确说出 `GET`、`POST`、`PUT`、`PATCH`、`DELETE` 的操作语义、`2xx`/`3xx`/`4xx`/`5xx` 状态码家族的职责边界，以及 **HTTP 幂等性** 为什么关乎服务端最终状态而非“每次返回相同状态码”。
- [ ] 能用约 60 行核心原生 `node:http` 代码手写迷你路由与 JSON 解析器，并亲手复现且规避 **`ERR_HTTP_HEADERS_SENT`**（响应发出后重复写头）经典运行时故障。
- [ ] 能说清为什么 Node.js 的请求体是 **可读流（`Stream`）+ 二进制字节块（`Buffer`）** 而不是现成的 `req.body` 字符串，能写出防 UTF-8 中文跨分片乱码、防超大请求体打爆内存（`413 Content Too Large`）的安全流解析器。
- [ ] 能完成 **实战项目 P3（`projects/p3-bookmark-api-service`）** 的初始化：配置本地 **Docker Compose PostgreSQL 16** 容器底座，并跑通零框架原生 `node:http` 书签 API 初代原型及全部 6 条 Vitest 真实 HTTP 自动化测试。

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认 Node.js（`>= 22.14.0`）、`pnpm` 与前序环境正常（如你已安装 Docker Desktop，可一并检查 `docker --version`）：

```powershell
node -v; pnpm -v; pnpm run status
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

恭喜你迈入 **Phase 3 后端开发世界**！很多新手学 Node.js 后端的第一天，都会直接装一个大框架、照抄 10 行“魔术代码”跑出 `Hello World`——看起来特别快，但只要上线遇到下面这 3 个真实生产故障，立刻两眼一抹黑：

1. **客户端连发两次“提交订单”请求**：网络抖动触发重试，你的后端居然扣了两次钱、建了两条一模一样的记录；你却不知道这背后是 **`POST` 非幂等性** 的协议本质。
2. **线上偶发中文内容出现莫名乱码 `U+FFFD` 替换符号，或被恶意请求直接打死重启**：你以为 `req.body` 是天上掉下来的现成字符串，完全不知道网络数据是按 **二进制字节块（`Buffer`）** 分批流进 Node.js 内存的；既没有把碎块拼齐再解码，也没限制请求体大小，别人发一个 500MB 的假 JSON 就把你的服务器内存彻底撑爆！
3. **接口莫名炸出 `Error [ERR_HTTP_HEADERS_SENT]: Cannot write headers after they are sent to the client`**：因为你把 `res.end()` 误当成了 `return`，函数继续往下执行又发了一遍响应头，直接把线上服务打红。

**今天我们故意“不用任何后端框架”！** 就像学开车前先打开发动机盖看一眼油路和齿轮一样，我们先亲手用 Node.js 自带的 `node:http` 写出一个迷你服务器，把 HTTP 报文、状态码、数据流、字节编码和内存限流全部看透；等下一课（`L20`）再引入现代企业框架 **Fastify** 时，你就不会把它当成黑盒魔法，而是立刻明白框架帮我们省去了多少脏活累活！

---

## 3. 核心概念精讲

### 3.1 客户端-服务端、IP/端口与 HTTP 报文到底长什么样？

在 Phase 2 里，我们写的所有 React 代码都跑在用户的浏览器里；数据存在 `localStorage` 里，换台电脑就全丢了。要让不同设备共享数据、安全保管数据库与秘钥，就需要把系统拆成两头通信的角色：

> **新术语解释**：
> - **客户端（Client）与服务端（Server）**：主动发起网络请求、向别人索取或提交数据的程序叫**客户端**（例如 Chrome 浏览器、移动端 App，或你在代码里调用的 `fetch()`）；一直开机值班、守在某个网络端口上接收请求并给出答复的程序叫**服务端**（例如今天我们要写的 Node.js API 程序）。
> - **IP 地址（IP Address）、本地环回地址（Loopback：`127.0.0.1` / `localhost`）与端口号（Port）**：IP 地址就像互联网上每台电脑的**大楼门牌号**，其中 `127.0.0.1`（英文别名 `localhost`）是每台电脑固定指向“**我自己本机**”的内部门牌；**端口号**是 `0` 到 `65535` 之间的整数编号，就像一栋写字楼里的**不同办事窗口号**（比如 Vite 前端常驻 `5173` 窗口、我们的后端 API 常驻 `3000` 窗口、PostgreSQL 数据库默认驻守 `5432` 窗口）。在写本地测试或 Demo 时，把端口传 **`0`（临时端口 / Ephemeral Port）**，操作系统会自动挑一个当前没人占用的空闲窗口分配给你，彻底杜绝端口冲突。
> - **HTTP 协议（HyperText Transfer Protocol，超文本传输协议）与无状态协议（Stateless Protocol）**：客户端和服务端之间隔着网线沟通，必须遵守一份全球统一的“信件格式说明书”，这就是 **HTTP 协议**（本课演示最经典的文本格式 **`HTTP/1.1`**，它底层运行在负责可靠传输字节流的 **`TCP`（传输控制协议）** 通道之上）。HTTP 默认是**无状态的**——意思是服务器像一位记性清零的窗口柜员，办完第 1 笔业务后**不会**靠网线记住“刚才那个人是谁”，每一次请求都必须把身份凭证与操作意图完整写在当前这张单子上。

> **生活化类比（写字楼窗口 + 标准化快递面单）**：
> 把一次 HTTP 调用想象成**给 `127.0.0.1` 号大楼的 `3000` 号窗口寄一份标准快递**：
> - 快递外壳最顶部写着你要办什么事（**请求行**）；
> - 旁边贴着发件人、包裹材质和尺寸说明（**请求头**）；
> - 空出一行隔开面单和纸箱，箱子里装着真正的业务 JSON 数据（**请求体**）。
> 窗口处理完后，也按同样的标准寄回一个回执包裹：**状态行**（写明成功还是出错的 3 位数字回执）+ **响应头**（告诉你回执是 JSON 还是网页）+ 空行 + **响应体**。

> **类比边界提醒**：
> 现实中一个物理柜台一次只能接待 1 位顾客，而 Node.js 依靠 `L10` 学过的**事件循环**与操作系统网络缓冲区，在同一个 `3000` 端口上可以同时并发承接成百上千条 HTTP 请求；但**同一台机器同一时刻仍绝不能让两个程序同时绑定同一个端口**（比如开了两个终端都抢 `3000`），第二个启动的程序会当场收到系统报错 `EADDRINUSE`（端口已被占用）。

下面是一份剥离了所有伪装后的 **真实 HTTP/1.1 原始报文**（客户端调用 `fetch("http://127.0.0.1:3000/api/bookmarks?tag=ts", { method: "POST", ... })` 时，网线里真实流过的纯文本就是长这样）：

```text
【客户端发出的 HTTP 请求报文 (HTTP Request Message)】
POST /api/bookmarks?tag=ts HTTP/1.1            <-- 1. 请求行 (Request Line): 方法 + 路径与查询参数 + 协议版本
Host: 127.0.0.1:3000                           <-- 2. 请求头 (Request Headers): 键值对元数据（冒号分隔）
Content-Type: application/json; charset=utf-8  <--    声明请求体是 UTF-8 编码的 JSON
Content-Length: 43                             <--    声明请求体占 43 字节
                                               <-- 3. 强制空行 (CRLF，即 \r\n 回车换行符): 用来分隔“头”与“体”
{"title":"TS 手册","url":"https://ts.org"}     <-- 4. 请求体 (Request Body): 真正的业务数据

【服务端寄回的 HTTP 响应报文 (HTTP Response Message)】
HTTP/1.1 201 Created                           <-- 1. 状态行 (Status Line): 协议版本 + 状态码 + 状态短语
Content-Type: application/json; charset=utf-8  <-- 2. 响应头 (Response Headers): 告诉客户端按 JSON 解析
Location: /api/bookmarks/bm_1                  <--    新建资源的访问地址
                                               <-- 3. 强制空行
{"id":"bm_1","title":"TS 手册","url":"..."}    <-- 4. 响应体 (Response Body): 返回的 JSON 数据
```

> **新术语解释**：
> - **HTTP 报文（HTTP Message）**：上面展示的整封结构化通信包裹，分为请求报文（请求行 `Request Line` + 请求头 `Request Headers` + 请求体 `Request Body`）与响应报文（状态行 `Status Line` + 响应头 `Response Headers` + 响应体 `Response Body`）。
> - **媒体类型与 `Content-Type`（MIME Type）**：写在请求头或响应头里的“包裹材质标签”，例如 `application/json; charset=utf-8` 明确告诉对方：“箱子里装的是 JSON 数据，文字按 UTF-8 编码解码，请别拿普通网页或乱码来读”；纯文本则是 `text/plain`。
> - **查询字符串（Query String）与 `URLSearchParams`**：网址里问号 `?` 后面的过滤键值对（例如 `?tag=ts&page=1`）。在 Node.js 里只要用 `new URL(req.url, "http://127.0.0.1")`，就能直接通过 `url.searchParams.get("tag")` 安全取出查询参数，完全不用自己手写字符串切割。

下面这张时序图展示了从前端/测试发出 `fetch`，到 Node.js `node:http` 服务器收包、解码、分发、回包的全链路：

```mermaid
sequenceDiagram
  participant C as "客户端 (浏览器 / fetch)"
  participant OS as "操作系统网络端口 (127.0.0.1:PORT)"
  participant N as "Node.js node:http 服务端"

  C->>OS: "1. 发送 HTTP 请求行 + 请求头 + 请求体字节流"
  OS->>N: "2. 回调 (req, res) 触发，req 已解析好 method/url/headers"
  Note over N: "3. 边收边计字节数：for await 读取 req 流 -> Buffer.concat"
  Note over N: "4. 路由匹配 (pathname + method) 与 JSON 校验"
  N->>OS: "5. res.writeHead(status, headers) + res.end(json)"
  OS->>C: "6. 返回 HTTP 状态行 + 响应头 + 响应体"
```

---

### 3.2 HTTP 方法语义、状态码家族与“幂等性”真相

看懂报文外壳后，前后端工程师每天打交道最多的就是两张“通用密码表”：**请求方法（想干什么）**和**状态码（办成了没有）**。

> **新术语解释**：
> - **HTTP 请求方法（HTTP Method）与安全方法（Safe Method）**：写在请求行最开头的全大写英文动词，规定这次请求要对目标资源执行什么动作。凡是承诺**只读不修改服务器数据**的方法（最典型是 `GET`）称作**安全方法**。
> - **HTTP 幂等性（HTTP Idempotency）**：在 `L14` 我们见过“清理函数跑 1 次和跑 2 次效果一样”的幂等直觉；放到 HTTP 协议层，幂等性特指：**在没有其他人同时改动的前提下，同一个网络请求发 1 次和重复发 10 次，服务端资源留下的最终状态完全一致**。

| HTTP 方法 | 核心意图 | 是否安全（只读） | 是否幂等 | 书签 API 典型例子 |
| :---: | :--- | :---: | :---: | :--- |
| **`GET`** | 读取/查询资源（通常不带请求体） | ✅ 是 | ✅ 是 | `GET /api/bookmarks`（查列表）、`GET /api/bookmarks/bm_1`（查单条） |
| **`POST`** | 新建一条资源或触发非幂等动作 | ❌ 否 | ❌ **否** | `POST /api/bookmarks`（发 2 次会创建 `bm_1` 和 `bm_2` 两条记录） |
| **`PUT`** | 按指定 ID **全量替换**整条资源 | ❌ 否 | ✅ 是 | `PUT /api/bookmarks/bm_1`（用同一份新内容覆盖 1 次和覆盖 10 次，最终字段完全一样） |
| **`PATCH`** | 对资源做**局部增量修改** | ❌ 否 | ⚠️ 视实现 | `PATCH /api/bookmarks/bm_1`（直接设 `title="新标题"` 幂等；若写 `views + 1` 则不幂等） |
| **`DELETE`** | 删除指定 ID 的资源 | ❌ 否 | ✅ 是 | `DELETE /api/bookmarks/bm_1`（删 1 次或连删 2 次，最终数据库里都没有 `bm_1`） |

> **生活化类比（电梯上楼按钮 vs 投币自动售货机）**：
> - **幂等（如 `PUT`、`DELETE`）就像电梯门口的“↑”按钮**：你着急按 1 下和连按 10 下，最终结果都是“电梯被叫到这一层”。就算第 2 次按时按钮灯早就亮了（响应提示不同），电梯最终状态毫无二致！
> - **非幂等（如 `POST`）就像投币自动售货机**：每投 1 枚硬币就多掉出 1 瓶饮料，网络超时你不小心连投 2 次，就会扣两份钱、掉两瓶水（建出两条重复数据）。

> **类比边界提醒（新手头号误区！）**：
> **千万不要把“幂等”误解成“每次返回的 HTTP 状态码必须一模一样”！** 例如 `DELETE /api/bookmarks/bm_1`，第 1 次删除成功返回 `204 No Content`，第 2 次再删同一条因为已经不在了而返回 `404 Not Found`——状态码确实变了，但**服务器上的最终数据状态完全相同（`bm_1` 都不存在）**，所以 `DELETE` 依然是标准的幂等操作！此外，幂等是协议约定而非自动魔法，如果开发者把 `DELETE` 写成了“删除最后一条记录”，就会亲手破坏幂等性。

再看 **HTTP 状态码家族（Status Code）**——3 位数字的第一位就决定了大类，就像医院分诊台：

| 状态码分段 | 家族含义 | 后端开发最常用的核心状态码与人话解读 |
| :---: | :--- | :--- |
| **`2xx`** | **办成了（Success）** | `200 OK`（常规成功，带返回体）、`201 Created`（`POST` 新建资源成功，常配 `Location` 响应头告知新资源地址）、`204 No Content`（操作成功但刻意不返回正文，常用于 `DELETE`） |
| **`3xx`** | **请去别处找（Redirection）** | `301`/`302`（网址永久/临时跳转）、`304 Not Modified`（资源未变，直接用本地缓存） |
| **`4xx`** | **调用方的问题（Client Error）** | `400 Bad Request`（JSON 语法坏了或字段校验没过）、`401 Unauthorized`（没登录或身份令牌过期，详见 `L23`）、`403 Forbidden`（已登录但没权限，详见 `L27`）、`404 Not Found`（路径或资源 ID 找不到）、`405 Method Not Allowed`（路径对了但动词不对，如对只读 `/health` 发 `PUT`，应附带 `Allow` 响应头告知允许哪些方法）、`413 Content Too Large`（请求体超体积上限）、`415 Unsupported Media Type`（期望 `application/json` 却发了 `text/plain`） |
| **`5xx`** | **服务器自己崩了（Server Error）** | `500 Internal Server Error`（未预期的服务端代码/数据库内部故障）、`503 Service Unavailable`（服务过载或维护中暂不可用） |

---

### 3.3 Node.js `node:http` 与 Stream（流）/ `Buffer` 的底层真相

现在来到弱基础学员写原生 Node.js 后端时**最反直觉的一道坎**：很多同学写好 `createServer((req, res) => { ... })` 后，顺手就敲出 `console.log(req.body)`，结果 TypeScript 立刻报错：`IncomingMessage` 上根本没有 `body` 属性！

**为什么 Node.js 不直接把 `req.body` 做好给你呢？**

> **新术语解释**：
> - **`node:http` 核心对象**：Node.js 内置的网络服务器模块。调用 `createServer((req, res) => ...)` 创建服务器时，每来一个请求，Node.js 都会传给你两个对象：代表**收到的请求**的 `IncomingMessage`（习惯简称 `req`），以及用来**寄出响应**的 `ServerResponse`（习惯简称 `res`）；通过 `res.writeHead(状态码, 响应头)` 写面单，通过 `res.end(内容)` 封箱寄出；通过 `server.listen(端口, 主机)` 开始值班，通过 `server.address()`（返回 `AddressInfo` 对象或字符串）读实际分配的端口，通过 `server.close()` 停止收单。
> - **流（Stream / `Readable`）与异步迭代（`for await...of`）**：想象一下，如果客户端上传的是一个 1GB 的视频，或者慢速手机网络正在传一段 50KB 的 JSON，操作系统底层不会等整整 1GB 全部落进服务器内存才通知 Node.js，而是把数据切成一个个小数据包，像**自来水管里的水流**一样源源不断地流进来。在 Node.js 里，`req` 正是一个**可读流（`Readable` Stream，来自内置模块 `node:stream`）**，并且实现了 **`AsyncIterable`（异步可迭代接口）**——所以我们可以用现代的 **`for await (const chunk of req)`** 优雅地等待每一小块数据陆续到达，而不必写老式回调地狱。
> - **字节缓冲区（`Buffer` / `Uint8Array`）与 UTF-8 替换字符（`U+FFFD`）**：网线里流淌的从来不是“汉字”或“JS 对象”，而是原始的 `0` 和 `1` 组成的**二进制字节（Byte）**。`Buffer` 是 Node.js 专门存放原始二进制字节块的容器（底层继承自 JS 标准二进制数组 **`Uint8Array`**），`buf.byteLength` 读取它占多少字节，`.toString("hex")` 可用 **十六进制（Hex，用 `0-9` 和 `a-f` 两位紧凑表示 1 个字节）** 打印出原始字节长相。在 UTF-8 编码里，**1 个英文字母占 1 字节，而 1 个常用汉字占 3 字节**（例如汉字 `"书"` 由 `e4 b9 a6` 三个字节组成）。如果网络分包恰好把 `"书"` 的第 1 字节 `e4` 放进切片 1、后 2 字节 `b9 a6` 放进切片 2，你每收到一块就急着调 `chunk.toString("utf8")`，解码器面对残缺字节只能吐出乱码占位符 **UTF-8 替换字符（`U+FFFD`）**！
> - **拒绝服务攻击（DoS）、内存溢出（OOM）与请求体限流（Body Size Limit）**：恶意攻击者故意发海量或超大垃圾请求把服务拖垮叫 **DoS（Denial of Service）**；服务器内存（RAM）被吃光导致进程当场闪退叫 **OOM（Out of Memory）**。如果读取 `req` 流时不设字节上限（比如 `MAX_BODY_BYTES`），攻击者发一个 1GB 假请求体就能瞬间把你的后端干趴！

> **生活化类比（多辆货车运 3 块拼图 + 仓库限重地磅）**：
> 把一个 3 字节的汉字想象成**由 3 块拼图拼成的图案**，网络分包就像把拼图分装在两辆货车（`chunk 1` 装 1 块、`chunk 2` 装 2 块）里送到仓库：
> - **错误做法**：1 号车刚卸货就硬猜这是什么字 → 只看到 1/3 块残图，认成乱码！
> - **正确做法**：仓库门口先装一台**地磅（`totalBytes > maxBytes`）**，每来一车就累加重量，超重当场拒收返回 `413`；全部货车安全进库后，用 **`Buffer.concat(chunks)`** 把所有字节拼成一整块，最后统一执行一次 **`.toString("utf8")`** 完整解码！

> **类比边界提醒**：
> 这种“带上限的 `Buffer.concat` 全量收集”专门适用于几十 KB 到几 MB 的 **JSON API 文本请求**；如果以后业务要支持用户上传 2GB 大视频，则不能全攒进内存，而应直接用流管道把每个 `chunk` 边收边转发写入磁盘或**对象存储**（如 AWS S3 / 阿里云 OSS 这类专门存放海量图片与视频大文件的云端存储服务）。

```mermaid
flowchart LR
  S["req 可读流<br/>(chunk 1, chunk 2...)"] --> G{"地磅检查<br/>totalBytes &gt; maxBytes?"}
  G -- "是 (超限熔断)" --> E413["立即抛出 PayloadTooLargeError<br/>返回 413 + Connection: close"]
  G -- "否 (安全入库)" --> B["暂存至 chunks: Buffer[]"]
  B --> C["全部到达后 Buffer.concat(chunks)<br/>统一 .toString('utf8') 解码"]
  C --> J["JSON.parse() 解析<br/>失败捕获 SyntaxError -> 400"]
```

---

## 4. 最小化独立 Demo 演练

> 为了剥离数据库与复杂业务干扰，我们拆出 2 个零外部依赖、100% 确定性的独立 Demo：Demo 1 用约 60 行核心逻辑手写迷你服务器，Demo 2 专门放大并击穿 Stream 分片乱码与 413 限流防线。两个 Demo 都在同进程绑定 `127.0.0.1` 临时端口 `0`，跑完自动关闭端口，绝不冲突、绝不挂死终端。

### 4.1 Demo 1：原生 `node:http` 迷你服务器、路由与幂等性实测

- **所在目录**：`demos/L19-D01-raw-http-mini-server/`
- **本 Demo 只讲透一件事**：不用任何框架，用约 60 行原生 `node:http` 核心路由代码实测完整 HTTP 状态码（`200`/`201`/`204`/`400`/`404`/`405`）以及 `POST`（非幂等）vs `DELETE`（幂等）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run typecheck
pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

#### 第 2 步：逐段拆解代码（零跳步）
完整源码位于 `demos/L19-D01-raw-http-mini-server/src/index.ts`（全文件共 116 行），我们按“底层收发工具 → 核心路由器 → 驱动测试”三段逐行看透：

**第 1 段（第 1–22 行）：类型契约、统一 JSON 发送器与流式 JSON 读取器**

```ts
// demos/L19-D01-raw-http-mini-server/src/index.ts（第 1–22 行）
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

interface NoteItem {
  readonly id: number;
  readonly title: string;
}

const notes: NoteItem[] = [];
let nextId = 1;

function sendJson(res: ServerResponse, status: number, payload: unknown, extra?: Record<string, string>): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extra });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
```

- **第 11–14 行**：把 `res.writeHead` 与 `res.end` 封装成 `sendJson`，强制每次响应都附带 `"Content-Type": "application/json; charset=utf-8"`，确保中文绝不会乱码，并允许通过 `extra` 追加如 `Allow` 这样的扩展响应头。
- **第 16–22 行**：用 `for await (const chunk of req)` 把请求流里的原始二进制块收进 `Buffer[]`，拼齐转 UTF-8 后再交给 `JSON.parse()`，并且把结果显式收口为安全的 `unknown`（遵循 `L05`/`L10` 纪律，严禁 `any` 裸奔）。注：为了保持 Demo 1 聚焦路由，字节体积限流防线将在 Demo 2 专题拆解。

**第 2 段（第 24–69 行）：约 46 行核心原生路由器 `handleRequest`**

```ts
// demos/L19-D01-raw-http-mini-server/src/index.ts（第 24–69 行）
// 约 60 行核心原生 node:http 路由与 JSON 处理器
async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const method = req.method ?? "GET";

  if (url.pathname === "/health") {
    if (method !== "GET") {
      sendJson(res, 405, { error: "仅允许 GET 方法" }, { Allow: "GET" });
      return;
    }
    sendJson(res, 200, { status: "ok", server: "raw-node-http" });
    return;
  }

  if (url.pathname === "/notes") {
    if (method === "GET") return sendJson(res, 200, { total: notes.length, items: notes });
    if (method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (typeof body !== "object" || body === null || !("title" in body) || typeof body.title !== "string" || body.title.trim() === "") {
          return sendJson(res, 400, { error: "字段 title 必须为非空字符串" });
        }
        const created: NoteItem = { id: nextId++, title: body.title.trim() };
        notes.push(created);
        return sendJson(res, 201, created);
      } catch (error) {
        if (error instanceof SyntaxError) return sendJson(res, 400, { error: "请求体不是合法的 JSON 格式" });
        throw error;
      }
    }
    return sendJson(res, 405, { error: "仅允许 GET 或 POST 方法" }, { Allow: "GET, POST" });
  }

  if (url.pathname.startsWith("/notes/")) {
    const rawId = url.pathname.slice("/notes/".length);
    if (method !== "DELETE") return sendJson(res, 405, { error: "仅允许 DELETE 方法" }, { Allow: "DELETE" });
    if (!/^[1-9]\d*$/.test(rawId)) return sendJson(res, 400, { error: "便签 id 必须为正整数" });
    const idx = notes.findIndex((item) => item.id === Number(rawId));
    if (idx === -1) return sendJson(res, 404, { error: `未找到 id=${rawId} 的便签` });
    notes.splice(idx, 1);
    res.writeHead(204).end();
    return;
  }

  sendJson(res, 404, { error: `路径 ${url.pathname} 不存在` });
}
```

- **第 26 行**：因为 `req.url` 只包含路径和查询参数（如 `"/notes?limit=10"`），不包含域名，所以 `new URL(req.url ?? "/", "http://127.0.0.1")` 需要第二个基础地址参数帮它补全成合法 URL 对象，随后就能干净读取 `url.pathname`。
- **第 49–50 行**：当客户端传入 `{broken-json` 这种残缺字符串时，`JSON.parse` 会抛出 JS 内置的 **`SyntaxError`（语法错误异常对象）**。我们在 `catch` 中用 `error instanceof SyntaxError` 精准识别并回复 `400 Bad Request`，而把其他非预期的系统错误继续 `throw` 给外层兜底处理，绝不糊里糊涂吞错。
- **第 64 行**：`204 No Content` 代表“删除成功且没有正文”，所以直接 `res.writeHead(204).end()`，不传任何 JSON 字符串。

**第 3 段（第 71–116 行）：外层异常兜底、绑定临时端口 `0`、4 组真实 `fetch` 实测与优雅关闭**

```ts
// demos/L19-D01-raw-http-mini-server/src/index.ts（第 71–116 行）
const server: Server = createServer((req, res) => {
  void handleRequest(req, res).catch((error: unknown) => {
    const code = error instanceof Error && "code" in error ? ` [${String(error.code)}]` : "";
    const detail = error instanceof Error ? `${error.name}${code}: ${error.message}` : String(error);
    console.error(`[服务器未捕获异常] ${detail}`);
    process.exitCode = 1;
    if (!res.headersSent) sendJson(res, 500, { error: "服务器内部错误" });
  });
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (address === null || typeof address === "string") throw new Error("无法获取本地监听端口");
const baseUrl = `http://127.0.0.1:${address.port}`;

try {
  console.log("=== 实验 1：GET /health 与 GET /notes 观察状态码与 Content-Type ===");
  const r1 = await fetch(`${baseUrl}/health`);
  console.log(`GET /health -> status=${r1.status}, content-type=${r1.headers.get("content-type")}, body=${await r1.text()}`);
  const r2 = await fetch(`${baseUrl}/notes`);
  console.log(`GET /notes  -> status=${r2.status}, body=${await r2.text()}`);

  console.log("\n=== 实验 2：POST /notes 连发 2 次相同请求（非幂等：每次都新建一条） ===");
  const postOpts = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "看懂 HTTP 报文" }) };
  const p1 = await fetch(`${baseUrl}/notes`, postOpts);
  const p2 = await fetch(`${baseUrl}/notes`, postOpts);
  console.log(`第 1 次 POST -> status=${p1.status}, body=${await p1.text()}`);
  console.log(`第 2 次 POST -> status=${p2.status}, body=${await p2.text()}`);

  console.log("\n=== 实验 3：DELETE /notes/1 连发 2 次（幂等：资源最终状态一致） ===");
  const d1 = await fetch(`${baseUrl}/notes/1`, { method: "DELETE" });
  const d2 = await fetch(`${baseUrl}/notes/1`, { method: "DELETE" });
  console.log(`第 1 次 DELETE -> status=${d1.status} (无响应体)`);
  console.log(`第 2 次 DELETE -> status=${d2.status}, body=${await d2.text()}`);
  console.log(`两次 DELETE 后列表 -> ${await (await fetch(`${baseUrl}/notes`)).text()}`);

  console.log("\n=== 实验 4：坏 JSON 报 400、错误方法报 405、未知路径报 404 ===");
  const bad = await fetch(`${baseUrl}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{broken-json" });
  const wrong = await fetch(`${baseUrl}/health`, { method: "PUT" });
  const miss = await fetch(`${baseUrl}/unknown`);
  console.log(`POST 坏 JSON -> status=${bad.status}, body=${await bad.text()}`);
  console.log(`PUT /health  -> status=${wrong.status}, allow=${wrong.headers.get("allow")}, body=${await wrong.text()}`);
  console.log(`GET /unknown -> status=${miss.status}, body=${await miss.text()}`);
} finally {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}
```

- **第 77 行 `if (!res.headersSent)`**：**`res.headersSent`** 是 Node.js `ServerResponse` 自带的布尔属性，记录“响应头是否已经发给客户端了”。在兜底 `catch` 里必须先判断它为 `false` 才能补发 `500`，防止二次写头引发连锁崩溃！
- **第 86–116 行 `try { ... } finally { ... }`**：`finally` 是 `try` 语句的**必达收尾块**——不管 `try` 里的测试是全部跑通还是中途报错，最后**一定**会执行 `server.close(...)` 释放端口，确保 Node.js 进程干干净净退出、绝不卡死终端。

#### 第 3 步：动手改错实验（Break-It Lab）

> **新术语解释**：**`ERR_HTTP_HEADERS_SENT`** —— Node.js 在响应头已经寄给客户端之后，若代码又试图调用 `res.writeHead()` 或 `res.setHeader()` 二次改写响应头时抛出的经典运行时异常码。

**实验 A（编译期护栏：删掉 `req.url ?? "/"` 兜底）**
1. 打开 `demos/L19-D01-raw-http-mini-server/src/index.ts`，找到第 `26` 行：`const url = new URL(req.url ?? "/", "http://127.0.0.1");`。
2. 临时删掉 `?? "/"`，改为 `const url = new URL(req.url, "http://127.0.0.1");`。
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(26,23): error TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string | { toString: () => string; }'.
     Type 'undefined' is not assignable to type 'string | { toString: () => string; }'.
   ```
5. **人话翻译与启示**：Node.js 类型定义把 `req.url` 标为 `string | undefined`，严格模式强制我们在网络入口处先做空值兜底，把隐患消灭在编译期。
6. **还原代码**：改回 `req.url ?? "/"`，再跑 `typecheck` 确认恢复全绿。

**实验 B（运行期陷阱：漏写 `return;` 亲眼撞上 `ERR_HTTP_HEADERS_SENT`）**
1. 打开 `demos/L19-D01-raw-http-mini-server/src/index.ts`，找到第 `35` 行 `/health` 分支的 `return;`。
2. 临时把它注释掉（`// return;`）。
3. 运行 Demo：
   ```powershell
   pnpm --filter @ts-expert/demo-l19-d01-raw-http-mini-server run start
   ```
4. **你会看到的真实报错关键词**：
   ```text
   [服务器未捕获异常] Error [ERR_HTTP_HEADERS_SENT]: Cannot write headers after they are sent to the client
   ```
   并且终端最后以 `Exit status 1` 非零退出码报错！
5. **人话翻译与启示**：`res.end()` 只是“封箱发货”，**绝不会结束当前函数**。漏写 `return;` 后，程序继续向下冲到第 68 行 `sendJson(res, 404, ...)`，试图给已经寄走的包裹重写面单，当场炸出 `ERR_HTTP_HEADERS_SENT`！
6. **还原代码**：取消第 `35` 行注释，重新运行 `start` 确认恢复退出码 `0`。

---

### 4.2 Demo 2：HTTP 请求流（Stream）、`Buffer` 防乱码与 `413` 体积上限

- **所在目录**：`demos/L19-D02-http-stream-buffer-and-limits/`
- **本 Demo 只讲透一件事**：100% 确定性对比“逐块 `.toString("utf8")` 切碎 3 字节中文产生乱码” vs “`Buffer.concat` 整包安全解码”，并在真实本地 `node:http` 服务中验证 `MAX_BODY_BYTES` 限流拦下 `413 Content Too Large`。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run typecheck
pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run start
```

**预期输出（你的终端应看到完全一致的结果）：**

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

#### 第 2 步：逐段拆解代码（零跳步）
完整源码位于 `demos/L19-D02-http-stream-buffer-and-limits/src/index.ts`（全文件共 111 行），分两段完整查看：

**第 1 段（第 1–57 行）：错误逐块解码 vs 安全流收集 + 跨分片中文乱码实测**

```ts
// demos/L19-D02-http-stream-buffer-and-limits/src/index.ts（第 1–57 行）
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
```

- **第 41 行 `Buffer.concat(chunks, totalBytes)`**：把已经累加好的 `totalBytes` 一并传给 `Buffer.concat`，Node.js 就能直接按精确大小一次性分配内存，省去内部再次遍历数组求和的额外开销；此外，当第 35 行在 `for await` 循环体内抛出 `PayloadTooLargeError` 时，JavaScript 会自动退出该异步迭代器并中止继续拉取后续流切片。
- **第 49–50 行 `.subarray(start, end)` 与第 56 行 `.includes()`**：`.subarray()` 是 `Buffer` / `Uint8Array` 的零拷贝切片方法（含头不含尾），我们故意在汉字 `"书"`（`e4 b9 a6`）的第 1 字节后切开，再用 `Readable.from([slice1, slice2])` 把这两片包装成与 `req` 同款的异步可读流——这样 100% 复现网络分包，绝不受本机网卡自动合并小包的偶然因素影响！第 56 行的 `.includes(...)` 是字符串与数组都内置的“包含判断方法”（返回 `true`/`false`），这里用来检测解码结果中是否出现了乱码字符 `U+FFFD`。
- **为什么实验 1 里 1 个汉字坏成了 3 个替换符 `U+FFFD`？**：因为切片 1 的孤立字节 `e4` 解码失败产出 1 个 `U+FFFD`，切片 2 开头的孤立续字节 `b9` 和 `a6` 又各自解码失败产出 2 个 `U+FFFD`；只有后面的 `"签"`（`e7 ad be`）3 字节完整幸存！

**第 2 段（第 59–111 行）：真实 `node:http` 流式读取与 `413` 限流防线**

```ts
// demos/L19-D02-http-stream-buffer-and-limits/src/index.ts（第 59–111 行）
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
```

- **第 71 行 `Connection: "close"`**：HTTP/1.1 默认开启 **`Keep-Alive`（长连接复用）**机制——客户端和服务端办完一单后不会马上挂断电话，而是复用同一根 TCP 管道继续发下一单以省去重连耗时。但当我们因请求体超限（`413`）提前跳出读取循环而**不再继续消费剩余恶意字节**时，必须在响应头加上 `Connection: close`，通知对端发完这条错误回执就立刻挂断连接，防止未读完的残余垃圾字节污染同一连接上的下一个正常请求。
- **第 102 行 `"A".repeat(260)`**：`String.prototype.repeat(n)` 把字符串重复拼接 `n` 次，快速构造 272 字节的超限测试负载；而第 100 行 **`Buffer.byteLength(str, "utf8")`** 用于精准计算字符串按 UTF-8 编码后真正占多少字节（记住：中文字符的 `str.length` 是字符个数，不是网络传输字节数！）。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 A（编译期护栏：把 `Buffer[]` 错写成 `string[]`）**
1. 打开 `demos/L19-D02-http-stream-buffer-and-limits/src/index.ts`，找到第 `28` 行：`const chunks: Buffer[] = [];`。
2. 临时改成 `const chunks: string[] = [];`。
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run typecheck
   ```
4. **你会看到的真实报错关键词**：
   ```text
   src/index.ts(37,17): error TS2345: Argument of type 'Buffer<ArrayBufferLike>' is not assignable to parameter of type 'string'.
   src/index.ts(41,25): error TS2345: Argument of type 'string[]' is not assignable to parameter of type 'readonly Uint8Array<ArrayBufferLike>[]'.
     Type 'string' is not assignable to type 'Uint8Array<ArrayBufferLike>'.
   ```
5. **人话翻译与启示**：TypeScript 类型系统清楚地知道 `Buffer` 是二进制字节数组（`Uint8Array`），而 `Buffer.concat` 只接受原始字节切片数组，从编译期防止你误把提前转碎的字符串混进拼接流程（注：报错里的 `<ArrayBufferLike>` 只是 `@types/node` 类型定义里表示“底层二进制内存块”的内部泛型细节，无需纠结，抓住“`string` 不能当 `Uint8Array` 字节块用”即可）。
6. **还原代码**：改回 `const chunks: Buffer[] = [];`，跑 `typecheck` 确认恢复全绿。

**实验 B（运行期安全防线：注释掉 `totalBytes > maxBytes` 限流闸门）**
1. 打开 `demos/L19-D02-http-stream-buffer-and-limits/src/index.ts`，把第 `34–36` 行 `if (totalBytes > maxBytes) { throw new PayloadTooLargeError(maxBytes); }` 临时注释掉。
2. 直接运行 Demo 观察运行期变化（注：此时如跑 `typecheck` 会额外报 `TS6133` 未使用参数 `maxBytes`）：
   ```powershell
   pnpm --filter @ts-expert/demo-l19-d02-http-stream-buffer-and-limits run start
   ```
3. **你会看到的真实行为变化**：
   ```text
   超限请求 (272 字节) -> status=200, body={"receivedBytes":272,"echo":{"title":"AAAA...（完整 260 个 A 全被吃进内存）"}}
   ```
4. **人话翻译与启示**：原生 `node:http` 不会自动帮你做任何请求体大小限制！没有这 3 行限流守卫，恶意客户端发来 500MB 请求就会把整台 Node.js 服务内存吃爆（OOM）。
5. **还原代码**：取消第 `34–36` 行注释，再运行 `typecheck` 和 `start` 确认恢复 `413` 拦截。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么写完这 60 行原生 `node:http`，你就能彻底理解“后端框架为什么存在”？

刚刚你亲手只写了 3 个极简接口（`/health`、`/notes`、`/notes/:id`），就已经写了将近 70 行充满 `if/else` 与字符串切片的样板代码。想象一下，如果一个真实企业项目有 **80 个接口**，继续裸写原生 `node:http` 会立刻遭遇 **5 大工程灾难**：

| 序号 | 裸写原生 `node:http` 的真实痛点 | 现代后端 Web 框架（如 `L20` 的 Fastify）怎么解决？ |
| :---: | :--- | :--- |
| **1** | **路由匹配与动态参数拆解脆弱**：手写 `.startsWith("/api/bookmarks/")` + `.slice()` + `decodeURIComponent()`，一旦遇到嵌套路径 `/users/:uid/bookmarks/:bid` 瞬间变成正则噩梦 | 内置高性能**基数树（`Radix Tree`，一种按网址公共路径前缀自动分叉的高速查表树结构）**路由器，声明式写 `/api/bookmarks/:id` 自动拆出强类型 `req.params.id` |
| **2** | **流读取、字节限流、JSON/文件解析到处复制粘贴**：漏写一处 `maxBytes` 或 `Content-Type` 检查就是安全漏洞 | 内置可配置的 `bodyLimit` 与内容解析器，全局生效、统一返回标准 `413`/`415`/`400` |
| **3** | **横切关注点（跨越所有业务接口的公共需求，如日志、鉴权）无处安放**：每个接口都要记录耗时日志、校验**登录 Token（用户登录后拿到的身份凭证字符串，类似游乐园腕带，详见 `L23`）**、统计错误率，裸写只能塞进每个 `if` 分支 | 提供清晰的**请求生命周期钩子（Hooks）与插件隔离机制**，一次注册自动覆盖整组路由 |
| **4** | **响应发送与异常收口极易漏 `return` 踩 `ERR_HTTP_HEADERS_SENT`** | 路由处理器直接 `return { status: "ok" }`，框架自动序列化 JSON、设好响应头并统一收口未捕获异常 |
| **5** | **接口文档与类型契约全靠人工手写、三天就过时** | 结合 Schema 自动校验入参出参，并一键生成 **OpenAPI / Swagger**（全球通用的标准接口契约说明书格式，以及能把它自动渲染成可在线点击调试网页的工具，详见 `L24`） |

> **新术语解释**：**后端 Web 框架（Backend Framework）与路由参数（Route Parameter）** —— 像 Fastify、NestJS 这样把路由匹配、请求流解析、生命周期钩子、统一错误处理打包成工程基础设施的工具库称作后端框架；URL 路径中代表动态编号的占位片段（如 `/api/bookmarks/:id` 里的 `:id`）称作路由参数。记住：**框架没有发明新的 HTTP 协议，它们底层依然是把 `node:http` 的 `(req, res)` 包装得更安全、更易维护！**

---

## 6. 实战项目集成（`projects/p3-bookmark-api-service/`）

从今天起，我们正式启航 **Phase 3 实战项目 P3：`书签与知识标签 REST API 服务`（`projects/p3-bookmark-api-service`）**！

在 `L19`，我们严格守住课程边界（**不提前塞入 Fastify、Prisma 或 JWT**），只干两件最扎实的地基工作：
1. 用 **Docker Compose** 准备好本地 **PostgreSQL 16** 数据库容器编排（供 `L21` Prisma 建表迁移直接连接，彻底告别每台电脑手动折腾数据库安装包）；
2. 用纯原生 `node:http` 搭建 P3 的初代书签 API 原型（分层拆分类型校验、流式解析、响应封装、路由服务与优雅停机入口），并配齐 6 条 Vitest 真实 HTTP 协议自动化测试。

### 先用大白话搞懂 Docker、容器与 Docker Compose

> **新术语解释**：
> - **Docker、镜像（Image）与容器（Container）**：把数据库（如 **PostgreSQL**——全球企业级关系型数据库主力）以及它依赖的整套精简 Linux 运行环境打包成一个只读的标准化“软件模板”，叫**镜像（Image）**（例如 `postgres:16-alpine`，其中 **Alpine** 是体积极小的轻量级 Linux 系统）；把这份镜像真正启动跑起来的独立隔离运行实例，叫**容器（Container）**。
> - **Docker Compose（`docker-compose.yml`）、端口映射（Port Mapping）、数据卷（Volume）与健康检查（Healthcheck）**：**YAML**（`.yml`）是一种靠缩进表达层级配置的易读文本格式；**Docker Compose** 让你把“启动哪个数据库镜像、把容器里的 `5432` 端口映射到本机哪个端口（端口映射）、把数据持久存到哪块硬盘目录防止删容器丢数据（数据卷 `Volume`）、每 5 秒用 **`pg_isready`**（PostgreSQL 官方内置的就绪探测命令）检查数据库是否真能接活（健康检查）”全部写进一份 `docker-compose.yml`，团队任何人只需敲一句 `docker compose up -d` 就能 10 秒拉起一模一样的数据库环境！
> - **生活化类比**：Docker 镜像就像一份标准化的**集装箱厨房图纸**，启动后的容器就是落地的独立集装箱厨房（自带灶台不污染你家客厅）；数据卷就像外接的**专属冷库**（哪怕拆掉重换集装箱，冷库里的食材依然完好无损）。
> - **类比边界提醒**：容器不是笨重的完整虚拟机，它与宿主机共享操作系统内核，因此启动只需 1–2 秒、内存占用极低；同时 `docker-compose.yml` 里的默认密码（如 `bookmark_dev_only`）**仅限本地个人开发使用**，生产环境必须通过密钥管理服务动态注入强密码。

### 本课新增文件清单（共 11 个文件）

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p3-bookmark-api-service/package.json` | 定义 `@ts-expert/p3-bookmark-api-service` 包与 `typecheck`/`test`/`start` 脚本（0 第三方框架依赖） |
| `新增` | `projects/p3-bookmark-api-service/tsconfig.json` | 继承根目录 `tsconfig.base.json` 全套严格类型检查 |
| `新增` | `projects/p3-bookmark-api-service/docker-compose.yml` | 本地 PostgreSQL 16 Alpine 容器编排（端口映射、数据卷与 `pg_isready` 健康探针） |
| `新增` | `projects/p3-bookmark-api-service/.env.example` | 本地开发环境变量模板（不含真实生产密钥） |
| `新增` | `projects/p3-bookmark-api-service/README.md` | 项目目录说明、Docker Compose 命令与初代接口契约表 |
| `新增` | `projects/p3-bookmark-api-service/src/types/bookmark.ts` | 只读 `BookmarkRecord` 类型与零 `as` 运行期校验守卫（含 `http:`/`https:` 协议白名单防 XSS 链接） |
| `新增` | `projects/p3-bookmark-api-service/src/http/body-parser.ts` | 带 64KB 字节上限与 `Content-Type` 核验的流式 JSON 读取器及 `HttpPayloadError` |
| `新增` | `projects/p3-bookmark-api-service/src/http/response.ts` | 统一 JSON、204 与标准化错误响应助手 |
| `新增` | `projects/p3-bookmark-api-service/src/server.ts` | `createBookmarkServer()` 工厂函数：每实例独立内存 `Map`，实现 5 条书签接口与 400/404/405/413/415/500 收口 |
| `新增` | `projects/p3-bookmark-api-service/src/index.ts` | 进程入口：校验 `PORT`/`HOST` 环境变量、处理 `EADDRINUSE` 与 `SIGINT`/`SIGTERM` 优雅停机 |
| `新增` | `projects/p3-bookmark-api-service/src/server.test.ts` | 6 条 Vitest 真实 HTTP 协议集成测试（自动临时端口 `0`，零端口冲突） |

### 关键实现步骤与代码解析

#### 步骤 1：本地 PostgreSQL 16 容器编排 (`docker-compose.yml`)
查看完整文件 `projects/p3-bookmark-api-service/docker-compose.yml`（全文件 28 行）：

```yaml
# projects/p3-bookmark-api-service/docker-compose.yml
# Phase 3 实战项目 P3：书签与知识标签 REST API 本地基础设施编排
# 仅用于本地开发与学习，严禁直接把默认弱密码照搬到生产环境！

services:
  postgres:
    image: postgres:16-alpine
    container_name: p3-bookmark-postgres
    restart: unless-stopped
    ports:
      - "${POSTGRES_PORT:-5432}:5432"
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-bookmark_dev}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-bookmark_dev_only}
      POSTGRES_DB: ${POSTGRES_DB:-bookmark_db}
    volumes:
      - p3_postgres_data:/var/lib/postgresql/data
    healthcheck:
      test:
        [
          "CMD-SHELL",
          "pg_isready -U ${POSTGRES_USER:-bookmark_dev} -d ${POSTGRES_DB:-bookmark_db}",
        ]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  p3_postgres_data:
```

- **`restart: unless-stopped`**：告诉 Docker“只要不是我手动停掉的，哪怕数据库容器意外崩溃或电脑重启，都自动帮我拉起来”。
- **`ports: "${POSTGRES_PORT:-5432}:5432"`**：冒号**左边是你的本机宿主机端口、右边是容器内部端口**。`${POSTGRES_PORT:-5432}` 是 Docker Compose 默认值语法：如果当前目录的 `.env` 配了 `POSTGRES_PORT` 就用你的端口（方便本机已有其他数据库占用 `5432` 时避让），没配则默认 `5432`。
- **`volumes: p3_postgres_data:/var/lib/postgresql/data`**：冒号**左边是宿主机托管的命名数据卷、右边是容器内部 PostgreSQL 存数据文件的目录**，保证执行 `docker compose down` 删容器后数据不会丢失。
- **`healthcheck`**：每 5 秒执行一次 `pg_isready` 探针检查，避免容器刚开机但数据库还在初始化时程序连上去报错。

#### 步骤 2：企业级流式 JSON 解析器 (`src/http/body-parser.ts`)
完整文件 `projects/p3-bookmark-api-service/src/http/body-parser.ts`（全文件 78 行）把 Demo 2 的安全防线真正落进项目模块，增加了 **`415 Unsupported Media Type`** 检查与 **`Error.cause` 错误链透传**（`L11` 纪律）：

```ts
// projects/p3-bookmark-api-service/src/http/body-parser.ts
import type { IncomingMessage } from "node:http";

export type HttpPayloadErrorCode =
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "INVALID_JSON";

export class HttpPayloadError extends Error {
  readonly statusCode: 400 | 413 | 415;
  readonly code: HttpPayloadErrorCode;

  constructor(
    statusCode: 400 | 413 | 415,
    code: HttpPayloadErrorCode,
    message: string,
    cause?: unknown,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "HttpPayloadError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

function isJsonContentType(headerValue: string | undefined): boolean {
  if (headerValue === undefined) {
    return false;
  }
  const mediaType = headerValue.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

export async function readJsonBody(
  req: IncomingMessage,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES,
): Promise<unknown> {
  if (!isJsonContentType(req.headers["content-type"])) {
    throw new HttpPayloadError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "请求头 Content-Type 必须为 application/json",
    );
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
    totalBytes += buf.byteLength;
    if (totalBytes > maxBytes) {
      throw new HttpPayloadError(
        413,
        "PAYLOAD_TOO_LARGE",
        `请求体体积超过上限 ${maxBytes} 字节`,
      );
    }
    chunks.push(buf);
  }

  const rawText = Buffer.concat(chunks, totalBytes).toString("utf8").trim();
  if (rawText.length === 0) {
    throw new HttpPayloadError(400, "INVALID_JSON", "请求体不能为空，请传入合法 JSON");
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch (error) {
    throw new HttpPayloadError(
      400,
      "INVALID_JSON",
      "请求体不是合法的 JSON 格式",
      error,
    );
  }
}
```

- **第 31 行 `headerValue.split(";")[0]?.trim().toLowerCase()`**：客户端常发送 `"application/json; charset=utf-8"` 甚至大写 `"Application/JSON"`。我们先按分号切出第一段媒体类型，再 `.trim()` 去空格、`.toLowerCase()` 转小写后精确比对 `"application/json"`（注意 Node.js 自动把所有 `req.headers` 的键名统一转为全小写，因此读取时写作 `req.headers["content-type"]`）。
- **第 25 行 `64 * 1024`**：即 **64 KB**（1 KB = 1024 字节），足够装下几百条书签配置，又能立刻拦截恶意大包。

#### 步骤 3：零 `as` 书签输入守卫与服务工厂 (`src/types/bookmark.ts` & `src/server.ts`)
在 `projects/p3-bookmark-api-service/src/types/bookmark.ts`（全文件 82 行，下为第 23–53 行核心校验片段）中，我们用 `in` 运算符收窄彻底避免 `as` 强转，并用 `new URL(rawUrl)` 的 `http:`/`https:` 白名单拦截 `javascript:alert(1)` 这类危险 XSS 书签链接：

```ts
// projects/p3-bookmark-api-service/src/types/bookmark.ts（第 23–53 行）
function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCreateBookmarkInput(
  raw: unknown,
): ValidationResult<CreateBookmarkInput> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "请求体必须是一个 JSON 对象" };
  }

  const rawTitle: unknown = "title" in raw ? raw.title : undefined;
  if (typeof rawTitle !== "string" || rawTitle.trim().length === 0) {
    return { ok: false, error: "字段 title 必须为非空字符串" };
  }
  const title = rawTitle.trim();
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `字段 title 长度不能超过 ${MAX_TITLE_LENGTH} 个字符` };
  }

  const rawUrl: unknown = "url" in raw ? raw.url : undefined;
  if (typeof rawUrl !== "string" || !isSafeHttpUrl(rawUrl.trim())) {
    return { ok: false, error: "字段 url 必须为合法的 http:// 或 https:// 网址" };
  }
  const url = rawUrl.trim();
```

再看 `projects/p3-bookmark-api-service/src/server.ts`（全文件 163 行），我们导出 **`createBookmarkServer(options)`** 工厂函数而非写死全局单例，保证每一条测试都能启动互不污染的独立书签实例。下面展示路径参数提取（第 24–37 行）与单条书签路由及异常收口（第 109–163 行，便于你稍后在自测题 5 中亲手扩展 `PATCH`）：

```ts
// projects/p3-bookmark-api-service/src/server.ts（第 24–37 行）
function extractBookmarkId(pathname: string): string | null {
  if (!pathname.startsWith(BOOKMARK_ITEM_PREFIX)) {
    return null;
  }
  const rawId = pathname.slice(BOOKMARK_ITEM_PREFIX.length);
  if (rawId.length === 0 || rawId.includes("/")) {
    return null;
  }
  try {
    return decodeURIComponent(rawId);
  } catch {
    return null;
  }
}
```

```ts
// projects/p3-bookmark-api-service/src/server.ts（第 109–163 行）
    const bookmarkId = extractBookmarkId(url.pathname);
    if (bookmarkId !== null) {
      if (method === "GET") {
        const found = bookmarks.get(bookmarkId);
        if (found === undefined) {
          sendError(res, 404, "BOOKMARK_NOT_FOUND", `未找到书签 ${bookmarkId}`);
          return;
        }
        sendJson(res, 200, found);
        return;
      }

      if (method === "DELETE") {
        const deleted = bookmarks.delete(bookmarkId);
        if (!deleted) {
          sendError(res, 404, "BOOKMARK_NOT_FOUND", `未找到书签 ${bookmarkId}`);
          return;
        }
        sendNoContent(res);
        return;
      }

      sendError(
        res,
        405,
        "METHOD_NOT_ALLOWED",
        "/api/bookmarks/:id 仅支持 GET 与 DELETE 方法",
        { Allow: "GET, DELETE" },
      );
      return;
    }

    sendError(res, 404, "ROUTE_NOT_FOUND", `未找到接口路径 ${url.pathname}`);
  }

  return createServer((req, res) => {
    void handleRequest(req, res).catch((error: unknown) => {
      if (error instanceof HttpPayloadError) {
        if (!res.headersSent) {
          const extraHeaders =
            error.statusCode === 413 || error.statusCode === 415
              ? { Connection: "close" }
              : undefined;
          sendError(res, error.statusCode, error.code, error.message, extraHeaders);
        }
        return;
      }

      console.error("[p3-bookmark-api-service] 未捕获异常:", error);
      if (!res.headersSent) {
        sendError(res, 500, "INTERNAL_SERVER_ERROR", "服务器内部错误");
      }
    });
  });
}
```

- **为什么第 149 行给 `413` 和 `415` 都加上了 `{ Connection: "close" }`？**：因为 `readJsonBody` 校验 `Content-Type` 不合法抛出 `415` 时，和超限抛出 `413` 一样，**都没有消费完客户端的 `req` 请求体流**；在 HTTP/1.1 Keep-Alive 复用连接下主动关闭当前连接，就能彻底避免未读完的字节残留污染后续请求。

#### 步骤 4：环境变量校验与防重入优雅停机 (`src/index.ts`)
完整查看进程入口 `projects/p3-bookmark-api-service/src/index.ts`（全文件 57 行）：

```ts
// projects/p3-bookmark-api-service/src/index.ts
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
```

> **新术语解释**：
> - **`process.env`（Node.js 服务端环境变量对象）**：对比我们在 `L18` 学过的前端 `import.meta.env`（只放带 `VITE_` 前缀的公开配置），**`process.env`** 是 Node.js 在服务器端直接读取操作系统环境变量的全局对象——它只留在后端服务器内存里，永远不会被打包发给浏览器，因此后续数据库密码、JWT 密钥都将安全地通过它注入。
> - **事件订阅 `.on()`（`EventEmitter` 模式）**：在 Node.js 里，`server` 与 `process` 都支持 **`.on("事件名", 回调函数)`**——你可以直接把它理解成 `L14` 浏览器里的 `window.addEventListener(...)`，用来监听服务器报错（`"error"`）或系统退出信号（`"SIGINT"`/`"SIGTERM"`）。
> - **进程信号（Process Signal：`SIGINT` / `SIGTERM`）、优雅停机（Graceful Shutdown）与 `server.closeIdleConnections()`**：你在终端按 `Ctrl+C` 时，操作系统发给进程 `SIGINT`（中断信号）；Docker 或云平台停机前先发 `SIGTERM`（终止信号）。上面第 37–54 行特意做了两道企业级保护：① `isShuttingDown` 防止连按两次 `Ctrl+C` 重复调用 `server.close()` 报“服务器未运行”；② 调用 **`server.closeIdleConnections()`** 立刻挂断空闲的 HTTP/1.1 Keep-Alive 长连接，同时耐心等正在处理中的请求发完响应再安全退出！
> - **`NodeJS.ErrnoException` 与 `NodeJS.Signals`**：`@types/node` 提供的内置系统异常类型（带 `.code` 字符串，如 `EADDRINUSE` 端口已被占用、`ECONNREFUSED` 目标端口拒绝连接）与进程信号名联合类型。
> - **URL 百分号解码（`decodeURIComponent`）与 `URIError`**：在 `src/server.ts` 中提取 `/api/bookmarks/:id` 参数时，我们用 `try { return decodeURIComponent(rawId); } catch { return null; }` 还原网址里的中文或特殊字符编码；如果客户端传入残缺的百分号编码（如 `%E0%A4%A`），JavaScript 会抛出内置的 **`URIError`（网址编解码异常类）**，被我们的 `catch` 温柔转为 `404` 而不是炸毁服务！

### 项目级验收命令与实测结果

在仓库根目录依次执行：

```powershell
# 1. TypeScript 严格模式静态检查
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 2. 运行 6 条 Vitest 真实 HTTP 协议自动化集成测试
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

**实测验收输出摘要**：

```text
 ✓ src/server.test.ts (6 tests) 64ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
```

如果你想亲手体验真实常驻服务器并用终端发请求，可以在终端 1 启动服务：

```powershell
pnpm --filter @ts-expert/p3-bookmark-api-service run start
```

然后在**另一个** PowerShell 终端里用 Windows 内置的 **`Invoke-RestMethod`**（或跨平台工具 **`curl.exe`**）测试接口，测完回到终端 1 按 `Ctrl+C` 观察优雅停机日志：

```powershell
Invoke-RestMethod http://127.0.0.1:3000/health
```

如果本机已启动 Docker Desktop，可在 `projects/p3-bookmark-api-service` 目录提前预热本地数据库容器（将在 `L21` 正式连接建表）：

```powershell
cd projects/p3-bookmark-api-service
docker compose up -d
docker compose ps
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：报错 `Error [ERR_HTTP_HEADERS_SENT]: Cannot write headers after they are sent to the client`
- **根因解析**：你在前面某个分支已经调用了 `res.writeHead(...)` + `res.end(...)`（把响应头和响应体发给客户端了），但**忘了写 `return;`** 退出函数，导致后面的代码（例如末尾的 `404` 分支或 `catch` 里的 `500` 分支）再次尝试写入响应头。
- **一步步修复法**：
  1. 检查所有调用 `sendJson(...)`、`sendError(...)` 或 `res.end()` 的 `if` 分支，确认紧跟 `return;`（或使用 `return sendJson(...)`）；
  2. 在最外层异常兜底 `catch` 块里，写入 `500` 响应前务必加上守卫 `if (!res.headersSent)`。

### Q2：启动服务器时报错 `Error: listen EADDRINUSE: address already in use 127.0.0.1:3000`
- **根因解析**：`EADDRINUSE`（Address Already In Use）表示你本机的 `3000` 端口正被另一个未关闭的程序（通常是你刚才在另一个终端窗口启动的旧服务器）占着。
- **一步步修复法**：
  1. 找到之前开着服务的旧终端窗口，按 `Ctrl+C` 正常退出；
  2. 或者临时换一个空闲端口启动（在 PowerShell 中先设置环境变量再运行：`$env:PORT="3001"; pnpm --filter @ts-expert/p3-bookmark-api-service run start`）；
  3. 在编写自动化单元测试时，始终传入端口 `0`（`server.listen(0, "127.0.0.1")`），让操作系统自动分配空闲端口，永不撞车。

### Q3：客户端调用 `fetch("http://127.0.0.1:3000/health")` 报错 `TypeError: fetch failed`（原因 `ECONNREFUSED`）
- **根因解析**：`ECONNREFUSED`（Connection Refused，连接被拒绝）说明 `127.0.0.1:3000` 这个窗口此刻**根本没有服务器在值班**——要么你还没运行 `start` 启动服务、要么你在发请求前就按 `Ctrl+C` 关掉了服务，要么端口写错了（比如服务跑在 `3001`，你请求了 `3000`）。
- **一步步修复法**：
  1. 确认服务器终端仍处于运行状态（终端光标停住不返回命令行提示符是正常的值班状态，不是死机！）；
  2. 核对服务器启动日志里打印的精确主机与端口（如 `http://127.0.0.1:3000`），与请求地址逐字对齐。

### Q4：发了 `POST /api/bookmarks` 却收到 `415 UNSUPPORTED_MEDIA_TYPE` 或 `400 INVALID_JSON`
- **根因解析**：① 发起请求时忘记设置请求头 `Content-Type: application/json`，被我们的协议门卫挡在 `415`；② 手敲 JSON 字符串时漏了双引号、用了单引号或末尾多敲了一个逗号（JSON 标准严格禁止单引号和尾随逗号），触发 `JSON.parse` 抛出 `SyntaxError` 被收口为 `400`。
- **一步步修复法**：
  1. 在 `fetch` 的 `headers` 中明确传入 `{ "Content-Type": "application/json" }`；
  2. 始终使用 `JSON.stringify({ ... })` 生成请求体，避免肉眼手拼 JSON 字符串出错。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请为以下 4 个书签 API 场景分别选出最恰当的 **HTTP 方法**、**成功状态码**，并判断该操作是否符合 **HTTP 幂等性**：
1. 查询当前所有书签列表；
2. 用户填写标题与网址后，新建一条书签；
3. 根据书签 ID `bm_7` 彻底删除该书签；
4. 用完整的书签新对象全量覆盖替换 `bm_7` 的全部字段。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. `GET /api/bookmarks` → `200 OK` → **幂等**（且是只读安全方法）；
  2. `POST /api/bookmarks` → `201 Created`（推荐附 `Location` 响应头）→ **非幂等**（重发会产生新 ID 的重复书签）；
  3. `DELETE /api/bookmarks/bm_7` → `204 No Content`（若再次删除已不存在的 `bm_7` 返回 `404`）→ **幂等**（删除 1 次或 N 次后，`bm_7` 最终都不存在）；
  4. `PUT /api/bookmarks/bm_7` → `200 OK` → **幂等**（用同一份完整数据覆盖 1 次还是 10 次，资源最终字段完全一致）。
- **原理解析**：判断幂等性永远盯住**“重复发请求后，服务器上的资源最终状态有没有额外叠加变化”**，而不是盯住响应状态码或时间戳是否每次一模一样。

</details>

**题 2**：为什么在 Node.js `node:http` 中读取客户端发来的 UTF-8 中文 JSON 请求体时，既不能每收到一个 `chunk` 就执行 `text += chunk.toString("utf8")`，也不能无限制地把所有 `chunk` 放进数组？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **防多字节字符截断乱码**：UTF-8 中 1 个常用汉字占 3 个字节，底层 TCP 网络分包可能恰好把 1 个汉字切在相邻两个 `chunk` 边缘；逐块 `.toString("utf8")` 会把残缺字节解码成 `U+FFFD` 乱码占位符，破坏原始文本甚至让 JSON 解析出错。正确做法是先用 `Buffer[]` 收集原始字节，全部到达后一次性 `Buffer.concat(chunks).toString("utf8")`。
  2. **防内存溢出（OOM / DoS）**：原生 `node:http` 默认没有请求体大小限制；如果不累加 `totalBytes += buf.byteLength` 并与 `maxBytes` 比较，恶意客户端只要发送几百 MB 的超长垃圾流就会迅速撑爆服务器内存导致进程崩溃。超限时必须立刻中止收集并返回 `413 Content Too Large`（配 `Connection: close`）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段原生 `node:http` 处理器里藏着 **4 处生产级隐患或 Bug**，请先不运行，逐一指认并写出修复方案：

```ts
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/ping") {
    res.writeHead(200);
    res.end("pong");
  }
  if (url.pathname === "/items" && req.method === "POST") {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk.toString("utf8");
    }
    const data = JSON.parse(raw) as { title: string };
    res.writeHead(201);
    res.end(JSON.stringify(data));
    return;
  }
  res.writeHead(404);
  res.end("not found");
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **4 处隐患拆解**：
  1. **第 2 行 `req.url` 未做空值兜底**：严格模式下 `req.url` 是 `string | undefined`，直接传给 `new URL()` 会触发 `TS2345`，应写作 `req.url ?? "/"`；
  2. **第 3–6 行 `/ping` 分支漏写 `return;`**（且未设置 `Content-Type`）：执行完 `res.end("pong")` 后会继续往下穿透到第 17 行 `res.writeHead(404)`，运行时直接炸出 `ERR_HTTP_HEADERS_SENT`！同时 `createServer` 直接传 `async` 回调却没加 `.catch()`，一旦内部抛错可能变成未捕获 Promise 拒绝；
  3. **第 8–11 行逐块字符串拼接且无字节上限**：`raw += chunk.toString("utf8")` 会切碎多字节中文产生乱码，且没有 `maxBytes` 限流闸门，易遭超大包打爆内存（OOM）；
  4. **第 12 行 `JSON.parse(raw) as { title: string }` 既未捕获 `SyntaxError` 又直接类型断言裸奔**：坏 JSON 会直接抛错崩溃，合法 JSON 如 `{}` 也会绕过 `as` 断言把 `undefined` 放进业务数据。
- **推荐修复思路**：使用 `Buffer[]` + `totalBytes > maxBytes` 限流 + `Buffer.concat` 统一解码，用 `try...catch` 捕获 `SyntaxError` 返回 `400`，用运行期守卫替代 `as` 断言，每个分支发送响应后立刻 `return;`，并在外层统一 `.catch()` 配合 `if (!res.headersSent)` 兜底 `500`。

</details>

**题 4**：同事审查你的 P3 代码时提出质疑：“你的 `DELETE /api/bookmarks/bm_1` 接口第 1 次调用返回 `204`，第 2 次调用返回 `404`。两次返回的状态码都不一样，这肯定不是幂等接口，应该改成不管删没删过都返回 `204` 才算幂等！”请判断同事的说法是否准确，并给出架构师级别的解释。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**同事对“幂等性定义”的理解是错误的**；两次分别返回 `204` 和 `404` 完全符合 HTTP 规范下的幂等性定义（当然，某些业务场景出于隐藏资源存在性的安全考虑也可以故意统一返回 `204`，但这属于安全策略选择，而非“只有返回相同状态码才叫幂等”）。
- **原理解析**：根据互联网工程任务组发布的现行 HTTP 协议权威标准文档（**`RFC 9110`**，RFC 是互联网官方技术标准编号），幂等性衡量的是**“重复执行同一请求对服务端资源状态产生的副作用是否与执行一次相同”**，明确说明**响应状态码可以不同**。第 1 次 `DELETE` 把 `bm_1` 从服务器移除（`204`），第 2 次 `DELETE` 发现它本就不存在（`404`），两次结束后服务器里的 `bm_1` 都不存在，没有任何额外副作用，因此 `DELETE` 100% 幂等。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请在 `projects/p3-bookmark-api-service/src/server.ts` 与 `src/server.test.ts` 的基础上，尝试为原生 `node:http` 书签服务新增一个 **`PATCH /api/bookmarks/:id`** 局部更新书签标题的接口，并在 `src/server.test.ts` 中补齐 1 条真实 `fetch` 自动化测试：
- **验收标准**：
  1. 传入 `Content-Type: application/json` 与 `{ "title": "更新后的标题" }`，更新成功返回 `200 OK` 与更新后的完整书签对象（原 `id`、`url`、`tags`、`createdAt` 保持不变）；
  2. 传入空标题或非字符串 `title` 返回 `400 VALIDATION_ERROR`；
  3. 目标 ID 不存在返回 `404 BOOKMARK_NOT_FOUND`；
  4. 同步把 `/api/bookmarks/:id` 的 `405` `Allow` 响应头更新为 `"GET, PATCH, DELETE"`，并确认 `typecheck` 与 `test` 全绿。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `src/server.ts` 的 `if (bookmarkId !== null)` 分支中新增 `if (method === "PATCH")`：
     - 先用 `bookmarks.get(bookmarkId)` 查找目标（不存在返回 `404`）；
     - 调用 `readJsonBody(req, maxBodyBytes)` 复用流式解码、415 与 413 限流防线；
     - 校验 `rawBody` 为非空对象且 `"title" in rawBody` 为非空且 `<= 120` 字符的字符串，失败返回 `400`；
     - 用不可变展开 `{ ...existing, title: nextTitle }` 构造新对象写回 `bookmarks.set(bookmarkId, updated)` 并返回 `200`。
  2. 将 `/api/bookmarks/:id` 兜底 `405` 的 `Allow` 响应头更新为 `"GET, PATCH, DELETE"`。
- **核心代码片段参考（放入 `src/server.ts` 的 `if (bookmarkId !== null)` 内）**：
```ts
if (method === "PATCH") {
  const existing = bookmarks.get(bookmarkId);
  if (existing === undefined) {
    sendError(res, 404, "BOOKMARK_NOT_FOUND", `未找到书签 ${bookmarkId}`);
    return;
  }
  const rawBody = await readJsonBody(req, maxBodyBytes);
  if (
    typeof rawBody !== "object" ||
    rawBody === null ||
    Array.isArray(rawBody) ||
    !("title" in rawBody) ||
    typeof rawBody.title !== "string" ||
    rawBody.title.trim().length === 0 ||
    rawBody.title.trim().length > 120
  ) {
    sendError(res, 400, "VALIDATION_ERROR", "字段 title 必须为 1–120 个字符的非空字符串");
    return;
  }
  const updated: BookmarkRecord = {
    ...existing,
    title: rawBody.title.trim(),
  };
  bookmarks.set(bookmarkId, updated);
  sendJson(res, 200, updated);
  return;
}
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **HTTP 没有魔法**：本质就是跨 `IP:Port` 传输的标准化快递面单（请求行/头/空行/体 ↔ 状态行/头/空行/体），且天生**无状态**。
2. **方法定意图、状态码分责任、幂等看终态**：`GET` 只读安全、`POST` 非幂等（切忌无脑重试）、`PUT`/`DELETE` 幂等（看最终状态而非状态码）；`4xx` 是调用方传错，`5xx` 是服务端内部故障。
3. **Node.js 请求体是流不是现成字符串**：永远用 `for await` + `Buffer[]` 收集原始字节、边收边盯 `maxBytes` 限流防 `OOM`（超限返 `413` + `Connection: close`）、收齐后一次性 `Buffer.concat(chunks).toString("utf8")` 防中文截断乱码。
4. **`res.end()` 只是发货，不是 `return`**：发完响应必须立刻 `return;` 退出函数，外层异常兜底必须检查 `if (!res.headersSent)`，彻底告别 `ERR_HTTP_HEADERS_SENT`。
5. **先踩懂裸写之痛，再拥抱框架**：亲手写过原生路由、参数拆解、流解析与错误处理后，下一课引入 Fastify 你就能一眼看穿它的底层原理。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 客户端与服务端（Client / Server） | 主动发请求的叫客户端（如浏览器/`fetch`），守在端口上值班回包的叫服务端 |
| HTTP 协议、HTTP/1.1、TCP 与无状态协议（HTTP / Stateless Protocol） | 架在可靠传输通道 TCP 上的标准通信面单格式；无状态指服务器不靠网线记上次是谁，每单自备全部信息 |
| IP 地址、本地环回地址与端口号（IP / `127.0.0.1` / `localhost` / Port / Ephemeral Port `0`） | IP 是大楼门牌（`127.0.0.1`/`localhost` 指本机），端口是 `0–65535` 窗口号，传 `0` 自动分配空闲临时端口 |
| HTTP 报文结构与换行分隔（Request Line / Status Line / Headers / Body / `CRLF`） | 一次 HTTP 通信的完整包裹：首行定动作或状态码、头信息写元数据、空行（`CRLF` 即 `\r\n` 回车换行）后正文装数据 |
| 媒体类型、查询字符串与百分号解码（`Content-Type` / MIME Type / Query String / `URLSearchParams` / `decodeURIComponent` / `URIError`） | `Content-Type` 标明正文格式（如 `application/json; charset=utf-8`）；`URLSearchParams` 解析 `?k=v`；`decodeURIComponent` 还原编码路径参数（遇到残缺编码抛 `URIError`） |
| HTTP 方法、安全方法、HTTP 幂等性与协议标准（`GET`/`POST`/`PUT`/`PATCH`/`DELETE` / Safe Method / HTTP Idempotency / `RFC 9110`） | `GET` 只读安全；按现行 HTTP 官方标准文档 `RFC 9110`，幂等指重复发 N 次服务端最终状态一致（`GET`/`PUT`/`DELETE` 幂等，`POST` 非幂等） |
| HTTP 状态码家族、长连接复用与常用响应头（2xx/3xx/4xx/5xx / `Keep-Alive` / `Allow` / `Location` / `Connection: close`） | 2xx 成功、3xx 跳转、4xx 客户端错误、5xx 服务端崩溃；HTTP/1.1 默认 `Keep-Alive` 复用连接，`413`/`415` 未消费流时应附 `Connection: close` |
| `node:http` 核心对象、`try...finally` 与包含检测（`createServer` / `IncomingMessage` / `ServerResponse` / `writeHead` / `end` / `listen` / `close` / `closeIdleConnections` / `AddressInfo` / `finally` / `.includes()`） | Node 原生 HTTP 服务器 API；`finally` 必执行端口清理；`closeIdleConnections()` 释放空闲长连接；`.includes()` 判断字符串/数组是否包含目标 |
| 流与异步迭代（Stream / `node:stream` / `Readable` / `Readable.from` / `AsyncIterable` / `for await...of`） | 数据按块陆续到达的水管模型；用 `for await...of` 逐块消费异步数据流 |
| 字节缓冲区与 UTF-8 替换字符（`Buffer` / `Uint8Array` / `Buffer.concat` / `subarray` / `byteLength` / Hex / `U+FFFD`） | 存放原始二进制字节的容器；必须先收齐 `Buffer[]` 再 `Buffer.concat` 统一转 UTF-8，否则多字节汉字被切碎成 `U+FFFD` 乱码 |
| DoS、OOM、请求体限流与对象存储（Denial of Service / Out of Memory / Body Size Limit / KB / S3 / OSS） | 恶意大包拖垮服务叫 DoS、内存耗尽闪退叫 OOM；JSON 读流须设上限返 `413`；大视频上传则走流管道写磁盘或 S3/OSS 云端对象存储 |
| 响应头已发送与 JSON 语法错误（`ERR_HTTP_HEADERS_SENT` / `res.headersSent` / `SyntaxError`） | 发完响应又写头触发的 Node 运行时异常；解析坏 JSON 抛内置 `SyntaxError` 应收口为 `400` |
| 服务端环境变量、事件订阅与优雅停机（`process.env` / `EventEmitter` `.on()` / `SIGINT` / `SIGTERM` / Graceful Shutdown / `EADDRINUSE` / `ECONNREFUSED` / `NodeJS.ErrnoException` / `NodeJS.Signals`） | `process.env` 仅在后端安全读环境变量；`.on()` 是 Node 版事件监听；收退出信号后防重入调用 `server.close()` + `closeIdleConnections()` 安全退场 |
| Docker、容器、Compose 与 PostgreSQL（Docker / Image / Container / `docker-compose.yml` / YAML / Alpine / Port Mapping / Volume / Healthcheck / `pg_isready` / PostgreSQL） | 用标准化轻量集装箱一键拉起 PostgreSQL 16 数据库，配合命名数据卷持久化与 `pg_isready` 健康检查 |
| 后端 Web 框架、基数树、接口契约与 CLI 工具（Backend Framework / `Express` / `Radix Tree` / Route Parameter / `OpenAPI` / `Swagger` / `Invoke-RestMethod` / `curl`） | 封装基数树路由拆参、流解析、钩子与 OpenAPI/Swagger 自动文档的后端库（如老牌 `Express` 或下课引入的 `Fastify`）；终端用 `Invoke-RestMethod`/`curl` 调测 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：用 AI 做底层网络与配置安全审查）

进入 Phase 3 后端开发后，AI 写服务端样板代码很快，但**极容易漏掉网络边界防线**（尤其是忘记限制请求体大小、漏写 `return`、或直接把 `JSON.parse()` 强转 `as`）。请把 AI 当作“受你约束的初级结对搭档”，自己先画清接口表，再让 AI 帮你挑刺：

- **推荐这样用 AI（绿灯行为 · 原生 HTTP 与 Docker 配置安全审查 Prompt 模板）**：
  > “我正在学习 Phase 3 Node.js 后端底层原理（当前暂不使用 Fastify 或老牌 Node.js 后端框架 **Express**）。请扮演挑剔的资深 Node.js 后端架构师，审查下面这段原生 `node:http`（或 `docker-compose.yml`）代码，重点排查：
  > 1. 是否存在 `res.end()` 后漏写 `return;` 导致 `ERR_HTTP_HEADERS_SENT`，或外层 `catch` 漏判 `res.headersSent`；
  > 2. 请求体流读取是否用 `Buffer.concat` 防止多字节 UTF-8 截断乱码，是否设置了字节上限并在超限（`413`）或类型不符（`415`）提前拒绝时返回 `Connection: close`；
  > 3. 是否存在把 `JSON.parse()` 结果直接 `as MyType` 裸奔、或漏拦截 `javascript:` 非法 URL 协议的隐患；
  > 4. `docker-compose.yml` 是否配置了持久化命名卷与 `healthcheck`，并避免了将默认弱密码误导为生产配置。
  > 请按具体行号指出风险点与复现方式，不要私自替我引入第三方框架。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 还没搞懂 HTTP 报文、状态码与流解析原理，就让 AI 直接“帮我用 Express/Fastify 一把梭生成全套书签后端”；
  - ❌ 复制 AI 生成的 `let body = ""; req.on("data", chunk => body += chunk)` 老旧隐患写法而不加字节上限与 `Buffer.concat`；
  - ❌ 把 AI 生成的 `docker-compose.yml` 弱密码直接原封不动部署到公网测试服。

### 下节预告
今天我们亲手用原生 `node:http` 写出了 P3 书签 API 的初代原型，也切身感受到了手写路由拆参、重复写 `if/else` 与手动组装钩子的繁琐。下一课 **`L20`：轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期**，我们将正式把 **Fastify 5** 请进 `projects/p3-bookmark-api-service`！通过打印完整的请求生命周期计时钩子，亲眼看清 Fastify 如何在底层把今天学过的 `node:http` 升级成清晰可扩展的 **Route / Service / Repository** 企业分层架构，并引入 Zod 环境变量 **Fail-Fast（启动即校验）** 防线！下节课见！
