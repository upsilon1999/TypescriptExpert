# Step 3 双视角自检评审报告：`L29` - 性能加速与异步解耦：Redis 缓存策略与 BullMQ 任务队列

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-04-enterprise-nestjs/L29-redis-cache-and-bullmq-queues/` |
| **当前评审轮次** | `Round 2`（Round 1 已完成整改闭环） |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `46 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `46 / 50`（要求：`>= 43`） |
| **总分** | `92 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲手运行以下全部验证命令，并逐文件对照源码、README、课文与词汇表。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L29` | `PASS` | 退出码 `0`：`L29-D01`（typecheck / 3 tests / start）与 `L29-D02`（typecheck / 3 tests / start）全部通过，控制台输出与 `README.md`/`02-lesson.md` 一致 |
| 项目类型检查 | `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck` | `PASS` | 退出码 `0`（`tsc --noEmit` 零报错） |
| 项目自动化测试 | `pnpm --filter @ts-expert/p4-order-workflow-backend run test` | `PASS` | 退出码 `0`：`5` 个测试文件、`23` 条测试全部通过（含 `cache-and-queue.test.ts` 3 条） |
| `any` / 放宽配置扫描 | `Select-String` 扫描 `demos/L29-*`、`src/cache/*`、`src/queue/*`、`src/cache-and-queue.test.ts` | `PASS` | `0` 处命中 `:\s*any` / `as any` / `@ts-ignore` / `@ts-nocheck` |
| 禁用傲慢句式扫描 | `Select-String` 扫描 `02-lesson.md` | `PASS` | `0` 处命中“显然/很简单/不言而喻/读者自行/很容易/众所周知” |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`demos/*/README.md` 与真实源码 | `FAIL` | 见 `R1-01`（`L29-D02/README.md` 行号写偏；`02-lesson.md` 清单漏写 Controller 异步化改动） |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo / 改错实验 / 项目增量 | `PASS`（有微偏） | 两个 Demo 及核心增量均落地；但 `01-analysis.md` 第 132 行方法签名与实装差 `requestId` 参数，且 `CACHE_TTL_MS`/`ORDER_TIMEOUT_MS` 未接入业务代码（见 `R1-03`） |
| 词汇表同步检查 | 核对 `docs/glossary.md` 第 398–409 行 | `PASS`（有漏项） | `01-analysis.md` 规划的 12 个核心术语均已登记；但正文中未解释的 `Binlog`、`NX`/`PX`、`ZSET`/`score` 需当场人话解释或补充（见 `R1-02`） |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L29`、`p4 typecheck`、`p4 test` 全部退出码 `0` |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 正则扫描 0 命中 |
| **B3** | 未解释的专业术语闯入 | `TRIGGERED` | `02-lesson.md` 第 52 行 `Binlog`、第 76 行 `Redis SET key value NX PX` 参数、第 243 行 `Sorted Set / ZSET` 的 `score` 未当场用人话解释；第 114 行 `At-Least-Once` 未解释产生原因（如 ACK 前断网重投）；`L29-D02` 输出中的 `SMTP`/`Webhook` 未顺带一句白话（见 `R1-02`） |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 整体操作步骤清晰可复现，无 `// ...省略`（`orders.controller.ts` 改动描述合并过粗已计入 `A3` 与 `R1-01`） |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `L29-D01` 与 `L29-D02` 均包含独立 `README.md`、真实预期输出与 Break-It Lab（正文实验引导深度不足计入 `A4`） |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | Cache-Aside、三大灾难、Singleflight、锁外入队、RBAC 保护 `/api/jobs/dlq` 与 BOLA 后置校验均正确；但存在配置未生效与 Singleflight/`del` 竞态边界隐患（计入 `B1`/`B4` 与 `R1-03`） |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 第 1–9 节齐全，涵盖目标/检查、痛点、精讲、Demo、原理、项目集成、FAQ、自测题、复盘/术语/AI 守则 |
| **B8** | 文档内容与真实代码/输出脱节 | `TRIGGERED` | ① `demos/L29-D02-bullmq-retry-and-dlq/README.md` 第 79 行写“打开 `src/index.ts` 第 88 行附近”，实际 `if (status !== "PENDING_APPROVAL")` 位于 **`src/index.ts` 第 93 行**（第 88 行仅为注释）；② `01-analysis.md` 第 132 行写 `cancelExpiredOrder(orderId, reason)`，实际 `orders.service.ts` 第 210–214 行为 3 参数 `(orderId, reason, requestId)`（见 `R1-01`） |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`41 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | **亮点**：`02-lesson.md` 3.1 教室白板值日表、3.2 书店展台、3.3 快餐取餐号类比生动且均附类比边界提醒。**扣分**：5.1 节从 `setTimeout` 直接跳到 Redis `Sorted Set / ZSET` 与 `score`，过渡略快（-1） |
| **A2** | 术语友好度与零隐含假设 | `7` | **亮点**：全文零禁用傲慢句式，已登记 12 个核心术语。**扣分**：第 52 行 `Binlog`、第 76 行 `NX PX`、第 243 行 `ZSET`/`score` 未在首次出现处人话解释（-2）；第 114 行 `At-Least-Once` 未说明重投根因（ACK 前断网），Demo 2 的 `SMTP`/`Webhook` 未附一句话白话（-1） |
| **A3** | 步骤完整度与操作防呆 | `8` | **亮点**：两套 Demo 的运行命令、预期输出、改错步骤均可直接复现。**扣分**：`02-lesson.md` 第 271 行将 `orders.service.ts` 与 `orders.controller.ts` 合并一行，未说明控制器方法改为 `async`（-1）；`L29-D02/README.md` 第 79 行行号偏离真实位置 5 行（-1） |
| **A4** | 改错实验与 FAQ 实用性 | `8` | **亮点**：4 个 FAQ（脏缓存、Fail-Fast `REDIS_URL`、延迟任务误取消、DLQ 排查）直击新手高频故障。**扣分**：`02-lesson.md` 4.1 仅演示注释 `cache.del(key)`，未引导学员关注实验 2/3 中的开关对照；4.2 未在正文提示幂等守卫改错实验（-2） |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点**：`flowchart LR` 与 `sequenceDiagram` 直观清晰，5 道阶梯题带 `<details>` 解析与代码。**扣分**：题 5 `replayDeadLetter` 参考示例未提醒真实生产中需防止重复点击导致并发重放同一任务（-1） |

### 4.2 视角 B：资深企业架构师视角（`41 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `9` | **亮点**：准确阐释了 BOLA 校验必须后置（`orders.service.ts` 189–202 行）、锁外入队防止长事务/脏通知、CAS + 状态检查幂等防误取消。**扣分**：未指出 Singleflight 并发回源期间若发生 `del(key)`，旧回源结果仍可能回填缓存造成短暂脏值（-1） |
| **B2** | TypeScript 类型系统规范性 | `8` | **亮点**：严格零 `any`；`WorkflowJobMap` 映射联合与 `CACHE_STORE`/`JOB_QUEUE` Symbol Token 设计优雅；`env.ts` `superRefine` 强校验到位。**扣分**：`in-memory-job-queue.ts` 第 36/54 行与 `in-memory-cache.store.ts` 第 52/60/78 行存在内部 `as` 类型断言，建议在注释中明确类型桥接边界并尽量收敛（-2） |
| **B3** | Demo 与项目工程可维护性 | `8` | **亮点**：Demo 零外部依赖且确定性高；P4 通过 `OnModuleInit` 注册超时处理器避免 `OrdersModule`/`QueueModule` 循环依赖。**扣分**：`src/config/env.ts` 新增并测试的 `CACHE_TTL_MS` 与 `ORDER_TIMEOUT_MS` 未在 `OrdersService` 或 `OrderWorkflowJobsService` 中读取，形成死配置（-2） |
| **B4** | 企业级工程习惯与边界安全 | `7` | **扣分**：① `env.ts` 的 `CACHE_TTL_MS`/`ORDER_TIMEOUT_MS` 配置与实际代码脱节（-1）；② `InMemoryCacheStore` 未说明穿透随机键对内存容量的威胁（生产需 Redis `maxmemory` LRU 淘汰）（-1）；③ `Singleflight` + `del()` 存在旧回源覆盖回填竞态隐患，至少需在架构说明/注释中显式标出（-1） |
| **B5** | AI 协作规范融合自然度 | `9` | **亮点**：`02-lesson.md` 第 432–435 行给出 4 条可执行审查 Prompt 与明确禁区。**扣分**：可再补一句提醒用 AI 核查“新增环境变量是否真正被业务代码消费”（-1） |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**，Step 2 必须逐条修复全部 `Blocker` 与 `Major` 问题（建议顺手修复 `Minor`）并重跑校验后提审 Round 2。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A / B8` | `demos/L29-D02-bullmq-retry-and-dlq/README.md` 第 79 行；`01-analysis.md` 第 132 行；`02-lesson.md` 第 271 行 | ① `L29-D02/README.md` 写“第 88 行附近”，实际 `if (status !== "PENDING_APPROVAL")` 在 `src/index.ts` **第 93 行**；② `01-analysis.md` 写 `cancelExpiredOrder(orderId, reason)` 与实装 3 参数 `(orderId, reason, requestId)` 不一致；③ `02-lesson.md` 第 271 行合并描述 `orders.service.ts` & `orders.controller.ts`，未交代控制器方法异步化 | 修正 `L29-D02/README.md` 第 79 行为精确行号 `第 93 行`；同步修正 `01-analysis.md` 第 132 行为 `cancelExpiredOrder(orderId, reason, requestId)`；在 `02-lesson.md` 改动文件清单中将 `orders.controller.ts` 拆出单独一行并说明方法改为 `async` |
| `R1-02` | `Blocker` | `视角A / B3` | `02-lesson.md` 第 52、76、114、243 行及 Demo 2 处 | `Binlog`、`Redis SET key value NX PX` 参数、`Sorted Set / ZSET` 的 `score` 未当场用人话解释；`At-Least-Once` 未解释重投成因（ACK 前断网/重启）；`SMTP`/`Webhook` 未顺带一句白话 | 在 `02-lesson.md` 首次出现处补齐简短人话括号/提示框解释：`Binlog`（数据库修改流水日志）、`NX`（仅键不存在时写入）与 `PX`（毫秒级过期）、`At-Least-Once`（Worker 确认 ACK 前若崩溃/断网会重投）、`ZSET` 的 `score`（按到期时间戳排序的分数）、`SMTP`（发邮件协议）与 `Webhook`（回调通知接口） |
| `R1-03` | `Major` | `视角B / B3, B4` | `projects/p4-order-workflow-backend/src/config/env.ts`、`src/orders/orders.service.ts`、`src/queue/order-workflow-jobs.service.ts` | `env.ts` 新增并校验了 `CACHE_TTL_MS` 与 `ORDER_TIMEOUT_MS`，但业务代码硬编码了 `30_000` 和 `30 * 60_000`，导致配置成为死配置 | 要么在 `OrdersService` / `OrderWorkflowJobsService` 中通过 `parseEnv()`（或可选配置默认读 `DEFAULT_CACHE_TTL_MS` / `DEFAULT_ORDER_TIMEOUT_MS` 常量并在模块配置说明）真正消费这两个字段，并在 `02-lesson.md` 明确说明默认值的单一真相源 |
| `R1-04` | `Major` | `视角B / B1, B4` | `projects/p4-order-workflow-backend/src/cache/in-memory-cache.store.ts` 与 `02-lesson.md` 第 5 节 | ① `Singleflight` 并发回源期间若发生 `del(key)`，旧回源结果仍会写回缓存造成短暂脏值；② 未说明内存/Redis 在海量穿透随机键下需要 `maxmemory` LRU 淘汰机制 | 在 `in-memory-cache.store.ts` 中可通过版本世代计数器（`generation` / `version` Map）或至少在源码注释与 `02-lesson.md` 第 5 节显式阐明 `del` 与回源竞态边界以及 Redis `maxmemory` LRU 淘汰策略；若加 `generation` 检查并补 1 条对应说明更佳 |
| `R1-05` | `Major` | `视角A / A4` | `02-lesson.md` 第 4.1 与 4.2 节 | 正文仅演示了 `L29-D01` 漏删缓存和 `L29-D02` 改 `attempts: 1`，未在正文中呼应关闭空值缓存/Singleflight 对照与去掉幂等守卫的风险实验 | 在 `02-lesson.md` 4.1 第 3 步末尾补齐 2 行“延伸观察”（说明实验 2/3 已内置关闭开关对照）；在 4.2 第 2 步末尾补齐 2 行提示（对应 `src/index.ts` 第 93 行去掉状态守卫会导致 `ord_202` 误取消） |
| `R1-06` | `Minor` | `视角B / B2, B5` | `in-memory-job-queue.ts` 第 36/54 行；`02-lesson.md` 第 434 行 | 内部 `as` 类型断言缺少边界注释；AI 审查提示可顺手检查新增环境变量是否被消费 | 在 `in-memory-job-queue.ts` 注释说明泛型 Map 存取时的类型桥接原因；在 `02-lesson.md` 434 行 AI Prompt 中补充“核查新增配置项是否真正接入业务代码” |

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `41` | `41` | `82` | 初审发现 `B3`（`Binlog`/`NX PX`/`ZSET score` 等未解释）与 `B8`（`D02/README.md` 行号偏 5 行、方法签名不一致），以及死配置 `CACHE_TTL_MS`/`ORDER_TIMEOUT_MS`、`Singleflight`+`del` 竞态说明缺失，打回 Step 2 整改 |
| `Round 2` | `PASSED` | `0` | `46` | `46` | `92` | 独立复跑全部 3 条校验命令退出码 `0`（D01/D02 各 3 tests，P4 5 files/23 tests 全绿）。逐项核销：① **`R1-01` 已修复**：`L29-D02/README.md` 行号已修正为第 93 行，`01-analysis.md` 签名已补全 `requestId`，`02-lesson.md` 已拆出 `orders.controller.ts`；② **`R1-02` 已修复**：`Binlog`/`NX`/`PX`/`LRU`/`At-Least-Once`/`SMTP`/`Webhook`/`ZSET`/`score` 均已在正文当场人话解释；③ **`R1-03` 已修复**：`OrdersService` 与 `OrderWorkflowJobsService` 已通过 `parseEnv()` 消费 `CACHE_TTL_MS` 与 `ORDER_TIMEOUT_MS`；④ **`R1-04` 已修复**：`InMemoryCacheStore` 新增 `versions` 单调版本号防 `del` 竞态回填旧快照（且 `finally` 精准判引用清理 `inFlight`），`cache-and-queue.test.ts` 新增第 5 段测试通过；⑤ **`R1-05` 已修复**：`02-lesson.md` 已补充延伸观察与第 93 行幂等守卫实验；⑥ **`R1-06` 已修复**：`in-memory-job-queue.ts` 已补泛型边界注释，AI Prompt 已增第 ⑤ 条（注：`02-lesson.md` 第 439 行引导语“4 项”与第 440 行“5 条”轻微字面偏差，记为非阻塞 Minor 供后续润色） |
