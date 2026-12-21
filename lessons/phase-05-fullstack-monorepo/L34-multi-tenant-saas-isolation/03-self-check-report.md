# Step 3 双视角自检评审报告：`L34` - 多租户 SaaS 架构与数据隔离：从零防止“跨公司串数据”事故

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-05-fullstack-monorepo/L34-multi-tenant-saas-isolation/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `49 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `49 / 50`（要求：`>= 43`） |
| **总分** | `98 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 以下全部命令均由评审官在 Round 2 独立复跑核验，未轻信作者声明。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L34` | `PASS` | 退出码 `0`；`L34-D01`（typecheck + 3/3 tests + start）与 `L34-D02`（typecheck + 3/3 tests + start）全部通过 |
| 项目类型与测试 | `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` | `PASS` | 退出码 `0`；架构边界检查通过（3 个子包），3 包 `tsc --noEmit` 零报错，5 套测试共 `21/21` 用例通过（`shared-contracts` 6 + `apps/api` 11 + `apps/web` 4，含 `acceptInvite` 最后 `owner` 保护与 Prisma `delete` 拦截新增断言） |
| 文档与源码一致性 | 逐行复核 `02-lesson.md`、`D01/README.md`、`D02/README.md` 与真实源码及终端输出 | `PASS` | `L34-D01` 行数（117 行）、逐行说明（23–33 / 42–48 / 64–72）、改错实验 1（第 68 行）与改错实验 2（`(42,38)` 与 `(47,3)`）已与 `src/index.ts` 100% 精确对齐 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 4 条盲区、2 个 Demo、P5 文件增量与 FAQ/自测 | `PASS` | 全部 4 条认知盲区、2 个最小化 Demo（117 行 / 119 行）、3 张 Mermaid 图、4 条 FAQ、5 道自测题与 P5 文件增量均完整落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（L455–L464） | `PASS` | `01-analysis.md` 规划的 10 个本课首次出现新术语已 100% 同步登记至 `docs/glossary.md` |

---

## 3. 一票否决红线审查（Blocker Checklist — Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `pnpm run verify:lesson -- L34` 与 `pnpm --filter @ts-expert/p5-teamflow-saas run verify:p5` 均退出码 `0`；自测题 5 参考代码（`02-lesson.md` L778–L807）符号与 `workspace-membership.service.ts` 签名完全匹配 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 逐文件复查 `L34-D01`、`L34-D02` 与 `P5` 全部新增/改动文件，零 `: any` / `as any` / `@ts-ignore`；`D01`/`D02` 的 `tsconfig.json` 均继承 `../../tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 10 个本课新术语均在首次出现处给出“中文名（English）+ 人话定义 + 生活类比”并同步入 `docs/glossary.md`（L455–L464）；`search_path`（L66）与 `DDL`（模板 L61）已补括号人话解释；全文零禁用傲慢句式 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 所有 Demo 与 P5 代码块均标明相对路径、无 `// ...省略`，运行命令与验收步骤完整 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 配备 `L34-D01`（117 行，2 个改错实验）与 `L34-D02`（119 行，1 个改错实验），均独立可运行、确定性输出且附 Vitest 单测 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | Silo/Bridge/Pool 权衡、`AsyncLocalStorage` 并发隔离、Fail-Closed、隐蔽 404、Prisma `$extends` 禁用裸 `findUnique`/`update`/`delete`、PostgreSQL `ENABLE`/`FORCE RLS` + `SET LOCAL`、`acceptInvite` 与 `updateMemberRole` 双入口最后一位 `owner` 保护均准确无误 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整包含全部 9 大模块（元信息与课前检查、痛点引入、概念精讲、Demo 演练、底层原理、P5 实战集成、4 条 FAQ、5 道带 `<details>` 折叠详解的阶梯自测、复盘与 AI Review Prompt） |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 1 触发的 `R1-01` 已全部核销：`02-lesson.md`（L232、L354、L356、L359、L387–L388）与 `L34-D01/README.md`（L59、L85–L86）已与 `L34-D01/src/index.ts`（117 行）及实测 `tsc` 报错完全一致 |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`49 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | **亮点**：第 2 节直接回扣 L33 真实代码 `getTaskById` 暴露跨公司泄密痛点；精装修公寓楼、写字楼工牌、酒店前台隐蔽 404、邮件网关加密插件等类比贴切且均附“类比边界提醒”（L109、L149、L178）；Round 2 已在 L66 为 `search_path` 补齐括号人话说明（+1）。 |
| **A2** | 术语友好度与零隐含假设 | `10` | **亮点**：10 个新术语均采用标准格式当场解释并同步入 `docs/glossary.md`（L455–L464），`search_path`（L66）与 `DDL`（模板 L61）均已补充人话解释（+1），全文零禁用傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `9` | **亮点**：Round 2 已彻底修复 `L34-D01` 全部 5 处行号偏移与改错报错行号错位（+2），零基础按行定位无歧义。**保留微调点（-1）**：D01/D02 仍为整段贴出 ~118 行全量源码再附行号要点，未按“先拆片段再全貌”分段展开。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **亮点**：3 个改错实验直击最核心防线（删租户比对、删空上下文熔断、放行裸 `findUnique`），Round 2 已完成行号与真实 `tsc` 报错 `(47,3)` 精确核对（+1）；4 条 FAQ（L671–L694）直击工程真实痛点。 |
| **A5** | 图解质量与自测复盘闭环 | `10` | **亮点**：3 张 Mermaid 图（第 3.1 节 `erDiagram`、第 3.2 节 `sequenceDiagram`、第 3.3 节 `flowchart LR`）语法安全、信息密度恰当；5 道阶梯自测题（2+2+1）均配 `<details>` 详尽解析，第 9 节心智清单、术语表与下节衔接自然有力。 |

### 4.2 视角 B：资深企业架构师视角（`49 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **亮点**：第 5 节准确阐明 V8 `AsyncContext` 恢复机制、PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` 与事务内 `SET LOCAL` 防连接池串味原理；Round 2 已在 `prisma-tenant-extension.template.ts`（L24–L25、L43–L48）将同样受唯一键约束的单条 `update`/`delete` 纳入阻断并配单测验证（+1）。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **亮点**：全仓严格模式零 `any`、零类型断言滥用；`WORKSPACE_ROLE_PERMISSIONS` 与 `ERROR_CODE_BANNERS` 均使用 `Readonly<Record<Union, ...>>` 强制编译期穷尽；Round 2 已将 `apps/web/src/task-view-model.ts` L90 的默认参数收敛为最小权限 `"viewer"`（+1）。 |
| **B3** | Demo 与项目工程可维护性 | `9` | **亮点**：2 个 Demo 严格控制在 117/119 行内、单一职责且 100% 离线确定性；`P5` Monorepo 分层清晰，边界门禁与 21 条单测全绿。**保留微调点（-1）**：`workspace-membership.service.ts` L256–L264 在“工作区成员不存在（HTTP 404）”时仍复用 `WORKSPACE_ACCESS_DENIED`，存在轻微错误码语义错配（可后续迭代新增专用成员不存在错误码）。 |
| **B4** | 企业级工程习惯与边界安全 | `10` | **亮点**：Fail-Closed `requireTenantContext`、冻结上下文快照 `Object.freeze`、防客户端 `workspaceSlug` 伪造写入、跨租户隐蔽 404、`countAllAcrossTenantsForHealth()` 显式审计命名；Round 2 已修复 `acceptInvite`（L189–L213）绕过最后一位 `owner` 保护的边界漏洞并补充回归单测（`multi-tenant-isolation.test.ts` L187–L202），同时前端默认角色已收紧为 `"viewer"`（+2）。 |
| **B5** | AI 协作规范融合自然度 | `10` | **亮点**：`projects/p5-teamflow-saas/AGENTS.md` 新增第 3 节（4 条可执行多租户安全红线）；`02-lesson.md` 第 9 节提供的 6 项多租户越权专项对抗式 AI Review Prompt 紧扣 Phase 5 阶段三企业实战规范，拿来即可用于真实 PR 审查。 |

---

## 5. 问题清单与打回修改单（保留 Round `1` 历史记录及 Round `2` 核销状态）

> 以下保留 Round 1 全部问题清单，并标注 Round 2 逐项核验结果。Round 2 未发现新的 Blocker 或 Major 缺陷。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（Round 1 原记录） | Round 2 核验状态与证据 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A` | `02-lesson.md` L232、L354、L356、L359、L388；`demos/L34-D01-tenant-context-and-forced-isolation/README.md` L59、L86 | 触发 **B8** 且拉低 `A3` 至 7 分：`L34-D01/src/index.ts` 实际为 117 行，但文档写 116 行；逐行说明偏移 1 行（`23–32`、`63–71`）；改错实验 1 指向第 `67` 行（实际为注释，代码在第 `68` 行）；改错实验 2 注释第 `44–46` 行后宣称报错在 `(45,3)`，实际为 `(47,3)`。 | **已修复**：核查 `02-lesson.md` L232（117 行）、L354（23–33 行）、L356（64–72 行）、L359（第 68 行）、L387–L388（`(42,38)` 与 `(47,3)`）及 `L34-D01/README.md` L59、L85–L86，全部精确一致。 |
| `R1-02` | `Major` | `视角B` | `projects/p5-teamflow-saas/apps/api/src/tenant/workspace-membership.service.ts` L189–L196 | `acceptInvite()` 在已存在成员接受邀请时直接执行 `existing.role = invite.role`，未校验“工作区至少保留 1 位 `owner`”不变量且提前将邀请置为 `"accepted"`。 | **已修复**：核查 `workspace-membership.service.ts` L189–L213 已在变更 `invite.status` 与 `existing.role` 前拦截最后一位 `owner` 降级（返回 `422 DOMAIN_INVARIANT_VIOLATION`），并在 `multi-tenant-isolation.test.ts` L187–L202 补充单测且通过。 |
| `R1-03` | `Minor` | `视角B` | `projects/p5-teamflow-saas/apps/web/src/task-view-model.ts` L88–L91；`apps/web/src/task-view-model.test.ts` L30 | `toTaskCardViewModel(task, role = "owner")` 在省略 `role` 时默认授予最高权限 `"owner"`，违背最小权限原则。 | **已修复**：核查 `task-view-model.ts` L90 已改为 `role: WorkspaceRole = "viewer"`，`task-view-model.test.ts` L30 已显式传入 `"owner"` 且全部测试通过。 |
| `R1-04` | `Minor` | `视角B` | `projects/p5-teamflow-saas/apps/api/src/tenant/prisma-tenant-extension.template.ts` L16–L23、L38–L42 | `PrismaTenantOperation` 仅拦截 `findUnique`/`findUniqueOrThrow`，未覆盖同样存在唯一键绕过风险的单条 `update`/`delete`。 | **已修复**：核查 `prisma-tenant-extension.template.ts` L24–L25、L43–L48 已将 `update`/`delete` 纳入阻断，L61 已为 `DDL` 补充人话注释，`multi-tenant-isolation.test.ts` L238–L247 新增 `delete` 拦截断言并通过。 |
| `R1-05` | `Minor` | `视角A` | `02-lesson.md` L66 | 表格中出现 PostgreSQL 专有词 `search_path` 但未做人话注释。 | **已修复**：核查 `02-lesson.md` L66 已补充“即 PostgreSQL 决定当前默认查哪家 Schema 的路径指针”。 |

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `1` (`B8`) | `44` | `45` | `89` | 命令行实测（Demo + P5 21 测）全绿、9 大模块与词汇表完备；因 `L34-D01` 多处行号与改错实验 2 `tsc` 报错行号脱节触发 `B8` 且 `A3=7<8`，并发现 `acceptInvite` 绕过最后 `owner` 保护不变量（`R1-02`），打回 Step 2 精准整改。 |
| `Round 2` | `PASSED` | `0` | `49` | `49` | `98` | 逐项核销 `R1-01`~`R1-05` 全部已修复（含 `B8` 行号与 `tsc` 报错 `(47,3)` 对齐、`acceptInvite` 最后 `owner` 保护与回归单测、前端默认 `"viewer"`、Prisma 模板拦截 `update`/`delete`、`search_path`/`DDL` 释义），复跑 `verify:lesson -- L34` 与 `verify:p5` 全部退出码 `0`，满足全部通过门槛，正式放行交付。 |
