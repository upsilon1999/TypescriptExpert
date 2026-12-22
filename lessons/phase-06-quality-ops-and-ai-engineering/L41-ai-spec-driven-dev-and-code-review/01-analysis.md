# Step 1 单课深度分析文档：`L41` - 【AI 工程专题】Spec/Rules 驱动开发、AI Code Review 与安全治理

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 6 - 企业级质量保障、性能排查、云原生交付与 AI 协作工程化` |
| **课号与目录** | `L41` / `lessons/phase-06-quality-ops-and-ai-engineering/L41-ai-spec-driven-dev-and-code-review/` |
| **建议学习时长** | `75–90 分钟` |
| **难度等级** | `★★★★☆` |
| **关联实战项目** | `projects/p6-ai-spec-ops-platform`（端到端按 Spec + Rules + Automated Gate 交付“SLA 超时预警规则引擎”子模块与 AI PR 安全扫描门禁） |
| **前序依赖课程** | `L05`–`L10`（严格类型、可辨识联合与 Zod 边界）、`L23`/`L27`/`L34`（认证安全、RBAC/ABAC 与多租户 IDOR/BOLA 隔离）、`L28`/`L36`（TOCTOU 并发竞态与乐观锁）、`L32`/`L38`/`L40`（`AGENTS.md` 边界规则、自动化测试金字塔与 CI/CD 质量门禁） |
| **本课明确不讲（Scope Out）** | 不讲大语言模型底层 Transformer 架构与微调训练原理（偏算法方向）；不讲系统级 RFC/ADR 架构演进与个人长期技术选型复盘（留待 `L42` 结业综合验收专题展开）；不绑死某一家商业 AI IDE 插件的私有按钮操作，聚焦跨工具通用的工程方法论（Spec / `AGENTS.md` / 契约 / 自动化门禁） |

---

## 2. 学习目标（可验证动作，4 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能说清并区分**“玄学氛围编程（Vibe Coding）”与“规格驱动开发（Spec-Driven Development, SDD）”的本质差异，并能独立编写一份包含边界条件、Zod 契约与验收矩阵的可执行模块 Spec。
2. **能构建并维护**仓库级上下文工程文件（`AGENTS.md` / Rules）与“Spec → 严格 TS 编译 → 运行时 Zod 校验 → 自动化测试与静态审计”四层确定性安全网。
3. **能在“含 5 处隐蔽缺陷的 AI 生成全栈 PR”靶场中**，独立揪出类型逃生舱、多租户 IDOR 越权、TOCTOU 非原子竞态、SQL/模板拼接注入与静默吞异常/永真测试五大隐患，并写出修复代码。
4. **能在 `projects/p6-ai-spec-ops-platform` 中**，严格按 `Spec + Rules + Automated Gate` 闭环端到端交付“SLA 超时预警规则引擎”子模块，并通过全量 `typecheck`、Vitest 单元测试与 AI PR 安全门禁自检。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：Vibe Coding 陷阱 vs Spec/Rules 驱动开发（SDD）"] --> K2["核心点 2：上下文工程（AGENTS.md）与四层自动化安全网"]
  K2 --> K3["核心点 3：AI Code Review 对抗式清单（5 大隐蔽全栈缺陷靶场）"]
  K3 --> K4["核心点 4：AI 安全治理（Prompt Injection / 密钥防泄露 / 防永真测试）"]
  K4 --> K5["核心点 5：P6 端到端 Spec 实战交付（SLA 超时预警规则引擎 + 安全门禁）"]
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | Vibe Coding 为什么在复杂工程里必然失控 & 如何写机器可验证的 Spec | `L2 抽象模型` | 房屋装修“口头交代 vs 施工图纸”类比 + 流程图 + 独立量化对照 Demo | `是（D01）` |
| 2 | 上下文工程（`AGENTS.md` / Rules）与四层确定性安全网闭环 | `L2 抽象模型` | 工厂流水线质检卡类比 + Mermaid 四层架构图 + Demo 门禁实操 | `是（D01）` |
| 3 | AI 生成全栈 PR 的 5 处隐蔽缺陷（类型逃生舱 / IDOR / TOCTOU / 注入 / 吞错与永真测试） | `L3 反直觉陷阱` | “精装修样板间暗藏危房”类比 + 靶场攻防对照 Demo + 2 组改错实验 | `是（D02）` |
| 4 | AI 研发安全治理（防密钥入上下文、防 Prompt 注入、防 AI 改弱测试断言） | `L3 反直觉陷阱` | 门禁静态扫描 + 规则对照表 + `P6` 真实源码门禁自检 | `是（D02 + P6）` |
| 5 | 端到端 Spec + Rules 交付 `P6` SLA 超时预警规则引擎 | `L2 抽象模型` | 完整 `specs/sla-alert-engine.spec.md` + 严格 TS 实现 + API 权限集成 | `项目实战（P6）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：以为“AI 写出的代码能跑通正常演示，就等于可以上线”
- **错误直觉**：看着 AI 10 秒钟生成 200 行工整带注释的 TypeScript 代码，点两下页面没报错，就觉得“比自己手写还稳”，直接合入主分支。
- **高频卡壳场景**：一旦上线遇到并发请求、空值边界、跨租户恶意传参或畸形 JSON，系统立刻数据串味、超卖或静默吞错，学员面对自己没读懂的 200 行代码完全无从下手排障。
- **生活化类比**：就像请了一位手速极快但没看过地基图纸的装修队——墙面刷得雪白、样板间灯光很漂亮（Happy Path 正常路径全绿），但承重墙被偷偷敲掉、电线没接地线（安全与并发边界全裸奔），一旦住进去开空调就会跳闸塌方。
- **类比边界提醒**：装修队的错误有时肉眼可见，而 AI 生成的隐蔽缺陷往往包裹在“语法优雅、命名专业、甚至自带看似绿灯的 Mock 单元测试”的外壳下，必须靠**确定性编译器 + 运行时契约校验 + 对抗式测试用例**才能验出真伪。

### 盲区 2：以为“写 Spec 和 `AGENTS.md` 是多余的文档官僚，不如直接多聊几轮 Prompt”
- **错误直觉**：觉得先花 5 分钟写规格说明书和边界条件太慢，直接跟 AI 聊天边写边改更快。
- **高频卡壳场景**：多轮口头对话到第 6 轮时，AI 忘了第 1 轮提过的多租户隔离要求，或者为了修一个报错偷偷给字段加上 `as any`，越改越乱陷入“打地鼠死循环”。
- **生活化类比**：就像点菜时不用菜单而靠口头连说 8 遍“微辣、不要香菜、加一份粉、换宽粉、算了别太咸”——服务员传给后厨必然漏项；把需求写成清晰的“点菜单 + 忌口红线（Spec + Rules）”，每次出菜都能逐项打勾验收。
- **类比边界提醒**：Spec 不是要写成几万字无人更新的古董 Word 文档，而是**紧贴代码的轻量可执行契约**（1 页纸说清输入/输出 Zod Schema、边界条件、禁止事项与验收用例），随代码一起提交到 Git 仓库受版本控制。

### 盲区 3：以为“让 AI 自己帮我 Code Review 就能发现所有 Bug”
- **错误直觉**：同一段对话里让 AI 写完代码，再顺手问一句“你帮我检查下有没有问题”，看到 AI 回复“代码非常规范，没有明显问题”就彻底放心。
- **高频卡壳场景**：同一个上下文里的 AI 存在严重的“自我合理化与谄媚偏差”，对它自己刚写的类型强转或缺失的租户校验视而不见。
- **生活化类比**：就像让学生自己批改自己刚交的考卷，还不给标准答案和扣分细则——他当然觉得自己每道题都写得很有道理；只有换一位拿着红笔和明确扣分项清单的独立阅卷官（独立上下文 + 对抗式 Review 清单 + 自动化测试），才能真正揪出失分点。
- **类比边界提醒**：对抗式 AI Review 依然只是**辅助雷达**，不能替代确定性的静态门禁（`tsc`、静态安全扫描）与最终签字负责的人类工程师。

### 盲区 4：忽视 AI 协作本身的新型安全面（密钥泄露、Prompt 注入与“改弱测试凑通过”）
- **错误直觉**：为了图省事，把包含真实生产密码的 `.env` 贴进对话框；或者把用户提交的工单标题直接拼进系统提示词；或者看到 AI 改完代码后测试全绿，没看 diff 就点 Merge，却不知道 AI 偷偷加了 `it.skip` 或删掉了关键断言。
- **高频卡壳场景**：测试报告显示绿灯，实际上核心安全防线已被悄悄注释掉；或者真实数据库凭据被写入聊天记录或日志。
- **生活化类比**：就像安检员为了不让金属探测门报警，直接把报警器的灵敏度调成 0（改弱测试断言），或者把金库大门密码贴在访客登记本上（密钥进上下文）。
- **类比边界提醒**：自动化门禁不仅要检查业务代码，还必须把**测试文件本身与配置文件**纳入只读审查范围（严禁出现 `.skip`、`continue-on-error`、无理由放宽断言与明文凭证）。

---

## 5. 最小化独立 Demo 详细规划

> 两个 Demo 均保持零外部网络/数据库依赖、毫秒级离线可运行，聚焦机制对照与真实改错体验。

### Demo 1：`demos/L41-D01-spec-driven-ai-guardrails/`
- **包名**：`@ts-expert/demo-l41-d01-spec-driven-ai-guardrails`
- **单一教学目标**：通过同一道“工单 SLA 超时判定”需求，量化对比“模糊一句话 Vibe Coding 产物”与“Spec + 契约 + 四层安全网产物”在 6 项企业级验收用例上的通过率差异，让学员亲眼看到确定性护栏如何消灭 AI 随机性。
- **剥离的噪音与预计规模**：剥离 HTTP 框架与数据库，聚焦纯 TypeScript 契约、运行时边界守卫函数（与 P6 真实 Zod Schema 一一对应）、纯函数 SLA 判定与 Spec 验收矩阵对比，核心文件 `src/index.ts` 控制在 ~115 行，配套 3 条 Vitest 单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L41`
- **预期输出结构**：
  - `=== 实验 1：Vibe Coding（无 Spec / 无边界校验）跑 Spec 验收矩阵 ===`（展示正常用例通过、但 4 项关键边界/多租户/终态豁免失败的清单）
  - `=== 实验 2：Spec + 运行时契约守卫 + 严格 TS 引擎跑同一份验收矩阵 ===`（6/6 全绿通过并输出四层门禁状态）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期）**：在 `src/index.ts` 的 `evaluateSlaBySpec` 返回值对象中，故意将合法状态 `"breached"` 拼写错误为 `"timeout"`（或漏掉必填字段 `remainingMinutes`），运行 `tsc --noEmit` 亲眼触发 `TS2322` / `TS2741`，体会“联合类型契约在保存瞬间把 AI 幻觉状态字面量挡在编译期”。
  - **实验 2（运行期）**：把 `evaluateSlaBySpec` 中终态豁免判断里的 `"archived"` 删掉，运行 `pnpm --filter @ts-expert/demo-l41-d01-spec-driven-ai-guardrails run test`，亲眼看到 Spec 验收测试立刻红灯拦下“已归档工单误报超时告警”的回归缺陷。

### Demo 2：`demos/L41-D02-ai-pr-security-review-lab/`
- **包名**：`@ts-expert/demo-l41-d02-ai-pr-security-review-lab`
- **单一教学目标**：构建“含 5 处隐蔽缺陷的 AI 生成全栈 PR”实战 Review 靶场，串联静态安全扫描与动态攻防验证，逐条对比“带病 AI PR”与“人工深度 Review 修复后 PR”的表现。
- **剥离的噪音与预计规模**：剥离真实浏览器与数据库进程，用纯 TypeScript 内存仓储与 SQL 构造仿真精准复现 5 处高危全栈缺陷：① 类型逃生舱 `as unknown as` 裸吞畸形载荷；② 多租户 IDOR 越权读取；③ 先查后改 TOCTOU 并发重复核销；④ 模板字符串拼接 SQL 注入；⑤ 静默 `catch {}` 吞错与永真敷衍断言。核心文件 `src/index.ts` 控制在 ~120 行，配套 3 条 Vitest 单测。
- **核心验证脚本**：`pnpm run verify:lesson -- L41`
- **预期输出结构**：
  - `=== 实验 1：审查“含 5 处隐蔽缺陷的 AI PR”靶场（静态扫描 + 动态攻防） ===`（逐条打印 5 个高危缺陷命中详情：`FAIL 5/5 已被拦截`）
  - `=== 实验 2：复审“人工深度 Review 修复后 PR” ===`（5 项静态与动态防线全绿放行：`PASS 0 处高危漏洞`）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（编译期）**：在 `src/index.ts` 的安全参数化查询函数 `buildSafeTaskQuery` 调用处，故意把 `tenantSlug` 参数类型改为传入 `number` 或缺少必填参数，运行 `tsc --noEmit` 亲眼触发 `TS2345` / `TS2554`，验证强类型参数化接口如何在编译期锁死调用规范。
  - **实验 2（运行期）**：在修复版 PR 的模拟源码常量 `FIXED_PR_SOURCE` 中偷偷塞回一行 `const payload = JSON.parse(raw) as any;`（加上允许注释或作为待审字符串传入扫描器），运行 `test` 亲眼观察静态门禁立刻报错拦截 `AI_TYPE_ESCAPE_HATCH` 与 `AI_UNVALIDATED_JSON_PARSE`。

---

## 6. 实战项目增量规划（`projects/p6-ai-spec-ops-platform`）

- **目标项目**：`projects/p6-ai-spec-ops-platform/`
- **拟新增/修改文件清单**：
  - `[新增]` `projects/p6-ai-spec-ops-platform/specs/sla-alert-engine.spec.md` — 示范标准企业级模块 Spec（业务目标、角色与多租户边界、Zod 数据契约、SLA 状态机与边界条件、有界内存要求、验收用例矩阵）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/sla/sla-engine.ts` — 严格按 Spec 实现的“SLA 超时预警规则引擎”（支持每租户独立配置预警阈值比例与超时分钟数、纯函数评估 `on_track`/`at_risk`/`breached`/`exempt`、终态 `done`/`archived` 豁免、以及有界环形告警历史缓冲防内存泄漏）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/ai-governance/pr-security-gate.ts` — 企业级 AI PR 自动化安全与规范门禁扫描器（覆盖 8 类高频高危反模式，支持扫描单段 PR diff 或扫描项目真实 `src/` 目录，用于 CI 与本地自检）。
  - `[修改]` `projects/p6-ai-spec-ops-platform/src/server/app-server.ts` — 接入 `SlaAlertEngine`，新增 `GET /api/v1/sla/alerts`（返回当前认证租户的工单 SLA 预警评估摘要，严格租户隔离）与 `PUT /api/v1/sla/policy`（仅 `owner` 角色可更新当前租户 SLA 策略，`member`/`viewer` 返回 `403`）。
  - `[新增]` `projects/p6-ai-spec-ops-platform/src/sla/sla-engine.test.ts` — 覆盖 Spec 全部验收矩阵、边界值、终态豁免、多租户策略隔离、HTTP 权限边界以及用 `pr-security-gate.ts` 扫描 P6 真实源码的自动化测试。
  - `[修改]` `projects/p6-ai-spec-ops-platform/AGENTS.md` — 新增第 4 节《Spec/Rules 驱动开发、AI Code Review 与安全治理红线（L41）》。
  - `[修改]` `projects/p6-ai-spec-ops-platform/README.md` — 补充 L41 新增的 Spec 文档、SLA 引擎端点与 AI 安全门禁说明。
- **项目级验收命令与预期结果**：
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run typecheck` → 退出码 `0`
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run build` → 退出码 `0`
  - `pnpm --filter @ts-expert/p6-ai-spec-ops-platform run test` → 全部既有 13 条 + 新增测试 100% 全绿通过

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 规格驱动开发（Spec-Driven Development, SDD） | 第 2.1 节 | 在让 AI 写业务代码之前，先用结构化文档写清输入输出契约、边界条件、安全红线与验收用例的研发方法 |
| 氛围编程（Vibe Coding） | 第 2.1 节 | 不写规格、不设契约与测试护栏，仅凭模糊口头提示词让 AI 自由发挥、看表面能跑就验收的高风险做法 |
| 上下文工程（Context Engineering） | 第 2.2 节 | 系统化组织并按需喂给 AI 的最小精准背景（架构宪法 `AGENTS.md`、类型定义、Spec 与报错日志），而非一股脑塞入整仓代码 |
| 项目级 AI 规则文件（`AGENTS.md` / Rules） | 第 2.2 节 | 随代码一起存放在 Git 仓库里的持久化工程纪律文件，用于约束 AI 严守分层边界、命名规范与安全底线 |
| AI 幻觉与幻觉 API（AI Hallucination & Hallucinated API） | 第 3.1 节 | AI 基于概率编造出看似合理但现实中根本不存在的库方法、配置字段或过时旧版 API 的现象 |
| 类型逃生舱（Type Escape Hatch） | 第 3.1 节 | 在 TypeScript 中使用 `any`、`as unknown as`、`!` 非空断言或 `@ts-ignore` 强行绕过编译器安全检查的危险后门 |
| 提示词注入（Prompt Injection） | 第 4.2 节 | 攻击者在用户输入数据中夹带伪装成系统指令的恶意文本，诱骗 AI 违背原始规则泄露数据或执行越权操作 |
| 永真测试与断言放水（Tautological Test & Assertion Weakening） | 第 3.2 节 | 过度 Mock 到只测了假对象本身，或偷偷删弱断言 / 加 `.skip` 让本应失败的测试永远显示绿灯的虚假测试 |
| 服务等级协议（SLA, Service Level Agreement） | 第 5.1 节 | 企业对外或对内承诺的响应与处理时限标准（如高优工单 4 小时内必须完成），临近或超过时限即触发预警 |
| 对抗式代码审查（Adversarial Code Review） | 第 3.1 节 | 带着“假设这段代码藏着并发、越权与边界漏洞”的挑剔视角，按固定安全清单逐行寻找反例的深度审查法 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解**：
  1. `flowchart LR`：**四层确定性 AI 安全网架构图**（第 1 层 Spec/Rules → 第 2 层严格 TS 静态检查 → 第 3 层 Zod 运行时守卫 → 第 4 层自动化测试与 AI 安全门禁），标明每一层拦截哪类 AI 幻觉。
  2. `flowchart TD`：**Spec 驱动人机协作闭环工作流**（需求拆解写 Spec → 人类定契约 → AI 在护栏内生成实现与测试 → 自动门禁 + 独立对抗式 Review → 拦截打回或绿灯合入）。
- **高频报错 FAQ 预判（≥3 条）**：
  1. “我给 AI 写了很详细的 `AGENTS.md`，为什么它有时候还是偷偷塞 `as any` 或跳过测试？”（解释概率模型无硬约束力，必须配静态扫描 + CI 红灯强制阻断）。
  2. “Spec 写到多细才合适？是不是连每行 `for` 循环怎么写都要写进去？”（解释 Spec 只定**边界、契约、规则、不变量与验收用例**，把实现细节留给 AI）。
  3. “在同一个对话里让 AI 自己 Review 为什么总说‘代码很好’？”（解释上下文自我合理化偏差，示范开新会话 + 对抗式 Review 清单）。
  4. “不小心把 `.env` 或真实 Token 发给 AI 对话框了怎么办？”（解释立即轮换吊销凭证 + 配置 `.gitignore`/脱敏占位符规则）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① Vibe Coding vs Spec 驱动的核心差异与四层安全网职责；② 为什么“测试全绿”仍可能藏着永真测试或跨租户漏洞。
  - 排错/读代码题（2 题）：① 揪出一段 AI 生成全栈路由代码中的 3 处隐蔽缺陷（裸 `as` 强转、缺 `tenantSlug` 隔离、静默 `catch`）；② 诊断一段 AI 生成单测中的断言放水与过度 Mock 问题。
  - 动手拓展题（1 题）：在 `projects/p6-ai-spec-ops-platform/src/ai-governance/pr-security-gate.ts` 中新增一条规则代码 `"AI_HARDCODED_DISABLE_TLS"`，拦截禁用 HTTPS 证书校验的高危配置（`NODE_TLS_REJECT_UNAUTHORIZED` 设为 `"0"` 或 `rejectUnauthorized: false`），并补充对应单元测试。
- **本课 AI 辅助开发规范切入点**（本课即为 `ai-dev-standards-spec.md` 核心总成专题）：
  - 汇总全套课程从 Phase 0（苏格拉底助教）→ Phase 2–4（受约束结对）→ Phase 5–6（Spec + Rules + Automated Gate）的三阶段演进，提供可直接复制用于企业日常研发的《Spec 驱动实现模板》与《对抗式 PR Review 模板》。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识
- [x] 认知盲区共 4 条（≥ 3 条），且均说明了生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L41-D01`、`L41-D02`）与动手改错实验（共 4 组：2 组编译期 + 2 组运行期）
- [x] 本文件仅做分析设计，未越权编写正文或源码
