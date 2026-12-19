# Step 3 双视角自检评审报告：`L23` - `认证与安全基线：密码哈希、JWT 与 Refresh Token 机制`

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-03-backend-foundations/L23-auth-and-security-baseline/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`） |
| **视角 A 得分（弱基础自学者）** | `46 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `45 / 50`（要求：`>= 43`） |
| **总分** | `91 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲手执行全部校验命令并逐文件核对源码、文档与词汇表。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L23` | `PASS` | 退出码 `0`；`L23-D01` 与 `L23-D02` 的结构检查、零 `any` 扫描、`typecheck`、`start` 全绿 |
| 项目类型检查 | `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` | `PASS` | 退出码 `0`；`tsc --noEmit` 0 错误 |
| 项目自动化测试 | `pnpm --filter @ts-expert/p3-bookmark-api-service run test` | `PASS` | 退出码 `0`；`8 passed \| 1 skipped (9)`，`30 passed \| 1 skipped (31)` |
| Prisma Schema 校验 | `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate` | `PASS` | 退出码 `0`；`The schema at prisma\schema.prisma is valid` |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`demos/L23-*/README.md` 与真实源码 | `PASS` | Round 2 复核：`L23-D01`（108 行，改错实验 2 L74–76）与 `L23-D02`（115 行，改错实验 1 L47–51、实验 2 L85）及 `02-lesson.md` 全文行号、源码块、行数 100% 逐行一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/P3 增量 | `PASS` | 2 个 Demo、4 组改错实验、P3 认证与归属隔离 14 项增量均已落地 |
| 词汇表同步检查 | 核对 `docs/glossary.md`（L338–L347） | `PASS` | `01-analysis.md` 规划的 10 组 L23 新术语已 100% 入表 |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L23`、P3 `typecheck`、`test`（30 passed）、`db:validate` 均实测通过，退出码 `0` |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 正则扫描 `demos/L23-*/src/*.ts` 与 `projects/p3-bookmark-api-service/src/**/*.ts` 确认 0 处违规 `any`/`@ts-ignore`/`@ts-expect-error`，所有包均继承 `tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 10 组核心新术语均在 `02-lesson.md` 首次出现处提供人话解释并同步至 `docs/glossary.md`（仅 `OWASP` 建议补简短括号说明，记为 Minor） |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 无 `// ...省略` 跳跃片段，正文与 README 均有完整可执行命令与代码全貌（改错实验行号错位问题归入 `B8` 与 `A3` 严格追责） |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 配备 `L23-D01` 与 `L23-D02` 两个独立零外部依赖 Demo，共含 4 组 Break-It Lab 与真实预期输出 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 核心密码 `scrypt`+随机盐+`timingSafeEqual`、HS256 白名单防 `alg: none`、Refresh Token 哈希存库+轮换+整族吊销、BOLA 归属隔离与防枚举主链路正确（并发 TOCTOU 边界缺口记为 Major 在 `B4` 要求整改） |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 第 1–9 节完整覆盖目标与课前检查、痛点引入、概念精讲、Demo 与改错实验、底层原理、项目集成、4 条 FAQ、5 道带解析自测题、复盘/术语/AI 守则 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 2 复核：`R1-01`、`R1-02`、`R1-05` 已全部修复，正文与两个 Demo README 中的源码块、总行数、行号引用与真实文件 100% 一致（Round 1 触发记录保留于下方第 5、6 节） |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`46 / 50`，Round 2 复审）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | 亮点：第 3.1–3.4 节“榨汁机+食用色素”“防伪激光钢印透明塑封工作证”“15 分钟手环+剪角存根”“小区门禁 vs 自己家门锁” 4 组类比通俗贴切且均附带“类比边界提醒”，无陡峭跳跃。 |
| **A2** | 术语友好度与零隐含假设 | `10` | Round 2 复核（+1）：`02-lesson.md` L130 已为 `OWASP` 补充中文括号说明；10 组核心新术语全部首次即讲清并入 `docs/glossary.md`，全文零禁用傲慢句式。 |
| **A3** | 步骤完整度与操作防呆 | `9` | Round 2 复核（+2）：`L23-D01/README.md` L72、`L23-D02/README.md` L61/L75 及 `02-lesson.md` L193/L307/L323/L368/L488–508 全部与真实源码逐行对齐，零基础照做可 100% 复现。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | Round 2 复核（+1）：4 组改错实验行号准确无误，4 条 FAQ 精准命中 `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH`、`Bearer ` 前缀、并发刷新误杀整族与 Prisma `P1012`。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | 亮点：第 3.2 节 Mermaid `flowchart LR` 与第 3.3 节 `sequenceDiagram` 清晰直观；第 8 节 5 道阶梯题梯度合理（含 AI 中间件排错、BOLA 排错与 `change-password` 全设备踢下线设计），解析完整。 |

### 4.2 视角 B：资深企业架构师视角（`45 / 50`，Round 2 复审）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `9` | 亮点：第 5.1 节从“熵”的本质讲清密码慢哈希 vs Refresh Token 用 SHA-256 的原因；第 5.3 节登录防枚举兼顾统一报错文案与虚拟 `scrypt` 耗时补齐；第 5.4 节代码行数描述准确。 |
| **B2** | TypeScript 类型系统规范性 | `9` | Round 2 复核（+1）：`demos/L23-D02-jwt-tamper-and-refresh-rotation/src/index.ts` L52–62 补齐了 `payload` 非空对象与 `iat` 类型检查，构造字面量对象返回彻底消除 `as JwtPayload`；P3 全仓严格模式 + Zod 收窄零 `any`。 |
| **B3** | Demo 与项目工程可维护性 | `9` | Round 2 复核（+1）：`L23-D02/src/index.ts` 精简至 115 行（严格 `<= 120` 行），两个 Demo 极简单一职责；P3 分层与 `AuthPrismaClient` 结构化契约清晰易测。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | Round 2 复核（+2）：① `AuthRepository` 升级为原子条件消费 `revokeRefreshTokenIfActive`（Prisma `updateMany({ where: { id, revokedAt: null } })` 返回 `count === 1`），`AuthService.refresh` L161–172 彻底堵死并发重放 TOCTOU 漏洞，且 `app.test.ts` L173–205 补齐 `Promise.all` 双并发竞态测试；② `password.ts` L13–15/L68–87 补齐 `isPowerOfTwo(n)` 与 `N`/`r`/`p` 安全范围校验及对应单测。 |
| **B5** | AI 协作规范融合自然度 | `9` | 亮点：第 9 节《AI 认证代码 6 条安全红线审查清单》紧扣阶段二成长期与安全审计需求，可直接复制到实际项目 Code Review 中使用。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**。请 Step 2 逐条修复全部 `Blocker` 与 `Major` 问题（并建议一并处理 `Minor` 项），重新运行全套校验命令后提交 Round 2 复审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | **`Blocker`** | `视角A` | `demos/L23-D01-password-hash-and-timing/README.md` L72；`lessons/.../02-lesson.md` L193、L307、L323 | `L23-D01` 改错实验 2 错写行号为 `72–74`（真实 `src/index.ts` 中 `if (derived.length !== expected.length)` 在第 `74–76` 行，第 `72` 行是 `const derived` 声明），且 `02-lesson.md` 声称总行数 `106`（实际 `108`）与注释引用 `71–75`（实际 `73–76`）不一致 | 将 `L23-D01/README.md` 与 `02-lesson.md` 中所有行号与总行数与真实 `demos/L23-D01-password-hash-and-timing/src/index.ts` 逐行对齐（`108` 行、`74–76` 行），并实际按修改后的行号复核改错实验能触发 `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH` |
| `R1-02` | **`Blocker`** | `视角A` + `视角B` | `demos/L23-D02-jwt-tamper-and-refresh-rotation/src/index.ts`（全文件 123 行，L57–64）；`demos/L23-D02-.../README.md` L75；`02-lesson.md` L368、L370–494、L512、L516 | ① `L23-D02/src/index.ts` 共 123 行，超出 `<= 120` 行约定，而正文 L368 误标 120 行；② 改错实验 2 错写第 `90` 行（实际为注释，`this.revokeFamily(rec.familyId);` 在第 `91` 行）；③ `verifyHs256Jwt` L57–64 未判 `payload` 非 `null` 对象且漏检 `iat` 便使用 `as Partial<JwtPayload>` 与 `as JwtPayload` | 重构 `L23-D02/src/index.ts`：① 补全 `typeof payload === "object" && payload !== null` 与 `typeof iat === "number"` 校验，构造纯对象返回以消除 `as JwtPayload` 断言；② 将全文件精简至 `<= 120` 行；③ 同步更新 `02-lesson.md` 完整源码块、总行数、行号说明及 `L23-D02/README.md` 改错实验行号，做到 100% 逐行一致 |
| `R1-03` | **`Major`** | `视角B` | `projects/p3-bookmark-api-service/src/repositories/auth-repository.ts`、`prisma-auth-repository.ts`、`services/auth-service.ts` L133–164 及相关测试 | `AuthService.refresh` 先查 `revokedAt === null` 再无条件 `markRefreshTokenRevoked(id, now)`，并发重放同一有效 Refresh Token 时存在 TOCTOU 竞态窗口，可能双双签发新令牌绕过单次使用与重放检测 | 将仓储方法升级为原子条件消费 `revokeRefreshTokenIfActive(id: string, revokedAt: Date): Promise<boolean>`（`PrismaAuthRepository` 使用 `updateMany({ where: { id, revokedAt: null }, data: { revokedAt } })` 返回 `count === 1`；`InMemoryAuthRepository` 原子判断 `revokedAt === null`）；在 `AuthService.refresh` 中若返回 `false` 则立即吊销整族 `familyId` 并抛 `401 TOKEN_REUSE_DETECTED`；补充并发/原子消费单元测试验证 |
| `R1-04` | **`Major`** | `视角B` | `projects/p3-bookmark-api-service/src/security/password.ts` L59–86 & `password.test.ts` | `verifyPassword` 仅检查 `n > 0` 为整数，若存库字符串含非法 `N`（如非 2 的幂 `N = 3` 或过大成本参数），`scryptAsync` 会抛出 `ERR_CRYPTO_SCRYPT_INVALID_PARAMETER` 导致登录接口 `500` 崩溃 | 在 `verifyPassword` 中校验 `N` 为安全范围内的 2 的幂（如 `n >= 1024 && n <= 131_072 && (n & (n - 1)) === 0`）并限制 `r`/`p` 合理上限，异常参数返回 `false`；在 `password.test.ts` 中新增非法 `N` 参数（如 `scrypt$3$8$1$...`）安全返回 `false` 的断言 |
| `R1-05` | **`Minor`** | `视角A` + `视角B` | `lessons/.../02-lesson.md` L130、L541 | ① L130 首次出现 `OWASP` 未加简短中文解释；② L541 声称 P3 手写 HS256 为“70 行”，与真实 `src/security/jwt.ts`（全文件 136 行，HS256 部分约 120 行）数字不符 | ① L130 补括号说明“OWASP（国际权威 Web 安全非营利组织）”；② L541 将“70 行”修正为准确描述（如“约 120 行”或“130 余行”） |

---

## 6. 历史轮次迭代与整改核验追踪表

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `1` | `42` | `41` | `83` | 初审触发 `B8`（Demo 行号/行数与真实源码脱节），且 `A3=7`、`B4=7` 未达标；开出 `R1-01`~`R1-05` 修改单打回 Step 2 整改 |
| `Round 2` | **`PASSED`** | `0` | `46` | `45` | `91` | 全部 5 项核销完毕：`R1-01` 已修复（`L23-D01` 108 行与 L74–76 对齐）；`R1-02` 已修复（`L23-D02` 压缩至 115 行、消除 `as JwtPayload` 且 L47–51/L85 与文档逐行一致）；`R1-03` 已修复（`revokeRefreshTokenIfActive` 原子条件消费 + `Promise.all` 双并发竞态测试通过）；`R1-04` 已修复（`password.ts` 补齐 `isPowerOfTwo(n)` 与 `N/r/p` 安全范围守卫及单测）；`R1-05` 已修复（补全 `OWASP` 解释与 L533 行数说明）。重跑 `verify:lesson -- L23`、`typecheck`、`test`（30 passed）、`db:validate` 全部退出码 `0` |
