# Step 3 双视角自检评审报告：`L30` - 数据库进阶：原生 SQL 执行计划、索引设计原则与 Prisma vs Drizzle 深度对比

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-04-enterprise-nestjs/L30-sql-explain-indexes-and-prisma-vs-drizzle/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；Round 1 触发的 `B3`、`B6`、`B8` 已全部核销清零） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `47 / 50`（要求：`>= 43`） |
| **总分** | `95 / 100`（要求：`>= 88`，且全部单项 `>= 8`，本轮最低单项 `9` 分） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 评审官已亲自重跑全部验证命令并逐文件核对修改后的真实源码与文档。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L30` | `PASS` | 退出码 `0`；`L30-D01`（`typecheck` + 3 条测试 + `start`）与 `L30-D02`（`typecheck` + 3 条测试 + `start`）全绿，零违规 `any` |
| 项目 Schema / 类型 / 测试 | `$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/order_workflow"; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate; typecheck; test` | `PASS` | 退出码 `0`；`prisma validate` 通过、`tsc --noEmit` 通过、6 个测试文件共 `28` 条 Vitest 用例全绿 |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`README.md` 与 `demos/`、`projects/` | `PASS` | `L30-D01/README.md`（第 83/97 行）与 `02-lesson.md`（第 325/326 行）均精确对齐 `src/index.ts` 第 57/65 行；`L30-D01/src/index.ts` 完整 84 行源码、`L30-D02/src/index.ts` 第 36–66 行与 `order-query-sql.ts` 第 68–102 行均零跳行一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo / 改错实验 / P4 增量 | `PASS` | 2 个独立 Demo、P4 全部 8 个文件增量、3 条 FAQ、5 道自测题与 AI 协作规范全部落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 是否已登记本课新术语 | `PASS` | `docs/glossary.md` 第 411–422 行已登记全部 12 条 L30 核心术语（含 Round 2 新增的“部分索引 Partial Index”） |

---

## 3. 一票否决红线审查（Blocker Checklist — Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | Round 2 复跑 `verify:lesson -- L30` 与 P4 `db:validate` / `typecheck` / `test` 全部退出码 `0` |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `L30-D01`、`L30-D02` 与 `P4` 全部继承 `tsconfig.base.json`，零违规 `any`/`@ts-ignore` |
| **B3** | 未解释的专业术语闯入 | `PASS` | Round 1 发现的 `VACUUM`（第 86 行）、`driverAdapters`（第 161 行）、`Serverless / Edge`（第 161 行）、`TypedSQL`（第 163 行）、`CTE`（第 163 行）及新增的`部分索引（Partial Index）`（第 485 行）均已在首次出现处补充通俗人话解释 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 无 `// ...省略` 伪代码，命令、路径与代码片段均连贯完整 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `L30-D01`（2 个改错实验）与 `L30-D02`（1 个改错实验）均独立可运行、输出确定、附带单元测试 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | `02-lesson.md` 第 3.3 节（第 100–131 行）已改为纯等值前缀 `status = 'PENDING_APPROVAL' AND requester_id = 'emp-001'` 命中 `idx_orders_status_requester_created_desc`（0 `Sort`、24 页），与第 3.2 节 B-Tree 原理完全自洽；第 6 节（第 485–486 行）精准阐明金额范围条件下的 `Sort` 权衡与 PostgreSQL 部分索引方案 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整包含全部 9 大防呆模块 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 1 发现的 4 处行号错位与片段跳行问题已 100% 修正并经逐行核对 |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | 痛点引入自然，5 组生活化类比均附带类比边界提醒；Round 2 修正第 3.3 节后与第 3.2 节原理 100% 自洽，第 6 节第 485 行还主动回扣第 3.2 节强化记忆。 |
| **A2** | 术语友好度与零隐含假设 | `9` | 12 条核心术语已同步入 `docs/glossary.md`（第 411–422 行），Round 1 指出的 5 处英文缩写/术语均已补充当场人话解释，无傲慢句式；微瑕（-1）：第 9 节新增术语速查表未同步补充“部分索引”条目（正文与全局词汇表均已有）。 |
| **A3** | 步骤完整度与操作防呆 | `10` | `L30-D01/README.md` 与 `02-lesson.md` 改错实验行号统一精确到第 57/65 行，第 228–315 行补全了完整的 84 行源码，第 383–417 行与第 489–526 行零跳行对齐真实代码，弱基础学员照做 100% 可复现。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | Demo 1 的 2 个改错实验与 Demo 2 的 `TS2339` 改错实验精准直击痛点且行号/报错关键词完全真实；3 条 FAQ 覆盖了“建了索引仍全表扫”“`DATABASE_URL` 缺失”“SQL 注入”；保留 -1 因 Demo 2 相比 Step 1 规划保持了 1 个改错实验（已满足规范底线）。 |
| **A5** | 图解质量与自测复盘闭环 | `10` | 第 3.2 节（已统一为 `PENDING_APPROVAL`）与第 3.4 节两张 Mermaid 图清晰合规；5 道阶梯自测题含完整 `<details>` 详解与可运行参考代码；复盘心智清单精炼。 |

### 4.2 视角 B：资深企业架构师视角（`47 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | B-Tree 8KB 页高计算、最左前缀与范围列有序性断裂、PostgreSQL 可见性映射、`OFFSET` 扫描退化、Prisma vs Drizzle 客观对比均无懈可击；Round 2 新增的 PostgreSQL 部分索引（`WHERE status = 'PENDING_APPROVAL' AND total_cents <= 1000000`）消解金额范围 + 排序 `Sort` 的方案达到资深后端水准。 |
| **B2** | TypeScript 类型系统规范性 | `9` | 严格模式全绿零 `any`，Zod `.superRefine` 跨字段校验、Base64URL 游标严格 Schema 校验与 `ColumnRef` 编译期防拼错设计严谨；保留 -1 因 `L30-D02/src/query-builders.ts` 第 8–14 行仍用 `as ColumnRef<...>`（无安全隐患，后续可改为工厂函数）。 |
| **B3** | Demo 与项目工程可维护性 | `9` | 2 个 Demo 零外部依赖且确定性极强，P4 分层清晰、静态路由 `approval-queue` 置于 `:id` 前防冲突；Round 2 已在 `orders.repository.ts` 第 162–163 行清晰说明内存 Map 与真库 `idx_orders_created_desc` 的对应关系；保留 -1 因 `mini-query-engine.ts` 306 行略长。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | 100% `$1..$n` 参数化防 SQL 注入、BOLA 归属强制下推并记 `DENIED` 审计、SoD 排除自审、ABAC 金额分层下推、`LIMIT (limit + 1)` 探测下一页均符合生产级安全与性能规范。 |
| **B5** | AI 协作规范融合自然度 | `10` | 第 780–784 行精准贴合 Phase 4 成长期（Stage 2）规范，绿灯 Prompt 明确要求 AI 识别范围查询与是否触发 `Sort` 并对比复合索引/部分索引写放大代价，红灯纪律直击 SQL 注入与盲加单列索引两大高频事故。 |

---

## 5. 问题清单与打回修改单（历史留档：Round `1`）

> 以下为 Round 1 提出的全部问题单（均已在 Round 2 核销完毕，保留作为历史审计记录）。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（Round 1） | Round 2 整改核验状态 |
| :--- | :---: | :---: | :--- | :--- | :---: |
| `R1-01` | `Blocker (B6)` | `视角B` | `02-lesson.md` 第 3.3 节（原第 100–132 行）、第 6 节（原第 459–471 行） | 原第 3.3 节对范围查询 `total_cents <= 1000000` 命中 `(status, total_cents, created_at DESC)` 声称无 `Sort`、读 24 页，与第 3.2 节 B-Tree 范围列右侧无序原理自相矛盾。 | **已修复**（第 100–131 行改为纯等值前缀命中 `idx_orders_status_requester_created_desc`；第 485–486 行补充金额范围 `Sort` 权衡与部分索引方案） |
| `R1-02` | `Blocker (B3)` | `视角A` | `02-lesson.md` 第 3.2 节（第 86 行）、第 3.4 节（第 161–163 行） | 首次出现 `VACUUM`、`driverAdapters`、`Serverless / Edge`、`TypedSQL`、`CTE` 未给当场人话解释。 | **已修复**（全部在首次出现处补充通俗括号解释，并将部分索引同步至 `docs/glossary.md` 第 422 行） |
| `R1-03` | `Blocker (B8)` | `视角A` | `demos/L30-D01-.../README.md` 第 83、97 行；`02-lesson.md` 第 228–501 行 | Demo 1 改错实验行号错位（59/58/67 vs 实际 57/65）；第 228 行漏贴末尾 14 行；第 369/472 行静默跳行。 | **已修复**（行号统一修正为 57/65；补全 84 行完整源码；第 383–417 行与第 489–526 行零跳行对齐） |
| `R1-04` | `Minor` | `视角A` | `02-lesson.md` 第 3.2 节 Mermaid 图（第 75 行） | 节点文案 `status='PENDING'` 与全文 `PENDING_APPROVAL` 不一致。 | **已修复**（第 75 行已改为 `status='PENDING_APPROVAL'`） |
| `R1-05` | `Minor` | `视角B` | `projects/p4-order-workflow-backend/src/orders/orders.repository.ts` 第 162–177 行 | 无筛选无游标时返回 `SEQ_SCAN` 与 `idx_orders_created_desc` 缺少说明。 | **已修复**（第 162–163 行补充清晰注释；第 781 行 AI Prompt 同步增强） |

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `3` | `40` | `41` | `81` | 初审触发 `B3`（5 处未解释术语）、`B6`（第 3.3 节范围列索引免 `Sort` 与 B-Tree 原理自相矛盾）、`B8`（Demo 1 改错实验行号三处不一致及代码片段静默跳行/截断）；开具修改单 `R1-01` ~ `R1-05` 回流 Step 2。 |
| `Round 2` | `PASSED` | `0` | `48` | `47` | `95` | 逐条核销 `R1-01` ~ `R1-05` 全部已彻底修复；重跑 `verify:lesson -- L30` 及 P4 `db:validate` / `typecheck` / `test`（6 套 28 条）退出码全 `0`；Blocker 清零，双视角及全部 10 项子维度均高分达标，准予通过交付！ |
