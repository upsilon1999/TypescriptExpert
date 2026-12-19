# Step 3 双视角自检评审报告：`L24` - `OpenAPI 契约文档与后端集成测试闭环（P3 验收）`

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-03-backend-foundations/L24-openapi-and-integration-testing/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；Round 1 的 `B4`、`B8` 均已清零） |
| **视角 A 得分（弱基础自学者）** | `47 / 50`（要求：`>= 43`） |
| **视角 B 得分（资深企业架构师）** | `47 / 50`（要求：`>= 43`） |
| **总分** | `94 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲手运行全部检查并逐文件核对，未转述前序口头结果。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L24` | `PASS` | 退出码 `0`；`L24-D01`（`typecheck` + `start`）与 `L24-D02`（`typecheck` + `test` 3/3 + `start`）全绿 |
| Prisma Schema 校验 | `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p3-bookmark-api-service run db:validate` | `PASS` | 退出码 `0`；`The schema at prisma\schema.prisma is valid` |
| 项目严格类型检查 | `pnpm --filter @ts-expert/p3-bookmark-api-service run typecheck` | `PASS` | 退出码 `0`；`tsc --noEmit` 0 报错 |
| 项目自动化测试 | `pnpm --filter @ts-expert/p3-bookmark-api-service run test` | `PASS` | 退出码 `0`；`Test Files 10 passed \| 2 skipped (12)`，`Tests 34 passed \| 2 skipped (36)` |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md`、`demos/*/README.md` 与真实源码 | `PASS` | Round 2 复核：`02-lesson.md` 已消除全部 `// ...` 省略，第 527–605 行与 `src/plugins/openapi.ts` 第 98–174 行逐行一致；两个 Demo README 与正文全部总行数及行号 100% 对齐；`openapi.test.ts` 全量校验与正文一致 |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/项目增量 | `PASS` | Round 2 复核：2 个 Demo、4 组改错实验与 P3 全部 10 项文件改动 100% 落地；`bookmark-api.e2e.test.ts` 已补齐真实登录、重放旧令牌 `401 TOKEN_REUSE_DETECTED` 整族吊销与登出后失效验证 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 是否已登记本课新术语 | `PASS` | 已登记全部 9 条 `L24` 新术语（`docs/glossary.md` 第 348–356 行） |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `verify:lesson -- L24`、`db:validate`、`typecheck`、`test`（34 passed, 2 skipped）全部实测退出码 `0`，且实测终端输出与正文预期输出一致 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `demos/L24-D01/tsconfig.json`、`demos/L24-D02/tsconfig.json` 与 `projects/p3-bookmark-api-service/tsconfig.json` 均继承 `tsconfig.base.json`；全量审阅新增/修改 `.ts` 文件，未发现 `: any`、`as any` 或 `@ts-ignore` |
| **B3** | 未解释的专业术语闯入 | `PASS` | 9 个新术语均在 `02-lesson.md` 第 3 节首次出现处给出人话解释并同步写入 `docs/glossary.md` 第 348–356 行；`AJV` 在第 3.2 节第 75 行给出解释；全文无禁用傲慢句式 |
| **B4** | 操作或代码步骤跳跃 | `PASS` | Round 2 复核：`02-lesson.md` 第 527–605 行已完整贴出 `src/plugins/openapi.ts` 第 98–174 行，第 743–771 行题 3 参考答案已补全完整 `app.inject(...)` 与断言，全文零 `// ...` 省略 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | 已建 `L24-D01` 与 `L24-D02` 两个零外部数据库依赖的独立 Demo，均含 `README.md`、预期输出与各 2 组（共 4 组）Break-It Lab |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | Fastify 封装、`onRoute` 顺序、`light-my-request` 机制与安全基线（`bearerAuth`、BOLA `404`、RFC 7807）均表述准确无反模式 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 完整包含 1 课前检查、2 痛点引入、3 概念与图解、4 Demo 与改错实验、5 底层原理、6 项目集成验收、7 FAQ（4 条）、8 阶梯自测（5 题含解析）、9 复盘/术语/AI 守则/下节预告 |
| **B8** | 文档内容与真实代码/输出脱节 | `PASS` | Round 2 复核：`02-lesson.md` 与 `D01/README.md`、`D02/README.md` 的总行数（124/43/59/48）及精确行号（实验 1B 第 88 行、实验 2B 第 14 行、拆解第 32–39/51–67/99 行）已 100% 对齐真实文件；`openapi.test.ts` 全量校验 6 受保护 + 5 公开端点与正文描述一致 |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`47 / 50`，Round 2 最新）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `10` | Round 2（+1）：第 3.4 节第 122 行已补齐 `TRUNCATE ... CASCADE` 通俗括号解释；痛点切入自然，3 组生活类比精准且均附边界提醒。 |
| **A2** | 术语友好度与零隐含假设 | `10` | Round 2（+1）：第 4.1 节第 292 行已补齐“过深交叉类型推导”通俗括号说明；9 条新术语首次即解释并入 `docs/glossary.md`（第 348–356 行），全文零傲慢禁句。 |
| **A3** | 步骤完整度与操作防呆 | `9` | Round 2（+3）：彻底消除所有 `// ...` 省略，全部行数与改错实验精确行号（第 88 行、第 14 行等）100% 对齐真实文件，零基础照做可 100% 复现。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | Round 2（+1）：4 组 Break-It Lab 行号与预期输出/报错关键词全部精确匹配，4 条 FAQ 直击实战高频坑。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | Round 2（+1）：第 8 节题 3 参考答案（第 743–771 行）已补全完整代码；2 张 Mermaid 图规范清晰，自测与复盘闭环完整。 |

### 4.2 视角 B：资深企业架构师视角（`47 / 50`，Round 2 最新）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `10` | Round 2（+1）：Fastify 5 + AJV 冲突、`fp()` 封装树与 `light-my-request` 原理剖析透彻，`openapi.test.ts` 全量安全声明断言与正文描述 100% 吻合。 |
| **B2** | TypeScript 类型系统规范性 | `10` | Round 2（+1）：零违规 `any`，严格类型守卫与模块扩充规范；`prisma-e2e.pg.test.ts` 第 92 行已改为复用 `paginatedBookmarksResponseSchema.parse(...)`。 |
| **B3** | Demo 与项目工程可维护性 | `9` | Round 2（+1）：`D01/README.md` 与 `D02/README.md` 行数/行号全部与源码对齐，Demo 极简克制，P3 分层与命名完全符合 `project-spec.md`。 |
| **B4** | 企业级工程习惯与边界安全 | `9` | Round 2（+2）：`bookmark-api.e2e.test.ts` 已补齐登录（第 38–49 行）、重放旧令牌 `401 TOKEN_REUSE_DETECTED` 整族吊销与登出后失效闭环（第 148–181 行）；`openapi.test.ts`（第 68–97 行）已全量覆盖 6 个受保护 + 5 个公开端点的安全声明。 |
| **B5** | AI 协作规范融合自然度 | `9` | 维持 9 分：第 9 节绿灯 Prompt 具体可操作，红灯禁令精准防范“放宽断言改绿”与“手写假 YAML”两大 AI 陷阱。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**，Step 2 必须逐条修复所有 `Blocker` 与 `Major` 问题（建议顺手一并修复 `Minor`），重跑全部验证命令后再提交 Round 2 复审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角A` | `02-lesson.md` 第 6 节第 526–548 行（第 545 行）；第 8 节题 3 第 686–704 行（第 696、701 行） | 触发 **B4 红线**：代码块中出现 `// ...` 省略，且第 545 行指向的 `src/plugins/openapi.ts 第 125-169 行` 行号错误（实际 `transform` 在第 132–173 行） | 1. 在第 6 节完整贴出 `src/plugins/openapi.ts` 的 `swagger` 注册与完整 `transform` 实现（与真实文件第 98–174 行 100% 一致，删除 `// ...`）；2. 在第 8 节题 3 参考答案的两个 `it(...)` 中补全完整的 `app.inject(...)` 与 `expect(res.statusCode).toBe(201)` 代码，彻底消除 `// ...` |
| `R1-02` | `Blocker` | `视角A/B` | `02-lesson.md` 第 162、292–294、312、352、400、478 行；`demos/L24-D01/README.md` 第 45、47–49、71 行；`demos/L24-D02/README.md` 第 53–55 行 | 触发 **B8 红线**：文件总行数与精确行号多处偏移，其中实验 1B（第 312 行指第 86 行实为 `title`，`createdAt` 在第 88 行）与实验 2B（第 478 行指第 13 行实为 `url`，`payload` 在第 14 行）会直接误导学员改错行 | 逐一校对并修正全部行数与行号：`D01/src/index.ts` 为 `124 行`（第 `32–39`、`51–67`、`99`、`88` 行；README 对应 `18–39`、`41–97`、`99–121`、`84–89` 行）；`D02/src/app.ts` 为 `43 行`、`index.ts` 为 `59 行`（`payload` 在第 `14` 行）、`index.test.ts` 为 `48 行` |
| `R1-03` | `Major` | `视角B` | `projects/p3-bookmark-api-service/src/integration/bookmark-api.e2e.test.ts` 第 26 行、第 125–141 行 | 用例 1 标题承诺覆盖“登录”但实际未调用 `POST /api/auth/login`；第 125 行注释称“登出后旧令牌失效”但调用 `logout` 后未发二次 `/api/auth/refresh` 断言 `401`，且未验证重放旧 Refresh Token 吊销整族 | 在用例 1 中补全：① 注册后用正确邮箱/密码调用 `POST /api/auth/login` 并用 `authSessionResponseSchema.parse` 校验；② 在第 8 步登出后，用被吊销的 `rotated.refreshToken` 再次请求 `POST /api/auth/refresh`，断言状态码 `401` 且 `content-type` 为 `PROBLEM_JSON_CONTENT_TYPE`（并可补充重放已轮换旧令牌触发整族吊销的断言） |
| `R1-04` | `Major` | `视角B` | `projects/p3-bookmark-api-service/src/openapi.test.ts` 第 68–71 行；`02-lesson.md` 第 551 行 | 测试仅抽查了 3 个受保护路由的 `security` 声明，与 `02-lesson.md` 第 551 行“受保护路由全部声明了 `security: [{ bearerAuth: [] }]`”不符，契约门禁有遗漏 | 在 `openapi.test.ts` 中循环校验全部 6 个受保护端点（`GET /api/auth/me` 及 5 个 `/api/bookmarks/*`）的 `security` 均为 `[{ bearerAuth: [] }]`，同时校验 5 个公开端点（`/health` 及 `register`/`login`/`refresh`/`logout`）的 `security` 为 `undefined` |
| `R1-05` | `Minor` | `视角A` | `02-lesson.md` 第 3.4 节第 122 行、第 4.1 节第 292 行 | `TRUNCATE ... CASCADE` 与“过深交叉类型推导”缺少简短人话注释，弱基础学员初读略感生硬 | 分别补充一句括号人话解释（如“一次性快速清空整张表及其外键关联子表数据”、“避免 TypeScript 推断路由泛型时报类型嵌套过深”） |
| `R1-06` | `Minor` | `视角B` | `projects/p3-bookmark-api-service/src/integration/prisma-e2e.pg.test.ts` 第 91 行 | 使用手写泛型断言 `listRes.json<{ items: { id: string }[] }>()` 而非复用本课强调的 Zod 出参契约 Schema | 改为 `paginatedBookmarksResponseSchema.parse(listRes.json())` 并断言 `items.map((x) => x.id)` 等于 `[created.id]` |

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `2` | `40` | `42` | `82` | 触发 B4（`02-lesson.md` 存在 `// ...` 省略）与 B8（Demo 行数/改错实验精确行号偏移、OpenAPI 断言范围与正文不符）；另有 2 项 Major（E2E 测试缺登录与登出后 401 断言、OpenAPI `security` 断言未全覆盖）与 2 项 Minor，打回 Step 2 整改 |
| `Round 2` | `PASSED` | `0` | `47` | `47` | `94` | 逐条核销 Round 1 全部 6 项问题：`R1-01` 已修复（`02-lesson.md` 第 527–605 行与第 743–771 行零 `// ...`）、`R1-02` 已修复（正文与 D01/D02 README 全部行数/行号 100% 吻合）、`R1-03` 已修复（`bookmark-api.e2e.test.ts` 补齐登录、重放 `TOKEN_REUSE_DETECTED` 整族吊销与登出后 401 断言）、`R1-04` 已修复（`openapi.test.ts` 全量校验 6 受保护 + 5 公开端点）、`R1-05` 已修复（补齐两处括号人话解释）、`R1-06` 已修复（`prisma-e2e.pg.test.ts` 复用 Zod 出参契约）；重跑 `verify:lesson -- L24`、`db:validate`、`typecheck`、`test`（34 passed, 2 skipped）全部退出码 `0`，裁决 **`PASSED`** |
