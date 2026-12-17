# `L20`：轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期

> **所属阶段**：`Phase 03 - Node.js 后端底层原理与轻量级 API 工程` | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L19（HTTP 与 Node.js 网络层）](../L19-http-and-node-network-layer/02-lesson.md)、[L10（Promise 与 Zod 校验）](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md)、[L18（环境变量 Fail-Fast 校验）](../../phase-02-modern-frontend/L18-testing-library-styles-and-build/02-lesson.md)
> **关联 Demo**：`demos/L20-D01-fastify-lifecycle-hooks`、`demos/L20-D02-fastify-plugin-encapsulation`
> **关联项目**：`projects/p3-bookmark-api-service`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清 **Fastify 5** 如何封装原生 `node:http`，以及 **基数树（Radix Tree）** 路由查表与手写 `if/else` 的本质区别。
- [ ] 完整说出一次请求经过 Fastify 8 个生命周期阶段的顺序，并理解在 `onRequest` 提前 `return reply.send()` 时的短路机制。
- [ ] 区分 Fastify 默认的 **插件封装隔离（Encapsulation）** 与 **`fastify-plugin`（`fp()`）打破封装**，定位“装饰器变成 `undefined` 或钩子不生效”的原因。
- [ ] 在 `projects/p3-bookmark-api-service` 中完成 **Route / Service / Repository** 三层重构、Zod 环境变量 **Fail-Fast** 校验，并用 `app.inject()` 跑通全套测试。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认前序环境与工具正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

回顾上一课 `L19`，我们亲手用原生 `node:http` 写出了一个 163 行的 `server.ts`。虽然只有 5 个书签接口，但你可能已经感受到三大隐忧：
1. **手写路由全是 `if/else` 面条**：每加一个接口（比如以后加 `/api/tags/:tagId/bookmarks`），就得手写 `startsWith`、`slice`、`decodeURIComponent`，既容易漏掉 `/` 斜杠边界，又容易因为忘记 `return;` 触发 `ERR_HTTP_HEADERS_SENT`。
2. **公共逻辑无处安放**：如果想给**所有接口**加上“统计接口耗时并写入响应头”，或者以后要加“登录校验”，原生写法只能把计时代码复制粘贴到每一个 `if` 分支里。
3. **环境变量与业务代码纠缠**：`PORT`、`HOST` 散落在 `index.ts` 里手写正则校验，书签的 `Map` 存储、业务规则、HTTP 状态码全部挤在同一个文件里——下一课（`L21`）要把内存 `Map` 换成真正的 PostgreSQL 数据库时，几乎要重写整个文件。

今天引入的轻量级现代后端框架 **Fastify 5**，就是专门用来把这些重复底层脏活接管过去，同时保持架构透明、性能极高、边界极清晰的工程利器。

---

## 3. 核心概念精讲

### 3.1 Fastify 5 是什么？它如何接管原生 `node:http`？

> **新术语解释**：**请求体与响应对象（`FastifyRequest` / `FastifyReply` / `reply.send()`）** —— Fastify 在原生 `IncomingMessage` 和 `ServerResponse` 外面套的一层“带遥控器的增强包装”。你不再需要手动 `for await` 拼 `Buffer` 或手动 `JSON.stringify` + `res.end()`，只需直接 `return { ok: true }` 或 `return reply.code(201).send(data)`，Fastify 会自动帮你完成流解析、JSON 序列化和响应头发送。

如果说 `L19` 的原生 `node:http` 就像**自己从零搭帐篷**（一根杆子一根绳子自己系），那 **Fastify 5** 就像**模块化快装营地**——底层依然是 `node:http` 这块地基，但它帮你把三件苦力活标准化了：
1. **基数树（Radix Tree）路由匹配**：把路由路径按公共前缀拆成一棵树（比如 `/api/bookmarks` 和 `/api/bookmarks/:id` 共享 `/api/bookmarks` 主干），无论你有 5 个还是 500 个接口，查找速度都极快，不再需要挨个走 `if/else`。
2. **自动请求体解析与体积上限保护**：原生默认内置 `application/json` 与 `text/plain` 解析器，配合 `bodyLimit` 配置自动拦截超长请求体（`413`）和畸形 JSON（`400`），且遇到 `application/xml` 等不支持的格式自动拦截为 `415`。
3. **内置 `app.inject()` 无端口测试器**：不用真的占电脑网卡端口，就能在内存里完整跑通一次 HTTP 请求。

### 3.2 请求生命周期与 Hook 拦截顺序

> **新术语解释**：**请求生命周期与钩子（Request Lifecycle / Hook）** —— 一次 HTTP 请求从进门到回包，在框架内部依次经过的固定流水线阶段；**Hook（钩子）** 就是你在特定关卡挂上的拦截处理函数（例如进门前记时、发回前加响应头）。

#### 生活化类比：机场登机流水线
想象旅客从进入航站楼到飞机起飞的全过程。不管你把“安检提示牌”挂在走廊哪面墙上，旅客永远必须按固定顺序走完 **8 个关卡**：

```mermaid
flowchart LR
  R["HTTP 请求进入"] --> H1["1. onRequest<br/>刚进门：限流/鉴权"]
  H1 --> H2["2. preParsing<br/>拆箱前：读流之前"]
  H2 --> H3["3. preValidation<br/>已解包：参数校验前"]
  H3 --> H4["4. preHandler<br/>校验完：进业务前"]
  H4 --> H5["5. handler<br/>核心业务逻辑"]
  H5 --> H6["6. preSerialization<br/>序列化 JSON 前"]
  H6 --> H7["7. onSend<br/>字节就绪：加响应头"]
  H7 --> H8["8. onResponse<br/>响应已发出：记耗时"]

  H1 -. "提前 return reply.send()<br/>(跳过 2~5 步)" .-> H6
  H5 -. "抛出异常" .-> ERR["onError / setErrorHandler"]
  ERR --> H6
```

- **为什么顺序固定？**：哪怕你在代码第 1 行先写了 `app.addHook("onResponse", ...)`，第 20 行才写 `app.addHook("onRequest", ...)`，Fastify 依然会严格按照 `1 → 2 → 3 → 4 → 5 → 6 → 7 → 8` 的流水线顺序执行！
- **如果安检口直接劝返（短路）**：如果你在 `1. onRequest` 里发现用户没带门票，直接写了 `return reply.code(401).send({ error: "UNAUTHORIZED" })`，Fastify 会立刻跳过 `2. preParsing`、`3. preValidation`、`4. preHandler` 和 `5. handler`，直接带着你的 401 错误对象去执行 `6. preSerialization` → `7. onSend` → `8. onResponse`！

> **类比边界提醒**：现实中机场安检口通常只有一个，而 Fastify 的每个阶段都允许挂载**多个**同类钩子（同阶段内按注册先后排队执行）。另外，在 `async` 钩子中调用 `reply.send(...)` 时**必须配合 `return`**，否则函数体后续代码还会继续往下跑，甚至引发微任务交错！

### 3.3 插件封装隔离（Encapsulation）与 `fastify-plugin`

> **新术语解释**：
> - **Fastify 插件封装与作用域隔离（Encapsulation / `fastify-plugin`）** —— 在 Fastify 中，每调用一次 `fastify.register(plugin)`，默认就会为它建一间互相隔离的独立作用域；只有用 `fastify-plugin`（简称 `fp()`）包裹插件，才能打破这层隔离，把工具和钩子共享给父级和兄弟插件。
> - **装饰器（Decorator / `decorate`）** —— Fastify 提供的标准挂载方法，用来安全地往 `fastify` 实例、`request` 或 `reply` 上挂载共享工具（例如数据库连接或版本号）。
> - **路由前缀（Route Prefix）** —— 在 `fastify.register(routes, { prefix: "/api/bookmarks" })` 中统一为子插件所有路由加上的公共路径开头。

#### 生活化类比：独立部门办公室 vs 集团总前台
很多初学者刚用 Fastify 时，会遇到一个“灵异现象”：**我在 A 插件里用 `app.decorate` 挂了个工具，或者用 `app.addHook` 加了个全局计时，为什么 B 插件里完全拿不到？**

答案就在于 Fastify 的**作用域树（Scope Tree）**：

```mermaid
flowchart TD
  ROOT["Root 根实例<br/>（注册了 fp() 包装的 requestTimingPlugin）"]
  ROOT -->|"自动向下继承共享工具与 Hook"| P1["业务插件 1：healthRoutes<br/>可见 requestTimingPlugin"]
  ROOT -->|"自动向下继承共享工具与 Hook"| P2["业务插件 2：bookmarkRoutes<br/>prefix: /api/bookmarks<br/>可见 requestTimingPlugin"]
  P1 -. "默认封装隔离：<br/>彼此看不见内部 decorate/Hook" .- P2
```

- **普通插件 = 独立部门办公室**：部门内部自己装的打印机（`decorate`）和内部规章（`addHook`），集团总部和隔壁部门都看不见、用不了。**业务路由插件（如 `bookmarkRoutes`）就应该保持普通插件**，这样它的前缀和局部钩子才不会污染别人。
- **包上 `fp()` = 集团总前台公共设施**：当你写的是“所有接口都要用的计时器、数据库连接、鉴权工具”时，用 `fp(myPlugin)` 包裹它，Fastify 就不会给它建隔离小房间，而是直接安装到父级大厅里，让所有兄弟插件共享！

> **类比边界提醒**：在 Fastify 里**继承是单向向下的**——父级注册的公共工具，所有子插件都能用；但普通子插件内部注册的工具，绝对不会泄露给父级或兄弟插件。

### 3.4 内存注入测试（`app.inject()`）、Fail-Fast 与三层架构

> **新术语解释**：
> - **内存注入测试（`app.inject()` / `light-my-request`）** —— Fastify 内置的无端口模拟 HTTP 请求工具，不占用电脑网卡端口就能完整走完所有 Hook、路由和序列化流程。
> - **启动即失败（Fail-Fast）** —— 程序启动第一秒就用 Zod 严格校验环境变量，发现格式错误或缺失立刻报错停机，绝不带病运行到半夜才崩。
> - **路由层、服务层与仓储层（Route / Service / Repository Pattern）** —— 后端经典三层分工：前厅服务员（Route）只管收发 HTTP、后厨主厨（Service）只管业务规则、冷库管理员（Repository）只管数据读写。

**为什么不把所有代码继续全塞进一个文件？**
把“点菜（Route）、炒菜（Service）、取货（Repository）”拆开后，今天我们的冷库管理员用内存 `Map`（`InMemoryBookmarkRepository`），下一课 `L21` 换成 PostgreSQL + Prisma 时，只需要新增一个 `PrismaBookmarkRepository`，**`routes/` 和 `services/` 里的业务代码几乎一行都不用动！**

---

## 4. 最小化独立 Demo 演练

> 为了避免被业务代码干扰，我们把本课最核心的两大机制拆成 2 个最小化独立 Demo，你可以一键运行并亲手把它们“改坏”来观察真实效果。

### 4.1 Demo 1：打印完整 Fastify 请求生命周期顺序的计时钩子

- **所在目录**：`demos/L20-D01-fastify-lifecycle-hooks/`
- **本 Demo 只讲透一件事**：实测 Fastify 8 个生命周期阶段的真实执行顺序，以及 `onRequest` 提前 `return reply.send()` 时的短路路径。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run typecheck
pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：正常 GET /ping 请求的完整 8 阶段生命周期 ===
[1] onRequest -> 刚进门：检查身份/限流
[2] preParsing -> 拆解请求体流之前（此时 body 尚未解析）
[3] preValidation -> 请求体已解析(body=null)
[4] preHandler -> 参数校验通过，即将进入业务 handler
[5] handler -> 执行 GET /ping 业务逻辑
[6] preSerialization -> handler 返回对象，准备 JSON 序列化
[7] onSend -> 最终字节就绪，发往网卡前可追加响应头
[8] onResponse -> 状态码=200, 单调计时已记录=true
响应: 200 { ok: true, route: '/ping' }

=== 实验 2：POST /echo 携带 JSON 请求体（观察 preParsing 前后变化） ===
[1] onRequest -> 刚进门：检查身份/限流
[2] preParsing -> 拆解请求体流之前（此时 body 尚未解析）
[3] preValidation -> 请求体已解析(body={"title":"Fastify"})
[4] preHandler -> 参数校验通过，即将进入业务 handler
[5] handler -> 执行 POST /echo 业务逻辑
[6] preSerialization -> handler 返回对象，准备 JSON 序列化
[7] onSend -> 最终字节就绪，发往网卡前可追加响应头
[8] onResponse -> 状态码=200, 单调计时已记录=true
响应: 200 { echoed: { title: 'Fastify' } }

=== 实验 3：在 onRequest 提前拦截（?block=1 短路返回 401） ===
[1] onRequest -> 刚进门：检查身份/限流
    [短路拦截] onRequest 直接返回 401，跳过后续业务！
[6] preSerialization -> handler 返回对象，准备 JSON 序列化
[7] onSend -> 最终字节就绪，发往网卡前可追加响应头
[8] onResponse -> 状态码=401, 单调计时已记录=true
响应: 401 { error: 'UNAUTHORIZED', message: '安检口直接劝返' } Header x-lifecycle-traced: true
```

#### 第 2 步：逐段拆解核心代码
完整源码位于 `demos/L20-D01-fastify-lifecycle-hooks/src/index.ts`（95 行）。我们拆开看它的三个关键设计：

```ts
// demos/L20-D01-fastify-lifecycle-hooks/src/index.ts（第 1–17 行）
import Fastify, { type FastifyRequest } from "fastify";

interface TraceContext {
  readonly stages: string[];
  readonly startedAtNs: bigint;
}

const traceStore = new WeakMap<object, TraceContext>();
let latestStages: readonly string[] = [];

function recordStage(request: FastifyRequest, stage: string): void {
  traceStore.get(request)?.stages.push(stage);
}

function isBlockedQuery(query: unknown): boolean {
  return typeof query === "object" && query !== null && "block" in query && query.block === "1";
}
```

- **第 8 行为什么用 `WeakMap`**：用请求对象做键隔离存储追踪数组，请求结束后垃圾回收器会自动清理，同时完全避免了用 `as` 强行往 `request` 上塞未知字段。
- **第 15–17 行类型收窄**：不写 `request.query as ...`，而是老老实实通过 `typeof` 与 `in` 操作符安全收窄 `unknown`。

```ts
// demos/L20-D01-fastify-lifecycle-hooks/src/index.ts（第 22–42 行）
  // 故意把 onResponse 写在最前面，证明执行顺序只看生命周期阶段，不看代码书写顺序
  app.addHook("onResponse", async (request, reply) => {
    const ctx = traceStore.get(request);
    if (ctx === undefined) {
      return;
    }
    const elapsedNs = process.hrtime.bigint() - ctx.startedAtNs;
    ctx.stages.push(`[8] onResponse -> 状态码=${reply.statusCode}, 单调计时已记录=${elapsedNs >= 0n}`);
    latestStages = ctx.stages;
  });

  app.addHook("onRequest", async (request, reply) => {
    traceStore.set(request, {
      stages: ["[1] onRequest -> 刚进门：检查身份/限流"],
      startedAtNs: process.hrtime.bigint(),
    });
    if (isBlockedQuery(request.query)) {
      recordStage(request, "    [短路拦截] onRequest 直接返回 401，跳过后续业务！");
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "安检口直接劝返" });
    }
  });
```

- **第 28 行 `process.hrtime.bigint()`**：这是 Node.js 提供的 **高精度单调计时（`process.hrtime.bigint()`）**，返回纳秒级 `bigint`，即使系统时间在请求期间被校时也不会出现负数耗时。
- **第 40 行 `return reply.code(401).send(...)`**：实验 3 的输出证明，只要在这里 `return`，`preParsing`、`preValidation`、`preHandler` 与 `handler` 都会被干脆地跳过，只走 `preSerialization` → `onSend` → `onResponse` 收尾。

#### 第 3 步：动手改错实验（Break-It Lab）
> 光看正确代码容易“以为自己懂了”。现在请亲手制造一次故障，看看漏写 `return` 会发生什么灵异交错！

1. 打开 `demos/L20-D01-fastify-lifecycle-hooks/src/index.ts`，找到第 `40` 行：
   `return reply.code(401).send({ error: "UNAUTHORIZED", message: "安检口直接劝返" });`
2. 把它临时改成不写 `return`：
   `void reply.code(401).send({ error: "UNAUTHORIZED", message: "安检口直接劝返" });`
3. 重新运行 Demo：
   ```powershell
   pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run start
   ```
4. **你会观察到的异常轨迹**：
   ```text
   === 实验 3：在 onRequest 提前拦截（?block=1 短路返回 401） ===
   [1] onRequest -> 刚进门：检查身份/限流
       [短路拦截] onRequest 直接返回 401，跳过后续业务！
   [6] preSerialization -> handler 返回对象，准备 JSON 序列化
   [7] onSend -> 最终字节就绪，发往网卡前可追加响应头
   [2] preParsing -> 拆解请求体流之前（此时 body 尚未解析）
   [8] onResponse -> 状态码=401, 单调计时已记录=true
   ```
5. **人话翻译与底层启示**：因为 `reply.send()` 已经异步把响应发出去了（`[6]`、`[7]`），但你的 `async` 钩子函数没 `return`，Fastify 以为你还没放行结束，于是幽灵般地又继续跑了一步 `[2] preParsing`！在真实项目里，**凡是提前 `reply.send()` 必须紧跟 `return`**。
6. **实验收尾**：改回 `return reply.code(401).send(...)`，再运行一次 `start` 与 `typecheck` 确认恢复正常。

---

### 4.2 Demo 2：Fastify 插件封装隔离与 `fastify-plugin`（`fp()`）实验

- **所在目录**：`demos/L20-D02-fastify-plugin-encapsulation/`
- **本 Demo 只讲透一件事**：亲眼验证“默认插件彼此隔离”与“`fp()` 打破封装向上共享”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run typecheck
pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：默认封装隔离（插件 A 的装饰器与 Hook 对兄弟插件 B 不可见） ===
GET /a -> body: {
  route: '/a',
  hasSecretHelper: true,
  secretHelper: 'PluginA-Only-Tool'
} | x-plugin-a: active
GET /b -> body: { route: '/b', hasSecretHelper: false, secretHelper: null } | x-plugin-a: 无

=== 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与兄弟插件共享） ===
GET /c -> body: { route: '/c', hasSharedVersion: true, sharedVersion: 'v5-shared' } | x-shared-hook: yes
```

#### 第 2 步：逐段拆解核心代码
打开 `demos/L20-D02-fastify-plugin-encapsulation/src/index.ts`（79 行），核心对比就在这里：

```ts
// demos/L20-D02-fastify-plugin-encapsulation/src/index.ts（第 12–43 行）
// 1. 普通插件（未用 fp 包裹）：被关在“独立部门办公室”，装饰器与 Hook 对外不可见
async function isolatedPluginA(app: FastifyInstance): Promise<void> {
  app.decorate("secretHelper", "PluginA-Only-Tool");
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-plugin-a", "active");
    return payload;
  });

  app.get("/a", async () => ({
    route: "/a",
    hasSecretHelper: app.hasDecorator("secretHelper"),
    secretHelper: app.secretHelper ?? null,
  }));
}

// 兄弟插件 B：无法看见插件 A 内部注册的装饰器与 Hook
async function siblingPluginB(app: FastifyInstance): Promise<void> {
  app.get("/b", async () => ({
    route: "/b",
    hasSecretHelper: app.hasDecorator("secretHelper"),
    secretHelper: app.secretHelper ?? null,
  }));
}

// 2. 使用 fastify-plugin (fp) 打破封装：向父级与所有兄弟插件共享工具与 Hook
const sharedGlobalPlugin = fp(async (app: FastifyInstance): Promise<void> => {
  app.decorate("sharedVersion", "v5-shared");
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-shared-hook", "yes");
    return payload;
  });
});
```

- **看懂输出差异**：访问 `/a` 时，`hasSecretHelper` 是 `true`，响应头有 `x-plugin-a: active`；但访问兄弟插件 `/b` 时，`hasSecretHelper` 变成 `false`，响应头也没有 `x-plugin-a`！而包了 `fp()` 的 `sharedGlobalPlugin` 注册在父级后，兄弟插件 `/c` 就能直接拿到 `sharedVersion: "v5-shared"` 与 `x-shared-hook: yes`。

#### 第 3 步：动手改错实验（Break-It Lab）
1. 打开 `demos/L20-D02-fastify-plugin-encapsulation/src/index.ts`，找到第 `37–43` 行，把 `fp(...)` 包裹去掉：
   ```ts
   const sharedGlobalPlugin = async (app: FastifyInstance): Promise<void> => {
     app.decorate("sharedVersion", "v5-shared");
     app.addHook("onSend", async (_req, reply, payload) => {
       reply.header("x-shared-hook", "yes");
       return payload;
     });
   };
   ```
2. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l20-d02-fastify-plugin-encapsulation run start
   ```
3. **你会观察到的行为变化**：
   ```text
   === 实验 2：使用 fastify-plugin (fp) 打破封装（向父级与兄弟插件共享） ===
   GET /c -> body: { route: '/c', hasSharedVersion: false, sharedVersion: null } | x-shared-hook: 无
   ```
4. **人话翻译与底层启示**：一旦漏掉 `fp()`，公共插件就被关进了独立子作用域，导致全局装饰器和全局钩子在别的路由里彻底“隐身”。记住黄金口诀：**公共基础设施插件包 `fp()`，业务路由插件绝不包 `fp()`**。
5. **实验收尾**：恢复 `fp(...)` 包裹，再运行 `typecheck` 与 `start` 确认恢复正常。

---

## 5. 底层原理剖析（知其然更知其所以然）

Fastify 为什么能同时做到“比手写 `if/else` 更好维护，又比传统框架快很多”？底层靠两个核心机制：

1. **路由查找：基数树（`find-my-way`）**
   当你注册了 `/api/bookmarks`、`/api/bookmarks/:id`、`/health` 三条路由时，Fastify 不会把它们存成数组然后一条条 `if` 遍历，而是把路径字符拆成一棵**压缩前缀树（Radix Tree）**。请求进来时顺着树干按字符跳转，哪怕有几百条路由，也能在极短时间内命中目标，同时顺手把 `:id` 路径参数自动提取到 `request.params.id` 并完成百分号解码。
2. **作用域链：原型继承（Prototype Chain）**
   每次 `fastify.register(plugin)` 时，Fastify 在内部用 JavaScript 原型继承（类似 `Object.create(parent)`）创建出一个子实例 `childApp`。
   - 子实例读取属性时，如果自己没有，会顺着原型链去父级找（所以能继承父级的 `fp()` 工具）；
   - 子实例自己调用 `childApp.decorate(...)` 时，属性只写在子对象自己身上，父级和兄弟完全摸不到！
   - 而 `fastify-plugin`（`fp()`）的原理简单得惊人：它只是在你的函数上贴了一个内部符号标记（`Symbol.for("skip-override")`），告诉 Fastify“别给它 `Object.create` 建子实例，直接用当前父实例执行”！

---

## 6. 实战项目集成（`projects/p3-bookmark-api-service/`）

现在我们把 `L19` 的原生 `node:http` 单文件原型，正式升级为 **Fastify 5 + 三层分层 + Zod Fail-Fast** 的现代后端骨架！

### 本课改动文件清单与依赖增量

在 `projects/p3-bookmark-api-service/package.json` 中新增了 3 个核心运行时依赖：`fastify`（Fastify 5 框架本体）、`fastify-plugin`（用于编写跨作用域共享的全局插件）和 `zod`（用于启动期环境变量 Fail-Fast 校验）。

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p3-bookmark-api-service/package.json` | 新增 `fastify`、`fastify-plugin`、`zod` 依赖 |
| `新增` | `projects/p3-bookmark-api-service/src/config/env.ts` | Zod 环境变量 Fail-Fast 启动校验（校验 `NODE_ENV`/`HOST`/`PORT`/`BODY_LIMIT_BYTES`） |
| `新增` | `projects/p3-bookmark-api-service/src/config/env.test.ts` | 环境变量校验单元测试（4 条用例） |
| `新增` | `projects/p3-bookmark-api-service/src/repositories/bookmark-repository.ts` | 定义 `BookmarkRepository` 接口与 `InMemoryBookmarkRepository` 内存实现（为 L21 接入 Prisma 铺路） |
| `新增` | `projects/p3-bookmark-api-service/src/services/bookmark-service.ts` | `BookmarkService` 业务层与 `BookmarkNotFoundError` 领域异常 |
| `新增` | `projects/p3-bookmark-api-service/src/plugins/request-timing.ts` | 基于 `fastify-plugin` 的全局耗时插件，自动写入 `x-response-time` 响应头 |
| `新增` | `projects/p3-bookmark-api-service/src/routes/health.ts` | `/health` 健康检查路由插件 |
| `新增` | `projects/p3-bookmark-api-service/src/routes/bookmarks.ts` | `/api/bookmarks` 书签 REST 路由插件 |
| `新增` | `projects/p3-bookmark-api-service/src/app.ts` | `buildBookmarkApp()` 工厂函数与统一错误处理器 |
| `新增` | `projects/p3-bookmark-api-service/src/app.test.ts` | `app.inject()` 与真实端口全链路集成测试（5 条用例） |
| `修改` | `projects/p3-bookmark-api-service/src/index.ts` | 启动前执行 `parseEnvConfig(process.env)` Fail-Fast，再启动 Fastify 并监听优雅停机 |
| `清理` | `src/http/*`、`src/server.ts`、`src/server.test.ts` | 移除已由 Fastify 5 全面接管的 L19 原生 HTTP 过渡文件 |

### 关键实现步骤与代码解析

#### 第 1 步：Zod 环境变量 Fail-Fast 启动校验 (`src/config/env.ts`)
```ts
// projects/p3-bookmark-api-service/src/config/env.ts（核心片段）
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().trim().min(1, "HOST 不能为空字符串").default("127.0.0.1"),
  PORT: z
    .string()
    .trim()
    .regex(/^\d+$/, "PORT 必须是 0–65535 之间的纯数字整数")
    .transform((val) => Number(val))
    .refine((port) => port >= 0 && port <= 65535, "PORT 必须在 0–65535 之间")
    .default("3000"),
  BODY_LIMIT_BYTES: z
    .string()
    .trim()
    .regex(/^\d+$/, "BODY_LIMIT_BYTES 必须是正整数")
    .transform((val) => Number(val))
    .refine((bytes) => bytes >= 64 && bytes <= 10 * 1024 * 1024, "BODY_LIMIT_BYTES 必须在 64 B 到 10 MB 之间")
    .default("65536"),
});
```
- 如果 `.env` 里不小心把 `PORT` 配成了 `"abc"` 或 `70000`，服务会在 `src/index.ts` 第 1 行就立刻抛出带字段名的中文错误退出，绝不带病监听端口。

#### 第 2 步：仓储接口与业务服务解耦 (`repositories/` 与 `services/`)
- `BookmarkRepository` 只声明 `findAll`、`findById`、`create`、`deleteById` 四个异步方法，内部由 `InMemoryBookmarkRepository` 实现；
- `BookmarkService` 接收 `BookmarkRepository`，只管业务规则和抛出 `BookmarkNotFoundError`，完全不碰 `FastifyRequest` 或 `FastifyReply`。

#### 第 3 步：全局计时插件 (`src/plugins/request-timing.ts`)
```ts
// projects/p3-bookmark-api-service/src/plugins/request-timing.ts（完整代码）
import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

const requestStartTimeNs = new WeakMap<object, bigint>();

export const requestTimingPlugin = fp(
  async (app: FastifyInstance): Promise<void> => {
    app.addHook("onRequest", async (request) => {
      requestStartTimeNs.set(request, process.hrtime.bigint());
    });

    app.addHook("onSend", async (request, reply, payload) => {
      const startNs = requestStartTimeNs.get(request);
      if (startNs !== undefined) {
        const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
        reply.header("x-response-time", `${elapsedMs.toFixed(2)}ms`);
      }
      return payload;
    });
  },
  { name: "request-timing-plugin" },
);
```
- 注意这里用 `fp(...)` 包裹了 `requestTimingPlugin`，这样无论 `/health` 还是 `/api/bookmarks` 子插件，响应头都会自动带上 `x-response-time`。

#### 第 4 步：书签路由插件 (`src/routes/bookmarks.ts`)
```ts
// projects/p3-bookmark-api-service/src/routes/bookmarks.ts（完整核心代码）
import type { FastifyInstance } from "fastify";
import type { BookmarkService } from "../services/bookmark-service.js";
import { validateCreateBookmarkInput } from "../types/bookmark.js";

export interface BookmarkRoutesOptions {
  readonly service: BookmarkService;
}

interface ListBookmarksQuery {
  readonly tag?: string;
}

interface BookmarkParams {
  readonly id: string;
}

export async function bookmarkRoutes(
  app: FastifyInstance,
  options: BookmarkRoutesOptions,
): Promise<void> {
  const { service } = options;

  app.get<{ Querystring: ListBookmarksQuery }>("/", async (request) => {
    return service.listBookmarks(request.query.tag);
  });

  app.post("/", async (request, reply) => {
    const validated = validateCreateBookmarkInput(request.body);
    if (!validated.ok) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: validated.error,
        },
      });
    }

    const created = await service.createBookmark(validated.value);
    return reply
      .code(201)
      .header("Location", `/api/bookmarks/${created.id}`)
      .send(created);
  });

  app.get<{ Params: BookmarkParams }>("/:id", async (request) => {
    return service.getBookmarkById(request.params.id);
  });

  app.delete<{ Params: BookmarkParams }>("/:id", async (request, reply) => {
    await service.deleteBookmark(request.params.id);
    return reply.code(204).send();
  });
}
```

#### 第 5 步：应用装配与统一错误映射 (`src/app.ts`)
```ts
// projects/p3-bookmark-api-service/src/app.ts（关键装配与错误收口片段，完整源码见仓库文件）
  // 注册全局公共插件（已通过 fp() 打破封装）
  void app.register(requestTimingPlugin);

  // 统一错误收口：把底层 Fastify 解析错误与领域异常映射为标准 HTTP 错误信封
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof BookmarkNotFoundError) {
      return reply.code(404).send({
        error: { code: error.code, message: error.message },
      });
    }

    if (isFastifyError(error)) {
      if (error.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
        return reply.code(413).send({
          error: { code: "PAYLOAD_TOO_LARGE", message: "请求体超过大小限制" },
        });
      }
      if (error.code === "FST_ERR_CTP_INVALID_MEDIA_TYPE") {
        return reply.code(415).send({
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            message: "仅支持 application/json 请求体",
          },
        });
      }
      if (
        error.code === "FST_ERR_CTP_INVALID_JSON_BODY" ||
        error.statusCode === 400
      ) {
        return reply.code(400).send({
          error: { code: "INVALID_JSON", message: "请求体不是合法的 JSON 格式" },
        });
      }
    }

    return reply.code(500).send({
      error: { code: "INTERNAL_SERVER_ERROR", message: "服务器内部开小差了" },
    });
  });

  // 注册隔离的业务路由插件
  void app.register(healthRoutes);
  void app.register(bookmarkRoutes, {
    prefix: "/api/bookmarks",
    service: bookmarkService,
  });
```

> **特别提醒（实测踩坑发现）**：Fastify 5 内置同时支持 `application/json` 和 `text/plain` 解析。如果客户端发来 `Content-Type: text/plain`，Fastify 会将其解析为纯文本字符串交给路由，最终触发 `validateCreateBookmarkInput` 返回 `400 VALIDATION_ERROR`；而发送 `application/xml` 等不支持的媒体类型时，Fastify 才会触发 `FST_ERR_CTP_INVALID_MEDIA_TYPE` 返回 `415`。

### 项目级验收命令

```powershell
# 执行类型检查与全部 9 条自动化测试（4 条 env 单测 + 5 条 Fastify 集成测试）
pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck
pnpm --filter @ts-expert/p3-bookmark-api-service run test
```

实际验收结果：`env.test.ts`（4 tests）与 `app.test.ts`（5 tests）共计 2 个测试文件 9 条测试全部通过！

---

## 7. 高频报错与踩坑 FAQ（4 条）

### Q1：运行报错 `FST_ERR_REP_ALREADY_SENT` 或出现未预期的后续钩子执行？
- **根因解析**：在 `onRequest` / `preHandler` 等钩子或路由中调用了 `reply.code(401).send(...)`，却漏写了前面的 `return`，导致函数继续往下走，或者微任务交错触发了第二次响应发送。
- **一步步修复法**：
  1. 检查所有提前拦截分支，确保一律写作 `return reply.code(状态码).send(数据)`；
  2. 在 `async` 路由中，若已直接 `return { ok: true }`，不要再额外调用 `reply.send()`。

### Q2：我在插件 A 里用 `app.decorate("db", ...)` 挂载了工具，为什么在插件 B 里访问是 `undefined`？
- **根因解析**：插件 A 没有使用 `fastify-plugin`（`fp()`）包裹，Fastify 默认为它创建了隔离的子作用域，父级和兄弟插件均无法看见它内部的装饰器和 `addHook`。
- **一步步修复法**：
  1. 确认该插件确实属于公共基础设施（如计时、数据库、鉴权）；
  2. 用 `fp(async (app) => { ... })` 包裹该插件，并确保它在业务路由插件**之前**被 `app.register()`。

### Q3：访问 `/api/bookmarks` 返回 `404 ROUTE_NOT_FOUND`，但我明明写了路由？
- **根因解析**：最常见原因是“路径双重拼接”——在 `app.register(bookmarkRoutes, { prefix: "/api/bookmarks" })` 加了前缀，同时在 `bookmarkRoutes` 内部又写了 `app.get("/api/bookmarks", ...)`，导致真实路径变成了 `/api/bookmarks/api/bookmarks`！
- **一步步修复法**：
  1. 使用了 `prefix` 后，子插件内部根路径应写 `"/"`，详情路径应写 `"/:id"`；
  2. 必要时调用 `console.log(app.printRoutes())` 打印整棵基数树，一眼核对真实注册路径。

### Q4：为什么发送 `Content-Type: text/plain` 返回的是 `400` 而不是 `415`？
- **根因解析**：Fastify 5 默认内置了 `application/json` 与 `text/plain` 两种解析器，所以 `text/plain` 能通过解析阶段进入业务校验（返回 `400`）；只有 `application/xml` 等未注册解析器的格式才会返回 `415`。
- **一步步修复法**：若业务严格要求禁止 `text/plain`，后续可通过自定义解析器或在 `preParsing` 阶段检查 `request.headers["content-type"]` 显式拦截。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：在 Fastify 中，如果某段代码先写了 `app.addHook("onResponse", ...)`，后写了 `app.addHook("onRequest", ...)`，请求到来时哪一个先执行？如果在 `onRequest` 里执行 `return reply.code(401).send(...)`，还会执行 `handler` 和 `onResponse` 吗？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`onRequest` 先执行，最后才执行 `onResponse`。提前 `return reply.code(401).send(...)` 时，**不会**执行 `handler`，但**依然会**执行 `onResponse`（以及 `preSerialization`、`onSend`）。
- **原理解析**：Fastify 钩子的执行顺序严格取决于它所属的生命周期阶段，与代码书写先后无关；`onResponse` 用于在响应发出后收尾统计（如记录最终状态码与耗时），即使请求被提前拦截也必须完成收尾。

</details>

**题 2**：为什么公共计时插件 `requestTimingPlugin` 必须用 `fastify-plugin`（`fp()`）包裹，而书签业务路由插件 `bookmarkRoutes` 却不能包 `fp()`？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：公共插件需要把装饰器和钩子分享给全局所有兄弟插件，所以必须用 `fp()` 打破封装；业务路由插件需要借助默认封装隔离自己的 `prefix` 路径前缀和局部钩子，防止污染其他模块。
- **原理解析**：Fastify 通过作用域隔离避免大型项目中不同业务模块互相踩踏（例如 A 模块加的局部鉴权钩子误伤公开的健康检查路由）。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段 `onRequest` 钩子隐藏了 1 个会导致危险并发交错的 Bug，请指出问题所在并给出修复写法：

```ts
app.addHook("onRequest", async (request, reply) => {
  if (request.headers["x-api-key"] !== "secret") {
    reply.code(401).send({ error: "UNAUTHORIZED" });
  }
  await recordAuditLog(request.url);
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：第 3 行调用 `reply.code(401).send(...)` 时漏写了 `return`。这会导致响应已经开始发给客户端的同时，第 5 行的 `await recordAuditLog(...)` 以及后续阶段仍然在继续运行！
- **推荐修复写法**：
```ts
app.addHook("onRequest", async (request, reply) => {
  if (request.headers["x-api-key"] !== "secret") {
    return reply.code(401).send({ error: "UNAUTHORIZED" });
  }
  await recordAuditLog(request.url);
});
```

</details>

**题 4**：下面这段代码在启动服务后访问 `GET /users`，却发现响应头里没有 `x-trace-id`，这是为什么？怎么改？

```ts
async function tracePlugin(app: FastifyInstance): Promise<void> {
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-trace-id", "tr_123");
    return payload;
  });
}

await app.register(tracePlugin);
await app.register(async (userApp) => {
  userApp.get("/users", async () => ({ users: [] }));
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题位置与原因**：`tracePlugin` 没有用 `fastify-plugin`（`fp()`）包裹，因此 `onSend` 钩子被锁死在 `tracePlugin` 的独立子作用域里，兄弟插件里的 `/users` 路由完全享受不到它。
- **推荐修复写法**：
```ts
import fp from "fastify-plugin";

const tracePlugin = fp(async (app: FastifyInstance): Promise<void> => {
  app.addHook("onSend", async (_req, reply, payload) => {
    reply.header("x-trace-id", "tr_123");
    return payload;
  });
});
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p3-bookmark-api-service` 中，尝试为 `src/plugins/request-timing.ts` 增加一个小功能：当某次请求耗时大于等于 `0` 毫秒时，除了写入 `x-response-time` 响应头，还把耗时数值记录进一个自定义常量阈值检查（例如若超过 `50ms` 则调用 `request.log.warn("检测到慢请求")`），并在 `src/app.test.ts` 中新增一条测试验证 `x-response-time` 响应头在 `404` 路由下也同样存在。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 在 `onSend` 中计算 `elapsedMs` 后判断 `if (elapsedMs > 50) { request.log.warn({ elapsedMs, url: request.url }, "检测到慢请求"); }`；
  2. 在 `src/app.test.ts` 中通过 `app.inject({ method: "GET", url: "/not-exists" })` 断言 `res.statusCode === 404` 且 `res.headers["x-response-time"]` 匹配 `/^\d+\.\d{2}ms$/`。
- **参考测试片段**：
```ts
it("未知路由返回 404 时也应经过全局计时插件并携带 x-response-time", async () => {
  const app = createTestApp();
  const res = await app.inject({ method: "GET", url: "/not-exists" });
  expect(res.statusCode).toBe(404);
  expect(res.headers["x-response-time"]).toMatch(/^\d+\.\d{2}ms$/);
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **框架不是魔法，只是工程化封装**：Fastify 用基数树加速路由匹配、用原生解析器接管流读取，底层依然运行在 `node:http` 之上。
2. **生命周期看阶段不看代码行顺序**：请求永远按 `onRequest` → `preParsing` → `preValidation` → `preHandler` → `handler` → `preSerialization` → `onSend` → `onResponse` 流动；提前拦截时**`reply.send()` 必须配合 `return`**。
3. **公共设施包 `fp()`，业务路由不包 `fp()`**：牢记 Fastify 插件作用域的“独立办公室 vs 集团总前台”法则。
4. **先分层、再落库；先 Fail-Fast、再起端口**：`Route / Service / Repository` 分清后，下节课接入真实 PostgreSQL 数据库时，业务逻辑层几乎不用动；`parseEnvConfig` 让配置错误在启动第 1 秒暴露。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 请求体与响应对象（`FastifyRequest` / `FastifyReply` / `reply.send()`） | Fastify 对原生 `req`/`res` 的增强封装，支持自动拆参和链式回包 |
| 请求生命周期与钩子（Request Lifecycle / Hook） | 请求从进门到回包的 8 步固定流水线，Hook 是挂在各关卡的拦截函数 |
| Fastify 插件封装与作用域隔离（Encapsulation / `fastify-plugin` / `fp()`） | 默认每个 `register` 独立隔离，包上 `fp()` 才向父级与兄弟共享 |
| 装饰器与路由前缀（Decorator / `decorate` / Route Prefix） | `decorate` 用来安全挂载共享工具；`prefix` 为子插件统一加路径前缀 |
| 内存注入测试（`app.inject()` / `light-my-request`） | 不占真实 TCP 端口即可完整走通 Fastify 生命周期的测试方法 |
| 启动即失败（Fail-Fast） | 启动第 1 秒就用 Zod 校验环境变量，有错立刻停机不带病运行 |
| 路由层、服务层与仓储层（Route / Service / Repository Pattern） | 前厅接单（HTTP）、后厨做菜（业务规则）、冷库取货（数据存储）的三层解耦 |
| 高精度单调计时（`process.hrtime.bigint()`） | 不受系统时间跳变影响的纳秒级高精度计时器 |

### 本课 AI 辅助学习/开发守则（阶段二·成长期：用 AI 审查分层与插件边界）

进入 Fastify 工程开发后，AI 写插件和钩子时最常犯两个错误：**要么忘记加 `fp()` 导致装饰器失效，要么在 `onRequest` 里漏写 `return`**。

- **推荐这样用 AI（绿灯行为 · Fastify 架构与生命周期审查 Prompt 模板）**：
  > “我正在学习 Fastify 5 分层架构。我已经自己划分好了 `Route`、`Service` 和 `Repository` 边界。请帮我审查以下 Fastify 插件与路由代码，重点排查：
  > 1. 公共插件是否正确使用 `fastify-plugin`（`fp()`）暴露，业务路由插件是否错误地包裹了 `fp()`；
  > 2. 所有提前调用 `reply.send()` 的 Hook（如 `onRequest`）是否都紧跟了 `return`，防止后续阶段继续执行；
  > 3. 路由层是否越权直接操作内存存储/数据库，或者 `Service` 层是否错误地直接引用了 `FastifyRequest`/`FastifyReply`；
  > 4. 环境变量是否全部通过启动期 Zod Fail-Fast 校验，是否存在 `process.env.XXX as string` 裸奔。”
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 遇到装饰器报 `undefined` 时不查封装边界，直接让 AI 用 `as any` 强塞属性；
  - ❌ 让 AI 把路由、校验、业务和数据库全写进同一个大文件里凑合跑通。

### 下节预告
今天我们把 `projects/p3-bookmark-api-service` 升级成了干净利落的 Fastify 5 三层架构，但目前的数据还暂存在内存 `Map` 里——一旦重启服务，所有书签就清零了！下一课 **`L21`：关系型数据库心智与 Prisma 实战：建表、关联与迁移**，我们将正式连上 `L19` 准备好的 Docker PostgreSQL 16 数据库，用 **Prisma 6** 设计 `Bookmark` 与 `Tag` 关联表结构、执行数据库迁移，并实现一个 `PrismaBookmarkRepository` 无缝替换掉今天的内存仓储！下节课见！
