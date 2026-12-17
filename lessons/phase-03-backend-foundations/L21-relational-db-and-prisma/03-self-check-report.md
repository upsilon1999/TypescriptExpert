# Step 3 双视角自检评审报告：`L21` - 关系型数据库心智与 Prisma 实战：建表、关联与迁移

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-03-backend-foundations/L21-relational-db-and-prisma/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `49 / 50`（要求：`>= 43`，且全部单项 `>= 8`） |
| **视角 B 得分（资深企业架构师）** | `49 / 50`（要求：`>= 43`，且全部单项 `>= 8`） |
| **总分** | `98 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲手在终端独立复跑全部验证命令并逐行比对源码与文档，未轻信 Step 2 口头自述。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L21` | `PASS` | 退出码 `0`；`L21-D01` 与 `L21-D02` 的 `typecheck` 和 `start` 均通过，控制台输出与 `02-lesson.md` 及两个 Demo `README.md` 逐字一致 |
| 项目 Schema 校验 | `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate` | `PASS` | 退出码 `0`；输出 `The schema at prisma\schema.prisma is valid` |
| 项目类型检查 | `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` | `PASS` | 退出码 `0`；`tsc --noEmit` 0 报错，正则扫描全量 `demos/L21-*` 与 `projects/p3-bookmark-api-service` 0 处违规 `any`/`@ts-ignore` |
| 项目自动化测试 | `pnpm --filter @ts-expert/p3-bookmark-api-service run test` | `PASS` | 退出码 `0`；`Test Files 3 passed \| 1 skipped (4)`，`Tests 15 passed \| 1 skipped (16)`（PG 集成测试按预期在未设 `RUN_PG_TESTS=1` 时跳过） |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md` 与 `demos/`、`projects/` | `PASS` | Round 2 复核：`02-lesson.md` 第 278 行（`第 43 行`）、第 575 行（`第 90–95 行`）、第 842 行（`第 3–9 行 / 第 4–7 行`）及 `L21-D02/src/index.ts`（118 行）全部 100% 逐字对齐；`P3/README.md` 第 90–93 行已补齐 `$env:DATABASE_URL` |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/增量 | `PASS` | 2 个独立 Demo（源码均 ≤ 120 行）、P3 四表建模/迁移 SQL/仓储实现/单测（含去重验证）/PG 集成测试/环境变量校验全部落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 是否已登记本课新术语 | `PASS` | `docs/glossary.md` 第 316–327 行已完整同步 12 条 L21 术语，且 Round 2 已补齐 `JSONB`、`B-Tree`、`Soft Delete`、`SQL Injection` |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L21`、P3 `db:validate` / `typecheck` / `test` 全部退出码 `0`；`02-lesson.md` 粘贴代码与真实可运行文件逐字一致 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 全量扫描 `demos/L21-*` 与 `projects/p3-bookmark-api-service` 零 `: any`/`as any`/`@ts-ignore`/`@ts-expect-error`；所有 `tsconfig.json` 均继承 `../../tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | Round 2 复核已清零：`02-lesson.md` 第 60 行（`JSONB`）、第 117 行（`软删除 / Soft Delete`）、第 123 行（`SQL 注入 / SQL Injection`）、第 155 行（`B-Tree`）均已在首次出现处补齐通俗人话解释，并同步更新 `docs/glossary.md` 第 317、319、321、327 行 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | `02-lesson.md` 无 `// ...省略`；Round 2 已修复 `projects/p3-bookmark-api-service/README.md` 第 90–93 行及 `02-lesson.md` 第 753–761 行的 `$env:DATABASE_URL` 显式注入说明 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 已配备 `L21-D01` 与 `L21-D02` 两个独立可运行 Demo，均含完整“预期输出”与实测“动手改错实验（Break-It Lab）” |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 多层 `include` 批量 `IN (...)` 查询机制、`onDelete: Cascade` 方向与财务表风险、单 `PrismaClient` 实例与 `$disconnect()`、`deleteById` 精准捕获 `P2025` 并透传未知异常、参数化查询 `$1` 阻断 SQL 注入均严谨正确 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整覆盖第 1–9 节全部 9 大模块（元信息与课前检查、痛点引入、核心概念精讲与 3 张 Mermaid 图、2 个 Demo 演练、底层原理剖析、P3 集成、4 条 FAQ、3 关 5 题带 `<details>` 解析自测题、复盘 + 术语表 + AI 守则 + 下节预告） |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 2 复核已清零：`02-lesson.md` 第 278 行已修正为 `第 43 行`（对应 `L21-D01/prisma/schema.prisma` 第 43 行）；第 454–571 行源码与精简后的 `L21-D02/src/index.ts`（118 行）逐字一致，第 575 行已修正为 `第 90–95 行`；第 842 行题 3 解析行号已修正为 `第 3–9 行 / 第 4–7 行` |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（Round 2：`49 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | **回升依据（9→10）**：Round 2 在第 60 行补齐 `JSONB` 的通俗类比后，全篇 4 组生活类比（社团花名册、书本贴纸、建筑蓝图/施工单、跑腿买菜）过渡丝滑且均带清晰边界提醒，毫无突兀跳跃。 |
| **A2** | 术语友好度与零隐含假设 | `10` | **回升依据（7→10）**：`R1-02` 彻底修复，`02-lesson.md` 第 60、117、123、155 行已补齐 `JSONB`、`软删除`、`SQL 注入`、`B-Tree` 的首次人话解释并同步至 `docs/glossary.md` 第 316–327 行；全文零禁用傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `10` | **回升依据（7→10）**：`R1-01` 与 `R1-03` 彻底修复，全部源码行号指引与真实文件 100% 一致；`P3/README.md` 第 90–93 行与 `02-lesson.md` 第 753–761 行已显式补齐 `$env:DATABASE_URL` 与 `.env` 读取边界提醒。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | **维持 9 分**：D01 编译期 `TS2322` 与 D02 `9→17 次 vs 3 次` 实验真实震撼、4 条 FAQ 切中高频痛点；D01 保留 1 个核心改错实验（符合规范 1~2 个要求，较 `01-analysis.md` 略精简，留 1 分空间）。 |
| **A5** | 图解质量与自测复盘闭环 | `10` | **回升依据（9→10）**：第 842 行题 3 解析已精确修正为“第 3–9 行在 `for` 循环内部（第 4–7 行）”，3 张 Mermaid 图规范清晰，3 关 5 题阶梯练习解析透彻。 |

### 4.2 视角 B：资深企业架构师视角（Round 2：`49 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **回升依据（9→10）**：第 612 行补充了参数化查询 `$1` 占位符与 `WHERE name = '${input}'` 拼接对比阻断 `' OR '1'='1` SQL 注入的机制解释，叠加多层 `include` 3 条批量查询与连接池原理解析，技术严谨无懈可击。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **回升依据（9→10）**：`R1-04` 在 `prisma-bookmark-repository.ts` 第 77–82 行抽离模块级 `BOOKMARK_INCLUDE: BookmarkIncludeConfig` 常量消除三处重复；全仓零 `any`，`env.ts` 跨字段 `.superRefine` + 可辨识联合与最小接口设计优雅规范。 |
| **B3** | Demo 与项目工程可维护性 | `10` | **回升依据（9→10）**：`R1-04` 已将 `demos/L21-D02-n-plus-one-and-include/src/index.ts` 精简至 118 行（≤ 120 行）；P3 实现零修改 `Route`/`Service` 无缝切库，迁移 SQL + 离线单测 + 真库集成测试分层清晰。 |
| **B4** | 企业级工程习惯与边界安全 | `10` | **回升依据（9→10）**：`R1-04` 在 `prisma-bookmark-repository.ts` 第 161 行增加 `Array.from(new Set(input.tags))` 防御性去重并在 `prisma-bookmark-repository.test.ts` 第 110 行新增重复标签输入验证，叠加 `P2025` 精准映射与 `$disconnect()` 释放连接池，达到生产级 Code Review 水准。 |
| **B5** | AI 协作规范融合自然度 | `9` | **维持 9 分**：阶段二 4 项 Prisma Schema + 查询审查 Prompt 模板实用性强，红灯禁令直击生产高危误操作。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**。请 Step 2 逐条修复全部 `Blocker`（`R1-01`、`R1-02`）与 `Major`（`R1-03`）问题，建议一并顺手处理 `Minor` 项，重跑全部校验命令后提交 Round 2 复审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A` | `02-lesson.md` 第 4.1 节第 278 行、第 4.2 节第 581 行（顺带核对第 8 节第 846 行） | 文档行号指引与真实文件错位：① 第 278 行写 `第 42 行 @@id([bookmarkId, tagId])`，实际 `L21-D01/prisma/schema.prisma` 在第 43 行；② 第 581 行写 `第 91–97 行 include`，实际 `L21-D02/src/index.ts` 中 `eagerList` + `include` 在第 96–101 行（偏移 5 行）；③ 第 846 行题 3 解析写“第 3–7 行”，实际 `for` 循环为第 3–9 行、`await` 查询为第 4–7 行 | 逐一核对源码实际行号并更正：第 278 行改为 `第 43 行`；第 581 行改为 `第 96–101 行`（若同步精简了 `L21-D02/src/index.ts` 行数，则以修改后的真实行号为准）；第 846 行更正为 `第 3–9 行的 for 循环内部（第 4–7 行）` |
| `R1-02` | `Blocker` | `视角A` | `02-lesson.md` 第 3.1 节第 60 行、第 3.3 节第 123 行、第 5.1 节第 618 行（及第 117、155 行） | 首次出现但未解释的专业术语闯入：① 第 60 行直接出现 `JSONB`，前序课程与词汇表未覆盖且无解释；② 第 123 行首次出现“SQL 注入”（第 618 行再提），从未给弱基础学员解释什么是 SQL 注入；③ 第 117 行“软删除”与第 155 行“B-Tree”缺少简短人话提示 | ① 在第 60 行 `JSONB` 后补括号人话解释（如“PostgreSQL 专用的二进制 JSON 列类型，可在一列里直接存结构化对象/数组”）；② 在第 123 行“SQL 注入”首次出现处补充一句话人话定义（如“攻击者在用户输入里混入恶意 SQL 片段，通过字符串拼接篡改整条数据库指令的高危安全漏洞”），并在第 618 行顺带点明占位符 `$1` 如何阻断拼接；③ 在第 117 行“软删除”与第 155 行“B-Tree”旁各补半句括号通俗提示；同步完善 `docs/glossary.md` 对应 L21 词条 |
| `R1-03` | `Major` | `视角A` | `projects/p3-bookmark-api-service/README.md` 第 3 节第 85–92 行（及 `02-lesson.md` 第 6 节第 758–765 行） | `P3/README.md` 第 4 步标为“可选”且在其中设置 `$env:DATABASE_URL`，第 5 步直接设置 `$env:STORAGE_DRIVER="prisma"` 并运行 `start`。由于 `tsx src/index.ts` 默认不读取 `.env`，学员若跳过步骤 4 或新开终端执行步骤 5，会直接触发 `DATABASE_URL` 缺失的 Fail-Fast 报错 | 在 `P3/README.md` 第 5 步明确写全 `$env:DATABASE_URL="postgresql://bookmark_dev:bookmark_dev_only@127.0.0.1:5432/bookmark_db?schema=public"` 与 `$env:STORAGE_DRIVER="prisma"`，并加一句注释说明“Prisma CLI 会自动读取 `.env`，但直接通过 `tsx` 启动进程需在当前终端注入环境变量”；在 `02-lesson.md` 第 6 节联调提示框中同步补充该提醒 |
| `R1-04` | `Minor` | `视角A / 视角B` | `demos/L21-D02-n-plus-one-and-include/src/index.ts`、`projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.ts` | ① `L21-D02/src/index.ts` 共 124 行，略超 `pedagogy-and-demo-spec.md` 建议的 120 行上限；② `prisma-bookmark-repository.ts` 三处重复手写相同 `include` 对象且 `create` 未对 `input.tags` 做防御性去重 | ① 可微调精简 `L21-D02/src/index.ts` 至 ≤ 120 行（注意同步更新 `02-lesson.md` 与 `L21-D02/README.md` 的代码块与行号！）；② 将 `BOOKMARK_INCLUDE` 抽为模块常量并在 `create` 中对 `input.tags` 做 `Array.from(new Set(input.tags))` 防御性去重，重跑全部测试确认全绿 |

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `41` | `45` | `86` | 初审完成：命令行与代码实测全绿、架构设计扎实，但触发 `B3`（`JSONB` / `SQL 注入` 首次出现未解释）与 `B8`（`02-lesson.md` 第 278 行、第 581 行行号错位），另有 `P3/README.md` 启动缺少 `DATABASE_URL`（Major `R1-03`），打回 Step 2 整改 |
| `Round 2` | `PASSED` | `0` | `49` | `49` | `98` | 逐条核销 Round 1 全部修改单：**`R1-01` 已修复**（`02-lesson.md` 第 278/575/842 行号与实测文件 100% 对齐）；**`R1-02` 已修复**（`JSONB`/`软删除`/`SQL 注入`/`B-Tree` 首次即人话解释并同步 `glossary.md`）；**`R1-03` 已修复**（`P3/README.md` 第 90–93 行与 `02-lesson.md` 第 753–761 行补齐显式 `$env:DATABASE_URL`）；**`R1-04` 已修复**（`L21-D02/src/index.ts` 精简至 118 行、`BOOKMARK_INCLUDE` 常量抽离与 `Set` 标签去重及单测通过）。独立复跑 `verify:lesson -- L21`、P3 `typecheck`、`test`（15 passed \| 1 skipped）全绿，正式放行交付 |
