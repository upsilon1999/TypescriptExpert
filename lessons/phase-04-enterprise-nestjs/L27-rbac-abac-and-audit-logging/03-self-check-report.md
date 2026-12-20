# Step 3 双视角自检评审报告：`L27` - 企业级权限模型（RBAC/ABAC）与全链路审计日志

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-04-enterprise-nestjs/L27-rbac-abac-and-audit-logging/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`，全部单项 `>= 8`） |
| **视角 B 得分（资深企业架构师）** | `46 / 50`（要求：`>= 43`，全部单项 `>= 8`） |
| **总分** | `94 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复核）

> 评审官已亲手重跑以下全部命令并逐文件复核 Round 1 修改单的每一项改动。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L27` | `PASS` | 退出码 `0`；`L27-D01`（3 tests + typecheck + start）与 `L27-D02`（3 tests + typecheck + start）全部通过，0 违规 `any` |
| Prisma Schema 校验 | `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate` | `PASS` | 退出码 `0`；新增 `AuditLog.seq` 后 `prisma\schema.prisma` 校验通过 |
| 项目类型与测试 | `pnpm --filter @ts-expert/p4-order-workflow-backend run typecheck` & `test` | `PASS` | 退出码 `0`；`tsc --noEmit` 0 报错，Vitest 3 files / 13 tests 全绿（含新增边界金额、负向认证与嵌套脱敏/深冻结断言） |
| 文档与源码一致性 | 逐行复核 `02-lesson.md`、`demos/*/README.md` 与 `demos/*/src/index.ts`、`projects/p4-*` | `PASS` | Round 1 指出的 6 处行号引用与自测题 3/5 路由不一致已全部修正，100% 与真实源码一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/项目增量/图解/FAQ/自测题 | `PASS` | 2 个独立 Demo、4 组改错实验、P4 全部规划文件、2 张 Mermaid 图、4 条 FAQ、5 道自测题均已完整落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 第 378–386 行 | `PASS` | 9 条 `L27` 核心术语已全部同步登记 |

---

## 3. 一票否决红线审查（Blocker Checklist · Round 2）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L27`、`db:validate`、P4 `typecheck` 与 `test`（13/13）全部退出码 `0` |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 全部新增/修改代码 0 处 `: any`/`as any`/`@ts-ignore`，所有 `tsconfig.json` 均继承 `tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 9 个新术语、`WORM` 与 `WeakMap`（`02-lesson.md` L297）均已当场通俗解释，9 个核心术语已入 `docs/glossary.md` |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 无 `// ...省略`，命令、文件路径、行号与预期输出完整可复现 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `L27-D01` 与 `L27-D02` 共 4 组 Break-It Lab，目标行号与真实报错关键词均准确一致 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | RBAC/ABAC 分层、Deny-by-Default、SoD、BOLA 404 防枚举、递归敏感字段脱敏、深冻结快照、`x-actor-*` 生产信任边界警示与 SHA-256 哈希链均符合企业安全底线 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 第 1–9 节完整覆盖 9 大防呆模块 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | 已核销 `R1-01`（6 处源码行号精确对齐）与 `R1-05`（题 5 路由与 `OrdersController` `@Controller("api/orders")` + `@Get(":id/audit-logs")` 精确一致） |

---

## 4. 双视角量化打分详情（Round 2）

### 4.1 视角 A：弱基础自学者视角（`48 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | Round 1（9 分）→ Round 2（10 分）：`02-lesson.md` 第 5.2 节（L313）新增醒目的 `> **生产安全边界警示**`，彻底消除学员对“Body 不可信为何 Header 可信”的认知疑惑；4 起事故切入与酒店房卡/保安/银行账本类比精准且带边界提醒。 |
| **A2** | 术语友好度与零隐含假设 | `10` | Round 1（9 分）→ Round 2（10 分）：`02-lesson.md` L297 已为 `WeakMap` 补充括号通俗释义；9 个核心新术语全部当场解释并同步词汇表，全文零傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `9` | Round 1（7 分）→ Round 2（9 分）：`R1-01` 全部 6 处行号错位已修正为 100% 精确一致（D01：29–33 & 123–130、72–80、75/73–76、79/78–80；D02：55–89、82）。保留 -1 分系因 `L27-D01/src/index.ts` 共 177 行，略长于超短脚本阅读负担。 |
| **A4** | 改错实验与 FAQ 实用性 | `10` | Round 1（8 分）→ Round 2（10 分）：4 组 Break-It Lab 的源码行号定位与报错关键词现已全部精准可复现，4 条 FAQ 切中 NestJS+tsx 真实高频痛点。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | Round 1（8 分）→ Round 2（9 分）：`R1-05` 已修正题 3 隐患数量（L445）与题 5 路由控制器归属（L527–543），2 张 Mermaid `flowchart LR` 清晰，复盘与 AI 守则闭环扎实。 |

### 4.2 视角 B：资深企业架构师视角（`46 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | Round 1（9 分）→ Round 2（10 分）：`02-lesson.md` L313 补齐了 `x-actor-*` 请求头的上游网关/JWT 验签信任边界，技术原理与生产纵深防御（DB 只读权限 + WORM 归档）表述严谨无硬伤。 |
| **B2** | TypeScript 类型系统规范性 | `9` | 保持 9 分：全严格模式、0 `any`、可辨识联合与 `Append-Only` 接口边界规范；`deepCloneAndFreeze`（`src/audit/audit.repository.ts` L27–40）内部存在 2 处常规泛型 `as unknown as T` 断言，属合理工具实现。 |
| **B3** | Demo 与项目工程可维护性 | `8` | 保持 8 分：`prisma/schema.prisma` L68 已补充 `AuditLog.seq Int @unique @default(autoincrement())` 支撑 PostgreSQL 确定性链排序；因 `L27-D01/src/index.ts` 为 177 行（基于真实 NestJS+Fastify 引导样板略超 120 行参考值），维持 8 分。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | Round 1（7 分）→ Round 2（9 分）：`R1-02` 将 `sanitizeSnapshot` 升级为递归脱敏（含 `WeakSet` 防循环与 `MAX_SANITIZE_DEPTH = 10` 护栏），`freezeSnapshot` 升级为 `deepCloneAndFreeze`；`R1-03` 补齐了 `1_000_000`/`1_000_001` 精确临界值、`FINANCE` 小额单 `403` 与非法身份头 `401` 集成测试。-1 分微小建议：`sanitizeValue` 的 `seen` 未在递归出栈时 `delete`，对同一非循环对象重复引用会标 `[CIRCULAR]`（不影响常规 JSON 快照）。 |
| **B5** | AI 协作规范融合自然度 | `10` | Round 1（8 分）→ Round 2（10 分）：`src/rbac-audit.test.ts` 已同步落实 `1_000_000`/`1_000_001` 临界金额测试，与第 9 节 AI 绿灯提示言行一致。 |

---

## 5. 问题清单与打回修改单（历史记录与核销）

### Round 1 修改单（共 6 项，Round 2 已 100% 核销）

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | Round 2 整改核验状态与证据 |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A` (`B8`/`A3`) | `02-lesson.md` L144/L163/L182/L201/L254/L275；`demos/L27-D01-*/README.md` L55/L69；`demos/L27-D02-*/README.md` L74 | 6 处代码/改错实验行号与 `src/index.ts` 实际行号错位 | **已修复**：逐行复核 `02-lesson.md` 与两个 Demo `README.md`，D01（29–33 & 123–130、72–80、75/73–76、79/78–80）与 D02（55–89、82）全部精确匹配真实源码 |
| `R1-02` | `Major` | `视角B` (`B4`/`B2`) | `src/audit/audit.service.ts` L11–22；`src/audit/audit.repository.ts` L27–34；`src/rbac-audit.test.ts` | `sanitizeSnapshot` 仅浅层脱敏、`freezeSnapshot` 仅浅层冻结 | **已修复**：`audit.service.ts` L10–44 已改为递归脱敏（含深度上限与循环保护）；`audit.repository.ts` L27–49 已改为 `deepCloneAndFreeze`；`rbac-audit.test.ts` L255–277 已验证嵌套对象/数组脱敏与外部修改隔离 |
| `R1-03` | `Major` | `视角B` (`B4`/`B5`) | `projects/p4-order-workflow-backend/src/rbac-audit.test.ts` | 缺少精确临界金额 `1_000_000`/`1_000_001`、`FINANCE` 小额单 `403` 与非法身份头 `401` 用例 | **已修复**：`rbac-audit.test.ts` L50–68 已覆盖非法角色/危险 ID 返回 `401`，L166–231 已覆盖 `1_000_000`（财务 403 / 经理 200）与 `1_000_001`（经理 403 / 财务 200），13/13 全绿 |
| `R1-04` | `Major` | `视角A & B` (`A1`/`B1`) | `02-lesson.md` 第 5.2 节 | 缺少 `x-actor-id`/`x-actor-role` 生产信任边界警示 | **已修复**：`02-lesson.md` L313 已补充醒目 `> **生产安全边界警示**`，清晰区分内网网关透传与公网客户端伪造风险 |
| `R1-05` | `Major` | `视角A` (`A5`/`B8`) | `02-lesson.md` 第 8 节题 3（L443）与题 5（L518–542） | 题 5 答案路由与题干不符；题 3 隐患数与解析不符 | **已修复**：题 3（L445）已改为“3 处严重隐患”；题 5（L527–543）已改为在 `OrdersController`（`@Controller("api/orders")`）声明 `@Get(":id/audit-logs")`，与 `GET /api/orders/:id/audit-logs` 完全一致 |
| `R1-06` | `Minor` | `视角A & B` (`A2`/`B3`) | `prisma/schema.prisma` L66–86；`02-lesson.md` L297 | `AuditLog` 缺 `seq` 单调序号列；`WeakMap` 缺通俗释义 | **已修复**：`schema.prisma` L68 已添加 `seq Int @unique @default(autoincrement())` 并通过 `db:validate`；`02-lesson.md` L297 已补充 `WeakMap` 括号通俗释义 |

### Round 2 新增问题清单
- **Blocker**：`0` 项
- **Major**：`0` 项
- **Minor**：`0` 项（无阻塞交付项，满足全部 `PASSED` 门槛，准予交付本课并更新 `docs/progress.md`）

---

## 6. 历史轮次迭代与整改核验追踪表

> 完整保留历次评审记录，严禁覆盖抹除历史扣分与修改单。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `1` | `41` | `41` | `82` | 初审发现 1 项 Blocker（`R1-01` 6 处行号错位与题 5 路由不一致触发 `B8`）、4 项 Major（`R1-02` 审计浅层脱敏/冻结、`R1-03` 缺金额阈值与负向认证测试、`R1-04` 缺 `x-actor-*` 信任边界警示、`R1-05` 自测题 3/5 瑕疵）与 1 项 Minor（`R1-06`），打回 Step 2 整改 |
| `Round 2` | `PASSED` | `0` | `48` | `46` | `94` | 逐条核销 `R1-01` ~ `R1-06` 全部 6 项问题并重跑 `verify:lesson -- L27`、`db:validate`、`typecheck`、`test`（13/13）全部退出码 `0`；0 Blocker、总分 94（A=48 / B=46）、全部单项 `>= 8`，正式通过交付 |
