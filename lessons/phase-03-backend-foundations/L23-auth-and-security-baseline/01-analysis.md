# Step 1 单课深度分析文档：`L23` - `认证与安全基线：密码哈希、JWT 与 Refresh Token 机制`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程` |
| **课号与目录** | `L23` / `lessons/phase-03-backend-foundations/L23-auth-and-security-baseline/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service` |
| **前序依赖课程** | `L19`（HTTP 请求头 `Authorization`、状态码 `401`/`403`/`404`）、`L20`（Fastify `preHandler` 钩子、插件封装 `fp()`、环境变量 Zod Fail-Fast）、`L21`（Prisma 建模、外键、`@unique`、`migrate`）、`L22`（Zod 入参/出参 DTO 裁剪、RFC 7807 `application/problem+json`、`Base64URL` 编码概念） |
| **本课明确不讲（Scope Out）** | OAuth 2.0 / OIDC 第三方社交登录（Google/GitHub 登录）、非对称 RSA/ECDSA 公私钥轮换（JWKS）、企业级多角色 RBAC/ABAC 权限矩阵与审计日志（留待 `L27`）、多租户 `tenantId` 隔离与 `AsyncLocalStorage`（留待 `L34`）、OpenAPI 安全方案文档与真实库端到端集成测试闭环（留待 `L24`） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能用自己的话向别人讲清**密码明文/MD5 存储的致命风险**，以及“随机盐（Salt）+ 内存困难型慢哈希（`scrypt`/Argon2/Bcrypt）+ 防时序攻击比较（`timingSafeEqual`）”如何共同守住密码库。
2. 能手工拆解一个 JWT 字符串的 `Header.Payload.Signature` 三段结构，亲手验证 **Base64URL 编码不是加密**、篡改 Payload 必然导致验签失败，并识别 `alg: "none"` 降级与硬编码弱密钥陷阱。
3. 能解释 **Access Token（短命无状态）+ Refresh Token（长命服务端哈希存储 + 轮换 Rotation + 重放检测 Reuse Detection）** 的协同流程，并说出它比“单一长命 JWT”安全在哪里。
4. 能在 `projects/p3-bookmark-api-service` 中完成 Prisma Schema 迁移与认证模块接入（注册、登录、Token 刷新、登出、`/api/auth/me` 及私有书签归属隔离），通过 `pnpm run verify:lesson -- L23` 与 P3 全套自动化测试。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：密码存储防线\n明文/MD5 危机 -> 随机盐 + scrypt 慢哈希 + timingSafeEqual"] --> K2["核心点 2：JWT 原理与防篡改\nHeader.Payload.Signature + Base64URL 透明性 + HS256 验签"]
  K2 --> K3["核心点 3：双 Token 与轮换机制\n短命 Access Token + 长命 Refresh Token 哈希入库 + Rotation/Reuse Detection"]
  K3 --> K4["核心点 4：私有资源归属隔离与 Web 安全基线\nBOLA/IDOR 防越权 + CORS/XSS/CSRF/Cookie 权衡"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 密码存储安全：明文/快速哈希陷阱、随机盐、`scrypt`/Argon2/Bcrypt 慢哈希与 `timingSafeEqual` | `L3 反直觉陷阱` | 生活类比（榨汁机不可逆 + 每杯加随机调料）+ 独立 Demo + 改错实验 | `是（L23-D01）` |
| 2 | JWT 结构解剖与验签机制：Base64URL 透明性、HMAC-SHA256 签名、`alg: "none"` 与密钥安全 | `L3 反直觉陷阱` | 生活类比（防伪钢印通行证）+ 结构图解 + 独立 Demo + 改错实验 | `是（L23-D02）` |
| 3 | 双 Token 与 Refresh Token 轮换（Rotation）及重放检测（Reuse Detection） | `L2 抽象模型` | 生活类比（15 分钟园区手环 + 一次性换票存根）+ Mermaid 时序图 + 独立 Demo | `是（L23-D02）` |
| 4 | 认证（Authentication）vs 授权（Authorization）与 BOLA/IDOR 私有书签归属隔离 | `L2 抽象模型` | 生活类比（小区门禁 vs 刷自己家门锁）+ P3 实战代码落地与越权测试 | `否（直入 P3 实战）` |
| 5 | Web 安全基线直觉：CORS、`HttpOnly`/`SameSite` Cookie vs `localStorage`、XSS/CSRF/SQL 注入速查 | `L1 基础事实` | 对比速查表 + 场景化防护原则 | `否` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：把“哈希（Hash）”和“加密（Encryption）”混为一谈，以为密码存进数据库后还能解密还原
- **错误直觉**：很多新手以为后端把密码“加密”存库，登录时再“解密”出来和用户输入比对，甚至以为用 `MD5` 或 `SHA-256` 算一遍就足够安全。
- **高频卡壳场景**：看到数据库里只存了 `scrypt$...` 一串乱码，困惑“不解密怎么知道用户输入对不对？”；或者用固定盐/无盐 SHA-256 导致两个用 `123456` 的用户密文完全相同，被彩虹表秒破。
- **生活化类比**：加密像**带钥匙的保险箱**（能锁进去也能开箱拿出来）；哈希像**把水果放进榨汁机**（单向不可逆，绝不可能把苹果汁变回完整苹果）。验证密码不是把果汁变回苹果，而是把用户刚递来的苹果再榨一杯，看两杯果汁是否完全一致；**加盐（Salt）** 就像给每位用户随机加一小撮不同编号的食用色素，即使两人都用红富士苹果（相同密码），榨出的颜色也截然不同；**慢哈希（`scrypt`/Argon2/Bcrypt）** 则是故意把榨汁机调慢到 50 毫秒一杯——正常人登录几乎无感，但黑客每秒猜 10 亿次密码的暴力破解直接瘫痪。
- **类比边界提醒**：真实密码哈希还需要防范**时序攻击（Timing Attack）**——普通 `===` 遇到第一个不同字符就提前返回，微秒级耗时差可能被统计推测；必须使用恒定时间的 `crypto.timingSafeEqual`。

### 盲区 2：以为 JWT 是“加密的”，把密码或敏感信息直接塞进 Payload
- **错误直觉**：看到 JWT 是一长串乱码 `eyJhbGci...`，以为外人看不懂里面的内容，于是放心地把邮箱、手机号甚至权限敏感细节全塞进 Payload，或者在后端只做 `decode` 不做 `verify` 验签。
- **高频卡壳场景**：前端或测试脚本在浏览器控制台一行 `atob()` 就把 JWT 中间段完整解出了明文 JSON，大吃一惊；或者误以为改了 Payload 里的 `role: "admin"` 只要重新 Base64 就能骗过服务器。
- **生活化类比**：JWT 不是密封信封，而是**带防伪激光钢印的透明塑封工作证**。任何人拿起来都能直接看清证件上的姓名、工号和过期时间（Payload 是公开透明的 Base64URL 编码），但只要有人试图涂改工号，就必须伪造只有保安室掌握秘钥才能压出的激光钢印（Signature），门禁刷卡时立刻报警。
- **类比边界提醒**：因为任何拿到工作证的人都能在过期前刷卡进入，JWT 一旦签发在过期前无法“凭空撤回”，所以 Access Token 的有效期必须很短（如 15 分钟），不能靠它单独支撑长期登录态。

### 盲区 3：觉得“既然 Access Token 过期了能用 Refresh Token 换新的，那直接把 Access Token 有效期设成 30 天不就省事了吗？”
- **错误直觉**：不理解为什么要搞两张 Token 来回折腾，觉得多一张表、多一个 `/refresh` 接口纯属过度设计。
- **高频卡壳场景**：直接签发 30 天有效的无状态 JWT 后，发现“点击退出登录”或“账号被盗改密码”时，旧 JWT 在未来 30 天内依然有效，完全拦不住！
- **生活化类比**：Access Token 是游乐园的**15 分钟快速通道手环**（玩每个项目扫一下就行，不用每次回大门查电脑），Refresh Token 是**带防伪编号的一次性换票存根**（平时锁在保险柜里，只有手环过期才去大门换新手环）。一旦用户点击“退出”或后台发现有人拿**已经用过的旧存根**重复来换票（说明存根被复印偷走了！），大门立刻作废这一整组存根，小偷手里的新旧手环最多 15 分钟就全部失效。
- **类比边界提醒**：数据库中绝不能存 Refresh Token 明文，必须存它的 `SHA-256` 哈希值（因为高熵随机 256-bit 令牌本身不怕彩虹表，快速单向哈希即可在库泄露时防止直接冒用）。

### 盲区 4：以为“路由加了登录校验（`401`）”就安全了，忽略了“登录用户 A 偷删用户 B 的书签”（BOLA / IDOR）
- **错误直觉**：在 `/api/bookmarks` 加上 `requireAuth` 后，心想“必须登录才能调用，已经很安全了”，于是在 `GET /api/bookmarks/:id` 或 `DELETE /api/bookmarks/:id` 里继续只按 `where: { id }` 查库。
- **高频卡壳场景**：用户 B 拿着自己合法的 Access Token，猜出或拿到用户 A 的书签 ID `bm_0001`，直接 `DELETE /api/bookmarks/bm_0001` 竟然返回 `204` 把别人数据删光了！
- **生活化类比**：认证（Authentication）是**小区大门口刷业主卡确认你是本小区住户**；授权与归属校验（Authorization / Ownership）是**坐电梯到自己楼层，用自己家钥匙开自己家门**。如果只查大门门禁不查房门归属，任何业主都能进邻居家里搬东西！
- **类比边界提醒**：当用户 B 尝试访问不属于自己的书签 ID 时，企业级私有资源 API 通常返回 `404 Not Found` 而非 `403 Forbidden`，避免通过状态码差异向攻击者泄露“这个 ID 确实存在且属于某个其他用户”（防止资源存在性枚举）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均仅依赖 Node.js 22 原生 `node:crypto`（零第三方原生 C++ 构建依赖），在 Windows / macOS / Linux 下 100% 确定性离线运行。

### Demo 1：`demos/L23-D01-password-hash-and-timing/`
- **包名**：`@ts-expert/demo-l23-d01-password-hash-and-timing`
- **单一教学目标**：用直观对比实验证明“无盐快速哈希为何被秒破”与“随机盐 + `scrypt` 慢哈希 + `timingSafeEqual` 如何守住密码安全”。
- **剥离的噪音与预计规模**：无 HTTP、无数据库、无 Fastify，纯 `node:crypto` 函数对比，核心代码预计 `95–115` 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L23`
- **预期输出结构**：
  - `[实验 1] 反面教材：无盐 SHA-256 导致同密码撞库`（展示 Alice 与 Bob 同密码产生完全相同摘要，及单次耗时 `< 1ms` 的极速风险）
  - `[实验 2] 正面工程实践：随机 16 字节盐 + scrypt 慢哈希`（展示同密码两次哈希产出完全不同密文，记录单次真实毫秒级耗时，验证正确密码 `true` / 错误密码 `false`）
  - `[实验 3] 恒定时间比对守卫（timingSafeEqual）`（验证等长比对安全通过、格式损坏/长度不匹配时安全返回 `false` 而不抛异常）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：把 `hashPassword` 中 `randomBytes(16)` 临时替换成固定字节 `Buffer.from("00112233445566778899aabbccddeeff", "hex")`，运行 `start`。
  - **实验 1 预期触发**：输出中 Alice 与 Bob 两个人的哈希密文变成完全一致（`相同密码哈希是否碰撞: true`）。
  - **实验 1 教学领悟**：彻底明白“盐必须每次独立随机生成并与哈希一并存储”，否则固定盐等于没加盐。
  - **实验 2 动作**：临时删除 `verifyPassword` 中 `if (derived.length !== expected.length) return false;` 的长度守卫，让测试分支传入截短的伪造哈希，运行 `start`。
  - **实验 2 预期触发**：Node.js 抛出真实异常 `RangeError [ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH]: Input buffers must have the same byte length`。
  - **实验 2 教学领悟**：明白 `timingSafeEqual` 为保证恒定时间比较而强制要求两个 Buffer 字节长度相等，工程代码必须先检查长度。

### Demo 2：`demos/L23-D02-jwt-tamper-and-refresh-rotation/`
- **包名**：`@ts-expert/demo-l23-d02-jwt-tamper-and-refresh-rotation`
- **单一教学目标**：手工解剖 JWT 三段结构并现场演练 Payload 篡改拦截、`alg: "none"` 降级攻击防御，以及 Refresh Token 轮换（Rotation）与重放检测（Reuse Detection）。
- **剥离的噪音与预计规模**：无 HTTP、无数据库，用纯内存 `Map` 模拟 Refresh Token 表与手写零依赖 HS256 JWT 工具，核心代码预计 `105–120` 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L23`
- **预期输出结构**：
  - `[实验 1] 解剖 JWT 三段式：Base64URL 是编码而非加密`（解码并打印 Header 与明文 Payload，验签合法通过）
  - `[实验 2] 篡改攻击与 alg: "none" 降级攻击拦截`（将 Payload 中 `role: "user"` 篡改为 `"admin"` 保留原签名 → 验签拒绝；构造 `alg: "none"` 空签名令牌 → 验签拒绝）
  - `[实验 3] Refresh Token 轮换（Rotation）与盗用重放检测（Reuse Detection）`（初始发放 RT1 → 正常轮换为 RT2 且 RT1 标记已用 → 模拟黑客重放旧 RT1 → 触发 `TOKEN_REUSE_DETECTED` 并吊销整族 `familyId` → 后续使用 RT2 也被拦截强制重登）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1 动作**：在 `verifyHs256Jwt` 中故意注释掉签名比对 `timingSafeEqual` 检查，运行 `start`。
  - **实验 1 预期触发**：实验 2 中篡改后的伪造令牌 `role: "admin"` 竟然被验签放行（`伪造 admin 竟然验签通过!`）。
  - **实验 1 教学领悟**：深刻理解为什么后端绝对禁止只 `JSON.parse(base64urlDecode(payload))` 而不验签。
  - **实验 2 动作**：在 `rotateRefreshToken` 中故意注释掉发现旧 Token 重放时调用的 `revokeFamily(record.familyId)`，运行 `start`。
  - **实验 2 预期触发**：虽然旧 RT1 被拒，但整族未吊销，后续 RT2 依然可以继续换出 RT3（风险窗口未关闭）。
  - **实验 2 教学领悟**：彻底理解“轮换 + 家族级重放吊销”如何将 Refresh Token 被盗的危害瞬间止损。

---

## 6. 实战项目增量规划（`projects/p3-bookmark-api-service`）

- **目标项目**：`projects/p3-bookmark-api-service/`
- **拟新增/修改文件清单**：
  - `[修改]` `prisma/schema.prisma` — `User` 新增 `passwordHash` 与 `refreshTokens` 关联；新增 `RefreshToken` 模型（`id`, `userId`, `tokenHash @unique`, `familyId`, `expiresAt`, `revokedAt?`, `createdAt`，索引 `userId`、`familyId`）
  - `[新增]` `prisma/migrations/20261219000000_add_user_auth_and_refresh_tokens/migration.sql` — 规范的增量 SQL 迁移剧本，并执行 `pnpm --filter @ts-expert/p3-bookmark-api-service run db:generate` 更新客户端类型
  - `[修改]` `.env.example`、`src/config/env.ts`、`src/config/env.test.ts` — 新增 `JWT_ACCESS_SECRET`（至少 32 字符，生产环境严禁缺失或使用开发占位密钥）、`JWT_ACCESS_TTL_SECONDS`（默认 `900` = 15 分钟）、`REFRESH_TOKEN_TTL_DAYS`（默认 `7` 天）Fail-Fast 校验
  - `[修改]` `src/errors/problem-details.ts` & `.test.ts` — 新增 `UnauthorizedError (401)`、`EmailAlreadyRegisteredError (409)` 等 RFC 7807 领域错误
  - `[新增]` `src/security/password.ts` & `.test.ts` — 基于 `node:crypto` `scrypt` + 16 字节随机盐 + `timingSafeEqual` 的密码哈希与校验
  - `[新增]` `src/security/jwt.ts` & `.test.ts` — 基于 `node:crypto` HS256 + `timingSafeEqual` + Zod Payload 校验的 Access Token 签发与验签，以及 32 字节随机 Refresh Token 生成与 `SHA-256` 哈希工具
  - `[新增]` `src/types/auth.ts`、`src/schemas/auth-schemas.ts` — 认证领域类型、注册/登录/刷新/登出入参 Zod 校验与出参 `authUserResponseSchema`（严禁泄露 `passwordHash`）
  - `[新增]` `src/repositories/auth-repository.ts` — `AuthRepository` 接口与 `InMemoryAuthRepository`（支持用户创建/按邮箱查/按 ID 查、Refresh Token 存储/按哈希查/原子轮换/按家族吊销）
  - `[新增]` `src/repositories/prisma-auth-repository.ts` & `.test.ts` — `PrismaAuthRepository` 与最小强类型 `AuthPrismaClient` 契约及离线单测
  - `[新增]` `src/services/auth-service.ts` — 注册（邮箱归一化小写、唯一冲突 `409`）、登录（统一 `401 INVALID_CREDENTIALS` 防邮箱枚举）、刷新（Rotation + Reuse Detection 吊销整族）、登出（吊销对应 Refresh Token 家族）、获取当前用户信息
  - `[新增]` `src/plugins/authenticate.ts` — 使用 `fp()` 封装的 `authenticatePlugin`（提供 `requireAuth` 钩子解析 `Authorization: Bearer <token>` 并写入 `request.authUser`，通过 TypeScript 模块声明扩展 `FastifyRequest`）
  - `[新增]` `src/routes/auth.ts` — `POST /api/auth/register`、`POST /api/auth/login`、`POST /api/auth/refresh`、`POST /api/auth/logout`、`GET /api/auth/me`
  - `[修改]` `src/types/bookmark.ts`、`src/repositories/bookmark-repository.ts`、`src/repositories/prisma-bookmark-repository.ts`、`src/services/bookmark-service.ts`、`src/routes/bookmarks.ts`、`src/app.ts`、`src/index.ts` — 全面接入 `userId` 归属隔离（移除 `demo@bookmark.local` 临时默认用户），所有 `/api/bookmarks` 接口强制 `requireAuth` 并仅操作当前登录用户的私有书签，跨用户访问统一返回 `404`
  - `[修改]` `src/app.test.ts`、`src/repositories/prisma-bookmark-repository.test.ts`、`src/repositories/prisma-bookmark-repository.pg.test.ts`、`README.md`、`package.json` — 更新既有测试适配认证流，并新增注册/登录/刷新/重放检测/登出/跨用户越权隔离全链路测试
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L23` → 2 个独立 Demo 结构检查、零 `any` 扫描、`typecheck`、`start` 全部退出码 `0`
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate` → Prisma Schema 校验通过
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` → 0 错误
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test` → 全套离线单测与 HTTP 认证/越权集成测试全部通过
  - `pnpm run verify:all` → 全仓回归 0 失败

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 密码哈希与加盐（Password Hashing / Salt / `scrypt` / Argon2 / Bcrypt） | 第 3.1 节 | 把密码单向不可逆地混合随机盐再经慢哈希运算存库，杜绝明文泄露与彩虹表撞库 |
| 时序攻击与恒定时间比较（Timing Attack / `timingSafeEqual`） | 第 3.1 节 | 通过统计字符串逐字节比较的微小耗时差推断秘钥或哈希；`timingSafeEqual` 固定遍历全部字节彻底堵住侧信道 |
| JSON Web Token（JWT / Header / Payload / Signature / HS256） | 第 3.2 节 | 由头、载荷、防伪签名三段点分拼成的无状态身份令牌；前两段是透明 Base64URL 编码，靠签名防篡改 |
| 访问令牌与刷新令牌（Access Token / Refresh Token） | 第 3.3 节 | Access Token 短命（如 15 分钟）用于每次接口鉴权，Refresh Token 长命且哈希存库专门用于换发新 Access Token |
| 令牌轮换与重放检测（Refresh Token Rotation / Reuse Detection / Token Family） | 第 3.3 节 | 每次刷新作废旧 Refresh Token 并签发新令牌；若旧令牌被再次提交则判定泄露，立即吊销同一家族全部令牌 |
| 认证与授权（Authentication / AuthN vs Authorization / AuthZ） | 第 3.4 节 | 认证解决“你是谁”（验证登录身份），授权解决“你能动什么”（校验角色或资源归属） |
| 越权访问与对象级归属校验（BOLA / IDOR / Ownership Check） | 第 3.4 节 | 未核对当前用户是否是目标数据的所有者导致可读写他人私有数据的严重漏洞，必须在查询条件强制绑定 `userId` |
| 跨源资源共享（CORS / `Access-Control-Allow-Origin`） | 第 3.5 节 | 浏览器控制网页能否向不同域名/端口后端发请求的保护规则，后端必须按白名单放行而非盲目 `*` + 凭据 |
| 跨站请求伪造与 `HttpOnly`/`SameSite` Cookie（CSRF / `HttpOnly` / `Secure` / `SameSite`） | 第 3.5 节 | 恶意网站诱导浏览器自动带 Cookie 向目标站发请求；合理配置 `HttpOnly` 防 JS 偷取、`SameSite` 防跨站携带 |
| 账号枚举防护（Account Enumeration Protection） | 第 5.3 节 | 登录失败时不区分“邮箱不存在”和“密码错误”，统一返回相同 `401` 提示，防止攻击者批量探测已注册邮箱 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：JWT 三段结构（`Header.Payload.Signature`）与服务端验签放行/篡改拦截路径图。
  2. `sequenceDiagram`：双 Token 全生命周期时序图（登录签发 → Access Token 访问私有书签 → Access 过期 → Refresh Token 轮换换新 → 黑客重放旧 Refresh Token 触发整族吊销）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. `RangeError [ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH]`：传给 `timingSafeEqual` 的两个 Buffer 长度不等，如何通过前置长度守卫解决。
  2. 请求 `/api/bookmarks` 返回 `401 UNAUTHORIZED`（`缺少合法的 Bearer 令牌`）：忘记在 Header 写 `Authorization: Bearer <token>`（漏掉 `Bearer ` 前缀或空格）。
  3. 刷新 Token 突然报 `401 TOKEN_REUSE_DETECTED` 且手头新 Token 也失效：演示或前端并发发了两次 `/api/auth/refresh` 导致重放保护触发整族吊销的原理与应对。
  4. 在 `prisma migrate` 或 `prisma generate` 后 TS 报 `UserCreateInput` 缺少 `passwordHash`：理解 Schema 新增必填列后如何同步更新客户端与测试数据。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 为什么不能用 `SHA-256` 直接存密码、随机盐和慢哈希各自防什么；② JWT Payload 为什么不能放密码，以及为什么需要 Access + Refresh 双 Token。
  - 排错/读代码题（2 题）：① 找出一段“只用 `Buffer.from(payload, "base64url")` 解码未验签 + 硬编码密钥”的认证中间件漏洞；② 找出一段“已加 `requireAuth` 但 `deleteById(id)` 漏传 `userId`”的 BOLA 越权漏洞并说出为何应返回 `404`。
  - 动手拓展题（1 题）：为 P3 设计 `POST /api/auth/change-password`（修改密码）接口：需校验旧密码、更新新 `scrypt` 哈希并**吊销该用户全部 Refresh Token 家族**以踢掉所有已登录设备。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期 & 路线图专项安全红线）：
  - 给出**《AI 生成认证代码 6 条高危漏洞审查清单》**：① 硬编码密钥/弱默认值；② 明文或快速哈希存密码；③ 只 decode 不 verify 或未锁死 `alg` 允许清单；④ Refresh Token 明文入库或无轮换/无吊销；⑤ 出参 DTO 漏裁剪泄露 `passwordHash`；⑥ 路由加了登录鉴权却漏掉 `userId` 归属隔离（BOLA/IDOR）。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L23-D01`、`L23-D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
