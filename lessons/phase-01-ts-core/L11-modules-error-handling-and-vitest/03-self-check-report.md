# Step 3 双视角自检评审报告：`L11` - 模块化、错误处理与 Vitest 单元测试实战（P1 验收）

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-01-ts-core/L11-modules-error-handling-and-vitest/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`） |
| **总分** | `96 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 评审官已于 Round 2 亲手重跑以下全部命令并逐文件核对磁盘源码与文档内容。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L11` | `PASS` | 退出码 `0`；`L11-D01`（typecheck + start）与 `L11-D02`（typecheck + **8 条** Vitest 单测 + start）全部通过，零违规 `any` |
| 项目类型与测试 | `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` & `run test` | `PASS` | 退出码均为 `0`；5 套测试文件、**29 条**用例全绿（`collection.test.ts` 7 + `report-generator.test.ts` 4 + `expense-ledger.test.ts` 6 + `ledger-storage.test.ts` 5 + `cli.test.ts` 7，耗时 963ms） |
| 全仓回归校验 | `pnpm run verify:all` | `PASS` | 退出码 `0`；23 个待校验包（22 个 Demo + P1）全部通过，未破坏任何前序课程 Demo 或项目 |
| 文档与源码一致性 | 逐行复核 `02-lesson.md`、`L11-D02/README.md`、`p1/README.md` 与磁盘全部源码 | `PASS` | Round 1 检出的 10+ 处总行数、截取行号区间、讲解指代行号与测试条数已 100% 修正吻合 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo、改错实验、P1 增量与图解 | `PASS` | 2 个 Demo、4 组 Break-It Lab、3 张 Mermaid 图（含 3.1 节循环依赖反例对照）、P1 4 个新模块与 5 套 29 条边界测试全部 100% 落地无缩水 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 第 180–194 行与 `01-analysis.md` 第 7 节 | `PASS` | 15 组 L11 新增核心术语全部同步入表 |

---

## 3. 一票否决红线审查（Blocker Checklist · Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | Round 2 实测 `verify:lesson -- L11`、`p1` `typecheck`/`test`（29/29）与全仓 `verify:all`（23 包）退出码均为 `0`，无伪代码 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `L11-D01`、`L11-D02`、`p1-cli-expense-tracker` 均严格继承 `../../tsconfig.base.json`，0 处违规 `any`/`as any`/`@ts-ignore`；`arg-parser.ts` 零 `as` 断言 |
| **B3** | 未解释的专业术语闯入 | `PASS` | 15 组核心新术语均在首次出现处当场解释并同步至 `docs/glossary.md`；Round 1 提及的 `E2E`（第 142 行）、`toBeDefined()`（第 153 行）、`Babel`（第 724 行）均已补齐一句话人话解释 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 2 个 Demo 全部源码完整无省略；第 6 节补齐了 `src/cli/runner.ts`（第 26–39 行 `CliIo` 与第 380–443 行 `runCli`）核心片段拆解、`extractFlags` 计数循环步进白话讲解（第 906 行）以及 `--file tmp/manual-cli.json` 实际落盘路径与清理命令（第 1095–1102 行） |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 提供 `L11-D01` 与 `L11-D02` 共 2 个职责单一 Demo 及 4 组真实 Break-It Lab，报错关键词与最新行号（含 `date-utils.ts` 第 68 行）均核实一致 |
| **B6** | 严重技术错误或安全反例当正解 | `PASS` | 底层原理表述严谨，无安全反模式；Round 1 检出的 `date-utils.ts` 空白比较漏洞与 `arg-parser.ts` `--file` 空白路径透传问题均已彻底修复并获单测守护 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整具备 9 大自学模块（元信息与课前检查、痛点引入、概念精讲、Demo 与改错实验、底层原理、实战集成、4 条 FAQ、5 道带折叠详解自测题、复盘术语与 AI 守则） |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | 逐文件核验全部行数与行号：`date-utils.ts`（69 行 / 第 18、28–32、50–52、59、62、68 行）、`date-utils.test.ts`（104 行 / 8 条 / 第 13、67、97–102 行）、`cli-error.ts`（20 行）、`index.ts`（30 行）、`arg-parser.ts`（515 行 / 第 1–78 行 / 第 48–75、74 行）、`runner.ts`（443 行 / 第 26–39、380–443、386 行）、`ledger-storage.test.ts`（164 行 / 第 1–61 行 / 第 55、60 行）及 P1 5 套 29 条测试总数全部 100% 吻合（`R1-01` 已核销） |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | **回升实证（9 → 10）**：四步认知阶梯完整，4 组核心类比贴切且全带“类比边界提醒”；Round 2 在 `02-lesson.md` 第 911–1005 行补齐了 `src/cli/runner.ts` 中 `CliIo` 接口与 `runCli` 主流程拆解，彻底打通了第 735 行“依赖参数注入”抽象概念到真实落盘代码的认知桥接。 |
| **A2** | 术语友好度与零隐含假设 | `9` | **回升实证（8 → 9）**：15 组核心术语全部入表且全文零禁用傲慢句式；Round 2 补齐了 `E2E`（第 142 行）、`toBeDefined()`（第 153 行）、`Babel`（第 724 行）一句话解释，并在第 906 行用清晰白话拆解了 `extractFlags` 计数 `for` 循环、`continue`、`.startsWith("--")` 与第 74 行二次 `index += 1` 成对消费选项值的机制。<br/>**微扣（-1）**：第 722 行“不可枚举的 `cause` 属性”仅靠半句上下文带过，未单独拆词，但不影响主线理解。 |
| **A3** | 步骤完整度与操作防呆 | `10` | **回升实证（7 → 10）**：Round 1 的 `R1-01`（10+ 处行号/行数漂移）与 `R1-04`（缺 `runner.ts` 片段拆解）全部彻底修复，核验所有文件路径、代码片段、行号、命令与输出 100% 严丝合缝；第 1095–1102 行额外标明了 `--file tmp/manual-cli.json` 实际落盘在 `projects/p1-cli-expense-tracker/tmp/manual-cli.json` 并附清理命令，操作防呆非常扎实。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **回升实证（9 → 10）**：4 组 Break-It Lab 切中 ESM 红线、`cause` 断链、日期临界等号与 `toBe` 引用相等核心痛点，报错关键词与最新行号均实测同步；4 条 FAQ 针对性强且附明确一步步修复法；临时体验文件清理指引完整。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **回升实证（8 → 9）**：第 3.1 节 Mermaid（第 64–87 行）已补齐 `subgraph BAD` 2 节点循环依赖反例对照子图，与 `subgraph GOOD` 单向分层拓扑形成直观对比；自测题 5（第 1288 行）已将预算警戒函数落点修正为 P1 记账引擎或独立练习测试文件。<br/>**微扣（-1）**：第 3.1 节正例图包含 8 条跨层箭头，在窄屏下略偏紧凑，但表达准确清晰。 |

### 4.2 视角 B：资深企业架构师视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **回升实证（9 → 10）**：第 5 节对 ESM 静态分析、原型链 `instanceof` 查找、ES2022 `Error.cause` 及 Vitest 复用 Vite 转译管线的原理解释准确深刻；Round 2 补齐 `cli.test.ts` 后，正文第 1081 行技术陈述与实际测试覆盖 100% 吻合。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **回升实证（9 → 10）**：严格模式零 `any`、零危险 `as`；`arg-parser.ts` 复用 Zod Schema 实现单一真相源；`AppError`/`CliFatalError`/`parseOptionalFilter` 严守 `exactOptionalPropertyTypes`；`formatCliParseError`/`runCli` 用 `assertNever` 保穷尽；Round 2 合并了 `arg-parser.ts` 第 261–264 行的冗余空数组判断，类型收窄简练干净。 |
| **B3** | Demo 与项目工程可维护性 | `10` | **回升实证（8 → 10）**：2 个 Demo 单一职责、P1 分层拓扑 100% 单向无环 DAG；Round 2 在 `cli.test.ts` 第 26–51 行补齐了 `CliFatalError` 单元测试，第 60–246 行覆盖全部 8 个业务子命令与 5 种 `CliParseError`（含 `UNKNOWN_OPTION` 与空白 `--file`），并在 `date-utils.test.ts` 补齐非法日期与空白归一化边界用例，全部 37 条测试（Demo 8 + P1 29）零永真断言。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | **回升实证（7 → 9）**：Round 2 彻底修复了两处边界漏洞——① `date-utils.ts` 第 50–68 行统一先 `.trim()` 归一化再解析与比较，消灭带空格日期字典序误判与反转校验绕过；② `arg-parser.ts` 第 91–111 行新增 `getOptionalFileFlag` 拦截空白 `--file`，并对 `parseOptionalFilter`（第 201–221 行）和 `summary` 的可选 `--kind`（第 373 行）统一 `.trim()`。<br/>**微扣（-1）**：`help`/`demo` 子命令后误传多余未知参数时仍静默忽略，属轻量教学 CLI 可接受的极小边角。 |
| **B5** | AI 协作规范融合自然度 | `9` | **回升实证（8 → 9）**：第 9 节 AI 守则（第 1403–1413 行）升级为“红灯反向验证 + 异常链（吞错/`cause`）审计 + 文件测试沙盒隔离审计”三项硬审计，把《AI 辅助开发规范》1.4 第 10 条永真测试防线与本课错误处理、测试隔离两大工程主题无缝结合。<br/>**微扣（-1）**：保持 9 分严谨标尺，无功能性缺陷。 |

---

## 5. 问题清单与打回修改单

### 5.1 Round 1 历史问题清单（完整保留，逐条核销）

> 以下为 Round 1（裁决 `REJECTED`，82/100）出具的全部问题清单及 Round 2 复审核销结果：

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | Round 1 问题描述 | Round 2 核销状态与实证 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | **`Blocker`** (`B8`) | `视角A + 视角B` | `02-lesson.md` 第 503–504、508、605、718、728、754、790、794、797、883、888、952、957 行（Round 1 行号） | 10+ 处总行数、截取行号区间、代码讲解指代行号及测试宣称与磁盘真实文件脱节 | **`已修复`** — 逐文件核验：`date-utils.ts`（69 行 / 第 18、28–32、50–52、59、62、68 行）、`date-utils.test.ts`（104 行 / 8 条 / 第 13、67、97–102 行）、`cli-error.ts`（20 行）、`index.ts`（30 行）、`arg-parser.ts`（515 行 / 第 1–78 行 / 第 48–75、74 行）、`runner.ts`（443 行 / 第 26–39、380–443、386 行）、`ledger-storage.test.ts`（164 行 / 第 1–61 行 / 第 55、60 行）与 P1 5 套 29 条用例全部 100% 吻合 |
| `R1-02` | **`Major`** | `视角B` (`B4`) | `demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.ts` 第 45–63 行 & `src/date-utils.test.ts` | `isWithinDateRange` 使用未 `.trim()` 的原始参数做字典序比较，导致带首尾空格日期误判或绕过反转校验；单测漏测非法日期与空白边界 | **`已修复`** — `date-utils.ts` 第 50–68 行统一 `normalizedTarget`/`normalizedStart`/`normalizedEnd` 归一化后校验与比较；`date-utils.test.ts` 第 71–79、100–102 行补齐带空白日期、带空白反转及 `"2026-02-30"` 抛 `RangeError` 断言（8 条全绿）；Break-It Lab 1 同步更新至第 68 行 |
| `R1-03` | **`Major`** | `视角B` (`B4` + `B3`) | `projects/p1-cli-expense-tracker/src/cli/arg-parser.ts`、`src/cli/cli.test.ts` | `--file` 缺空白校验、可选枚举未 `.trim()`、空数组判断冗余；`cli.test.ts` 漏测 `summary`/`totals`/`group`、`UNKNOWN_OPTION` 与 `CliFatalError` | **`已修复`** — `arg-parser.ts` 第 91–111 行新增 `getOptionalFileFlag` 并接入全部 8 个子命令，第 201–221 & 373 行统一 `.trim()`，第 261–264 行合并冗余判断；`cli.test.ts` 第 26–51 行新增 `CliFatalError` 单元测试，第 60–246 行全覆盖 8 个子命令与 5 种错误码（含空白 `--file` 与 `UNKNOWN_OPTION`），P1 29 条全绿 |
| `R1-04` | **`Major`** | `视角A` (`A3` + `A1` + `A2`) | `02-lesson.md` 第 6 节 | 缺少 `src/cli/runner.ts`（`CliIo` 注入与 `runCli`）核心片段拆解；`extractFlags` 计数 `for` 循环及末尾 `index += 1` 缺少白话讲解 | **`已修复`** — `02-lesson.md` 第 911–1005 行新增“第 4 步”完整拆解 `runner.ts` 第 26–39 行 `CliIo` 契约与第 380–443 行 `runCli` 主流程；第 906 行补齐计数循环、`continue`、`.startsWith("--")` 与第 74 行 `index += 1` 成对消费选项值的白话解释 |
| `R1-05` | **`Minor`** | `视角A` + `视角B` | `02-lesson.md` 多处 | `E2E`/`toBeDefined()`/`Babel` 缺一句话解释；3.1 节 Mermaid 缺循环依赖反例对照；临时文件路径未标明及缺清理命令；题 5 落点略错位；AI 守则可补吞错/隔离审计 | **`已修复`** — 已全部逐项落地（第 64–87、142、153、724、1095–1102、1288、1410 行均已复核确认） |

### 5.2 Round 2 新增问题清单

- **Blocker**：`0` 条
- **Major**：`0` 条
- **Minor**：`0` 条（两处极细微保留建议已在第 4 节微扣项中记录，不影响本课通过交付）

---

## 6. 历史轮次迭代与整改核验追踪表

> 保留历次评审记录，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `1` (`B8`) | `41` | `41` | `82` | 初审发现 `B8`（10+ 处行号/行数/截取范围与磁盘源码脱节及测试宣称超实况），外加 3 项 Major：`L11-D02` `isWithinDateRange` 空白字符比较 Bug、`arg-parser.ts` `--file` 缺空白校验及测试覆盖缺口、`02-lesson.md` 第 6 节缺 `runner.ts`（`CliIo`）片段拆解与 `extractFlags` 步进说明。已出具精准修改单回流 Step 2。 |
| `Round 2` | **`PASSED`** | `0` | `48` | `48` | `96` | 逐项核销 `R1-01`（Blocker `B8`）、`R1-02`、`R1-03`、`R1-04`（3 项 Major）与 `R1-05`（Minor）全部彻底修复；复跑 `verify:lesson -- L11`（`L11-D02` 8/8）、P1 `typecheck` & `test`（5 套 29/29）及全仓 `verify:all`（23 包）全绿退出码 `0`。满足全部 4 项通过阈值，准予交付验收！ |
