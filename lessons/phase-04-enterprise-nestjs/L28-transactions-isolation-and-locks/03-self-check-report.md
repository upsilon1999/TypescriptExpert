# Step 3 双视角自检评审报告：`L28` - 数据一致性与高并发核心：数据库事务、隔离级别与防超卖锁机制

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-04-enterprise-nestjs/L28-transactions-isolation-and-locks/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；R1 触发的 `B3`、`B8` 已全部核销清零） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`，且全部单项 `>= 8`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`，且全部单项 `>= 8`） |
| **总分** | `96 / 100`（要求：`>= 88`，且 0 Blocker、全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲自在本地终端重跑全部校验命令并逐文件核对源码与文档。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L28` | `PASS` | 退出码 `0`；`L28-D01`（`typecheck` 0 错、`test` 3/3 passed、`start` 输出完整）与 `L28-D02`（`typecheck` 0 错、`test` 3/3 passed、`start` 输出完整，乐观锁冲突重试 `85` 次）全绿 |
| 项目 Schema 校验 | `$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/order_workflow"; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate` | `PASS` | 退出码 `0`；`The schema at prisma\schema.prisma is valid` |
| 项目类型与测试 | `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck` + `test` | `PASS` | 退出码 `0`；`tsc --noEmit` 零报错；4 个测试文件共 `19 passed`（其中 `src/concurrency-transaction.test.ts` 6/6 passed） |
| 零 `any` 安全扫描 | 扫描 `projects/p4-order-workflow-backend/src/**/*.ts` 与两个 Demo | `PASS` | 0 处违规 `: any`、`as any`、`@ts-ignore`、`@ts-expect-error` |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`README.md` 与 `demos/`、`projects/` | `PASS` | R2 复核确认：D01（`34–70`/`39–40`/`43–47`/`58–69`/`90–93`/`120`）与 D02（`20–41`/`23–40`/`25`/`27–34`/`66–72`/`66–68`/`115`）全部代码块、行号指针与终端预期输出 100% 精准一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/P4 增量 | `PASS` | 2 个 Demo、4 组改错实验、P4 库存/乐观锁增量与 6 条集成测试全部落实无缩水 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 第 388–396 行 | `PASS` | R2 复核确认：9 条 L28 词条已完整覆盖 `MVCC`、`TOCTOU` 与 `活锁（Livelock）` 中英文与人话解释 |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L28`、`db:validate`、P4 `typecheck` 与 19 条 `test` 均亲测退出码 `0`；正文示例清晰可验证（仅题 5 参考代码有未使用参数，记为 Minor `R1-04`） |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 两个 Demo 的 `tsconfig.json` 均继承 `../../tsconfig.base.json`，全量扫描无任何违规 `any` 或 `@ts-ignore` |
| **B3** | 未解释的专业术语闯入 | `PASS` | R2 复核确认：`MVCC`（第 86 行）、`TOCTOU`（第 91 行）、`活锁`（第 133 行）与 `退避重试`（第 429 行）均已在首次出现处给出人话解释，且同步更新 `docs/glossary.md` 第 390–393 行（`R1-01`/`R1-05` 核销） |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 课前检查、Demo 演练、改错实验步骤与 P4 验收命令均完整，无 `// ...省略` 导致无法复现的问题 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 具备 `L28-D01` 与 `L28-D02` 两个独立 Demo，共 4 组动手改错实验，且每组均有实测异常输出与还原步骤 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | ACID、隔离级别、并发锁选型与 P4 事务回滚机制无原则性技术错误，无明文/SQL 拼接/吞错/越权漏洞 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整包含 1–9 大模块（学习目标与前置检查、痛点引入、核心概念、Demo 演练、底层原理、P4 集成、4 条 FAQ、5 道带 `<details>` 折叠详解的自测题、复盘/术语/AI 提示/下节预告） |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | R2 复核确认：`02-lesson.md` 与两份 Demo `README.md` 中的全部行号、代码片段及预期输出均与真实 `src/index.ts` 100% 精准一致（`R1-02` 核销） |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`48 / 50`，R2 复审）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | **亮点**：第 2 节“5 台显示器 20 人同毫秒下单变成 `-15`”痛点代入感强；“密封提交袋”“厨师等学徒查冰柜”“Git 冲突 vs 试衣间锁门”及 R2 新增“窄走廊迎面闪躲（活锁）”类比贴切且均有边界提醒（第 56、108、133、136 行）。**扣分（-1）**：第 3.3 节隔离级别表格仍偏密集。 |
| **A2** | 术语友好度与零隐含假设 | `10` | **R2 核销回升（7 → 10）**：全文 0 处禁用傲慢句式；`MVCC`（第 86 行）、`TOCTOU`（第 91 行）、`活锁`（第 133 行）与 `退避重试`（第 429 行）全部在首次出现处给出清晰人话解释，且已同步更新至 `docs/glossary.md` 第 390–393 行。 |
| **A3** | 步骤完整度与操作防呆 | `10` | **R2 核销回升（8 → 10）**：命令完整且标明 PowerShell `$env:DATABASE_URL` 用法，Demo 离线确定性通过；R2 逐行复核确认 `02-lesson.md` 与两份 Demo `README.md` 所有源码行号与真实文件 100% 对齐。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **亮点**：4 组改错实验精准命中“错用外部句柄”“降级隔离级别”“拆掉 CAS 复现丢失更新”“零重试高冲突误杀”四大痛点，改错行号与预期输出均 100% 真实准确；4 条 FAQ 覆盖真实生产报错（`P2028`、`40P01`、假乐观锁）。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点**：配齐合法的 `sequenceDiagram`（第 95–106 行）与 `flowchart LR`（第 118–127 行）；5 道自测题梯度清晰且解析透彻；R2 已在题 5 参考实现（第 586–608 行）补齐 `ORDER_CANCEL_DENIED`/`ORDER_CANCELLED` 审计调用。 |

### 4.2 视角 B：资深企业架构师视角（`48 / 50`，R2 复审）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `9` | **亮点**：对 ACID、Node.js `await` 交错窗口、PostgreSQL MVCC、乐观锁与悲观锁/单条 SQL 条件更新的底层区别剖析准确到位。**扣分（-1）**：第 86 行 `REPEATABLE READ` 幻读表述仍略保守（PG 快照隔离下无幻读，仅可能出现写偏斜），但不构成技术错误。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **R2 核销回升（9 → 10）**：全量代码严格模式零 `any`；Zod Schema 全员 `.strict()` 防批量赋值；`PrismaOrderTxClient` 最小契约接口设计优雅；R2 已消除题 5 参考代码未使用参数 `requestId` 隐患。 |
| **B3** | Demo 与项目工程可维护性 | `10` | **R2 核销回升（9 → 10）**：P4 仓储接口与 `Symbol` Token 隔离清晰；Controller 正确将静态路由 `inventory` 声明在 `:id` 之前；6 条并发与事务集成测试覆盖面扎实；R2 已将 `L28-D01/src/index.ts` 精简至 135 行、`L28-D02/src/index.ts` 精简至 121 行（核心代码均 ≤111 行）。 |
| **B4** | 企业级工程习惯与边界安全 | `10` | **R2 核销回升（9 → 10）**：R2 在 `prisma-order-transaction.ts`（第 43–51 行）新增 `normalizeItemsForLocking()` 合并重复 SKU 并与 `orders.service.ts`（第 48 行）、`inventory.repository.ts` 全项目统一采用确定性码点序排序，并在 `concurrency-transaction.test.ts` 第 278–283 行补齐单测验证。 |
| **B5** | AI 协作规范融合自然度 | `9` | **亮点**：第 9 节 4 条并发/事务审查 Prompt 高度贴合成长期“练审查”定位，实操性强。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**。Step 2 必须 100% 修复全部 `Blocker` 问题（并建议一并顺手优化 `Minor` 问题）后重新提审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A` | `02-lesson.md` 第 86 行（`MVCC`）、第 133/473 行（`活锁`）、第 611/630 行（`TOCTOU`）；`docs/glossary.md` 第 392–393 行 | 触发红线 **B3**：`TOCTOU`、`MVCC`（首次出现处）、`活锁` 均属于前序课程与词汇表未解释的专业术语/缩写，新手读到时会一头雾水 | 1. 在第 3.4 节首次讲“先查后改”时当场解释 `TOCTOU`（Time-of-Check to Time-of-Use，检查时与使用时的时间差漏洞），并同步补充到 `docs/glossary.md` L28 竞态条件词条中；<br>2. 在第 3.3 节表格第 86 行首次出现 `MVCC` 处加简短括号解释（如“多版本并发控制，详见第 5.1 节”），并顺手把幻读表述修正得更严谨；<br>3. 在第 3.5 节表格第 133 行首次出现“活锁”处加括号人话解释（如“活锁：大家持续撞车重试、看似忙碌却谁也推进不了”），并同步补充到 `docs/glossary.md` L28 乐观锁词条中 |
| `R1-02` | `Blocker` | `视角A` | `02-lesson.md` 第 175、221–223 行（对应 `L28-D01/src/index.ts`）；第 288、319–320 行（对应 `L28-D02/src/index.ts`） | 触发红线 **B8**：正文共 6 处源码行号指针与真实文件偏移 1–2 行（例如 `50–51` 指向函数签名与注释而非 `52–53` 的 `snapshot`/`staging`，`27` 指向空行），新手按行号对照源码会直接看偏 | 逐行核对两份 `src/index.ts` 的最终行号，将 `02-lesson.md` 中所有行号引用（含第 175、221–223、288、319–320 行以及改错实验行号）全部修正至与真实文件 100% 一致 |
| `R1-03` | `Minor` | `视角B` | `projects/p4-order-workflow-backend/src/orders/prisma-order-transaction.ts` 第 46 行、第 96 行 | 未合并重复 SKU（若直接传入重复 SKU 会对同一行重复 `FOR UPDATE` 与多次更新），且使用受环境影响的 `localeCompare`（与 `inventory.repository.ts` 默认码点序 `.sort()` 不一致） | 抽取或内联 `mergeAndSortOrderItems` 合并重复 SKU，并统一采用确定性码点序比较（`a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0`），重跑 P4 `typecheck` 与 `test` 验证全绿 |
| `R1-04` | `Minor` | `视角B` | `02-lesson.md` 第 561–601 行（题 5 参考实现）；`demos/L28-D01/src/index.ts`（157 行）与 `L28-D02/src/index.ts`（162 行） | ① 题 5 参考实现声明了 `requestId: string` 参数但函数体未使用（在严格 `noUnusedParameters` 下报 `TS6133`），且未呼应思路第 1 条“记审计”；② 两个 Demo 源码略高于 120 行建议上限 | ① 在题 5 参考代码中补齐 `this.auditService.record({ requestId, ... })` 调用（或移除未用参数并说明审计接入点）；② 如需精简 Demo 代码行，修改后务必重跑 `verify:lesson -- L28` 并同步校准 `02-lesson.md` 与 `README.md` 中的全部行号 |
| `R1-05` | `Minor` | `视角A` | `02-lesson.md` 第 441 行（FAQ Q3） | “退避重试”未做通俗解释，弱基础学员可能不理解“退避”含义 | 补充简短括号解释：如“退避重试（每次失败后随机多等几毫秒再试，避免再次同时撞车）” |

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `43` | `45` | `88` | 初审发现 2 条 Blocker（`R1-01`：`TOCTOU`/`MVCC`/`活锁` 未在首次出现处解释；`R1-02`：6 处 Demo 源码行号引用偏移）及 3 条 Minor（`R1-03`~`R1-05`），打回 Step 2 精准整改 |
| `Round 2` | `PASSED` | `0` | `48` | `48` | `96` | 独立复测全部命令退出码 `0`，逐条核销 R1 全部 5 项问题：`R1-01` 已修复（`02-lesson.md` 第 86/91/133 行及 `glossary.md` 390–393 行补全 `MVCC`/`TOCTOU`/`活锁`）；`R1-02` 已修复（D01/D02 正文与 README 所有行号 100% 精准对齐）；`R1-03` 已修复（`prisma-order-transaction.ts` 与 `orders.service.ts` 统一重复 SKU 合并与确定性码点序并增单测）；`R1-04` 已修复（题 5 补齐审计调用、D01/D02 精简至 135/121 行）；`R1-05` 已修复（第 429 行补充“退避重试”括号解释）。满足全部通过门槛，正式准予交付！ |
