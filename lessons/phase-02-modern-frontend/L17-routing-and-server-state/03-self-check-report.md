# Step 3 双视角自检评审报告：`L17` - `路由架构与服务端状态：React Router v7 + TanStack Query`

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-02-modern-frontend/L17-routing-and-server-state/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `47 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `48 / 50`（要求：`>= 43`） |
| **总分** | `95 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 评审官已亲手在终端独立重跑全部验证命令，并编写只读比对脚本逐字节核对正文 8 处代码块与磁盘文件。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L17` | `PASS` | 退出码 `0`；2 个 Demo（`L17-D01` 120 行、`L17-D02` 116 行）均通过 `typecheck` 与 `start`，终端输出与文档逐字一致 |
| 项目类型检查 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` | `PASS` | 退出码 `0`；0 报错 |
| 项目自动化测试 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` | `PASS` | 退出码 `0`；10 个测试文件共 51 条测试用例全绿（含新增 `habitKeys.detail` 回滚零残留断言） |
| 项目生产构建 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` | `PASS` | 退出码 `0`；Vite 6.4.6 转换 120 个模块并顺利产出 `dist/` |
| 文档与源码一致性 | 逐字节比对 `02-lesson.md` 全部 8 处代码块与磁盘文件 | `PASS` | `L17-D01`（1–44、46–120）、`L17-D02`（1–48、50–116）、`habit-repository.ts`（1–38/283）、`habit-queries.ts`（1–181/240）、`DashboardLayout.tsx`（72–124/124）、`App.tsx`（1–121/121）全部 `EXACT_MATCH` 100% 一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/图解/FAQ/项目增量 | `PASS` | 2 个 Demo、4 组 Break-It Lab、3 张 Mermaid 图、4 条 FAQ、5 道自测题与 P2 全部增量完整落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（含表格连续性与全部 L17 新词条） | `PASS` | 第 268 行多余空行已删除，L16（第 267 行）与 L17（第 268–280 行，共 13 条）表格连续合法，全面覆盖本课新术语 |

---

## 3. 一票否决红线审查（Blocker Checklist — Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L17` 与 P2 `typecheck`/`test`/`build` 全部退出码 `0`；两个 Demo 运行输出与正文及各自 `README.md` 逐字一致。 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 复审全量检索 `demos/L17-*/src/*` 与 `projects/p2-habit-dashboard-web/src/**`，零 `: any`、零 `as any`、零 `@ts-ignore`、零非空断言 `!`；`tsconfig.json` 均继承 `tsconfig.base.json`。 |
| **B3** | 未解释的专业术语闯入 | `PASS` | `R1-02` 已彻底核销：`02-lesson.md` 第 295 行解释顶层动态 `await import(...)`，第 633–635 行解释 `Map<K, V>` 哈希表与 `QueryObserver`，第 674 行解释 `CRUD`，第 695 行解释 `REST API`，第 933/935 行解释 `initialDataUpdatedAt`/`getQueryState`/`onSuccess`；源码改用显式具名类型 `HabitBoardAction`；`docs/glossary.md` 第 268–280 行表格连续完整登记全部术语。 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 两个 Demo 均为零省略完整源码拆解，P2 依赖安装、改动清单、关键源码与验收命令清晰无跳步，全文无禁用傲慢措辞。 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `L17-D01`（120 行）与 `L17-D02`（116 行）均严格落在 20–120 行红线内，各含确定性预期输出与 2 组真实可复现 Break-It Lab。 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 路由原理、TanStack Query 缓存状态机、乐观更新回滚（含未挂载详情键零脏数据防护）与存储损坏降级防线均技术严谨，无安全反模式。 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整覆盖 9 大必备防呆模块，3 张 Mermaid 图语法 100% 合法，4 条 FAQ、3 层 5 题（含 `<details>` 折叠详解）齐全。 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | `R1-01` 已彻底核销：8 处正文代码块与真实仓库文件经逐字节比对脚本验证全部 `EXACT_MATCH`，起止行号与总行数 100% 精准。 |

---

## 4. 双视角量化打分详情（Round 2 复审）

### 4.1 视角 A：弱基础自学者视角（`47 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | **亮点（较 R1 +1）**：痛点引入 4 大泥坑切入自然；4 组核心类比精准且全部给出类比边界提醒；`02-lesson.md` 第 295 行补齐了 `await import(...)` 的直白解释，Demo 阅读再无突兀转折。 |
| **A2** | 术语友好度与零隐含假设 | `9` | **亮点（较 R1 +2）**：`R1-02` 全面核销，全文禁用傲慢措辞 0 命中，所有核心新词首次即讲清并同步至 `docs/glossary.md` 第 268–280 行（表格连续无断裂）。<br/>**微扣（-1）**：第 649 行顺带提及的 React Router 数据路由 `errorElement` 可加一句极短括号说明，进一步消除零星生词感。 |
| **A3** | 步骤完整度与操作防呆 | `9` | **亮点（较 R1 +2）**：`R1-01` 彻底核销，2 个 Demo 与 P2 4 处核心代码块及行号标注 100% 逐字节吻合磁盘文件，课前检查与验收命令清晰可执行。<br/>**微扣（-1）**：P2 多页路由其余页面文件（如 `DashboardPage.tsx`、`HabitDetailPage.tsx`）引导读者自行打开仓库对照阅读，虽符合渐进展示规范，但跨文件跳转链路略长。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | **亮点（较 R1 +1）**：4 组 Break-It Lab 精准击中嵌套路由、参数失配、伪乐观更新与缺失 Provider 4 大高发事故；第 7 节 Q3（第 1153–1158 行）已补充 `:habitId` 错位排障步骤，排障闭环完整。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点**：3 张 Mermaid 图（`flowchart TD`、`stateDiagram-v2`、`sequenceDiagram`）直观合法；3 层 5 题解析透彻，题 5 参考实现（第 1313–1319 行）已补齐详情缓存防护。<br/>**微扣（-1）**：拓展题 5 可在后续版本按需附带 1 条极简 Vitest 断言示例帮助学员自检回滚测试写法。 |

### 4.2 视角 B：资深企业架构师视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | **亮点（较 R1 +1）**：`R1-05` 核销，`habit-queries.ts` 第 83–84 行已补充 `initialDataUpdatedAt: () => queryClient.getQueryState(habitKeys.lists())?.dataUpdatedAt` 并在正文第 933 行讲透原理；第 5 节底层剖析严谨透彻。 |
| **B2** | TypeScript 类型系统规范性 | `10` | **亮点（较 R1 +1）**：`R1-04` 核销，零 `any`/零 `!`/零断言滥用；`habit-repository.ts` 与 `habit-queries.ts` 改用显式具名 `HabitBoardAction` 类型更清晰；`HabitDetailPage.tsx`（第 41 行）与 `InsightsPage.tsx`（第 40 行）改走 `Card` 的 `dataAttributes` 强类型契约。 |
| **B3** | Demo 与项目工程可维护性 | `9` | **亮点（较 R1 +1）**：`R1-06` 核销，`habit-queries.ts` 第 100–181 行抽取内部共享工厂 `useOptimisticHabitMutation` 消除大段重复代码；`DashboardPage.tsx` 第 99–139 行解构稳定 `mutate` 引用恢复 `useCallback`/`habitColumns` 记忆化。<br/>**微扣（-1）**：`App.tsx` 第 84 行未传 `queryClient` 时默认 `createAppQueryClient(false)` 关闭自动重试，在真实网络环境下通常保留 `retry: 1`、仅在测试中注入 `retry: false` 更贴近生产默认配置。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | **亮点（较 R1 +1）**：`R1-03`、`R1-04` 彻底核销，`habit-queries.ts` 第 125–133 行防止未挂载详情键残留幽灵脏缓存，并由 `habit-queries.test.tsx` 第 147–149 行自动化断言锁定；`HabitRepository` 运行时守卫与损坏降级扎实。<br/>**微扣（-1）**：新建/编辑表单提交采用非阻塞 `mutate` 立即关闭弹窗，若后端偶发 500 虽有顶部错误横幅提醒，但用户需重填表单草稿（在 P2 当前教学粒度下属可接受权衡）。 |
| **B5** | AI 协作规范融合自然度 | `10` | **亮点（较 R1 +1）**：第 9 节 AI 对抗审查 Prompt（第 1377 行）已升级为 6 条具体可核查红线，完整覆盖版本漂移、乐观更新回滚、详情脏缓存、`initialDataUpdatedAt` 与自定义原语 `dataAttributes` 透传检查，极具企业落地价值。 |

---

## 5. 问题清单与打回修改单

### 5.1 Round 1 问题清单与 Round 2 核销记录（保留历史，不删除）

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | Round 1 问题描述 | Round 2 核销状态与实证 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | **`Blocker`** | `视角A` (`B8`) | `02-lesson.md` 第 6 节（原第 690–1065 行） | 4 处 P2 源码粘贴块的行号范围和注释内容均与真实磁盘文件不符。 | **`已修复`** — 复审脚本逐字节比对 8 处代码块全部 `EXACT_MATCH`（`habit-repository.ts` 1–38/283、`habit-queries.ts` 1–181/240、`DashboardLayout.tsx` 72–124/124、`App.tsx` 1–121/121）。 |
| `R1-02` | **`Blocker`** | `视角A` (`B3`) | `02-lesson.md` 多处；`docs/glossary.md` 原第 267–280 行 | 存在 `Parameters<typeof habitBoardReducer>[1]`、`CRUD`、`REST API`、`Map`、`QueryObserver`、动态 `await import(...)` 未解释，且 `docs/glossary.md` 第 268 行多余空行截断表格。 | **`已修复`** — `02-lesson.md` 首次出现处均补齐通俗解释，源码改用显式 `HabitBoardAction`；`docs/glossary.md` 多余空行已删，第 268–280 行表格连续并完整登记全部新术语。 |
| `R1-03` | **`Major`** | `视角B` (`B4`) | `habit-queries.ts` 原第 116–151、185–220 行；`02-lesson.md` 题 5 | 未访问详情页时在看板打卡/暂停遇 500 失败，`onMutate` 新建的详情缓存未被 `onError` 清理而残留幽灵脏数据。 | **`已修复`** — `habit-queries.ts` 第 125–133 行仅在 `previousDetail !== undefined` 时才更新详情缓存；`habit-queries.test.tsx` 第 147–149 行新增断言验证为 `undefined` 并全绿；题 5 参考实现（第 1313–1319 行）已同步修复。 |
| `R1-04` | **`Major`** | `视角B` (`B2`/`B4`) | `HabitDetailPage.tsx` 第 39–43 行；`InsightsPage.tsx` 第 38–42 行 | 直接给 `<Card>` 传 `data-loading-state`，但 `Card.tsx` 仅透传 `dataAttributes`，导致属性在真实 DOM 静默丢失。 | **`已修复`** — 两处均已改为 `dataAttributes={{ "data-loading-state": "detail" }}` 与 `dataAttributes={{ "data-loading-state": "insights" }}`。 |
| `R1-05` | `Minor` | `视角B` (`B1`) | `habit-queries.ts` 第 69–78 行 | `useHabitDetailQuery` 使用 `initialData` 未配置 `initialDataUpdatedAt`，导致旧列表缓存时间戳被重置。 | **`已修复`** — `habit-queries.ts` 第 83–84 行已补充 `initialDataUpdatedAt: () => queryClient.getQueryState(habitKeys.lists())?.dataUpdatedAt`。 |
| `R1-06` | `Minor` | `视角B` (`B3`) | `habit-queries.ts` 原第 92–225 行；`DashboardPage.tsx` 原第 99–111 行 | 两个乐观 Mutation 存在大段重复模板；`DashboardPage.tsx` 把整个 `mutation` 对象放进 `useCallback` 依赖致记忆化失效。 | **`已修复`** — `habit-queries.ts` 第 100–181 行抽取共享工厂 `useOptimisticHabitMutation`；`DashboardPage.tsx` 第 99–139 行解构稳定 `mutate` 引用作依赖。 |

### 5.2 Round 2 新增问题清单
- **Blocker**：无（`0` 条）
- **Major**：无（`0` 条）
- **Minor（非阻塞，留供后续版本参考）**：
  - `R2-M1`：`App.tsx` 第 84 行未注入外部 `queryClient` 时，默认 `createAppQueryClient(false)` 关闭了生产态重试，后续进入 `L18` 或接真实后端时可改为仅在测试中注入 `retry: false`、浏览器默认 `retry: 1`。

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `41` | `43` | `84` | 实测命令全绿、Demo 与教学设计质量高，但触发 `B8`（第 6 节 4 处 P2 行号/片段与真实文件脱节）与 `B3`（`Parameters<T>`/`CRUD`/`REST API`/`Map`/动态 `import()` 缺解释且 `docs/glossary.md` 第 268 行空行截断表格），并检出 2 项架构 `Major`（详情缓存回滚残留幽灵数据、`<Card>` `data-loading-state` 静默丢失），打回 Step 2 整改。 |
| `Round 2` | **`PASSED`** | `0` | `47` | `48` | `95` | 核销 `R1-01`~`R1-06` 共 6 项问题全部彻底修复（8 处正文代码块与真实文件逐字节 `EXACT_MATCH`、`docs/glossary.md` 表格连续完整、详情缓存零残留已补测试、`<Card>` `dataAttributes` 对齐、`initialDataUpdatedAt` 与共享乐观工厂/稳定 `mutate` 落地），4 条验证命令全绿，双视角均达标无短板，准予交付！ |
