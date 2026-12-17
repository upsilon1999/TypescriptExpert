# 最小化独立 Demo：`L20-D01` — Fastify 8 阶段请求生命周期与 Hook 短路实验

- **关联课程**：[L20 - 轻量级现代后端框架：Fastify 路由、插件封装与请求生命周期](../../lessons/phase-03-backend-foundations/L20-fastify-routes-plugins-and-lifecycle/02-lesson.md)
- **包名**：`@ts-expert/demo-l20-d01-fastify-lifecycle-hooks`
- **单一教学目标**：剥离数据库与真实端口绑定噪音，用 `app.inject()` 实测 Fastify 一次请求经过的 8 个生命周期阶段顺序，以及 `onRequest` 提前 `return reply.send()` 时的短路路径。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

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

---

## 3. 代码结构说明

- `src/index.ts`（95 行）：
  - 故意把 `onResponse` 写在最前面，证明执行顺序完全由生命周期阶段决定，与代码书写顺序无关；
  - 用 `WeakMap` 按请求对象隔离追踪数组，并用 `process.hrtime.bigint()` 做高精度单调计时；
  - 通过 `app.inject()` 依次触发 `GET /ping`、`POST /echo` 与 `GET /ping?block=1` 三组对照实验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错或异常轨迹，才能真正理解 Fastify 钩子的短路规则。

### 实验 1：在 `onRequest` 拦截分支漏写 `return`
1. **改动位置**：打开 `src/index.ts` 第 `40` 行（位于 `if (isBlockedQuery(request.query))` 分支内）
2. **临时修改**：将 `return reply.code(401).send(...)` 改成不写 `return`：
   ```ts
   void reply.code(401).send({ error: "UNAUTHORIZED", message: "安检口直接劝返" });
   ```
3. **执行命令**：`pnpm --filter @ts-expert/demo-l20-d01-fastify-lifecycle-hooks run start`
4. **预期观察到的异常轨迹**：
   ```text
   === 实验 3：在 onRequest 提前拦截（?block=1 短路返回 401） ===
   [1] onRequest -> 刚进门：检查身份/限流
       [短路拦截] onRequest 直接返回 401，跳过后续业务！
   [6] preSerialization -> handler 返回对象，准备 JSON 序列化
   [7] onSend -> 最终字节就绪，发往网卡前可追加响应头
   [2] preParsing -> 拆解请求体流之前（此时 body 尚未解析）
   [8] onResponse -> 状态码=401, 单调计时已记录=true
   ```
5. **背后原理**：在 `async` 钩子中，`reply.send()` 会立刻启动发送流程（触发 `preSerialization` 与 `onSend`），但如果不 `return reply`，Fastify 会认为你的钩子函数还没决定结束，继续把请求推进到下一个阶段 `[2] preParsing`，造成“响应已发出、后续阶段仍在幽灵执行”的危险交错！
6. **实验收尾**：改回 `return reply.code(401).send(...)`，重新运行 `typecheck` 与 `start` 恢复正常输出。
