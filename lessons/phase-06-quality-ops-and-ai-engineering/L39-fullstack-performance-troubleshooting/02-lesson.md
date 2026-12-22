# `L39`：全栈性能排查实战：Node.js 内存泄漏、事件循环阻塞与前端性能分析

> **所属阶段**：`Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L04](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md) / [L10](../../phase-01-ts-core/L10-async-promises-and-zod-boundaries/02-lesson.md) / [L30](../../phase-04-enterprise-nestjs/L30-sql-explain-indexes-and-prisma-vs-drizzle/02-lesson.md) / [L37](../../phase-05-fullstack-monorepo/L37-enterprise-frontend-workbench/02-lesson.md) / [L38](../L38-test-pyramid-and-playwright-e2e/02-lesson.md) | **关联 Demo**：`demos/L39-D01-event-loop-and-memory-leak`、`demos/L39-D02-pool-exhaustion-and-web-vitals` | **关联项目**：`projects/p6-ai-spec-ops-platform`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 说清为什么线上性能告警必须盯 **P95 / P99 分位数延迟** 而不是平均响应时间，并能顺着“前端 → 网络 → Node.js → 数据库”四层漏斗精准定位瓶颈。
- [ ] 使用 Node.js 原生 `perf_hooks.monitorEventLoopDelay` 抓出**事件循环阻塞（Event Loop Blocking）**，并掌握分片让出（`setImmediate`）与 `worker_threads` 的治理思路。
- [ ] 用**三快照法（Three-Snapshot Technique）**与 `Shallow Size` / `Retained Size` 辨别真正的**内存泄漏（Memory Leak）**，消除无界缓存与未解绑监听器两大高频 OOM 隐患。
- [ ] 排查 **PostgreSQL 连接池耗尽（Connection Pool Exhaustion）** 的常见根因，并熟练运用 **Core Web Vitals（LCP / INP / CLS）** 诊断前端加载、交互与布局偏移问题。
- [ ] 在 `P6` 项目中接入有界慢请求告警监控器、`/api/v1/ops/perf-metrics` 观测接口与并发压测脚本，生成可直接用于上线评审的 Markdown 性能诊断报告。

### 课前 1 分钟环境检查
在仓库根目录打开终端，确认 Node.js、pnpm 与 `P6` 基础环境均正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck
```

> **如果你是第一次看到某个专业名词**：别慌！本课所有首次出现的术语都会在正文用大白话当场拆解，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

想象一个真实到让人头皮发麻的周五晚上：

你的 `P6` 多租户工单系统刚上线，单元测试、集成测试、Playwright E2E 全部绿灯，本地单人点页面丝滑无比。结果周一早上 9 点半全员上班打卡，客服群瞬间炸锅：

1. **怪事一**：明明只是导出了一份稍微大一点的工单报表，结果整个公司所有人的 `/api/v1/health` 健康检查都卡死超过 3 秒，容器编排系统以为服务挂了，直接疯狂重启！
2. **怪事二**：重启后风平浪静了 4 小时，下午 2 点突然没有任何报错日志，进程直接退出，只留下一行冷冰冰的 `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`。
3. **怪事三**：前端同事说后端接口已经降到 30ms 了，但老板一打开工作台，首屏等了 4 秒才出图，正准备点“审批通过”按钮时，上方突然蹦出一条公告栏把按钮挤下去，老板一手指戳到了旁边的“驳回”！

**功能 100% 正确，不等于系统能在生产环境活下来。** 性能排查最忌讳“拍脑袋瞎猜”（比如看到慢就乱加缓存、乱套 `React.memo`、乱把数据库连接池调到 500）。今天这节课，我们用**量化指标 + 最小化复现实验 + 真实压测报告**，把全栈性能排查变成一套有据可查的“外科手术流程”。

---

## 3. 核心概念精讲

### 3.1 性能排查第一铁律：盯紧 P95/P99，顺着全栈漏斗查

> **新术语解释**：**分位数延迟（P50 / P95 / P99 Latency）** —— 把一段时间内所有请求的耗时从小到大排成一排，第 50% 位置叫 `P50`（中位数，代表普通用户体验），第 95% 位置叫 `P95`，第 99% 位置叫 `P99`（最倒霉的那 1% 用户的体验）。

为什么不能只看“平均响应时间”？假设有 99 个请求都只花了 10ms，但有 1 个请求卡死了 10,000ms（10 秒），算出来的平均耗时只有 `109ms`，看起来风平浪静，实际上每 100 次点击就有 1 次让用户等整整 10 秒！

全栈排查时，永远先按下面这张“四层排查漏斗”缩小范围，不要盲目开改：

```mermaid
flowchart LR
  U["用户反馈：页面好卡"] --> F["第 1 层：前端体验<br/>看 Core Web Vitals<br/>LCP / INP / CLS"]
  F --> N["第 2 层：网络与接口<br/>看 P95 / P99 与慢请求日志"]
  N --> B["第 3 层：Node.js 进程<br/>查 Event Loop Delay 与堆内存趋势"]
  B --> D["第 4 层：数据库与下游<br/>查连接池排队与 SQL 执行计划"]
```

---

### 3.2 Node.js 事件循环阻塞：为什么 `async` 函数照样能卡死全服？

> **新术语解释**：**事件循环阻塞与延迟（Event Loop Blocking & Delay）** —— 在 Node.js 中，执行我们 JavaScript/TypeScript 业务代码的 V8 主线程只有一条。一旦某段同步 CPU 密集代码（如超大循环、巨型 `JSON.stringify`、灾难性正则回溯）霸占主线程不放，排在后面的所有定时器、健康检查与其他用户的 HTTP 请求都会被迫原地干等；这个额外多等的毫秒数就是“事件循环延迟”。

**生活化类比**：Node.js 主线程就像一家**只有 1 名全能点单员的奶茶店**。
- 当顾客点了一杯需要后厨煮 3 分钟珍珠的奶茶（数据库查询、HTTP 调用等异步 I/O）时，点单员贴上标签交给后厨，立刻转身接待下一位顾客——所以 I/O 并发能力极强。
- 但如果某位顾客非要让点单员**站在柜台前手算 100 道三位数乘法（同步 CPU 密集计算）**，点单员两手占满，后面 50 位只想买一瓶矿泉水（`/api/v1/health`）的顾客也全部卡死！

```mermaid
sequenceDiagram
  participant C1 as 导出报表请求 (CPU 阻塞 80ms)
  participant EL as Node.js V8 主线程
  participant C2 as 健康检查 /health (原本 1ms)

  C1->>EL: 发起同步大计算（霸占主线程 80ms）
  C2->>EL: 第 10ms 到达（被迫在队列外干等）
  Note over EL: 主线程完全无法响应任何新事件！
  EL-->>C1: 第 80ms 计算完成
  EL-->>C2: 第 81ms 才轮到执行（延迟飙升 70ms+）
```

> **类比边界提醒**：真实 Node.js 进程并不是“总共只有 1 个操作系统线程”。底层 **`libuv`（Node.js 用 C 语言编写的跨平台异步 I/O 与事件循环引擎，负责统一调度定时器、网络套接字和底层文件操作）**自带默认 4 线程的线程池处理文件读写和部分加密操作，Node.js 也提供了 `worker_threads` 显式开启独立 JS 工作线程；我们常说的“单线程阻塞”，特指**运行你日常业务逻辑的 V8 主事件循环线程**。

**怎么量化与治理？**
1. **量化**：用 Node.js 原生 `perf_hooks.monitorEventLoopDelay({ resolution: 10 })` 持续采样事件循环延迟，一旦 `P99 > 50ms` 就要拉响告警。
2. **治理**：中小型批处理可以拆成小时间片、每片后 `await new Promise((r) => setImmediate(r))` 主动交还控制权；真正的重 CPU 计算（图片处理、大报表压缩、复杂加解密）应转移到 `worker_threads` 或独立队列 Worker 进程。

---

### 3.3 Node.js 内存泄漏：锯齿波 vs 单调爬坡与“三快照法”

> **新术语解释**：
> - **内存泄漏与 OOM（Memory Leak & Out of Memory）** —— 业务上早已用完的数据，却因为被全局变量、长生命周期集合或未解绑的监听器偷偷抓住引用，导致垃圾回收器（GC）不敢回收；日积月累直到撑爆 V8 堆上限，进程直接因 OOM（内存耗尽）崩溃。
> - **堆快照与三快照法（Heap Snapshot & Three-Snapshot Technique）** —— 把某一瞬间 V8 堆里所有存活对象及引用关系导出成 `.heapsnapshot` 文件；按“拍快照 1（基准）→ 重复触发疑似操作 N 次 → 拍快照 2 → 再重复 N 次 → 拍快照 3”的顺序，专门筛查**快照 1 与快照 2 之间分配、且到快照 3 依然赖着不走的对象**，瞬间锁死真凶。
> - **浅大小与保留大小（Shallow Size vs Retained Size）** —— 一个对象自身占的字节数叫**浅大小**；如果把这个对象删掉、能连带一起释放掉的整棵下游对象树总字节数叫**保留大小**。查内存泄漏必须按 `Retained Size` 降序排！
> - **有界缓存与淘汰策略（Bounded Cache & Eviction）** —— 给内存缓存硬性规定最大容量（如 `maxEntries = 1000`）或生存时间（TTL），满额自动淘汰最老或最久未访问的条目，避免缓存沦为“官方认证的内存泄漏”。

**生活化类比**：
- **正常服务的内存曲线**像定期倒垃圾的办公室垃圾桶：每次请求产生临时垃圾，`heapUsed` 往上涨；保洁阿姨（V8 GC）定时来清空，曲线掉回安全基线，整体是一条平稳的**“锯齿波”**。
- **内存泄漏的曲线**是有人在每个废纸箱上都盖了个“公司档案，永久保存（挂到模块级无界 `Map`）”的红章，保洁阿姨绝不敢扔，结果锯齿波的**最低波谷一次比一次高**，直到屋子被塞爆（OOM）。

> **类比边界提醒**：千万不要看到 `process.memoryUsage().rss` 或 `heapUsed` 刚涨了 15MB 就误判内存泄漏！V8 的分代垃圾回收为了吞吐量，不会在变量离开作用域的同一毫秒就立刻回收，而且操作系统层面的 `rss` 在 GC 后也可能暂不归还 OS。判断是否真泄漏，必须观察**多次压力周期与 GC 之后 `heapUsed` 波谷基线是否持续单调攀升**。

**线上最常见的 3 个 Node.js 内存泄漏真凶**：
1. **模块级无界 `Map` / `Set` / `Array`**（例如为了省事随手写了个 `const cache = new Map()` 却从未设上限与淘汰）。
2. **每次请求往长生命周期 `EventEmitter` 绑定监听器却忘了 `.off()`**（闭包顺带把整个请求体和响应对象死死钉在内存里）。
3. **忘记清理的 `setInterval` / `monitorEventLoopDelay` 句柄**（服务测试或模块热重建时反复创建却不 `clearInterval` / `disable()`）。

---

### 3.4 PostgreSQL 连接池耗尽：数据库很闲，为什么查询全超时？

> **新术语解释**：**连接池耗尽（Connection Pool Exhaustion）** —— 应用端维护的数据库连接池容量（例如 `max: 10`）被慢查询、长事务或忘记归还的连接全部占满，导致后续所有原本只需 1ms 的简单查询被迫在等待队列里排长队，直到触发 `acquireTimeout` 大面积报错雪崩。

**生活化类比**：连接池就像停车场大门口的 **10 张固定门禁卡**。哪怕停车场里面空荡荡（PostgreSQL CPU 利用率才 5%），只要前面 10 辆车出门时**忘了把卡还给保安（代码抛错漏写 `finally { client.release() }`）**，或者拿卡进场后在通道里打半小时电话（数据库事务里夹带外部第三方 HTTP 请求），第 11 辆车就只能永远堵在大门口直到超时！

> **类比边界提醒**：遇到连接池耗尽，**绝不能**无脑把 `max` 从 10 改成 500！PostgreSQL 每条活跃连接对应一个独立的操作系统后端进程，连接过多会造成剧烈的内存与 CPU 上下文切换损耗。正确做法是：① 所有手动获取的连接必须在 `try/finally` 中无条件 `release()`；② 严禁在数据库事务内调用耗时不确定的外部 HTTP 接口；③ 结合 `L30` 消除慢 SQL，并设置合理的 `acquireTimeout` 快速失败止损。

---

### 3.5 前端性能分析：读懂 Lighthouse 与 Core Web Vitals

> **新术语解释**：
> - **核心网页指标（Core Web Vitals: LCP / INP / CLS）** —— Google 定义的衡量真实用户体验的三大黄金指标，直接关系到用户留存与搜索排名。
> - **长任务（Long Task）** —— 在浏览器主线程上连续执行超过 `50ms` 的同步任务。只要主线程在跑长任务，浏览器既无法响应用户的点击/输入，也无法绘制下一帧画面，是拖垮 `INP` 的头号元凶。

**生活化类比**：Core Web Vitals 三大指标对应你去餐厅吃饭的 3 个直观感受：

| 指标 | 全称与人话含义 | 餐厅类比 | 优秀（Good） | 需改进 | 极差（Poor） | 最高频排查方向 |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **LCP** | Largest Contentful Paint（最大内容绘制） | 主菜多久端上桌 | `<= 2.5s` | `2.5s–4.0s` | `> 4.0s` | 首屏大图未压缩/缺 `fetchpriority="high"`、JS 包太大阻塞渲染、接口 **TTFB（Time to First Byte，首字节时间，即发出请求到收到服务器返回第 1 个字节的耗时）**偏慢 |
| **INP** | Interaction to Next Paint（交互到下次绘制） | 举手喊服务员多久抬头回应 | `<= 200ms` | `200ms–500ms` | `> 500ms` | 主线程 `> 50ms` Long Task、全表重渲染（参考 `L37` 虚拟列表与状态下沉） |
| **CLS** | Cumulative Layout Shift（累积布局偏移） | 正要夹菜桌子突然晃了一下 | `<= 0.1` | `0.1–0.25` | `> 0.25` | 图片/广告/异步骨架屏漏写固定 `width`/`height` 或 `aspect-ratio` |

> **类比边界提醒**：你在 Chrome DevTools 里用 Lighthouse 跑出来的是**实验室数据（Lab Data）**，受你电脑性能与浏览器插件影响（测试务必开无痕窗口），适合做优化前后的回归对照；线上真实用户分布在各种弱网与旧手机上，还需要通过 `web-vitals` 库上报**真实用户监控数据（Field Data / RUM）**做最终校验。

---

## 4. 最小化独立 Demo 演练

> 为了避免被复杂的业务框架与数据库运维细节干扰，我们把本课最核心的 4 个性能故障场景拆成了 2 个零外部依赖、100% 本地可复现的最小化独立 Demo，并配套 4 组实测过的动手改错实验。

### 4.1 Demo 1：Node.js 事件循环阻塞与内存泄漏治理实验室

- **所在目录**：`demos/L39-D01-event-loop-and-memory-leak/`
- **本 Demo 只讲透一件事**：量化证明同步 CPU 密集任务如何阻塞事件循环（对比分片让出），以及无界缓存 + 未解绑监听器如何制造内存泄漏（对比有界缓存 + 显式解绑）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run typecheck
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run start
pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run test
```

**预期输出（本机实测输出，毫秒数与堆内存略有微小浮动，趋势与计数严格一致）：**

```text
=== [实验 1] Node.js 事件循环阻塞 vs 分片让出 ===
[反例] 同步 CPU 阻塞 (80ms) -> 总耗时 98.3ms | Event Loop 最大阻塞: 70.3ms
[正例] 分片让出 (80ms / 每片 5ms) -> 总耗时 99.1ms | Event Loop 最大阻塞: 12.4ms

=== [实验 2] 内存泄漏源对照（200 次请求，缓存上限 20） ===
[反例·泄漏] 无界缓存条数: 200 | 未解绑监听器数: 200
[正例·受控] 有界缓存条数: 20 | 残留监听器数: 0 | 当前堆占用: 7.69 MB
```

#### 第 2 步：逐段拆解代码（零跳步）
打开 `demos/L39-D01-event-loop-and-memory-leak/src/index.ts`：

```ts
import { EventEmitter } from "node:events";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";

export interface EventLoopSample {
  readonly label: string;
  readonly elapsedMs: number;
  readonly maxDelayMs: number;
}

export interface MemoryGovernanceReport {
  readonly requestCount: number;
  readonly leakedCacheSize: number;
  readonly leakedListeners: number;
  readonly boundedCacheSize: number;
  readonly boundedListeners: number;
  readonly heapUsedMb: number;
}

/** 模拟霸占 V8 主线程的同步 CPU 密集任务（如大 JSON 序列化、重正则或同步加密） */
export function runBlockingCpuWork(durationMs: number): number {
  const start = performance.now();
  let checksum = 0;
  while (performance.now() - start < durationMs) {
    checksum = (checksum + 17) % 1_000_003;
  }
  return checksum;
}

/** 显式将执行权交还给 Node.js 事件循环，让排队中的健康检查与定时器得以执行 */
export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

/** 将同样的 CPU 总耗时拆成小时间片，每片结束后主动让出事件循环 */
export async function runChunkedCpuWork(totalMs: number, chunkMs: number): Promise<number> {
  const chunks = Math.max(1, Math.ceil(totalMs / chunkMs));
  let checksum = 0;
  for (let i = 0; i < chunks; i += 1) {
    checksum += runBlockingCpuWork(chunkMs);
    await yieldToEventLoop();
  }
  return checksum;
}

/** 使用 Node.js 原生 perf_hooks 精准采样某段任务期间的事件循环最大阻塞延迟 */
export async function measureEventLoopDelay(
  label: string,
  task: () => Promise<void> | void,
): Promise<EventLoopSample> {
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();
  const startedAt = performance.now();
  // 模拟一个并发进来的 /health 定时器，和 task 同场竞争事件循环
  const probeScheduledAt = performance.now();
  let probeDelayMs = 0;
  const probePromise = new Promise<void>((resolve) => {
    setTimeout(() => {
      probeDelayMs = Math.max(0, performance.now() - probeScheduledAt - 10);
      resolve();
    }, 10);
  });
  try {
    await task();
    await probePromise;
    await new Promise<void>((resolve) => setTimeout(resolve, 15));
  } finally {
    histogram.disable();
  }
  const elapsedMs = Number((performance.now() - startedAt).toFixed(1));
  const rawMaxMs = Math.max(histogram.max / 1e6, probeDelayMs);
  const maxDelayMs = Number(rawMaxMs.toFixed(1));
  return { label, elapsedMs, maxDelayMs };
}

/** 有界缓存：限定最大容量，超限时自动淘汰最早写入的键，杜绝无限膨胀 OOM */
export class BoundedRequestCache<V> {
  private readonly store = new Map<string, V>();

  public constructor(private readonly maxEntries: number) {
    if (maxEntries <= 0) {
      throw new Error("maxEntries 必须大于 0");
    }
  }

  public set(key: string, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  public has(key: string): boolean {
    return this.store.has(key);
  }

  public get size(): number {
    return this.store.size;
  }
}

/** 对照演示：无界 Map + 未解绑监听器（泄漏） vs 有界缓存 + finally 解绑（平稳） */
export function simulateMemoryGovernance(
  requestCount: number,
  maxEntries: number,
): MemoryGovernanceReport {
  const leakedCache = new Map<string, string>();
  const leakedEmitter = new EventEmitter();
  leakedEmitter.setMaxListeners(requestCount + 10);

  const boundedCache = new BoundedRequestCache<string>(maxEntries);
  const cleanEmitter = new EventEmitter();

  for (let i = 1; i <= requestCount; i += 1) {
    const payload = `req-${i}-`.padEnd(512, "x");
    const onAudit = (): void => {
      void payload.length;
    };

    // 反例：无界写入且从不解绑监听器，闭包持续抓住 payload 导致 GC 无法回收
    leakedCache.set(`req:${i}`, payload);
    leakedEmitter.on("audit", onAudit);

    // 正例：写入有界缓存，并在请求结束时无条件解绑监听器
    boundedCache.set(`req:${i}`, payload);
    cleanEmitter.on("audit", onAudit);
    cleanEmitter.off("audit", onAudit);
  }

  const heapUsedMb = Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(2));
  return {
    requestCount,
    leakedCacheSize: leakedCache.size,
    leakedListeners: leakedEmitter.listenerCount("audit"),
    boundedCacheSize: boundedCache.size,
    boundedListeners: cleanEmitter.listenerCount("audit"),
    heapUsedMb,
  };
}
```

- **第 38–46 行在做什么**：`runChunkedCpuWork` 总计算量仍然是 80ms，但每算完 5ms 就通过 `await yieldToEventLoop()` 把主线程还给事件循环。结果总耗时几乎不变（98ms vs 99ms），但并发心跳的最大等待时间从 **70.3ms 骤降到 12.4ms**！
- **第 69–71 行为什么要写 `finally { histogram.disable(); }`**：`monitorEventLoopDelay()` 底层挂着一个持续触发的 libuv 定时器，如果不显式 `disable()`，监控器本身就会变成资源句柄泄漏源。
- **第 89–98 行为什么 `Map` 能轻松实现淘汰**：JavaScript 的 `Map` 规范严格保证按**插入顺序**迭代，所以 `this.store.keys().next().value` 永远是 $O(1)$ 时间拿到的最早写入键。

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（验证 `async` 不会自动消除 CPU 阻塞）**：
1. 打开 `demos/L39-D01-event-loop-and-memory-leak/src/index.ts`，找到第 `43` 行：`await yieldToEventLoop();`。
2. 临时将其注释掉，运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l39-d01-event-loop-and-memory-leak run test
   ```
3. **实测报错关键词**：
   ```text
   FAIL  src/index.test.ts > L39-D01 事件循环阻塞与内存泄漏治理实验 > 同步 CPU 密集任务会明显阻塞事件循环，分片让出可大幅降低单次最大阻塞
   AssertionError: expected 76.6 to be less than 70.2
   ```
4. **底层启示**：哪怕函数签名写着 `async`，只要里面没有真正异步让出，它照样霸占主线程 76.6ms，把整个进程拖入假死！改回原样再跑 `test` 确认恢复全绿。

**实验 2（验证删掉缓存淘汰上限会瞬间失控）**：
1. 找到第 `94` 行：`this.store.delete(oldestKey);`，临时注释掉，再运行 `test`。
2. **实测报错关键词**：
   ```text
   AssertionError: expected 4 to be 3 // Object.is equality
   AssertionError: expected 200 to be 20 // Object.is equality
   ```
3. **底层启示**：少写一行淘汰逻辑，200 次请求就会原封不动残留 200 条对象；在线上 200 万次请求就是一场 OOM 宕机。改回原样恢复全绿。

---

### 4.2 Demo 2：数据库连接池耗尽排查与前端 Core Web Vitals 诊断实验室

- **所在目录**：`demos/L39-D02-pool-exhaustion-and-web-vitals/`
- **本 Demo 只讲透一件事**：复现 PostgreSQL 连接池因异常路径漏写 `finally` 归还导致的 `POOL_EXHAUSTED` 故障与修复对照，并演示 Core Web Vitals（LCP / INP / CLS）的量化评级与根因诊断。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run typecheck
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run start
pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run test
```

**预期输出（本机实测输出）：**

```text
=== [实验 1] PostgreSQL 连接池耗尽复现 vs try/finally 修复 ===
[反例·漏写 finally] 第 3 次请求失败 -> 数据库连接池耗尽：最大连接数 2 已全被占用，等待 40ms 超时
[反例·池状态] { max: 2, active: 2, idle: 0, waiting: 0 }
[正例·finally 必归还] 4 并发请求完成（成功 3 / 业务异常 1）
[正例·池状态] { max: 2, active: 0, idle: 2, waiting: 0 }

=== [实验 2] 前端 Core Web Vitals 诊断对照 ===
[优化前] 综合评级: poor | LCP=poor, INP=poor, CLS=poor
  - 诊断建议: LCP=4200ms 偏慢：检查首屏大图压缩、预加载与接口 TTFB
  - 诊断建议: INP=560ms 卡顿：排查主线程 >50ms Long Task 与大列表重渲染
  - 诊断建议: CLS=0.28 抖动：为图片/卡片/骨架屏补齐固定宽高或 aspect-ratio
[优化后] 综合评级: good | LCP=good, INP=good, CLS=good
```

#### 第 2 步：关键代码拆解
打开 `demos/L39-D02-pool-exhaustion-and-web-vitals/src/index.ts`（第 83–161 行核心对照）：

```ts
/** 反例：异常分支漏写 finally 释放连接，导致连接池迅速枯竭 */
export async function runQueryWithLeak(
  pool: ConnectionPoolSimulator,
  shouldFail: boolean,
): Promise<string> {
  const connId = await pool.acquire();
  if (shouldFail) {
    throw new Error("SQL 约束冲突（异常退出，忘记归还连接！）");
  }
  pool.release(connId);
  return `ok:${connId}`;
}

/** 正例：无论查询成功还是抛错，都在 finally 中无条件归还数据库连接 */
export async function runQuerySafely(
  pool: ConnectionPoolSimulator,
  durationMs: number,
  shouldFail = false,
): Promise<string> {
  const connId = await pool.acquire();
  try {
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    if (shouldFail) {
      throw new Error("SQL 约束冲突（已安全归还连接）");
    }
    return `ok:${connId}`;
  } finally {
    pool.release(connId);
  }
}

export type VitalRating = "good" | "needs-improvement" | "poor";

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
}

export interface WebVitalsReport {
  readonly lcp: VitalRating;
  readonly inp: VitalRating;
  readonly cls: VitalRating;
  readonly overall: VitalRating;
  readonly diagnostics: readonly string[];
}

function rateMetric(value: number, goodMax: number, poorMin: number): VitalRating {
  if (value <= goodMax) return "good";
  if (value <= poorMin) return "needs-improvement";
  return "poor";
}

/** 按 Google Core Web Vitals 官方阈值评级并给出可落地的前端排查建议 */
export function evaluateWebVitals(sample: WebVitalsSample): WebVitalsReport {
  const lcp = rateMetric(sample.lcpMs, 2500, 4000);
  const inp = rateMetric(sample.inpMs, 200, 500);
  const cls = rateMetric(sample.cls, 0.1, 0.25);

  const diagnostics: string[] = [];
  if (lcp !== "good") {
    diagnostics.push(`LCP=${sample.lcpMs}ms 偏慢：检查首屏大图压缩、预加载与接口 TTFB`);
  }
  if (inp !== "good") {
    diagnostics.push(`INP=${sample.inpMs}ms 卡顿：排查主线程 >50ms Long Task 与大列表重渲染`);
  }
  if (cls !== "good") {
    diagnostics.push(`CLS=${sample.cls} 抖动：为图片/卡片/骨架屏补齐固定宽高或 aspect-ratio`);
  }

  const ratings = [lcp, inp, cls];
  const overall: VitalRating = ratings.includes("poor")
    ? "poor"
    : ratings.includes("needs-improvement")
      ? "needs-improvement"
      : "good";

  return { lcp, inp, cls, overall, diagnostics };
}
```

#### 第 3 步：动手改错实验（Break-It Lab）

**实验 1（移除 `finally` 块，亲眼目睹异常偷走连接）**：
1. 打开 `demos/L39-D02-pool-exhaustion-and-web-vitals/src/index.ts` 第 `103–111` 行，把 `runQuerySafely` 中的 `try/finally` 删掉，把 `pool.release(connId);` 直接挪到 `return` 上方。
2. 运行：
   ```powershell
   pnpm --filter @ts-expert/demo-l39-d02-pool-exhaustion-and-web-vitals run test
   ```
3. **实测报错关键词**：
   ```text
   AssertionError: expected { max: 2, active: 1, idle: 1, …(1) } to deeply equal { max: 2, active: +0, idle: 2, …(1) }
   ```
4. **底层启示**：那 1 次抛错的查询永久带走了 1 条连接（`active: 1`），连接池容量肉眼可见地少了一半！还原 `try/finally` 确认恢复全绿。

**实验 2（模拟图片缺尺寸占位，触发 CLS 一票否决）**：
1. 打开 `demos/L39-D02-pool-exhaustion-and-web-vitals/src/index.test.ts` 第 `41` 行，将 `cls: 0.02` 改为 `cls: 0.28`，运行 `test`。
2. **实测报错关键词**：
   ```text
   AssertionError: expected 'poor' to be 'good' // Object.is equality
   Expected: "good"
   Received: "poor"
   ```
3. **底层启示**：哪怕 LCP 和 INP 都极其丝滑，只要页面元素剧烈跳动（CLS > 0.25），Core Web Vitals 综合体验依然判定为 `poor`。改回 `cls: 0.02` 恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 为什么 V8 垃圾回收不敢回收“泄漏对象”？（GC Roots 引用链）

很多同学疑惑：“我那个请求早就返回 200 结束了，为什么请求里创建的 512KB 对象还留在内存里？”

V8 的垃圾回收遵循**可达性算法（Reachability）**：从全局对象、模块顶层变量、当前调用栈与活跃定时器/事件监听器等 **GC Roots（垃圾回收根）** 出发，顺着对象属性和闭包一路往下找——**只要还能沿着任意一条引用链摸到某个对象，GC 就必须保留它**！

```mermaid
flowchart TD
  R["GC Roots<br/>模块顶层变量 / 活跃 EventEmitter"] --> M["无界缓存 leakedCache (Map)<br/>Shallow Size: 64 B<br/>Retained Size: 120 MB!"]
  R --> E["未解绑的 audit 监听器数组"]
  M --> O1["req:1 响应快照 (512 KB)"]
  M --> O2["req:200 响应快照 (512 KB)"]
  E --> C1["闭包 onAudit() 捕获的 payload"]
```

这就是为什么你在 Chrome DevTools 的 Memory 面板（连接 `node --inspect` 后即可抓取 Node.js 的 Heap Snapshot）里看到某个 `Map` 自己的 `Shallow Size` 只有几十字节，但它的 `Retained Size` 却高达几百 MB——顺着底部的 **Retainers（持有者链）** 往上追两层，就能直接揪出那行把对象钉死在模块顶层的代码！

### 5.2 生产级排查工具箱速查

| 故障症状 | 推荐工具 / 原生 API | 第一步要看什么 |
| :--- | :--- | :--- |
| CPU 飙高 / 接口偶发全部卡死 | `node --cpu-prof` 或 `perf_hooks.monitorEventLoopDelay` | 火焰图里横条最宽的同步 JS 函数；`eventLoopDelay P99` |
| 内存波谷只升不降 / OOM 重启 | `node --inspect` + Chrome DevTools Memory 或 `v8.writeHeapSnapshot()` | 三快照对比（Comparison / Objects allocated between Snapshot 1 and 2）按 `Retained Size` 排序 |
| 数据库 CPU 很低但查询超时 | `pg_stat_activity` + 连接池 `active/idle/waiting` 监控 | 是否有 `idle in transaction` 长事务或未归还连接 |
| 首屏白屏慢 / 点击掉帧 / 页面乱跳 | Chrome DevTools Lighthouse + Performance 面板 | LCP 最大元素定位、Performance 中的红色 `Long Task` 块、Layout Shift 高亮框 |

---

## 6. 实战项目集成（`projects/p6-ai-spec-ops-platform/`）

本课我们为 `P6` 工作台补齐生产级**接口慢日志告警监控、实时运行指标端点与 HTTP 并发压测诊断报告**能力，且严格保证对 `L38` 原有全部端点和 Playwright E2E 零破坏。

### 本课改动文件清单
| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `新增` | `projects/p6-ai-spec-ops-platform/src/perf/slow-request-monitor.ts` | 有界环形缓冲慢请求告警监控器、P50/P95/P99 分位计算、`monitorEventLoopDelay` 与堆内存快照 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/perf/load-tester.ts` | 基于原生 `fetch` 的可控并发压测引擎与 Markdown 性能诊断报告生成器 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/perf/run-benchmark.ts` | 一键起停本地 P6 服务并输出压测与慢日志诊断报告的 CLI 脚本 |
| `新增` | `projects/p6-ai-spec-ops-platform/src/perf/perf-monitor.test.ts` | 4 条自动化测试：有界防泄漏、`/api/v1/ops/perf-metrics` 鉴权与 `x-response-time-ms` 头、并发压测与 SLO 违约拦截 |
| `修改` | `projects/p6-ai-spec-ops-platform/src/server/app-server.ts` | 接入 `SlowRequestMonitor`、附加 `x-response-time-ms` 响应头、新增 `GET /api/v1/ops/perf-metrics`、停机 `dispose()` 防句柄泄漏 |
| `修改` | `projects/p6-ai-spec-ops-platform/package.json` | 新增 `"perf:bench": "tsx src/perf/run-benchmark.ts"` 脚本 |
| `修改` | `projects/p6-ai-spec-ops-platform/AGENTS.md` | 新增第 2 节“全栈性能排查、慢日志与压测红线（L39）” |
| `修改` | `projects/p6-ai-spec-ops-platform/README.md` | 补充性能监控能力与压测命令说明 |

### 关键实现解析：为什么监控器自身也必须“有界 + 可释放”？

在 `projects/p6-ai-spec-ops-platform/src/perf/slow-request-monitor.ts` 中，最容易被初级工程师忽略的陷阱是：**为了排查内存泄漏而写了一个监控器，结果监控器自己用无界数组存了 100 万条请求耗时，反而把服务撑爆了！**

因此我们做了两道硬性防护：
1. **双有界缓冲**：`latencySamples` 封顶 `maxSamples`（默认 500），`slowLogs` 封顶 `maxSlowLogs`（默认 50），超限自动 `shift()` 淘汰最旧条目；
2. **停机显式释放**：在 `app-server.ts` 的 `close()` 中调用 `perfMonitor.dispose()` 彻底关闭 `monitorEventLoopDelay` 句柄：

```ts
// projects/p6-ai-spec-ops-platform/src/server/app-server.ts（关键集成片段）
const reqStartedAt = performance.now();
res.once("finish", () => {
  perfMonitor.recordRequest({
    method: req.method ?? "GET",
    pathname,
    statusCode: res.statusCode,
    durationMs: performance.now() - reqStartedAt,
  });
});
```

注意这里特意使用 `res.once("finish", ...)` 而不是 `res.on(...)`：每个请求只触发一次且触发后自动解绑，从写法上就杜绝监听器残留。

### 项目级验收命令与真实压测诊断输出

在仓库根目录依次执行：

```powershell
# 1. TypeScript 严格类型检查
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck

# 2. 运行全部 Vitest 测试（含 L38 原有 5 条 + L39 新增 4 条，共 9 条全绿）
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test

# 3. 运行真实本地 HTTP 并发压测并输出性能与慢日志诊断报告
pnpm --filter @ts-expert/p6-ai-spec-ops-platform run perf:bench
```

**本机实测 `perf:bench` 输出示例（数值随硬件负载略有波动）：**

```text
# P6 性能压测与接口慢日志告警诊断报告

- **压测目标**：`GET /api/v1/tasks`
- **请求总量 / 并发数**：`60` 请求 / `10` 并发
- **吞吐量 (RPS)**：`1594.05 req/s`（总耗时 `37.64ms`）
- **成功 / 失败**：`60` 成功 / `0` 失败（错误率 `0.00%`）
- **客户端延迟分位 (ms)**：P50=`3.97` | P95=`12.73` | P99=`14.28` | Max=`14.28`
- **服务端 Event Loop 延迟 (ms)**：P50=`10.93` | P95=`14.29` | P99=`14.29` | Max=`14.29`
- **服务端内存快照 (MB)**：heapUsed=`14.72` / heapTotal=`21.27` / rss=`84.88`
- **慢请求告警统计**（阈值 `>= 25ms`）：共捕获 `0` 条（有界保留最近 `0` 条）
- **SLO 门禁结论**：PASSED（全部达标）
```

---

## 7. 高频报错与踩坑 FAQ

### Q1：线上突然报错 `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory` 怎么办？
- **根因解析**：进程堆内存持续增长突破了 V8 默认上限（常见约 1.5GB–4GB，或容器内存限制），通常由无界缓存、未解绑监听器或一次性把几十万行数据库结果全读进内存引发。
- **一步步修复法**：
  1. 切忌只靠调大 `--max-old-space-size=8192` 掩耳盗铃（如果存在真泄漏，调大只是把崩溃时间从 4 小时推迟到 16 小时）。
  2. 在预发/测试环境复现流量并用 `node --inspect` + Chrome DevTools 拍下三张 Heap Snapshot，按 `Retained Size` 降序追查 `Retainers` 链。
  3. 给所有进程内缓存加上限/TTL，大导出改用流式（Stream）分页输出，并核查 `EventEmitter` 是否漏写 `.off()`。

### Q2：控制台频繁打印 `MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 ... listeners added` 是什么意思？
- **根因解析**：Node.js 对同一个 `EventEmitter` 实例的同一事件默认最多允许挂载 10 个监听器。一旦超过 10 个，极高概率是你在“每次 HTTP 请求处理函数里”调用了 `.on()` 却从未在请求结束时 `.off()` 或改用 `.once()`。
- **一步步修复法**：
  1. **严禁**第一反应写 `emitter.setMaxListeners(9999)` 把告警堵嘴！
  2. 定位调用 `.on()` 的代码行，确认是否把“全局单例监听器”误写进了“每次请求都会执行的函数”里。
  3. 改成模块初始化时绑定一次，或单次事件使用 `.once()`，或在 `finally` 中成对调用 `.off()`。

### Q3：PostgreSQL 报错 `timeout exceeded when trying to connect` / 连接池耗尽，为什么不能直接把 `max` 调到 500？
- **根因解析**：PostgreSQL 每条连接都会启动独立后端进程并占用内存与锁表开销，把应用端连接池 `max` 盲目调到 500，高峰期会直接把数据库 CPU 打到 100% 导致全库雪崩。
- **一步步修复法**：
  1. 先查应用侧是否存在手动 `pool.connect()` 漏写 `try/finally { release() }` 导致的连接泄漏。
  2. 再查数据库 `pg_stat_activity`，揪出耗时数秒的慢 SQL（用 `L30` 的 `EXPLAIN ANALYZE` 补索引）或 `idle in transaction` 长事务（把事务里的外部 HTTP 请求移出事务外）。
  3. 单库连接数保持克制，多实例横向扩容时在数据库前部署 PgBouncer 连接池代理。

### Q4：Lighthouse 每次跑分上下波动 5–10 分，怎么才算靠谱的前端性能优化验收？
- **根因解析**：Chrome 浏览器插件、后台视频/下载任务与电脑节能模式都会干扰单次跑分，只看一个综合总分很容易产生“好像变快了”的错觉。
- **一步步修复法**：
  1. 始终在**无痕模式（Incognito）**下关闭所有插件跑 Lighthouse，同一页面连跑 3 次取中位数。
  2. 直接盯 **LCP（ms）、INP（ms）、CLS（数值）** 这三个原始指标是否从 `Poor` 跨进 `Good` 绿线，并在 CI 中配固定性能预算防止后续代码把体积和指标偷偷改劣化。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：某接口 1000 次请求中有 990 次耗时 `15ms`，但有 10 次耗时 `4000ms`。此时平均耗时约 `54.85ms`，而 `P99` 是 `4000ms`。作为后端负责人，为什么必须以 `P95/P99` 而不是平均耗时作为上线 SLO 门禁？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：因为平均值会被大量快请求“稀释”，完全掩盖了最慢那 1%–5% 请求的灾难性长尾卡顿；而 `P95`/`P99` 能真实反映高负载、冷缓存或偶发阻塞下的用户痛点。
- **原理解析**：现代页面一次打开往往并发调用 5–10 个后端接口，哪怕单个接口的 `P99` 只有 1% 慢，乘以 10 个并发请求后，用户遇到整页卡死的概率就会被放大到接近 10%。

</details>

**题 2**：在 Chrome DevTools 查看 Node.js Heap Snapshot 时，发现一个名为 `auditCache` 的 `Map` 对象 `Shallow Size` 只有 `64 Bytes`，但 `Retained Size` 高达 `180 MB`。这说明了什么？

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：说明 `auditCache` 这个 `Map` 壳子本身很小，但它内部紧紧抓着总计 `180 MB` 的键值对对象（且这些对象没有其他外部引用）；只要清空或给 `auditCache` 加上有界淘汰策略，这 `180 MB` 内存就能立刻被 V8 垃圾回收释放。
- **原理解析**：排查内存泄漏时应优先按 `Retained Size` 降序查找“罪魁祸首容器”，而不是盯着 `Shallow Size`。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段接口处理器代码表面上用了 `async/await`，却藏着 **2 个致命性能隐患**。请不运行代码，直接指出它们分别会引发什么生产事故以及如何修复：

```ts
const reportCache = new Map<string, string>();

async function handleExport(userId: string, rows: readonly string[]): Promise<string> {
  // 模拟对 50 万条数据进行同步拼接与重计算
  let output = "";
  for (let i = 0; i < rows.length; i += 1) {
    output += `${i}:${rows[i]}\n`;
  }
  reportCache.set(`${userId}:${Date.now()}`, output);
  return output;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **隐患 1（事件循环阻塞）**：虽然函数标了 `async`，但内部的 50 万次同步循环会长时间霸占 V8 主线程，导致同一进程内其他用户的请求与 `/health` 探针全部卡死。
- **隐患 2（无界缓存内存泄漏）**：`reportCache` 是模块级 `Map`，且 key 带了 `Date.now()` 每次都不同、永远不淘汰也不设 TTL，跑几百次导出就会把大字符串塞爆堆内存触发 OOM。
- **推荐修复思路**：大报表导出改走异步任务队列（`L29` BullMQ）或流式输出 / `worker_threads`；如果确需缓存，必须换用带 `maxEntries` + `TTL` 的有界缓存或外置 Redis。

</details>

**题 4**：下面这段手动操作 PostgreSQL 连接池的代码在开发环境下运行良好，但上线遇到少量 SQL 报错后整个服务彻底卡死，请问原因是什么？

```ts
async function createAuditRow(pool: PgPool, sql: string): Promise<void> {
  const client = await pool.connect();
  await client.query(sql);
  client.release();
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **原因**：当 `client.query(sql)` 抛出异常（如唯一键冲突、网络抖动）时，函数直接向上抛错退出，第 4 行的 `client.release()` 永远不会执行，导致该连接被永久泄漏。只要报错次数达到连接池 `max` 上限，后续所有请求都会在等待连接时超时雪崩。
- **推荐修复写法**：
```ts
async function createAuditRow(pool: PgPool, sql: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(sql);
  } finally {
    client.release();
  }
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：在 `projects/p6-ai-spec-ops-platform/src/perf/perf-monitor.test.ts` 中新增 1 条测试：配置 `sloP95Ms: 0.01`（故意设一个极严苛的 SLO 预算），对本地服务执行 10 次压测请求，断言 `result.sloPassed === false` 且 `result.sloViolations[0]` 包含 `"超出 SLO 预算"`，同时 `formatPerfDiagnosticReport` 输出中包含 `"FAILED"`。

<details>
<summary>点击展开参考思路与实现示例</summary>

- **拆解思路**：
  1. 启动本地 `startP6OpsServer(0)` 并登录拿到 `cookie`；
  2. 调用 `runHttpLoadTest` 传入极小的 `sloP95Ms: 0.01`，触发真实 SLO 违约分支；
  3. 断言 `sloPassed`、`sloViolations` 以及 Markdown 报告中的 `FAILED` 字样。
- **参考实现**：
```ts
it("当实测 P95 超过 SLO 预算时，压测引擎准确标记 sloPassed=false 并在报告输出 FAILED", async () => {
  server = await startP6OpsServer(0);
  const loginResp = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "alice@acme.dev", password: "acme-password-123" }),
  });
  const cookie = loginResp.headers.get("set-cookie")?.split(";")[0] ?? "";

  const result = await runHttpLoadTest({
    baseUrl: server.baseUrl,
    path: "/api/v1/tasks",
    headers: { cookie },
    totalRequests: 10,
    concurrency: 2,
    sloP95Ms: 0.01,
  });

  expect(result.sloPassed).toBe(false);
  expect(result.sloViolations[0]).toContain("超出 SLO 预算");
  const report = formatPerfDiagnosticReport(result, server.getPerfSnapshot());
  expect(report).toContain("FAILED");
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **先量测、再优化，盯死 P95/P99**：平均值会说谎，任何优化前后必须拿出可复现的分位数、Event Loop Delay 或 Core Web Vitals 数据说话。
2. **保护单线程主循环，杜绝无界状态**：同步 CPU 重计算必须分片让出或交给 `worker_threads`；任何进程内缓存与监控缓冲都必须有容量上限，所有监听器与句柄必须成对释放。
3. **资源归还无条件进 `finally`**：数据库连接池耗尽往往不是数据库太弱，而是异常路径漏还连接或慢事务占坑。
4. **前端性能盯三大黄金指标**：LCP 看首屏主元素加载，INP 看交互跟手与 `>50ms` Long Task，CLS 看固定尺寸防布局跳动。

### 本课新增术语速查（已同步至全局词汇表）
| 术语 | 一句话人话记忆 |
| :--- | :--- |
| **分位数延迟（P50 / P95 / P99 Latency）** | 把请求耗时排序后取第 50%/95%/99% 位置的值，专门用来揭露平均值掩盖的长尾卡顿 |
| **事件循环阻塞与延迟（Event Loop Blocking & Delay）** | 同步重计算霸占 V8 主线程导致其他请求与定时器干等的现象与延迟毫秒数 |
| **内存泄漏与 OOM（Memory Leak & Out of Memory）** | 废弃对象因被根引用死死抓住无法 GC，导致堆内存波谷单调上涨直至进程崩溃 |
| **堆快照与三快照法（Heap Snapshot & Three-Snapshot Technique）** | 通过“基准→操作→再操作”三张堆内存快照对比净增常驻对象的精准排障法 |
| **浅大小与保留大小（Shallow Size vs Retained Size）** | 对象自身占的内存叫浅大小，删掉它能连带释放的整棵子树总内存叫保留大小 |
| **有界缓存与淘汰策略（Bounded Cache & Eviction）** | 强制限定容量上限或 TTL、满额自动淘汰旧条目的安全内存缓存设计 |
| **连接池耗尽（Connection Pool Exhaustion）** | 数据库连接池被慢查询或未归还连接占满，导致后续请求排队超时雪崩的故障 |
| **核心网页指标（Core Web Vitals: LCP / INP / CLS）** | 衡量前端加载速度（LCP）、交互响应（INP）与视觉稳定（CLS）的三大官方指标 |
| **长任务（Long Task）** | 浏览器主线程上连续执行超过 `50ms`、阻断点击与渲染的同步任务块 |
| **libuv 异步引擎（`libuv`）** | Node.js 底层用 C 语言编写的跨平台事件循环与异步 I/O 引擎，负责调度定时器、网络与线程池 |
| **首字节时间（Time to First Byte / TTFB）** | 浏览器发出请求到收到服务器返回第 1 个字节响应数据的耗时，决定 LCP 的起跑线 |

### 本课 AI 辅助学习/开发守则（阶段三 · 企业实战期）
- **推荐这样用 AI（可直接复制的 Prompt）**：
  > “请扮演资深全栈性能工程师。下面是我对 `GET /api/v1/tasks` 的真实压测报告（P95=420ms，Event Loop Delay Max=190ms）以及对应路由源码：`[贴出报告与代码]`。请按优先级给出 2–3 个**可量化验证的优化假设**，并写出对应的 Vitest 基准对比测试；硬性要求：禁止引入无界内存缓存，所有资源与监听器必须在 `finally` 中释放。”
- **本课严禁这样用 AI**：
  - ❌ 不提供任何压测数据或火焰图，直接让 AI “帮我把整个项目做一次全面性能优化”（极易引入过度复杂的微优化或偷偷塞入无界 `Map` 缓存制造新的 OOM 事故）；
  - ❌ 看到连接池超时就直接采纳 AI “把连接池 `max` 调到 500”的危险建议而不排查慢事务与连接泄漏。

### 下节预告
现在我们的全栈系统已经拥有了**自动化测试金字塔 + Playwright E2E** 和**性能压测与慢日志诊断体系**。可一旦要真正上线交付给云端服务器，为什么“我本地跑得好好的”放到生产容器里动辄镜像 1.2GB、启动报错或把 `devDependencies` 甚至密钥全打进去了？下一课 **`L40`：容器化与 CI/CD 生产交付：Docker 多阶段构建与 GitHub Actions**，我们将把生产镜像瘦身到 200MB 以内，并搭建全自动 CI 质量门禁流水线！
