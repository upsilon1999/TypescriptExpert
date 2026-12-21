# Step 3 双视角自检评审报告：`L36` - 并发冲突、幂等性设计与实时协同（SSE）

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-05-fullstack-monorepo/L36-concurrency-idempotency-and-sse/` |
| **当前评审轮次** | `Round 1` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `46 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `47 / 50`（要求：`>= 43`） |
| **总分** | `93 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲自运行以下全部检查并逐文件核对源码、行号与输出。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L36` | `PASS` | 退出码 `0`：`L36-D01`（typecheck 0 错 / 3 tests passed / `start` 输出一致）、`L36-D02`（typecheck 0 错 / 3 tests passed / `start` 输出一致） |
| 项目类型与测试 | `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` | `PASS` | 退出码 `0`：架构边界检查通过（3 子包零违规、`shared-contracts` 零 `node:*`）；3 子包 `tsc --noEmit` 0 报错；9 个测试文件共 **39 条 Vitest 用例全绿**（`shared-contracts` 10 + `apps/api` 18 + `apps/web` 11） |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`demos/L36-*`、`projects/p5-teamflow-saas` | `PASS` | `L36-D01` 与 `L36-D02` 预期输出逐字符吻合；`02-lesson.md` 第 4.1/4.2 节引用的代码片段与行号（`D01` 52–54/56–72/57–63/101–108/104–106，`D02` 20/69–98/76–79/77/84–92）及 `P5` 指纹 `17e04a0e35300c5a` 均与真实源码一致（仅 `D02` 引用“第 17–26 行”时代码块包含第 16 行注释，属 Minor） |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/增量 | `PASS` | 2 个独立 Demo、4 组改错实验、14 项 `P5` 文件增量、2 张 Mermaid 时序图、4 条 FAQ、5 道阶梯自测题及阶段三 AI 规范 100% 落地无缩水 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（第 477–486 行） | `PASS` | `01-analysis.md` 规划的 10 个新术语已全部登记至 `docs/glossary.md` 且与 `02-lesson.md` 第 9 节速查表一致 |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L36` 与 `verify:p5` 退出码均为 `0`；`02-lesson.md` 第 8 节题 5 示例代码所引用的导出符号与方法签名经核对均真实存在于 `shared-contracts`/`apps/api`/`apps/web` |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 逐文件检查 `demos/L36-D01`、`demos/L36-D02` 及 `projects/p5-teamflow-saas` 本课全部新增/修改文件，零 `: any`、零 `as any`、零 `@ts-ignore`；两个 Demo `tsconfig.json` 均直接继承 `../../tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 10 个新术语（`Idempotency-Key`、Payload Fingerprint、Lost Update、`ETag`/`If-Match`、SSE、`Last-Event-ID`、Heartbeat、Ring Buffer、Exponential Backoff、Long Polling/WebSocket）均在 `02-lesson.md` 首次出现处给出人话解释并同步入 `docs/glossary.md`；文中扩展提及的 `Canonical JSON`、`Redis Streams`、`BroadcastChannel`、`curl -N` 均附带当场说明 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | `02-lesson.md` 无 `// ...省略` 跳步代码，所有运行命令、文件路径、改错行号及还原步骤完整明确，无禁用傲慢措辞 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `demos/L36-D01-idempotency-and-optimistic-lock`（141 行）与 `demos/L36-D02-sse-realtime-and-reconnect`（141 行）均零外部依赖，且各配备预期输出与 2 组带真实 Vitest 报错关键词的 Break-It Lab |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 正确区分幂等与乐观锁职责；`IdempotencyStore` 具备租户+方法+路径+键四元作用域、规范化 SHA-256 载荷指纹、在途 `409`、TTL 过期、异常 `release` 与 5xx 不缓存；`TaskCatalogService` 先做成员资格/RBAC/隐蔽式 `404` 校验再做乐观锁 `409` 校验，杜绝跨租户版本探测；`TaskSseBroker` 在实时推流与 `Last-Event-ID` 补发两条路径均严格按服务端可信 `workspaceSlug` 隔离 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 第 1–9 节（目标与课前检查、痛点引入、概念精讲、最小化 Demo、底层原理、P5 实战集成、4 条 FAQ、5 道带答案自测题、复盘/术语/AI 规范与下节预告）全部齐全 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | 两个 Demo 的 `start` 实测输出与 `02-lesson.md`（第 178–186、269–274 行）及各自 `README.md` 逐字符一致；`P5` 乐观锁代码片段（第 354–368 行）与 `task-catalog.service.ts`（第 150–164 行）完全一致；测试数量（9 文件 39 用例）与指纹 `17e04a0e35300c5a` 实测一致 |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`46 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | **亮点**：`02-lesson.md` 第 2 节用 3 起真实线上事故自然引出主题；第 3.2 节“点外卖取餐凭证号”与第 3.3 节“同一人寄两封信 vs 两人改旧图纸”类比精准且均有类比边界提醒。<br>**扣分（-1）**：第 3.4 节切入 SSE 选型时未把 `01-analysis.md` 中“火车站单向广播大屏 vs 双向对讲机”的直观类比带入正文，直接进入协议对比表，对纯新手略显偏正式。 |
| **A2** | 术语友好度与零隐含假设 | `9` | **亮点**：全文零傲慢措辞，10 个新术语均以独立引用块当场人话解释并同步 `docs/glossary.md`（第 477–486 行）。<br>**扣分（-1）**：第 5 节第 323 行提及“HTTP/2（多路复用）”时仅括号点到为止，未用半句大白话说明“一条 TCP 连接上可并行传输多条互不阻塞的数据流”。 |
| **A3** | 步骤完整度与操作防呆 | `9` | **亮点**：课前检查、Demo 校验、改错实验（含 `void ifMatch;` 防未用变量编译报错提示）与 `verify:p5` 验收命令均清晰可照抄。<br>**扣分（-1）**：`02-lesson.md` 第 278 行写“打开 `src/index.ts` 第 17–26 行”，但下方代码块实际从第 16 行注释开始；第 6 节仅贴出乐观锁片段，未附带 `IdempotencyStore` 或 `runIdempotent` 的关键几行导读。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **亮点**：4 组 Break-It Lab 精准命中“漏指纹校验”“关乐观锁”“漏 `\n\n` 粘包”“删租户过滤跨公司泄密”四大高频深坑，报错关键词经实测真实可复现；第 7 节 4 条 FAQ 覆盖 UUID 误复用 `422`、`If-Match` 过期 `409`、`curl -N`/Nginx 缓冲卡死、HTTP/1.1 六连接耗尽，全部给出根因与分步修复法。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点**：第 3.3 节与第 3.4 节配备 2 张清晰的 Mermaid 时序图，第 3.4 节含 4 种实时方案对比表，第 8 节 5 道阶梯练习覆盖辨析、AI 代码排错与全链路动手题。<br>**扣分（-1）**：第 8 节题 5 题干要求“写出一段自动化测试代码”，参考实现（第 505–574 行）使用了 `console.log` 与注释而非 Vitest `it`/`expect` 断言写法。 |

### 4.2 视角 B：资深企业架构师视角（`47 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **亮点**：准确厘清幂等与乐观锁的叠加使用场景（第 96 行）；第 5 节深入剖析 PostgreSQL 联合唯一索引 / Redis `SET NX EX`、Canonical JSON 键序无关哈希、5xx 不缓存、Nginx `X-Accel-Buffering: no`、HTTP/1.1 6 连接上限与 Redis Streams 多实例演进路径，无任何原理偏差。 |
| **B2** | TypeScript 类型系统规范性 | `9` | **亮点**：全套代码零 `any`，大量使用可辨识联合类型（`CreateResult`、`UpdateResult`、`IdempotencyBeginResult`、`SdkResult`）、编译期穷尽错误目录 `ERROR_I18N_CATALOG` 与 Zod 边界校验（`realtime-contract.ts` 第 71 行）。<br>**扣分（-1）**：`apps/api/src/concurrency/concurrency-and-sse.test.ts` 第 103、166、209 行使用 `(res.body as { code: string }).code` 断言错误体，改为 `ProblemDetailsSchema.parse(res.body).code` 更符合零类型断言示范。 |
| **B3** | Demo 与项目工程可维护性 | `9` | **亮点**：两个 Demo 均控制在 141 行且零外部依赖；`P5` 严格维持单向 DAG（`shared-contracts` 零 `node:*` 污染），OpenAPI 3.1 向后兼容演进 0 条 Breaking Change，SDK 指纹同步更新，39 条测试结构清晰。<br>**扣分（-1）**：`apps/web/src/sdk/generated-api-types.ts` 已同步包含 `/api/v1/events/tasks` 的新指纹，但未在注释中说明为何 `TeamflowApiPaths` 仅收录 JSON REST 端点而将 SSE 交由 `TaskBoardRealtimeSync` 消费。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | **亮点**：`teamflow-http-router.ts` 第 195–210 行正确校验 `If-Match` 与 `expectedVersion` 一致性，并将合并后的 `effectiveBody` 纳入幂等载荷指纹；第 311–318 行在异常路径 `release` 在途锁；`task-catalog.service.ts` 先验权与隐蔽式 `404` 再做乐观锁校验，避免跨租户版本侧信道。<br>**扣分（-1）**：`apps/api/src/concurrency/idempotency-store.ts` 仅在读取同键时惰性删除过期条目，缺少内存上限或周期清理钩子（虽已在注释中说明生产应换 PostgreSQL/Redis，作为教学参考仍可提一笔）。 |
| **B5** | AI 协作规范融合自然度 | `10` | **亮点**：`02-lesson.md` 第 9 节给出贴合 Phase 3 企业实战期的并发与实时前置 Spec Review Prompt 及两条精准禁令；`projects/p5-teamflow-saas/AGENTS.md` 第 5 节（第 38–44 行）同步沉淀 4 条可审计的并发幂等与 SSE 安全红线。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`PASSED`**（0 条 Blocker、0 条 Major、总分 93/100），以下均为不阻塞交付的 `Minor` 润色建议，可在后续整体校订时顺手优化。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Minor` | `视角A` | `02-lesson.md` 第 3.4 节（第 103 行） | 缺少 `01-analysis.md` 规划的“火车站单向广播大屏 vs 双向对讲机”生活类比，直接进入对比表 | 可在表格前补充 2 句广播大屏 vs 对讲机类比，进一步降低协议选型坡度 |
| `R1-02` | `Minor` | `视角A` | `02-lesson.md` 第 4.2 节（第 278 行）与第 8 节题 5（第 505–574 行） | 第 278 行标注“第 17–26 行”但代码块含第 16 行注释；题 5 要求写自动化测试但参考答案用了 `console.log` | 将行号注记微调为“第 16–26 行”，并将题 5 示例最后一行改为 `expect(...)` 断言 |
| `R1-03` | `Minor` | `视角B` | `projects/p5-teamflow-saas/apps/api/src/concurrency/concurrency-and-sse.test.ts`（第 103/166/209 行） | 测试中对 `body` 使用了 `as { code: string }` 类型断言 | 改用 `ProblemDetailsSchema.parse(res.body).code` 实现零断言测试示范 |
| `R1-04` | `Minor` | `视角B` | `projects/p5-teamflow-saas/apps/web/src/sdk/generated-api-types.ts`（第 1–20 行） | 文件同步了含 SSE 端点的新 OpenAPI 指纹，但未注释说明 `TeamflowApiPaths` 为何仅包含 JSON 端点 | 在顶部注释补充一行说明 `GET /api/v1/events/tasks` 为 `text/event-stream` 流式端点，由 `TaskBoardRealtimeSync` 消费 |

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `PASSED` | `0` | `46` | `47` | `93` | 初审通过：`verify:lesson -- L36` 与 `verify:p5`（39/39 测试）全绿，0 条 Blocker、0 条 Major，双视角均衡达标；记录 4 条非阻塞 Minor 优化建议。 |
