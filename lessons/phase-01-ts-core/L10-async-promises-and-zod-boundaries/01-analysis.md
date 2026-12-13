# Step 1 单课深度分析文档：`L10` - `异步编程与运行时边界：Promise、async/await 与 Zod 校验`

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础` |
| **课号与目录** | `L10` / `lessons/phase-01-ts-core/L10-async-promises-and-zod-boundaries/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p1-cli-expense-tracker` |
| **前序依赖课程** | `L02`（类型擦除与 `try...catch`）、`L03`（同步调用栈 `Call Stack`）、`L05`（`unknown` 替代 `any` 与 `as` 断言陷阱）、`L07`（可辨识联合、`Result<T, E>`、`assertNever`）、`L09`（`Promise<T>` 静态类型预览与单一真相源思想） |
| **本课明确不讲（Scope Out）** | 1. 交互式终端参数解析（`process.argv`/`readline`）与 Vitest 单元测试套件（留待 **`L11`** P1 结项验收）；<br/>2. 异步竞态取消 `AbortController` 与前端表单 React Hook Form + Zod（留待 **`L14`/`L16`**）；<br/>3. Node.js 底层 `libuv` C++ 线程池阶段细分（`process.nextTick` vs `setImmediate`）、`Stream` 流式读写与原生 HTTP 服务器（留待 **`L19`**）；<br/>4. 生产环境 CPU 阻塞事件循环 Profiling 与内存泄漏排查（留待 **`L39`**） |

---

## 2. 学习目标（可验证动作，3–5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. 能借助“调用栈 → 微任务队列 → 宏任务队列”的顺序，准确预测包含同步代码、`Promise.then`、`async/await` 与 `setTimeout(..., 0)` 的输出先后，并解释为什么 `setTimeout(..., 0)` 绝不会插队到微任务之前。
2. 能根据业务容错需求正确选用串行 `await`、`Promise.all`（快速失败）与 `Promise.allSettled`（独立隔离部分成功），并能一眼识破漏写 `await` 导致的 `Promise<T>` 类型错配报错。
3. 能用具体反例向别人说清“为什么严格模式 TypeScript + `JSON.parse()` + `as` 断言依然救不了被篡改的外部 JSON 文件”，并用 Zod 定义强约束 Schema、通过 `safeParse()` 结构化拦截脏数据、用 `z.infer<typeof Schema>` 实现运行时规则与静态类型的单一真相源。
4. 能在实战项目 `projects/p1-cli-expense-tracker` 中集成 `node:fs/promises` 与 Zod，实现本地 JSON 账本的原子写入持久化、冷启动空文件兼容（`ENOENT`）以及损坏 JSON / 非法字段启动拦截，并跑通 `typecheck` 与 `start` 验收。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：JS 单线程与事件循环<br/>调用栈 / 微任务队列 / 宏任务队列"] --> K2["核心点 2：Promise 三态与 async/await<br/>串行瀑布流 vs Promise.all / allSettled"]
  K2 --> K3["核心点 3：运行时边界真空<br/>为何 TS 与 as 断言救不了 JSON.parse"]
  K3 --> K4["核心点 4：Zod Schema 与 z.infer<br/>safeParse 结构化拦截 + 单一真相源"]
  K4 --> K5["核心点 5：P1 本地 JSON 安全持久化<br/>node:fs/promises 原子写入 + 启动校验"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | JS 单线程、事件循环、微任务队列与宏任务队列执行顺序 | `L3 反直觉陷阱` | 咖啡店单人咖啡师类比 + Mermaid 时序/流程图 + 可视化独立 Demo | `是（L10-D01）` |
| 2 | `Promise` 三态、`async/await` 语法糖、串行 vs `Promise.all` / `Promise.allSettled` 并发控制 | `L2 抽象模型` | 点餐取餐号牌类比 + 并发耗时与失败隔离对照 Demo + 漏 `await` 改错实验 | `是（L10-D01）` |
| 3 | 运行时边界真空：`JSON.parse()` 返回 `any` 与 `as` 强转的隐蔽炸雷 | `L3 反直觉陷阱` | 机场只看手写贴纸不拆箱开包类比 + 零编译报错却运行时算出 `NaN` 反例 | `是（L10-D02）` |
| 4 | Zod 运行时校验：`z.object`/`z.enum`/`.int().positive()`、`safeParse` 与 `z.infer` 单一真相源 | `L2 抽象模型` | 双向智能安检模具类比 + 损坏/脏数据拦截 Demo + 改 Schema 联动报错实验 | `是（L10-D02）` |
| 5 | `node:fs/promises` 本地 JSON 原子读写、`ENOENT` 冷启动与 `Result<T, StorageError>` 集成 | `L2 抽象模型` | 先写草稿再换封皮的原子替换类比 + P1 实战项目持久化与启动防线集成 | `否（落入 P1 实战项目）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：误以为“异步 = 多线程同时跑”，或以为 `setTimeout(..., 0)` 会立刻执行
- **错误直觉**：看到 `setTimeout(() => console.log("B"), 0)` 写着 `0 毫秒`，以为它会比后面的代码或 `Promise.then` 更早执行；或者以为写了 `async` 函数，JS 就会开新线程并行算 CPU 数学题。
- **高频卡壳场景**：遇到一段混有同步打印、`Promise.resolve().then(...)`、`await` 和 `setTimeout(..., 0)` 的代码，完全猜错打印顺序，调试时搞不清为什么某变量还是旧值。
- **生活化类比**：把 JS 主线程想象成**“只有 1 位咖啡师的精品咖啡馆”**。咖啡师一次只能做手头这 1 杯（**调用栈**，同步代码）；把豆子放进自动意式机/通知烘焙房送货（文件系统、定时器等外部耗时 I/O）后，咖啡师不会傻站着死等，而是先服务下一位客人。做完当前订单后，咖啡师有严格规矩：**先清空“加急吧台小票”（微任务队列，如 `Promise.then` / `await` 后半段），全部清空后，才去“普通门口叫号机”（宏任务队列，如 `setTimeout`）叫下一位**。所以即使 `setTimeout` 写 0 毫秒，它也在普通叫号机里，必须等所有加急小票清完才能轮到！
- **类比边界提醒**：咖啡店里机器出液本身是外部设备在干活（类似 Node.js 底层把文件读写交给操作系统异步完成），但如果咖啡师自己亲自死磨 10 斤咖啡豆（在 JS 主线程写几亿次同步死循环），整个咖啡馆就会彻底卡死、连加急小票都处理不了——这说明 JS 的异步是非阻塞 I/O，**不是**自动多线程算力。

### 盲区 2：把 `await` 当成“无脑加在每行前面的魔法”，要么漏写拿到 `Promise`，要么在循环里串行慢成蜗牛
- **错误直觉**：觉得凡是调用异步函数就顺手在 `for` 循环里逐个 `await`，没意识到 3 个互不依赖的 40ms 任务串行要花 120ms；或者忘记写 `await`，以为 `const total = fetchPrice() + 10` 能直接算出来；或者用了 `Promise.all` 后，以为只要有 2 个任务成功就能拿到这 2 个的结果，结果 1 个失败导致整批全军覆没。
- **高频卡壳场景**：① 忘记 `await` 触发 `TS2365: Operator '+' cannot be applied to types 'Promise<number>' and 'number'` 却看不懂；② 在普通同步函数里写 `await` 触发 `TS1308`；③ 批量处理多个独立任务时错用 `Promise.all`，1 条坏数据让其他好数据的结果全部白费。
- **生活化类比**：`Promise` 就像奶茶店的**“取餐号牌”**，它只经历一次不可逆的状态变化：`pending`（制作中）→ 要么 `fulfilled`（做好取到奶茶），要么 `rejected`（原料售罄退单）。漏写 `await` 就像**拿塑料号牌本身去咬，而不是等换出真奶茶**；串行 `await` 像点完 1 杯干等做好才点第 2 杯；`Promise.all` 像“团建拼单，少 1 杯整单取消（快速失败）”；`Promise.allSettled` 像“各自出餐，哪怕 1 杯缺货，另外 2 杯照样端上桌，最后给你一张逐杯成功/失败回执清单”。
- **类比边界提醒**：现实里奶茶店号牌可以排队中途口头取消，但原生 JS `Promise` 一旦创建就开始执行，**本身没有内置 `.cancel()` 方法**（取消异步操作需要后续 `L14` 才会讲的 `AbortController` 信号机制）。

### 盲区 3：以为开了 TS 严格模式、`JSON.parse()` 后面加上 `as ExpenseRecord[]` 就万事大吉
- **错误直觉**：前几课刚体会完 TS 编译期的强大，自然以为只要给 `JSON.parse(text)` 标上 `as ExpenseRecord[]`，读进来的文件数据就一定是合法账单。
- **高频卡壳场景**：手滑把本地 JSON 文件里的 `amountCents` 改成 `"3850"`（字符串）或 `-500`，`tsc --noEmit` 居然零报错绿灯放行，直到运行做加法算出 `"03850"` 或调用 `.toFixed()` 炸出 `TypeError` 才懵掉。
- **生活化类比**：回顾 `L02` 的“类型擦除”和 `L05` 的 `as` 断言——`JSON.parse(raw) as ExpenseRecord[]` 就像**海关安检员闭着眼睛，直接在来路不明的海外包裹外面贴一张手写标签“内含合规账单”，完全不开箱检查**。程序真正运行在 Node.js 里时，TS 早就下班回家了，箱子里装的明明是砖头（字符串 `"abc"` 或缺字段对象），照样被原封不动放进系统核心！
- **类比边界提醒**：Zod 也不是“能把砖头自动变成金条的炼金术”。它只负责在**运行时边界（文件读取、网络请求、环境变量）严格开箱验货并拦截不合规数据**；一旦越过边界验证通过，系统内部函数之间就应该继续信任 TS 静态类型，无需在每个内部纯函数里重复用 Zod 反复解析。

### 盲区 4：手写两套定义（一份 TS `interface` + 一份 Zod `Schema`），改一处忘改另一处，或误用 `parse()` 导致未捕获异常崩溃
- **错误直觉**：先照旧手写一遍 `interface User`，再照抄一遍 `z.object(...)`，以后加字段忘了同步两边；或者直接用 `schema.parse(raw)`，遇到一条脏数据直接抛出 `ZodError` 把整个 CLI 进程炸崩，而不是优雅返回结构化 `Result`。
- **高频卡壳场景**：① 改了 Zod 校验规则却忘了改手写接口，导致业务代码和校验规则脱节；② 调 `schema.parse()` 忘写 `try...catch` 触发 `UnhandledPromiseRejection` / 进程闪退。
- **生活化类比**：Zod Schema 就像**“同时印制纸质合同（TS 静态类型 `z.infer`）和实体安检卡槽（运行时 `safeParse` 校验）的同一张母版图纸”**。改一次母版，静态类型和运行时安检自动同步；而且优先用 `safeParse()`（类似海关给出“放行 / 扣留并附不合格清单”的回执单），绝不直接拉断全厂电闸（`parse()` 抛异常）。
- **类比边界提醒**：并非所有业务规则都能靠 Zod 单条字段规则解决。像“新账单的 `id` 不能与现有内存账本中其他记录重复”这类跨记录校验，可以在文件数组级使用 Zod `.superRefine()`，或在增量操作时继续交给纯函数业务层返回 `Result`（如 `addExpense` 的 `DUPLICATE_ID`）。

---

## 5. 最小化独立 Demo 详细规划

> 本课全部 `L2/L3` 核心机制拆为 2 个职责单一、零外网依赖、100% 确定性输出的最小化独立 Demo。

### Demo 1：`demos/L10-D01-event-loop-and-promise-concurrency/`
- **包名**：`@ts-expert/demo-l10-d01-event-loop-and-promise-concurrency`
- **单一教学目标**：用零网络干扰的本地确定性实验，亲眼验证“同步代码 → 微任务 → 宏任务”事件循环执行顺序，以及串行 `await` vs `Promise.all`（快速失败）vs `Promise.allSettled`（独立容错）的行为差异。
- **剥离的噪音与预计规模**：剥离任何真实 HTTP 请求、数据库、文件读写与业务记账逻辑，仅用可控异步定时器（20–30ms）与 `queueMicrotask` / `Promise.resolve().then`，核心源码约 95–115 行，单文件 `src/index.ts`。
- **核心验证脚本**：`pnpm run verify:lesson -- L10`
- **预期输出结构**：
  - `=== 实验 1：事件循环三层排队顺序（同步 → 微任务 → 宏任务） ===`（按精确顺序打印 1~6 编号，证明 `setTimeout(..., 0)` 排在 `Promise.then` 和 `queueMicrotask` 之后）
  - `=== 实验 2：串行 await 瀑布流 vs Promise.all 并发加速 ===`（展示串行按顺序完成与并发汇总结果的确定性对比，不依赖易漂移的毫秒数硬断言，打印清晰步骤与耗时区间说明）
  - `=== 实验 3：遇到单任务失败时 Promise.all（快速失败）vs Promise.allSettled（部分成功隔离） ===`（3 个子任务中第 2 个故意 reject：展示 `Promise.all` 整体跳进 `catch`，而 `Promise.allSettled` 清晰收集 2 条 `fulfilled` + 1 条 `rejected`）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期：忘写 `await` 拿到取餐号牌）**：
    - **实验动作**：在 `src/index.ts` 实验 2 中把 `const taskA = await fetchMockScore("课程A", 92, 20);` 改成去掉 `await`（`const taskA = fetchMockScore("课程A", 92, 20);`），运行 `pnpm --filter @ts-expert/demo-l10-d01-event-loop-and-promise-concurrency run typecheck`。
    - **预期触发**：触发 TS 编译报错（如 `TS2365` 或 `TS2345`，无法将 `Promise<number>` 当作 `number` 参与运算，以 Step 2 实测报错码为准）。
    - **教学领悟**：`async` 函数永远返回 `Promise<T>`“取餐号牌”，不 `await` 就把号牌当真值参与计算，TS 严格编译器会在起飞前直接拦停。
  - **实验 2（编译期：在同步函数内误写 `await`）**：
    - **实验动作**：把实验入口函数或辅助异步函数头上的 `async` 关键字删掉（如 `async function runConcurrencyLab()` → `function runConcurrencyLab()`），运行 `typecheck`。
    - **预期触发**：触发 `TS1308: 'await' expressions are only allowed within async functions and at the top levels of modules.`（以 Step 2 实测为准）。
    - **教学领悟**：`await` 只能在 `async` 函数体内（或 ESM 模块顶层）暂停当前函数，绝不会把普通同步函数强行卡住阻塞整个线程。

### Demo 2：`demos/L10-D02-zod-runtime-boundary/`
- **包名**：`@ts-expert/demo-l10-d02-zod-runtime-boundary`
- **单一教学目标**：直击 `JSON.parse()` + `as` 断言放行脏数据的运行时惨案，并用 Zod Schema + `safeParse()` + `z.infer<typeof Schema>` 演示运行时边界守卫与单一真相源。
- **剥离的噪音与预计规模**：剥离真实磁盘读写、CLI 菜单与多文件架构，直接在内存中准备 3 份 JSON 文本样本（合法 JSON、语法损坏 JSON、字段类型/数值违规 JSON），安装并引入本包显式依赖 `zod`，核心源码约 95–115 行，单文件 `src/index.ts`。
- **核心验证脚本**：`pnpm run verify:lesson -- L10`
- **预期输出结构**：
  - `=== 实验 1（反面警钟）：JSON.parse + as 断言如何骗过编译器并在运行时炸雷 ===`（输入 `amountCents: "3850"` 的 JSON 字符串，展示 `tsc` 0 报错但运行时算总价拼出 `"03850"` 的离谱脏结果）
  - `=== 实验 2（正道防线）：Zod Schema + safeParse 结构化拦截语法错与字段错 ===`（分别测试：合法样本放行并安全算总价；语法损坏 JSON 被 `try...catch` 拦住；含负数金额/非法分类/缺字段的脏 JSON 被 `safeParse` 逐条列出字段路径与中文提示）
  - `=== 实验 3（单一真相源）：用 z.infer<typeof Schema> 自动派生 TS 静态类型 ===`（展示 `type OrderItem = z.infer<typeof OrderItemSchema>` 直接喂给下游纯函数，零重复抄写 `interface`）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期：改 Zod Schema 一处，下游 TS 自动联动拦截）**：
    - **实验动作**：在 `OrderItemSchema` 中把字段 `amountCents` 新增一个必填字段（例如在测试构造对象处故意漏填或传错类型，或在 `OrderItemSchema` 中新增 `currency: z.enum(["CNY", "USD"])`），再运行 `pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run typecheck`。
    - **预期触发**：下游依赖 `z.infer<typeof OrderItemSchema>` 的类型标注立刻触发编译错误（`TS2741` 缺少属性或 `TS2322` 类型不匹配，以 Step 2 实测为准）。
    - **教学领悟**：亲眼验证“Schema 是单一真相源”——改一次 Zod 规则，编译期静态类型和运行时安检同步生效，绝不会两张皮脱节。
  - **实验 2（运行时：篡改输入 JSON 里的金额为小数或负数，验证 `safeParse` 精准定位字段路径）**：
    - **实验动作**：把实验 2 的合法 JSON 样本中的 `"amountCents": 3850` 改成 `"amountCents": 38.5`（非整数分），运行 `pnpm --filter @ts-expert/demo-l10-d02-zod-runtime-boundary run start`。
    - **预期触发**：`typecheck` 依然通过（因为修改的是字符串内容，属于运行时边界！），但运行 `start` 时 `safeParse()` 立刻拦截，精准报出路径 `amountCents` 违反整数约束，拒绝进入下游计算。
    - **教学领悟**：彻底刻入骨髓——TS 只管源码里的静态类型，外部文本里的 `38.5` 必须靠 Zod 在运行时门口拦下来。

---

## 6. 实战项目增量规划（`projects/p1-cli-expense-tracker/`）

- **目标项目**：`projects/p1-cli-expense-tracker/`（在 `package.json` 的 `dependencies` 中显式添加 `zod`，严防 pnpm 幽灵依赖）
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p1-cli-expense-tracker/package.json` — 新增运行时依赖 `zod`（锁定兼容版本，与 `L10-D02` 一致）
  - `[新增]` `projects/p1-cli-expense-tracker/src/schemas/expense-schema.ts` — 定义账单与账本文件的 Zod Schema（`TransactionKindSchema`、`ExpenseCategorySchema`、`CurrencyCodeSchema`、`ExpenseRecordSchema`、`LedgerFileSchema` 含版本号 `version: z.literal(1)` 与跨记录重复 `id` 的 `.superRefine` 启动检查），并导出由 `z.infer` 派生的 `LedgerFileData` 及与 `ExpenseRecord` 静态兼容校验
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/ledger-storage.ts` — 使用 `node:fs/promises` + `node:path` + `LedgerFileSchema` 实现结构化 `StorageError` 可辨识联合、`formatStorageError`（带 `assertNever` 穷尽检查）、`loadLedgerFromFile`（安全处理 `ENOENT` 冷启动为空账本、捕获 `JSON_SYNTAX_ERROR`、Zod `safeParse` 捕获 `SCHEMA_VALIDATION_ERROR`）与 `saveLedgerToFile`（`mkdir(..., { recursive: true })` + 先写 `.tmp` 临时文件再 `rename` 原子替换防半截文件损坏）
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts` — 升级为 `async function main()` 顶层异步驱动流程：在 gitignored 的 `tmp/` 目录下完成 4 段确定性持久化演练（① 冷启动空文件初始化 → ② 执行全部既有 L09 命令队列与 4 条边界拦截并原子保存至 `tmp/ledger.json` → ③ 模拟重启从 `tmp/ledger.json` 重新加载并通过 Zod 启动校验、再次生成 `CNY`/`USD` 报表验证数据一致 → ④ 并发加载故意构造的“语法损坏 JSON”与“脏字段+重复 ID JSON”，演示 `Promise.allSettled` + `StorageError` 精准拦截）
  - `[修改]` `projects/p1-cli-expense-tracker/README.md` — 更新进度说明至 `L10` 并补充本地 JSON 持久化与启动数据校验机制说明
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 退出码 `0`，零报错、零违规 `any`
  - `pnpm --filter @ts-expert/p1-cli-expense-tracker run start` → 退出码 `0`，可重复多次运行产出 100% 确定性输出，完整展示“冷启动空账本 → 命令执行与边界拦截 → 原子落盘 `tmp/ledger.json` → 重启重读 Zod 放行 → 损坏 JSON 与脏数据双拦截”
  - `pnpm run verify:all` → 全仓库所有 Demo 与 P1 全部通过

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 异步编程与单线程（Asynchronous Programming / Single-Threaded） | 第 3.1 节 | 单线程指 JS 主线同一时刻只做一件事；异步编程指遇到读文件/等待等慢活时先交出去排队，不卡死主线，等结果回来再继续处理 |
| 事件循环、微任务队列与宏任务队列（Event Loop / Microtask Queue / Macrotask Queue） | 第 3.1 节 | JS 引擎持续巡逻调度任务的机制：每次同步调用栈清空后，先全部清完加急的微任务队列，再取一个宏任务队列任务执行 |
| `setTimeout` 与 `queueMicrotask` | 第 3.1 节 | `setTimeout(fn, ms)` 把回调放进延迟后的宏任务队列；`queueMicrotask(fn)` 直接把回调排入本轮加急微任务队列 |
| `Promise` 三态与 `.then()` / `.catch()` | 第 3.2 节 | 代表未来异步结果的“取餐号牌”，仅能从 `pending`（进行中）单向变为 `fulfilled`（成功）或 `rejected`（失败），`.then`/`.catch` 用于登记后续处理 |
| `async` / `await` | 第 3.2 节 | 基于 `Promise` 的现代写法：`async` 让函数自动返回 `Promise`，`await` 暂停当前异步函数等待结果拆箱而不阻塞整个程序 |
| 串行瀑布流与并发控制（`Promise.all` / `Promise.allSettled`） | 第 3.2 节 | 串行是一个做完再做下一个；`Promise.all` 同时发起多个异步任务但一败全败（快速失败）；`Promise.allSettled` 等全部结束并分别报告每项成败 |
| 快速失败（Fail-Fast） | 第 3.2 节 | 多个关联任务中只要有任意一项出错就立刻中止整批等待并返回错误的策略（如 `Promise.all`） |
| 运行时边界与序列化 / 反序列化（Runtime Boundary / `JSON.stringify` / `JSON.parse`） | 第 3.3 节 | 程序与硬盘文件、网络接口、环境变量等不可信外部世界的交界处；对象转 JSON 文本叫序列化，JSON 文本还原成 JS 数据叫反序列化 |
| Zod、Schema 与 `safeParse` / `parse` | 第 3.4 节 | Zod 是 TS 生态主流运行时校验库；Schema 是数据规则蓝图；`safeParse` 返回成功/失败结果对象不抛异常，`parse` 失败时直接抛 `ZodError` |
| 从 Schema 反推静态类型（`z.infer<typeof Schema>`） | 第 3.4 节 | Zod 提供的工具类型，直接从运行时校验蓝图自动推导等价的 TypeScript 静态类型，消除手写两份定义的脱节风险 |
| Node.js 异步文件模块与 `ENOENT`（`node:fs/promises` / `ENOENT`） | 第 6 节 | Node.js 官方基于 `Promise` 的非阻塞文件读写工具箱（`readFile`/`writeFile`/`mkdir`/`rename`）；`ENOENT` 是操作系统表示“目标文件或目录不存在”的标准错误码 |
| 持久化、原子写入与 UTF-8 编码（Persistence / Atomic Write / `utf8`） | 第 6 节 | 持久化指把内存数据存到硬盘以免程序退出丢失；原子写入先写临时文件再整体重命名替换，防止写到一半断电损坏原文件；`utf8` 是通用多语言文本字符编码 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. **图解 1（`flowchart TD`）**：事件循环三层调度全景图——展示“调用栈（同步执行）→ 栈空检查 → 清空全部微任务队列（`Promise.then` / `queueMicrotask` / `await` 后半段）→ 取 1 个宏任务（`setTimeout` / I/O 回调）→ 循环往复”。
  2. **图解 2（`sequenceDiagram`）**：串行 `await` 瀑布流 vs `Promise.all` / `Promise.allSettled` 并发执行时间线对照，直观看懂为什么互不依赖的任务不该排队等。
  3. **图解 3（`flowchart LR`）**：运行时边界防线全景图——展示“外部不可信 JSON 文件 → `readFile`（文本）→ `JSON.parse`（立刻收进 `unknown`）→ `LedgerFileSchema.safeParse()` 安检门 → 合法强类型进入纯函数核心 / 非法转结构化 `StorageError` 拦截”。
- **高频报错 FAQ 预判（≥3 条）**：
  1. 漏写 `await` 导致 `TS2365` / `TS2345`（把 `Promise<number>` 当成 `number` 使用）或在普通函数内误写 `await` 导致 `TS1308`。
  2. 忘记捕获 `Promise` 失败导致 `UnhandledPromiseRejection`（或 `schema.parse()` 未包裹 `try...catch` 直接把进程炸崩）。
  3. 试图用 `JSON.parse(raw) as MyType` 强转却被外部脏数据污染，或疑惑为什么 `catch (error)` 里的 `error` 是 `unknown` 不能直接读 `error.code`（`TS18046`）。
  4. `safeParse` 校验失败时直接读 `parsed.data` 报 `TS2339`（未先用 `if (!parsed.success)` 做可辨识联合收窄）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① 预测一段含同步、`Promise.then`、`async/await` 与 `setTimeout(..., 0)` 代码的精确输出顺序；② 辨析 `Promise.all` 与 `Promise.allSettled` 的适用场景，以及 `parse()` 与 `safeParse()` 的差异。
  - 排错/读代码题（2 题）：① 找出一段存在“串行循环 `await` 浪费时间 + `JSON.parse() as Config` 运行时裸奔 + `catch` 里直接读 `err.code`”代码的 3 处隐患并修复；② 阅读一段 `safeParse()` 返回结果处理代码，解释为何直接访问 `parsed.data` 触发 `TS2339` 并补全收窄分支。
  - 动手拓展题（1 题）：结合 Zod 定义一个带 `z.enum`、正整数约束与 `.trim().min(1)` 的“预算配置 `BudgetConfigSchema`”，用 `z.infer` 派生静态类型，并手写一个返回 `Result<BudgetConfig, string[]>` 的安全解析函数。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 阶段一新手期 + 1.4 清单第 4、5 条）：
  - **绿灯**：把 `ZodError` 的 `issues` 或 `TS2365`/`TS1308` 报错贴给 AI，让 AI 用“取餐号牌/海关开箱”方式解释哪一步漏了 `await` 或哪个字段没通过 Schema；自己写完 Zod Schema 后，让 AI 帮忙构思 3 组刁钻的坏 JSON 测试样本（类型错、缺字段、负数、非法枚举）由自己亲手跑 `safeParse` 验证。
  - **红灯**：严禁采纳 AI 随手写的 `JSON.parse(str) as MyType`（清单第 5 条：运行时边界裸奔）或 `catch (err) { console.log(err); return []; }`（清单第 4 条：静默吞异常掩盖文件损坏事故）。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区 ≥ 3 条（共 4 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L10-D01`、`L10-D02`）与动手改错实验（共 4 组）
- [x] 本文件仅做分析设计，未越权编写正文或源码
