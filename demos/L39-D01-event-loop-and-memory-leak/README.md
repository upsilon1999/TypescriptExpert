# 最小化独立 Demo：`L39-D01` — Node.js 事件循环阻塞与内存泄漏治理实验室

- **关联课程**：[L39 - 全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析](../../lessons/phase-06-quality-ops-and-ai-engineering/L39-fullstack-performance-troubleshooting/02-lesson.md)
- **包名**：`@ts-expert/demo-l39-d01-event-loop-and-memory-leak`
- **单一教学目标**：用零外部依赖的纯 Node.js 实验，量化证明同步 CPU 密集任务如何阻塞事件循环（对比分片让出），以及无界缓存与未解绑监听器如何制造内存泄漏（对比有界缓存与显式解绑）。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run typecheck

# 2. 运行本 Demo 查看控制台量化对照输出
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run start

# 3. 运行 3 条自动化单元测试
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run test
```

---

## 2. 预期输出

正常运行时，你的终端应输出如下结构的结果（毫秒数与堆内存随本机负载略有微小浮动，但反例阻塞延迟始终显著高于正例，缓存条数与监听器数 100% 确定）：

```text
=== [实验 1] Node.js 事件循环阻塞 vs 分片让出 ===
[反例] 同步 CPU 阻塞 (80ms) -> 总耗时 109ms | Event Loop 最大阻塞: 70.3ms
[正例] 分片让出 (80ms / 每片 5ms) -> 总耗时 106.1ms | Event Loop 最大阻塞: 12.2ms

=== [实验 2] 内存泄漏源对照（200 次请求，缓存上限 20） ===
[反例·泄漏] 无界缓存条数: 200 | 未解绑监听器数: 200
[正例·受控] 有界缓存条数: 20 | 残留监听器数: 0 | 当前堆占用: 8.74 MB
```

---

## 3. 代码结构说明

- `src/index.ts`：
  - 第 20–76 行：`runBlockingCpuWork`、`yieldToEventLoop`、`runChunkedCpuWork` 与 `measureEventLoopDelay`（使用 `node:perf_hooks` `monitorEventLoopDelay` 与并发心跳探针量化阻塞）；
  - 第 79–146 行：`BoundedRequestCache<V>` 有界缓存与 `simulateMemoryGovernance`（对照无界 `Map` + 未解绑监听器 vs 有界缓存 + 显式 `off()` 解绑）。
- `src/index.test.ts`：3 条 Vitest 确定性单元测试。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解事件循环与内存治理的底层护栏。

### 实验 1：去掉分片后的事件循环让出，看 `async` 函数是否还会卡死主线程
1. **改动位置**：打开 `src/index.ts` 第 `43` 行（`runChunkedCpuWork` 内）
2. **临时修改**：注释掉 `await yieldToEventLoop();`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L39-D01 事件循环阻塞与内存泄漏治理实验 > 同步 CPU 密集任务会明显阻塞事件循环，分片让出可大幅降低单次最大阻塞
   AssertionError: expected 76.6 to be less than 70.2
   ```
5. **背后原理**：函数头上写了 `async` 并不会让里面的同步计算自动跑去后台线程！不显式切分并让出控制权（或转移到 `worker_threads`），主线程依然会被连续霸占，拖垮同一进程里的所有请求。
6. **还原代码**：取消注释，重新运行 `test` 确认恢复全绿。

### 实验 2：删掉有界缓存的淘汰逻辑，观察缓存失控膨胀
1. **改动位置**：打开 `src/index.ts` 第 `94` 行（`BoundedRequestCache.set` 内）
2. **临时修改**：注释掉 `this.store.delete(oldestKey);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run test`
4. **预期观察到的报错关键词**：
   ```text
   FAIL  src/index.test.ts > L39-D01 事件循环阻塞与内存泄漏治理实验 > 有界缓存严格淘汰最早条目，防止缓存随请求数无限膨胀
   AssertionError: expected 4 to be 3 // Object.is equality
   FAIL  src/index.test.ts > L39-D01 事件循环阻塞与内存泄漏治理实验 > 200 次请求后无界缓存与未解绑监听器线性增长，治理版本保持有界与零残留
   AssertionError: expected 200 to be 20 // Object.is equality
   ```
5. **背后原理**：挂在长期存活对象上的 `Map`/`Array` 只要没有上限淘汰（FIFO/LRU）或 TTL 清理，就会把所有历史请求对象死死钉在 GC Roots 下，最终触发线上 OOM 崩溃。
6. **还原代码**：取消注释，重新运行 `test` 确认恢复全绿。
