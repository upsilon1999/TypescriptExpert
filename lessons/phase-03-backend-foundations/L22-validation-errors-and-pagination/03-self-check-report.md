# Step 3 双视角自检评审报告：`L22` - 请求校验、统一错误模型与 RESTful 分页检索

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-03-backend-foundations/L22-validation-errors-and-pagination/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（Round 1 触发的 `B8` 已清零，要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `49 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`） |
| **总分** | `97 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已独立运行全部校验命令并逐文件核对源码、README、课文与词汇表。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L22` | `PASS` | 退出码 `0`；`L22-D01`（5 组实验）与 `L22-D02`（4 组实验）均通过 `typecheck`、`start` 与零违规 `any` 扫描 |
| 项目类型与测试 | `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` 与 `test` | `PASS` | 退出码均为 `0`；Vitest 实测 `5 passed \| 1 skipped (6)`，`21 passed \| 1 skipped (22)`（PG 真库测试按约定默认跳过） |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`L22-D01/README.md`、`L22-D02/README.md` 与真实源码 | `PASS` | Round 2 复核确认 Round 1 发现的 4 处行号/行数偏差已全部对齐真实源码，粘贴代码块、行号指引与实测输出完全一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo、改错实验、P3 增量、图解、FAQ、自测题与 AI 规范 | `PASS` | 4 条盲区、2 个 Demo（4 组改错实验）、P3 全部规划文件、2 张 Mermaid 图、4 条 FAQ、5 道阶梯题与 AI 审查清单全部落地无缩水 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 是否已登记本课新术语 | `PASS` | `docs/glossary.md` 第 328–336 行已同步登记本课全部 9 组核心新术语（仅 FAQ Q1 中首次出现的 `z.NEVER` 未解释，见 `R1-02`） |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `pnpm run verify:lesson -- L22`、P3 `typecheck` 与 `test` 全部退出码 `0`；正文粘贴的 4 段核心代码与真实文件逐字一致 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `L22-D01`、`L22-D02` 及 P3 全部新增/修改文件均为 `0` 违规 `any`、`0` `@ts-ignore`，且 `tsconfig.json` 均继承根目录 `tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 9 组核心新术语均在首次出现处给出人话解释并同步至 `docs/glossary.md` 第 328–336 行（FAQ Q1 的 Zod API 符号 `z.NEVER` 未加简短解释，记入 `A2` 扣分与 `R1-02` 整改） |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 全文无 `// ...省略`，课前检查、Demo 演练、改错实验与 P3 验收命令步骤完整 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 具备 `L22-D01`（实验 1A/1B）与 `L22-D02`（实验 2A/2B）两个零外部依赖独立 Demo，均含预期输出与真实报错关键词 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | RFC 7807、未知 `500` 服务端记日志+对外脱敏、出参 DTO 裁剪、`(createdAt, id)` 复合游标、`take: limit + 1`、`base64url` 非加密边界及防 `javascript:` URL 校验均技术准确 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 第 1–9 节 9 大必备防呆模块（目标/课前检查、痛点引入、概念精讲+图解、独立 Demo+改错实验、底层原理、项目集成、FAQ、阶梯自测题、复盘+术语+AI 提示）全部齐全 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 2 逐行核验 `R1-01` 已彻底清零：`02-lesson.md` 第 230–231 行已对齐第 33 行与第 38–79 行；`L22-D01/README.md` 第 5 行已对齐 126 行；`L22-D02/README.md` 第 49 行与第 57 行已对齐第 75–123 行与第 48–53 行 |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（Round 2：`49 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | Round 1 得分 9；Round 2 已在 `02-lesson.md` 第 381 行补充 $O(\log N + \text{limit})$ 对数级定位大白话说明（“千万行数据最多只需约二十几次比较”），认知坡度平缓无断层。 |
| **A2** | 术语友好度与零隐含假设 | `10` | Round 1 得分 8；Round 2 已在 FAQ Q1（第 523 行）补充 `z.NEVER` 的一句话人话解释，并在第 8 节题 1 答案（第 556 行）为 `URI` 补充中文全称注释；9 组核心新术语均同步至 `docs/glossary.md`，零傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `10` | Round 1 得分 8；Round 2 已彻底修复 `R1-01` 全部 4 处行号/行数脱节（含 `L22-D02/README.md` 第 57 行补齐闭合花括号第 53 行），零基础照做 100% 无歧义复现。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | 4 组改错实验精准命中高危误区且报错关键词真实准确；4 条 FAQ 全部切中新手联调痛点。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | 2 张 Mermaid 图清晰直观，5 道阶梯自测题解析详实，FAQ Q1 已补齐 `bookmark-schemas.ts` 第 73–100 行指引（保留 1 分余量：第 6 节正文未展开粘贴 `strictPositiveIntQuerySchema` 片段，学员需按指引跳转源码查看）。 |

### 4.2 视角 B：资深企业架构师视角（Round 2：`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | Round 1 得分 9；Round 2 已在 `projects/p3-bookmark-api-service/src/errors/problem-details.ts` 第 61–68 行将 `isFastifyError` 收紧为校验 `error.code.startsWith("FST_")`，避免误吞非 Fastify 异常；底层原理全部严谨准确。 |
| **B2** | TypeScript 类型系统规范性 | `10` | Round 1 得分 8；Round 2 已在 `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.test.ts` 第 98–103 行移除 `page.pageInfo.nextCursor!` 非空断言，改为显式类型收窄守卫，全仓零 `any`、零 `!`。 |
| **B3** | Demo 与项目工程可维护性 | `9` | 两个独立 Demo 零外部依赖、职责单一；P3 三层分层与双仓储契约清晰（保留 1 分余量：`L22-D01` 第 52 行 `problem.type` 为下划线风格，P3 `problem-details.ts` 第 74 行连字符风格，不影响运行与教学）。 |
| **B4** | 企业级工程习惯与边界安全 | `10` | Round 1 得分 8；Round 2 已在 `prisma-bookmark-repository.test.ts` 第 187–191 行补充 `updateById` 非 `P2025` 数据库异常向上透传断言，全链路测试覆盖无盲区。 |
| **B5** | AI 协作规范融合自然度 | `9` | Round 2 已在 `02-lesson.md` 第 699 行补充第 5 条单测断言与零 `!` 复核项；仅第 694 行引导句仍写“以下 4 条”（实际已扩为 5 条），记作 Minor 润色备忘。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**，Step 2 必须逐条修复所有 `Blocker` 与 `Major` 问题（并建议顺手处理 `Minor` 项），重跑验证命令后重新提审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A / 视角B` | ① `02-lesson.md` 第 4.1 节第 230–231 行；<br>② `demos/L22-D01-error-mapper-and-rfc7807/README.md` 第 5 行；<br>③ `demos/L22-D02-cursor-vs-offset-pagination/README.md` 第 49 行、第 57 行 | 触发 `B8` 文档与真实代码脱节：① `02-lesson.md` 写 `publicUserSchema` 在第 31 行、`mapErrorToProblem` 在第 36–79 行（实际为第 33 行、第 38–79 行）；② `L22-D01/README.md` 写“在 120 行内演示”（实际 126 行）；③ `L22-D02/README.md` 第 49 行写“第 75–119 行”（实际至第 123 行），第 57 行改错实验写“第 `48–52` 行”漏掉了闭合花括号所在第 53 行，按字面替换会导致语法错误 | 全部对齐真实源码行号与行数：① `02-lesson.md` 第 230 行改为 `第 33 行`，第 231 行改为 `第 38–79 行`；② `L22-D01/README.md` 第 5 行改为“在 126 行内演示”；③ `L22-D02/README.md` 第 49 行改为 `第 75–123 行`，第 57 行改为 `第 48–53 行` |
| `R1-02` | `Major` | `视角A` | `02-lesson.md` 第 7 节 FAQ Q1（第 523 行）与第 8 节题 1 答案（第 556 行） | FAQ Q1 直接出现前序课程未解释的 `return z.NEVER`，弱基础学员看不懂为什么不是 `return undefined`；题 1 答案出现未注释缩写 `URI` | ① 在 FAQ Q1 第 523 行用括号补充一句话人话解释（如“`z.NEVER` 是 Zod 专用的中止返回值，配合 `ctx.addIssue` 告诉 Zod 校验已失败并立即停下，避免触发重复报错”），并注明可对照 `projects/p3-bookmark-api-service/src/schemas/bookmark-schemas.ts` 第 73–100 行查看完整写法；② 在题 1 答案第 556 行将 `URI` 注为 `URI（统一资源标识符/错误类型链接）` |
| `R1-03` | `Major` | `视角B` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.test.ts` 第 137–182 行 | `updateById` 测试标题宣称验证“其他异常向上透传”，但测试体仅验证了正常更新与 `P2025` 返回 `null`，漏掉了非 `P2025` 数据库异常向上透传的断言 | 在该测试用例末尾补充 `update.mockRejectedValueOnce(new Error("Connection lost"))` 及 `await expect(repo.updateById("bm_error", { title: "x" })).rejects.toThrow("Connection lost")` 断言，并重跑 `pnpm --filter @ts-expert/p3-bookmark-api-service run test` 确认全绿 |
| `R1-04` | `Major` | `视角B` | `projects/p3-bookmark-api-service/src/repositories/prisma-bookmark-repository.test.ts` 第 98–102 行 | 第 99 行使用了非空断言 `page.pageInfo.nextCursor!`，违背本教程严禁非空断言 `!` 的严格类型收窄规范 | 改为显式收窄：`const nextCursor = page.pageInfo.nextCursor; expect(nextCursor).not.toBeNull(); if (nextCursor === null) throw new Error("expected non-null nextCursor"); expect(decodeBookmarkCursor(nextCursor)).toEqual(...)` |
| `R1-05` | `Minor` | `视角A / 视角B` | ① `projects/p3-bookmark-api-service/src/errors/problem-details.ts` 第 61–63 行；<br>② `02-lesson.md` 第 5.1 节第 381 行 | ① `isFastifyError` 仅检查 `typeof error.code === "string"`，范围偏宽；② `02-lesson.md` 第 381 行的 $O(\log N + \text{limit})$ 可补一句大白话量级说明 | ① 将 `isFastifyError` 收紧为 `error instanceof Error && "code" in error && typeof error.code === "string" && error.code.startsWith("FST_")`；② 在 `02-lesson.md` 第 381 行补充“（对数级定位：1,000 万行数据最多只需约二十几次比较）” |

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `1` | `44` | `43` | `87` | 实测命令全绿、内容与架构基础扎实，但触发 `B8`（4 处 Demo 行号/行数脱节），且存在 `z.NEVER` 未解释、`updateById` 异常透传漏测、测试中残留非空断言 `!` 等问题，打回 Step 2 整改（见 `R1-01`–`R1-05`） |
| `Round 2` | `PASSED` | `0` | `49` | `48` | `97` | 独立复跑 `verify:lesson -- L22`、P3 `typecheck` 与 `test`（21 passed）全绿；核销 `R1-01` 已修复（4 处行号/行数全部对齐）、`R1-02` 已修复（补齐 `z.NEVER` 与 `URI` 解释）、`R1-03` 已修复（补齐 `updateById` 异常透传断言）、`R1-04` 已修复（移除 `!` 改为显式收窄）、`R1-05` 已修复（收紧 `isFastifyError` 并补充 $\log N$ 量级说明）；Minor 备忘：`02-lesson.md` 第 694 行“以下 4 条”已扩充为 5 条，后续可顺手润色 |
