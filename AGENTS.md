# AGENTS.md — 顶层工程宪法与“三步走”生产总控 SOP

> 本文件是本仓库所有 AI Agents（以及人类协作者）的最高行为准则。任何单课生产、Demo 编写、项目增量开发与质量评审任务，均须先遵循本文件。

---

## 1. 项目上下文速览

- **工程定位**：面向编程基础薄弱学员的《TypeScript 全栈从零到中大型企业资深工程师》多项目阶梯自学教程。
- **锁定技术栈**（详参 [docs/specs/project-spec.md](docs/specs/project-spec.md)）：
  - 运行与包管理：Node.js `>= 22.14.0` + `pnpm` workspace + `TypeScript 5.8`（严格模式）+ `tsx` + `Vitest` + `Playwright`
  - 前端：Vite + React 19 + React Router v7 + TanStack Query + React Hook Form + Zod + Tailwind CSS
  - 后端：Fastify（Phase 3 底层入门）→ NestJS（Phase 4–6 企业级架构）+ PostgreSQL + Prisma（Phase 4 补充原生 SQL 调优与 Drizzle 对比）+ Redis / BullMQ + OpenAPI + Pino
- **必读核心规范清单**：
  1. [docs/progress.md](docs/progress.md) — 全景 42 课进度看板与上次会话交接指针（新会话开局首读）
  2. [docs/specs/project-spec.md](docs/specs/project-spec.md) — 能力矩阵、技术栈、目录与命名契约
  3. [docs/specs/curriculum-roadmap.md](docs/specs/curriculum-roadmap.md) — Phase 0–6、L01–L42、P1–P6 全景规划
  4. [docs/specs/pedagogy-and-demo-spec.md](docs/specs/pedagogy-and-demo-spec.md) — 认知降维写作法则、Demo 规范与 9 大防呆模块
  5. [docs/specs/quality-rubric.md](docs/specs/quality-rubric.md) — 8 条 Blocker 红线、双视角百分制评分与打回机制
  6. [docs/specs/ai-dev-standards-spec.md](docs/specs/ai-dev-standards-spec.md) — 教给学员的 AI 规范与创作团队工程纪律
  7. [docs/glossary.md](docs/glossary.md) — 全局通俗术语词汇表

---

## 2. 全局不可逾越红线

1. **严禁跳步生产**：编写任何一节课程（`LXX`），**必须严格依次执行 Step 1 → Step 2 → Step 3**，不得跳过分析直接写正文，不得跳过独立对抗评审直接宣布完成。
2. **代码实测先行（No Vaporware）**：严禁编写未经本机 TypeScript 类型检查和实际运行的“纸上谈兵代码”；严禁脑补终端输出或报错信息。
3. **严格类型与零随意 `any`**：所有代码必须继承 `tsconfig.base.json`，严禁随意使用 `: any`、`as any`、`@ts-ignore`（仅教学反例行允许显式注释 `// @ts-expert-allow-any: <理由>`）。
4. **弱基础零歧视原则**：正文严禁使用“显然”“很简单”“读者自行查阅”等傲慢或跳跃表述；任何首次出现的新术语必须当场人话解释并入词汇表。
5. **诚实验证原则**：若验证命令失败或环境受阻，必须如实记录与修复，严禁篡改断言或伪造通过状态。
6. **评审未达标必须回流**：Step 3 若触发任意一条 Blocker，或总分 `< 88`、任一视角 `< 43`、任一单项 `< 8`，**必须自动回到 Step 2 整改并重新评审**，严禁放水交付。

---

## 3. 单课生产“三步走”标准作业程序（SOP）

当收到“开始编写/生产第 `LXX` 课”指令时，总控 Agent（或人类编排者）必须按以下闭环推进：

### Step 1：深度分析与设计
- **执行角色**：加载并严格遵守 [agents/01-lesson-analyst.md](agents/01-lesson-analyst.md)
- **模板**：[templates/01-lesson-analysis.template.md](templates/01-lesson-analysis.template.md)
- **产出**：`lessons/phase-XX-<slug>/LXX-<slug>/01-analysis.md`
- **准出检查**：知识点图谱、弱基础盲区（≥3）、最小化独立 Demo 规划、项目增量边界与 AI 提示规划全部完备，且未越权写正文。

### Step 2：Demo 实现、代码实测与通俗教学撰写
- **执行角色**：加载并严格遵守 [agents/02-tutorial-author.md](agents/02-tutorial-author.md)
- **模板**：
  - [templates/minimal-demo-readme.template.md](templates/minimal-demo-readme.template.md)
  - [templates/02-lesson-content.template.md](templates/02-lesson-content.template.md)
- **产出**：
  1. 本课全部最小化独立 Demo（`demos/LXX-DYY-<slug>/`）及其实测验证；
  2. 对应实战项目增量代码与测试（`projects/pN-<slug>/`，如本课涉及）；
  3. 完整自学正文 `lessons/phase-XX-<slug>/LXX-<slug>/02-lesson.md`；
  4. 新增核心术语同步追加至 `docs/glossary.md`。
- **准出检查**：必须执行命令行校验且全部通过（见第 4 节）。

### Step 3：双视角对抗式自检与自动打回循环
- **执行角色**：加载并严格遵守 [agents/03-self-check-reviewer.md](agents/03-self-check-reviewer.md)
- **隔离建议**：若运行环境支持多智能体编排，**强烈建议启动一个干净上下文的子 Agent 担任 Step 3 评审官**，避免与 Step 2 作者产生“自我合理化”确认偏差；若由单 Agent 分步切换执行，必须彻底切换到挑剔评审心态并亲手重跑验证命令。
- **模板**：[templates/03-self-check-report.template.md](templates/03-self-check-report.template.md)
- **产出**：`lessons/phase-XX-<slug>/LXX-<slug>/03-self-check-report.md`
- **闭环裁决**：
  - **`PASSED`**：0 条 Blocker + 总分 ≥ 88 + 双视角各 ≥ 43 + 单项均 ≥ 8 → **强制同步更新 `docs/progress.md`**（标记本课 `PASSED`、填入得分/轮次、更新顶部 `Next Action` 指向下一课并追加会话交接摘要）→ 交付本课，向用户汇报成果与核心校验摘要。
  - **`REJECTED`**（迭代轮次 `< 3`）：携带具体行号级修改单，**自动切换回 Step 2 角色完成整改并重跑验证**，再交回 Step 3 复审（保留历次评审记录）。
  - **`ESCALATED`**（第 3 轮仍未通过）：更新 `docs/progress.md` 为 `ESCALATED`，停止盲目微调，输出拆课/架构调整建议，交由人类总编审拍板。

---

## 4. 强制命令行校验规范

在 Step 2 准出前与 Step 3 独立复核期间，必须运行以下命令并核对退出码为 `0`：

```powershell
# 1. 校验指定课程（例如 L01）的所有最小化 Demo（含结构检查、any 红线扫描、typecheck、test、start）
pnpm run verify:lesson -- L01

# 2. 若本课涉及实战项目（例如 projects/p1-cli-expense-tracker），对其执行类型检查与测试
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run test

# 3. 交付前执行全仓库回归校验，确保未破坏前序课程 Demo 或项目
pnpm run verify:all
```

> **动手改错实验（Break-It Lab）验证纪律**：Step 2 编写完改错实验后，必须**实际做一次临时改错并运行 `tsc --noEmit` 或 `start`**，亲眼确认真实报错关键词后再还原代码，严禁凭记忆猜写 TypeScript 报错号或报错文案。

---

## 5. 目录与文件落盘速查

- 单课三件套：`lessons/phase-XX-<slug>/LXX-<slug>/{01-analysis.md, 02-lesson.md, 03-self-check-report.md}`
- 最小化 Demo：`demos/LXX-DYY-<concept-slug>/{package.json, tsconfig.json, README.md, src/index.ts}`
- 实战项目：`projects/pN-<project-slug>/`
- 术语词汇表：`docs/glossary.md`
- 进度与交接看板：`docs/progress.md`

---

## 6. 跨会话进度追踪与冷启动恢复协议（Multi-Session Continuity SOP）

鉴于全套教程共 42 课、6 大实战项目，必然跨越多个独立会话完成。为了避免上下文窗口溢出与上下文丢失，**强烈推荐“每 1 节课（或最多 2 节课）开一个干净的新会话”**，并严格执行以下冷启动与交接协议：

### 6.1 新会话冷启动 3 步恢复（Agent 收到“继续”指令时自动执行）
1. **读进度看板**：先读取 [docs/progress.md](docs/progress.md) 的第 1 节（交接指针）与第 4 节（最新交接日志），立刻明确当前断点（新开 `LXX` 还是续做上次中断的步骤）。
2. **核对硬盘真实状态**：运行 `pnpm run status`（即 `node scripts/status.mjs`），以磁盘上的真实文件与 `03-self-check-report.md` 裁决结果为准，核查进度表无滞后。
3. **最小必要上下文加载（严禁全量读取历史课文）**：
   - 仅读取本课所需的精简上下文：`docs/glossary.md`（已知术语边界）+ `curriculum-roadmap.md` 中本课片段 + **仅上一课 `02-lesson.md` 的末尾“第 9 节复盘与下节预告”** + 本课涉及实战项目的目录结构/核心文件；
   - **禁止**把前序所有已通过课程的完整正文读入当前会话，以保持极高注意力与充裕上下文窗口。

### 6.2 会话结束 / 中途暂停交接义务
- 每当一节课通过 Step 3（`PASSED`），或者用户示意暂停/当前会话即将结束时，Agent **必须**更新 [docs/progress.md](docs/progress.md)：
  1. 更新总体进度计数与对应课号行状态；
  2. 将“下一步默认动作（Next Action）”精准写到下一课或未完成的步骤（例如：“继续完成 L07 Step 2 整改，参考 `03-self-check-report.md` 的 R1-02”）；
  3. 在顶部交接日志追加 2–4 行简明备忘（本轮改了哪几个关键文件、有什么跨课约定需记住）。

