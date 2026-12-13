# `L10`：异步编程与运行时边界：Promise、`async/await` 与 Zod 校验

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` | **预计耗时**：`75–90 分钟` | **难度**：`★★★★☆`
> **前置课程**：[L02 编译期 vs 运行时](../../phase-00-mindset-and-setup/L02-why-typescript-compile-vs-runtime/02-lesson.md)、[L03 断点调试与调用栈](../../phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md)、[L05 `unknown` 与 `as` 陷阱](../L05-types-as-sets-unions-intersections/02-lesson.md)、[L07 可辨识联合与 `Result`](../L07-discriminated-unions-and-narrowing/02-lesson.md)、[L09 `Promise` 预览与类型边界](../L09-conditional-mapped-and-infer-boundaries/02-lesson.md)
> **关联 Demo**：`demos/L10-D01-event-loop-and-promise-concurrency`、`demos/L10-D02-zod-runtime-boundary`
> **关联项目**：`projects/p1-cli-expense-tracker`

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] 用“调用栈 → 微任务队列 → 宏任务队列”的顺序，准确预测包含同步语句、`queueMicrotask`、`Promise.then`、`async/await` 与 `setTimeout(..., 0)` 的执行先后，并说清为什么 `setTimeout(..., 0)` 绝不会抢在微任务之前执行。
- [ ] 根据业务容错要求正确选择串行 `await`、`Promise.all`（并发加速、按传入顺序保序、快速失败）与 `Promise.allSettled`（失败隔离），并能一眼定位漏写 `await`（`TS2365`）或在普通函数内误用 `await`（`TS1308`）的报错原因。
- [ ] 讲清为什么“开了严格模式 TypeScript + `JSON.parse()` + `as` 断言”仍然救不了被改坏的外部 JSON 文件，并能使用 **Zod** 定义强约束校验规则、通过 `safeParse()` 返回结构化错误、通过 `z.infer<typeof Schema>` 实现运行时规则与静态类型的单一真相源。
- [ ] 在实战项目 `projects/p1-cli-expense-tracker` 中落地基于 `node:fs/promises`、`node:crypto` 与 Zod 的本地 JSON 原子持久化与启动数据校验防线，并跑通 `typecheck`、`start` 与全仓回归检验。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与上节课的 P1 项目处于健康状态：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
```

确认 Node.js 为 `v22.14.0+`、`pnpm` 正常输出版本号，且 P1 类型检查零报错退出即可开始。

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

到 `L09` 为止，我们的 P1 记账引擎已经能严格校验金额、按分类统计、分页分组、生成深层只读分析报表——但只要你在终端按下回车、程序一跑完退出，**内存里辛辛苦苦记的 4 条账单就瞬间人间蒸发了！**

为了让账本真正“存下来”，你今天必须把数据写进本地硬盘的 `ledger.json` 文件，下次启动时再从硬盘读回来。但只要你一跨出内存、去碰硬盘文件（以及未来 Phase 2–6 的网络接口、数据库、环境变量），立刻会迎面撞上两座新手最容易翻车的大山：

1. **第一座山（异步顺序迷宫）**：读硬盘、发网络请求都是慢动作。你以为代码是从上往下死等一行行跑的，结果写了 `setTimeout(..., 0)`、`Promise`、`async/await` 之后，打印顺序完全不按套路出牌；或者把 3 个互不依赖的请求写成了串行排队，原本 80 毫秒能做完的事硬生生拖成 150 毫秒；再或者用了 `Promise.all`，其中 1 个接口超时，把另外 2 个已经成功的数据也一起炸没了。
2. **第二座山（运行时边界真空）**：某天你随手用记事本打开 `ledger.json`，不小心把 `"amountCents": 3850` 改成了 `"amountCents": "3850"`（多打了一对引号），或者手滑少删了一个右括号。哪怕你把 TypeScript 严格模式开到顶、把 `JSON.parse(text) as ExpenseRecord[]` 写得漂漂亮亮，**`tsc --noEmit` 依然绿灯放行 0 报错**——直到上线一算账，把 `1000 + "3850"` 算成了 `"10003850"`，或者直接把整个程序炸崩！

今天这节课，我们就彻底吃透 **JavaScript 异步事件循环与 `Promise` 并发控制**，并给程序大门装上中大型 TS 企业标配的运行时安检门——**Zod**！

---

## 3. 核心概念精讲

### 3.1 JS 单线程与事件循环：为什么 `setTimeout(..., 0)` 还是排在最后？

> **新术语解释**：
> - **异步编程与单线程（Asynchronous Programming / Single-Threaded）** —— 单线程指 JavaScript 主执行线在同一瞬间只能干一件事；异步编程指遇到读文件、定时器、网络请求这类慢动作时，先把任务交出去排队、不傻站着卡死主线，等结果准备好后再通知主线回来接着处理。
> - **输入输出（I/O，Input/Output）** —— 程序与外部世界（硬盘文件、网络网卡、键盘终端、数据库）交换数据的统称。相比内存计算（纳秒级），硬盘与网络 I/O 慢几万到几百万倍，是异步编程最主要的应用场景。
> - **事件循环、微任务队列与宏任务队列（Event Loop / Microtask Queue / Macrotask Queue）** —— JS 运行时持续巡逻调度任务的“值班循环机制”：每次同步调用栈清空后，它会**先把加急的微任务队列全部清空**，然后再从宏任务队列里取出下一个任务执行。
> - **`setTimeout` 与 `queueMicrotask`** —— `setTimeout(回调, 毫秒)` 用于预约一个延迟后进入**宏任务队列**的任务；`queueMicrotask(回调)` 用于直接把回调排进本轮加急的**微任务队列**。

如果第一眼看到“事件循环、微任务、宏任务”觉得抽象，这非常正常！我们用一家**只有 1 位咖啡师的精品咖啡馆**把整个过程拆透：

- **调用栈（Call Stack，同步代码）** = 咖啡师手里正在冲泡的这一杯咖啡。同一时刻只能做一杯，必须做完手里这杯才会看下一张单子。
- **外部 I/O（读文件、定时器计时）** = 咖啡馆后厨的自动烘焙机或外卖骑手。咖啡师把指令交出去后，绝不站在机器前面干瞪眼，立刻转身继续做手头剩下的同步活。
- **微任务队列（Microtask Queue）** = 贴在吧台正前方的**“加急小票”**（例如 `queueMicrotask`、`Promise.then`、`await` 之后剩余的代码）。咖啡师定了一条铁规矩：**每当手头同步活一清零，必须把吧台上的所有加急小票一口气全部做完，哪怕做加急小票途中又贴了新的加急小票，也全部清空！**
- **宏任务队列（Macrotask Queue）** = 门口排队的**“普通叫号机”**（例如 `setTimeout` 定时器到期回调、磁盘 I/O 完成回调）。只有当吧台上的加急小票一张不剩，咖啡师才会去门口叫号机取下一张普通号！

所以，哪怕你写的是 `setTimeout(() => console.log("B"), 0)`，写着“0 毫秒”，它进的依然是**门口普通叫号机（宏任务队列）**；而 `Promise.resolve().then(...)`（`Promise.resolve()` 用来立刻造一张“已经完成的号牌”，紧接 `.then(...)` 登记后续动作）进的是**吧台加急小票（微任务队列）**——因此它永远会等全部同步代码和全部微任务清完，才轮到执行！

```mermaid
flowchart TD
  S1["1. 执行当前同步代码<br/>调用栈 (Call Stack)"] --> Q1{"调用栈是否已清空?"}
  Q1 -- 否 --> S1
  Q1 -- 是 --> M1{"微任务队列是否为空?<br/>(Promise.then / queueMicrotask / await 后半段)"}
  M1 -- 否 --> M2["依次取出队头微任务并执行<br/>直到微任务队列彻底清零"]
  M2 --> M1
  M1 -- 是 --> T1["从宏任务队列取 1 个就绪任务<br/>(setTimeout / 异步 I/O 回调)"]
  T1 --> S1
```

> **类比边界提醒**：咖啡店里自动意式机出液是外部机器在后台帮着干活（对应 Node.js 把硬盘读写交给操作系统内核处理），所以咖啡师不会被 I/O 卡住；但如果咖啡师自己拿着手摇磨豆机死磨 10 斤豆子（你在 JS 主线程里写了一个算几亿次的同步 `for` 死循环），整个咖啡馆就会彻底冻僵，连吧台加急小票和门口定时器都动弹不得。请牢记：**JS 的异步是“非阻塞 I/O”，不是“自动帮你开多线程算数学题”**。

---

### 3.2 `Promise` 构造与三态、`async/await` 与并发控制（`Promise.all` vs `Promise.allSettled`）

> **新术语解释**：
> - **`Promise` 三态、构造器与快捷方法（`new Promise((resolve, reject) => ...)` / `Promise.resolve()` / `.then()` / `.catch()`）** —— `Promise` 是代表未来某个异步结果的“取餐号牌”，一生只经历一次不可逆的状态跃迁：从 **`pending`（进行中）** 变成 **`fulfilled`（已成功兑现，携带结果值）** 或 **`rejected`（已失败拒绝，携带错误原因）**。当你需要亲手造一张新号牌时，用 `new Promise((resolve, reject) => { ... })`：异步活干成了就调用 `resolve(成功结果)` 把号牌敲章成 `fulfilled`，出错了就调用 `reject(错误对象)` 把号牌敲章成 `rejected`；如果手里已经有现成的值想直接包装成“立刻成功的号牌”，用 `Promise.resolve(值)` 即可；`.then()` 用来登记成功后的下一步，`.catch()` 用来登记失败时的兜底处理。
> - **语法糖（Syntactic Sugar）与 `async` / `await`（含顶层 `Top-level await`）** —— “语法糖”指底层运行机制完全没变，但语言为你换上一种更顺眼、更好写的表达方式（像给苦药裹上一层糖衣）。`async`/`await` 正是 `Promise` 的现代语法糖：在函数前写 `async`，函数返回值会自动装进 `Promise`；在 `async` 函数内部（或现代 ESM 模块文件最顶层，即 Top-level await）写 `await`，就能“暂停当前函数等待号牌兑现出真实数据”，同时绝不卡死整个程序。
> - **数组解构（Array Destructuring：`const [a, b, c] = arr`）** —— 按位置下标一口气把数组里的多个元素拆出来分别起名的简写语法：`const [pScoreA, pScoreB, pScoreC] = resultList` 完全等价于依次写 `resultList[0]`、`resultList[1]`、`resultList[2]`，搭配 `Promise.all([...])` 接并发返回值最顺手。
> - **串行瀑布流与并发控制（Sequential Waterfall / `Promise.all` / `Promise.allSettled`）** —— 串行指像接力赛一样等第 1 个 `await` 做完才启动第 2 个；`Promise.all([...])` 同时发起多个任务并等全部成功；`Promise.allSettled([...])` 同样并发发起，但无论成败都等全部结束，逐项返回状态回执。
> - **快速失败（Fail-Fast）与未捕获拒绝（`UnhandledPromiseRejection`）** —— 快速失败指多个任务只要有任意 1 项失败就立刻中止整批等待并返回失败（`Promise.all` 的特性）；如果一个 `Promise` 变成 `rejected` 却没有任何 `try...catch` 或 `.catch()` 接住，Node.js 会抛出 `UnhandledPromiseRejection` 直接终止进程。

用一个奶茶店点单类比瞬间记住三者的差别：
- **忘写 `await`** = 拿到塑料取餐号牌 `Promise<number>` 就往嘴里塞，而不是等它换成真奶茶 `number`（TS 严格编译器会立刻报 `TS2365` 拦住你！）。
- **串行 `await` 瀑布流** = 你要买 3 杯互不相关的奶茶，却傻傻地先点 1 杯（等 50ms）→ 拿到手再点第 2 杯（等 50ms）→ 再点第 3 杯（等 50ms），总耗时 150ms。
- **`Promise.all`（团建拼单 · 并发保序 · 快速失败）** = 一次同时下 3 杯单（哪怕第 3 杯 20ms 最先做好、第 1 杯 80ms 最后做好，总耗时只等最慢的 80ms，而且递给你的托盘永远**严格按点单顺序 `[第1杯, 第2杯, 第3杯]` 摆好**！）；但规则是“少 1 杯就整单取消”，只要第 2 杯缺料失败，另外 2 杯即使做好也整批抛错。适合**缺一不可的强关联前置查询**（比如查用户信息 + 查用户权限，缺一个都没法继续）。
- **`Promise.allSettled`（各自出餐 · 失败隔离）** = 同样一次同时下 3 杯单，哪怕第 2 杯缺料退单，第 1、3 杯照样端上桌，最后给你一张数组回执——每项都是咱们 `L07` 学过的**可辨识联合** `{ status: "fulfilled", value } | { status: "rejected", reason }`！适合**批量调用多个可能抛错的接口、多数据源仪表盘渲染**等互不拖累的场景。

```mermaid
sequenceDiagram
  participant App as "主流程 (async 函数)"
  participant T1 as "任务 A (80ms)"
  participant T2 as "任务 B (50ms)"
  participant T3 as "任务 C (20ms)"

  Note over App,T3: 模式 A：串行 await 瀑布流（3 项各 50ms，总耗时 ≈ 150ms）
  App->>T1: 发起 A 并 await
  T1-->>App: 50ms 后返回 A
  App->>T2: 拿到 A 后才发起 B
  T2-->>App: 再等 50ms 返回 B
  App->>T3: 拿到 B 后才发起 C
  T3-->>App: 再等 50ms 返回 C

  Note over App,T3: 模式 B：Promise.all / allSettled 并发（总耗时仅 ≈ 80ms）
  App->>T1: 同时发起 A (80ms)
  App->>T2: 同时发起 B (50ms)
  App->>T3: 同时发起 C (20ms)
  T3-->>App: 20ms 最先返回 C
  T2-->>App: 50ms 返回 B
  T1-->>App: 80ms 最后返回 A
  Note over App: 返回数组仍严格按 [A, B, C] 传入顺序保序！
```

> **类比边界提醒**：现实里奶茶店取餐号牌可以在排队中途喊店员“我不要了退单”，但原生 JS 的 `Promise` 一旦创建就会立刻开始执行，**本身没有自带 `.cancel()` 取消按钮**（想优雅取消进行中的网络或异步请求，需要借助我们 `L14` 将学的 `AbortController` 信号机制）。

---

### 3.3 运行时边界真空：为什么开了严格模式 TS 也救不了 `JSON.parse()`？

> **新术语解释**：
> - **运行时边界（Runtime Boundary）** —— 程序内部可信世界与不可信外部世界之间的“国境线”，包括：读取硬盘文件、接收 HTTP 请求体、解析外部 API 响应、读取操作系统环境变量、接收用户键盘输入。
> - **序列化与反序列化（Serialization / Deserialization：`JSON.stringify` / `JSON.parse`）** —— 把内存里的 JS 对象转成纯文本字符串以便存硬盘或发网络叫序列化（`JSON.stringify`）；把纯文本字符串还原成 JS 对象/数组叫反序列化（`JSON.parse`）。

回头想想 `L02` 的“类型擦除”和 `L05` 的 `as` 陷阱：
1. 你在 `.ts` 源码里写的 `interface ExpenseRecord` 和 `readonly`，**在代码运行前会被 100% 擦除干净**。真正跑在 Node.js 里的是纯 JavaScript。
2. TypeScript 官方标准库里，`JSON.parse(text)` 的返回值类型竟然是历史遗留的 **`any`**！
3. 如果你顺手写下 `const data = JSON.parse(rawText) as ExpenseRecord[];`，这相当于**海关安检员闭着眼睛，连箱子都不打开，直接往来路不明的海外包裹上贴一张手写贴纸“内含合法账单”**！
   - 如果有人在记事本里把 JSON 中的 `amountCents` 改成了字符串 `"3850"`，`tsc --noEmit` 看到你贴了 `as ExpenseRecord[]` 就完全闭嘴 0 报错；
   - 结果程序一运行，`1000 + "3850"` 触发 JS 隐式类型转换，悄无声息地拼成了字符串 `"10003850"`，把整个月度报表直接算废！

**第一条企业安全铁律**：永远先把 `JSON.parse()` 的返回值放进 **`unknown`** 变量，再用运行时校验库开箱验货，**绝不用 `as` 断言跳过边界安检**！

---

### 3.4 Zod 运行时边界守卫：`Schema`、`safeParse` 与 `z.infer` 单一真相源

> **新术语解释**：
> - **Zod 与校验蓝图（Zod / Schema）** —— Zod 是现代 TypeScript 全栈最主流的运行时数据校验库（后续 Phase 2 表单、Phase 3–5 后端接口都会一路沿用）；**Schema（校验蓝图）** 是你用 `z.object(...)`、`z.number().int().positive()`、`z.enum(...)` 写出来的运行时数据结构与业务规则模具。
> - **`safeParse` vs `parse`（与 `ZodError`）** —— `schema.safeParse(raw)` 开箱校验后绝不抛异常，而是像 `Result` 一样返回可辨识联合 `{ success: true, data } | { success: false, error: ZodError }`；而 `schema.parse(raw)` 一旦校验失败会直接 `throw` 一个 `ZodError` 异常对象。在业务与存储边界**强烈优先使用 `safeParse`**！
> - **从蓝图反推静态类型（`z.infer<typeof Schema>`）** —— Zod 提供的编译期工具类型，能够直接从运行时 Schema 蓝图自动推导出等价的 TypeScript 静态类型，让你只维护一份规则，彻底消灭“手写一份 TS 接口 + 手写一份校验规则”两张皮脱节的问题。

把 Zod Schema 想象成一台**“双面模具印刷机”**：
- 向上，它通过 `z.infer<typeof OrderItemSchema>` 吐出 **TypeScript 编译期静态类型**；
- 向下，它通过 `OrderItemSchema.safeParse(rawData)` 在**运行时大门逐字段开箱验货**，不仅查是不是数字，连“必须是正整数”“去空格后不能为空”“必须在枚举白名单里”一并拦住！

```mermaid
flowchart LR
  EXT["外部不可信 JSON 文本<br/>(硬盘文件 / 网络请求 / 用户输入)"] --> P1["第 1 道门：try...catch + JSON.parse<br/>立刻装入 unknown"]
  P1 -- 语法损坏 --> E1["结构化拦截<br/>JSON_SYNTAX_ERROR"]
  P1 -- 合法 JSON 值 --> P2["第 2 道门：Zod Schema.safeParse()<br/>开箱核对字段类型与业务规则"]
  P2 -- 字段/数值违规 --> E2["结构化拦截<br/>SCHEMA_VALIDATION_ERROR<br/>(精确列出字段路径与中文原因)"]
  P2 -- 全部合规 --> OK["强类型可信数据 (z.infer)<br/>安全进入内部纯函数核心"]
```

> **类比边界提醒**：Zod 安检门应该装在**程序与外部世界的“国境口岸”**（读文件、收请求、读环境变量），绝不要在程序内部每调用一个纯函数就反复 `safeParse` 一遍——过了海关验证的数据就已经是强类型可信对象，内部流转放手交给零运行开销的 TypeScript 静态类型即可！

---

## 4. 最小化独立 Demo 演练

> 我们把“事件循环与 Promise 并发”和“Zod 运行时边界”拆成 2 个极简独立 Demo（均严守 120 行以内精简标准），零外网依赖、零业务噪音，每个 Demo 都配有 2 组实测过的动手改错实验！

### 4.1 Demo 1：事件循环三层顺序与 Promise 并发控制实验室

- **所在目录**：`demos/L10-D01-event-loop-and-promise-concurrency/`
- **本 Demo 只讲透一件事**：亲眼验证“同步调用栈 → 微任务队列 → 宏任务队列”的精确执行顺序，并直观对比串行 `await`（约 150ms）vs `Promise.all`（约 80ms 并发加速、倒序完成但严格保序、快速失败）vs `Promise.allSettled`（失败隔离）。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck
pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：事件循环三层排队顺序（同步 → 微任务 → 宏任务） ===
  1. [同步] 调用栈开始执行
  2. [同步] 调用栈同步代码执行完毕（接下来清空微任务队列）
  3. [微任务] queueMicrotask 抢在 setTimeout(0) 之前执行
  4. [微任务] Promise.then 同样抢在 setTimeout(0) 之前执行
  5. [宏任务] setTimeout(..., 0) 等微任务全部清完才轮到

=== 实验 2：串行 await 瀑布流 vs Promise.all 并发执行 ===
  [模式 A：串行 await（3 项各 50ms，依次排队约 150ms）]
    -> [TS基础] 异步查询完成，得分：92
    -> [异步边界] 异步查询完成，得分：88
    -> [工程实战] 异步查询完成，得分：95
  串行总分：275 分（3 项任务严格排队，依次完成）
  [模式 B：Promise.all 并发（80ms / 50ms / 20ms 同时出发，总等待仅约 80ms）]
    -> [工程实战] 异步查询完成，得分：95
    -> [异步边界] 异步查询完成，得分：88
    -> [TS基础] 异步查询完成，得分：92
  解构保序验证：TS基础=92, 异步边界=88, 工程实战=95（虽倒序完成，返回数组仍按传入顺序排列）
  并发总分：275 分（仅等最慢一项 80ms，远快于串行 150ms）

=== 实验 3：单任务失败时 Promise.all vs Promise.allSettled ===
  [Promise.all 快速失败] 任一项出错即整体中止：账单汇总数据源响应超时（其余 2 项成功结果一并丢失）
  [Promise.allSettled 成功项] 用户档案加载成功
  [Promise.allSettled 失败项] 已隔离错误：账单汇总数据源响应超时
  [Promise.allSettled 成功项] 通知角标加载成功
  [汇总] 共 2 项成功、1 项失败，失败项未拖垮整批结果
```

#### 第 2 步：逐段拆解源码（零跳步完整对照）
打开 `demos/L10-D01-event-loop-and-promise-concurrency/src/index.ts`（完整 116 行）：

```ts
// demos/L10-D01-event-loop-and-promise-concurrency/src/index.ts
// L10-D01：事件循环三层顺序（同步 → 微任务 → 宏任务）与 Promise 并发控制实验

// 模拟耗时 delayMs 毫秒的异步评分查询（零外网依赖，100% 本地确定性）
function fetchMockScore(courseName: string, score: number, delayMs: number): Promise<number> {
  return new Promise((resolve) => {
    setTimeout(() => {
      console.log(`    -> [${courseName}] 异步查询完成，得分：${score}`);
      resolve(score);
    }, delayMs);
  });
}

// 模拟可能成功或失败的远程子任务，用于对比 Promise.all 与 Promise.allSettled
function fetchMockService(serviceName: string, shouldFail: boolean, delayMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) {
        reject(new Error(`${serviceName}数据源响应超时`));
        return;
      }
      resolve(`${serviceName}加载成功`);
    }, delayMs);
  });
}

// 实验 1：亲眼验证 JS 事件循环顺序（调用栈同步代码 → 全部微任务 → 宏任务）
function runEventLoopOrderLab(): Promise<void> {
  return new Promise((resolve) => {
    console.log("=== 实验 1：事件循环三层排队顺序（同步 → 微任务 → 宏任务） ===");
    const timeline: string[] = [];

    timeline.push("1. [同步] 调用栈开始执行");
    setTimeout(() => {
      timeline.push("5. [宏任务] setTimeout(..., 0) 等微任务全部清完才轮到");
      for (const entry of timeline) {
        console.log(`  ${entry}`);
      }
      resolve();
    }, 0);

    queueMicrotask(() => {
      timeline.push("3. [微任务] queueMicrotask 抢在 setTimeout(0) 之前执行");
    });
    Promise.resolve().then(() => {
      timeline.push("4. [微任务] Promise.then 同样抢在 setTimeout(0) 之前执行");
    });
    timeline.push("2. [同步] 调用栈同步代码执行完毕（接下来清空微任务队列）");
  });
}

// 实验 2：对比串行 await 瀑布流（共 150ms）与 Promise.all 并发执行（仅 80ms 且严格保序）
async function runConcurrencyLab(): Promise<void> {
  console.log("\n=== 实验 2：串行 await 瀑布流 vs Promise.all 并发执行 ===");

  console.log("  [模式 A：串行 await（3 项各 50ms，依次排队约 150ms）]");
  const scoreA = await fetchMockScore("TS基础", 92, 50);
  const scoreB = await fetchMockScore("异步边界", 88, 50);
  const scoreC = await fetchMockScore("工程实战", 95, 50);
  const serialTotal = scoreA + scoreB + scoreC;
  console.log(`  串行总分：${serialTotal} 分（3 项任务严格排队，依次完成）`);

  console.log("  [模式 B：Promise.all 并发（80ms / 50ms / 20ms 同时出发，总等待仅约 80ms）]");
  const [pScoreA, pScoreB, pScoreC] = await Promise.all([
    fetchMockScore("TS基础", 92, 80),
    fetchMockScore("异步边界", 88, 50),
    fetchMockScore("工程实战", 95, 20),
  ]);
  const parallelTotal = pScoreA + pScoreB + pScoreC;
  console.log(
    `  解构保序验证：TS基础=${pScoreA}, 异步边界=${pScoreB}, 工程实战=${pScoreC}（虽倒序完成，返回数组仍按传入顺序排列）`,
  );
  console.log(`  并发总分：${parallelTotal} 分（仅等最慢一项 80ms，远快于串行 150ms）`);
}

// 实验 3：单任务失败时，对比 Promise.all（快速失败）与 Promise.allSettled（部分成功隔离）
async function runFailureIsolationLab(): Promise<void> {
  console.log("\n=== 实验 3：单任务失败时 Promise.all vs Promise.allSettled ===");

  try {
    await Promise.all([
      fetchMockService("用户档案", false, 10),
      fetchMockService("账单汇总", true, 15),
      fetchMockService("通知角标", false, 20),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(
      `  [Promise.all 快速失败] 任一项出错即整体中止：${message}（其余 2 项成功结果一并丢失）`,
    );
  }

  const settledList = await Promise.allSettled([
    fetchMockService("用户档案", false, 10),
    fetchMockService("账单汇总", true, 15),
    fetchMockService("通知角标", false, 20),
  ]);

  let okCount = 0;
  let failCount = 0;
  for (const item of settledList) {
    if (item.status === "fulfilled") {
      okCount += 1;
      console.log(`  [Promise.allSettled 成功项] ${item.value}`);
    } else {
      failCount += 1;
      const reason: unknown = item.reason;
      const detail = reason instanceof Error ? reason.message : String(reason);
      console.log(`  [Promise.allSettled 失败项] 已隔离错误：${detail}`);
    }
  }
  console.log(`  [汇总] 共 ${okCount} 项成功、${failCount} 项失败，失败项未拖垮整批结果`);
}

await runEventLoopOrderLab();
await runConcurrencyLab();
await runFailureIsolationLab();
```

重点拆解 5 个最容易忽略的细节：
- **第 4–24 行**：`new Promise((resolve, reject) => ...)` 是亲手包装异步回调的标准姿势——定时器到期时，成功路径调用 `resolve(结果)`，失败路径调用 `reject(new Error(...))`。
- **第 33–47 行**：`setTimeout(..., 0)` 明明写在 `queueMicrotask` 和 `Promise.resolve().then` 的**前面**，但打印结果中它稳稳排在第 `5` 位——亲眼击穿“写了 0 毫秒就会马上执行”的误区！
- **第 63–72 行**：模式 B 故意给 3 个任务设置倒序延迟 `80ms / 50ms / 20ms`，所以你会亲眼看到日志按 `工程实战 → 异步边界 → TS基础` 倒序完成，但通过**数组解构** `const [pScoreA, pScoreB, pScoreC] = await Promise.all([...])` 接到的结果依然精准对应 `TS基础=92, 异步边界=88, 工程实战=95`——**并发不仅把总耗时从 150ms 压到 80ms，而且永远严格按传入顺序保序返回**！
- **第 86、100–110 行**：`Promise.allSettled` 返回的每一项 `item` 天然是一个**可辨识联合**（`status: "fulfilled" | "rejected"`）。在失败分支中，① 我们用 **`String(值)` 显式转字符串**（JS 内置函数，安全把非 `Error` 类型的任意未知值转成可读文字）做兜底；② 因为标准库里 `item.reason` 的历史类型是 `any`，我们刻意在第 `106` 行立刻写 `const reason: unknown = item.reason;`，再用 `reason instanceof Error` 安全收窄——这是高级 TS 工程师防 `any` 渗透的肌肉记忆！
- **第 114–116 行**：直接写在文件最外层的 `await runEventLoopOrderLab();` 利用了现代 ES 模块（`package.json` 中的 `"type": "module"`）原生支持的**顶层 `await`（Top-level await）**，确保 3 组实验按顺序干净执行、互不串行打架。

#### 第 3 步：动手改错实验（Break-It Lab）

##### 改错实验 1：故意漏写 `await`，把取餐号牌当真数字相加
1. 打开 `demos/L10-D01-event-loop-and-promise-concurrency/src/index.ts`，找到第 `56` 行：
   `const scoreA = await fetchMockScore("TS基础", 92, 50);`
2. 临时删掉 `await`，改成：
   `const scoreA = fetchMockScore("TS基础", 92, 50);`
3. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(59,23): error TS2365: Operator '+' cannot be applied to types 'Promise<number>' and 'number'.
   ```
5. **人话翻译与底层启示**：第 `59` 行做 `scoreA + scoreB` 时，编译器发现 `scoreA` 的类型还是包装盒 `Promise<number>`（塑料号牌），而不是拆箱后的 `number`，直接拦截！在纯 JS 里这种低级失误不会报错，而是静默算出 `"[object Promise]88"`。
6. **还原代码**：把 `await` 补回第 `56` 行，再跑一次 `typecheck` 恢复全绿。

##### 改错实验 2：故意删掉函数头的 `async`，在普通函数里写 `await`
1. 在同一个文件中找到第 `52` 行：`async function runConcurrencyLab(): Promise<void> {`
2. 临时删掉 `async `，改成：`function runConcurrencyLab(): Promise<void> {`
3. 重新运行 `typecheck`：
   ```powershell
   pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck
   ```
4. **你会看到的真实报错**：
   ```text
   src/index.ts(52,31): error TS2355: A function whose declared type is neither 'undefined', 'void', nor 'any' must return a value.
   src/index.ts(56,18): error TS1308: 'await' expressions are only allowed within async functions and at the top levels of modules.
   ```
5. **人话翻译与底层启示**：`TS1308` 明确告诉你 `await` 只能用在 `async` 函数内部或 ESM 模块最顶层；同时删掉 `async` 后函数不再自动包装 `Promise<void>`，顺带触发了 `TS2355` 要求显式 `return`。
6. **还原代码**：补回第 `52` 行的 `async `，再跑 `typecheck` 确认零报错。

---

### 4.2 Demo 2：Zod 运行时边界守卫与 `z.infer` 单一真相源

- **所在目录**：`demos/L10-D02-zod-runtime-boundary/`
- **依赖说明**：该 Demo 在自身的 `package.json` 的 `dependencies` 中显式声明了 `"zod": "^3.24.2"`（还记得 `L01` 提到的 pnpm 严防幽灵依赖吗？哪个包要用 `zod`，就必须在自己的 `package.json` 中登记，不可偷借别的包的依赖）。
- **本 Demo 只讲透一件事**：亲眼见证 `JSON.parse() as MyType` 放行脏数据把金额算炸，再用 Zod Schema + `safeParse()` + `z.infer<typeof Schema>` 守住运行时大门。

#### 第 1 步：先运行看效果
> **首次运行提示**：因为本课首次引入了第三方依赖 `zod`，如果你刚拉取更新仓库或还没装过新依赖，请先在仓库根目录执行一次 `pnpm install`，再运行下面命令：

```powershell
pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck
pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run start
```

**预期输出（注：样本 B 中 `JSON.parse` 引擎报错措辞可能随 Node.js 小版本略有差异，但必在 `JSON_SYNTAX` 阶段精准拦截）：**

```text
=== 实验 1（反面警钟）：JSON.parse + as 断言放行脏数据 ===
  编译期 tsc 检查：0 报错（as 强转骗过了编译器）
  运行时 1000 + amountCents 竟然算成："10003850"（真实类型：string）
  非法分类也被静默放行：category = unknown_tag

=== 实验 2（正道防线）：Zod safeParse 拦截三类外部样本 ===
  [样本 A（合法 JSON）] 校验放行 -> ORD-01 | 分类=food | 金额=3850分 | 含运费合计=4850分
  [样本 B（缺右括号的损坏 JSON）] 在 JSON_SYNTAX 阶段拦截：
    - JSON 文本语法损坏：Expected ',' or '}' after property value in JSON at position 36 (line 1 column 37)
  [样本 C（空编号 + 负金额 + 非法分类）] 在 ZOD_SCHEMA 阶段拦截：
    - id -> 订单编号不能为空
    - amountCents -> 金额必须大于 0
    - category -> 分类必须是 food / study / transport 之一

=== 实验 3（单一真相源）：z.infer 驱动下游静态类型 ===
  下游纯函数安全消费：ORD-99 | 分类=study | 金额=1200分 | 含运费合计=2200分
```

#### 第 2 步：逐段拆解源码（零跳步完整对照）
打开 `demos/L10-D02-zod-runtime-boundary/src/index.ts`（完整 115 行）：

```ts
// demos/L10-D02-zod-runtime-boundary/src/index.ts
// L10-D02：为什么 TS 与 as 断言救不了 JSON.parse？用 Zod Schema + z.infer 守住运行时边界
import { z } from "zod";

// 实验 1（反面警钟）：仅靠接口 + as 断言强转 JSON.parse，编译期零报错、运行时算炸
interface UnsafeOrderItem {
  readonly id: string;
  readonly amountCents: number;
  readonly category: "food" | "study" | "transport";
}

console.log("=== 实验 1（反面警钟）：JSON.parse + as 断言放行脏数据 ===");

// 模拟被外部手动改坏的 JSON：amountCents 误写成了字符串 "3850"，category 也是非法值
const tamperedJson =
  '{"id": "ORD-01", "amountCents": "3850", "category": "unknown_tag"}';

// 危险反例：as 只是蒙住编译器的眼睛，运行时不会做任何开箱检查！
const unsafeOrder = JSON.parse(tamperedJson) as UnsafeOrderItem;
const shippingFeeCents = 1000;
const brokenTotal = shippingFeeCents + unsafeOrder.amountCents;

console.log(`  编译期 tsc 检查：0 报错（as 强转骗过了编译器）`);
console.log(
  `  运行时 1000 + amountCents 竟然算成：${JSON.stringify(brokenTotal)}（真实类型：${typeof brokenTotal}）`,
);
console.log(`  非法分类也被静默放行：category = ${unsafeOrder.category}`);

// 实验 2（正道防线）：Zod Schema + safeParse 结构化拦截语法错与字段错
const OrderItemSchema = z.object({
  id: z.string().trim().min(1, "订单编号不能为空"),
  amountCents: z
    .number({ invalid_type_error: "金额必须是数字（整数分）" })
    .int("金额必须为整数“分”，不能带小数")
    .positive("金额必须大于 0"),
  category: z.enum(["food", "study", "transport"], {
    errorMap: () => ({ message: "分类必须是 food / study / transport 之一" }),
  }),
});

// 单一真相源：从 Zod Schema 自动反推等价的 TypeScript 静态类型，无需重复手写 interface
type OrderItem = z.infer<typeof OrderItemSchema>;

type ParseOrderResult =
  | { readonly ok: true; readonly data: OrderItem }
  | {
      readonly ok: false;
      readonly stage: "JSON_SYNTAX" | "ZOD_SCHEMA";
      readonly errors: readonly string[];
    };

function parseOrderJson(rawJson: string): ParseOrderResult {
  // 第 1 道安检：把 JSON.parse 的结果立刻收进 unknown，并用 try...catch 拦截语法损坏
  let rawData: unknown;
  try {
    rawData = JSON.parse(rawJson);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      stage: "JSON_SYNTAX",
      errors: [`JSON 文本语法损坏：${detail}`],
    };
  }

  // 第 2 道安检：使用 safeParse 开箱验货，不抛异常而是返回结构化结果
  const checked = OrderItemSchema.safeParse(rawData);
  if (!checked.success) {
    const errors = checked.error.issues.map((issue) => {
      const fieldPath = issue.path.length > 0 ? issue.path.join(".") : "(根节点)";
      return `${fieldPath} -> ${issue.message}`;
    });
    return { ok: false, stage: "ZOD_SCHEMA", errors };
  }

  return { ok: true, data: checked.data };
}

function formatOrderSummary(item: OrderItem): string {
  const totalWithShipping = item.amountCents + 1000;
  return `${item.id} | 分类=${item.category} | 金额=${item.amountCents}分 | 含运费合计=${totalWithShipping}分`;
}

console.log("\n=== 实验 2（正道防线）：Zod safeParse 拦截三类外部样本 ===");

const validSampleJson = '{"id": "ORD-01", "amountCents": 3850, "category": "food"}';
const brokenSyntaxJson = '{"id": "ORD-02", "amountCents": 2500';
const dirtyFieldsJson = '{"id": "   ", "amountCents": -500, "category": "gambling"}';

const samples: readonly { readonly label: string; readonly text: string }[] = [
  { label: "样本 A（合法 JSON）", text: validSampleJson },
  { label: "样本 B（缺右括号的损坏 JSON）", text: brokenSyntaxJson },
  { label: "样本 C（空编号 + 负金额 + 非法分类）", text: dirtyFieldsJson },
];

for (const sample of samples) {
  const result = parseOrderJson(sample.text);
  if (result.ok) {
    console.log(`  [${sample.label}] 校验放行 -> ${formatOrderSummary(result.data)}`);
  } else {
    console.log(`  [${sample.label}] 在 ${result.stage} 阶段拦截：`);
    for (const errText of result.errors) {
      console.log(`    - ${errText}`);
    }
  }
}

// 实验 3（单一真相源）：z.infer 派生类型直接约束下游源码
console.log("\n=== 实验 3（单一真相源）：z.infer 驱动下游静态类型 ===");

const localOrder: OrderItem = {
  id: "ORD-99",
  amountCents: 1200,
  category: "study",
};
console.log(`  下游纯函数安全消费：${formatOrderSummary(localOrder)}`);
```

重点拆解 4 个关键设计：
- **第 18–20 行**：反例里甚至没有写一个 `any`，却因为 `as UnsafeOrderItem` 骗过编译器，硬生生把 `1000 + "3850"` 算成了字符串 `"10003850"`！
- **第 29–38 行（Zod 中文提示配置）**：
  - `z.string().trim().min(1, ...)` 会先去掉首尾空格再校验长度，因此样本 C 里的 `"   "`（纯空格）被精准识破；
  - `invalid_type_error` 用于定制“传入值连基础类型都不对（比如把字符串塞进 `z.number()`）”时的友好中文提示；
  - `errorMap: () => ({ message: "..." })` 是 Zod 枚举字段的错误文案定制回调，把原本英文的 `Invalid enum value...` 替换成终端用户一眼看懂的中文提示！
- **第 41 行**：`type OrderItem = z.infer<typeof OrderItemSchema>;` 用到了 `L08` 刚学过的**类型空间 `typeof`**——它不会在运行时执行任何代码，只是请 TypeScript 照着 `OrderItemSchema` 的形状自动推导静态类型。
- **第 53–75 行**：两道安检泾渭分明：第一道 `try...catch` 只包住 `JSON.parse()` 拦语法错误并把值关进 `unknown`；第二道 `OrderItemSchema.safeParse(rawData)` 用可辨识联合 `if (!checked.success)` 收窄，把所有违规字段路径（`issue.path.join(".")`）与中文提示一次性收集干净！

#### 第 3 步：动手改错实验（Break-It Lab）

##### 改错实验 1（编译期联动）：在 Zod Schema 新增必填字段，见证 `z.infer` 自动同步报错
1. 打开 `demos/L10-D02-zod-runtime-boundary/src/index.ts`，找到第 `35–38` 行（`OrderItemSchema` 的 `category` 下方），临时追加一行必填币种字段：
   ```ts
     currency: z.enum(["CNY", "USD"]),
   ```
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck
   ```
3. **你会看到的真实报错**：
   ```text
   src/index.ts(111,7): error TS2741: Property 'currency' is missing in type '{ id: string; amountCents: number; category: "study"; }' but required in type '{ id: string; amountCents: number; category: "food" | "study" | "transport"; currency: "CNY" | "USD"; }'.
   ```
4. **人话翻译与底层启示**：我们一行 `interface` 都没动，只改了 Zod Schema，下游 `localOrder: OrderItem` 立刻被 `TS2741` 抓现行——这就是“单一真相源”的威力！
5. **还原代码**：删掉临时添加的 `currency` 行，再跑 `typecheck` 恢复全绿。

##### 改错实验 2（运行时防线）：篡改外部 JSON 字符串里的金额为小数，观察 TS 放行而 Zod 拦停
1. 在同一个文件中找到第 `85` 行：`const validSampleJson = '{"id": "ORD-01", "amountCents": 3850, "category": "food"}';`
2. 临时把 `3850` 改成小数 `38.5`：
   `const validSampleJson = '{"id": "ORD-01", "amountCents": 38.5, "category": "food"}';`
3. 依次运行 `typecheck` 和 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck
   pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run start
   ```
4. **你会看到的震撼对比**：
   - `typecheck` **0 报错通过**（因为 `"amountCents": 38.5` 藏在外部字符串里，TS 编译期根本看不穿字符串内容！）；
   - `start` 输出中样本 A 立刻在运行时被 Zod 拦截：
   ```text
     [样本 A（合法 JSON）] 在 ZOD_SCHEMA 阶段拦截：
       - amountCents -> 金额必须为整数“分”，不能带小数
   ```
5. **人话翻译与底层启示**：这 30 秒的实验会让你终身牢记两道防线的分工——**TS 负责守住源码内部，Zod 负责守住外部运行时大门**！
6. **还原代码**：把 `38.5` 改回 `3850`，再运行 `start` 确认样本 A 恢复放行。

---

## 5. 底层原理剖析（知其然更知其所以然）

### 5.1 `async/await` 拆开之后是什么？为什么 `await` 后面的代码会进微任务队列？

很多新手误以为 `await` 是某种“把 CPU 停住原地死等”的特殊指令。其实恰恰相反，JavaScript 引擎底层会把每个 `async` 函数按 `await` 切成上下两段：

```ts
// 你写的 async/await 写法：
async function loadGreeting(): Promise<void> {
  console.log("A");
  const text = await Promise.resolve("你好");
  console.log("B:", text);
}

// 引擎在底层等价拆成的 Promise 微任务逻辑：
function loadGreetingUnderTheHood(): Promise<void> {
  console.log("A"); // 1. await 之前依然是同步立刻执行！
  return Promise.resolve("你好").then((text) => {
    console.log("B:", text); // 2. await 之后自动装进 .then() 微任务队列！
  });
}
```

看懂这个真相，今后遇到任何 `async/await` 执行顺序题你都能一眼看穿：
1. **`await` 之前的代码，全都是同步立刻执行的**；
2. 遇到 `await` 时，当前函数立刻“交出咖啡师的控制权”，让调用栈继续执行外层的同步代码；
3. 等被 `await` 的 `Promise` 状态变为 `fulfilled` 后，**`await` 后面的整段剩余代码就会被放进“微任务队列”**，等待本轮同步调用栈一清空就抢在 `setTimeout` 之前恢复执行！

### 5.2 Node.js 只有单线程跑 JS，为什么同时读 3 个本地 JSON 文件不会互相卡死？

回到咖啡店模型：你的 TypeScript 业务代码运行在 V8 引擎的单条 JS 主线程里；当你调用 `await readFile("ledger.json", "utf8")` 时，Node.js 底层并不会让 JS 主线程傻等着磁盘磁头转完，而是**把读盘任务委托给操作系统的异步 I/O 机制**（后台帮你把字节从硬盘搬进内存），JS 主线程立刻腾出手继续发起第 2 个、第 3 个 `readFile`！等硬盘搬运完毕，操作系统把完成事件送进事件循环队列，再通知 JS 主线程接着处理结果。

因此记住一条工程铁律：
- **文件读写、网络请求、数据库查询** → 交给异步 API + 合理并发（`Promise.all` / `Promise.allSettled`），绝不要阻塞主线程；
- **超大同步计算**（如一次同步循环算几千万次）→ 依然会堵死单线程事件循环（这正是我们在 `L39` 性能排查课要亲手抓捕的元凶）。

### 5.3 什么时候该用 `TS 静态类型`，什么时候该用 `Zod 运行时校验`？

| 对比维度 | TypeScript 静态类型（`interface`/`type`） | Zod 运行时 Schema（`z.object`/`safeParse`） |
| :--- | :--- | :--- |
| **生效时机** | 仅在**编译期**（写代码和跑 `tsc --noEmit` 时） | 在**运行时**（程序真正跑在 Node.js / 浏览器中时） |
| **运行性能成本** | **0 开销**（运行前 100% 擦除） | 有轻量运行时校验开销（微秒级） |
| **能否检验数值范围/格式/重号** | 只能检验“是 `number` 或 `string`”，管不了“必须是正整数分”“必须符合特定字符格式”或“文件里不能重复 ID” | 可精准检验 `.int().positive()`、`.trim().min(1)`、**正则表达式（Regular Expression / Regex，用符号模板检验字符串格式的规则）**以及 `.superRefine()` 跨记录规则 |
| **企业最佳实践位置** | **系统内部模块之间**的纯函数传参、返回值与状态流转 | **所有运行时国境口岸**：本地文件读写、HTTP 入参/出参、环境变量、第三方 API 响应 |

---

## 6. 实战项目集成（`projects/p1-cli-expense-tracker/`）

现在我们把今天掌握的 **`node:fs/promises` + `Zod` + 防并发踩踏的原子写入** 正式集成进 **P1 CLI 个人记账与预算分析引擎**，让账本数据能够安全落盘、跨重启恢复，并挡住一切被手滑改坏的损坏/脏 JSON 文件！

> **新术语解释（本节首次出现）**：
> - **Node.js 异步文件模块、路径工具与随机编号（`node:fs/promises` / `node:path` / `node:crypto` / `ENOENT` / `import.meta.dirname`）**：
>   - `node:fs/promises` 提供异步文件工具：`readFile`（读文件）、`writeFile`（写文件）、`mkdir(路径, { recursive: true })`（递归建目录：中间父目录不存在时自动逐层建齐）、`rename(旧名, 新名)`（移动/替换文件）、`rm(路径, { force: true })`（删文件：`force: true` 表示文件本就不存在也安静忽略不报错）；
>   - `node:path` 提供跨平台路径三件套：`join(...)`（自动按 Windows/macOS 斜杠拼接路径）、`dirname(路径)`（提取所在父目录路径）、`basename(路径)`（提取末尾纯文件名）；
>   - `node:crypto` 的 `randomUUID()` 生成全球几乎不可能碰撞的唯一随机编号（UUID），配合 `process.pid`（当前运行中 Node 程序的操作系统进程编号）可以拼出绝不撞车的临时文件名；
>   - **`ENOENT`**（Error NO ENTry）是操作系统在找不到目标文件或目录时返回的标准错误码；**`import.meta.dirname`** 是 Node.js 22 原生提供的“当前 `.ts` 文件所在文件夹绝对路径”属性。
> - **持久化、原子写入与 UTF-8 编码（Persistence / Atomic Write / `utf8` / `JSON.stringify(data, null, 2)`）** —— **持久化**指把内存数据存到硬盘以免退出清零；**原子写入**指“先把完整文本写进带唯一随机后缀的临时文件，确认写完后再一键 `rename` 替换正式文件，若中途失败则在 `catch` 里顺手清理残留临时文件”；**`utf8`** 是通用多语言文本编码，防止中文乱码；`JSON.stringify(data, null, 2)` 的第 2 个参数 `null` 表示保留全部字段、第 3 个参数 `2` 表示每层缩进 2 个空格，让落盘 JSON 人类一目了然。
> - **Zod 进阶积木（`z.literal` / `.readonly()` / `ctx.addIssue`）与 `Set` / `forEach`** —— `z.literal(1)` 限定字段必须严格等于字面量 `1`（常用于文件版本号）；`.readonly()` 让 Schema 通过 `z.infer` 推导出的类型自动带上 `readonly` 锁；`ctx.addIssue(...)` 用于在 `.superRefine` 里手动往错误列表追加一条自定义违规项；`Set<string>` 是 JS 内置自动去重集合（`.has`/`.add` 极速查重）；数组 `.forEach((item, index) => ...)` 按顺序遍历每一项及其下标。

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p1-cli-expense-tracker/package.json` | 在 `dependencies` 中显式声明 `"zod": "^3.24.2"`（遵循 pnpm 零幽灵依赖规范） |
| `新增` | `projects/p1-cli-expense-tracker/src/schemas/expense-schema.ts` | 定义账单与账本文件的 Zod Schema（含中文 `errorMap`、`version: 1`、`.superRefine` 跨记录重号检查、`z.infer` 与双向编译期契约锁） |
| `新增` | `projects/p1-cli-expense-tracker/src/services/ledger-storage.ts` | 定义结构化 `StorageError` 与 `formatStorageError`（带 `assertNever`），实现 `loadLedgerFromFile`（兼容 `ENOENT` 冷启动）与 `saveLedgerToFile`（Zod 写前复核 + 唯一临时文件原子替换 + 失败自动清理孤儿文件） |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` & `README.md` | 升级为 `async function main()`，完成“冷启动 → 命令执行并原子落盘 → 重启重读 Zod 核验 → 并发拦截 3 类异常 JSON”确定性演练，并更新项目说明 |

### 关键实现步骤与代码解析

#### 第 1 步：在 P1 中声明 `zod` 依赖并安装
修改 `projects/p1-cli-expense-tracker/package.json`（完整 14 行）：

```json
{
  "name": "@ts-expert/p1-cli-expense-tracker",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Phase 1 实战项目 P1：CLI 个人记账与预算分析引擎",
  "dependencies": {
    "zod": "^3.24.2"
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "start": "tsx src/index.ts"
  }
}
```

在仓库根目录执行 `pnpm install`（确保 pnpm 将 `zod` 正确链接到本包）。

#### 第 2 步：新增 Zod 校验蓝图与编译期双向契约锁（`src/schemas/expense-schema.ts`，完整 71 行）

```ts
// projects/p1-cli-expense-tracker/src/schemas/expense-schema.ts
import { z } from "zod";
import type { ExpenseRecord } from "../types/expense.js";

export const TransactionKindSchema = z.enum(["expense", "income"], {
  errorMap: () => ({ message: "收支方向必须是 expense 或 income" }),
});

export const ExpenseCategorySchema = z.enum(
  ["food", "transport", "housing", "entertainment", "study", "other"],
  {
    errorMap: () => ({
      message: "分类必须是 food / transport / housing / entertainment / study / other 之一",
    }),
  },
);

export const CurrencyCodeSchema = z.enum(["CNY", "USD"], {
  errorMap: () => ({ message: "币种必须是 CNY 或 USD" }),
});

export const ExpenseRecordSchema = z
  .object({
    id: z.string().trim().min(1, "账单编号（id）不能为空"),
    createdAt: z.string().trim().min(1, "记账日期（createdAt）不能为空"),
    kind: TransactionKindSchema,
    category: ExpenseCategorySchema,
    amountCents: z
      .number({ invalid_type_error: "金额（amountCents）必须为数字" })
      .int("金额（amountCents）必须为整数“分”")
      .positive("金额（amountCents）必须大于 0"),
    currency: CurrencyCodeSchema,
    note: z.string(),
  })
  .readonly();

export const LedgerFileSchema = z
  .object({
    version: z.literal(1),
    records: z.array(ExpenseRecordSchema).readonly(),
  })
  .superRefine((file, ctx) => {
    // 使用内置去重集合 Set 在启动加载时拦截被手动改坏的重复账单编号
    const seenIds = new Set<string>();
    file.records.forEach((record, index) => {
      if (seenIds.has(record.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["records", index, "id"],
          message: `检测到重复账单编号：${record.id}`,
        });
      } else {
        seenIds.add(record.id);
      }
    });
  })
  .readonly();

// 从运行时 Schema 自动推导静态类型（单一真相源）
export type ParsedExpenseRecord = z.infer<typeof ExpenseRecordSchema>;
export type LedgerFileData = z.infer<typeof LedgerFileSchema>;

// 编译期双向契约锁：若未来修改 ExpenseRecord 却忘改 Schema（或反之），tsc 会立刻报错
type AssertAssignable<TActual extends TExpected, TExpected> = TActual;
export type _VerifySchemaToDomain = AssertAssignable<
  ParsedExpenseRecord,
  ExpenseRecord
>;
export type _VerifyDomainToSchema = AssertAssignable<
  ExpenseRecord,
  ParsedExpenseRecord
>;
```

- **看第 38 行 `version: z.literal(1)`**：企业级持久化文件都会带一个版本号字段！以后软件升级到 v2 格式时，可以通过 `version` 精准识别并做版本迁移。
- **看第 41–55 行 `.superRefine(...)`**：单条字段规则只能检查“每条账单本身合法”，而 `.superRefine()` 可以拿到整个数组 `file.records`，配合 `Set<string>` 检查跨记录业务约束（启动时拦住被手动粘贴搞出来的重复 `id`，并通过 `ctx.addIssue` 精准记录下标路径 `records.1.id`）。注意：Zod 默认只有在内层字段都合法之后才会执行 `.superRefine()`。
- **看第 63–71 行双向契约锁**：
  - 为什么必须写“正向 + 反向”两条？因为 `ParsedExpenseRecord extends ExpenseRecord` 只保证 Schema 没漏掉领域接口的字段，反过来 `ExpenseRecord extends ParsedExpenseRecord` 才保证领域接口也没漏掉 Schema 的字段——**双向都通过，才证明两边字段结构 100% 互锁同步**！
  - 为什么要写成 `export type _Verify...`？因为本仓库开启了严格选项 `noUnusedLocals: true`，导出下划线命名的纯编译期校验别名既能避免“声明了未使用的局部类型”告警，又会在运行前被 100% 擦除、零运行成本。

#### 第 3 步：新增本地 JSON 原子持久化服务（`src/services/ledger-storage.ts`，分两段讲透 + 完整对照）

**片段 A（第 1–76 行）：结构化 `StorageError`、零 `as` 错误码提取与穷尽中文格式化**

```ts
// projects/p1-cli-expense-tracker/src/services/ledger-storage.ts (第 1–76 行)
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { LedgerFileData } from "../schemas/expense-schema.js";
import { LedgerFileSchema } from "../schemas/expense-schema.js";
import type { ExpenseRecord } from "../types/expense.js";
import type { Result } from "../types/result.js";
import { assertNever } from "../types/result.js";

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

// 持久化存储层的结构化可辨识错误联合（判别字段为 code）
export type StorageError =
  | {
      readonly code: "JSON_SYNTAX_ERROR";
      readonly filePath: string;
      readonly detail: string;
    }
  | {
      readonly code: "SCHEMA_VALIDATION_ERROR";
      readonly filePath: string;
      readonly issues: readonly ValidationIssue[];
    }
  | {
      readonly code: "IO_READ_ERROR";
      readonly filePath: string;
      readonly detail: string;
    }
  | {
      readonly code: "IO_WRITE_ERROR";
      readonly filePath: string;
      readonly detail: string;
    };

/**
 * 安全提取 Node.js 文件系统错误对象的系统错误码（如 "ENOENT"），全程零 any、零 as 强转
 */
function getNodeErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const rawCode: unknown = error.code;
    if (typeof rawCode === "string") {
      return rawCode;
    }
  }
  return undefined;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 将 StorageError 格式化为面向终端用户的清晰中文提示（assertNever 保障穷尽覆盖）
 */
export function formatStorageError(error: StorageError): string {
  const fileName = basename(error.filePath);
  switch (error.code) {
    case "JSON_SYNTAX_ERROR":
      return `账本文件 ${fileName} 的 JSON 语法已损坏：${error.detail}`;
    case "SCHEMA_VALIDATION_ERROR": {
      const summary = error.issues
        .map((issue) => `${issue.path}（${issue.message}）`)
        .join("；");
      return `账本文件 ${fileName} 未通过 Zod 数据校验：${summary}`;
    }
    case "IO_READ_ERROR":
      return `读取账本文件 ${fileName} 失败：${error.detail}`;
    case "IO_WRITE_ERROR":
      return `写入账本文件 ${fileName} 失败：${error.detail}`;
    default:
      return assertNever(error, "formatStorageError");
  }
}
```

- **看第 41–49 行 `getNodeErrorCode`**：在严格模式 TypeScript 下，`catch (error)` 里的 `error` 默认是 `unknown`。我们完全没用 `as` 强转，而是用 `L07` 的 `typeof` + `!== null` + `"code" in error` 一步步安全收窄出 `"ENOENT"`！

**片段 B（第 78–182 行）：`loadLedgerFromFile` 两道安检加载与 `saveLedgerToFile` 唯一临时文件原子写入**

```ts
// projects/p1-cli-expense-tracker/src/services/ledger-storage.ts (第 78–182 行)
/**
 * 异步从本地 JSON 文件加载账本：
 * 1. 文件首次不存在（ENOENT）时安全返回空账本 []；
 * 2. 经 JSON.parse（立刻收进 unknown）与 Zod safeParse 两道安检门校验通过后才放行。
 */
export async function loadLedgerFromFile(
  filePath: string,
): Promise<Result<readonly ExpenseRecord[], StorageError>> {
  let rawText: string;
  try {
    rawText = await readFile(filePath, "utf8");
  } catch (error) {
    if (getNodeErrorCode(error) === "ENOENT") {
      return { ok: true, value: [] };
    }
    return {
      ok: false,
      error: {
        code: "IO_READ_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "JSON_SYNTAX_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }

  const checked = LedgerFileSchema.safeParse(parsedJson);
  if (!checked.success) {
    const issues: readonly ValidationIssue[] = checked.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "(根节点)",
      message: issue.message,
    }));
    return {
      ok: false,
      error: {
        code: "SCHEMA_VALIDATION_ERROR",
        filePath,
        issues,
      },
    };
  }

  return { ok: true, value: checked.data.records };
}

/**
 * 异步将账本快照原子写入本地 JSON 文件：
 * 先经 Zod 复核数据合法性，再写入临时文件 .tmp，最后通过 rename 原子替换目标文件，防止中途中断写花原账本。
 */
export async function saveLedgerToFile(
  filePath: string,
  records: readonly ExpenseRecord[],
): Promise<Result<void, StorageError>> {
  const payload: LedgerFileData = { version: 1, records };
  const checked = LedgerFileSchema.safeParse(payload);
  if (!checked.success) {
    const issues: readonly ValidationIssue[] = checked.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "(根节点)",
      message: issue.message,
    }));
    return {
      ok: false,
      error: {
        code: "SCHEMA_VALIDATION_ERROR",
        filePath,
        issues,
      },
    };
  }

  const serialized = `${JSON.stringify(checked.data, null, 2)}\n`;
  // 使用进程号 + 随机 UUID 生成唯一临时文件名，避免多并发写入相互踩踏
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

  try {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(tempPath, serialized, "utf8");
    await rename(tempPath, filePath);
    return { ok: true, value: undefined };
  } catch (error) {
    // 写入或重命名失败时尽力清理残留临时文件，避免在磁盘留下半截孤儿文件
    await rm(tempPath, { force: true }).catch(() => undefined);
    return {
      ok: false,
      error: {
        code: "IO_WRITE_ERROR",
        filePath,
        detail: getErrorMessage(error),
      },
    };
  }
}
```

- **关键细节 1（严防静默吞错）**：`loadLedgerFromFile` 精准区分“首次使用还没建过文件（`ENOENT` → 友好初始化空账本 `[]`）”、“权限/磁盘故障（`IO_READ_ERROR`）”、“JSON 语法损坏（`JSON_SYNTAX_ERROR`）”与“字段违规（`SCHEMA_VALIDATION_ERROR`）”，**绝不把损坏的账本伪装成空账本覆盖掉**！
- **关键细节 2（生产级原子写入与边界提醒）**：
  - 为什么临时文件名不直接写死 `${filePath}.tmp`，而是写成 `${filePath}.${process.pid}.${randomUUID()}.tmp`？因为如果未来有两个进程或并发任务同时保存同一账本，固定 `.tmp` 名会互相踩踏把临时文件写花；加上进程号与唯一 UUID 后彻底隔离；
  - 为什么 `catch` 里要补一句 `await rm(tempPath, { force: true }).catch(() => undefined)`？因为如果写入磁盘空间满或 `rename` 失败，不清理就会在硬盘里留下半截损坏的孤儿临时文件；`.catch(() => undefined)` 保证清理动作本身即使失败也不会覆盖真正的 `IO_WRITE_ERROR` 原因；
  - **架构边界提醒**：单机 CLI 场景用“唯一临时文件 + `rename`”已足够防护进程崩溃；在极端硬件断电场景下，真正的企业数据库（如我们 Phase 3–4 要用的 PostgreSQL）还会额外调用底层 `fsync`（强制把操作系统内存缓存刷进物理磁盘扇区）并配合事务日志来保证零丢数据。

#### 第 4 步：升级主入口为异步全链路演练（`src/index.ts` 精准增量说明）

在 `L09` 的 `projects/p1-cli-expense-tracker/src/index.ts` 基础上完成两处清晰改造（原有辅助渲染函数 `printRecords`、`renderReport`、`printDispatchedError`、`renderSuccess` 与 `commandQueue` 全部保持不变）：

1. **顶部导入区（第 1–18 行）** 新增 `node:fs/promises`、`node:path` 与 `ledger-storage.js` 导入：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 1–18 行)
   import { mkdir, rm, writeFile } from "node:fs/promises";
   import { join } from "node:path";
   import type { CliCommand, CommandSuccessByType } from "./types/command.js";
   import type { ExpenseRecord } from "./types/expense.js";
   import {
     ALL_EXPENSE_CATEGORIES,
     EXPENSE_CATEGORY_LABELS,
     formatAmount,
     normalizeRawNote,
   } from "./types/expense.js";
   import { assertNever, formatLedgerError } from "./types/result.js";
   import type { ExtractErrValue, ExtractOkValue } from "./types/type-utils.js";
   import { executeCommand } from "./services/command-dispatcher.js";
   import {
     formatStorageError,
     loadLedgerFromFile,
     saveLedgerToFile,
   } from "./services/ledger-storage.js";
   ```
2. **移除原第 104 行同步标题打印，将底部同步循环（原第 213–229 行）替换为完整的 `async function main()` 4 阶段持久化演练（现第 218–363 行）**：
   ```ts
   // projects/p1-cli-expense-tracker/src/index.ts (第 218–363 行)
   async function main(): Promise<void> {
     console.log("=== P1 CLI 个人记账与预算分析引擎（L10 异步持久化与 Zod 启动校验升级） ===");

     // 使用项目根目录下的 tmp/（已在 .gitignore 忽略）存放演练 JSON，保证重复运行结果 100% 确定
     const tmpDir = join(import.meta.dirname, "..", "tmp");
     const ledgerFilePath = join(tmpDir, "ledger.json");
     const brokenSyntaxPath = join(tmpDir, "broken-syntax.json");
     const dirtyDataPath = join(tmpDir, "dirty-data.json");
     const duplicateIdPath = join(tmpDir, "duplicate-id.json");

     // 每次演示先清理旧的演练 ledger.json，确保首次冷启动场景可重复验证
     await rm(ledgerFilePath, { force: true });

     // 阶段 1：冷启动加载（文件尚不存在，安全识别 ENOENT 并初始化为空账本）
     const initialLoad = await loadLedgerFromFile(ledgerFilePath);
     if (!initialLoad.ok) {
       console.log(`  [存储拦截:${initialLoad.error.code}] ${formatStorageError(initialLoad.error)}`);
       return;
     }
     let currentLedger: readonly ExpenseRecord[] = initialLoad.value;
     console.log(
       `[阶段 1 · 冷启动加载] tmp/ledger.json 尚不存在（ENOENT），安全初始化空账本：${currentLedger.length} 条记录`,
     );

     // 阶段 2：顺序执行强类型命令队列并原子落盘
     console.log("\n[阶段 2 · 命令分发与原子持久化]");
     for (const command of commandQueue) {
       const result = executeCommand(currentLedger, command);
       if (!result.ok) {
         printDispatchedError(result.error);
         continue;
       }

       if (result.value.type === "add" || result.value.type === "remove") {
         currentLedger = result.value.records;
       }
       renderSuccess(result.value);
     }

     const saveResult = await saveLedgerToFile(ledgerFilePath, currentLedger);
     if (!saveResult.ok) {
       console.log(`  [存储拦截:${saveResult.error.code}] ${formatStorageError(saveResult.error)}`);
       return;
     }
     console.log(
       `  [持久化成功] 已通过临时文件原子写入 tmp/ledger.json，共保存 ${currentLedger.length} 条记录`,
     );

     // 阶段 3：模拟程序重启后从本地 JSON 重新加载并通过 Zod 启动校验
     console.log("\n[阶段 3 · 模拟重启重读与 Zod 启动校验]");
     const reloadResult = await loadLedgerFromFile(ledgerFilePath);
     if (!reloadResult.ok) {
       console.log(`  [存储拦截:${reloadResult.error.code}] ${formatStorageError(reloadResult.error)}`);
       return;
     }
     console.log(
       `  [启动校验通过] 从 tmp/ledger.json 恢复 ${reloadResult.value.length} 条合法账单，重算报表核验：`,
     );
     const verifyReport = executeCommand(reloadResult.value, {
       type: "report",
       currency: "CNY",
     });
     if (verifyReport.ok) {
       renderSuccess(verifyReport.value);
     }

     // 阶段 4：构造三份异常 JSON 样本（语法损坏 / 字段非法 / 跨记录重复 ID），并发检验运行时边界拦截防线
     console.log("\n[阶段 4 · 损坏 JSON 与脏数据启动防线验收]");
     await mkdir(tmpDir, { recursive: true });
     await Promise.all([
       writeFile(brokenSyntaxPath, '{"version": 1, "records": [', "utf8"),
       writeFile(
         dirtyDataPath,
         JSON.stringify(
           {
             version: 1,
             records: [
               {
                 id: "REC-001",
                 createdAt: "2026-12-13",
                 kind: "expense",
                 category: "gambling",
                 amountCents: -999,
                 currency: "CNY",
                 note: "手滑改坏分类和负数金额",
               },
             ],
           },
           null,
           2,
         ),
         "utf8",
       ),
       writeFile(
         duplicateIdPath,
         JSON.stringify(
           {
             version: 1,
             records: [
               {
                 id: "REC-001",
                 createdAt: "2026-12-13",
                 kind: "expense",
                 category: "food",
                 amountCents: 2500,
                 currency: "CNY",
                 note: "第一条 REC-001",
               },
               {
                 id: "REC-001",
                 createdAt: "2026-12-13",
                 kind: "expense",
                 category: "study",
                 amountCents: 1800,
                 currency: "CNY",
                 note: "手滑粘贴产生的重复 ID 记录",
               },
             ],
           },
           null,
           2,
         ),
         "utf8",
       ),
     ]);

     const defenseChecks = await Promise.all([
       loadLedgerFromFile(brokenSyntaxPath),
       loadLedgerFromFile(dirtyDataPath),
       loadLedgerFromFile(duplicateIdPath),
     ]);

     for (const checkResult of defenseChecks) {
       if (!checkResult.ok) {
         console.log(
           `  [存储拦截:${checkResult.error.code}] ${formatStorageError(checkResult.error)}`,
         );
       }
     }

     console.log(
       `\n最终账本记录数：${reloadResult.value.length} 条（本地 JSON 持久化 + Zod 运行时防线全部就绪）`,
     );
   }

   await main();
   ```

> **架构设计拆解：为什么阶段 4（第 344 行）同时校验 3 份坏文件，却敢放心用 `Promise.all` 而不用 `Promise.allSettled`？**
> 细心的同学可能会问：前面第 3.2 节刚说过“批量处理可能失败的多个任务要用 `Promise.allSettled` 防一败全败”，为什么这里检验 3 份必败的坏文件却用了 `Promise.all`？
> 答案正是 **`Result<T, E>` 模式与异步并发结合的工程威力**！`loadLedgerFromFile` 已经在内部用 `try...catch` 与 `safeParse` 把所有可预期的失败（读盘错、JSON 语法错、Zod 字段错）全部转成了结构化返回值 `{ ok: false, error }`——因此它返回的 `Promise` **永远处于 `fulfilled`（正常兑现）状态，绝不会 `reject`**！不会 `reject` 的异步函数可以放心交给 `Promise.all` 并发汇总，然后直接按 `if (!checkResult.ok)` 优雅消费；相反，如果调用的是会直接 `throw`/`reject` 的原始异步 API（比如原生 `readFile` 或没包 `Result` 的第三方网络请求），就必须用 `Promise.allSettled` 做好失败隔离！

### 项目级验收命令与预期结果

在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run start
```

`typecheck` 零报错退出，`start` 会完整展示 4 个阶段，核心持久化与启动防线输出如下（你也可以直接打开 `projects/p1-cli-expense-tracker/tmp/ledger.json` 查看落盘后的漂亮 JSON）：

```text
=== P1 CLI 个人记账与预算分析引擎（L10 异步持久化与 Zod 启动校验升级） ===
[阶段 1 · 冷启动加载] tmp/ledger.json 尚不存在（ENOENT），安全初始化空账本：0 条记录

[阶段 2 · 命令分发与原子持久化]
  [成功] 已新增账单 REC-001，当前共 1 条记录
  ...（中间为 L09 既有命令流水，可展开下方折叠框逐行核对）...
  [拦截:INVALID_PAGE] 页码（page）必须为正整数，当前收到：0
  [持久化成功] 已通过临时文件原子写入 tmp/ledger.json，共保存 4 条记录

[阶段 3 · 模拟重启重读与 Zod 启动校验]
  [启动校验通过] 从 tmp/ledger.json 恢复 4 条合法账单，重算报表核验：
  [CNY 深层只读分析报表] 有效记录 3 条 | 总收入 ¥500.00 | 总支出 ¥100.00 | 净结余 ¥400.00
    最大支出分类：餐饮美食（food）¥100.00（共 2 笔）

[阶段 4 · 损坏 JSON 与脏数据启动防线验收]
  [存储拦截:JSON_SYNTAX_ERROR] 账本文件 broken-syntax.json 的 JSON 语法已损坏：Unexpected end of JSON input
  [存储拦截:SCHEMA_VALIDATION_ERROR] 账本文件 dirty-data.json 未通过 Zod 数据校验：records.0.category（分类必须是 food / transport / housing / entertainment / study / other 之一）；records.0.amountCents（金额（amountCents）必须大于 0）
  [存储拦截:SCHEMA_VALIDATION_ERROR] 账本文件 duplicate-id.json 未通过 Zod 数据校验：records.1.id（检测到重复账单编号：REC-001）

最终账本记录数：4 条（本地 JSON 持久化 + Zod 运行时防线全部就绪）
```

<details>
<summary>点击展开阶段 2 完整逐行输出（供逐字核对）</summary>

```text
[阶段 2 · 命令分发与原子持久化]
  [成功] 已新增账单 REC-001，当前共 1 条记录
  [成功] 已新增账单 REC-002，当前共 2 条记录
  [成功] 已新增账单 REC-003，当前共 3 条记录
  [成功] 已新增账单 REC-004，当前共 4 条记录
  [成功] 已新增账单 REC-005，当前共 5 条记录
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
  [CNY · expense 分类降序统计]
    分类 餐饮美食（food） | 笔数：2 | 合计：¥100.00
    分类 交通出行（transport） | 笔数：1 | 合计：¥24.00
  [CNY 收支总览] 收入 ¥500.00 | 支出 ¥124.00 | 净结余 ¥376.00
  [成功] 已删除账单 REC-005，当前剩余 4 条记录
  [分页浏览] 第 1/2 页（每页 2 条，共 4 条 | 上一页:false | 下一页:true）
  [REC-001] 2026-12-12 | expense | food | -¥38.50 | 备注：中午团队聚餐麻辣烫
  [REC-002] 2026-12-12 | expense | study | -$19.90 | 备注：（无备注）
  小计：共 2 条记录
  [分页浏览] 第 2/2 页（每页 2 条，共 4 条 | 上一页:true | 下一页:false）
  [REC-003] 2026-12-12 | income | other | +¥500.00 | 备注：周末技术分享稿费
  [REC-004] 2026-12-12 | expense | food | -¥61.50 | 备注：晚间牛肉面聚餐
  小计：共 2 条记录
  [分页浏览] 第 3/2 页（每页 2 条，共 4 条 | 上一页:false | 下一页:false）
  小计：共 0 条记录
  [按分类泛型分组结果]
    餐饮美食（food）：2 条 [REC-001, REC-004]
    学习成长（study）：1 条 [REC-002]
    其他收支（other）：1 条 [REC-003]
  [CNY 深层只读分析报表] 有效记录 3 条 | 总收入 ¥500.00 | 总支出 ¥100.00 | 净结余 ¥400.00
    最大支出分类：餐饮美食（food）¥100.00（共 2 笔）
  [USD 深层只读分析报表] 有效记录 1 条 | 总收入 $0.00 | 总支出 $19.90 | 净结余 -$19.90
    最大支出分类：学习成长（study）$19.90（共 1 笔）
  [拦截:INVALID_AMOUNT] 金额（amountCents）必须为正整数“分”，当前收到：-500
  [拦截:DUPLICATE_ID] 账单编号重复，已存在 id=REC-001
  [拦截:RECORD_NOT_FOUND] 未找到目标账单，无法操作 id=REC-999
  [拦截:INVALID_PAGE] 页码（page）必须为正整数，当前收到：0
  [持久化成功] 已通过临时文件原子写入 tmp/ledger.json，共保存 4 条记录
```

</details>

---

## 7. 高频报错与踩坑 FAQ

### Q1：`error TS2365: Operator '+' cannot be applied to types 'Promise<number>' and 'number'` 或 `TS1308: 'await' expressions are only allowed within async functions...`
- **根因解析**：前者是调用了返回 `Promise` 的异步函数却**忘了写 `await`**，导致拿到的是包装盒 `Promise<number>` 而非内部数字；后者是在没加 `async` 关键字的普通函数里写了 `await`。
- **一步步修复法**：
  1. 看到 `Promise<...>` 参与运算或传参报错，先回到该变量赋值行，在异步函数调用前补上 `await`；
  2. 如果补上 `await` 后紧接着报 `TS1308`，说明当前所在的外层函数还不是异步函数——把 `function foo()` 改成 `async function foo(): Promise<...>`，并记得在调用 `foo()` 的地方也按需 `await`！

### Q2：用 `schema.safeParse(raw)` 后直接写 `checked.data` 报 `TS2339: Property 'data' does not exist on type 'SafeParseReturnType<...>'`；或者用 `schema.parse(raw)` 导致程序直接闪退
- **根因解析**：`safeParse` 返回的是一个**可辨识联合**（`success: true` 分支才有 `.data`，`success: false` 分支才有 `.error`），没经过 `if (!checked.success)` 收窄前，TS 拒绝让你盲目读取 `.data`；而 `schema.parse()` 在校验失败时会直接 `throw ZodError`，若外层没用 `try...catch` 接住，异步函数里就会变成 `UnhandledPromiseRejection` 直接炸崩进程。
- **一步步修复法**：
  1. 永远优先用 `const checked = MySchema.safeParse(raw);`；
  2. 紧接着先判失败分支：`if (!checked.success) { return { ok: false, error: ... }; }`，这一行之后 TS 会自动把 `checked` 收窄到成功分支，此时读取 `checked.data` 就 100% 类型安全！

### Q3：在 `catch (error)` 里想判断 `error.code === "ENOENT"`，却报 `TS18046: 'error' is of type 'unknown'`
- **根因解析**：开启 `strict: true` 后，TypeScript 会自动打开子规则 **`useUnknownInCatchVariables`**（字面意思：“在 `catch` 捕获变量中使用 `unknown` 类型”）。它明确提醒你：JS 里任何人都可以 `throw "一段字符串"` 或 `throw null`，`catch` 接住的不一定是带 `.code` 的系统错误对象，所以默认是安全全集 `unknown`。
- **一步步修复法**：
  1. **绝对不要**图省事写成 `(error as any).code`；
  2. 像本课 `ledger-storage.ts` 的 `getNodeErrorCode(error)` 那样，先用 `typeof error === "object" && error !== null && "code" in error` 收窄，再确认 `typeof error.code === "string"` 后再比对 `"ENOENT"`。

### Q4：我在 `LedgerFileSchema` 里写了 `.superRefine()` 检查重复 ID，为什么测试文件里既有非法金额又有重复 ID 时，报错里只看到了非法金额，没看到重复 ID？
- **根因解析**：这是 Zod 的内置设计规则——**`.superRefine()` 挂载在外层对象上，只有当内层所有基础字段（类型、枚举、正整数）都校验通过后，Zod 才会运行 `.superRefine()` 跨字段/跨记录钩子**，防止你在 `.superRefine` 里拿到类型都不对的残缺数据导致二次崩溃。
- **一步步修复法**：
  1. 理解这是正常的分层安检行为（先单字段过关，再查跨记录关系）；
  2. 编写测试样本验证 `.superRefine()` 时（如本课 P1 阶段 4 的 `duplicate-id.json`），让每条记录的单个字段都合法、只故意构造重复 `id`，就能精准命中跨记录校验逻辑。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手推演，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：请先不运行电脑，按“同步调用栈 → 微任务队列 → 宏任务队列”的顺序，写出下面代码的**精确打印顺序**：

```ts
console.log("1");

setTimeout(() => {
  console.log("2");
}, 0);

async function run(): Promise<void> {
  console.log("3");
  await Promise.resolve();
  console.log("4");
}

run();

Promise.resolve().then(() => {
  console.log("5");
});

console.log("6");
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：`1` → `3` → `6` → `4` → `5` → `2`
- **原理解析**：
  1. 同步阶段先打印 `"1"`；遇到 `setTimeout(..., 0)` 把 `"2"` 放进**宏任务队列**；
  2. 调用 `run()`，记住 `await` **之前**的同步代码立即执行，打印 `"3"`！接着遇到 `await Promise.resolve()`，把 `await` 后半段（打印 `"4"`）排进**微任务队列（队头第 1 位）**，交出控制权；
  3. 遇到 `Promise.resolve().then(...)`，把打印 `"5"` 排进**微任务队列（第 2 位）**；
  4. 执行最后一行同步代码，打印 `"6"`。此时调用栈清空！
  5. 事件循环先按先进先出清空全部微任务：依次打印 `"4"`、`"5"`；
  6. 微任务彻底清零后，才从宏任务队列取出 `setTimeout`，最后打印 `"2"`。

</details>

**题 2**：对比以下两组易混选型，分别说出什么时候选 A、什么时候选 B：
1. `Promise.all`（A） vs `Promise.allSettled`（B）
2. `Schema.parse()`（A） vs `Schema.safeParse()`（B）

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案与原理解析**：
  1. **`Promise.all` vs `Promise.allSettled`**：
     - 当多个并发异步任务**缺一不可、只要任意一项失败就无法继续下一步**（或者像 P1 的 `loadLedgerFromFile` 那样，任务内部已用 `Result` 吞掉异常永不 `reject`）时选 `Promise.all`；
     - 当多个并发任务**彼此独立且可能直接抛错 `reject`，希望坏掉的个案不影响其他成功项的收集和汇报**（例如批量调用多个外部接口、页面同时加载独立卡片）时选 `Promise.allSettled`。
  2. **`parse()` vs `safeParse()`**：
     - 在绝大部分外部输入/文件校验场景中，优先选 `safeParse()`，它返回可辨识联合，强制你用 `if (!checked.success)` 显式处理错误、不会因忘写 `try...catch` 而炸崩进程；
     - 仅当你位于全局错误边界内部且明确希望校验失败时立刻抛异常中止启动（例如 Phase 3 `L20` 的环境变量 Fail-Fast 启动校验）时，才会在受控 `try...catch` 或启动脚本顶层选用 `parse()`。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段“从两个配置文件并发读数并相加”的代码里藏着 **3 处严重工程隐患**，请先不运行，逐一指出问题位置与原因，并给出修复后的安全代码：

```ts
import { readFile } from "node:fs/promises";

interface AppConfig {
  readonly port: number;
}

async function loadTwoPorts(pathA: string, pathB: string): Promise<number> {
  try {
    const textA = await readFile(pathA, "utf8");
    const textB = await readFile(pathB, "utf8");
    const cfgA = JSON.parse(textA) as AppConfig;
    const cfgB = JSON.parse(textB) as AppConfig;
    return cfgA.port + cfgB.port;
  } catch (error) {
    console.log(error);
    return 0;
  }
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **3 处隐患剖析**：
  1. **不必要串行瀑布流（第 9–10 行）**：`pathA` 和 `pathB` 互不依赖，却串行 `await` 了一个再读另一个，白白多等一倍磁盘 I/O 时间；应改为 `Promise.all([readFile(pathA, "utf8"), readFile(pathB, "utf8")])`。
  2. **运行时边界裸奔（第 11–12 行）**：把 `JSON.parse()` 的结果直接用 `as AppConfig` 强转，若 JSON 文件里写着 `"port": "3000"`，编译 0 报错但运行时会拼成字符串 `"30003000"`！应先收进 `unknown` 再经 Zod `safeParse()` 校验。
  3. **静默吞异常掩盖故障（第 14–16 行）**：`catch` 里仅打印后直接返回 `0`，把文件不存在、JSON 损坏、权限不足全伪装成了合法返回值 `0`，极其隐蔽且危险！应改为返回结构化 `Result<number, string>` 或显式上抛结构化错误。
- **推荐修复写法**：
```ts
import { readFile } from "node:fs/promises";
import { z } from "zod";

const AppConfigSchema = z.object({
  port: z.number().int().min(1).max(65535),
});

type LoadPortsResult =
  | { readonly ok: true; readonly totalPort: number }
  | { readonly ok: false; readonly reason: string };

export async function loadTwoPorts(
  pathA: string,
  pathB: string,
): Promise<LoadPortsResult> {
  try {
    const [textA, textB] = await Promise.all([
      readFile(pathA, "utf8"),
      readFile(pathB, "utf8"),
    ]);

    const rawA: unknown = JSON.parse(textA);
    const rawB: unknown = JSON.parse(textB);
    const parsedA = AppConfigSchema.safeParse(rawA);
    const parsedB = AppConfigSchema.safeParse(rawB);

    if (!parsedA.success || !parsedB.success) {
      return { ok: false, reason: "配置文件端口格式非法（需为 1–65535 的整数）" };
    }
    return { ok: true, totalPort: parsedA.data.port + parsedB.data.port };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `读取或解析配置失败：${message}` };
  }
}
```

</details>

**题 4**：阅读下面使用 Zod `safeParse` 的代码，为什么第 8 行会触发编译错误 **`TS2339`**？应该怎么修改？

```ts
import { z } from "zod";

const TagSchema = z.object({ name: z.string().min(1) });

function readTagName(raw: unknown): string {
  const checked = TagSchema.safeParse(raw);
  // 下面这行会触发 TS2339：
  return checked.data.name;
}
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **错误原因**：`safeParse` 返回的是可辨识联合 `{ success: true; data: { name: string } } | { success: false; error: ZodError }`。在没有通过 `if (!checked.success)` 收窄之前，联合的失败分支上根本不存在 `data` 属性，因此编译器严格拦截并报 `TS2339: Property 'data' does not exist on type 'SafeParseReturnType<...>'`。
- **修复写法**：先判失败分支并给出明确处理（或返回 `Result`），让控制流分析把后续代码收窄到成功分支：
```ts
function readTagName(raw: unknown): string | undefined {
  const checked = TagSchema.safeParse(raw);
  if (!checked.success) {
    return undefined;
  }
  return checked.data.name;
}
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请为 P1 记账引擎构思一个“月度预算配置解析器”小模块，要求完全零 `any`、零 `as` 强转：
1. 定义 `BudgetConfigSchema`：
   - `month`：去空格后必填字符串，且格式满足 `YYYY-MM`。这里给你一个现成的**正则表达式（Regex）**模板 `/^\d{4}-\d{2}$/`，配合 `.regex(/^\d{4}-\d{2}$/, "月份格式须为 YYYY-MM")` 使用——逐个符号拆给你看：`/` 包裹正则本体、`^` 代表字符串开头、`\d{4}` 代表连续 4 位数字、`-` 代表普通短横杠、`\d{2}` 代表连续 2 位数字、`$` 代表字符串结尾（所以只能精确匹配像 `"2026-12"` 这样的格式）；
   - `currency`：仅允许 `"CNY"` 或 `"USD"`；
   - `monthlyLimitCents`：必须是大于 `0` 的整数“分”。
2. 用 `z.infer<typeof BudgetConfigSchema>` 派生 `BudgetConfig` 静态类型；
3. 编写函数 `parseBudgetConfigJson(rawJson: string)`，先用 `try...catch` + `JSON.parse` 收进 `unknown`，再用 `safeParse` 校验，返回可辨识联合 `{ ok: true; data: BudgetConfig } | { ok: false; errors: readonly string[] }`；
4. 准备 1 份合法 JSON 和 1 份违规 JSON（例如月份写成 `"2026/12"` 且限额为 `0`），亲手验证拦截效果。

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. 先定义 `BudgetConfigSchema` 写清楚 3 条业务规则与中文提示；
  2. 立刻用 `type BudgetConfig = z.infer<typeof BudgetConfigSchema>` 派生静态类型；
  3. 解析函数严格分“JSON 语法解析 → Zod `safeParse` 校验”两步，不抛异常而是返回结构化结果。
- **完整参考实现**：
```ts
import { z } from "zod";

const BudgetConfigSchema = z
  .object({
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}$/, "月份格式须为 YYYY-MM（例如 2026-12）"),
    currency: z.enum(["CNY", "USD"], {
      errorMap: () => ({ message: "币种必须是 CNY 或 USD" }),
    }),
    monthlyLimitCents: z
      .number({ invalid_type_error: "月度预算限额必须是数字" })
      .int("月度预算限额必须为整数“分”")
      .positive("月度预算限额必须大于 0"),
  })
  .readonly();

type BudgetConfig = z.infer<typeof BudgetConfigSchema>;

type ParseBudgetResult =
  | { readonly ok: true; readonly data: BudgetConfig }
  | { readonly ok: false; readonly errors: readonly string[] };

function parseBudgetConfigJson(rawJson: string): ParseBudgetResult {
  let raw: unknown;
  try {
    raw = JSON.parse(rawJson);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, errors: [`JSON 语法错误：${detail}`] };
  }

  const checked = BudgetConfigSchema.safeParse(raw);
  if (!checked.success) {
    const errors = checked.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "(根节点)";
      return `${path} -> ${issue.message}`;
    });
    return { ok: false, errors };
  }

  return { ok: true, data: checked.data };
}

const okJson = '{"month": "2026-12", "currency": "CNY", "monthlyLimitCents": 300000}';
const badJson = '{"month": "2026/12", "currency": "EUR", "monthlyLimitCents": 0}';

console.log("合法样本：", parseBudgetConfigJson(okJson));
console.log("违规样本：", parseBudgetConfigJson(badJson));
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **事件循环铁律**：同步调用栈清空 → **清空全部微任务队列**（`queueMicrotask`、`Promise.then`、`await` 后半段）→ 再取 1 个宏任务（`setTimeout`、I/O 回调）；所以 `setTimeout(..., 0)` 绝不会抢在微任务前面。
2. **并发控制按容错选型**：互不依赖的异步任务拒绝串行瀑布流；缺一不可（或已用 `Result` 收口永不 `reject`）用 `Promise.all`（严格按传入顺序保序），需要隔离可能 `reject` 的独立失败任务用 `Promise.allSettled`。
3. **TS 救不了运行时边界**：`JSON.parse()` 返回 `any`，写 `as MyType` 只是蒙住编译器的眼睛；永远先收进 **`unknown`**，再过 **Zod `safeParse()`** 开箱验货！
4. **Schema 是单一真相源**：优先用 `z.infer<typeof Schema>` 从 Zod 蓝图反推静态类型（或配合双向契约锁），避免校验规则和 TS 接口两张皮脱节。
5. **本地持久化生产级习惯**：冷启动区分 `ENOENT`（正常空账本）与真正的损坏/IO 故障，绝不静默吞错覆盖原文件；写文件采用“唯一临时文件名 + `rename` 原子替换 + 失败自动清理残留临时文件”。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 异步编程与单线程（Asynchronous / Single-Threaded） | JS 主线同一时刻只做一件事；慢 I/O 交出去排队不卡主线，完成再回调 |
| 输入输出（I/O，Input/Output） | 程序与硬盘、网络、数据库、终端交换数据的慢操作统称 |
| 事件循环 / 微任务队列 / 宏任务队列 | 同步栈空 → 清空全部加急微任务 → 再取 1 个宏任务，循环调度 |
| `setTimeout` 与 `queueMicrotask` | 前者延迟后进宏任务队列，后者直接进本轮加急微任务队列 |
| `Promise` 构造器与三态（`new Promise` / `resolve` / `reject` / `Promise.resolve` / `.then` / `.catch`） | 手动发号牌用 `resolve`/`reject` 敲定成功或失败；`Promise.resolve()` 造立刻成功的号牌；状态一旦改变永不可逆 |
| 语法糖与 `async` / `await`（含顶层 `Top-level await`） | 语法糖指更顺手的等价写法；`await` 暂停当前异步函数且后半段自动进微任务队列 |
| 数组解构（`const [a, b, c] = arr`）与 `String(x)` | 按下标一口气拆包数组元素起名；`String(x)` 安全把任意未知值显式转成文字 |
| 串行瀑布流 / `Promise.all` / `Promise.allSettled` | 串行依次等；`all` 并发保序且快速失败；`allSettled` 并发且逐项隔离汇报成败 |
| 快速失败（Fail-Fast）与 `UnhandledPromiseRejection` | 任一失败即整批中止；未捕获的 `rejected` Promise 会直接炸停 Node 进程 |
| 运行时边界与序列化 / 反序列化（`JSON.stringify`/`parse`） | 外部不可信数据入口；`JSON.stringify(data, null, 2)` 格式化转文本，`JSON.parse` 还原数据 |
| Zod / Schema / `safeParse` / `parse` / `z.literal` / `errorMap` / `.superRefine` | 运行时安检库与规则蓝图；优先 `safeParse`；`z.literal` 锁字面量、`errorMap` 定制中文提示、`.superRefine` 配 `ctx.addIssue` 查跨记录规则 |
| `z.infer<typeof Schema>` 与正则表达式（Regex） | `z.infer` 从 Zod 蓝图反推 TS 静态类型；正则表达式用符号模板（如 `/^\d{4}-\d{2}$/`）检验字符串格式 |
| `node:fs/promises`、`node:path`、`node:crypto`、`ENOENT` 与 `import.meta.dirname` | 异步文件读写（`recursive`/`force`）、路径拼接拆解（`join`/`dirname`/`basename`）、唯一编号 `randomUUID()` + `process.pid`、文件不存在错误码与当前目录路径 |
| 持久化、原子写入（与 `fsync`）及 `utf8` 编码 | 内存数据落盘保存；唯一 `.tmp` + `rename` + 失败清理防写花；`utf8` 防中文乱码 |
| `Set`、`forEach` 与 `useUnknownInCatchVariables` | 内置去重集合与下标遍历；`strict` 模式强制 `catch` 变量为 `unknown` |

### 本课 AI 辅助学习/开发守则（阶段一：新手期 · 严防 AI 写出“运行时裸奔”和“静默吞错”）

在异步与文件读写主题下，AI 代码助手最容易犯《AI 辅助开发规范》1.4 隐患清单里的**第 4 条（静默吞异常）**和**第 5 条（运行时边界裸奔）**！请严格遵守以下守则：

- **推荐这样用 AI（绿灯行为）**：
  - 遇到绕晕的事件循环题或 `TS2365`/`TS1308` 报错，复制这条苏格拉底追问提示词：
    > “我正在学习 TypeScript（Phase 1 第 10 课：事件循环、Promise 与 Zod）。我以为下面这段异步代码的输出顺序是 `[写下你的猜测]`，但实际输出是 `[粘贴真实输出]`。请按‘调用栈 → 微任务队列 → 宏任务队列’三步画时间线指出我哪一步想错了，不要直接跳过推理。”
  - 自己写完一份 Zod Schema 后，让 AI 充当“刁钻测试员”帮你出 4 份坏 JSON 样本（语法损坏、类型错、边界值违规、重复 ID），然后**由你自己亲手跑 `safeParse` 验证**是否每一份都被精准拦下。
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 放任 AI 在读取 JSON 文件、接口响应或环境变量时顺手写 `JSON.parse(raw) as MyType`（**运行时边界裸奔**）——只要看到对外部数据用 `as` 强转，立刻打回改用 `unknown` + Zod `safeParse()`！
  - ❌ 放任 AI 写出 `catch (err) { console.log(err); return []; }`（**静默吞异常**）——把损坏的账本文件悄悄伪装成空账本，下一次保存就会把用户一整年的账单彻底抹平！

### 下节预告
到此为止，我们的 **P1 CLI 个人记账与预算分析引擎** 已经具备了严格领域类型、不可变纯函数、`Result` 命令分发、泛型分页分组、深层只读报表，以及本地 JSON 原子持久化与 Zod 启动校验防线！

但现在还有最后两块至关重要的拼图：第一，我们还只能跑写死在 `src/index.ts` 里的命令队列，还不能像真正命令行工具那样通过命令参数交互使用；第二，我们还没有给核心纯函数、边界情况（如 `collection.ts` 的 `"__proto__"` 分组和越界空页、`buildLedgerReport` 无支出币种、`ledger-storage.ts` 的 `ENOENT`/损坏 JSON）写**自动化单元测试**！下一课 **`L11`：模块化、错误处理与 Vitest 单元测试实战（P1 验收）**，我们将亲手为 P1 装上 Vitest 自动化质量安全网，完成整个 Phase 1 与 P1 实战项目的正式结项验收！我们下节课见！
