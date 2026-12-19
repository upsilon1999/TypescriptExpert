# `L23`：认证与安全基线：密码哈希、JWT 与 Refresh Token 机制

> **所属阶段**：`Phase 3 - Node.js 后端底层原理与轻量级 API 工程` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L19 HTTP 与网络层](../L19-http-and-node-network-layer/02-lesson.md)、[L20 Fastify 生命周期与插件](../L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)、[L21 Prisma 数据库建模](../L21-relational-db-and-prisma/02-lesson.md)、[L22 校验、错误模型与分页](../L22-validation-errors-and-pagination/02-lesson.md)
> **关联 Demo**：[L23-D01](../../../demos/L23-D01-password-hash-and-timing/README.md)、[L23-D02](../../../demos/L23-D02-jwt-tamper-and-refresh-rotation/README.md) | **关联项目**：[projects/p3-bookmark-api-service](../../../projects/p3-bookmark-api-service/README.md)

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用大白话说清为什么密码绝不能明文或用 `MD5`/`SHA-256` 存储，并能使用 Node.js 原生 `node:crypto` 的随机盐 + `scrypt` 慢哈希 + `timingSafeEqual` 写出安全的密码校验代码
- [ ] 亲手拆解 JWT 的 `Header.Payload.Signature` 三段结构，证明 Base64URL 编码是明文可读而非加密，并能拦截 Payload 篡改与 `alg: "none"` 降级攻击
- [ ] 画清短命 Access Token 与长命 Refresh Token 的协同流程，理解 **令牌轮换（Rotation）** 与 **重放检测（Reuse Detection）** 如何在令牌被盗时立刻止损
- [ ] 为实战项目 `projects/p3-bookmark-api-service` 落地完整注册、登录、刷新、登出与私有书签归属隔离（防 BOLA/IDOR 越权），并通过全套 30 条自动化测试

### 课前 1 分钟环境检查
在仓库根目录打开终端，运行以下命令确认前序环境与 `P3` 项目处于健康状态：

```powershell
node -v; pnpm -v
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上一课结束时，我们的书签服务 `projects/p3-bookmark-api-service` 已经有了 Zod 双边界校验、RFC 7807 统一错误响应和复合游标分页。但它有一个根本没法上线的硬伤：**所有书签都挂在同一个临时默认用户 `demo@bookmark.local` 名下，而且没有任何身份校验！**

把这样的服务部署到公网上，5 分钟内就会发生三场真实灾难：
1. **数据裸奔与互删**：任何人不需要登录，发一条 `DELETE /api/bookmarks/bm_0001` 就能把别人的收藏夹清空；
2. **密码库一锅端**：如果新手为了省事把用户密码明文存库，或者只算一遍 `MD5`/`SHA-256`，一旦数据库备份泄露，攻击者用现成彩虹表几秒钟就能还原大批用户的明文密码，顺手撞开他们在其他网站的账号；
3. **登出形同虚设**：如果只签发一张 30 天有效的无状态 JWT，用户点击“退出登录”或发现账号被盗后，黑客手里那张 JWT 在未来 30 天里依然畅通无阻。

今天这节课，我们就从第一性原理出发，用“**密码防线 → JWT 验签 → 双 Token 轮换 → 私有归属隔离 → Web 安全基线**”五道关卡，把 P3 升级成真正能守住用户隐私的后端服务。

---

## 3. 核心概念精讲

### 3.1 密码存储防线：为什么明文与快速哈希绝对禁止？

> **新术语解释**：**密码哈希与加盐（Password Hashing / Salt / `scrypt` / Argon2 / Bcrypt）** —— 把用户密码与一段随机生成的“盐（Salt）”混合后，经过**单向不可逆**且**刻意算得很慢**的数学函数（如 `scrypt`、`Argon2id`、`bcrypt`）转换成密文存库；登录时把用户输入按同一份盐再算一遍，比对两次结果是否一致。

> **新术语解释**：**时序攻击与恒定时间比较（Timing Attack / `timingSafeEqual`）** —— 普通字符串比较 `a === b` 一旦发现第 1 个字符不对就立刻返回，耗时比“前 30 个字符都对”少几纳秒；攻击者反复发请求统计这微小的耗时差，就有可能逐字节猜出秘钥或哈希。`crypto.timingSafeEqual` 会强制逐字节比完整个缓冲区再统一返回结果，彻底堵住这条侧信道。

- **生活化类比**：
  - **加密（Encryption）** 像**带钥匙的保险箱**：把苹果锁进去，有钥匙就能原样拿出来。**密码绝对不能用加密存库**，因为只要服务器钥匙一起泄露，黑客就能把全库密码原样还原。
  - **哈希（Hash）** 像**把苹果丢进榨汁机**：单向不可逆，绝不可能把一杯苹果汁变回完整苹果。登录验证不是“把果汁还原成苹果”，而是把用户刚递来的苹果再榨一杯，看两杯果汁是不是完全一样。
  - **随机盐（Salt）** 像给每位用户的果汁里**随机滴一滴不同配方的食用色素**（并把色素编号贴在杯壁上一起存库）：就算 Alice 和 Bob 都用了同一个弱密码 `123456`，榨出来的颜色也截然不同，黑客提前算好的通用字典（彩虹表）直接失效。
  - **慢哈希（`scrypt` / Argon2id / Bcrypt）** 则是**故意把榨汁机调慢到约 30–100 毫秒一杯**，而且需要消耗一大块内存：普通人登录等 50 毫秒几乎无感，但黑客用显卡每秒猜 10 亿次密码的暴力破解直接变成龟速。
- **为什么 `MD5` 和 `SHA-256` 绝对不能用来存密码？** 因为它们的设计目标是“越快越好”（用来校验几 GB 大文件有没有下载损坏），现代消费级显卡每秒能算几百亿次 `SHA-256`，存密码形同裸奔。

> **类比边界提醒**：生活里“看两杯果汁颜色一不一样”一眼就能看出差距，但在计算机里用 `===` 比较两段密文会因为“提前退出”泄露耗时信息，所以代码里必须用 `crypto.timingSafeEqual(derived, expected)`，并且在调用前先确认两个 `Buffer` 字节长度相等。

---

### 3.2 JWT 结构解剖：Base64URL 是透明编码，不是加密！

> **新术语解释**：**JSON Web Token（JWT / Header / Payload / Signature / HS256）** —— 一种由小数点 `.` 隔开三段的无状态身份令牌：`Header.Payload.Signature`。前两段是普通的 `Base64URL` 编码 JSON（任何人都能直接解码读出里面的内容），第三段是用服务端秘钥通过 `HMAC-SHA256`（简称 `HS256`）算出的防伪签名。

- **生活化类比**：JWT 不是涂黑密封的信封，而是一张**带有激光防伪钢印的透明塑封工作证**。
  - **Header（证件规格）**：写明用的防伪工艺，例如 `{"alg":"HS256","typ":"JWT"}`。
  - **Payload（证件正文）**：透明塑封下直接可见的字段，例如用户 ID `sub`、签发时间 `iat`、过期时间 `exp`。任何人拿到这张证都能一眼看清里面的内容，所以**绝对不要把密码、银行卡号或机密信息塞进 JWT Payload**！
  - **Signature（防伪钢印）**：保安室拿自己保险柜里的绝密秘钥，对 `Header + "." + Payload` 压出来的激光印章。如果坏人试图把工作证上的 `role: "user"` 偷偷涂改成 `role: "admin"`，但他没有保安室秘钥，压不出匹配的钢印，刷卡进门时门禁重新一算立刻报警！

```mermaid
flowchart LR
  H["Header\n{\"alg\":\"HS256\",\"typ\":\"JWT\"}"] --> B1["Base64URL 编码"]
  P["Payload\n{\"sub\":\"usr_alice\",\"exp\":...}"] --> B2["Base64URL 编码"]
  B1 --> J["拼接 Header.Payload"]
  B2 --> J
  J --> S["HMAC-SHA256 + 服务端 SECRET\n生成防伪签名 Signature"]
  J --> T["最终 JWT\nHeader.Payload.Signature"]
  S --> T
  T --> V{"服务端验签\n1. 锁死 alg=HS256\n2. timingSafeEqual 比签名\n3. 校验 exp 未过期"}
  V -->|全部通过| OK["放行并注入 request.authUser"]
  V -->|任一失败| NO["立即返回 401 Unauthorized"]
```

> **类比边界提醒**：真实项目里有两个比“涂改证件”更阴险的坑：第一是 **`alg: "none"` 降级攻击**（攻击者把 Header 改成 `{"alg":"none"}` 并删掉签名，如果服务端傻傻听从 Header 里的算法就会跳过验签——所以我们必须写死只接受 `HS256`）；第二是**无状态令牌一旦签发，在 `exp` 过期前无法单靠 JWT 自身强制作废**，这就是为什么接下来必须引入双 Token 机制。

---

### 3.3 双 Token 与 Refresh Token 轮换（Rotation）及重放检测

> **新术语解释**：**访问令牌与刷新令牌（Access Token / Refresh Token）** —— **Access Token** 是短命（例如 15 分钟）的无状态 JWT，每次调业务接口都带在 `Authorization: Bearer <token>` 请求头里，服务端只做内存验签无需查库；**Refresh Token** 是长命（例如 7 天）的高熵随机不透明字符串，数据库里只存它的 `SHA-256` 哈希值，平时不参与业务请求，专门用来在 Access Token 过期时换发新令牌。

> **新术语解释**：**令牌轮换与重放检测（Refresh Token Rotation / Reuse Detection / Token Family）** —— 每次用旧 Refresh Token（`RT1`）成功换新时，服务端都会立刻作废 `RT1` 并签发新的 `RT2`（同属一个登录会话家族 `familyId`）。如果事后有人再次拿着已经作废的 `RT1` 来请求刷新，说明 `RT1` 极可能被窃取并在正主与黑客之间发生了“一票两用”——服务端立刻触发 **重放检测**，把整个 `familyId` 家族下的所有令牌（包括正主或黑客手里最新的 `RT2`）全部吊销，强迫重新登录止损！

- **生活化类比**：Access Token 就像游乐园的**15 分钟快速通道手环**（玩过山车扫一下手环直接放行，不用每次回大门查系统）；Refresh Token 就像**一次性编号换票存根**（锁在随身暗袋里，手环过期才去大门换新手环和新存根，旧存根当场剪角作废）。一旦大门发现有人拿着**已经剪角的旧存根**来换票，说明存根被人偷偷复印了，大门立刻把这一整串编号全部拉黑！

```mermaid
sequenceDiagram
  autonumber
  participant Client as 客户端（浏览器/App）
  participant API as Fastify 认证与书签服务
  participant DB as PostgreSQL (users / refresh_tokens)

  Client->>API: POST /api/auth/login (email, password)
  API->>DB: 按 email 查用户并校验 scrypt 哈希
  API->>DB: 写入 Refresh Token(RT1) 的 SHA-256 哈希与 familyId
  API-->>Client: 200 OK { accessToken(15m), refreshToken: RT1 }

  Client->>API: GET /api/bookmarks (Authorization: Bearer accessToken)
  API-->>Client: 200 OK（纯验签放行，仅返回当前 userId 私有书签）

  Note over Client,API: 15 分钟后 Access Token 过期，客户端用 RT1 换新
  Client->>API: POST /api/auth/refresh { refreshToken: RT1 }
  API->>DB: 标记 RT1 revokedAt=now，签发同家族新 RT2 哈希入库
  API-->>Client: 200 OK { newAccessToken, refreshToken: RT2 }

  Note over Client,API: 假设黑客偷到了旧 RT1 并重放请求
  Client->>API: POST /api/auth/refresh { refreshToken: RT1 }
  API->>DB: 发现 RT1 已 revoked -> 立即吊销整个 familyId（含 RT2）！
  API-->>Client: 401 TOKEN_REUSE_DETECTED（强制重新登录）
```

> **类比边界提醒**：如果前端在 Access Token 刚过期时，页面上同时发出 3 个并发接口并且各自独立触发 `/api/auth/refresh`，第 2 个并发请求也会被当成“重放旧 RT1”误杀整族！因此真实前端必须在 HTTP 客户端（如拦截器）里把并发刷新合并成同一个进行中的 `Promise`（单飞锁）。

---

### 3.4 认证（AuthN）vs 授权（AuthZ）与防越权（BOLA / IDOR）

> **新术语解释**：**认证与授权（Authentication / AuthN vs Authorization / AuthZ）** —— **认证（AuthN）** 回答“**你是谁**”（校验密码或 Access Token 是否合法，失败返回 `401 Unauthorized`）；**授权（AuthZ）** 回答“**你能动哪份数据**”（校验你的角色或你是不是该资源的归属主人）。

> **新术语解释**：**越权访问与对象级归属校验（BOLA / IDOR / Ownership Check）** —— Broken Object Level Authorization（又称不安全的直接对象引用 IDOR）是 OWASP（开放全球应用程序安全项目，国际权威 Web/API 安全标准组织）API 安全榜常年第一的高危漏洞：接口校验了“你已登录”，却在查库/删库时只写 `where: { id }` 忘了加 `userId`，导致登录用户 B 能靠猜或截获 ID 直接查看、篡改甚至删除用户 A 的私有数据。

- **生活化类比**：**认证**是小区大门口刷业主卡确认你是本小区住户；**归属校验**是坐电梯上楼后用自己家钥匙开自己家门。只装小区门禁、不给每户装门锁，任何业主都能直接进邻居家搬电视！
- **企业级细节——为什么跨用户访问私有书签时返回 `404` 而不是 `403`？**
  如果用户 B 拿 `GET /api/bookmarks/bm_0001` 探测别人的书签，返回 `403 Forbidden` 等于亲口告诉攻击者：“`bm_0001` 这条记录确实存在，只是不属于你”。在仓储层直接用 `where: { id, userId }` 联合条件查询，查不到统一返回 `404 BOOKMARK_NOT_FOUND`，既保护了数据，又杜绝了 ID 存在性探测。

---

### 3.5 Web 安全基线速查（CORS / XSS / CSRF / Token 存放位置）

> **新术语解释**：**跨源资源共享（CORS / `Access-Control-Allow-Origin`）** —— 浏览器默认遵循同源策略（协议、域名、端口任一不同即跨源），后端通过 `Access-Control-Allow-Origin` 响应头声明允许哪些前端源站读取接口响应。若携带 Cookie 凭据（`Access-Control-Allow-Credentials: true`），绝不允许配置通配符 `*`，必须显式配置前端域名白名单。

> **新术语解释**：**跨站请求伪造与 `HttpOnly`/`SameSite` Cookie（CSRF / `HttpOnly` / `Secure` / `SameSite`）** —— CSRF 是恶意网站诱导已登录用户的浏览器自动携带 Cookie 向目标后端发伪造请求。现代 Cookie 三大安全属性：`HttpOnly` 禁止页面 JS 读取（防 XSS 偷令牌）、`Secure` 限定仅 HTTPS 传输、`SameSite=Lax/Strict` 阻止跨站请求自动附带 Cookie（天然大幅缓解 CSRF）。

下面这张速查表帮你建立前端与后端联动的安全直觉：

| 常见威胁 | 攻击本质（大白话） | 核心工程防线 |
| :--- | :--- | :--- |
| **SQL 注入** | 把恶意 SQL 拼进用户输入里篡改查询语句 | 永远使用参数化查询（如 Prisma 默认 `$1` 占位符，L21 已学），严禁字符串拼接 SQL |
| **XSS（跨站脚本）** | 恶意脚本混入页面执行，偷走 `localStorage` 里的令牌 | React 默认自动转义（L12 已学）、校验 URL 拒绝 `javascript:` 协议（L22 已学）、长命 Refresh Token 优先放 `HttpOnly` Cookie |
| **CSRF（跨站请求伪造）** | 诱骗浏览器自动带 Cookie 向你后台发转账/删数据请求 | Cookie 开启 `SameSite=Lax/Strict` + 关键接口走 `Authorization: Bearer` 头（浏览器不会自动携带自定义头） |
| **Token 存放权衡** | 存 `localStorage` 怕 XSS 偷走；存 Cookie 怕 CSRF | **现代推荐组合**：短命 Access Token 存前端**内存变量**（刷新页面就靠 Refresh 静默换新），长命 Refresh Token 存 `HttpOnly; Secure; SameSite=Strict` Cookie（本课 P3 为纯 REST API 服务，先以 JSON Body 演练 Refresh 轮换机制，Phase 5 全栈联调时可直接套上 `HttpOnly` Cookie 壳） |

---

## 4. 最小化独立 Demo 演练

> 为了避免被 Fastify 路由与数据库噪音干扰，我们把本课最核心的两组底层安全机制拆成了 2 个零外部依赖的独立 Demo，全部基于 Node.js 原生 `node:crypto` 运行。

### 4.1 Demo 1：无盐快速哈希撞库 vs 随机盐 `scrypt` 与 `timingSafeEqual`

- **所在目录**：`demos/L23-D01-password-hash-and-timing/`
- **本 Demo 只讲透一件事**：亲眼见证无盐 `SHA-256` 导致同密码密文 100% 碰撞，再对比随机 16 字节盐 + `scrypt` 慢哈希 + `timingSafeEqual` 长度守卫如何逐一堵死漏洞。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run typecheck
pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run start
```

**预期输出（实验 2 的十六进制随机盐每次运行都会不同，这正是加盐生效的直接证明）：**

```text
=== [实验 1] 反面教材：无盐 SHA-256 导致同密码撞库 ===
Alice SHA-256: 03137a405b2b4d494b3a33a6...
Bob   SHA-256: 03137a405b2b4d494b3a33a6...
两人密文是否完全碰撞: true

=== [实验 2] 正面工程实践：随机盐 + scrypt 慢哈希 ===
Alice scrypt (前缀): scrypt$16384$8$1$4cd8b0bd919bee9d2de6fd83a...
Bob   scrypt (前缀): scrypt$16384$8$1$fc993d6d81158a4ed8094ee18...
相同密码哈希是否碰撞: false
单次 scrypt 计算是否刻意耗费毫秒级时间: true
正确密码验证结果: true
错误密码验证结果: false

=== [实验 3] 恒定时间比对的长度守卫 ===
长度被截断的伪造哈希验证结果 (安全返回 false 不崩溃): false
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L23-D01-password-hash-and-timing/src/index.ts`（共 108 行完整源码）：

```ts
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (err, derivedKey) => {
      if (err !== null) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/** 反面教材：无盐快速 SHA-256 哈希，相同密码永远产出相同摘要，极易被彩虹表秒破 */
function insecureSha256Hash(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

/** 生产级方案：随机 16 字节盐 + 内存困难型 scrypt 慢哈希，格式 scrypt$N$r$p$saltHex$hashHex */
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/** 使用恒定时间比较（timingSafeEqual）校验密码，防止微秒级时序攻击 */
async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    saltHex === undefined ||
    hashHex === undefined
  ) {
    return false;
  }
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = await scryptAsync(password, salt, KEY_LENGTH, { N: n, r, p });
  // timingSafeEqual 强制要求两个 Buffer 字节长度完全一致，否则会抛出 RangeError
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

async function main(): Promise<void> {
  const plainPassword = "Summer@2026!Bookmark";

  console.log("=== [实验 1] 反面教材：无盐 SHA-256 导致同密码撞库 ===");
  const shaAlice = insecureSha256Hash(plainPassword);
  const shaBob = insecureSha256Hash(plainPassword);
  console.log(`Alice SHA-256: ${shaAlice.slice(0, 24)}...`);
  console.log(`Bob   SHA-256: ${shaBob.slice(0, 24)}...`);
  console.log(`两人密文是否完全碰撞: ${shaAlice === shaBob}`);

  console.log("\n=== [实验 2] 正面工程实践：随机盐 + scrypt 慢哈希 ===");
  const startNs = process.hrtime.bigint();
  const scryptAlice = await hashPassword(plainPassword);
  const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
  const scryptBob = await hashPassword(plainPassword);
  console.log(`Alice scrypt (前缀): ${scryptAlice.slice(0, 42)}...`);
  console.log(`Bob   scrypt (前缀): ${scryptBob.slice(0, 42)}...`);
  console.log(`相同密码哈希是否碰撞: ${scryptAlice === scryptBob}`);
  console.log(`单次 scrypt 计算是否刻意耗费毫秒级时间: ${elapsedMs > 5}`);
  console.log(`正确密码验证结果: ${await verifyPassword(plainPassword, scryptAlice)}`);
  console.log(`错误密码验证结果: ${await verifyPassword("WrongPass!123", scryptAlice)}`);

  console.log("\n=== [实验 3] 恒定时间比对的长度守卫 ===");
  const truncatedHash = scryptAlice.slice(0, scryptAlice.length - 10);
  const truncatedOk = await verifyPassword(plainPassword, truncatedHash);
  console.log(`长度被截断的伪造哈希验证结果 (安全返回 false 不崩溃): ${truncatedOk}`);
}

void main();
```

- **第 8–12 行与第 37–45 行在做什么**：把算法名、`N`/`r`/`p` 成本参数、随机盐 `salt` 和结果 `derived` 用 `$` 拼成一条自描述字符串存进数据库。未来机器变快时，即使调高 `N` 值升级成本，老用户存库里的旧参数依然能照常验证，完美兼容平滑升级。
- **第 73–76 行为什么先判 `derived.length !== expected.length`**：`timingSafeEqual` 为保证恒定时间比较，要求两个 `Buffer` 字节数完全相同，否则直接抛异常。提前返回 `false` 能保证异常数据不会把登录接口打崩成 `500`。

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1（固定盐导致撞库复现）**：
1. 打开 `demos/L23-D01-password-hash-and-timing/src/index.ts` 第 `38` 行，把 `const salt = randomBytes(SALT_BYTES);` 临时改成：
   `const salt = Buffer.from("00112233445566778899aabbccddeeff", "hex");`
2. 运行 `pnpm --filter @ts-expert/demo-l23-d01-password-hash-and-timing run start`，你会看到：
   ```text
   Alice scrypt (前缀): scrypt$16384$8$1$00112233445566778899aabbc...
   Bob   scrypt (前缀): scrypt$16384$8$1$00112233445566778899aabbc...
   相同密码哈希是否碰撞: true
   ```
3. **底层启示**：全局固定盐无法阻止相同密码产生相同密文；盐必须每次独立随机生成。完成后改回 `randomBytes(SALT_BYTES)`。

**改错实验 2（删掉长度守卫触发 `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH`）**：
1. 注释掉第 `74–76` 行的 `if (derived.length !== expected.length) { return false; }`，再次运行 `start`，你会亲眼看到 Node.js 报错崩溃：
   ```text
   RangeError: Input buffers must have the same byte length
     code: 'ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH'
   ```
2. **底层启示**：这就是为什么任何调用 `timingSafeEqual` 的生产代码都必须先校验长度。实验结束请还原代码并重跑 `typecheck` 与 `start` 确认恢复全绿。

---

### 4.2 Demo 2：JWT 三段解剖、篡改拦截与 Refresh Token 轮换重放检测

- **所在目录**：`demos/L23-D02-jwt-tamper-and-refresh-rotation/`
- **本 Demo 只讲透一件事**：手工拆开 JWT 看清明文载荷，现场演练篡改 `role: "admin"`、`alg: "none"` 攻击拦截，以及 Refresh Token 轮换与盗用重放吊销整族。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run typecheck
pnpm --filter @ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation run start
```

**预期输出：**

```text
=== [实验 1] 解剖 JWT 三段式：Base64URL 是编码而非加密 ===
Header  明文: {"alg":"HS256","typ":"JWT"}
Payload 明文: {"sub":"usr_alice","role":"user","iat":1760000000,"exp":1760000900}
Signature 长度: 43 字符
合法令牌验签结果: {
  ok: true,
  payload: { sub: 'usr_alice', role: 'user', iat: 1760000000, exp: 1760000900 }
}

=== [实验 2] 篡改攻击与 alg: none 降级拦截 ===
篡改 role=admin 后验签: { ok: false, reason: 'INVALID_SIGNATURE' }
伪造 alg=none 空签名验签: { ok: false, reason: 'UNSUPPORTED_ALG' }

=== [实验 3] Refresh Token 轮换与盗用重放检测 ===
正常轮换 RT1 -> RT2 成功: true
黑客重放已用旧 RT1 结果: { ok: false, reason: 'TOKEN_REUSE_DETECTED_FAMILY_REVOKED' }
整族吊销后 RT2 也被拦截: { ok: false, reason: 'TOKEN_REUSE_DETECTED_FAMILY_REVOKED' }
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L23-D02-jwt-tamper-and-refresh-rotation/src/index.ts`（共 115 行完整源码）：

```ts
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

interface JwtPayload {
  readonly sub: string;
  readonly role: "user" | "admin";
  readonly iat: number;
  readonly exp: number;
}
type VerifyResult =
  | { readonly ok: true; readonly payload: JwtPayload }
  | { readonly ok: false; readonly reason: string };

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}
function signHs256(signingInput: string, secret: string): string {
  return createHmac("sha256", secret).update(signingInput).digest("base64url");
}
function createHs256Jwt(payload: JwtPayload, secret: string): string {
  const headerPart = encodeJson({ alg: "HS256", typ: "JWT" });
  const payloadPart = encodeJson(payload);
  return `${headerPart}.${payloadPart}.${signHs256(`${headerPart}.${payloadPart}`, secret)}`;
}

function verifyHs256Jwt(token: string, secret: string, nowSec: number): VerifyResult {
  const parts = token.split(".");
  const [headerPart, payloadPart, sigPart] = parts;
  if (parts.length !== 3 || !headerPart || !payloadPart || sigPart === undefined) {
    return { ok: false, reason: "INVALID_FORMAT" };
  }
  let header: unknown;
  let payload: unknown;
  try {
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "INVALID_JSON" };
  }
  // 严格锁死算法白名单，彻底堵死 alg: "none" 降级攻击
  if (
    typeof header !== "object" || header === null ||
    (header as { alg?: unknown }).alg !== "HS256" ||
    (header as { typ?: unknown }).typ !== "JWT"
  ) {
    return { ok: false, reason: "UNSUPPORTED_ALG" };
  }
  const expectedSig = Buffer.from(signHs256(`${headerPart}.${payloadPart}`, secret), "utf8");
  const actualSig = Buffer.from(sigPart, "utf8");
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  if (typeof payload !== "object" || payload === null) {
    return { ok: false, reason: "INVALID_PAYLOAD" };
  }
  const { sub, role, iat, exp } = payload as Record<string, unknown>;
  if (typeof exp !== "number" || exp <= nowSec) {
    return { ok: false, reason: "TOKEN_EXPIRED" };
  }
  if (typeof sub !== "string" || typeof iat !== "number" || (role !== "user" && role !== "admin")) {
    return { ok: false, reason: "INVALID_PAYLOAD" };
  }
  return { ok: true, payload: { sub, role, iat, exp } };
}

class RefreshTokenStore {
  private readonly records = new Map<string, { familyId: string; userId: string; revoked: boolean }>();
  private hash(raw: string): string {
    return createHash("sha256").update(raw).digest("hex");
  }
  issue(userId: string, familyId = `fam_${randomBytes(4).toString("hex")}`): string {
    const raw = randomBytes(24).toString("base64url");
    this.records.set(this.hash(raw), { familyId, userId, revoked: false });
    return raw;
  }
  revokeFamily(familyId: string): void {
    for (const rec of this.records.values()) {
      if (rec.familyId === familyId) rec.revoked = true;
    }
  }
  rotate(raw: string): { ok: true; nextToken: string } | { ok: false; reason: string } {
    const rec = this.records.get(this.hash(raw));
    if (rec === undefined) return { ok: false, reason: "TOKEN_NOT_FOUND" };
    if (rec.revoked) {
      // 重放检测（Reuse Detection）：旧 Token 被重复使用，立刻吊销整族！
      this.revokeFamily(rec.familyId);
      return { ok: false, reason: "TOKEN_REUSE_DETECTED_FAMILY_REVOKED" };
    }
    rec.revoked = true;
    return { ok: true, nextToken: this.issue(rec.userId, rec.familyId) };
  }
}

const DEMO_SECRET = "demo-only-32-byte-secret-key-2026!!";
const NOW_SEC = 1_760_000_000;

console.log("=== [实验 1] 解剖 JWT 三段式：Base64URL 是编码而非加密 ===");
const validJwt = createHs256Jwt({ sub: "usr_alice", role: "user", iat: NOW_SEC, exp: NOW_SEC + 900 }, DEMO_SECRET);
const [rawHeader, rawPayload, rawSig] = validJwt.split(".");
console.log(`Header  明文: ${Buffer.from(rawHeader ?? "", "base64url").toString("utf8")}`);
console.log(`Payload 明文: ${Buffer.from(rawPayload ?? "", "base64url").toString("utf8")}`);
console.log(`Signature 长度: ${(rawSig ?? "").length} 字符`);
console.log("合法令牌验签结果:", verifyHs256Jwt(validJwt, DEMO_SECRET, NOW_SEC + 10));

console.log("\n=== [实验 2] 篡改攻击与 alg: none 降级拦截 ===");
const tamperedPayload = encodeJson({ sub: "usr_alice", role: "admin", iat: NOW_SEC, exp: NOW_SEC + 900 });
console.log("篡改 role=admin 后验签:", verifyHs256Jwt(`${rawHeader ?? ""}.${tamperedPayload}.${rawSig ?? ""}`, DEMO_SECRET, NOW_SEC + 10));
console.log("伪造 alg=none 空签名验签:", verifyHs256Jwt(`${encodeJson({ alg: "none", typ: "JWT" })}.${tamperedPayload}.`, DEMO_SECRET, NOW_SEC + 10));

console.log("\n=== [实验 3] Refresh Token 轮换与盗用重放检测 ===");
const store = new RefreshTokenStore();
const rt1 = store.issue("usr_alice");
const rot1 = store.rotate(rt1);
console.log("正常轮换 RT1 -> RT2 成功:", rot1.ok);
console.log("黑客重放已用旧 RT1 结果:", store.rotate(rt1));
console.log("整族吊销后 RT2 也被拦截:", rot1.ok ? store.rotate(rot1.nextToken) : { ok: false, reason: "NONE" });
```

- **第 40–62 行**：严格按顺序执行“锁死 `alg === "HS256"` → 重算 HMAC 签名并用 `timingSafeEqual` 比对 → 校验 Payload 非空对象、字段类型与过期时间 `exp`”。任何一步不通过立刻拒绝。
- **第 65–91 行**：`RefreshTokenStore` 里存的键是 `this.hash(raw)`（`SHA-256` 哈希），内存中不存明文；一旦 `rotate` 发现 `rec.revoked === true`，立刻调用 `revokeFamily(rec.familyId)` 吊销同一家族的全部令牌。

#### 第 3 步：动手改错实验（Break-It Lab）

**改错实验 1（注释签名校验，亲眼看普通用户瞬间提权成 `admin`）**：
1. 打开 `demos/L23-D02-jwt-tamper-and-refresh-rotation/src/index.ts`，临时注释掉第 `47–51` 行的签名校验代码块，运行 `start`：
   ```text
   篡改 role=admin 后验签: {
     ok: true,
     payload: { sub: 'usr_alice', role: 'admin', iat: 1760000000, exp: 1760000900 }
   }
   ```
2. **底层启示**：如果后端只做 `decode` 不做 `verify`，任何人都能在浏览器里 3 秒伪造管理员身份！请立刻取消注释还原。

**改错实验 2（删掉整族吊销，看被盗会话继续潜伏）**：
1. 临时注释掉第 `85` 行的 `this.revokeFamily(rec.familyId);`，运行 `start`：
   ```text
   整族吊销后 RT2 也被拦截: { ok: true, nextToken: '...' }
   ```
2. **底层启示**：虽然旧 `RT1` 被挡住了，但没吊销整族意味着已经偷跑换出 `RT2` 的攻击者还能继续无限续期。实验结束请还原第 `85` 行，并运行 `pnpm run verify:lesson -- L23` 确认两个 Demo 全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么密码必须用 `scrypt`/Argon2/Bcrypt，而 Refresh Token 存库只用 `SHA-256`？
很多学员读完 Demo 2 会产生一个非常敏锐的疑问：“刚才不是说绝对不能用 `SHA-256` 存密码吗？为什么 Refresh Token 存库却用了 `SHA-256`？”

答案藏在**熵（随机信息量）**的巨大差异里：
- **人类设置的密码熵极低**：哪怕要求 8 位字母加数字，很多人依然用 `Abcd1234`、`Summer2026`，组合空间有限，必须靠**随机盐 + 内存困难型慢哈希（`scrypt` / `Argon2id` / `bcrypt`）** 强行拉高暴力破解成本（`scrypt` 与 `Argon2id` 在计算时不仅耗时，还会占用数 MB 内存，令擅长并行计算的 GPU 显卡无法同时跑上万个线程）。
- **Refresh Token 是机器生成的 256-bit 真随机数**（`randomBytes(32)`）：共有 $2^{256}$ 种可能（比可观测宇宙的原子总数还多），根本不存在“字典”或“暴力猜解”的可能！此时用高速单向 `SHA-256` 哈希入库，既保证了“即使数据库拖库也拿不到明文 Refresh Token”，又不会拖慢高并发 `/refresh` 接口的查询性能。

### 5.2 三大现代密码哈希算法选型速查
| 算法 | 核心特点 | 适用场景 |
| :--- | :--- | :--- |
| **Argon2id** | 密码哈希竞赛冠军，同时抗 GPU 与侧信道攻击 | 新项目首选（Node.js 需安装 `argon2` 原生 C++ 扩展或使用 Node 24.7+ 实验性内置 API） |
| **`scrypt`** | 内存困难型慢哈希，**Node.js `node:crypto` 原生内置，零第三方原生编译依赖** | **本教程 P3 实战选用**：跨 Windows/macOS/Linux 100% 零构建踩坑，同样属于 OWASP 推荐现代标准 |
| **Bcrypt** | 经典稳定、生态成熟 | 老系统维护常见；注意明文超过 72 字节会被静默截断（本课注册 Schema 也顺手将密码上限设为 72 位） |

### 5.3 账号枚举防护（Account Enumeration Protection）

> **新术语解释**：**账号枚举防护（Account Enumeration Protection）** —— 登录失败时绝不分别提示“该邮箱尚未注册”和“密码不正确”，而是统一返回相同的 `401 INVALID_CREDENTIALS`（`邮箱或密码错误`）；同时当邮箱不存在时，服务端也会用一份虚拟哈希执行一次等耗时的 `scrypt` 计算，避免攻击者通过“1 毫秒返回 = 没注册，40 毫秒返回 = 已注册”的耗时差批量扫出你的真实用户名单。

### 5.4 手写 HS256 vs 生产级 JWT 库（`jose` / `@fastify/jwt`）
本课在 P3 中用约 120 行零依赖 `node:crypto` 代码（完整工具文件 `src/security/jwt.ts` 共 136 行，含 Refresh Token 哈希工具）手写了 HS256 签发与验签，目的是彻底破除“JWT 是黑盒魔法”的幻觉。进入中大型生产项目或需要跨微服务公私钥验签（`RS256` / `ES256` + JWKS 密钥轮换）时，推荐直接使用社区严格审计的 `jose` 或 `@fastify/jwt`（但你今天学到的 `alg` 白名单、强密钥 Fail-Fast、短命 Access + 轮换 Refresh 铁律 100% 通用）。

---

## 6. 实战项目集成（`projects/p3-bookmark-api-service/`）

现在我们把这套工业级认证与归属隔离体系完整接入 `projects/p3-bookmark-api-service`。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `prisma/schema.prisma` | `User` 新增 `passwordHash`；新增 `RefreshToken` 表（`tokenHash @unique`、`familyId` 索引、`onDelete: Cascade`） |
| `新增` | `prisma/migrations/20261219000000_add_user_auth_and_refresh_tokens/migration.sql` | 规范增量 SQL 迁移脚本 |
| `修改` | `.env.example`、`src/config/env.ts` & `.test.ts` | 新增 `JWT_ACCESS_SECRET`（≥32 字符，**生产环境强制显式配置且禁止使用开发默认值**）、`JWT_ACCESS_TTL_SECONDS`、`REFRESH_TOKEN_TTL_DAYS` Fail-Fast 校验 |
| `修改` | `src/errors/problem-details.ts` & `.test.ts` | 新增 `UnauthorizedError (401)` 与 `EmailAlreadyRegisteredError (409)` |
| `新增` | `src/security/password.ts` & `.test.ts` | `scrypt` 随机盐慢哈希 + `timingSafeEqual` 校验 |
| `新增` | `src/security/jwt.ts` & `.test.ts` | HS256 Access Token 签发/严格验签 + 32 字节 Refresh Token 生成与 `SHA-256` 哈希 |
| `新增` | `src/types/auth.ts`、`src/schemas/auth-schemas.ts` | 认证类型、入参 Zod 校验（邮箱自动转小写、密码 ≥8 位含字母与数字）与白名单出参 DTO（剔除 `passwordHash`） |
| `新增` | `src/repositories/auth-repository.ts`、`prisma-auth-repository.ts` & `.test.ts` | 双实现认证仓储（内存 + Prisma 6），支持 `P2002` 转 `409`、原子条件消费 `revokeRefreshTokenIfActive` 防并发重放竞态与按家族吊销 |
| `新增` | `src/services/auth-service.ts` | 注册、防枚举登录、Refresh Rotation + Reuse Detection 整族吊销、登出与 `/me` |
| `新增` | `src/plugins/authenticate.ts`、`src/routes/auth.ts` | 全局 `fp()` 认证钩子 `app.requireAuth`（扩展 `request.authUser`）与 `/api/auth/*` 路由 |
| `修改` | `src/repositories/bookmark-repository.ts`、`prisma-bookmark-repository.ts`、`src/services/bookmark-service.ts`、`src/routes/bookmarks.ts`、`src/app.ts`、`src/index.ts` | 移除临时默认用户，全面启用 `requireAuth` 与 `userId` 私有书签归属隔离，同步升级全部测试与 `README.md` |

### 关键实现解析

#### 1. Prisma Schema 演进（`prisma/schema.prisma`）
我们给 `User` 增加 `passwordHash`，并新增 `RefreshToken` 模型专门持久化刷新令牌哈希与家族编号：

```prisma
model User {
  id            String         @id @default(cuid())
  email         String         @unique
  name          String
  passwordHash  String         @map("password_hash")
  createdAt     DateTime       @default(now()) @map("created_at")
  updatedAt     DateTime       @updatedAt @map("updated_at")
  bookmarks     Bookmark[]
  refreshTokens RefreshToken[]

  @@map("users")
}

model RefreshToken {
  id        String    @id @default(cuid())
  userId    String    @map("user_id")
  tokenHash String    @unique @map("token_hash")
  familyId  String    @map("family_id")
  expiresAt DateTime  @map("expires_at")
  revokedAt DateTime? @map("revoked_at")
  createdAt DateTime  @default(now()) @map("created_at")
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([familyId])
  @@map("refresh_tokens")
}
```

#### 2. 全局认证插件（`src/plugins/authenticate.ts`）
回想 `L20` 学过的 Fastify 封装规则：因为 `/api/auth/me` 和 `/api/bookmarks/*` 都需要复用同一个 `app.requireAuth` 钩子，所以认证插件必须用 `fastify-plugin`（`fp()`）打破封装，并通过 TypeScript 模块声明（`declare module "fastify"`）让 `request.authUser` 获得完整的编译期类型提示：

```ts
declare module "fastify" {
  interface FastifyRequest {
    authUser: AuthenticatedUser | null;
  }

  interface FastifyInstance {
    requireAuth: (request: FastifyRequest) => Promise<void>;
  }
}
```

#### 3. 私有书签归属隔离（`src/routes/bookmarks.ts` & `src/repositories/prisma-bookmark-repository.ts`）
在 `bookmarkRoutes` 插件顶层挂上一行 `app.addHook("preHandler", app.requireAuth)`，所有书签接口自动受保护；随后每一条读写删查都把 `request.authUser.userId` 透传到仓储层：
- `findPage`：`andConditions` 第 1 条永远固定 `{ userId }`；
- `findById`：`findFirst({ where: { id, userId }, include: BOOKMARK_INCLUDE })`；
- `updateById` / `deleteById`：`where: { id, userId }`，不属于当前用户时 Prisma 抛 `P2025` 被映射为 `null`/`false`，服务层统一抛 `404 BOOKMARK_NOT_FOUND`。

### 项目级验收命令与预期输出
在仓库根目录依次执行：

```powershell
# 1. 校验本课两个最小化 Demo
pnpm run verify:lesson -- L23

# 2. 校验 P3 Prisma Schema 并重新生成客户端
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate
pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate

# 3. 执行 P3 严格类型检查与全套离线测试
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

预期看到 8 套测试文件、30 条离线测试全部通过（1 条可选真实 PostgreSQL 集成测试 `test:pg` 在未设置 `RUN_PG_TESTS=1` 时自动跳过）：

```text
 ✓ src/errors/problem-details.test.ts (4 tests)
 ✓ src/config/env.test.ts (6 tests)
 ✓ src/repositories/prisma-auth-repository.test.ts (2 tests)
 ✓ src/utils/cursor.test.ts (2 tests)
 ✓ src/security/jwt.test.ts (3 tests)
 ✓ src/repositories/prisma-bookmark-repository.test.ts (5 tests)
 ✓ src/security/password.test.ts (2 tests)
 ↓ src/repositories/prisma-bookmark-repository.pg.test.ts (1 test | 1 skipped)
 ✓ src/app.test.ts (6 tests)

 Test Files  8 passed | 1 skipped (9)
      Tests  30 passed | 1 skipped (31)
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：调用 `crypto.timingSafeEqual` 时报错 `RangeError [ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH]: Input buffers must have the same byte length`？
- **根因解析**：`timingSafeEqual` 为了保证耗时恒定，不支持长度不同的两个 `Buffer`。当客户端传来的 JWT 签名或数据库里损坏的密码哈希长度不对时，直接调用就会抛出未捕获异常。
- **一步步修复法**：
  1. 在调用 `timingSafeEqual(a, b)` 之前，先加一行守卫：`if (a.length !== b.length) return false;`；
  2. 注意在 `L23-D01` 和 P3 的 `src/security/password.ts` / `jwt.ts` 中，我们都严格保留了这个长度守卫。

### Q2：已经注册登录拿到 `accessToken`，为什么请求 `GET /api/bookmarks` 还是报 `401 MISSING_ACCESS_TOKEN` 或 `INVALID_AUTHORIZATION_HEADER`？
- **根因解析**：HTTP 标准 Bearer 认证要求请求头键名为 `Authorization`，值必须严格写成 `Bearer <空格><accessToken>`。新手最常漏写前面的 `Bearer ` 前缀，或者把 Token 放进了错误的 Header 名（如 `token`）。
- **一步步修复法**：
  1. 检查请求头是否完整写成 `Authorization: Bearer eyJhbGci...`；
  2. 如果响应里返回 `code: "ACCESS_TOKEN_EXPIRED"`，说明 15 分钟有效期已到，调用 `POST /api/auth/refresh` 换取新的 `accessToken` 即可。

### Q3：明明没有黑客攻击，为什么前端页面刚一刷新就报 `401 TOKEN_REUSE_DETECTED` 把用户踢下线了？
- **根因解析**：页面初始化时同时发了多个接口（如 `/api/auth/me` 和 `/api/bookmarks`），如果两个请求同时发现 Access Token 过期，又各自独立拿着同一个旧 `RT1` 去调 `POST /api/auth/refresh`，第 1 个成功把 `RT1` 轮换作废了，第 2 个毫秒后到达就会被服务端判定为“重放已作废的 `RT1`”而触发整族吊销！
- **一步步修复法**：
  1. 在前端统一 HTTP 封装层维护一个模块级的 `refreshPromise: Promise<TokenPair> | null`；
  2. 当多个请求同时遇到 `401 ACCESS_TOKEN_EXPIRED` 时，共享同一个正在进行的 `refreshPromise`，等新令牌回来后再一并重放原业务请求。

### Q4：执行 `prisma validate` 报错 `P1012: Environment variable not found: DATABASE_URL`，或者改完 `schema.prisma` 后 TS 报 `User` 上不存在 `passwordHash`？
- **根因解析**：`prisma/schema.prisma` 中写了 `url = env("DATABASE_URL")`，本地没有 `.env` 文件时 Prisma CLI 会因找不到变量报 `P1012`；此外修改 Schema 后必须重新执行 `prisma generate`，生成的客户端类型文件才会包含新列和新表。
- **一步步修复法**：
  1. 在终端临时导出 `DATABASE_URL`（或复制 `.env.example` 为 `.env`）；
  2. 依次运行 `pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate` 与 `db:generate`，再跑 `typecheck` 即可。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：为什么不能直接用 `SHA-256` 存密码，却可以用 `SHA-256` 存数据库里的 Refresh Token？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为人类密码的随机熵极低、容易被字典和 GPU 暴力猜解，必须用带随机盐的内存困难型慢哈希（如 `scrypt` / `Argon2id`）；而 Refresh Token 是服务端用 `randomBytes(32)` 生成的 256-bit 真随机数，无法暴力猜解，使用高速单向 `SHA-256` 既防拖库泄露明文，又保持高并发刷新性能。
- **原理解析**：安全方案要匹配威胁模型——对低熵密码要抗暴力破解（慢 + 随机盐），对高熵随机令牌只需防数据库明文泄露（单向哈希即可）。

</details>

**题 2**：某开发者觉得“JWT 看起来是一串乱码，外人看不懂”，于是把用户的手机号、家庭住址和内部权限规则全放进了 JWT Payload，并把有效期设成 30 天。请指出这会引发哪 2 个严重问题？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：
  1. **敏感信息裸奔**：JWT Payload 只是 `Base64URL` 编码而非加密，任何人用 `Buffer.from(payload, "base64url").toString("utf8")` 或浏览器 `atob()` 1 秒就能还原明文；
  2. **无法主动吊销**：无状态 JWT 在 30 天过期前无法靠服务端单方面作废，用户退出登录、改密码或令牌被盗后，攻击者在长达 30 天内仍能合法调用接口。
- **原理解析**：JWT 只应放最小非敏感身份声明（如 `sub`、`iat`、`exp`），且 Access Token 应保持短命（如 15 分钟），配合服务端可吊销的 Refresh Token 轮换使用。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 AI 生成的 Fastify 认证中间件藏着 **3 处严重安全漏洞**，请逐一指出并说明怎么修：

```ts
const JWT_SECRET = process.env.JWT_SECRET || "secret123";

function badAuthMiddleware(authHeader: string) {
  const token = authHeader.replace("Bearer ", "");
  const [, payloadPart] = token.split(".");
  const payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  return { userId: payload.sub, secretUsed: JWT_SECRET };
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处高危漏洞**：
  1. **硬编码弱默认密钥**：`|| "secret123"` 在生产环境忘记配环境变量时会静默启用弱密钥，任何人都能伪造任意用户的合法 JWT；应像 P3 `env.ts` 一样在生产环境 Fail-Fast 强制要求 ≥32 字符强密钥。
  2. **只解码不验签、未校验算法与过期时间**：完全没有校验 `header.alg === "HS256"`、没有用 `timingSafeEqual` 验证 HMAC 签名、也没检查 `exp` 是否过期，攻击者随便改 `payload.sub` 就能冒充任何人！
  3. **未校验格式与把密钥透传到返回值**：`payloadPart` 可能为 `undefined` 导致崩溃，更绝不该把 `JWT_SECRET` 放到任何返回对象中。
- **推荐修复写法**：使用本课 `src/security/jwt.ts` 中的 `verifyAccessToken(rawToken, { secret })` 完整执行格式检查、算法白名单、恒定时间验签、Zod Payload 校验与 `exp` 检查。

</details>

**题 4**：下面的书签删除路由已经加了 `preHandler: app.requireAuth`，为什么依然存在严重安全漏洞？应该如何修复？

```ts
app.delete("/:id", { preHandler: app.requireAuth }, async (request, reply) => {
  const { id } = bookmarkParamsSchema.parse(request.params);
  const deleted = await prisma.bookmark.delete({ where: { id } });
  return reply.code(204).send(deleted);
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：存在典型的 **BOLA / IDOR 越权漏洞**！路由只验证了“调用者已登录”，却没有把当前登录用户的 `request.authUser.userId` 放进删除条件 `where` 中。任何注册用户 B 只要拿到用户 A 的书签 `id`，就能合法把用户 A 的数据删掉。此外 `204 No Content` 不应发送响应体，且直接把未捕获的 `P2025` 暴露也不够规范。
- **推荐修复写法**：在仓储层使用 `where: { id, userId }` 联合条件执行删除，命中 `P2025` 时返回 `false`，服务层统一抛出 `404 BookmarkNotFoundError`（不泄露他人 ID 存在性），路由返回 `reply.code(204).send()`。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：如果要在 P3 中新增一个“修改密码”接口 `POST /api/auth/change-password`（需登录，请求体 `{ currentPassword, newPassword }`），请推演 `AuthRepository` 和 `AuthService` 需要完成哪 4 个关键步骤，才能保证“改完密码后，所有已经登录的旧设备都被安全踢下线”？

<details>
<summary>点击展开参考思路与实现示例</summary>

- **4 步拆解思路**：
  1. **强校验入参**：路由挂 `preHandler: app.requireAuth`，用 Zod 校验 `currentPassword` 非空、`newPassword` 满足强度规则且不能与 `currentPassword` 相同；
  2. **验证旧密码**：按 `request.authUser.userId` 查出用户，调用 `verifyPassword(currentPassword, user.passwordHash)`，失败抛出 `401 INVALID_CREDENTIALS`；
  3. **更新新密码哈希**：用 `hashPassword(newPassword)` 生成新的随机盐 `scrypt` 哈希写入数据库；
  4. **吊销该用户全部 Refresh Token**：在 `AuthRepository` 新增 `revokeAllUserRefreshTokens(userId, revokedAt)`（Prisma 中对应 `prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt } })`），一次性作废该名下所有设备的刷新会话，并可选择仅给当前设备签发一套全新令牌对或要求重新登录。

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **密码只存慢哈希不存明文**：随机 16 字节盐 + `scrypt`/Argon2id/Bcrypt 慢哈希 + `timingSafeEqual`（带前置长度守卫），绝不用 `MD5`/`SHA-256` 存用户密码。
2. **JWT 透明防伪不保密**：`Base64URL` 不是加密，Payload 绝不放敏感数据；服务端必须锁死算法白名单（防 `alg: "none"`）、验签名、查 `exp`，绝不能只 decode 不 verify。
3. **双 Token 各司其职**：短命 Access Token 负责无状态高频鉴权，长命 Refresh Token 只存 `SHA-256` 哈希、每次刷新轮换（Rotation），一旦检测到旧令牌重放立刻吊销整族 `familyId`。
4. **登录不等于越权免疫**：认证（401）只管“你是谁”，所有私有资源的读写删查都必须强制绑定 `userId`（防 BOLA/IDOR），跨用户访问统一返回 `404`。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 密码哈希与加盐（Password Hashing / Salt / `scrypt` / Argon2 / Bcrypt） | 密码混随机盐经单向慢哈希存库，防明文泄露、彩虹表撞库与 GPU 暴力破解 |
| 时序攻击与恒定时间比较（Timing Attack / `timingSafeEqual`） | 固定遍历全字节比对，杜绝 `===` 提前退出产生的纳秒级侧信道泄露 |
| JSON Web Token（JWT / Header / Payload / Signature / HS256） | 三段点分无状态令牌；前两段是透明 Base64URL 编码，靠第三段防伪签名防篡改 |
| 访问令牌与刷新令牌（Access Token / Refresh Token） | Access 短命无状态做日常鉴权，Refresh 长命哈希入库专门用来换发新令牌 |
| 令牌轮换与重放检测（Rotation / Reuse Detection / Token Family） | 每次刷新作废旧令牌发新令牌；若旧令牌被再次提交则判定被盗，立即吊销整族 |
| 认证与授权（AuthN vs AuthZ） | 认证回答“你是谁”（401），授权回答“你能动哪份数据” |
| 越权访问与对象级归属校验（BOLA / IDOR / Ownership Check） | 防止已登录用户操作他人私有数据，所有查询修改删除必须强绑定 `userId` |
| 跨源资源共享（CORS） | 浏览器跨源访问控制机制，带凭据时后端必须显式白名单而不能写 `*` |
| 跨站请求伪造与 `HttpOnly`/`SameSite` Cookie（CSRF） | 恶意站借自动携带的 Cookie 伪造请求；`HttpOnly` 防 XSS 偷取，`SameSite` 防跨站携带 |
| 账号枚举防护（Account Enumeration Protection） | 登录失败统一返回 `401` 且不存在邮箱补做虚拟慢哈希，防批量探测已注册邮箱 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期 · 安全红线专项审查）

AI 生成认证与安全代码时，最容易照搬网上过时博客，写出极其危险的“看起来能跑、上线就穿帮”的漏洞代码。**把下面这份《AI 认证代码 6 条安全红线审查清单》存成你的固定 Prompt 模板**：

- **推荐这样用 AI（绿灯行为 · 认证安全专项 Code Review Prompt）**：
  > “我正在审查一段 TypeScript + Fastify 5 + Prisma 6 认证与业务路由代码。请严格按以下 6 条安全红线逐行审计，并直接指出对应代码行与修复方案：
  > 1. **密钥管理**：是否存在硬编码密钥或 `process.env.JWT_SECRET || "dev-secret"` 导致生产环境降级？是否通过 Zod Fail-Fast 强校验长度 ≥32 字符？
  > 2. **密码存储**：是否使用了 `scrypt`/Argon2id/Bcrypt + 每次独立随机盐 + `timingSafeEqual`（含长度守卫），严禁明文或 `MD5`/`SHA-256`？
  > 3. **JWT 验签**：是否锁死了签名算法白名单（防范 `alg: "none"`）、验证了签名与 `exp` 过期时间？Payload 是否不含敏感信息？
  > 4. **Refresh Token 治理**：数据库是否只存 Refresh Token 的哈希而非明文？是否实现了轮换（Rotation）、登出吊销以及重放检测（Reuse Detection）？
  > 5. **防泄露与防枚举**：所有用户出参 DTO 是否严格剔除了 `passwordHash`？登录失败是否统一返回相同错误文案防范邮箱枚举？
  > 6. **归属隔离（BOLA/IDOR）**：所有私有资源（如 `/api/bookmarks`）的列表、详情、修改、删除是否在数据库查询条件中强制绑定了当前登录用户的 `userId`？”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 直接复制 AI 生成的认证中间件上线，却不亲自写一条“用户 B 试图删用户 A 书签返回 404”的自动化越权测试；
  - ❌ 为了图省事让 AI 把 `JWT_ACCESS_SECRET` 写成代码里的常量，或把 Access Token 有效期改成 `"365d"`。

### 下节预告
现在 `projects/p3-bookmark-api-service` 已经是一个安全基线完备、支持多用户认证与私有书签隔离的真实后端服务了！但如果要交给前端同事或第三方团队对接，光靠口头说“接口路径和字段长这样”极易扯皮；此外我们还需要把全套接口收口到可自动验证的集成测试闭环中。下一课 **`L24`：OpenAPI 契约文档与后端集成测试闭环（P3 验收）**，我们将从 Zod 与 Fastify 路由自动生成 OpenAPI 3.1 文档与交互式 Swagger UI，完成端到端集成测试闭环，并正式为 **P3 实战项目结项验收**！下节课见！
