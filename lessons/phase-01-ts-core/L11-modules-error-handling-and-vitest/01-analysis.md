# Step 1 单课深度分析文档：`L11` - 模块化、错误处理与 Vitest 单元测试实战（P1 验收）

> **执行角色**：`01-lesson-analyst`（课程深度分析官）
> **状态**：`READY_FOR_STEP_2`

---

## 1. 课程元信息与教学边界

| 字段 | 内容 |
| :--- | :--- |
| **所属阶段** | `Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础`（本阶段收官与 P1 结项验收课） |
| **课号与目录** | `L11` / `lessons/phase-01-ts-core/L11-modules-error-handling-and-vitest/` |
| **建议学习时长** | `75–90 分钟`（含 2 个最小化 Demo 动手实验 + P1 交互 CLI 实跑 + 5 套 Vitest 单元测试验收） |
| **难度等级** | `★★★☆☆`（概念贴近日常工程实践，重点在于建立模块化边界、错误分级与可信自动化测试思维） |
| **关联实战项目** | `projects/p1-cli-expense-tracker`（补全 CLI 命令行参数交互入口与核心统计/集合/报表/持久化/CLI 单元测试，完成 **P1 正式验收**） |
| **前序依赖课程** | `L03`（断点调试、调用栈与 `throw new Error` / 退出码）、`L04`（值相等 vs 引用相等、块级与模块作用域预览）、`L06`（纯函数与不可变数据）、`L07`（`Result<T, E>`、`assertNever` 与 `instanceof`）、`L08`（泛型集合工具 `collection.ts`）、`L09`（深层只读报表 `report-generator.ts`）、`L10`（异步 `async/await`、Zod 校验与 `ledger-storage.ts` 原子持久化） |
| **本课明确不讲（Scope Out）** | ① 不讲老旧的 CommonJS（`require`/`module.exports`）历史打包兼容细节（仅一句话点明本仓库统一采用现代 ESM）；② 不讲复杂面向对象继承体系（抽象类、多态、装饰器等留到 Phase 4 `L25` NestJS 展开，本课仅讲写自定义错误类所需的最小 `class ... extends Error`）；③ 不讲复杂 Mock/Stub 框架进阶、HTTP 集成测试与 Playwright 浏览器 E2E 测试（分别留到 `L18` 前端组件测试、`L24` Fastify 集成测试、`L38` 测试金字塔与 E2E 深入）；④ 不引入第三方 CLI 解析重型框架（如 `commander`/`yargs`），用零依赖纯函数解析 `process.argv` 让学员彻底看透命令行参数本质。 |

---

## 2. 学习目标（可验证动作，5 条）

学完本课后，弱基础学员必须能够独立完成以下具体操作：
1. **能规范组织 ESM 模块**：说清具名导出（Named Export）与默认导出（Default Export）的企业选型差异，正确处理 `import type` 与 `NodeNext` `.js` 后缀，避免循环依赖与滥用桶文件（Barrel File）。
2. **能对错误做工程分级**：准确判断何时返回结构化 `Result<T, E>`、何时抛出继承自 `Error` 的自定义业务/系统错误类，并在包装底层异常时用 `{ cause }` 保留原始堆栈与根因、拒绝静默吞错。
3. **能写出结构清晰的 Vitest 单元测试**：熟练运用 `describe` / `it` / `expect` 与 **Arrange-Act-Assert（AAA）** 三段式编写同步与异步测试，分清 `toBe`（引用相等）与 `toEqual`（深层值相等）的适用场景，并用临时目录 + `afterEach` 保证文件测试彼此隔离。
4. **能用边界测试驱动定位 Bug 并审查 AI 测试代码**：通过日期闰年/越界等边界测试在 1 秒内捕获逻辑缺陷，并能一眼识破 AI 生成的“永真测试”与敷衍断言。
5. **能独立完成 P1 实战项目验收**：通过真实命令行子命令（`add`/`list`/`remove`/`summary`/`totals`/`paginate`/`group`/`report`/`help`）驱动 P1 记账引擎读写本地 JSON，并一次性跑通覆盖集合、账本、报表、持久化与 CLI 入口的完整 Vitest 单元测试套件与全仓库回归校验。

---

## 3. 知识点图谱与难度拆解

```mermaid
flowchart TD
  K1["核心点 1：ESM 模块化规范<br/>具名导出 / import type / 避免循环依赖"]
  K2["核心点 2：错误治理双轨制<br/>Result 业务失败 vs 自定义 Error 类与 cause 链"]
  K3["核心点 3：Vitest 单元测试与 AAA 模式<br/>describe-it-expect / toBe vs toEqual / 测试隔离"]
  K4["核心点 4：边界测试驱动排错与覆盖率真相<br/>日期边界 Bugfix / 识别 AI 永真测试"]
  K5["核心点 5：P1 结项验收<br/>CLI 参数解析器 + 5 套核心 Vitest 单测全绿"]

  K1 --> K2 --> K3 --> K4 --> K5
```

| 序号 | 子知识点 | 认知难度级别 | 必须配套的教学手段 | 是否需建独立 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 1 | ESM 模块规范（具名导出 vs 默认导出、`NodeNext` `.js` 后缀、`import type`、单向无环依赖与桶文件边界） | `L2 抽象模型` | 办公大楼部门分机类比 + 模块单向依赖 Mermaid 图 + Break-It Lab | `是（D01）` |
| 2 | 错误治理双轨制与最小 `class ... extends Error`（`constructor`/`super`/`cause` 错误链、`instanceof` 精准捕错、严禁静默吞错） | `L3 反直觉陷阱` | 门诊挂号退单 vs 急救红灯类比 + 错误流向 Mermaid 图 + 删 `cause` 丢失根因 Break-It Lab | `是（D01）` |
| 3 | Vitest 单元测试基石（`describe`/`it`/`expect`、AAA 三段式、`toBe` vs `toEqual` 引用陷阱、异步测试与 `afterEach` 隔离） | `L2 抽象模型` | 汽车出厂质检流水线类比 + AAA 三段式结构图 + `toBe` 误测对象 Break-It Lab | `是（D02）` |
| 4 | 边界条件测试驱动排错（JS `new Date("2026-02-30")` 静默滚月陷阱、临界等号漏写）与覆盖率/AI 永真测试辨别 | `L3 反直觉陷阱` | 尺子量两端刻度类比 + 改掉 `<=` 立刻标红 Break-It Lab + AI 永真测试正反对照 | `是（D02）` |
| 5 | P1 CLI 交互入口（`process.argv` 纯函数解析 + 可测运行器）与 5 套核心单测全覆盖结项验收 | `L2 抽象模型` | CLI 完整调用链 Mermaid 图 + 真实终端命令验收 + 全套件 `vitest run` | `否（直入 P1）` |

---

## 4. 弱基础学员认知盲区与卡点剖析（4 条）

### 盲区 1：搞混 `export`（具名导出）和 `export default`（默认导出），且不理解“明明文件是 `.ts` 为什么导入路径要写 `.js`”
- **错误直觉**：觉得 `export default` 少敲一对大括号更省事，到处混用默认导出；或者看到 `import { x } from "./errors.js"` 时以为教程写错了扩展名，把它改成 `"./errors.ts"` 甚至去掉扩展名。
- **高频卡壳场景**：① 同一模块被不同文件 `import Foo` / `import Bar` 起了五花八门的名字，全局搜索重构漏改；② 删掉 `.js` 后缀在严格 `NodeNext` 下报 `TS2835`；③ 两个文件互相 `import` 形成循环依赖，运行期莫名拿到 `undefined` 或初始化前访问报错（`ReferenceError: Cannot access '...' before initialization`）。
- **生活化类比**：具名导出就像快递单上写死真实姓名“张三”，全公司不管谁找他都统一喊“张三”，搬工位时系统能一键批量通知所有人；默认导出就像只写“门口第一位员工”，A 喊他“老王”、B 喊他“小李”，换人或查账时全乱套。至于 `.js` 后缀，因为 `tsc` 只检查不替你改写导入字符串，最终 Node.js 真正执行的是编译后的 `.js` 门牌号。
- **类比边界提醒**：默认导出并非绝对“语法违法”——在 React 路由懒加载页面或部分配置文件（如 `vitest.config.ts`）中生态约定会用到 `export default`。但在日常 TS 业务模块与工具库中，企业普遍强制优先使用具名导出，以保证自动导入、重命名重构和静态死代码消除（Tree-Shaking）最可靠。

### 盲区 2：以为有了 `L07` 的 `Result<T, E>` 就再也不该 `throw`，或者反之把所有参数校验错误全用 `throw new Error("字符串")` 乱抛
- **错误直觉**：要么走极端“所有函数一律 `throw`”，调用方根本不知道会炸出什么错；要么走另一个极端“连磁盘权限爆炸或代码逻辑断言失败也硬塞进 `Result`”，或者 `catch (err)` 里随手写 `throw new Error("保存失败")` 把最关键的原始堆栈和底层错误原因直接丢掉！
- **高频卡壳场景**：① 首次看到 `class ConfigError extends Error`、`constructor`、`super(message, { cause })` 发懵（此前 L01–L10 未正式讲过 `class`）；② `catch (err)` 捕获后用 `err.message.includes("ENOENT")` 靠脆弱的中文/英文文案猜错因，文案一改逻辑就失效；③ 用 `catch {}` 静默吞错导致线上静悄悄丢数据。
- **生活化类比**：`Result<T, E>` 像医院挂号窗口的“温馨退单回执”（“您没带医保卡，请补齐再来”）——这是业务流程里每天必然发生的**可预期常规失败**，明确写在窗口流程里让调用方按图索骥处理；而 `throw new CustomError(..., { cause })` 像突然停电拉响的“急诊红色警报”并附带一份“配电室故障原始记录单（`cause`）”——这是**不可预期或无法就地恢复的系统异常/程序契约违背**，需要沿着调用栈上抛到统一总控台记录日志并优雅退出。
- **类比边界提醒**：程序里没有绝对一刀切的物理界线，“算可预期还是算异常”取决于你站在哪一层。例如对 `parseIsoDate` 而言，用户输入 `"2026-02-30"` 是可预期校验失败（返回 `Result`）；但对已经通过 Zod 校验的内部模块而言，若传进来不存在的枚举分支触发 `assertNever`，就属于绝不该发生的程序 Bug（必须直接 `throw` 暴露）。

### 盲区 3：以为写测试就是把 `console.log` 搬进 `test.ts` 里看一眼，或者把对象放进 `expect(a).toBe(b)` 导致明明内容一样测试却标红
- **错误直觉**：① 觉得“我已经跑过 `pnpm run start` 肉眼看控制台输出对了，写单元测试是多余工作量”；② 写断言时习惯全用 `.toBe()`，看到 `expect({ year: 2026 }).toBe({ year: 2026 })` 报错时彻底懵圈：“两边长得一模一样凭什么说不相等？！”
- **高频卡壳场景**：① 改了 1 行分页逻辑，肉眼只盯了第 1 页，浑然不知第 3 页越界空页的 `hasPrev` 悄悄坏了；② 多个文件读写测试共用同一个 `tmp/ledger.json`，彼此踩踏导致单独跑通过、一起跑随机失败；③ 写异步测试忘了 `await expect(asyncFn()).rejects.toThrow(...)`，导致断言还没执行测试就“假绿灯”通过了。
- **生活化类比**：肉眼看 `console.log` 就像修车工改完刹车后“开出院子踩一脚感觉还行”；单元测试则是汽车出厂前的“200 项自动化质检夹具”，每次拧动任何一颗螺丝，1 秒钟自动把 200 项（包括极端雨雪急刹）全部重压一遍。而 `toBe` vs `toEqual` 直接对应 `L04` 的内存储物柜：`toBe` 比的是“两把钥匙是不是指向**同一个储物柜**（`Object.is`）”，`toEqual` 则是打开两个储物柜**逐层核对里面装的东西是不是完全一致**。
- **类比边界提醒**：单元测试通过 ≠ 线上永不出 Bug！质检夹具只能验证你**写进测试用例里的假设**——如果测试只测了正常路径、漏了边界值，或者像“永真测试”那样自己测自己，哪怕全绿灯、覆盖率 100%，线上依然可能翻车。

### 盲区 4：迷信 `new Date("2026-02-30")` 不会报错就能当日期校验，且分不清“高覆盖率”与“高质量断言”
- **错误直觉**：认为把 `"2026-02-30"` 丢给 JS 内置 `new Date()`，只要不是 `Invalid Date`（`NaN`）就说明日期合法；或者看到测试报告显示 `100% Coverage` 就以为万无一失。
- **高频卡壳场景**：JS 的 `new Date(2026, 1, 30)` 根本不报错，而是会偷偷自动顺延滚成 `2026-03-02`！此外，初学用 AI 生成测试时，AI 经常写出只测 `expect(fn).toBeDefined()` 或直接照抄被测函数实现来算预期值的“永真测试”，代码行覆盖率高达 100%，却连金额算反都抓不出来。
- **生活化类比**：边界条件测试就像检验一把尺子是否精准，不能只量中间的 5 厘米，必须卡着 `0` 刻度、闰年 2 月 29 日、平年 2 月 29 日（非法）和最大量程两端去卡；而覆盖率只统计“质检员的脚有没有踩过车间每块地板”，并不保证他踩过去的时候真的低头核对了零件尺寸！
- **类比边界提醒**：覆盖率并不是无用指标——**低覆盖率（或未覆盖的红色分支）是非常好的“盲区雷达”**，能提醒你哪些 `if`/`catch` 分支从未被测到；我们反对的是“为了凑 100% 数字写空壳断言”，而不是反对关注覆盖率。

---

## 5. 最小化独立 Demo 详细规划

> 针对本课的 2 组核心 `L2/L3` 机制，拆出 2 个职责单一、零业务噪音的最小化独立 Demo。

### Demo 1：`demos/L11-D01-esm-modules-and-custom-errors/`
- **包名**：`@ts-expert/demo-l11-d01-esm-modules-and-custom-errors`
- **单一教学目标**：用 3 个极简 ESM 文件讲清“具名导入导出 + `import type` 边界”以及“`Result` 处理可预期输入失败 vs 自定义错误类（`class ... extends Error` + `{ cause }` 错误链 + `instanceof` 精准捕错）处理不可恢复系统故障”的双轨分层模型。
- **剥离的噪音与预计规模**：完全剥离账本、Zod、真实磁盘 I/O 与 Vitest；拆为 3 个最小模块文件（专用于真实演示 ESM 多文件导入导出）：
  - `src/errors.ts`（约 30 行）：定义基类 `AppError extends Error`（带 `readonly code: string` 与 `cause` 透传）及子类 `ConfigStorageError`、`UnexpectedInvariantError`；
  - `src/budget-parser.ts`（约 35 行）：导出类型 `BudgetRule` 与纯函数 `parseBudgetLine`（可预期格式错误返回 `Result`），以及模拟底层存储崩溃并包装抛出 `ConfigStorageError`（带 `{ cause }`）的 `loadSystemConfigStrict`；
  - `src/index.ts`（约 40 行）：使用 `import type` 与 `.js` 后缀演示 3 组清晰实验（合法解析 / 可预期输入错误走 `Result` / 不可恢复异常走自定义错误类 `instanceof` 捕错并打印 `code` 与 `cause` 链）。总核心代码约 105 行。
- **核心验证脚本**：`pnpm run verify:lesson -- L11`
- **预期输出结构**：
  - `=== 实验 1：ESM 具名导入与可预期校验（走 Result） ===`（展示合法解析成功 + 非法负数输入返回结构化 `Result` 失败，不中断程序）
  - `=== 实验 2：不可恢复系统故障（走自定义 Error 类与 cause 错误链） ===`（精准用 `instanceof ConfigStorageError` 捕获，输出 `error.name`、`error.code`、`error.message` 与保留下来的原始 `error.cause`）
  - `=== 实验 3：为什么严禁静默吞错或丢弃 cause ===`（对比保留 `cause` 链与裸 `new Error` 的排障信息完整度）
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（ESM 编译红线）**：
    - **实验动作**：在 `src/index.ts` 中，将 `import type { BudgetRule } from "./budget-parser.js";` 改为去掉 `type`（或去掉 `.js` 后缀）并运行 `typecheck`。
    - **预期触发**：去掉 `type` 触发 `TS1484`（`verbatimModuleSyntax` 强制纯类型使用 `import type`）；去掉 `.js` 触发 `TS2835`（`NodeNext` 强制相对导入写明输出扩展名）。
    - **教学领悟**：彻底明白 ESM 下 `import type` 与 `.js` 后缀不是繁文缛节，而是确保编译期类型零残留与 Node.js 运行时寻址 100% 一致的硬护栏。
  - **实验 2（丢失 `cause` 错误链现场）**：
    - **实验动作**：在 `src/errors.ts` 中，将 `super(message, options)` 临时删去第二个参数改成 `super(message)`，运行 `start` 观察实验 2 输出。
    - **预期触发**：外层虽然仍捕获到 `ConfigStorageError`，但 `error.cause` 变成 `undefined`，底层真正的故障原因（`EACCES: permission denied`）凭空蒸发。
    - **教学领悟**：切身体会线上排障时“只看到一句‘加载配置失败’却找不到底层根因”的绝望，养成包装异常必传 `{ cause }` 的企业习惯。

### Demo 2：`demos/L11-D02-vitest-aaa-and-date-bugfix/`
- **包名**：`@ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix`
- **单一教学目标**：用 Vitest 的 `describe`/`it`/`expect` 与 AAA（Arrange-Act-Assert）三段式，演示如何通过**边界条件单元测试**抓出并彻底防住“JS 日期隐式滚月（`2026-02-30` → `2026-03-02`）与临界等号漏写”两类经典逻辑 Bug，同时直击 `toBe` vs `toEqual` 的常见踩坑。
- **剥离的噪音与预计规模**：完全剥离记账业务与文件 I/O，聚焦纯日期校验与区间判断：
  - `src/date-utils.ts`（约 55 行）：实现 `CalendarDate` 接口、`parseIsoDate(raw: string)`（先校验格式，再构造 `Date.UTC` 并回核年/月/日三项防静默滚月，返回 `Result`）、`isWithinDateRange(date, start, end)`（闭区间 `[start, end]`）；
  - `src/date-utils.test.ts`（约 65 行）：按标准 AAA 注释分 3 个 `describe` 块编写 Vitest 单测（闰年 `2024-02-29`、平年 `2025-02-29`、滚月陷阱 `2026-02-30`、起止边界当天命中、异常反转区间抛出自定义范围错误 + `toThrow`、以及对象返回必须用 `toEqual`）；
  - `src/index.ts`（约 22 行）：最小 CLI 演示入口（打印对照 `new Date("2026-02-30")` 滚月陷阱 vs `parseIsoDate` 严格拦截结果，确保 `verify:lesson` 的 `start` 与 `test` 双通）。
- **核心验证脚本**：`pnpm run verify:lesson -- L11`（自动执行 `typecheck` + `test` (`vitest run`) + `start`）
- **预期输出结构**：
  - `test`：Vitest 绿灯报告，清晰列出 3 个 `describe` 分组与全部边界测试用例通过及耗时；
  - `start`：`=== 实验 1：JS new Date 静默滚月陷阱 vs parseIsoDate 严格拦截 ===` 与 `=== 实验 2：闭区间日期边界判断 ===`。
- **动手改错实验（Break-It Lab）设计**：
  - **实验 1（临界边界漏等号 → 单测 1 秒标红抓虫）**：
    - **实验动作**：在 `src/date-utils.ts` 的 `isWithinDateRange` 中，把 `target >= start && target <= end` 故意改成 `target > start && target < end`，运行 `pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test`。
    - **预期触发**：Vitest 瞬间标红，精准报出边界用例失败及 `Expected: true / Received: false` 对比，直指行号。
    - **教学领悟**：切身感受自动化单元测试作为“回归安全网”的巨大威力——任何手滑改坏临界条件的改动都会在 1 秒内被拦下。
  - **实验 2（`toBe` 误测对象 → 打通 `L04` 引用相等直觉）**：
    - **实验动作**：在 `src/date-utils.test.ts` 中，将一处对象断言 `expect(result).toEqual({ ok: true, value: { year: 2024, month: 2, day: 29 } })` 改为 `.toBe(...)`，运行 `test`。
    - **预期触发**：Vitest 标红报 `AssertionError: expected { ok: true, value: ... } to be { ok: true, value: ... } // Object.is equality` 并提示深层比较应改用 `toEqual`。
    - **教学领悟**：把 `L04` 学过的“堆内存两把不同钥匙”与 Vitest 匹配器彻底贯通，从此再也不乱混 `toBe` 与 `toEqual`。

---

## 6. 实战项目增量规划（P1 结项验收）

- **目标项目**：`projects/p1-cli-expense-tracker/`
- **规划原则**：严格补齐路线图和前序交接日志要求的最后两块拼图——① **真实可用的 CLI 交互入口**（零外部 CLI 框架依赖，基于 `process.argv` 纯函数解析 + 可测试异步运行器）；② **覆盖全部核心模块与前序交接边界清单的 Vitest 单元测试套件**。不提前透支 Phase 2+ 的前端/HTTP/数据库概念。
- **拟新增/修改文件清单**：
  - `[修改]` `projects/p1-cli-expense-tracker/package.json` — 新增 `"test": "vitest run"` 脚本（复用仓库根部已锁定的 `vitest@^3.0.9`）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/errors/cli-error.ts` — 定义自定义错误类 `CliFatalError extends Error`（含 `code`、`exitCode` 与 `{ cause }` 错误链透传），用于顶层收口非预期系统错误。
  - `[新增]` `projects/p1-cli-expense-tracker/src/cli/arg-parser.ts` — 纯函数 `parseCliArgs(argv: readonly string[])`，解析可选 `--file <path>` 与子命令（`demo` / `help` / `add` / `remove` / `list` / `summary` / `totals` / `paginate` / `group` / `report`），校验参数缺失、非法枚举、非法整数金额/页码，返回强类型 `Result<ParsedCliAction, CliParseError>` 与中文错误格式化函数 `formatCliParseError`（用 `assertNever` 保穷尽）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/cli/runner.ts` — 抽离纯渲染辅助与可测试异步运行器 `runCli(argv, io?)`（支持通过依赖参数注入自定义 `stdout`/`stderr` 与默认文件路径，返回标准退出码 `0 | 1`），既可响应真实终端命令（读本地 JSON → `executeCommand` 分发 → 写命令自动原子落盘 → 输出结果），又支持 `demo` 模式（无参默认跑完整 4 阶段演练）与 `help` 帮助说明。
  - `[修改]` `projects/p1-cli-expense-tracker/src/index.ts` — 瘦身为极简 ESM 顶层入口（仅透传 `process.argv.slice(2)` 给 `runCli`，统一捕获未预期异常为 `CliFatalError` 并设置 `process.exitCode`），展示企业级入口与业务解耦的模块化范式。
  - `[新增]` `projects/p1-cli-expense-tracker/src/utils/collection.test.ts` — 覆盖 `filterItems`、`paginateItems`（含正常分页、空列表、**越界空页 `hasPrev: false` / `hasNext: false`**、非法 `page`/`pageSize` 含 `0`/负数/小数）、`groupBy`（正常分组、空数组、**`"__proto__"` 键原型污染防护与 `"toString"` 原型方法防误命中**）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/expense-ledger.test.ts` — 覆盖 `addExpense`（不可变性核验、空格裁剪、全部 `LedgerError` 分支）、`removeExpenseById`（成功与失败分支）、`queryExpenses`（组合筛选与关键词大小写无关）、`summarizeByCategory`（降序与币种隔离）、`calculateTotals`（正/负净结余）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/report-generator.test.ts` — 覆盖 `pickNumericMetric` 与 `buildLedgerReport`（含多笔支出正常排序，以及**无支出币种——仅有收入或空账本——`topExpenseCategory === undefined` 且 `categoryBreakdown` 为空**边界）。
  - `[新增]` `projects/p1-cli-expense-tracker/src/services/ledger-storage.test.ts` — 使用 `node:os` `tmpdir()` + `mkdtemp` 配合 `afterEach` 清理实现 100% 隔离的异步文件测试，覆盖 `ENOENT` 冷启动、原子写入后重读一致且无残留 `.tmp` 文件、`JSON_SYNTAX_ERROR`、脏字段 `SCHEMA_VALIDATION_ERROR`、跨记录重复 ID `SCHEMA_VALIDATION_ERROR`、写入前 Zod 拦截与 `formatStorageError`。
  - `[新增]` `projects/p1-cli-expense-tracker/src/cli/cli.test.ts` — 覆盖 `parseCliArgs` 全部子命令与非法参数边界，以及 `runCli` 真实隔离临时文件上的端到端闭环（`add` 落盘 → `list` 查询 → `report` 报表 → `remove` 落盘 → 重复/非法命令返回退出码 `1`）。
  - `[修改]` `projects/p1-cli-expense-tracker/README.md` — 更新为 **P1 验收完成版**，完整列出模块分层架构图、全部 CLI 交互子命令使用示例、测试套件说明与一键验收命令。
- **项目级验收命令与预期结果**：
  1. `pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck` → 退出码 `0`，零报错；
  2. `pnpm --filter @ts-expert/p1-cli-expense-tracker run test` → 5 个测试文件、全部边界用例 100% 绿灯通过，退出码 `0`；
  3. `pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- help` 与真实 `add` / `list` / `report` / `remove` 交互命令 → 均正常输出且退出码 `0`；
  4. `pnpm run verify:lesson -- L11` 与 `pnpm run verify:all` → 全仓 22 个 Demo + P1 全部通过！

---

## 7. 首次出现新术语清单（需在 Step 2 解释并入 `docs/glossary.md`）

| 术语（中英文） | 首次出现章节 | 一句话通俗解释草稿 |
| :--- | :--- | :--- |
| 模块化与 ES 模块（Module / ESM：Named Export / Default Export） | 第 3.1 节 | 按职责把代码拆进独立文件并通过 `export`/`import` 协作的机制；具名导出锁死名字，默认导出每个文件最多 1 个 |
| 循环依赖与桶文件（Circular Dependency / Barrel File） | 第 3.1 节 | A 文件导 B、B 又反导 A 形成的死环叫循环依赖；只负责批量转出子文件的 `index.ts` 叫桶文件 |
| 类、构造函数与继承（`class` / `constructor` / `extends` / `super`） | 第 3.2 节 | 用来批量制造“自带固定字段与方法”对象的蓝图模板；`constructor` 是出厂初始化器，`extends` 继承父类，`super` 调用父类初始化 |
| 自定义错误类与错误链（Custom Error Class / `Error.cause` / `override`） | 第 3.2 节 | 继承内置 `Error` 并附带机器可读错误码的专属异常类；`cause` 用来串联保留底层原始错误原因防排障断线 |
| 可预期业务错误 vs 不可恢复系统异常（Domain Error vs System Exception） | 第 3.2 节 | 用户输入不合法等常规分支叫业务错误（优先用 `Result`）；磁盘故障/契约崩坏等意外中断叫系统异常（用自定义 Error 抛出） |
| 静默吞错（Swallowing Errors） | 第 3.2 节 | 在 `catch` 里什么都不做或胡乱返回空默认值把故障掩盖掉的高危反模式 |
| 单元测试与 Vitest（Unit Test / Vitest） | 第 3.3 节 | 针对单个纯函数或独立模块编写的自动化质检脚本；Vitest 是本教程锁定的现代高速 TS/ESM 测试运行器 |
| 测试套件、测试用例与断言匹配器（`describe` / `it` / `expect` / Matcher） | 第 3.3 节 | `describe` 给测试分组，`it` 定义一条具体检查项，`expect(实际值).匹配器(预期值)` 自动核对结果是否吻合 |
| AAA 测试三段式（Arrange-Act-Assert） | 第 3.3 节 | 写好每条单测的黄金结构：准备输入（Arrange）→ 调用被测代码（Act）→ 核对输出结果（Assert） |
| 引用匹配、深层值匹配与异常匹配（`toBe` / `toEqual` / `toThrow` / `rejects`） | 第 3.3 节 | `toBe` 按 `Object.is` 比原始值或同一对象引用，`toEqual` 逐层比对象/数组内容，`toThrow`/`rejects` 专门验证同步或异步报错 |
| 测试生命周期钩子与测试隔离（`beforeEach` / `afterEach` / `node:os` `tmpdir` / `mkdtemp`） | 第 3.3 节 | 在每条用例前后自动执行准备/清理的钩子；配合系统临时目录 `mkdtemp` 让每条文件测试独享沙盒互不干扰 |
| 边界条件测试与日期滚月陷阱（Boundary Testing / Date Rollover） | 第 3.4 节 | 专盯最小值、最大值、空值、闰年与临界等号的测试方法；JS `new Date(2026, 1, 30)` 不会报错而会悄悄滚到 3 月 2 日 |
| 测试驱动排错与测试覆盖率（Test-Driven Bugfix / Code Coverage） | 第 3.4 节 | 先写一条能稳定复现 Bug 的红灯单测再修代码变绿的习惯；覆盖率统计代码行/分支被测试执行过的比例 |
| 永真测试与假绿灯（Tautological / Vacuous Test） | 第 3.4 节 | 永远不会失败或没真正检查核心业务结果的空壳断言（如忘写 `await` 或照抄源码算期望值），是 AI 写测试高频陷阱 |
| 命令行参数向量与标准输出流（`process.argv` / `stdout` / `stderr`） | 第 6 节 | `process.argv` 是 Node.js 接收终端敲入参数的字符串数组；`stdout` 输出正常结果，`stderr` 输出错误信息 |

---

## 8. 配套图解、FAQ、自测题与 AI 提示蓝图

- **计划绘制的图解（3 张 Mermaid 图）**：
  1. `flowchart TD`（第 3.1 节）：**P1 单向无环模块分层拓扑图**（`types` / `utils` / `schemas` / `errors` → `services` → `cli` → `index.ts`，清晰标出严禁反向依赖的箭头，对比反例循环依赖死环）；
  2. `flowchart LR`（第 3.2 节）：**错误治理双轨分流决策图**（可预期输入/业务校验失败 → `Result<T, E>` 走签名收口；不可恢复系统故障/不变量违背 → `throw CustomError(..., { cause })` 上抛至入口统一收口与退出码 `1`）；
  3. `flowchart LR`（第 3.3 节）：**Vitest AAA 三段式与隔离沙盒生命周期图**（`beforeEach` 建独立 `mkdtemp` 沙盒 → Arrange 准备 → Act 执行 → Assert 核验 → `afterEach` 清理沙盒）。
- **高频报错 FAQ 预判（4 条）**：
  1. `ERR_MODULE_NOT_FOUND` 或 `TS2835`：相对导入漏写 `.js` 后缀（或误写 `.ts` 后缀）导致 `NodeNext` 报错；
  2. `AssertionError: expected { ... } to be { ... } // Object.is equality`：对对象/数组错用 `toBe` 而不是 `toEqual`；
  3. 异步测试写 `expect(asyncFn()).rejects.toThrow(...)` 漏写 `await`（或把函数直接调用传给 `expect(fn()).toThrow()` 而不是传回调 `expect(() => fn()).toThrow()`），导致测试未拦住异常或假绿灯；
  4. 多条文件测试共用同一个固定 JSON 文件路径，并行/顺序执行互相踩踏导致偶发失败（需改用 `mkdtemp` + `afterEach` 彻底隔离）。
- **阶梯式自测考点**：
  - 基础概念题（2 题）：① `Result<T, E>` vs 自定义 `Error` 类 + `{ cause }` 的分层决策；② `toBe` 与 `toEqual` 的底层差异及覆盖率 100% 为何不等于零 Bug。
  - 排错/读代码题（2 题）：① 找出一段存在“静默吞错 + 漏写 `await` 异步测试假绿灯”的隐蔽代码缺陷并修复；② 识破一段 AI 生成的“永真测试”为什么连计算符号写反都抓不出来。
  - 动手拓展题（1 题）：为 P1 记账引擎的 `arg-parser.ts` 或 `date-utils.ts` 补充按日期区间筛选（如 `--from` / `--to`）或自定义 `budget` 检查纯函数，并按 AAA 三段式写出至少 3 条边界单元测试（含合法、边界当天、非法日期）。
- **本课 AI 辅助开发规范切入点**（对齐 `ai-dev-standards-spec.md` 新手期收官专题）：
  - **专题嵌入：用 AI 辅助生成边界测试用例，但必须人工审计断言有效性**！
  - 给出具体绿灯 Prompt（把函数签名和业务规则发给 AI，让它列举 5–8 个极端边界场景，再由学员自己写实现或逐行审查每条 `expect`）；
  - 重点揭露并严禁《AI 辅助开发规范》1.4 清单**第 10 条（敷衍的“永真测试”）**与**擅自削弱断言凑绿灯**行为（如把失败用例删掉或把 `toEqual` 改成 `toBeDefined()`）。

---

## 9. Step 1 准出自查表

- [x] 已对照 `curriculum-roadmap.md` 与 `docs/glossary.md`，无未铺垫的隐含前置知识（特别补齐了首次出现的最小 `class`/`extends`/`super` 铺垫）
- [x] 认知盲区 ≥ 3 条（共 4 条），且每条均说明了错误直觉、卡壳场景、生活类比与类比边界
- [x] 所有抽象/易错点均规划了最小化独立 Demo（`L11-D01` 与 `L11-D02`）与共 4 组具体动手改错实验（Break-It Lab）
- [x] P1 增量严格覆盖 CLI 交互入口与前序交接日志点名的全部边界测试清单（`__proto__`、越界空页、无支出币种报表、`ENOENT`/损坏/脏数据/重号持久化）
- [x] 本文件仅做分析设计，未越权编写正文或源码
