# Step 3 双视角自检评审报告：`L32` - `pnpm Monorepo 工程化：多包拆分、依赖拓扑与共享契约包`

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-05-fullstack-monorepo/L32-pnpm-monorepo-and-shared-contracts/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；R1 触发的 `B4`、`B8` 已全部核销清零） |
| **视角 A 得分（弱基础自学者）** | `47 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`） |
| **总分** | `95 / 100`（要求：`>= 88`，且全部单项 `>= 8`；当前最低单项 `9 / 10`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复测）

> 评审官已于 Round 2 独立重跑全部校验命令并逐文件核对整改结果。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L32` | `PASS` | 退出码 `0`；`L32-D01`（3 tests passed）与 `L32-D02`（3 tests passed）的 `typecheck`/`test`/`start` 全绿 |
| 项目类型与测试 | `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` | `PASS` | 退出码 `0`；重构后的 `check-boundaries.mjs` 通过（3 个子包），`shared-contracts`（4 tests）、`api`（3 tests）、`web`（3 tests）共 10 条单测与 3 包 `typecheck` 全绿 |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`README.md` 与 `demos/`、`projects/`、`pnpm-workspace.yaml` | `PASS` | `L32-D02/src/index.ts`（117 行）的 3 组算法行号（`30–35`、`36–47`、`50–73`）与 Break-It Lab 第 `79` 行在 `02-lesson.md` 和 `README.md` 中 100% 精确一致；`pnpm-workspace.yaml` 已标明为核心 `packages` 节选段 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/增量/AI 规范 | `PASS` | 2 个独立 Demo、2 组 Break-It Lab、`projects/p5-teamflow-saas` 全套骨架及 `AGENTS.md`、9 个核心术语均 100% 落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（第 436–443 行）与 `02-lesson.md` 第 9 节、`01-analysis.md` 第 7 节 | `PASS` | 已登记 8 行（覆盖 9 个核心术语），三处完全对齐 |

---

## 3. 一票否决红线审查（Blocker Checklist — Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `pnpm run verify:lesson -- L32` 与 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` 实测退出码均为 `0`；2 组 Break-It Lab 的报错行号与输出经逐行核对完全真实 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 所有 Demo 与 P5 子包 `tsconfig.json` 均继承 `tsconfig.base.json`，全量核查源码无 `: any`、`as any`、`@ts-ignore` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 本课 9 个核心新术语全部在首次出现处给出人话解释并同步入 `docs/glossary.md`；R2 已补齐“SaaS”（第 14 行）与“内容寻址存储（Store）”（第 108 行）括号白话解释 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | R2 已在 `02-lesson.md` 第 4.1 节（第 232–258 行）补充 `api-producer.ts`/`web-consumer.ts` 正反对比片段、第 4.2 节（第 318–364 行）补充 `L32-D02/src/index.ts` 核心拓扑算法片段、第 6 节（第 460–492 行）补充 `apps/api/src/task-catalog.service.ts` `createTask` 核心片段，满足零跳步渐进展示规范 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `L32-D01` 与 `L32-D02` 均独立可运行、含确定性输出、规范 `README.md` 与真实 Break-It Lab |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | TS 编译期/运行期、pnpm 符号链接、DAG 拓扑与防批量赋值 `.strict()` 原理表述准确；`check-boundaries.mjs` 正则与内置模块边界漏洞已于 R2 彻底修复 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整覆盖第 1–9 节，含课前检查、痛点引入、概念精讲、双 Demo 演练、底层原理、P5 集成、3 条 FAQ、5 道带 `<details>` 解析的阶梯自测题及复盘/AI 守则 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | R2 逐行复核 `L32-D02/src/index.ts`（117 行）全部行号引用（`30–35`、`36–47`、`50–73`、Break-It Lab 第 `79` 行）均与真实代码完全一致 |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`47 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | **亮点**：`02-lesson.md` 第 2 节（第 33 行）以“周五下午后端改名、前端上线白屏”切入极有代入感；第 3 节 4 组生活类比（写字楼翻窗、后院菜园、室友牛奶、纯文本外交照会）均明确写了“类比边界提醒”。<br/>**保留扣分（-1）**：第 3.3 节 Kahn 拓扑排序未配 3 步入度归零微示例（Minor，不影响理解）。 |
| **A2** | 术语友好度与零隐含假设 | `10` | **亮点（+1 vs R1）**：9 个核心新术语全部首次即用人话解释并同步 `docs/glossary.md`（第 436–443 行）；R2 已在第 14 行与第 108 行补全“SaaS”和“内容寻址存储（Store）”括号白话解释，全文零禁用傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `9` | **亮点（+3 vs R1）**：R2 彻底修复 `R1-01` 与 `R1-02`，补齐 `L32-D01` 正反对比片段、`L32-D02` 核心拓扑算法片段与 `P5` `TaskCatalogService.createTask` 核心片段，且 `30–35`、`36–47`、`50–73`、第 `79` 行全部精确对齐。<br/>**微瑕（-1）**：第 315/318 行标题标注“第 29–75 行核心片段”，实际贴出至第 73 行（省略了第 75 行 `return`），属极轻微微瑕，不构成卡点。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | **亮点**：`L32-D01`（第 262–279 行）与 `L32-D02`（第 371–388 行）两组 Break-It Lab 行号与报错输出 100% 真实；第 7 节 3 条 FAQ 精准击中 pnpm 新手最高频报错。<br/>**保留扣分（-1）**：第 6 节可进一步提示学员手动制造一次跨包翻墙验证 `check:boundaries`（Minor）。 |
| **A5** | 图解质量与自测复盘闭环 | `10` | **亮点（+2 vs R1）**：R2 在第 5 节（第 396–404 行）新增 pnpm 符号链接 + `exports` 解析链路 Mermaid 图，全课共 3 张语法合规的高价值 Mermaid 图；5 道阶梯自测题梯度合理且均带 `<details>` 解析；第 9 节复盘与下节预告连贯有力。 |

### 4.2 视角 B：资深企业架构师视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **亮点（+1 vs R1）**：第 5 节准确讲清安装期符号链接、`.pnpm` 非扁平隔离、`NodeNext` 下 `exports["."].types` 与 `tsx`/`Vitest` 读取 `exports["."].default` 的内部即时包机制；R2 第 78 行已明确标明节选自根 `pnpm-workspace.yaml` 核心 `packages` 声明段。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **亮点（+2 vs R1）**：全量零 `any`、全严格模式、`z.infer` + `.strict()` + `Readonly<Record<Union, string>>` + `ServiceResult<T>` 规范严谨；R2 已消除 `L32-D02/src/index.ts` 第 57–58 行唯一的 `!` 非空断言，改用 `if (current === undefined) continue;` 安全收窄。 |
| **B3** | Demo 与项目工程可维护性 | `10` | **亮点（+1 vs R1）**：`L32-D01`/`L32-D02` 职责单一、确定性输出，`L32-D02/src/index.ts` 精简至 117 行（`<= 120` 行规范上限）；`p5-teamflow-saas` 三包分层清晰，10 条 Vitest 单测覆盖核心契约与边界。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | **亮点（+2 vs R1）**：R2 重构后的 `projects/p5-teamflow-saas/scripts/check-boundaries.mjs` 已实现注释剥离（第 79–81 行，且保护 `https://`）、3 类不跨语句导入提取含动态 `import()`（第 83–99 行）、`node:module` `builtinModules` 识别带/不带 `node:` 内置模块（第 20–22、164–169 行）、精确包名/作用域匹配（第 24–32 行）及 `shared-contracts/package.json` 违禁依赖扫描（第 118–120 行）。<br/>**保留扣分（-1）**：后续课程可考虑为 `check-boundaries.mjs` 补充自动化负面用例测试（Minor）。 |
| **B5** | AI 协作规范融合自然度 | `9` | **亮点**：自然切入 Stage 3（企业实战期），落地了简洁可执行的 `projects/p5-teamflow-saas/AGENTS.md`，并在第 3.5 节和第 9 节给出具体 Spec 驱动绿灯提示模板与红灯禁令。 |

---

## 5. 问题清单与打回修改单（历史记录保留）

### Round 1 问题清单（已于 Round 2 全部核销）

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） | Round 2 核销状态 |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `R1-01` | `Blocker` (`B8`) | `视角A` | `02-lesson.md` 第 4.2 节第 288–290 行（R1 行号） | 引用的 `L32-D02/src/index.ts` 三组行号全部错位 | 整改后逐行核对更新精准行号，确保 100% 一致 | **已修复**（`30–35`/`36–47`/`50–73` 与第 `79` 行全部精确对齐） |
| `R1-02` | `Blocker` (`B4`) | `视角A` | `02-lesson.md` 第 4.1、4.2、6 节 | 对 136 行的 `L32-D02/src/index.ts` 一行代码未展示，且缺少 `L32-D01` 对比片段与 `P5` `task-catalog.service.ts` 片段 | 补充 3 处关键代码片段并逐段讲解 | **已修复**（第 232–258、318–364、460–492 行已补齐） |
| `R1-03` | `Major` (`B4<8`) | `视角B` | `projects/p5-teamflow-saas/scripts/check-boundaries.mjs` | 正则未剥离注释、允许跨语句匹配、漏检动态 `import()`、违禁包前缀过宽、未检 `package.json` 依赖与裸 Node 内置模块 | 重构剥离注释 + 3 类独立正则 + 精确包名 + `builtinModules` + `package.json` 扫描 | **已修复**（第 20–32、79–99、118–120、164–169 行已重构并实测通过） |
| `R1-04` | `Minor` | `视角B` | `demos/L32-D02-workspace-topology-guard/src/index.ts` | 第 66 行使用 `queue.shift()!` 非空断言且文件 136 行略超 120 行 | 改用 `!== undefined` 收窄并精简至 ≤120 行 | **已修复**（第 57–58 行已改安全收窄，全文件 117 行） |
| `R1-05` | `Minor` | `视角A` | `02-lesson.md` 第 14、78、108、315–320、326 行（R1 行号） | 第 5 节缺少链接解析图；“SaaS”与“内容寻址存储”未附括号白话解释；第 78 行未标明节选 `pnpm-workspace.yaml` | 补 Mermaid 图、补 2 处括号解释、标明节选段 | **已修复**（第 14、78、108、396–404 行已补齐） |

### Round 2 新增问题清单

- 无 `Blocker` / `Major` 问题，所有通过门槛均已满足。

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `41` | `42` | `83` | 命令行实测全绿、词汇表对齐、9 大模块齐全；因 `02-lesson.md` 第 4.2 节行号错位（`B8`）、核心大文件缺少渐进代码片段拆解（`B4`）及 `check-boundaries.mjs` 正则边界漏洞（Major）打回 Step 2 整改 |
| `Round 2` | `PASSED` | `0` | `47` | `48` | `95` | 核销 `R1-01`~`R1-05` 全部已修复：`verify:lesson -- L32` 与 `verify:p5` 复测退出码 0；`L32-D02` 精简至 117 行并移除 `!` 非空断言、行号 100% 对齐；`02-lesson.md` 补齐双 Demo/P5 核心代码片段与第 5 节解析链路 Mermaid 图；`check-boundaries.mjs` 注释剥离/动态导入/`builtinModules`/精确匹配全部落地，达标放行 |
