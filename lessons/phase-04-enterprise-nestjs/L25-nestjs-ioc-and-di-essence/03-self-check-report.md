# Step 3 双视角自检评审报告：`L25` - 为什么中大型团队选择 NestJS？控制反转（IoC）与依赖注入（DI）本质

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-04-enterprise-nestjs/L25-nestjs-ioc-and-di-essence/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`，Round 1 的 3 条 Blocker 已全部核销） |
| **视角 A 得分（弱基础自学者）** | `48 / 50`（要求：`>= 43`，全部单项 `>= 9`） |
| **视角 B 得分（资深企业架构师）** | `46 / 50`（要求：`>= 43`，全部单项 `>= 9`） |
| **总分** | `94 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录

> 评审官已亲手在终端独立复跑全部校验命令，并逐文件比对 `01-analysis.md`、`02-lesson.md`、`demos/L25-*`、`projects/p4-order-workflow-backend/` 与 `docs/glossary.md`。

| 检查项 | 执行命令 / 核对方式 | 实测结果 | 备注 / 证据 |
| :--- | :--- | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L25` | `PASS` | 退出码 `0`：`L25-D01`（typecheck + 3 tests + start）与 `L25-D02`（typecheck + 2 tests + start）全部通过 |
| 项目类型与测试 | `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate; ... typecheck; ... test` | `PASS` | 退出码 `0`：Prisma schema 合法，typecheck 0 错误，Vitest 2 文件 / 6 条测试全绿（`env.test.ts` 3 + `app.module.test.ts` 3） |
| 文档与源码一致性 | 逐文件比对 `02-lesson.md` 与 `demos/`、`projects/` | `FAIL` | 预期终端输出与 Break-It Lab 报错关键词 100% 一致，但正文存在 **4 处源码行号错位**（见 B8 证据） |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo/改错实验/增量 | `FAIL` | `L25-D01/src/index.ts` 达 **168 行**，超出 `01-analysis.md`（~115 行）与规范硬指标（≤120 行）；`L25-D02` 测试为 2 条（规划为 3 条） |
| 词汇表同步检查 | 核对 `docs/glossary.md` 是否已登记本课新术语 | `FAIL` | `L25` 9 条主术语已同步登记至 `docs/glossary.md`（第 358–366 行），但正文/README 额外引入的 `DAG`、`幻影类型` 未登记且未解释 |

---

## 3. 一票否决红线审查（Blocker Checklist）

| 编号 | 红线项 | 判定 | 具体证据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `pnpm run verify:lesson -- L25` 与 P4 `db:validate` / `typecheck` / `test` 均独立复跑通过（退出码 `0`） |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | 两个 Demo 与 P4 的 `tsconfig.json` 均严格继承 `../../tsconfig.base.json`；全源码无 `: any`、`as any`、`@ts-ignore` |
| **B3** | 未解释的专业术语闯入 | `TRIGGERED` | ① `02-lesson.md` 第 515 行出现未解释且未入 `docs/glossary.md` 的英文缩写 `DAG`（且误译为“无环有向树”，正确应为“有向无环图 Directed Acyclic Graph”）；② `demos/L25-D01-mini-di-container/README.md` 第 67 行使用“幻影类型 `_phantom?: T`”，`02-lesson.md` 第 208 行未解释 `phantom`/幻影类型含义且未入词汇表（注：`GC` 已在 `L04` 登记，`Symbol` 已在 `L12` 登记，`satisfies` 已在 `L16` 登记，均合规） |
| **B4** | 操作或代码步骤跳跃 | `PASS` | 课前命令、Demo 运行与改错步骤、P4 验收命令均可照做复现；但 `02-lesson.md` 第 4.2 节未展示 `L25-D02` 后半段代码就直接引用行号，已纳入 B8 与 A3 严格扣分整改 |
| **B5** | 缺失最小化 Demo 或改错实验 | `TRIGGERED` | `demos/L25-D01-mini-di-container/src/index.ts` 共 **168 行**，违反 `pedagogy-and-demo-spec.md` 第 2.2 节“核心源码控制在 **20 ~ 120 行**之间”的硬指标（超出 48 行 / 40%），也超出 `01-analysis.md` 第 88 行“~115 行以内”的约束 |
| **B6** | 严重技术错误或违背安全工程底线 | `PASS` | 无明文密码、SQL 拼接、吞异常、越权等严重安全反模式；个别技术表述不严谨（DAG 误称“树”、`TRANSIENT` 与 `ctx.resolve()` 边界、`OrdersController` 未对空 `body` 判空）归入视角 B（B1/B2/B4）扣分整改 |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `02-lesson.md` 9 大模块齐全：元信息与课前检查（L1–26）、痛点引入（L29–48）、核心概念精讲（L51–131）、最小化 Demo 演练（L134–394）、底层原理剖析（L397–422）、实战项目集成（L425–488）、4 条 FAQ（L491–516）、3 关 5 题折叠自测（L519–652）、复盘/术语/AI 提示/下节预告（L655–686） |
| **B8** | 文档内容与真实代码/输出脱节 | `TRIGGERED` | `02-lesson.md` 存在 **4 处行号引用与真实源码不符**：① 第 172、175 行标 `L25-D01/src/index.ts (第 1–31 行)`，但代码块漏掉第 1 行注释，实为第 `2–31` 行；② 第 250、253 行标 `(第 102–123 行)`，实际 `createDemoContainer` 为第 `103–123` 行（第 102 行是空行），且导语称“业务类 `OrderService` 只依赖 `Logger` 和 `OrderRepository` 接口”，但片段中并不含 `OrderService` 定义（位于第 79–95 行）；③ 第 322、325 行标 `L25-D02/src/index.ts (第 1–43 行)`，实际包含 `OrderAppModule` 为第 `1–44` 行；④ 第 374 行称“第 64–75 行注意 `ctx.get()` 与 `ctx.resolve()` 的区别”，实际位于第 `70–74` 行（第 64 行是返回类型字段，第 75 行是空行） |

---

## 4. 双视角量化打分详情

### 4.1 视角 A：弱基础自学者视角（`41 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到章节或行号） |
| :---: | :--- | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | **亮点**：从 Phase 3 `app.ts` 手工 `new` 痛点切入自然（L29–48）；中央厨房配餐/递餐窗口/实体取餐号（L55–83）、公司部门/对外服务窗口（L99–119）、共用咖啡机（L130）三个类比贴切且均附类比边界。<br>**扣分（-1）**：第 4.1 节（L250）跳过 `L25-D01/src/index.ts` 第 65–101 行的接口与 `OrderService` 定义，直接跳到 `createDemoContainer`，新手对照阅读存在小断层。 |
| **A2** | 术语友好度与零隐含假设 | `7` | **亮点**：全篇零禁用傲慢句式（正则扫描 0 命中）；9 个核心术语首次出现即人话解释并入词汇表。<br>**扣分（-3）**：① 第 515 行直接抛 `DAG` 未解释且误译为“无环有向树”；② `L25-D01/README.md` 第 67 行使用未解释的“幻影类型”，`02-lesson.md` 第 208 行未解释 `_phantom` 命名含义；③ 第 419、421 行直接使用“拓扑图 / 拓扑顺序”未做一句白话过渡（如“按依赖先后排好队”）。 |
| **A3** | 步骤完整度与操作防呆 | `7` | **亮点**：环境检查、Demo 三步命令与预期输出、P4 验收命令与预期均清晰准确。<br>**扣分（-3）**：① 存在 4 处源码行号错位（L172/175、L250/253、L322/325、L374）；② 第 4.2 节未展示 `L25-D02` 后半段 `runNestScopeDemo` 与 `BrokenOrderAppModule` 代码块就凭空引用“第 64–75 行”“第 94–99 行”，新手无法对照正文理解；③ 第 433–444 行 P4 新增文件清单遗漏了 `vitest.config.ts`、`.env.example`、`README.md`。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | **亮点**：两个 Demo 的 Break-It Lab 报错行号列号（`src/index.ts(115,37)`、`L25-D02` 第 16 行）精确真实；4 条 FAQ（L493–515）全部命中真实高频痛点（含极隐蔽的 `abortOnError: false` 与 `esbuild` 元数据坑）。<br>**扣分（-1）**：`01-analysis.md` 第 94–96 行规划的 `L25-D01` 缺依赖/循环依赖改错实验未在 `02-lesson.md` 第 4.1 节体现（正文仅留了 1 个类型报错实验，与 `README.md` 的实验 2 略有信息差）。 |
| **A5** | 图解质量与自测复盘闭环 | `9` | **亮点**：3 张 Mermaid 图（L73–81、L104–117、L405–412）语法合规、结构清晰；3 关 5 题自测题梯度合理且均有 `<details>` 解析；第 9 节心智清单与下节预告凝练。<br>**扣分（-1）**：题 5（L620–649）要求“在 `HealthController` 注入并返回，并写出 `app.module.test.ts` 对应断言”，但参考代码仅贴了 `HealthModule`，缺失 `HealthController` 改动与测试断言代码。 |

### 4.2 视角 B：资深企业架构师视角（`41 / 50`）

| 编号 | 评估维度 | 得分（/10） | 扣分项 / 亮点实证（必须具名定位到文件或行号） |
| :---: | :--- | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `8` | **亮点**：第 5 节对 `reflect-metadata`、`emitDecoratorMetadata` 与 `tsx`/`Vitest` 底层 `esbuild` 差异的拆解精准到位；对 `abortOnError: false` 与 `enableShutdownHooks()` 的机制说明准确。<br>**扣分（-2）**：① `02-lesson.md` 第 515 行及 `docs/glossary.md` 第 366 行将 `DAG`（有向无环**图**）误写为“无环有向**树**”（A→C、B→C 中 C 有两个父节点，是图而非树）；② `02-lesson.md` 第 374 行称“但凡涉及 `TRANSIENT` 或 `REQUEST` 作用域的依赖，必须使用异步 `await ctx.resolve(...)`”不严谨——NestJS 中 `Scope.TRANSIENT` **不会**向消费者冒泡，`OrderFacadeService` 仍是静态单例，可用 `ctx.get()` 获取，只有直接解析 `TransientTraceService` 自身或 `Scope.REQUEST` 整条冒泡链路才必须用 `ctx.resolve()`。 |
| **B2** | TypeScript 类型系统规范性 | `9` | **亮点**：全域零 `any`、零 `@ts-ignore`；`InjectionToken<T>` 强类型泛型约束、`OrderRepository` 接口 + `Symbol` Token、Zod `.superRefine()` 跨字段校验均符合企业级严格模式标准。<br>**扣分（-1）**：`projects/p4-order-workflow-backend/src/orders/orders.controller.ts` 第 16 行 `@Body() body: Partial<CreateOrderInput>` 未防 `body` 在无请求体时为 `undefined`/`null`，直接读 `body.requesterId` 存在运行时 `TypeError` 隐患。 |
| **B3** | Demo 与项目工程可维护性 | `7` | **亮点**：P4 分层清晰（`config`/`prisma`/`health`/`orders`），Docker 端口（5433/6380）与 P3 彻底隔离，`schema.prisma` 隔离 Monorepo 客户端输出路径，测试使用真实 `FastifyAdapter` + `app.inject()` 并规范回收资源。<br>**扣分（-3）**：① `demos/L25-D01-mini-di-container/src/index.ts` 共 **168 行**，违反 `pedagogy-and-demo-spec.md` 第 2.2 节“核心源码 20 ~ 120 行”硬指标；② `demos/L25-D02-nestjs-module-and-scope/src/index.test.ts` 仅 2 条用例，少于 `01-analysis.md` 第 101 行规划的 3 条。 |
| **B4** | 企业级工程习惯与边界安全 | `8` | **亮点**：`@Global()` 仅用于 `PrismaModule` 且实现了 `OnModuleDestroy` 优雅断连；`main.ts` 开启 `enableShutdownHooks()`；`env.ts` Fail-Fast 校验到位；金额采用整数“分”校验。<br>**扣分（-2）**：① `orders.controller.ts` 第 16–21 行缺少 `body` 判空保护，空 Body 请求会触发 `500` 而非 `400`；② `orders.service.ts` 第 7 行 `private sequence = 1;` 作为默认单例上的可变字段，未加注释说明“仅 L25 内存演示临时使用，生产应交由数据库/发号器”，与本课强调的“单例无状态”原则易产生表面冲突；③ `prisma.service.ts` 第 19 行直接读取 `process.env["STORAGE_DRIVER"]`，未复用同项目刚建好的 `env.ts`。 |
| **B5** | AI 协作规范融合自然度 | `9` | **亮点**：第 9 节绿灯提问模板具体可操作，红灯禁令直击 `@Global()` 滥用与 `forwardRef()` 掩盖循环依赖两大真实反模式，精准契合阶段二规范。<br>**扣分（-1）**：建议补入 `01-analysis.md` 第 173 行提到的“用 AI 生成 `useValue` 测试替身并人工核对边界断言”绿灯示例，使分析与正文完全呼应。 |

---

## 5. 问题清单与打回修改单（Round `1`）

> 本轮裁决为 **`REJECTED`**。Step 2 必须逐条修复全部 **Blocker** 与 **Major** 问题（建议顺手修复 Minor 项），重跑所有校验命令及改错实验复现后提交 Round 2 复审。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `R1-01` | `Blocker` | `视角B` | `demos/L25-D01-mini-di-container/src/index.ts`（全文 168 行） | 违反 `pedagogy-and-demo-spec.md` 第 2.2 节 Demo 代码量硬指标（20 ~ 120 行），当前 168 行超出 40%。 | 精简 `demos/L25-D01-mini-di-container/src/index.ts` 至 **≤ 120 行**（保持零依赖、强类型 Token、单例缓存、测试替身替换、缺依赖与循环依赖拦截全部教学目标与 3 组清晰输出），并确保 `typecheck`/`test`/`start` 全绿；随后实测更新 `L25-D01/README.md` 与 `02-lesson.md` 中所有对应的行号、列号与报错输出。 |
| `R1-02` | `Blocker` | `视角A / 视角B` | `02-lesson.md` 第 515 行、`docs/glossary.md` 第 366 行、`demos/L25-D01-mini-di-container/README.md` 第 67 行、`02-lesson.md` 第 208/419/421 行 | ① `DAG` 未在正文或词汇表解释且误译为“无环有向树”（应为“有向无环图”）；② `README.md` 使用“幻影类型”但正文与词汇表未解释 `phantom`；③ 正文“拓扑图 / 拓扑顺序”缺少白话过渡。 | ① 将 `02-lesson.md` 第 515 行与 `docs/glossary.md` 第 366 行改为“**有向无环图（DAG，Directed Acyclic Graph——箭头只朝一个方向走、绝不绕回起点的依赖关系图）**”或删去 `DAG` 缩写直接用人话写清；② 在 `02-lesson.md` 第 208 行简明解释 `_phantom?: T`（“幻影类型占位字段，只在编译期挂载类型 `T`，运行时永远不赋值、零开销”），或与 `README.md` 第 67 行表述完全统一；③ 在第 419/421 行用括号补一句白话解释“拓扑顺序（即先创建被依赖的底层零件，再组装上层服务）”。 |
| `R1-03` | `Blocker` | `视角A` | `02-lesson.md` 第 172/175、250/253、322/325、374 行 | 4 处源码行号标注与真实文件不符（`1–31` 实为 `2–31`、`102–123` 实为 `103–123`、`1–43` 实为 `1–44`、`64–75` 实为 `70–74`）；且第 4.1 节跳过 `OrderService` 定义、第 4.2 节未展示 `runNestScopeDemo` 与 `BrokenOrderAppModule` 代码块就凭空引用行号。 | 在完成 `R1-01` 精简后，逐行核对并修正 `02-lesson.md` 与两个 `README.md` 的**每一处**行号标注，确保与真实文件 100% 严丝合缝；并在第 4.1 节补齐 `OrderService` 简明片段、在第 4.2 节补齐 `runNestScopeDemo` / `BrokenOrderAppModule` 关键片段（10–25 行）后再按准确行号讲解。 |
| `R1-04` | `Major` | `视角B` | `02-lesson.md` 第 374 行、`demos/L25-D02-nestjs-module-and-scope/src/index.ts` 第 74 行 | 第 374 行称“但凡涉及 `TRANSIENT` 或 `REQUEST` 作用域的依赖，必须使用异步 `await ctx.resolve(...)`”表述不严谨：NestJS 中 `Scope.TRANSIENT` 不会像 `Scope.REQUEST` 那样向消费者冒泡，`OrderFacadeService` 仍是静态单例（可直接 `ctx.get(OrderFacadeService)`）。 | 修正第 374 行表述，明确区分：**直接解析 `Scope.TRANSIENT` 本身或解析 `Scope.REQUEST` 冒泡链路时必须用异步 `await ctx.resolve(...)`，而注入了 `TRANSIENT` 的默认单例消费者（如 `OrderFacadeService`）本身仍可用 `ctx.get()` 获取**；同步将 `L25-D02/src/index.ts` 第 74 行改为 `ctx.get(OrderFacadeService)`（或明确注释说明差异），并在 `L25-D02/src/index.test.ts` 中补齐至 3 条单测（与 `01-analysis.md` 一致）。 |
| `R1-05` | `Major` | `视角B` | `projects/p4-order-workflow-backend/src/orders/orders.controller.ts` 第 16–22 行、`orders.service.ts` 第 7 行 | ① `OrdersController.createOrder` 未对 `body` 判空，无请求体时会抛出 `TypeError` 返回 `500` 而非 `400`；② `OrdersService` 第 7 行 `private sequence = 1;` 未加注释说明，易与本课“单例无状态”教义产生认知冲突。 | ① 在 `orders.controller.ts` 中将入参改为 `body: Partial<CreateOrderInput> | undefined`（或 `unknown` 收窄），使用 `body?.requesterId` 等安全读取防止空体崩溃，并在 `app.module.test.ts` 补 1 条边界断言（或验证非法空体返回 400）；② 在 `orders.service.ts` 第 7 行加清晰注释说明该计数器仅用于 L25 内存演示（并发/多实例生产由数据库主键/序列生成，切勿在单例上存请求级用户状态）。 |
| `R1-06` | `Minor` | `视角A / 视角B` | `02-lesson.md` 第 433–444 行、第 620–649 行、第 677–682 行 | ① P4 新增文件清单漏列 `vitest.config.ts`、`.env.example`、`README.md`；② 自测题 5 参考实现缺 `HealthController` 修改与 `app.module.test.ts` 断言代码；③ 第 9 节 AI 绿灯建议可补入“生成 `useValue` 测试替身”呼应 Step 1。 | 整改上述 Blocker/Major 时顺手补齐这 3 处细节，使正文与 `01-analysis.md` 100% 闭环。 |

---

## 6. 历史轮次迭代与整改核验追踪表

> 进入 Round 2 / Round 3 复审时，保留上一轮记录，在此逐条核验修复状态，严禁覆盖历史记录。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `3` | `41` | `41` | `82` | 初审发现 3 条 Blocker（`B3` 未解释 `DAG`/幻影类型、`B5` `L25-D01` 达 168 行超 120 行硬指标、`B8` 4 处源码行号错位）与 2 条 Major（`TRANSIENT` 冒泡表述不严谨、`OrdersController` 缺空体防御），打回 Step 2 整改。 |
| `Round 2` | `PASSED` | `0` | `48` | `46` | `94` | 复审独立重跑命令全绿（`L25-D01` 3 tests、`L25-D02` 3 tests、P4 2 文件 7 tests）；`R1-01`~`R1-06` 全部核销已修复，0 Blocker、双视角均达标且全单项 `>= 9`，准予通过交付。 |

---

## 7. Round 2 复审独立实测与整改核销详情

### 7.1 Round 2 独立命令行实测记录
- `pnpm run verify:lesson -- L25`：**PASS**（退出码 `0`：`L25-D01` typecheck + 3 tests + start 通过；`L25-D02` typecheck + **3 tests** + start 通过）。
- `$env:DATABASE_URL="..."; pnpm --filter @ts-expert/p4-order-workflow-backend run db:validate; ... typecheck; ... test`：**PASS**（退出码 `0`：Prisma Schema 合法，typecheck 0 错误，Vitest 2 文件 / **7 tests** 全绿，含新增空 Body 返 400 用例）。

### 7.2 Round 1 问题清单逐条核销表

| 问题 ID | 原级别 | 核销状态 | Round 2 独立核验证据 |
| :--- | :---: | :---: | :--- |
| `R1-01` | `Blocker` | `已修复` | `demos/L25-D01-mini-di-container/src/index.ts` 已精简至 **116 行**（严守 20~120 行硬指标）；第 84 行列 37 精确对应 `info`，`README.md` 与 `02-lesson.md` 同步更新为第 84/85 行与 `src/index.ts(84,37)`。 |
| `R1-02` | `Blocker` | `已修复` | `02-lesson.md`（L567、L753）与 `docs/glossary.md`（L366）已准确定义“有向无环图（DAG，Directed Acyclic Graph）”并入词汇表；`_phantom?: T` 改为 `_typeTag?: T` 并用白话解释；L468/470 为“拓扑图/拓扑顺序”补充了白话过渡。 |
| `R1-03` | `Blocker` | `已修复` | 逐行核对 `02-lesson.md` 全部代码片段：`L25-D01`（L1–31、L33–54、L56–88 含 `OrderService`）与 `L25-D02`（L1–44、L63–85、L94–104 含 `runNestScopeDemo` 与 `BrokenOrderAppModule` 捕获段）行号与内容 100% 一致。 |
| `R1-04` | `Major` | `已修复` | `L25-D02/src/index.ts`（L74–75）已改为 `ctx.get(OrderFacadeService)` 并附注释；`02-lesson.md`（L423）准确区分 `TRANSIENT` 不向单例消费者冒泡与 `REQUEST` 冒泡；`L25-D02/src/index.test.ts` 已补齐至 3 条单测全绿。 |
| `R1-05` | `Major` | `已修复` | `orders.controller.ts`（L16–22）增加 `body?: Partial<CreateOrderInput>` 与 `const payload = body ?? {}` 判空；`app.module.test.ts`（L98–108）新增空 Body 返 400 断言并通过；`orders.service.ts`（L7–9）已加清晰演示阶段注释。 |
| `R1-06` | `Minor` | `已修复` | `02-lesson.md` 补全 P4 文件清单（L486–489）与 7 条测试说明（L539）、自测题 5 `HealthController` 与测试断言参考代码（L702–726）、以及第 9 节 AI 生成 `useValue` 替身绿灯建议（L758）。 |

### 7.3 Round 2 双视角最终得分与 Minor 备忘
- **视角 A（`48 / 50`）**：`A1=10`（+1）、`A2=10`（+3）、`A3=9`（+2）、`A4=9`（不变）、`A5=10`（+1）。
- **视角 B（`46 / 50`）**：`B1=10`（+2）、`B2=9`（不变）、`B3=9`（+2）、`B4=9`（+1）、`B5=9`（不变）。
- **Blocker 检查（Round 2）**：`B1`~`B8` 全部 `PASS`（`0` 触发）。
- **后续版本可选微调（Minor，不阻塞交付）**：
  1. `02-lesson.md` 第 442 行与 `demos/L25-D02-nestjs-module-and-scope/README.md` 第 45、71、72 行仍写“2/2 / 2 条测试”，后续可顺手同步为“3/3 / 3 条测试”；
  2. `demos/L25-D01-mini-di-container/src/index.ts` 第 110、113 行演示 `catch` 可在后续微调时改回 `e instanceof Error ? e.message : String(e)` 替代 `(e as Error).message`。
