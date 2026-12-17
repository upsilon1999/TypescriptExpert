# Step 1 单课深度分析文档：`L20` - `轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 03 - Node.js 后端底层原理与轻量级 API 工程` |
| **课号与目录** | `L20` / `lessons/phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★☆☆` |
| **关联实战项目** | `projects/p3-bookmark-api-service` |
| **前序依赖课程** | `L19`（HTTP 报文、方法与状态码、原生 `node:http` 流解析/限流与优雅停机）、`L10`（`async/await` 与 Zod 运行时校验）、`L18`（环境变量 Fail-Fast 校验思维） |
| **本课明确不讲（Scope Out）** | 1. **Prisma ORM 与 PostgreSQL 真实落库**（留待 `L21`，本课仅用 `BookmarkRepository` 接口 + 内存实现完成分层解耦）；<br/>2. **Fastify Schema 自动校验（Type Provider）、统一错误信封与 RESTful 分页检索**（留待 `L22`，本课继续沿用 `validateCreateBookmarkInput` 手动校验，专注于路由/插件/生命周期与分层）；<br/>3. **密码哈希、JWT 鉴权 Hook 与用户隔离**（留待 `L23`）；<br/>4. **OpenAPI / Swagger 自动契约文档**（留待 `L24`）；<br/>5. **NestJS 控制反转与依赖注入容器**（留待 Phase 4 `L25`）。 |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能说清框架与底层的关系**：能用自己的话解释 Fastify 5 如何封装 `node:http` 的原生路由查表与请求体流解析，以及“基数树（Radix Tree）”路由与手写 `if/else` 的本质区别。
2. **能跑通并读懂生命周期顺序**：能独立运行计时钩子 Demo，说清一次正常请求依次经过 `onRequest` → `preParsing` → `preValidation` → `preHandler` → `handler` → `preSerialization` → `onSend` → `onResponse` 的执行顺序，并能解释若在 `onRequest` 提前 `reply.send()` 为何会跳过后续业务 `handler` 但仍触发 `onResponse`。
3. **能驾驭 Fastify 插件封装边界**：能准确区分 Fastify 默认的“子作用域封装隔离”与 `fastify-plugin`（打破封装向上暴露），并能通过报错信息诊断“装饰器（Decorator）或钩子在兄弟插件中变成 `undefined`/不生效”的原因。
4. **能落地分层骨架与 Fail-Fast 配置**：能在 `projects/p3-bookmark-api-service` 中完成 Fastify 5 的 **Route → Service → Repository** 三层重构、Zod 环境变量 Fail-Fast 校验，并通过 `app.inject()` 与真实 HTTP 集成测试全部用例。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：Fastify 5 核心定位与基数树路由"] --> K2["核心点 2：请求生命周期与 Hook 拦截顺序"]
  K2 --> K3["核心点 3：插件封装边界（Encapsulation）与 fastify-plugin"]
  K3 --> K4["核心点 4：Route/Service/Repository 分层与 Env Fail-Fast"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | Fastify 5 如何接管原生 `node:http` 痛点（基数树路由、自动 JSON 流解析、Pino 日志与 `app.inject()`） | `L1 基础事实` | 对比 L19 手写 `server.ts` 痛点 + 最小代码直观演示 | 否（融入 D01/P3） |
| 2 | Fastify 请求生命周期 8 大阶段与 Hook 短路机制（含 `onError` 与 `reply.send()` 提前返回） | `L2 抽象模型` | 机场安检与海关流水线类比 + Mermaid `flowchart LR` 管道图 + 计时追踪 Demo | **是（`L20-D01`）** |
| 3 | Fastify 插件封装隔离（Encapsulation）与 `fastify-plugin`（`fp()`）打破封装机制 | `L3 反直觉/高危陷阱` | 独立部门办公室 vs 集团总前台类比 + Mermaid 作用域树图 + 正反对照与改错实验 | **是（`L20-D02`）** |
| 4 | Route / Service / Repository 三层职责边界与 Zod 环境变量 Fail-Fast 启动校验 | `L2 抽象模型` | 餐厅前厅/后厨/冷库类比 + P3 项目重构与自动化测试 | 否（落入 `P3`） |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：误以为 Hook（钩子）就是按代码书写顺序随便执行的回调函数
- **错误直觉**：很多弱基础学员看到 `fastify.addHook("onResponse", ...)` 写在路由前面，就以为它会在路由之前执行；或者以为写了 `onRequest` 钩子后，即使里面 `reply.code(401).send(...)` 了，后面的 `handler` 还会继续往下跑。
- **高频卡壳场景**：在同一个文件里先注册 `onSend` 再注册 `onRequest`，打印日志时发现执行顺序和代码行顺序相反，瞬间懵圈；或者在 `onRequest` 里拦了未授权请求却忘了写 `return reply`，导致触发“重复发送响应”警告。
- **生活化类比**：**机场登机流水线**。不管你把“安检口提示牌”挂在走廊哪面墙上，旅客永远先经过【① 入口安检 `onRequest`】→【② 行李拆箱 `preParsing`】→【③ 证件核验 `preValidation`】→【④ 登机口验票 `preHandler`】→【⑤ 登机就座 `handler`】→【⑥ 广播通知 `preSerialization` / `onSend`】→【⑦ 飞机起飞离港统计 `onResponse`】。如果安检口直接把你劝返（`return reply.code(401).send(...)`），你就不会去登机口了，但离港统计系统依然会记下“这名旅客已离开航站楼（`onResponse`）”。
- **类比边界提醒**：机场旅客一次只走一条通道，而 Fastify 的每个生命周期阶段都允许挂载**多个**同阶段钩子（按注册先后排队，像安检口 A 再安检口 B）；并且钩子是 `async` 异步函数，在 `async` 钩子里如果不小心忘了 `return reply.send(...)` 且后面还有代码，就会继续执行下一阶段。

### 盲区 2：在子插件里注册了工具或 Hook，兄弟插件却拿不到（Encapsulation 封装隔离陷阱）
- **错误直觉**：受早年全局脚本或 Express `app.use()` 思维影响，学员以为只要执行了 `fastify.register(myPlugin)`，里面 `fastify.decorate("db", ...)` 或 `fastify.addHook(...)` 挂载的东西就全项目都能用。
- **高频卡壳场景**：在 `authPlugin` 里写了个 `fastify.decorate("currentUser", ...)` 或公共计时 Hook，结果在旁边的 `bookmarksRoutes` 里访问 `fastify.currentUser` 报错 `undefined`，或者发现计时 Hook 只对 `authPlugin` 里的路由生效、对 `bookmarksRoutes` 完全没反应！
- **生活化类比**：**公司独立部门办公室 vs 集团总前台**。Fastify 默认极其严谨：每次调用 `fastify.register(plugin)`，就像在总部大楼里隔出一间**带单向玻璃的独立部门办公室**。部门内部贴的规章制度（`addHook`）和配备的专用打印机（`decorate`），总部和隔壁部门都看不见、用不了；只有当这个插件用 `fastify-plugin`（`fp()`）盖上“集团公共设施许可证”的章，它才会把设备装到集团大厅，让总部和所有兄弟部门都能共享。
- **类比边界提醒**：现实中部门也能偷偷把文件递给隔壁，但在 Fastify 中**子作用域绝对无法把装饰器/钩子泄露给父级或兄弟作用域**（除非使用 `fp()` 打破封装）；相反，**父级作用域里注册的装饰器和钩子会自动向下继承给所有子插件**（就像集团总部规定全公司都要遵守）。

### 盲区 3：分不清 `Route`、`Service`、`Repository` 为什么要拆成三个文件，觉得“全写在一个路由里更省事”
- **错误直觉**：P3 目前只有 5 个接口，学员会觉得：“L19 我一个 `server.ts` 160 行全搞定了，为什么 L20 要拆出 `routes/`、`services/`、`repositories/` 三个文件夹？这不是故意折腾人吗？”
- **高频卡壳场景**：把 `bookmarks` `Map` 读写、URL 校验和 HTTP 状态码 `201/404` 全部揉在 Fastify 路由回调里。到了下一课（L21）要把内存 `Map` 换成 Prisma + PostgreSQL 时，发现得把所有路由文件从头改一遍，甚至单元测试因为强绑定 HTTP 对象而没法单独测业务逻辑。
- **生活化类比**：**餐厅的前厅服务员（Route）、后厨主厨（Service）与冷库管理员（Repository）**。
  - **前厅服务员（Route）**：只负责迎宾看菜单、听懂客人点什么菜（解析 HTTP 路径/参数/请求体）、把主厨做好的菜端上桌（决定返回 `200`/`201`/`404` 状态码）。服务员不该自己下锅炒菜。
  - **后厨主厨（Service）**：只关心菜谱和业务规则（比如“标签去重、生成唯一 ID 与时间戳、找不到书签抛业务异常 `BookmarkNotFoundError`”），他完全不知道客人是坐包间还是点外卖（不碰 `FastifyRequest`/`FastifyReply`）。
  - **冷库管理员（Repository）**：只负责“按编号取货、存货、按标签查货”。今天冷库用纸质台账（内存 `Map`），明天升级成大型冷链系统（L21 Prisma + PostgreSQL），只要管理员对外承诺的“取/存接口”不变，主厨和服务员一行代码都不用改！
- **类比边界提醒**：小餐馆确实可以老板一个人兼顾前厅、后厨和买菜，但教程面向的是中大型企业工程化；提前在 L20 把“点菜/做菜/管货”的边界划清，L21 接入真实数据库时才能体会到“只替换 Repository 实现类、Route 与 Service 零修改”的爽感。

### 盲区 4：忽略 `app.inject()` 与真实端口 `app.listen()` 的差异，以及环境变量缺失到请求时才炸雷
- **错误直觉**：习惯了写完服务就必须 `listen(0)` 起端口再 `fetch()` 测接口；同时习惯在代码需要用 `process.env.PORT` 时才临时读取，甚至用 `|| 3000` 掩盖非法的 `PORT="abc"`。
- **高频卡壳场景**：如果 `PORT` 配成了 `"not-a-number"`，或者将来 `DATABASE_URL` 忘了配，程序在启动时没报错，直到半夜用户发请求才崩；另外写几十条路由单测时每条都真实开关 TCP 端口，慢且容易遇到端口冲突。
- **生活化类比**：**飞机起飞前航检清单（Fail-Fast）** 与 **飞行模拟器（`app.inject()`）**。起飞前发现油表坏了（Zod 校验 `.env` 失败），必须在跑道上立刻亮红灯停飞，绝不能飞到半空再熄火；而测试机舱按钮逻辑时，用地面模拟器（`app.inject()` 直接往 Fastify 内部注入模拟 HTTP 请求，不占真实网卡端口）既快又稳，最后再配 1–2 次真实跑道试飞（`listen` + `fetch`）验证网络端口链路即可。
- **类比边界提醒**：`app.inject()` 基于 `light-my-request` 在内存里模拟 HTTP 报文走完 Fastify 完整生命周期（包括 Hook、路由、序列化），速度极快，但它**不经过操作系统真实 TCP 网卡与套接字**，因此优雅停机和端口绑定仍需少量真实 HTTP 测试兜底。

---

## 5. 最小化独立 Demo 详细规划

> 凡难度为 `L2/L3` 的抽象/易错知识点，必须剥离业务噪音设计独立 Demo。

### Demo 1：`demos/L20-D01-fastify-lifecycle-hooks/`
- **包名**：`@ts-expert/demo-l20-d01-fastify-lifecycle-hooks`
- **单一教学目标**：通过 100% 确定性的计时钩子日志与 `app.inject()` 调用，直观证明 Fastify 一次请求的完整 8 步生命周期顺序及提前响应短路行为。
- **剥离的噪音与预计规模**：不连数据库、不拆多层目录、不绑定真实网卡端口（使用 `app.inject()` 确保零端口冲突与 100% 确定性输出），核心 `src/index.ts` 预计 **95–115 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L20`
- **预期输出结构**：
  - `=== 实验 1：正常 GET /ping 请求的完整生命周期顺序 ===`：依次打印 `[1] onRequest` → `[2] preParsing` → `[3] preValidation` → `[4] preHandler` → `[5] handler (业务逻辑)` → `[6] preSerialization` → `[7] onSend` → `[8] onResponse (含耗时 ms)`，并打印最终响应状态码 `200` 与响应体。
  - `=== 实验 2：POST /echo 带 JSON 请求体的生命周期（观察 preParsing 读流前后） ===`：打印经过 8 个阶段的顺序与解析后的 `body`。
  - `=== 实验 3：在 onRequest 提前拦截（短路返回 401） ===`：携带 `?block=1` 时，`onRequest` 直接 `return reply.code(401).send(...)`，输出证明 `preParsing`、`preValidation`、`preHandler`、`handler`、`preSerialization` 全部被跳过，但 `onSend` 和 `onResponse` 依然触发收尾！
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：在 `onRequest` 钩子的 `if (shouldBlock)` 分支中，刻意删掉 `reply.code(401).send(...)` 前面的 `return`（并把后面 `logs.push(...)` 放进后续执行流），或者尝试在 `onSend` 阶段修改 `payload` 为非字符串/Buffer/Stream 的普通对象 `{ hacked: true }`。
  - **预期触发**：① 删掉 `return` 后，`onRequest` 已发送 401 响应，但请求继续往下跑到 `handler` 再次调用 `return { ok: true }`，触发 Fastify 报错 `FST_ERR_REP_ALREADY_SENT` / 响应体冲突；② 若在 `onSend` 返回未序列化对象，触发 `FST_ERR_REP_INVALID_PAYLOAD_TYPE`（揭示 `preSerialization` 与 `onSend` 的职责分界）。
  - **教学领悟**：彻底看清“每个阶段 Hook 的职责边界”与“提前 `reply.send()` 必须配合 `return` 终止流水线”的铁律。

### Demo 2：`demos/L20-D02-fastify-plugin-encapsulation/`
- **包名**：`@ts-expert/demo-l20-d02-fastify-plugin-encapsulation`
- **单一教学目标**：用正反两段插件注册对照，彻底讲清 Fastify 默认插件封装隔离（父子单向继承、兄弟互不可见）与 `fastify-plugin`（`fp()`）打破封装的机制。
- **剥离的噪音与预计规模**：不引入复杂业务模型与外部数据库，只演示 1 个装饰器（`app.decorate("serviceTag", ...)`）与 1 个统计钩子（`onRequest` 往请求头加标记）在不同插件作用域下的可见性，核心 `src/index.ts` 预计 **90–115 行**。
- **核心验证脚本**：`pnpm run verify:lesson -- L20`
- **预期输出结构**：
  - `=== 实验 1：默认插件封装隔离（子插件注册的装饰器与 Hook 对兄弟插件不可见） ===`：
    - 插件 A 内部装饰 `secretHelper` 并挂载 `onRequest` 标记头 `x-plugin-a: active`；
    - 兄弟插件 B 路由检查 `app.hasDecorator("secretHelper")` 返回 `false`，且响应头不含 `x-plugin-a`。
  - `=== 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与所有兄弟插件共享） ===`：
    - 使用 `fp(sharedPlugin)` 注册公共工具 `sharedVersion` 与全局 `x-shared-hook: yes`；
    - 兄弟插件 C 路由检查 `app.hasDecorator("sharedVersion")` 返回 `true`，且响应头自动携带 `x-shared-hook: yes`！
- **动手改错实验（Break-It Lab）设计**：
  - **实验动作**：把实验 2 中 `fp(sharedPlugin)` 外层的 `fp(...)` 包裹去掉，只保留 `fastify.register(sharedPlugin)`，运行 `pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run start`。
  - **预期触发**：实验 2 中兄弟插件 C 原本能拿到的 `hasDecorator("sharedVersion")` 瞬间变成 `false`（若直接读取则会得到 `undefined`），全局钩子响应头 `x-shared-hook` 也彻底消失！
  - **教学领悟**：亲手复现 90% Fastify 新手最常踩的“我明明注册了插件，为什么别的路由里装饰器和钩子全失效？”灵异事件，牢记“公共插件必须包 `fp()`，业务路由插件严禁包 `fp()`（以保持路由前缀与钩子隔离）”。

---

## 6. 实战项目增量规划（`projects/p3-bookmark-api-service`）

- **目标项目**：`projects/p3-bookmark-api-service/`
- **依赖增量**：在 `projects/p3-bookmark-api-service/package.json` 新增 `fastify`、`fastify-plugin`、`zod`（锁定当前安装版本）。
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p3-bookmark-api-service/src/config/env.ts` — 使用 Zod 对 `HOST`、`PORT`（0–65535 整数）、`NODE_ENV`（`development` | `test` | `production`）、`BODY_LIMIT_BYTES` 进行启动前 **Fail-Fast** 校验，导出不可变 `AppConfig` 类型与 `parseEnvConfig(rawEnv)` 纯函数。
  - `[新增]` `projects/p3-bookmark-api-service/src/config/env.test.ts` — 覆盖默认值、合法端口、非法端口/负数字节上限/非法 `NODE_ENV` 抛出清晰中文错误信息的单元测试。
  - `[新增]` `projects/p3-bookmark-api-service/src/repositories/bookmark-repository.ts` — 定义 `BookmarkRepository` 接口（`findAll`、`findById`、`create`、`deleteById`）及 `InMemoryBookmarkRepository` 内存实现（零 `as` 强转），为 L21 接入 Prisma + PostgreSQL 预留稳定契约。
  - `[新增]` `projects/p3-bookmark-api-service/src/services/bookmark-service.ts` — 实现 `BookmarkService` 与 `BookmarkNotFoundError` 领域错误类，封装书签查询、创建（含唯一 ID 与 ISO 时间戳生成）、删除逻辑，完全不依赖 Fastify HTTP 对象。
  - `[新增]` `projects/p3-bookmark-api-service/src/plugins/request-timing.ts` — 使用 `fastify-plugin` 封装全局请求耗时统计插件，在 `onRequest` 记录高精度起点、在 `onSend` 注入 `x-response-time` 响应头。
  - `[新增]` `projects/p3-bookmark-api-service/src/routes/health.ts` — Fastify `/health` 路由插件（返回 `{ status: "ok", service: "p3-bookmark-api-service", runtime: "fastify" }`）。
  - `[新增]` `projects/p3-bookmark-api-service/src/routes/bookmarks.ts` — Fastify 书签路由插件（`GET /api/bookmarks`、`POST /api/bookmarks`、`GET /api/bookmarks/:id`、`DELETE /api/bookmarks/:id`），复用 `validateCreateBookmarkInput` 与 `BookmarkService`。
  - `[新增]` `projects/p3-bookmark-api-service/src/app.ts` — `buildBookmarkApp()` 工厂函数：创建隔离 Fastify 实例（配置 `bodyLimit`、统一错误处理器将 `FST_ERR_CTP_BODY_TOO_LARGE` 映射为 `413`、畸形 JSON `SyntaxError` 映射为 `400`、`FST_ERR_CTP_INVALID_MEDIA_TYPE` 映射为 `415`、`BookmarkNotFoundError` 映射为 `404`），注册计时插件与路由插件。
  - `[修改]` `projects/p3-bookmark-api-service/src/index.ts` — 启动前先调用 `parseEnvConfig(process.env)` Fail-Fast 校验配置，再调用 `buildBookmarkApp()` 启动服务，并将优雅停机迁移为 `await app.close()`。
  - `[新增/替代]` `projects/p3-bookmark-api-service/src/app.test.ts` — 使用 `app.inject()`（高覆盖路由/状态码/超限 `413`/畸形 JSON `400`/错误 `Content-Type` `415`/`x-response-time` 响应头/业务 CRUD 全链路）+ 1 条真实 `app.listen({ port: 0 })` + `fetch()` 端口通信验证。
  - `[保留或清理]` L19 原生 `src/http/body-parser.ts`、`src/http/response.ts`、`src/server.ts`、`src/server.test.ts`：由于 L20 已将运行时切换为 Fastify 5，保留 `src/types/bookmark.ts` 复用校验逻辑，移除不再使用的旧原生 HTTP 壳文件（或确认无残留死代码），并同步更新 `README.md` 与 `.env.example`（补充 `NODE_ENV` 与 `BODY_LIMIT_BYTES` 说明）。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck`（退出码 `0`）
  - `pnpm --filter @ts-expert/p3-bookmark-api-service run test`（全部测试全绿通过）

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 请求生命周期与钩子（Request Lifecycle / Hook） | 第 3.2 节 | 请求从进入框架到发回响应依次经过的固定流水线阶段，Hook 就是挂在特定关卡的拦截处理函数 |
| Fastify 插件封装与作用域隔离（Encapsulation / `fastify-plugin`） | 第 3.3 节 | `fastify.register()` 默认为每个插件建一间独立作用域，只有包上 `fastify-plugin` 才能把装饰器和钩子共享给父级与兄弟插件 |
| 装饰器（Decorator / `decorate`） | 第 3.3 节 | Fastify 用来安全地往 `fastify` 实例、`request` 或 `reply` 上挂载共享工具或属性的标准方法 |
| 请求体与响应对象（`FastifyRequest` / `FastifyReply` / `reply.send()`） | 第 3.1 节 | Fastify 对原生 `req` 与 `res` 的增强封装，支持自动解析参数与 `return reply.code(200).send(data)` 链式发送响应 |
| 路由前缀（Route Prefix） | 第 3.3 节 | 在 `fastify.register(routes, { prefix: "/api/bookmarks" })` 中统一为子插件所有路由加上的公共路径开头 |
| 内存注入测试（`app.inject()` / `light-my-request`） | 第 4.1 节 | Fastify 内置的无端口模拟 HTTP 请求测试法，不占用网卡端口就能完整走通整个请求生命周期 |
| 启动即失败（Fail-Fast） | 第 3.4 节 | 程序启动第一秒就用 Zod 严格检查配置，发现缺少或格式错误立刻报错退出，绝不带病运行到半夜才崩 |
| 控制器/路由层、服务层与仓储层（Route / Service / Repository Pattern） | 第 3.4 节 | 后端经典三层分工：Route 管 HTTP 收发、Service 管业务规则、Repository 管数据读写（隔绝底层存储细节） |
| 高精度单调计时（`process.hrtime.bigint()`） | 第 4.1 节 | Node.js 提供的不受系统时间调表影响的纳秒级计时器，专门用来精准计算接口耗时 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（2 张 Mermaid 图）**：
  1. `flowchart LR`：**Fastify 8 阶段请求生命周期与提前短路出口图**（展示 `onRequest` → `preParsing` → `preValidation` → `preHandler` → `handler` → `preSerialization` → `onSend` → `onResponse`，以及 `onRequest` 提前 `reply.send()` 直接跳至 `onSend` → `onResponse` 的旁路和错误转 `onError`）。
  2. `flowchart TD`：**Fastify 插件封装作用域树图**（对比 Root 根实例下：普通业务路由插件 A/B 彼此隔离，而包了 `fp()` 的 `requestTimingPlugin` 与 `Root` 融合并向下覆盖所有业务插件）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. **`FST_ERR_REP_ALREADY_SENT` 或回复了两次响应** → 在钩子中调用了 `reply.send(...)` 却忘了写 `return`，导致后面 `handler` 又返回了一次数据。
  2. **在插件 A 里注册的 `decorate` 或 `addHook` 在插件 B 里报 `undefined` / 不生效** → 忘记给公共插件套上 `fastify-plugin`（`fp()`），导致它被锁死在独立子作用域里。
  3. **环境变量 `PORT=abc` 启动时直接报错退出，或者 `NaN` 监听失败** → 未做 Fail-Fast 校验或错误使用 `Number("abc")`，说明如何通过 `env.ts` Zod 错误提示定位 `.env` 问题行。
  4. **路由同时写了 `prefix: "/api/bookmarks"` 和内部路径 `"/api/bookmarks"` 导致访问变成 `/api/bookmarks/api/bookmarks` 404** → 子插件内路径应相对于 `prefix` 写 `"/"` 与 `"/:id"`。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① Fastify 请求生命周期 8 个阶段的先后顺序与各阶段核心职责；② 为什么业务路由插件**不应该**用 `fastify-plugin` 包裹，而公共计时/鉴权插件**应该**用 `fastify-plugin`？
  - 排错/读代码题（2 题）：① 给出一段在 `onRequest` 里 `reply.code(401).send(...)` 却漏写 `return` 的代码，让学员判断执行结果与修复方法；② 给出一段未用 `fp()` 包装的 `dbPlugin` 导致兄弟路由读取失败的代码，让学员定位原因。
  - 动手拓展题（1 题）：在 `p3-bookmark-api-service` 中新增一个 `GET /api/bookmarks/stats` 或修改 `request-timing.ts` 仅统计慢请求（例如耗时 > 5ms 时打印警告日志），并用 `app.inject()` 写 1 条测试验证。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段二·成长期）：
  - 引导学员先自己画出 Route / Service / Repository 三层边界和接口清单，再让 AI 审查 Fastify 插件是否误用 `fastify-plugin`、钩子是否漏写 `return`、以及环境变量是否仍存在 `process.env.XXX as string` 裸奔。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L20-D01` 与 `L20-D02`）与动手改错实验
- [x] 本文件仅做分析设计，未越权编写正文或源码
