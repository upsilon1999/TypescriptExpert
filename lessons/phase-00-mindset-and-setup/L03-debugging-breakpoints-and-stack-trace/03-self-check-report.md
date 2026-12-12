# Step 3 双视角自检评审报告：`L03` - `像侦探一样查错：VS Code 断点调试与阅读调用栈`

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；Round 1 触发的 `B3`、`B4`、`B8` 已全部核销清零） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`，全部单项 `>= 9`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`，全部单项 `>= 9`） |
| **总分** | `96 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 评审官已于 Round 2 亲手重跑单课校验、全仓库回归校验与新增改错实验隔离测试，并逐行比对全部修订文件。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L03` | `PASS` | 退出码 `0`；`L03-D01` 与修订后的 `L03-D02`（72 行）均 0 违规 `any`、`typecheck` 与 `start` 全通过，末尾输出 `✅ 全部校验通过！` |
| 全仓库回归校验 | `pnpm run verify:all` | `PASS` | 退出码 `0`；全仓库 6 个 Demo 包（`L01`–`L03`）全部 `typecheck` + `start` 零回归通过 |
| `launch.json` 等价启动 | `node --import tsx demos/L03-D01-buggy-calculator-debug/src/index.ts` 及 `L03-D02` | `PASS` | 退出码均为 `0`；`.vscode/launch.json` 35 行配置与 `02-lesson.md` 第 642–680 行 100% 一致 |
| 项目类型与测试 | `N/A`（Phase 0 无 `projects/pN-*` 实战项目） | `N/A` | 按 `01-analysis.md` 约定，本课落地仓库级 `.vscode/launch.json` 调试底座 |
| 改错实验与习题隔离实测 | 在独立 scratch 目录复现 `L03-D01` 实验 A/B、`L03-D02` 实验 A/B（`-0.2` 与 `0.85`）及自测题 4/5 | `PASS` | `L03-D01` 实验 A（0 处异常）、实验 B（`src/index.ts(50,44): error TS2345`）；`L03-D02` 实验 A 崩溃输出（10 格缩进 `^` 指 `new` + 完整 8 帧 + `Node.js v24.0.0` + `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL` / `Exit status 1` 及子目录 `ELIFECYCLE` 说明）与实测吻合；新增实验 B（`-0.2` 报 `实际收到 -0.2`、`0.85` 正常出栈打印 `实付金额：170 元`）完全复现 |
| 文档与源码一致性 | 逐行比对 `02-lesson.md`、`demos/L03-D01-*`、`demos/L03-D02-*`、`.vscode/launch.json` | `PASS` | 两 Demo 源码（103 行 / 72 行）、`try...catch` 行号范围（`56–72` 行）、`.vscode/launch.json`（35 行）及全部预期输出 100% 一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对目标/盲区/Demo/改错实验/图解/FAQ/习题 | `PASS` | `L03-D02` 已补齐改错实验 B/实验 2，Step 1 规划的 2 Demo + 4 组改错实验 + 4 条盲区 + 3 张 Mermaid 图 + 4 条 FAQ + 5 道习题 + `.vscode/launch.json` 100% 落地无缩水 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（第 61–78 行）与 `02-lesson.md` 第 9 节速查表 | `PASS` | 已同步登记 18 条 `L03` 术语（含本轮补齐的 `源码映射（含内联）`、`V8 引擎与调试协议`、`退出码`、`node_modules`、`同步执行`），通俗度与避坑提醒全部达标 |

---

## 3. 一票否决红线审查（Blocker Checklist · Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `pnpm run verify:lesson -- L03` 与 `pnpm run verify:all` 退出码均为 `0`；4 组 Break-It Lab 与自测题 4/5 均经独立隔离环境实测通过，无伪代码 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `verify-workspace.mjs` 红线扫描 0 违规；人工核对 `L03-D01/src/index.ts` 与 `L03-D02/src/index.ts` 均无 `: any`、`as any`、`@ts-ignore`；两 Demo 的 `tsconfig.json` 均仅继承 `../../tsconfig.base.json` 未放宽任何严格选项 |
| **B3** | 未解释的专业术语闯入 | `PASS` | Round 1 发现的全部未解释术语已在首次出现处完成人话释义并同步登记至 `docs/glossary.md`（74–78 行）：`同步`（13/166 行）、`退出码`（561 行）、`内联 Source Map`（615 行）、`V8 引擎` 与 `Inspector 调试协议`（616 行）、`node_modules`（727 行），且 `Local`（352 行）与 pnpm 退出提示（595 行）均附清晰解释；黑名单傲慢句式 0 命中 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | Round 1 发现的题 5 矛盾已彻底修复（`02-lesson.md` 835–841 行改为先用 `const result = amount - voucherValue; return result;` 再在 `return result;` 行打断点，与第 3.2 节停止线原理及 848–859 行参考答案完全一致）；全文零省略，所有调试、改错与还原步骤清晰可复现 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 配备 `L03-D01`（103 行，2 组改错实验）与 `L03-D02`（72 行，2 组改错实验）2 个单一职责独立 Demo，正文与各 `README.md` 均完整提供预期输出与 Break-It Lab |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 逻辑 Bug 边界、停止线执行时机、LIFO 调用栈、`Error.stack` 溯源与 Source Map/V8/Inspector 原理准确无误；第 44 行中英文术语已修正，且 `L03-D02/src/index.ts`（69–71 行）已补齐非标准异常 `else` 兜底分支，无静默吞错反模式 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整覆盖元信息与课前检查（第 1 节）、痛点引入（第 2 节）、核心概念精讲（第 3 节）、独立 Demo 演练（第 4 节）、底层原理剖析（第 5 节）、综合小实验与调试底座（第 6 节）、4 条高频 FAQ（第 7 节）、3 层 5 题带 `<details>` 折叠详解自测（第 8 节）、复盘/术语表/AI 守则/下节预告（第 9 节） |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | `02-lesson.md` 第 642 行 `.vscode/launch.json` 已修正为 `35 行`；`L03-D02` 源码（72 行）与 `try...catch`（`56–72` 行）在正文和 `README.md` 中全部同步；`L03-D02` 改错实验 A 崩溃输出（`02-lesson.md` 575–595 行、`README.md` 88–107 行）与实验 B 输出均与实测逐字吻合 |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | **亮点**：第 2 节以“tsc 零报错却把 8 折算成 2 折”的真实电商事故切入极具代入感；第 3.1–3.4 节依次采用“抓拍机 vs 现场回放仪”“十字路口停止线”“校对论文 vs 新华字典”“餐厅叠盘子”“快递破损倒序流转单”5 组精准类比，并在第 58、99、160 行均给出“类比边界提醒”，认知坡度平滑无断层。 |
| **A2** | 术语友好度与零隐含假设 | `10` | **亮点（较 Round 1 +3）**：本课全部 18 项新术语（含 Round 2 补齐的 `同步`、`退出码`、`内联 Source Map`、`V8 引擎`、`Inspector 调试协议`、`node_modules` 及 `Variables → Local` 中文释义）均在首次出现处用大白话当场点破并同步入 `docs/glossary.md`（61–78 行），禁用傲慢句式 0 命中。 |
| **A3** | 步骤完整度与操作防呆 | `9` | **亮点（较 Round 1 +2）**：提供 JavaScript Debug Terminal 与 `.vscode/launch.json`（35 行精准核对）双启动方式；Demo 1 三步破案连贯防呆（360–362 行已补充取消第 50 行断点与按 `F10` 前 Watch 显示 `<not available>` 属正常的贴心提示）；题 5（835–841 行）彻底修复步骤矛盾。<br/>**微调留白（-1）**：未顺带提醒部分笔记本电脑键盘可能需要按 `Fn + F10`/`Fn + F11` 才能触发功能键（不阻塞使用，供后续润色参考）。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **亮点（较 Round 1 +1）**：两套 Demo 共计 4 组互补且全部实测验证的 Break-It Lab（`L03-D01` 修复翻绿 + 触发 `TS2345`；`L03-D02` 拆 `try...catch` 直面真实崩溃栈 + 修改上游 `discountRate` 为 `-0.2`/`0.85` 验证安检员与源头联动）；4 条 FAQ（705–728 行）直击新手最高频痛点且 `node_modules` 已补注释。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点（较 Round 1 +1）**：3 张 Mermaid 图语法全部合规，图 3 前已补全 `V8`/`Inspector`/`内联` 解释（615–616 行）；题 4（804–807 行）已加第 3/4/6 行锚点注释，题 5 与参考答案闭环一致；第 9 节复盘与 15 行术语速查表完整凝练。<br/>**微调留白（-1）**：图 2（123–147 行）仅画出“入栈”与“抛错堆栈快照”，正常“出栈（Pop）”过程主要靠 Demo 2 终端打印承接，图面本身可更对称。 |

### 4.2 视角 B：资深企业架构师视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `9` | **亮点（较 Round 1 +1）**：第 44 行已准确区分为 `调用栈与报错堆栈（Call Stack / Error Stack Trace）`；第 5 节（614–629 行）完整串联 `.ts` → `tsx` 内存转译 + 内联 Source Map → V8 引擎 + Inspector 协议 → VS Code 精准映射与 `skipFiles` 底层原理，无概念扭曲。<br/>**微调留白（-1）**：第 629 行提及生产环境 Source Map 时未顺带一笔提醒“线上 `.map` 文件不应公开暴露给公网，而应上传至内部错误监控平台”，该安全细节适合在 Phase 6 展开，此处留 1 分校准余量。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **亮点**：两 Demo 严格继承 `tsconfig.base.json`，0 `any`、0 类型断言，完整标注 `CartItem`/`OrderCase`/`CheckoutOrder` 类型别名与函数入参/返回值（含 `: void`），`catch (error)` 严格使用 `error instanceof Error` 类型收窄与 `??` 空值合并。 |
| **B3** | Demo 与项目工程可维护性 | `10` | **亮点（较 Round 1 +2）**：`L03-D01`（103 行）与 `L03-D02`（72 行）严格单一职责、零外部依赖、输出确定性高，全部改错实验输出与 `.vscode/launch.json`（35 行）均经真实命令行核验一致，且 100% 落地 `01-analysis.md` 蓝图，`pnpm run verify:all` 全仓 6 包全绿。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | **亮点（较 Round 1 +1）**：`demos/L03-D02-reading-stack-trace/src/index.ts`（69–71 行）已补齐 `else { console.log("捕获到非标准异常：", error); }` 杜绝静默吞错；第 364 行补充了“真实财务系统按整数‘分’记账避免小数精度误差”的工程注记；Fail-Fast 校验与还原验收纪律到位。<br/>**微调留白（-1）**：`L03-D01` 的计算函数面向 Phase 0 靶场未对负数单价/数量做运行时守卫（合理克制，避免干扰断点教学焦点）。 |
| **B5** | AI 协作规范融合自然度 | `10` | **亮点**：紧密契合 `ai-dev-standards-spec.md` 阶段一（新手期）要求，第 9 节（898–906 行）提供可直接复制的“生成排查假设清单 + 推荐断点行”Prompt 与两条直击痛点的红灯禁令。 |

---

## 5. 问题清单与整改核验追踪（Round 1 历史单 & Round 2 逐条核销）

> **Round 1 历史问题清单（原样保留）及 Round 2 独立复核核销状态**：

| 问题 ID | 严重级别 | 来源视角 | 精准位置（Round 1 定位） | Round 1 问题描述 | Round 2 核验状态与实证 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` (`B3`) | `视角A` / `视角B` | `02-lesson.md` 第 1/4/5/7 节 | 闯入未解释的 `V8 引擎`、`Inspector 调试协议`、`node_modules`、`退出码`、`同步` 与 `内联` | **`已修复`**：已在 `02-lesson.md` 第 13/166 行（同步）、561 行（退出码）、615 行（内联 Source Map）、616 行（V8 与 Inspector）、727 行（`node_modules`）首次出现处全部补齐人话解释，并同步写入 `docs/glossary.md` 第 74–78 行及正文第 894–896 行速查表 |
| `R1-02` | `Blocker` (`B4`) | `视角A` | `02-lesson.md` 第 8 节题 5 | 题干要求直接 `return amount - voucherValue;` 又要求在 `return` 行断点看到变量 `result = -30`，与停止线原则及参考答案冲突 | **`已修复`**：`02-lesson.md` 第 835–841 行已改为先用中间变量 `const result = amount - voucherValue; return result;`，再在 `return result;` 行打断点观察已算出的 `result: -30`，与第 3.2 节原则及 848–859 行答案 100% 一致 |
| `R1-03` | `Blocker` (`B8`) | `视角A` / `视角B` | `02-lesson.md` 第 6 节、第 4.2 节；`L03-D02/README.md` 第 4 节 | `.vscode/launch.json` 误标 36 行（实为 35 行）；`L03-D02` 改错崩溃输出 `^` 错位且末尾手编 `Exit status 1` | **`已修复`**：`02-lesson.md` 第 642 行已修正为 `35 行`；`02-lesson.md`（575–595 行）与 `L03-D02/README.md`（88–107 行）已同步为实测 10 格缩进指向 `new` 的 `^`、完整 8 帧堆栈、`Node.js v24.0.0`、`ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL` / `Exit status 1` 及子目录 `ELIFECYCLE` 说明 |
| `R1-04` | `Minor` | `视角A` | `02-lesson.md` 第 4.1 节、第 8 节题 4 | `Local` 缺中文注记；Bug 3 缺取消第 50 行断点与 Watch `<not available>` 提示；题 4 代码块无行号锚点 | **`已修复`**：已分别在 `02-lesson.md` 第 352 行、360–362 行、804–807 行全部补齐 |
| `R1-05` | `Minor` | `视角B` | `02-lesson.md` 第 2 节（44 行） | `调用栈（Error Stack Trace）解剖术` 中英文混称 | **`已修复`**：已修正为 `调用栈与报错堆栈（Call Stack / Error Stack Trace）解剖术`（第 44 行） |
| `R1-06` | `Minor` | `视角B` | `L03-D02/src/index.ts` 及 `02-lesson.md` 同步片段 | `catch (error)` 缺非 `Error` 兜底 `else` 分支；`L03-D01` 可附整数“分”记账工程注记 | **`已修复`**：`L03-D02/src/index.ts` 第 69–71 行已补充 `else` 打印分支（全文件 72 行，正文与 README 全部同步为 `72 行` 与 `56–72 行`）；`02-lesson.md` 第 364 行已补齐财务“分”记账工程注记 |
| `R1-07` | `Minor` | `视角B` | `L03-D02/README.md` 第 4 节 & `02-lesson.md` 第 4.2 节 | 相对 `01-analysis.md` 规划缺 `L03-D02` 改错实验 2 | **`已修复`**：已在 `02-lesson.md` 第 599–603 行（实验 B）与 `L03-D02/README.md` 第 111–117 行（实验 2）补齐 `-0.2` 与 `0.85` 联动实验，并经 scratch 实测完全复现 |

> **Round 2 新增问题**：无 `Blocker` / `Major` 项；已满足全部通过门槛（`Blocker = 0`、视角 A `48 >= 43`、视角 B `48 >= 43`、总分 `96 >= 88`、最低单项 `9 >= 8`），正式裁决为 **`PASSED`**，准予交付并更新 `docs/progress.md` 进入 `L04`！

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `3` | `41` | `44` | `85` | `verify:lesson -- L03` 与 `node --import tsx` 运行全绿，两 Demo 设计扎实；但触发 `B3`（`V8`/`Inspector`/`node_modules`/`退出码`/`同步` 未解释，`R1-01`）、`B4`（题 5 调试步骤与 `result` 变量自相矛盾，`R1-02`）与 `B8`（`launch.json` 36/35 行误写及 `L03-D02` 改错崩溃输出与实测不完全一致，`R1-03`），打回 Step 2 整改后进入 Round 2 复审 |
| `Round 2` | `PASSED` | `0` | `48` | `48` | `96` | 逐条核销 `R1-01`~`R1-07` 全部 7 项问题已彻底修复；独立重跑 `pnpm run verify:lesson -- L03`、`pnpm run verify:all`（6 包全绿）及新增 `L03-D02` 改错实验 B（`-0.2`/`0.85`）全部通过；0 条 Blocker、双视角均衡达标，准予通过交付 |
