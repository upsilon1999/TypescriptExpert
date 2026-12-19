# `L24`：OpenAPI 契约文档与后端集成测试闭环（P3 验收）

> **所属阶段**：`Phase 3 - Node.js 后端底层原理与轻量级 API 工程`（Phase 3 收官验收课） | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L11（Vitest 测试）](../../phase-01-ts-core/L11-modules-error-handling-and-vitest/02-lesson.md)、[L20（Fastify 插件与生命周期）](../L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)、[L22（Zod 校验与 RFC 7807）](../L22-validation-errors-and-pagination/02-lesson.md)、[L23（认证与安全基线）](../L23-auth-and-security-baseline/02-lesson.md) | **关联 Demo**：`demos/L24-D01-openapi-contract-and-drift`、`demos/L24-D02-inject-integration-and-isolation` | **关联项目**：`projects/p3-bookmark-api-service`（**P3 正式结项验收**）

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清“手写接口文档必然过时（契约漂移）”的根因，并用同一份 Zod Schema 同时驱动运行时校验与 OpenAPI 3.1.0 文档自动生成。
- [ ] 在本地运行并拆解 `L24-D01` 与 `L24-D02` 两个最小化实验室，通过 4 组动手改错实验亲眼验证“契约漂移抓包”与“共享测试状态串味（Flaky Test）”。
- [ ] 使用 `fastify.inject()` 编写零端口占用的后端集成测试，并用独立实例工厂、夹具工厂和清理钩子保证测试 100% 顺序无关、稳定可重复。
- [ ] 为 `projects/p3-bookmark-api-service` 接入 `/docs/json`（OpenAPI 3.1）与 `/docs`（Swagger UI），跑通全套 10 套 34 条离线测试与可选真实 PostgreSQL 端到端集成测试，完成 **P3 实战项目结项验收**。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认前序环境与 `P3` 状态正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

上节课结束时，我们的书签后端 `projects/p3-bookmark-api-service` 已经拥有注册、登录、Token 轮换和私有书签归属隔离，一共有 11 个接口。假如明天前端同事要来对接你的服务，你可能会遇到两个真实的团队级噩梦：

1. **噩梦一：手写文档“刚发出去就过期”**
   你花了一下午在飞书文档里手敲了 11 个接口的请求体和返回 JSON。第二天改需求时，你把 `tags` 的最大数量从 20 改成 10、又在分页里多加了 `hasMore`，却忘了同步改飞书文档。前端同事照着旧文档联调了一整天，接口全报 `422`，群里互相甩锅：“你文档上明明写着不是这样！”
2. **噩梦二：单元测试全绿，一上线还是崩**
   你给 `password.ts`、`cursor.ts`、`problem-details.ts` 都写了单元测试且全部通过。可上线一测发现：路由插件漏挂了 `preHandler: app.requireAuth`，或者全局错误处理把 `404` 拼错了 `Content-Type`；又或者你在测试里把所有 `it(...)` 挂在同一个全局 `app` 上，单独跑通过、一起跑就随机报 `409 EMAIL_ALREADY_REGISTERED`。

今天这节课，我们就用企业级后端的最后两块拼图——**OpenAPI 3.1 代码即文档**与 **`fastify.inject()` 隔离集成测试闭环**——彻底终结这两个噩梦，并正式为 **Phase 3 实战项目 P3 验收结项**！

---

## 3. 核心概念精讲

### 3.1 从手写传单到电子菜单：OpenAPI 3.1 与“单一真相源”

> **新术语解释**：
> - **OpenAPI 规范（OpenAPI Specification / OAS 3.1）** —— 国际通用的 REST API 机器可读说明书标准（JSON 或 YAML 格式），用统一结构精准描述每个接口的路径、HTTP 方法、请求参数、响应格式、状态码与认证方式。
> - **Swagger UI（交互式 API 文档界面）** —— 一款能直接读取 OpenAPI JSON 文件，并在浏览器里自动渲染出可视化接口目录、支持在线填参数和点击 “Try it out” 发真实请求的网页调试面板。
> - **契约漂移与单一真相源（Contract Drift / Single Source of Truth, SSOT）** —— 代码改了但文档没跟着改，导致文档和真实接口对不上号的现象叫“契约漂移”；让运行时校验和接口文档共享同一份 Zod Schema 定义，改一处两处自动同步，就叫“单一真相源”。

用生活中的例子来理解：
- **手写飞书/Word 接口文档**，就像餐厅发到路边的**纸质传单**——后厨今天把“红烧肉”换成“梅菜扣肉”还涨了价，路人手里已经发出去的纸质传单永远不会自己变；
- **基于 Zod 自动生成的 OpenAPI + Swagger UI**，就像餐厅的**扫码电子点餐系统**——只要后厨收银系统（Zod Schema）一改菜名和价格，顾客手机上的电子菜单（Swagger UI）瞬间自动更新。

```mermaid
flowchart LR
  Z["Zod Schema（唯一真相源 SSOT）"] --> RT["运行时校验与出参 DTO 裁剪（parseXxx）"]
  Z --> CONV["zod-to-json-schema 翻译器"]
  CONV --> SW["@fastify/swagger transform 钩子"]
  SW --> JSON["GET /docs/json（OpenAPI 3.1.0 JSON）"]
  JSON --> UI["GET /docs（Swagger UI 交互面板）"]
  JSON --> TEST["自动化契约测试（防漂移门禁）"]
```

> **类比边界提醒**：扫码电子菜单能自动同步“菜品字段、类型、是否必填、长度限制”这类结构化规则，但**无法自动替你写出业务语义说明**（例如“重放已作废的 Refresh Token 会立刻吊销整族会话”）。因此我们仍然需要在路由配置里认真填写 `summary` 和 `description`，把“结构”交给 Zod 自动生成，把“业务意图”用人话补充清楚。

---

### 3.2 JSON Schema、安全方案与避免“两个安检员抢活”

> **新术语解释**：
> - **JSON Schema（JSON 数据结构描述规范）** —— 用来描述一段 JSON 对象应该包含哪些字段、字段类型（`string` / `integer` / `array`）、是否必填（`required`）和长度范围的通用标准格式。OpenAPI 3.1 直接建立在 JSON Schema 之上。
> - **安全方案定义（Security Scheme / `bearerAuth`）** —— 在 OpenAPI 文档的 `components.securitySchemes` 中声明“本服务使用什么认证方式”（如 HTTP Bearer JWT），再在具体路由上标注 `security: [{ bearerAuth: [] }]`，Swagger UI 就会自动在页面右上角显示一把小锁头，让你填入 `accessToken` 一键带头测试。

这里有一个 Fastify 5 + Zod 整合时新手最容易踩的大坑：**为什么不能直接把 Zod 对象塞进 Fastify 原生的 `schema.body`？**

Fastify 底层默认内置了 **AJV**（一个 JSON Schema 校验引擎）：
1. 如果你直接把 Zod 对象放进 `schema.body`，Fastify 启动时会看不懂 Zod 对象，直接抛出 `FST_ERR_SCH_VALIDATION_BUILD`；
2. 如果你把转换后的 JSON Schema 直接放进 `schema.body`，AJV 就会抢在我们的 Zod `parseXxx()` 之前把非法请求拦下来，并吐出英文的 `FST_ERR_VALIDATION`，把我们在 `L22` 精心打造的中文提示文案和 `422` RFC 7807 字段错误数组全冲掉！

**工程最佳实践（零冲突双赢方案）**：
- 在路由的 **`config.openapi`**（注意是 `config`，不是 `schema`）中挂载已有 Zod Schema 和 `tags`/`summary`/`security`；
- 运行时请求进来时，AJV 不插手，依然由我们唯一权威的 Zod `parseXxx()` 执行校验并抛出中文 RFC 7807 错误；
- 当生成 OpenAPI 3.1 文档时，`@fastify/swagger` 的 **`transform` 回调**会自动读取 `route.config.openapi`，用 `zod-to-json-schema` 把里面的 Zod Schema 实时翻译成标准 OpenAPI 3.1 JSON Schema！

这样既做到了 **100% 单一真相源**，又保留了 **100% 原汁原味的 Zod 中文错误映射**，两个安检员绝不抢活！

---

### 3.3 `fastify.inject()` 零端口后端集成测试原理

> **新术语解释**：
> - **后端集成测试（Backend Integration Testing）** —— 不只单独测某一个函数，而是把路由分发、插件钩子（`requestTiming` / `requireAuth`）、Zod 校验、Service 业务规则、仓储层、出参 DTO 裁剪和全局 `setErrorHandler` 整条链路串在一起验证的测试。
> - **进程内请求注入（In-Process Injection / `fastify.inject()`）** —— Fastify 内置的测试方法（底层基于 `light-my-request`），不需要调用 `app.listen(3000)` 占用操作系统的真实 TCP 端口，而是直接在 Node.js 进程内存中把一个完整的 HTTP 请求灌进 Fastify 路由管道，并拿到完整的响应状态码、响应头和响应体。

用机场安检来类比：
- 用 `app.listen(3000)` + `fetch("http://127.0.0.1:3000/...")` 做测试，就像为了验证机场安检仪灵不灵，非要**真正买一张机票、让飞机滑出跑道起飞绕一圈**——既慢，又容易撞上“3000 端口已被占用（`EADDRINUSE`）”，还经常忘了 `close()` 导致测试进程卡死；
- 用 **`fastify.inject()`** 做测试，就像**直接把测试行李放进同一条真实安检传送带**——它走过完全一样的路由、钩子、鉴权、校验、业务、仓储与错误处理器，只是省掉了操作系统网卡和端口绑定那一层外壳！

```mermaid
flowchart TD
  subgraph REAL["真实网络调用：listen(3000) + fetch()"]
    R1["HTTP 客户端 fetch"] --> R2["OS TCP Socket / 端口绑定"] --> R3["Fastify 完整请求管道（路由 → 钩子 → 校验 → Service → Repo → 响应/错误）"]
  end
  subgraph INJ["进程内注入：app.inject()"]
    I1["Vitest 测试代码"] --> I2["light-my-request 内存模拟报文（零端口占用）"] --> I3["完全相同的 Fastify 完整请求管道"]
  end
```

> **类比边界提醒**：`fastify.inject()` 跳过了真实操作系统的 TCP 端口监听、反向代理超时和浏览器跨域（CORS）握手，因此它最适合承载 **90% 以上的 API 业务、鉴权、契约与错误处理集成测试**；对于真实端口监听本身，只需保留 1 条轻量级真实 `listen(0)` 冒烟测试（我们在 `P3` 的 `src/app.test.ts` 里已经写好了），跨浏览器 E2E 则留到 `L38` Playwright 专题。

---

### 3.4 测试数据隔离与夹具工厂：彻底消灭 Flaky Test

> **新术语解释**：
> - **测试数据隔离与不稳定测试（Test Isolation / Flaky Test）** —— 每个测试用例运行在彼此独立、互不干扰的干净初始状态中，叫做“测试隔离”；如果多个用例共享同一份状态，导致“一起跑过、单独跑挂”或“换个顺序就挂”，这种时好时坏的不可靠测试就叫做“不稳定测试（Flaky Test）”。
> - **测试夹具工厂（Test Fixture Factory）** —— 专门用于快速创建合法测试用户、Bearer 请求头、测试书签与受追踪 `app` 实例的辅助函数集合（如 `createTestAppTracker`、`registerUserViaApi`），既消除重复样板代码，又保证资源在 `afterEach` 里自动回收。

想象一家餐厅：**如果上一桌客人吃完不收拾桌子、不换桌布，直接让下一桌坐下**，下一桌看到的桌面就会残留上一桌的骨头和汤渍。测试套件完全一样：
- **内存仓储集成测试**：每个用例在 `beforeEach` 或用例内部调用 `buildBookmarkApp()` 创建全新实例，并在 `afterEach` 中统一 `await app.close()`，隔离成本几乎为零；
- **真实 PostgreSQL 测试库集成测试**：不能每个用例重装整个 PostgreSQL，工程上通常采用两种策略：
  1. **专属测试库 + 用例级精准清理**：每次运行生成唯一前缀（如 `e2e-${Date.now()}`），在 `afterEach` 中把本用例创建的 `user`（级联清理其书签、刷新令牌和中间表）和 `tag` 删干净；
  2. **独立测试库 + `TRUNCATE ... CASCADE`**（一条把表数据连同外键子表行一次性高速清空的 PostgreSQL 指令）：在 CI 专用空测试库中每次 `beforeEach` 清表（切记绝不能指向生产库或团队共享开发库！）。

> **类比边界提醒**：千万不要为了“省事”在测试里把 `Service` 全部 Mock 掉来“假装隔离”——如果把核心业务逻辑和仓储协作都 Mock 掉了，那就不叫集成测试，而是在测你手写的假数据。

---

## 4. 最小化独立 Demo 演练

> 为了剥离业务干扰，我们把本课最核心的两大机制拆成两个零数据库依赖的最小化独立 Demo。请依次运行并亲手做完 4 组 Break-It Lab！

### 4.1 Demo 1：OpenAPI 3.1 单一真相源与契约漂移检测实验室

- **所在目录**：`demos/L24-D01-openapi-contract-and-drift/`
- **本 Demo 只讲透一件事**：同一份 Zod Schema 如何自动编译出 OpenAPI 3.1.0 文档，以及契约测试如何当场抓包“代码返回与契约漂移”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run typecheck
pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：从 Zod 单一真相源自动编译 OpenAPI 3.1 契约文档 ===
OpenAPI 版本: 3.1.0
安全方案: [ 'bearerAuth' ]
POST /notes 摘要: 创建一条笔记
自动生成的 requestBody Schema: {"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","minLength":1,"maxLength":80},"tags":{"type":"array","items":{"type":"string","minLength":1},"maxItems":5,"default":[]}},"required":["title"],"additionalProperties":false}}}}

=== 实验 2：自动化契约一致性检测（正常端点 vs 漂移端点） ===
[正常端点 POST /notes] 契约校验: PASS
[漂移端点 POST /notes-drifted] 契约校验: FAIL
  - 违规字段 id: Expected string, received number
  - 违规字段 createdAt: Required
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L24-D01-openapi-contract-and-drift/src/index.ts`（完整 124 行）：

```ts
import swagger from "@fastify/swagger";
import Fastify, { type FastifyContextConfig } from "fastify";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

/** 1. 单一真相源（SSOT）：运行时校验与 OpenAPI 3.1 文档共用同一份 Zod Schema */
const createNoteBodySchema = z.object({
  title: z.string().trim().min(1).max(80),
  tags: z.array(z.string().min(1)).max(5).default([]),
});
const noteResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  createdAt: z.string(),
});

type AnyZodSchema = z.ZodType<unknown, z.ZodTypeDef, unknown>;
interface RouteOpenApiMeta {
  readonly tags: readonly string[];
  readonly summary: string;
  readonly security?: readonly Record<string, readonly string[]>[];
  readonly body?: AnyZodSchema;
  readonly responses: Readonly<Record<number, AnyZodSchema>>;
}
declare module "fastify" {
  interface FastifyContextConfig {
    openapi?: RouteOpenApiMeta;
  }
}

function toOpenApiSchema(schema: AnyZodSchema): Record<string, unknown> {
  const { $schema: _ignored, ...rest } = zodToJsonSchema(schema, {
    target: "openApi3",
    $refStrategy: "none",
  }) as Record<string, unknown>;
  return rest;
}
const withOpenApi = (openapi: RouteOpenApiMeta): FastifyContextConfig => ({ openapi });

async function main(): Promise<void> {
  const app = Fastify({ logger: false });
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: { title: "Notes Demo API", version: "1.0.0" },
      components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      },
    },
    transform: ({ schema, url, route }) => {
      const meta = route.config?.openapi;
      if (meta === undefined) return { schema, url };
      return {
        url,
        schema: {
          ...schema,
          tags: [...meta.tags],
          summary: meta.summary,
          ...(meta.security ? { security: [...meta.security] } : {}),
          ...(meta.body ? { body: toOpenApiSchema(meta.body) } : {}),
          response: Object.fromEntries(
            Object.entries(meta.responses).map(([k, v]) => [k, toOpenApiSchema(v)]),
          ),
        },
      };
    },
  });

  // 正常端点：严格返回符合 noteResponseSchema 契约的对象
  app.post(
    "/notes",
    {
      config: withOpenApi({
        tags: ["Notes"],
        summary: "创建一条笔记",
        security: [{ bearerAuth: [] }],
        body: createNoteBodySchema,
        responses: { 201: noteResponseSchema },
      }),
    },
    async (request, reply) => {
      const input = createNoteBodySchema.parse(request.body);
      return reply.code(201).send({
        id: "note-1",
        title: input.title,
        tags: input.tags,
        createdAt: "2026-12-19T00:00:00.000Z",
      });
    },
  );

  // 反例端点：模拟重构时偷偷漏掉 createdAt 且把 id 改成数字（契约漂移）
  app.post("/notes-drifted", async (request, reply) => {
    const input = createNoteBodySchema.parse(request.body);
    return reply.code(201).send({ id: 999, title: input.title, tags: input.tags });
  });

  await app.ready();
  console.log("=== 实验 1：从 Zod 单一真相源自动编译 OpenAPI 3.1 契约文档 ===");
  const doc = app.swagger() as {
    openapi?: string;
    components?: { securitySchemes?: Record<string, unknown> };
    paths?: Record<string, { post?: { summary?: string; requestBody?: unknown } }>;
  };
  const postNotes = doc.paths?.["/notes"]?.post;
  console.log("OpenAPI 版本:", doc.openapi);
  console.log("安全方案:", Object.keys(doc.components?.securitySchemes ?? {}));
  console.log("POST /notes 摘要:", postNotes?.summary);
  console.log("自动生成的 requestBody Schema:", JSON.stringify(postNotes?.requestBody));

  console.log("\n=== 实验 2：自动化契约一致性检测（正常端点 vs 漂移端点） ===");
  const okRes = await app.inject({ method: "POST", url: "/notes", payload: { title: "理解 OpenAPI 3.1", tags: ["openapi"] } });
  console.log("[正常端点 POST /notes] 契约校验:", noteResponseSchema.safeParse(okRes.json()).success ? "PASS" : "FAIL");
  const driftRes = await app.inject({ method: "POST", url: "/notes-drifted", payload: { title: "偷偷改坏返回结构", tags: ["drift"] } });
  const driftCheck = noteResponseSchema.safeParse(driftRes.json());
  console.log("[漂移端点 POST /notes-drifted] 契约校验:", driftCheck.success ? "PASS" : "FAIL");
  if (!driftCheck.success) {
    for (const issue of driftCheck.error.issues) console.log(`  - 违规字段 ${issue.path.join(".")}: ${issue.message}`);
  }
  await app.close();
}

void main();
```

- **第 7–16 行**：只写一份 `createNoteBodySchema` 和 `noteResponseSchema`，同时服务于运行时校验和 OpenAPI 生成。
- **第 32–39 行**：`toOpenApiSchema` 调用 `zodToJsonSchema(..., { target: "openApi3", $refStrategy: "none" })` 并剔除顶层 `$schema` 元字段；`withOpenApi` 返回 `FastifyContextConfig`，避免 Fastify 5 在把路由 `config` 的具体对象类型与全局配置类型合并时触发过深交叉类型推导（TypeScript 试图把两个复杂泛型对象强行求交集而报错）。
- **第 51–67 行**：`@fastify/swagger` 的 `transform` 回调把每条路由的 `config.openapi` 实时翻译成标准 OpenAPI 3.1 结构，而不干扰运行时校验管道。
- **第 99 行**：**必须先调用 `await app.ready()`**，等所有异步插件和路由都挂载完毕后，`app.swagger()` 才能输出完整文档。

#### 第 3 步：动手改错实验（Break-It Lab 1A & 1B）

**实验 1A（修改单一真相源，验证文档自动联动）：**
1. 打开 `demos/L24-D01-openapi-contract-and-drift/src/index.ts` 第 7–10 行，在 `createNoteBodySchema` 中新增必填字段：
   ```ts
   priority: z.enum(["low", "high"]),
   ```
2. 重新运行 `pnpm --filter @ts-expert/demo-l24-d01-openapi-contract-and-drift run start`。
3. **你会看到的真实输出关键词**：
   ```text
   自动生成的 requestBody Schema: {"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","minLength":1,"maxLength":80},"priority":{"type":"string","enum":["low","high"]},"tags":{"type":"array","items":{"type":"string","minLength":1},"maxItems":5,"default":[]}},"required":["title","priority"],"additionalProperties":false}}}}
   [正常端点 POST /notes] 契约校验: FAIL
   ```
4. **底层启示**：我们一行 OpenAPI 文档都没手改，文档里立刻自动多了 `priority` 枚举和必填约束，且旧测试请求因为没传 `priority` 立刻暴露失败。**请删掉临时新增行还原代码**。

**实验 1B（故意制造出参漂移，验证契约门禁）：**
1. 删除第 88 行的 `createdAt: "2026-12-19T00:00:00.000Z",`。
2. 重新运行 `start`，你会看到 `[正常端点 POST /notes] 契约校验: FAIL`。
3. **实验收尾**：补回 `createdAt` 行，重跑 `typecheck` 和 `start` 确认恢复 `PASS`。

---

### 4.2 Demo 2：`fastify.inject()` 零端口集成测试与测试数据隔离实验室

- **所在目录**：`demos/L24-D02-inject-integration-and-isolation/`
- **本 Demo 只讲透一件事**：`fastify.inject()` 如何零端口直通完整 Fastify 管道，以及共享状态如何制造 Flaky Test、如何用独立实例工厂彻底解决。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run typecheck
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run start
pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run test
```

**预期输出（`start` 与 `test`）：**

```text
=== 实验 1：fastify.inject() 零端口直通完整管道（无需 listen） ===
传入空白标题的状态码: 400 响应: {"code":"VALIDATION_ERROR","message":"任务标题不能为空"}

=== 实验 2：反例 — 共享全局 app 导致用例 2 被用例 1 的脏数据污染 ===
用例 2 期望 total = 0，实际读到 total = 1 → 结论: FAIL（发生测试串味污染！）

=== 实验 3：正例 — 每个用例独立工厂实例 + close() 清理，顺序无关 ===
用例 2 期望 total = 0，实际读到 total = 0 → 结论: PASS（100% 隔离干净）
```

```text
 ✓ src/index.test.ts (3 tests)
 Test Files  1 passed (1)
      Tests  3 passed (3)
```

#### 第 2 步：逐段拆解代码（零跳步）
先看工厂文件 `demos/L24-D02-inject-integration-and-isolation/src/app.ts`（完整 43 行）：

```ts
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError, z } from "zod";

export interface TaskItem {
  readonly id: number;
  readonly title: string;
}

const createTaskBodySchema = z.object({
  title: z.string().trim().min(1, "任务标题不能为空"),
});

/**
 * 应用工厂函数：每次调用都创建全新的 Fastify 实例与独立内存任务列表，
 * 从源头保证每个测试用例互不污染。
 */
export function createTaskApp(): FastifyInstance {
  const app = Fastify({ logger: false });
  const tasks: TaskItem[] = [];

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        message: error.issues[0]?.message ?? "参数校验失败",
      });
    }
    return reply.code(500).send({ code: "INTERNAL_ERROR" });
  });

  app.get("/tasks", async () => {
    return { items: [...tasks], total: tasks.length };
  });

  app.post("/tasks", async (request, reply) => {
    const { title } = createTaskBodySchema.parse(request.body);
    const created: TaskItem = { id: tasks.length + 1, title };
    tasks.push(created);
    return reply.code(201).send(created);
  });

  return app;
}
```

再看隔离测试套件 `demos/L24-D02-inject-integration-and-isolation/src/index.test.ts`（完整 48 行）：

```ts
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTaskApp } from "./app.js";

describe("L24-D02: fastify.inject() 零端口集成测试与隔离", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    // 每个测试用例开跑前，创建全新隔离的实例
    app = createTaskApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("用例 1：POST /tasks 应创建任务并返回 201", async () => {
    const createRes = await app.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "编写 OpenAPI 契约测试" },
    });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.json()).toEqual({ id: 1, title: "编写 OpenAPI 契约测试" });
  });

  it("用例 2：GET /tasks 在独立隔离环境下初始总数为 0（不受用例 1 影响）", async () => {
    const listRes = await app.inject({ method: "GET", url: "/tasks" });

    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()).toEqual({ items: [], total: 0 });
  });

  it("用例 3：非法空白标题应完整经过校验与全局错误处理器返回 400", async () => {
    const badRes = await app.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "" },
    });

    expect(badRes.statusCode).toBe(400);
    expect(badRes.json()).toEqual({
      code: "VALIDATION_ERROR",
      message: "任务标题不能为空",
    });
  });
});
```

#### 第 3 步：动手改错实验（Break-It Lab 2A & 2B）

**实验 2A（故意共享同一个 `app`，亲眼制造 Flaky 串味故障）：**
1. 打开 `demos/L24-D02-inject-integration-and-isolation/src/index.test.ts` 第 6–15 行，把 `let app` + `beforeEach` + `afterEach` 临时替换成顶层共享的一行：
   ```ts
   const app: FastifyInstance = createTaskApp();
   ```
2. 重新运行 `pnpm --filter @ts-expert/demo-l24-d02-inject-integration-and-isolation run test`。
3. **你会看到的真实 Vitest 失败 diff**：
   ```text
   FAIL  src/index.test.ts > L24-D02: fastify.inject() 零端口集成测试与隔离 > 用例 2：GET /tasks 在独立隔离环境下初始总数为 0（不受用例 1 影响）
   AssertionError: expected { Object (items, total) } to deeply equal { items: [], total: +0 }
   -   "items": [],
   -   "total": 0,
   +   "items": [
   +     {
   +       "id": 1,
   +       "title": "编写 OpenAPI 契约测试",
   +     },
   +   ],
   +   "total": 1,
   ```
4. **实验收尾**：把 `beforeEach` / `afterEach` 改回原样，重跑 `test` 确认恢复 3/3 通过！

**实验 2B（验证 `inject()` 真实走完正常业务与序列化）：**
1. 打开 `demos/L24-D02-inject-integration-and-isolation/src/index.ts` 第 14 行，把 `payload: { title: "   " }` 临时改成 `payload: { title: "通过安检的任务" }`。
2. 运行 `start`，你会看到输出变为 `传入空白标题的状态码: 201 响应: {"id":1,"title":"通过安检的任务"}`。
3. **实验收尾**：改回 `payload: { title: "   " }` 并重跑 `start` 确认恢复。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么 `@fastify/swagger` 必须用 `fastify-plugin`（`fp()`）包裹，且要在业务路由之前注册？
回想 `L20` 学过的 Fastify 封装树（Encapsulation）：
- Fastify 每次调用 `app.register(plugin)` 时，默认会创建一个隔离的子作用域；如果 `openapiPlugin` 不包 `fp()`，它内部注册的 `onRoute` 钩子就**完全监听不到兄弟插件（`authRoutes`、`bookmarkRoutes`）注册的路由**，导致 `/docs/json` 里的 `paths` 一片空白！
- 同时，`@fastify/swagger` 依赖 Fastify 的 `onRoute` 生命周期钩子收集路由元数据，因此它**必须在所有业务路由之前注册**，这样每注册一条 `app.get`/`app.post`，`swagger` 就能立刻记录下来并在 `await app.ready()` 阶段触发 `transform` 编译出完整的 OpenAPI 3.1 JSON。

### 5.2 `fastify.inject()` 底层究竟怎么做到“不占端口却走完真实管道”？
当你调用 `app.inject({ method: "POST", url: "/api/bookmarks", headers, payload })` 时：
1. Fastify 自动确保内部异步插件全部 `ready()`；
2. 底层库 **`light-my-request`** 在内存中伪造了一对符合 Node.js `http.IncomingMessage` 和 `http.ServerResponse` 接口的对象（连 `Readable` 请求流和 `Buffer` 分片都一模一样）；
3. 直接把这对内存对象喂给 Fastify 的主路由入口 `app.routing(req, res)`；
4. 请求依次穿过 `onRequest`、`preParsing`、`preValidation`、`preHandler`（包含我们的 `app.requireAuth`）、路由处理器、Zod 校验、Service、Repository、出参 DTO、`onSend`（包含我们的 `x-response-time` 耗时头）和 `setErrorHandler`（RFC 7807），最后把响应流收集成 `{ statusCode, headers, body, json() }` 返回给 Vitest！

正因如此，它在毫秒级完成测试的同时，拥有极高的真实度与零端口冲突优势。

---

## 6. 实战项目集成与 P3 正式结项验收（`projects/p3-bookmark-api-service/`）

本课我们为 `projects/p3-bookmark-api-service` 补齐了最后两块企业级基石——**OpenAPI 3.1 / Swagger UI 自动契约文档**与**全链路集成测试闭环**，正式完成 Phase 3 实战项目 **P3** 的结项交付！

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p3-bookmark-api-service/package.json` | 新增 `@fastify/swagger`、`@fastify/swagger-ui`、`zod-to-json-schema`，扩展 `test:pg` 覆盖两套真库集成测试 |
| `修改` | `projects/p3-bookmark-api-service/src/schemas/bookmark-schemas.ts` | 导出 `rawListBookmarksQuerySchema` 供 OpenAPI 3.1 直接复用 |
| `新增` | `projects/p3-bookmark-api-service/src/plugins/openapi.ts` | 基于 `fp()` 的全局 OpenAPI 3.1.0 + Swagger UI（`/docs`、`/docs/json`）插件与 `withOpenApi` 工具 |
| `修改` | `projects/p3-bookmark-api-service/src/routes/health.ts`、`auth.ts`、`bookmarks.ts` | 为全部 11 个接口补充 `config: withOpenApi(...)` 契约元数据（复用 Zod Schema + `BEARER_SECURITY` + `ProblemDetails`） |
| `修改` | `projects/p3-bookmark-api-service/src/app.ts` | 在业务路由之前注册 `openapiPlugin`，支持 `enableSwaggerUi` 开关 |
| `新增` | `projects/p3-bookmark-api-service/src/test/test-helpers.ts` | 测试夹具工厂（`createTestAppTracker`、`registerUserViaApi`、`createBookmarkViaApi`、`bearerHeader`） |
| `新增` | `projects/p3-bookmark-api-service/src/openapi.test.ts` | OpenAPI 3.1 契约文档完整性与 Swagger UI 可访问性测试（2 条） |
| `新增` | `projects/p3-bookmark-api-service/src/integration/bookmark-api.e2e.test.ts` | 端到端业务闭环与测试隔离集成测试（2 条） |
| `新增` | `projects/p3-bookmark-api-service/src/integration/prisma-e2e.pg.test.ts` | 可选真实 PostgreSQL 16 + `fastify.inject()` 端到端集成测试（`RUN_PG_TESTS=1` 开关） |
| `修改` | `projects/p3-bookmark-api-service/README.md` | 升级为 P3 正式结项交付与验收文档 |

### 关键实现解析

#### 1. 单一真相源 OpenAPI 3.1 插件（`src/plugins/openapi.ts`）
在 `src/plugins/openapi.ts` 中，我们用 `fp()` 打破封装，先注册 `@fastify/swagger`（声明 `openapi: "3.1.0"`、`bearerAuth` 与 `ProblemDetails`），再在 `transform` 中把路由 `config.openapi` 的 Zod Schema 翻译为 JSON Schema，最后挂载 `@fastify/swagger-ui` 到 `/docs`：

```ts
// projects/p3-bookmark-api-service/src/plugins/openapi.ts（第 98–174 行完整注册与 transform 实现）
    await app.register(swagger, {
      openapi: {
        openapi: "3.1.0",
        info: {
          title: "P3 Bookmark & Tag REST API",
          description:
            "Phase 3 实战项目 P3：基于 Fastify 5 + Zod + Prisma 6 + PostgreSQL 16 的多用户私有书签与标签服务。",
          version: "1.0.0",
        },
        tags: [
          { name: "Health", description: "服务存活与健康状态探针" },
          {
            name: "Auth",
            description: "注册、登录、Refresh Token 轮换与当前用户信息",
          },
          {
            name: "Bookmarks",
            description: "需 Bearer JWT 认证的私有书签 CRUD、多标签检索与游标分页",
          },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
              description: "在右侧填入登录或注册返回的 accessToken（无需手动加 Bearer 前缀）",
            },
          },
          schemas: {
            ProblemDetails: toOpenApiJsonSchema(problemDetailsSchema),
          },
        },
      },
      transform: ({ schema, url, route }) => {
        const meta = route.config?.openapi;
        if (meta === undefined) {
          return { schema, url };
        }

        const responseMap: Record<string, unknown> = {};
        for (const [statusCode, spec] of Object.entries(meta.responses)) {
          if (isEmptyResponse(spec)) {
            responseMap[statusCode] = {
              type: "null",
              description: spec.description,
            };
          } else {
            responseMap[statusCode] = toOpenApiJsonSchema(spec);
          }
        }

        const nextSchema: Record<string, unknown> = {
          ...schema,
          tags: [...meta.tags],
          summary: meta.summary,
          ...(meta.description !== undefined
            ? { description: meta.description }
            : {}),
          ...(meta.security !== undefined
            ? { security: [...meta.security] }
            : {}),
          ...(meta.body !== undefined
            ? { body: toOpenApiJsonSchema(meta.body) }
            : {}),
          ...(meta.params !== undefined
            ? { params: toOpenApiJsonSchema(meta.params) }
            : {}),
          ...(meta.querystring !== undefined
            ? { querystring: toOpenApiJsonSchema(meta.querystring) }
            : {}),
          response: responseMap,
        };

        return { schema: nextSchema, url };
      },
    });
```

#### 2. 防契约漂移的自动化门禁（`src/openapi.test.ts`）
我们在 `src/openapi.test.ts` 中直接用 `app.inject({ method: "GET", url: "/docs/json" })` 拉取运行时生成的 OpenAPI 3.1 文档，并逐一断言全部 11 个端点（`/health`、5 个 `/api/auth/*`、5 个 `/api/bookmarks/*`）都存在、都有 `summary` 和 `responses`，且受保护路由全部声明了 `security: [{ bearerAuth: [] }]`。今后只要有人新增路由忘了配 OpenAPI，测试立刻红牌报警！

#### 3. 真实 PostgreSQL 测试库隔离清理（`src/integration/prisma-e2e.pg.test.ts`）
在 `prisma-e2e.pg.test.ts` 中，每个用例使用 `e2e-${Date.now()}` 生成专属测试邮箱和标签，并在 `afterEach` 中精准回收本用例写入的用户与标签（依赖 `L21`/`L23` 的 `onDelete: Cascade` 一并清理关联书签、中间表与刷新令牌），确保在连接真实 Docker PostgreSQL 16 时既能跑通全链路，又绝不把脏数据留在开发库里。

### P3 正式结项验收命令与预期输出

在仓库根目录依次执行以下命令：

```powershell
# 1. 校验 L24 两个最小化独立 Demo
pnpm run verify:lesson -- L24

# 2. 校验 P3 Prisma Schema 与严格类型检查
$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"
pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck

# 3. 执行 P3 全套离线单元测试、OpenAPI 契约测试与 E2E 集成测试
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

预期看到 **10 套测试文件、34 条离线测试 100% 通过**（2 套可选真实 PostgreSQL 测试在未设置 `RUN_PG_TESTS=1` 时自动优雅跳过）：

```text
 ✓ src/errors/problem-details.test.ts (4 tests)
 ✓ src/config/env.test.ts (6 tests)
 ✓ src/utils/cursor.test.ts (2 tests)
 ✓ src/repositories/prisma-auth-repository.test.ts (2 tests)
 ✓ src/security/jwt.test.ts (3 tests)
 ↓ src/repositories/prisma-bookmark-repository.pg.test.ts (1 test | 1 skipped)
 ✓ src/repositories/prisma-bookmark-repository.test.ts (5 tests)
 ✓ src/security/password.test.ts (2 tests)
 ↓ src/integration/prisma-e2e.pg.test.ts (1 test | 1 skipped)
 ✓ src/openapi.test.ts (2 tests)
 ✓ src/integration/bookmark-api.e2e.test.ts (2 tests)
 ✓ src/app.test.ts (6 tests)

 Test Files  10 passed | 2 skipped (12)
      Tests  34 passed | 2 skipped (36)
```

> **本地体验 Swagger UI**：运行 `pnpm --filter @ts-expert/p3-bookmark-api-service run start`，在浏览器打开 `http://127.0.0.1:3000/docs` 即可在线注册用户、复制 `accessToken` 点右上角 **Authorize** 解锁鉴权，并直接点按钮体验全部 11 个接口！

---

## 7. 高频报错与踩坑 FAQ

### Q1：直接把 Zod 对象放进 Fastify 路由 `schema.body` 时报错 `FST_ERR_SCH_VALIDATION_BUILD`，或者报错突然从中文变成英文？
- **根因解析**：Fastify 默认的 `schema` 字段交给内置 AJV 引擎编译，AJV 只认 JSON Schema 不认 Zod 对象；就算手动转成了 JSON Schema 塞进 `schema.body`，AJV 也会抢在 Zod 之前拦截并返回英文 `FST_ERR_VALIDATION`，覆盖掉我们定制的中文 Zod 提示与 `422` RFC 7807 格式。
- **一步步修复法**：
  1. 把路由文档用的 Zod Schema 放在 `config: withOpenApi({ body: ... })` 而不是原生 `schema.body`；
  2. 在 `@fastify/swagger` 的 `transform` 回调里按需转换为 OpenAPI 3.1 JSON Schema；
  3. 运行时依然只用 `parseXxx(request.body)` 做唯一校验。

### Q2：调用 `app.swagger()` 报错 `TypeError: app.swagger is not a function`，或者 `/docs/json` 里的 `paths` 是空对象 `{}`？
- **根因解析**：通常由 3 个原因之一引起：① 忘了在调用 `app.swagger()` 之前执行 `await app.ready()`；② 封装 Swagger 的插件忘了用 `fastify-plugin`（`fp()`）包裹，导致插件被封装隔离看不到外部业务路由；③ `openapiPlugin` 注册顺序排在了业务路由之后。
- **一步步修复法**：
  1. 确认 `openapiPlugin` 外层包裹了 `fp(...)`；
  2. 在 `src/app.ts` 中把 `app.register(openapiPlugin)` 写在所有业务路由注册之前；
  3. 若在脚本里手工调用 `app.swagger()`，务必先 `await app.ready()`。

### Q3：在 Swagger UI（`/docs`）里点击 `POST /api/bookmarks` 点 “Execute”，明明已经填了 Token，为什么还是返回 `401 INVALID_AUTHORIZATION_HEADER`？
- **根因解析**：Swagger UI 在配置了 `type: "http", scheme: "bearer"` 后，会自动在请求头前帮你加上 `Bearer ` 前缀。如果你在 Authorize 弹窗里又手动输入了 `Bearer eyJhbGci...`，实际发出的请求头会变成 `Authorization: Bearer Bearer eyJhbGci...`，被后端鉴权插件拒绝。
- **一步步修复法**：
  1. 点击 Swagger UI 右上角 **Authorize** → **Logout** 清除旧值；
  2. 只粘贴纯 `accessToken` 字符串本身（以 `eyJ` 开头，不要带 `Bearer `），再点 **Authorize** 即可。

### Q4：Vitest 跑多个集成测试文件时，偶尔出现 `409 EMAIL_ALREADY_REGISTERED` 或列表条数多出几条？
- **根因解析**：测试用例之间共享了同一个 `FastifyInstance`、共享内存仓储或共享真实测试库记录，导致前一个用例写入的数据污染了后一个用例（Flaky Test）。
- **一步步修复法**：
  1. 内存模式下，为每个测试或 `beforeEach` 调用工厂函数创建全新 `app`，并在 `afterEach` 调用 `await app.close()`；
  2. 真实 PostgreSQL 模式下，为每次测试生成唯一隔离前缀，并在 `afterEach` 中精准清理本用例制造的数据。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：既然已经用 Zod 自动生成了 OpenAPI 3.1 文档，是不是以后写后端接口就再也不用写任何文档注释或说明了？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：不是。Zod 自动生成解决的是**数据结构契约同步**（字段名、类型、必填性、枚举、长度边界），避免“契约漂移”；但**业务语义、状态流转规则、幂等与安全副作用**（例如“重放旧 Refresh Token 会吊销整族会话”、“访问他人私有书签返回 404 防探测”）必须通过 `summary` 与 `description` 人工写清。
- **原理解析**：工具擅长保证结构精确一致，人类擅长解释业务意图，两者结合才是高质量 API 契约。

</details>

**题 2**：我们已经有 20 多条单元测试了，为什么还需要用 `fastify.inject()` 编写后端集成测试？它和真实端口 `listen()` 测试有什么区别？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：单元测试只测单个函数/类，测不到“模块拼接缝隙”（例如路由忘了挂 `requireAuth`、插件漏包 `fp()`、错误处理器没设 `application/problem+json`）；`fastify.inject()` 集成测试能一次性穿透完整请求管道验证协作正确性。相比 `listen()`，它不占用操作系统 TCP 端口、零 `EADDRINUSE` 冲突且毫秒级完成，只跳过了最外层的真实网卡 Socket。
- **原理解析**：单元测试保障“零件合格”，`inject()` 集成测试保障“整机组装跑通”。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段测试代码在单独跑 `用例 2` 时通过，但整份文件一起跑时 `用例 2` 必然失败。请指出问题所在并给出修复写法：

```ts
describe("书签接口测试", () => {
  const app = buildBookmarkApp();

  it("用例 1：注册 alice", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "alice@example.com", name: "Alice", password: "Password123" },
    });
    expect(res.statusCode).toBe(201);
  });

  it("用例 2：再次用干净环境注册 alice", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "alice@example.com", name: "Alice", password: "Password123" },
    });
    expect(res.statusCode).toBe(201);
  });
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：第 2 行在 `describe` 顶层只调用了一次 `buildBookmarkApp()`，导致两个用例共享同一个内存 `InMemoryAuthRepository`。用例 1 注册了 `alice@example.com` 后，用例 2 再注册同一个邮箱必然触发 `409 EMAIL_ALREADY_REGISTERED` 失败；同时也没有在 `afterEach` 中调用 `await app.close()`。
- **推荐修复写法**：
```ts
describe("书签接口测试", () => {
  const tracker = createTestAppTracker();

  afterEach(async () => {
    await tracker.closeAll();
  });

  it("用例 1：注册 alice", async () => {
    const app = tracker.createApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "alice@example.com", name: "Alice", password: "Password123" },
    });
    expect(res.statusCode).toBe(201);
  });

  it("用例 2：再次用干净环境注册 alice", async () => {
    const app = tracker.createApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: "alice@example.com", name: "Alice", password: "Password123" },
    });
    expect(res.statusCode).toBe(201);
  });
});
```

</details>

**题 4**：某同学把 `@fastify/swagger` 封装进了自定义插件 `myDocsPlugin`，并在 `app.ts` 中写成了下面这样，结果访问 `/docs/json` 时 `paths` 里一个业务路由都没有。请找出其中 **2 处**致命错误：

```ts
async function myDocsPlugin(app: FastifyInstance) {
  await app.register(swagger, { openapi: { openapi: "3.1.0", info: { title: "API", version: "1.0.0" } } });
}

// app.ts
void app.register(bookmarkRoutes, { prefix: "/api/bookmarks", service });
void app.register(myDocsPlugin);
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：
  1. `myDocsPlugin` **没有用 `fastify-plugin`（`fp()`）包裹**，导致 `@fastify/swagger` 的路由收集钩子被隔离在 `myDocsPlugin` 自己的子作用域里，看不到兄弟插件 `bookmarkRoutes`；
  2. **注册顺序颠倒**：`myDocsPlugin` 注册在 `bookmarkRoutes` 之后，错过了 `bookmarkRoutes` 注册时触发的 `onRoute` 钩子。
- **推荐修复写法**：用 `fp(myDocsPlugin)` 包裹，并在 `app.ts` 中把 `app.register(myDocsPlugin)` 移到 `bookmarkRoutes` 之前注册。

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：如果要在 P3 中新增一个受保护接口 `GET /api/bookmarks/stats`，返回当前登录用户的 `{ totalBookmarks: number, uniqueTags: number }`，请写出：① 对应的 Zod 出参 Schema；② 路由 `config: withOpenApi(...)` 声明；③ 你会在 `openapi.test.ts` 和 `bookmark-api.e2e.test.ts` 中各补充哪 1 条断言？

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `bookmark-schemas.ts` 定义 `bookmarkStatsResponseSchema` 作为单一真相源；
  2. 在 `bookmarkRoutes` 中（注意放在 `/:id` 静态路由优先位置，或确保 Fastify 静态路径匹配优先）注册 `GET /stats`，配置 `security: BEARER_SECURITY`、`responses: { 200: bookmarkStatsResponseSchema, 401: problemDetailsSchema }`；
  3. 在 `openapi.test.ts` 的 `expectedOperations` 数组追加 `["/api/bookmarks/stats", "get"]` 防漏文档；在 `bookmark-api.e2e.test.ts` 中断言用户 A 创建 2 条带重复标签的书签后，A 查 `/stats` 返回 `{ totalBookmarks: 2, uniqueTags: ... }`，而未创建书签的用户 B 查 `/stats` 返回 `{ totalBookmarks: 0, uniqueTags: 0 }`（验证归属隔离）。
- **参考 Schema 与路由元数据示例**：
```ts
export const bookmarkStatsResponseSchema = z.object({
  totalBookmarks: z.number().int().nonnegative(),
  uniqueTags: z.number().int().nonnegative(),
});

// 路由配置片段
config: withOpenApi({
  tags: ["Bookmarks"],
  summary: "统计当前用户的书签与标签总数",
  security: BEARER_SECURITY,
  responses: {
    200: bookmarkStatsResponseSchema,
    401: problemDetailsSchema,
  },
})
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **代码即文档，杜绝两张皮**：以 Zod Schema 作为唯一真相源，通过 `zod-to-json-schema` + `@fastify/swagger` 的 `transform` 自动编译 OpenAPI 3.1.0，改一处两处同步，且不破坏 Zod 原有的中文 RFC 7807 报错。
2. **契约需要自动化门禁**：用集成测试直接请求 `/docs/json` 校验版本、安全方案与全量端点覆盖，并对真实响应做 Zod 契约断言，把契约漂移消灭在合并代码前。
3. **`fastify.inject()` 零端口测全链路**：无需 `listen()` 占端口，即可毫秒级贯通路由、插件、鉴权、校验、业务、仓储与全局错误映射。
4. **测试隔离高于一切**：每个用例必须拥有干净独立的状态（独立 `app` 工厂或真库前缀清理 + `afterEach` 回收），绝不向 Flaky Test 妥协。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| OpenAPI 规范（OAS 3.1） | 国际通用的 REST API 机器可读说明书标准，描述路径、参数、响应、状态码与鉴权方式 |
| Swagger UI | 读取 OpenAPI JSON 并渲染成可在线填参数调试接口的交互式网页文档面板 |
| 契约漂移与单一真相源（Contract Drift / SSOT） | 代码改了文档没同步叫契约漂移；让校验与文档共用同一份 Zod Schema 即单一真相源 |
| JSON Schema | 描述 JSON 对象字段、类型、必填与边界规则的通用规范，是 OpenAPI 3.1 的底层基石 |
| 安全方案定义（Security Scheme / `bearerAuth`） | 在 OpenAPI `components.securitySchemes` 中声明 Bearer JWT 认证方式供 Swagger UI 解锁鉴权 |
| 进程内请求注入（`fastify.inject()`） | 不绑定 TCP 端口、直接在进程内存中把 HTTP 请求灌入 Fastify 完整管道的测试技术 |
| 后端集成测试（Backend Integration Testing） | 串联路由、插件、校验、服务、仓储与错误处理的整链路验证，补足纯单元测试盲区 |
| 测试数据隔离与不稳定测试（Test Isolation / Flaky Test） | 用例彼此独立不串味叫隔离；因共享状态导致时过时挂的不可靠测试叫 Flaky Test |
| 测试夹具工厂（Test Fixture Factory） | 统一封装测试用户、令牌、书签与 `app` 追踪回收的辅助工具函数集合 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期 · 契约与测试质量审查）
- **推荐这样用 AI（绿灯行为）**：
  > “这是我服务自动生成的 OpenAPI 3.1 文档（`/docs/json` 片段）和 `test-helpers.ts`。请帮我补充 5 条高价值的 `fastify.inject()` 边界集成测试用例（覆盖非法游标、越权 404、空 PATCH、刷新重放与契约校验），要求每个用例必须使用独立 `tracker.createApp()`，禁止 Mock Service 或放宽状态码断言。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 当测试跑红时让 AI “帮我把测试改绿”，结果 AI 偷偷把 `expect(res.statusCode).toBe(201)` 放宽成 `expect([200, 201, 400]).toContain(res.statusCode)` 或 Mock 掉了真实逻辑；
  - ❌ 让 AI 手写一份和代码毫无关联的静态 `openapi.yaml` 充数，而不通过 Zod 与真实路由自动生成。

### 下节预告
恭喜你圆满完成 **Phase 3（L19–L24）** 并正式交付验收了 **P3 实战项目**！你现在已经彻底看透了 HTTP、Fastify 插件、PostgreSQL/Prisma、JWT 安全认证、OpenAPI 3.1 与集成测试的底层逻辑。
但如果你回头看看 `projects/p3-bookmark-api-service/src/app.ts`，会发现随着业务膨胀，我们在 `buildBookmarkApp` 里手动 `new Repository` → `new Service` → 传给每个 `Routes` 的“手工装配胶水代码”正在越变越长——如果以后有 30 个 Service、15 个 Repository 和多层权限/事务切面，手工装配就会变成维护灾难！
下一课我们将正式开启 **Phase 4：中大型企业级后端架构实战——NestJS 深度**，从 **`L25`：为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质** 起航，亲手写一个 50 行零依赖迷你 DI 容器，彻底破除“装饰器魔法”！下阶段见！
