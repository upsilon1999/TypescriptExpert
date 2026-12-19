# Step 1 单课深度分析文档：`L24` - `OpenAPI 契约文档与后端集成测试闭环（P3 验收）`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 3 - Node.js 后端底层原理与轻量级 API 工程`（Phase 3 收官验收课） |
| **课号与目录** | `L24` / `lessons/phase-03-backend-foundations/L24-openapi-and-integration-testing/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service`（**P3 正式结项验收 `ACCEPTED`**） |
| **前序依赖课程** | `L11`（Vitest AAA 单元测试）、`L19`（HTTP 报文与状态码）、`L20`（Fastify 插件封装与请求生命周期）、`L21`（Prisma 6 建模与迁移）、`L22`（Zod 双边界校验、RFC 7807 与游标分页）、`L23`（密码哈希、JWT/Refresh 轮换与私有书签归属隔离） |
| **本课明确不讲（Scope Out）** | ① 从 OpenAPI 自动生成前端 TypeScript SDK 客户端代码（留至 `L35` 全链路类型安全与契约演进）；② 基于真实浏览器的 Playwright 全栈 E2E 测试（留至 `L38` 自动化测试金字塔）；③ GitHub Actions CI 流水线自动门禁与 Docker 多阶段构建（留至 `L40` 容器化与 CI/CD）；④ NestJS `@nestjs/swagger` 装饰器文档生成（留至 `Phase 4`）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能向他人说清“手写接口文档必然过时（契约漂移）”的根因，以及如何以 Zod Schema 作为单一真相源（SSOT）自动编译出标准 OpenAPI 3.1 文档与交互式 Swagger UI。
2. 能独立运行 `L24-D01` 与 `L24-D02` 两个最小化实验室，并通过 4 组动手改错实验（Break-It Lab）亲眼验证契约漂移报错与测试共享状态串味故障。
3. 能用 `fastify.inject()` 编写零端口占用的后端集成测试，并使用独立实例工厂与测试数据清理机制保证测试用例顺序无关、100% 可重复通过。
4. 能为 `projects/p3-bookmark-api-service` 接入 `/docs/json`（OpenAPI 3.1）与 `/docs`（Swagger UI），补全契约测试、端到端集成测试及可选真实 PostgreSQL 测试库集成套件，完成 P3 项目正式结项验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：契约漂移痛点与 OpenAPI 3.1 / JSON Schema"] --> K2["核心点 2：Zod 单一真相源自动生成 OpenAPI 与 Swagger UI"]
  K2 --> K3["核心点 3：fastify.inject() 零端口进程内集成测试原理"]
  K3 --> K4["核心点 4：测试数据隔离策略（防 Flaky Test）与夹具工厂"]
  K4 --> K5["核心点 5：P3 书签 API 契约文档 + 集成测试闭环结项验收"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | 手写文档过时（契约漂移）与 OpenAPI 3.1 规范结构（`paths` / `components.schemas` / `securitySchemes`） | `L1 基础事实` | 生活类比（电子菜单 vs 纸质传单）+ 结构对照表 | 否（融入 D01） |
| 2 | Zod Schema 作为单一真相源自动编译 OpenAPI 3.1 JSON Schema 与防漂移契约校验 | `L2 抽象模型` | 生活类比（建筑施工蓝图自动出户型图）+ Mermaid 图 + 独立 Demo + 改错实验 | **是（`L24-D01`）** |
| 3 | `fastify.inject()` 进程内直通管道原理（为什么比 `listen()` 端口测试更快更稳） | `L2 抽象模型` | 生活类比（机场模拟安检通道 vs 真正买机票起飞）+ Mermaid 请求路径对比图 | **是（`L24-D02`）** |
| 4 | 测试数据污染导致的顺序依赖（Flaky Test）与独立实例/真库清理隔离策略 | `L3 反直觉陷阱` | 生活类比（餐厅翻台换干净桌布）+ 反例/正例对比 Demo + 改错实验 | **是（`L24-D02`）** |
| 5 | P3 完整接入 `@fastify/swagger` + `@fastify/swagger-ui`、契约断言与双仓储 E2E 闭环验收 | `L2 抽象模型` | 增量代码拆解 + 真实命令验收 + 验收检查清单 | 否（落地于 `projects/p3-bookmark-api-service`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“接口文档就是给前端看的一份 Word / 飞书笔记，写完代码顺手补一下就行”
- **错误直觉**：很多新手觉得把接口路径、请求体和返回 JSON 手敲到 Markdown 里发给前端就够了，没意识到接口每周都在改字段、加校验、调错误码。
- **高频卡壳场景**：后端把字段 `tags` 改成必填或改了分页返回结构，忘了改飞书文档；前端照旧文档联调一下午全报 `422`，双方互相扯皮“你文档上不是这么写的”。
- **生活化类比**：手写 Word 文档就像**路边发出去的纸质菜单传单**——后厨今天把“红烧肉”换成了“梅菜扣肉”还涨了价，路人手里的传单永远不会自己变；而基于 Zod 自动生成的 OpenAPI 就像**后厨扫码点餐系统的电子菜单**——后厨系统（Zod Schema）一改菜品和价格，顾客手机（Swagger UI）瞬间同步更新。
- **类比边界提醒**：电子菜单只能同步“数据结构和字段规则”（比如字段名、类型、必填性、长度限制），但**业务语义说明**（例如“重放旧 Refresh Token 会吊销整族会话”）仍需要开发者在路由 `summary`/`description` 里主动写清，不能指望工具凭空猜出业务意图。

### 盲区 2：以为挂上 `@fastify/swagger` 就能自动读懂 Zod，结果发现生成的文档里请求体和响应体全是空的，或者触发 AJV 抢跑把中文 Zod 报错全毁了
- **错误直觉**：新手看到 Fastify 支持 `schema`，就直接把 Zod 对象往路由 `schema.body` 里塞，或者另手写一份 JSON Schema，结果要么直接报错，要么 Fastify 默认的 AJV 校验器抢在 `parseXxx()` 之前拦截，吐出冷冰冰的英文 `FST_ERR_VALIDATION` 报错，破坏了 `L22` 精心设计的 Zod 中文提示与 `422` RFC 7807 格式。
- **高频卡壳场景**：在 Fastify 5 中直接把 Zod Schema 传给路由 `schema`，运行即抛 `FST_ERR_SCH_VALIDATION_BUILD`；或者为了避开报错又手写第二份 JSON Schema，导致两份定义互相打架。
- **生活化类比**：Fastify 的 `@fastify/swagger` 像一位**只看得懂国际通用“JSON Schema 施工图纸”的印图机**，而我们的代码用的是“TypeScript + Zod 蓝图”。必须在中间架一台**自动翻译机**（`zod-to-json-schema` + `@fastify/swagger` 的 `transform` 钩子），在印图纸时把路由 `config.openapi` 里的 Zod 蓝图实时翻译成 JSON Schema，同时让运行时安检依然只认唯一的 Zod 门卫，绝不让两个安检员（AJV 和 Zod）互相抢活。
- **类比边界提醒**：Zod 中的纯运行时自定义函数（如 `.refine(fn)`、`.transform(fn)`）无法被完全无损翻译成静态 JSON Schema（例如无法把 JS 回调逻辑表达成标准 JSON Schema 关键字），因此复杂动态规则仍由 Zod 在运行时兜底校验，并在 `description` 中向调用方说明。

### 盲区 3：以为后端集成测试必须先 `app.listen(3000)` 起真端口，再用 `fetch("http://localhost:3000/...")` 发请求
- **错误直觉**：既然是测 HTTP 接口，新手本能觉得必须真正监听一个 TCP 端口、开网络套接字才算“真实测试”。
- **高频卡壳场景**：本地开发服务器正好占着 `3000` 端口，或者 Vitest 并行跑多个测试文件时，瞬间满屏 `Error: listen EADDRINUSE: address already in use :::3000`；更糟的是测试跑完忘了 `server.close()`，导致 CI 进程永远挂死不退出。
- **生活化类比**：`listen(3000) + fetch()` 就像为了测试机场安检仪灵不灵，非要**真正买机票、让飞机滑出跑道起飞绕一圈**；而 `fastify.inject()` 则是**直接把模拟行李放进同一条真实安检传送带**——它走过完全一样的路由匹配、`preHandler` 鉴权、Zod 校验、Service、Repository、序列化与 `setErrorHandler` 管道，只是省去了操作系统网卡和 TCP 端口绑定这一层外壳。
- **类比边界提醒**：`fastify.inject()` 不经过真实操作系统的 TCP Socket、Nginx 反向代理与 TLS 证书握手，因此它非常适合覆盖 90% 的 API 业务与契约集成测试；涉及真实端口监听、TLS/Keep-Alive 超时或前端浏览器跨域（CORS）的少量链路，仍需在部署/E2E 阶段用真实 HTTP 客户端补充验证（`L38`）。

### 盲区 4：在测试文件顶部只 `buildApp()` 一次，多个 `it(...)` 复用同一个实例与数据，导致测试换个顺序就随机失败（Flaky Test）
- **错误直觉**：为了省事，新手习惯在 `describe` 顶部写 `const app = buildApp()`，第 1 个用例注册了 `alice@example.com` 并创建了 1 条书签，第 2 个用例顺便假设“现在数据库里正好有 1 条书签”。
- **高频卡壳场景**：一旦有人用 `it.only` 单独跑第 2 个用例，或者在第 1 个用例前面插入了新用例，测试立刻莫名其妙失败（`Expected 1, received 0` 或 `409 EMAIL_ALREADY_REGISTERED`），团队从此不敢信任测试套件。
- **生活化类比**：共享测试数据就像**餐厅上一桌客人吃完不收拾桌子、不换桌布，直接让下一桌客人坐下**——下一桌看到的剩菜数量完全取决于上一桌吃了什么。合格的集成测试必须像专业餐厅翻台：每桌开席前用全新实例（或清空/隔离自己专属的测试数据），散席后 `afterEach` 彻底收台。
- **类比边界提醒**：内存仓储可以每个用例 `new` 一个全新实例实现零成本隔离；但面对真实的 PostgreSQL 测试库时，每次重建整个数据库太慢，工程上通常采用“独立测试库 + 每个用例唯一隔离前缀清理（或 `beforeEach` 按外键顺序 `DELETE`/`TRUNCATE`）”，绝不能拿生产库或共享开发库跑测试。

---

## 5. 最小化独立 Demo 详细规划

> 两个独立 Demo 均保持零外部数据库/网络依赖、100% 离线确定性、核心代码控制在 120 行以内，并各配 2 组实测 Break-It Lab。

### Demo 1：`demos/L24-D01-openapi-contract-and-drift/`
- **包名**：`@ts-expert/demo-l24-d01-openapi-contract-and-drift`
- **单一教学目标**：证明以 Zod Schema 作为单一真相源自动编译 OpenAPI 3.1 文档（含 `paths`、`components.schemas`、`bearerAuth` 与 `ProblemDetails`）的机制，并演示自动化契约校验如何当场抓出“代码返回与契约漂移（Contract Drift）”。
- **剥离的噪音与预计规模**：剥离 PostgreSQL、Prisma、密码哈希与分页逻辑，只保留 1 个极简笔记接口 `POST /notes`（含 Zod 入参/出参 Schema、OpenAPI 3.1 编译器和 1 个故意漂移的对照端点），核心 `src/index.ts` 预计 **100–115 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L24`
- **预期输出结构**：
  - `=== 实验 1：从 Zod 单一真相源自动编译 OpenAPI 3.1 契约文档 ===`（打印 `openapi: "3.1.0"`、自动生成的路径与字段 schema、Bearer 安全声明）
  - `=== 实验 2：契约一致性校验（正常端点 PASS vs 漂移端点 FAIL） ===`（对比正常返回通过 Zod/OpenAPI 契约断言，而偷偷删掉字段或改类型的漂移端点立刻被抓出具体违规路径）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（编译期/契约联动体验）**：在 `createNoteBodySchema` 中新增必填字段 `priority: z.enum(["low", "high"])`，不手动改任何文档对象，重新运行 `start` 观察 OpenAPI 3.1 JSON 中的 `required` 与 `enum` 自动同步更新，且旧测试请求立刻在入参校验失败。
  - **实验 B（契约漂移拦截）**：在正常端点响应中故意漏返回 `createdAt` 字段（或把 `id` 改成数字），重新运行观察契约校验断言报错，体会“自动防漂移门禁”如何保护前后端联调。

### Demo 2：`demos/L24-D02-inject-integration-and-isolation/`
- **包名**：`@ts-expert/demo-l24-d02-inject-integration-and-isolation`
- **单一教学目标**：演练 `fastify.inject()` 零端口端到端集成测试，并用正反对照直观复现“共享状态导致的顺序依赖 Flaky Test”vs“工厂隔离 + `afterEach` 清理的 100% 顺序无关测试”。
- **剥离的噪音与预计规模**：使用 Fastify 5 极简任务接口（`POST /tasks`、`GET /tasks`）+ 内存仓储，剥离真实网络端口与数据库，配 `src/index.ts`（约 **100–115 行**，包含共享状态串味反例实验与独立工厂隔离正例实验）和 `src/index.test.ts`（Vitest 自动化验证，演示顺序无关的隔离测试套件）。
- **核心验证脚本**：`pnpm run verify:lesson -- L24`
- **预期输出结构**：
  - `=== 实验 1：fastify.inject() 零端口直通完整管道（无需 listen） ===`
  - `=== 实验 2：反例 — 共享全局 app 导致用例 2 被用例 1 的脏数据污染 ===`
  - `=== 实验 3：正例 — 每个用例独立工厂实例 + close() 清理，顺序完全无关 ===`
- **动手改错实验（Break-It Lab）设计**：
  - **实验 A（破坏隔离复现 Flaky Test）**：把 `src/index.test.ts` 中 `beforeEach` 里每次新建的 `createTaskApp()` 挪到 `describe` 顶层共享，重新运行 `pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run test`，亲眼观察第 2 条测试因读到第 1 条残留任务而红牌失败（`Expected length: 0, Received length: 1`）。
  - **实验 B（验证管道真实性）**：在 `createTaskApp()` 的 `POST /tasks` 请求中故意传入空标题 `{ title: "" }`，观察 `fastify.inject()` 同样完整经过路由校验与全局错误处理并返回 `400`，打破“`inject()` 是假测试”的误解。

---

## 6. 实战项目增量规划（P3 正式结项验收 `ACCEPTED`）

- **目标项目**：`projects/p3-bookmark-api-service/`
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p3-bookmark-api-service/package.json` — 新增依赖 `@fastify/swagger`、`@fastify/swagger-ui`、`zod-to-json-schema`；更新 `description` 与 `test:pg` 脚本覆盖真库 E2E 套件。
  - `[新增]` `projects/p3-bookmark-api-service/src/plugins/openapi.ts` — 用 `fp()` 封装 `@fastify/swagger`（OpenAPI `3.1.0`、`bearerAuth`、`ProblemDetails`、`tags`）与 `@fastify/swagger-ui`（挂载 `/docs`，暴露 `/docs/json`）；通过自定义 `transform` 把路由 `config.openapi` 中引用的 Zod Schema 实时编译为 OpenAPI 3.1 JSON Schema，保持 Zod 为唯一运行时校验与文档真相源。
  - `[修改]` `projects/p3-bookmark-api-service/src/routes/health.ts`、`src/routes/auth.ts`、`src/routes/bookmarks.ts` — 为全部 11 个 API 端点补充强类型 `config.openapi` 元数据（复用已有 Zod Schema、标注 `tags`/`summary`/`security`/响应状态码与 `ProblemDetails` 错误响应）。
  - `[修改]` `projects/p3-bookmark-api-service/src/app.ts` — 注册 `openapiPlugin`（可通过可选 `enableSwaggerUi` 选项按需控制），导出供测试复用的 `buildBookmarkApp`。
  - `[新增]` `projects/p3-bookmark-api-service/src/test/test-helpers.ts` — 抽取统一测试夹具工厂（`createTrackedApp`、`registerAndGetSession`、`createBookmarkViaApi`、`bearerHeader`），统一 `afterEach` 自动 `app.close()` 清理。
  - `[新增]` `projects/p3-bookmark-api-service/src/openapi.test.ts` — 自动化 OpenAPI 3.1 契约集成测试（校验 `openapi: "3.1.0"`、`bearerAuth`、`ProblemDetails`、全部 11 个路由完整收录、核心响应结构与 Swagger UI `/docs` 可访问性）。
  - `[新增]` `projects/p3-bookmark-api-service/src/integration/bookmark-api.e2e.test.ts` — 端到端业务闭环集成测试（覆盖：用户注册→登录→`/me`→创建多条书签→多标签 `AND` + 关键词忽略大小写 + 游标翻页到底→`PATCH` 局部更新→`DELETE` 204→跨用户 BOLA 404 隔离→Refresh 轮换与重放吊销整族→登出→测试间隔离顺序无关性）。
  - `[新增]` `projects/p3-bookmark-api-service/src/integration/prisma-e2e.pg.test.ts` — 基于真实 PostgreSQL 16 测试库的 `fastify.inject()` 端到端集成测试 + `beforeEach`/`afterEach` 隔离数据清理（由 `RUN_PG_TESTS=1` 开关控制，无 Docker 时优雅跳过，有 Docker 时一键全链路验证）。
  - `[修改]` `projects/p3-bookmark-api-service/README.md` — 升级为 P3 正式结项验收文档（含架构总览、11 个端点清单、Swagger UI `/docs` 与 `/docs/json` 使用说明、Docker Compose 启动与全套验收命令）。
- **项目级验收命令与预期结果**：
  - `pnpm run verify:lesson -- L24`（全部退出码 `0`）
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate`
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck`
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test`（全部离线单元测试、OpenAPI 契约测试与 E2E 集成测试 100% 通过；真库 `pg.test.ts` 未开 `RUN_PG_TESTS=1` 时优雅跳过）
  - `pnpm run verify:all`（全仓回归全绿）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| OpenAPI 规范（OpenAPI Specification / OAS 3.1） | 第 3.1 节 | 国际通用的 REST API 机器可读说明书标准（JSON/YAML），精准描述每个接口的路径、入参、出参、状态码与鉴权方式 |
| Swagger UI（交互式 API 文档界面） | 第 3.1 节 | 能直接读取 OpenAPI JSON 并渲染成可在线填参数、点“Try it out”发真实请求的网页调试面板 |
| 契约漂移与单一真相源（Contract Drift / Single Source of Truth, SSOT） | 第 3.1 节 | 代码改了但文档没同步叫“契约漂移”；让运行时校验和接口文档共享同一份 Zod Schema 定义即“单一真相源” |
| JSON Schema（JSON 数据结构描述规范） | 第 3.2 节 | 用来描述一段 JSON 应该包含哪些字段、什么类型、哪些必填的通用标准格式，是 OpenAPI 3.1 的底层基石 |
| 安全方案定义（Security Scheme / `bearerAuth`） | 第 3.2 节 | 在 OpenAPI `components.securitySchemes` 中声明接口的认证方式（如 HTTP Bearer JWT），让 Swagger UI 自动提供锁头鉴权输入框 |
| 进程内请求注入（In-Process Injection / `fastify.inject()`） | 第 3.3 节 | 不绑定真实 TCP 端口、直接在进程内存中向 Fastify 灌入完整 HTTP 请求并拿到真实响应的测试技术（底层基于 `light-my-request`） |
| 后端集成测试（Backend Integration Testing） | 第 3.3 节 | 把路由、插件钩子、校验层、服务层、仓储层与错误映射串联起来一起验证的测试，弥补纯单元测试看不到“组件拼接缝隙”的盲区 |
| 测试数据隔离与不稳定测试（Test Isolation / Flaky Test） | 第 3.4 节 | 每个测试用例运行在彼此独立的干净状态中互不串味叫“测试隔离”；因共享状态导致“有时过、有时挂”的测试叫“不稳定测试（Flaky Test）” |
| 测试夹具工厂（Test Fixture Factory） | 第 3.4 节 | 专门用于快速造出合法测试用户、令牌与业务数据的辅助函数集合，避免每个测试文件复制粘贴几十行重复初始化代码 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. **图 1（`flowchart LR`）**：Zod 单一真相源双轨流转图——展示同一份 Zod Schema 如何同时驱动“运行时请求校验/出参裁剪”与“`zod-to-json-schema` → `@fastify/swagger` → `/docs/json` + `/docs` Swagger UI”，彻底消灭契约漂移。
  2. **图 2（`flowchart TD`）**：`fastify.inject()` 进程内直通管道 vs 真实 `listen()` 网络请求对比图，直观标明哪些环节完全一致（路由/钩子/鉴权/校验/业务/仓储/序列化/错误映射）以及省去了哪一层（OS TCP 端口绑定）。
- **高频报错 FAQ 预判（4 条）**：
  1. 在 Fastify 路由 `schema` 直接放 Zod 对象触发 `FST_ERR_SCH_VALIDATION_BUILD` 或 AJV 抢跑导致中文报错变英文。
  2. 忘记调用 `await app.ready()` 就调用 `app.swagger()` 导致报错 `TypeError: app.swagger is not a function` 或返回空 `paths`。
  3. 测试套件共享同一个 `app` 或内存仓储导致用例一换顺序就报 `409 EMAIL_ALREADY_REGISTERED` 或列表长度不对。
  4. 访问 Swagger UI `/docs` 时点了 `POST /api/bookmarks` 却一直报 `401 MISSING_ACCESS_TOKEN`（忘了先点右上角 `Authorize` 填入 `accessToken`，或者多填了一个重复的 `Bearer ` 前缀）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 为什么“Zod 作为单一真相源自动生成 OpenAPI”优于手写文档，以及它在哪些地方仍需人工补充；② `fastify.inject()` 集成测试相比纯单元测试与真实端口测试各自解决了什么问题、又有什么边界。
  - 排错/读代码题（2 题）：① 诊断一段“在 `describe` 顶部共享单个 `buildApp()` 导致测试顺序依赖”的 Flaky 测试代码并给出修复；② 诊断一段“没用 `fp()` 包裹 swagger 插件或漏调 `app.ready()` 导致路由未出现在 `/docs/json`”的配置缺陷。
  - 动手拓展题（1 题）：为 P3 新增一个 `GET /api/bookmarks/stats`（返回当前用户的书签总数与标签总数）端点，写出对应的 Zod 出参 Schema、`config.openapi` 声明与一条 `fastify.inject()` 契约+隔离集成测试思路。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - **绿灯**：把 OpenAPI `/docs/json` 契约文档和业务验收清单喂给 AI，让 AI 生成边界集成测试用例草稿（例如空字段、非法游标、越权 404、Token 重放），再由学员逐条审查测试隔离性与真实断言强度。
  - **红灯**：严禁让 AI 靠“修改或放宽断言、在测试里 Mock 掉整个 Service 假装通过”来让红灯变绿灯，严禁直接把 AI 手写的假 OpenAPI YAML 当作文档上线而不与真实代码联动。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 4 条（≥ 3 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L24-D01`、`L24-D02`）与共 4 组动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
