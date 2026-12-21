# 最小化独立 Demo：`L36-D02` — SSE 协议帧、多租户隔离与 `Last-Event-ID` 断线补发实验室

- **关联课程**：[L36 - 并发冲突、幂等性设计与实时协同（SSE）](../../lessons/phase-05-fullstack-monorepo/L36-concurrency-idempotency-and-sse/02-lesson.md)
- **包名**：`@ts-expert/demo-l36-d02-sse-realtime-and-reconnect`
- **单一教学目标**：零外部依赖演示标准 `text/event-stream` 协议帧编解码、心跳保活、按 `workspaceSlug` 严格隔离的 SSE 广播代理，以及基于 `Last-Event-ID` 的断线补发与前端版本幂等去重。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run typecheck

# 2. 运行 3 条 Vitest 单元测试
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run test

# 3. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：标准 SSE 协议帧与多租户零串台广播 ===
[Acme 收到事件数] 1, 最新ID=1, 状态=todo
[Beta 收到事件数] 0（多租户严格隔离）

=== 实验 2：客户端断线 2 条事件后携带 Last-Event-ID 重连自动补发 ===
[携带 Last-Event-ID=1 重连] 补发事件数=2, 最终版本=v3
```

---

## 3. 代码结构说明

- `src/index.ts`：包含 `formatSseFrame`、`formatSseHeartbeat`、`parseSseFrames`、`TenantSseBroker`（环形历史缓冲区 + 多租户隔离分发 + `Last-Event-ID` 补发）与前端 `applyBoardEvent` 版本去重函数。
- `src/index.test.ts`：3 条确定性 Vitest 单元测试，覆盖协议帧与心跳解析、多租户广播隔离、断线补发与乱序旧版本免疫。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手破坏 SSE 协议边界与租户过滤，彻底掌握实时推送最容易踩的两大深坑。

### 实验 1：漏写 SSE 帧尾双换行 `\n\n`（触发粘包解析崩溃）
1. **改动位置**：打开 `src/index.ts` 第 20 行
2. **临时修改**：将 ``return `${lines.join("\n")}\n\n`;`` 改成 ``return `${lines.join("\n")}\n`;``
3. **执行命令**：`pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L36-D02 SSE 协议帧、多租户隔离与 Last-Event-ID 断线补发 > 断线重连携带 Last-Event-ID 按序补发遗漏事件，且前端版本合并免疫乱序回退
   SyntaxError: Unexpected non-whitespace character after JSON at position 83 (line 2 column 1)
   ```
5. **背后原理**：SSE 规范规定每条事件必须以空行（`\n\n`）作为结束边界。缺少空行时，连续发出的多条帧会粘连成一个块，把两段 JSON 拼在一起导致解析崩溃（在真实浏览器里则表现为事件迟迟不触发）。
6. **还原代码**：改回 `\n\n`，再次运行 `test` 确认全绿。

### 实验 2：删掉多租户频道隔离判断（复现跨公司实时事件泄露）
1. **改动位置**：打开 `src/index.ts` 第 77 行
2. **临时修改**：删掉 `if (sub.workspaceSlug !== payload.workspaceSlug) continue;`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l36-d02-sse-realtime-and-reconnect run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L36-D02 SSE 协议帧、多租户隔离与 Last-Event-ID 断线补发 > 多租户 SSE 广播严格隔离，beta-labs 绝不会收到 acme-eng 的事件
   AssertionError: expected [ { id: '1', …(2) } ] to have a length of +0 but got 1
   ```
5. **背后原理**：实时推送与 REST API 同样是敏感业务数据出口；全局广播会导致 B 公司订阅者直接在网络流中截获 A 公司的内部工单动态。
6. **还原代码**：恢复该行过滤判断，再次运行 `test` 确认全绿。
