# `L11`：模块化、错误处理与 Vitest 单元测试实战（P1 验收）

> **所属阶段**：`Phase 1 - TypeScript 语言本质、类型系统思维与工程化基础`（Phase 1 收官与 **P1 正式验收**） | **预计耗时**：`75–90 分钟` | **难度**：`★★★☆☆`
> **前置课程**：[L03 断点调试与调用栈](../../phase-00-mindset-and-setup/L03-debugging-breakpoints-and-stack-trace/02-lesson.md)、[L04 内存与引用相等](../../phase-00-mindset-and-setup/L04-memory-value-reference-and-scope/02-lesson.md)、[L07 可辨识联合与 `Result`](../L07-discriminated-unions-and-narrowing/02-lesson.md)、[L10 异步与 Zod 边界](../L10-async-promises-and-zod-boundaries/02-lesson.md)
> **关联 Demo**：[L11-D01 ESM 模块与自定义错误类](../../../demos/L11-D01-esm-modules-and-custom-errors/README.md)、[L11-D02 Vitest AAA 与日期边界排错](../../../demos/L11-D02-vitest-aaa-and-date-bugfix/README.md) | **关联项目**：[projects/p1-cli-expense-tracker](../../../projects/p1-cli-expense-tracker/README.md)

---

## 1. 学习目标与课前检查

### 本课学完你将能够
- [ ] **规范组织 ESM 模块**：说清具名导出与默认导出的企业选型差异，正确配合 `import type` 与 `NodeNext` `.js` 后缀，避免循环依赖与滥用桶文件。
- [ ] **对错误做工程分级**：准确判断何时返回结构化 `Result<T, E>`、何时抛出继承自 `Error` 的自定义错误类，并始终用 `{ cause }` 保留底层错误链、杜绝静默吞错。
- [ ] **熟练编写 Vitest 单元测试**：按 **AAA（Arrange-Act-Assert）** 三段式编写同步与异步测试，分清 `toBe` 与 `toEqual` 的底层区别，并用系统临时目录与 `afterEach` 实现零污染测试隔离。
- [ ] **用边界测试抓虫并审查 AI 测试代码**：通过日期闰年与临界等号单测在 1 秒内拦住逻辑 Bug，并一眼识破 AI 生成的“永真测试”与假绿灯。
- [ ] **完成 P1 实战项目结项验收**：用真实终端子命令驱动 P1 记账引擎读写本地 JSON，并一键跑通 5 套核心 Vitest 单测（共 29 条用例）与全仓库回归校验。

### 课前 1 分钟环境检查
在项目根目录打开终端，运行以下命令确认基础环境与前序 `L10` 状态正常：

```powershell
node -v; pnpm -v; pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
```

若 `Node.js >= 22.14.0`、`pnpm >= 10.0.0` 且 `typecheck` 零报错，就可以开始今天 Phase 1 的压轴收官战了！

> **如果你是第一次看到某个专业名词**：别慌！本教程所有首次出现的新名词都会用大白话当场解释，你也可以随时查阅 [全局通俗术语词汇表](../../../docs/glossary.md)。

---

## 2. 痛点引入：为什么今天必须学这个？

回想一下，经过 `L05` 到 `L10` 的六节实战，我们的 **P1 CLI 记账引擎** 已经长到了 11 个 TypeScript 源码文件，能做强类型增删查、泛型分页分组、深层只读报表，还能原子持久化到本地 JSON 文件。

但如果你现在想把它交付给同事或用户真正用起来，立刻会撞上 **3 个致命痛点**：

1. **改 1 行代码提心吊胆，全靠肉眼盯屏幕**：每次改完 `collection.ts` 的分页算法，你都得重新跑一遍 `pnpm run start`，肉眼逐行扫描 40 多行控制台打印去核对第 1 页、第 2 页、第 3 页越界空页对不对——要是漏看了一行，Bug 就悄悄混进项目了！
2. **报错只写一句 `"操作失败"`，线上排障两眼一抹黑**：不少新手习惯在 `catch (err)` 里顺手 `throw new Error("保存失败")` 甚至干脆写 `catch {}` 把异常吞掉。结果出事时，你根本不知道是权限不够（`EACCES`）、磁盘满了还是文件路径拼错了。
3. **入口写死了演练队列，没法真正敲命令记账**：现在 `src/index.ts` 把演练命令写死在文件里，既没法在终端里像真正 CLI 工具那样敲 `add`、`list`、`report`，也没法直接对入口逻辑写自动化测试。

今天这一课，我们将一次性补齐工程师成长路上的**三块核心拼图**：**ESM 模块分层纪律 → 错误治理双轨制 → Vitest 自动化单元测试**，亲手为 P1 装上 CLI 交互入口与 29 条自动化质检防线，完成整个 Phase 1 的圆满结项！

---

## 3. 核心概念精讲

### 3.1 ESM 模块规范：如何把大工程拆得清晰又不出环？

> **新术语解释**：
> - **模块化与 ES 模块（Module / ESM）** —— 把庞大程序按职责拆分成多个独立文件，只通过 `export`（对外暴露）和 `import`（按需引入）通信的现代 JavaScript 官方标准（对应 `package.json` 中的 `"type": "module"`）。**具名导出（Named Export）**写法为 `export function foo()`，导入时必须用大括号指名道姓 `import { foo }`；**默认导出（Default Export）**写法为 `export default foo`，每个文件最多只能有 1 个，导入时可以随意起别名 `import anything`。
> - **循环依赖（Circular Dependency）** —— 文件 A 导入了文件 B，同时文件 B 又反过来导入了文件 A，形成“你等我初始化、我等你初始化”的死环。
> - **桶文件（Barrel File）** —— 自身不写业务逻辑、专门用来写满屏 `export * from "./xxx.js"` 把整个文件夹打包转出的中转 `index.ts` 文件。
> - **死代码消除（Tree-Shaking）** —— 打包构建工具在上线前像“摇树掉枯叶”一样，自动分析静态 `import`/`export` 关系，把项目里根本没用到过的导出函数从最终产物里裁掉的优化技术。

#### 痛点与生活化类比
为什么中大型 TypeScript 团队几乎都要求**优先使用具名导出，克制默认导出和桶文件**？

- **生活化类比**：**具名导出**就像公司通讯录里实名登记的“财务部-张三”——全公司不管哪个部门找他都统一叫 `张三`，哪天他改名或换工位，编辑器重命名（`F2`）能一键精准更新所有引用处；而**默认导出**就像只登记“3 楼门口第一位员工”——A 部门叫他“老王”，B 部门叫他“小李”，C 部门叫他“大厨”，项目变大后连全局搜索都搜不全，极易维护崩溃！
- **桶文件的隐藏坑**：如果把所有服务塞进一个 `services/index.ts` 桶文件再互相引用，很容易在不知不觉中制造**循环依赖**（运行时突然报 `ReferenceError: Cannot access '...' before initialization`），还会拖慢编辑器类型检查与阻碍打包工具的 **Tree-Shaking（死代码消除）**。

#### P1 的单向无环模块分层图
好的模块设计像水流一样**只能单向往下流，绝不倒灌回环**。下面就是我们 P1 记账引擎验收版的完整分层拓扑：

```mermaid
flowchart TD
  subgraph GOOD["✅ 正例：P1 单向无环分层拓扑（依赖只向下流）"]
    L1["最底层契约与通用工具（零业务依赖）<br/>types/ & utils/ & errors/"]
    L2["运行时边界校验层<br/>schemas/expense-schema.ts"]
    L3["核心业务与持久化服务层<br/>services/ (expense-ledger / report-generator / ledger-storage / command-dispatcher)"]
    L4["命令行交互适配层<br/>cli/ (arg-parser.ts / runner.ts)"]
    L5["极简 ESM 顶层入口<br/>src/index.ts"]

    L1 --> L2
    L1 --> L3
    L2 --> L3
    L2 --> L4
    L3 --> L4
    L1 --> L4
    L4 --> L5
    L1 --> L5
  end

  subgraph BAD["❌ 反例：循环依赖死环（绝对禁止）"]
    A["fileA.ts"] -->|"import B"| B["fileB.ts"]
    B -->|"import A（倒灌成环）"| A
  end
```

对比反例：如果 `types/result.ts` 去导入了 `utils/collection.ts`，同时 `utils/collection.ts` 又导入 `types/result.ts`（值导入），就会立刻形成循环依赖死环。所以在 `L08` 中我们刻意把共享的 `PaginationError` 下沉放进最底层的 `types/result.ts`，保持了 100% 单向无环！

> **类比边界提醒**：默认导出并非“语法违法”——在后续 Phase 2 的某些框架配置文件（例如 `vite.config.ts`、`vitest.config.ts`）或 React 路由懒加载页面中，生态工具约定会用到 `export default`。我们坚持的工程规范是：**业务模块、工具函数、领域类型一律用具名导出；仅在框架/工具明确要求默认导出时才破例**。

---

### 3.2 错误治理双轨制：`Result<T, E>` vs 自定义 `Error` 类与 `cause` 错误链

在 `L07` 和 `L10` 中，我们尝到了 `Result<T, E>` 的甜头。那是不是以后写 TypeScript 再也不需要 `throw` 和 `class ... extends Error` 了呢？**并不是！** 企业级代码采用的是清晰分工的**“错误治理双轨制”**。

> **新术语解释**：
> - **可预期业务错误 vs 不可恢复系统异常（Domain Error vs System Exception）** —— 用户输错金额、账单号重复、命令漏填参数这类“业务流程中必然会遇到的常规失败”叫**可预期业务错误**，应写进函数签名返回 `Result<T, E>`；而代码逻辑不变量被破坏（如 `assertNever`）、配置文件权限崩溃、内存耗尽这类“当前函数根本没法就地解决的意外故障”叫**不可恢复系统异常**，应主动 `throw` 自定义错误类上抛给顶层统一兜底。
> - **类、构造函数、实例化与继承（`class` / `constructor` / `new` / `extends` / `super` / `this`）** —— `class` 是用来批量制造“自带固定数据字段和行为方法”对象的模具；用 `new 类名(...)` 按模具造出具体对象的动作叫**实例化**；`constructor` 是对象出厂时自动执行的初始化器；`this` 指向正在组装的那一只新对象本身；`class 子类 extends 父类` 表示子类复用父类的全部能力并扩充自己的专属字段；在子类 `constructor` 里必须先调 `super(...)` 把父类那部分初始化好，才能访问 `this`。
> - **自定义错误类与错误链（Custom Error Class / `Error.cause`）** —— 通过 `class MyError extends Error` 创建的专属异常类，可附带机器可读的 `code`（如 `"CONFIG_STORAGE_ERROR"`）和上下文信息（如 `filePath`），方便外层用 `instanceof` 精准识别而非脆弱地匹配中文文案；`super(message, { cause })` 是现代 JS 标准支持的**错误链**机制，把底层原始异常完整挂在 `error.cause` 上，排障绝不断线。
> - **静默吞错（Swallowing Errors）** —— 写出 `catch (err) {}` 或 `catch (err) { return []; }` 既不往上报告也不区分错误类型就把异常藏起来的高危反模式，极易把真实故障伪装成“一切正常”甚至覆盖用户数据。

#### 生活化类比与分流决策图
- **生活化类比**：
  - `Result<T, E>` 像医院挂号窗口的**“常规退单回执”**（“您漏填身份证号，请补齐再提交”）——每天都在正常发生，调用方必须当场按回执上的错误码引导用户处理；
  - `throw new CustomError(..., { cause })` 像突然停电拉响的**“全院急救红灯”**，并且随红灯附带一份**配电室故障原始记录单（`cause`）**——挂号员自己修不了配电室，必须直接把警报和原始记录单一起上抛给总控中心（入口 `main`），记录完整日志并以非零退出码终止流程。

```mermaid
flowchart LR
  IN["函数执行遇到异常情况"] --> Q{"是否属于可预期的常规业务/输入失败？"}
  Q -- "是（如负数金额、重号、缺参、脏 JSON）" --> R["返回 Result&lt;T, E&gt;<br/>编译期强迫调用方显式处理"]
  Q -- "否（如契约崩坏、权限崩溃、未预期故障）" --> E["throw new CustomError(..., { cause })<br/>保留原始 cause 链，沿调用栈上抛"]
  E --> TOP["顶层入口 catch 收口<br/>按 instanceof 区分 -> 输出 stderr -> exitCode = 1"]
```

> **类比边界提醒**：什么是“可预期”取决于你所处的**架构层级**！例如在 P1 的持久化服务 `loadLedgerFromFile` 里，账本文件被用户手改坏 JSON 是单机 CLI 很常见的用户侧问题，所以我们把它归类为 `StorageError` 走 `Result`；但如果在 `src/index.ts` 最外层运行期间发生了意料之外的崩溃，我们就会用自定义 `CliFatalError` 收口并透传 `cause`、以退出码 `1` 安全退出。

---

### 3.3 Vitest 单元测试与 AAA 三段式：从“肉眼盯屏”到 1 秒自动化质检

> **新术语解释**：
> - **单元测试与 Vitest（Unit Test / Vitest）** —— 专门针对单个纯函数或独立小模块编写的自动化验证代码叫**单元测试**；**Vitest** 是本教程锁定的现代高速测试框架，原生零配置支持 TypeScript 与 ESM，速度极快，且语法与行业传统框架 Jest 几乎完全一致。
> - **测试套件、测试用例与断言匹配器（`describe` / `it` / `expect` / Matcher）** —— `describe("分组名", () => { ... })` 把相关测试收成一个**测试套件**；`it("应该……", () => { ... })` 定义一条具体的**测试用例**；`expect(实际结果).匹配器(预期结果)` 称为**断言**，其中 `.toBe()`、`.toEqual()`、`.toContain()`、`.toHaveLength()`、`.toBeUndefined()`、`.toThrow()` 等核对工具统称**匹配器（Matcher）**。
> - **AAA 测试三段式（Arrange-Act-Assert）** —— 业内最经典的可读测试结构，每条用例固定分三段：① **Arrange（准备）**：造好输入数据与前置环境；② **Act（执行）**：只调用 1 次要测的目标函数；③ **Assert（断言）**：核对返回值、错误或落盘结果是否与预期严丝合缝。
> - **严格引用匹配与深层值匹配（`toBe` / `Object.is` vs `toEqual` / `toStrictEqual`）** —— `toBe` 底层使用 `Object.is`（和 `===` 基本相同，额外修好了 `NaN` 等于 `NaN` 且区分 `+0`/`-0`），测原始值（数字、字符串、布尔）用 `toBe`，测对象/数组会比较堆内存地址；**比较对象或数组内容必须用 `toEqual`**（或连带检查 `undefined` 键与原型类的更严格版本 `toStrictEqual`）。
> - **测试生命周期钩子与测试隔离（`beforeEach` / `afterEach` / Test Isolation）** —— `beforeEach` 在**每一条** `it` 开始前自动运行，`afterEach` 在每一条 `it` 结束后自动清理（哪怕测试失败也会执行）。配合 Node.js 内置模块 `node:os` 的 `tmpdir()`（获取系统临时目录路径）与 `node:fs/promises` 的 `mkdtemp()`（创建带随机后缀的独立空目录），就能让每条文件读写测试独享一间“一次性沙盒房间”，彻底告别多条测试互相踩踏！

#### 生活化类比与 AAA 隔离生命周期图
- **生活化类比**：写完代码自己跑一遍 `start` 肉眼看控制台，就像修车师傅拧完一颗螺丝后“在院子里开十米踩一脚刹车感觉还行”；而 **Vitest 单元测试套件**就像汽车出厂前的**自动化质检流水线**——不管你改了哪一行代码，敲一句 `pnpm run test`，1 秒内自动把几十项严苛工况（包括雨雪打滑、急刹边界）全压测一遍！

```mermaid
flowchart LR
  B["beforeEach 钩子<br/>mkdtemp() 创建独立临时沙盒"] --> A1["Arrange 准备<br/>构造输入数据或测试 JSON"]
  A1 --> A2["Act 执行<br/>调用目标函数 / await 异步函数"]
  A2 --> A3["Assert 断言<br/>expect(...).toBe / toEqual / toThrow"]
  A3 --> C["afterEach 钩子<br/>rm(..., recursive+force) 销毁沙盒"]
```

> **类比边界提醒**：自动化单元测试能以极低成本守住函数逻辑和边界退化，但它只能验证“你写进断言里的规则”。前端页面视觉布局、真实数据库事务锁与多页面点击链路，还需要后续阶段的组件测试（`L18`）、接口集成测试（`L24`）与 Playwright **E2E（End-to-End，端到端：像真实用户一样打开完整程序从头点到尾）**测试（`L38`）共同组成完整测试金字塔。

---

### 3.4 边界条件测试、覆盖率真相与识破 AI “永真测试”

> **新术语解释**：
> - **边界条件测试（Boundary Testing）** —— 不只测“平平无奇的中间正常值”，而是刻意卡着**临界点与极端值**施压的测试方法，例如：`0`、负数、小数、空数组 `[]`、越界页码、闰年 `2024-02-29`、平年 `2025-02-29`、以及恶意对象键 `"__proto__"`。
> - **日期滚月陷阱（Date Rollover）与 `Date.UTC`** —— JS 原生 `new Date(Date.UTC(2026, 1, 30))`（注意月份从 `0` 开始，`1` 代表 2 月；`Date.UTC` 按世界协调时构造时间戳避免本地时区偏移）遇到不存在的 2 月 30 日**不会报错**，而是会悄悄往后顺延滚成 `2026-03-02`！
> - **测试驱动排错（Test-Driven Bugfix）** —— 发现一个 Bug 时，先不急着乱改业务代码，而是**先补写一条能稳定复现该 Bug 的红灯单测**，再去修代码看着它从红变绿——这样未来任何人再也不可能把同一个 Bug 改回来。
> - **测试覆盖率（Code Coverage）** —— 测试运行器统计“业务源码中有多少比例的代码行或 `if` 分支在跑测试时被执行过”的指标。
> - **永真测试与假绿灯（Tautological / Vacuous Test）** —— 无论业务代码算对算错都永远通过的“空壳测试”（例如只写 `expect(result).toBeDefined()`——`toBeDefined()` 只检查结果“不是 `undefined`”就放行——或忘了在异步 `expect(...).rejects.toThrow()` 前加 `await`，或直接把源码公式照抄一遍当预期值）。

#### 生活化类比与 AI 永真测试“照妖镜”
- **生活化类比**：
  - 边界测试就像校验一把尺子准不准，绝不能只量中间的 5 厘米，必须卡着 `0` 刻度、最大量程和闰年 2 月 29 日去卡；
  - **测试覆盖率只统计“质检员的脚有没有踩过车间里的每一块地砖”**，并不保证他踩过去的时候真的低头拿卡尺核对了零件尺寸！

看下面这组 **AI 高频写出的“永真测试”反例 vs 真正有效的边界断言正例**：

```ts
// ❌ 反例（AI 常见“永真测试”：代码覆盖率 100%，但把减号写反成加号都抓不出来！）
it("敷衍的假绿灯测试", () => {
  const result = calculateTotals(records, "CNY");
  expect(result).toBeDefined(); // 哪怕 netBalanceCents 算出 NaN 也绿灯！
  // 更隐蔽的坑：把被测公式照抄到断言里，永远自己等于自己！
  expect(result.netBalanceCents).toBe(result.totalIncomeCents - result.totalExpenseCents);
});

// ✅ 正例（人工心算确定业务预期值，直接钉死准确数字！）
it("应准确计算总收入、总支出与净结余", () => {
  const result = calculateTotals(records, "CNY");
  expect(result).toEqual({
    currency: "CNY",
    totalIncomeCents: 50000,
    totalExpenseCents: 12400,
    netBalanceCents: 37600,
  });
});
```

> **类比边界提醒**：覆盖率并非无用指标——**低覆盖率区域是非常好的“盲区雷达”**，能提醒你还有哪些 `else`/`catch` 分支从未被测过；我们要警惕的是把“凑 100% 覆盖率”当成目的而写出空壳断言。

---

## 4. 最小化独立 Demo 演练

> 本课拆出 **2 个职责单一、零业务噪音的最小化独立 Demo**，分别攻克“ESM 模块拆分 + 自定义 Error 类与 `cause` 错误链”和“Vitest AAA 单元测试驱动修复日期边界 Bug”。

### 4.1 Demo 1：ESM 模块拆分与错误治理双轨制

- **所在目录**：`demos/L11-D01-esm-modules-and-custom-errors/`
- **本 Demo 只讲透一件事**：用 3 个最小 ESM 文件直观对比“可预期输入错误走 `Result`”与“不可恢复系统故障走自定义 `Error` 子类 + `{ cause }` 错误链 + `instanceof` 精准捕错”。

#### 第 1 步：先运行看效果
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck
pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run start
```

**预期输出（你的终端应看到完全一致的结果）：**

```text
=== 实验 1：ESM 具名导入与可预期输入校验（走 Result，不中断程序） ===
  [通过] "food:80000" -> 分类=food，月度限额=800.00 元
  [业务拒绝] "study:-500" -> 预算限额必须为正整数“分”，收到：-500
  [业务拒绝] "invalid-line" -> 格式必须为 分类:正整数分（例如 food:80000）

=== 实验 2：不可恢复系统故障（自定义 Error 类 + instanceof + cause 错误链） ===
  [精准捕获] name=ConfigStorageError | code=CONFIG_STORAGE_ERROR
  [故障位置] filePath=/etc/ledger/config.json
  [业务摘要] message=加载系统预算配置文件失败
  [底层根因] cause=EACCES: permission denied, open '/etc/ledger/config.json'
  [继承验证] error instanceof AppError = true

=== 实验 3：保留 cause 链 vs 裸抛 new Error 的排障信息对比 ===
  裸抛 Error：name=Error | cause=undefined（丢失底层权限报错！）
```

#### 第 2 步：逐文件拆解完整代码（零跳步）

**文件 1**：`demos/L11-D01-esm-modules-and-custom-errors/src/errors.ts`（完整 27 行）

```ts
// demos/L11-D01-esm-modules-and-custom-errors/src/errors.ts
/**
 * 项目基础自定义错误类：
 * 继承 JS 内置 Error，并附加机器可读错误码（code）与底层原始错误链（cause）。
 */
export class AppError extends Error {
  readonly code: string;

  constructor(code: string, message: string, cause?: unknown) {
    // 只有当传入 cause 时才构造 { cause }，满足严格模式 exactOptionalPropertyTypes
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "AppError";
    this.code = code;
  }
}

/**
 * 专门表示底层配置存储出现不可恢复故障的子类错误
 */
export class ConfigStorageError extends AppError {
  readonly filePath: string;

  constructor(filePath: string, message: string, cause?: unknown) {
    super("CONFIG_STORAGE_ERROR", message, cause);
    this.name = "ConfigStorageError";
    this.filePath = filePath;
  }
}
```

- **看第 10 行 `super(message, cause !== undefined ? { cause } : undefined)`**：因为本仓库开启了 `exactOptionalPropertyTypes: true`（见 `L06`），`super(message, { cause })` 在 `cause` 是可选参数时可能会把 `undefined` 塞进可选属性；加一个三元判断只在有 `cause` 时传入 `{ cause }`，既优雅又 100% 满足最高严格模式！
- **看第 11、24 行 `this.name = ...`**：如果不显式改写 `this.name`，打印堆栈时名字仍会显示成泛泛的 `Error`，看不出是咱们专属的 `ConfigStorageError`。

**文件 2**：`demos/L11-D01-esm-modules-and-custom-errors/src/budget-parser.ts`（完整 47 行）

```ts
// demos/L11-D01-esm-modules-and-custom-errors/src/budget-parser.ts
import { ConfigStorageError } from "./errors.js";

export interface BudgetRule {
  readonly category: string;
  readonly limitCents: number;
}

export type ParseBudgetResult =
  | { readonly ok: true; readonly value: BudgetRule }
  | { readonly ok: false; readonly reason: string };

/**
 * 可预期用户输入校验：格式不对或金额非法属于日常分支，返回结构化 Result 而非抛异常
 */
export function parseBudgetLine(rawLine: string): ParseBudgetResult {
  const parts = rawLine.trim().split(":");
  if (parts.length !== 2) {
    return { ok: false, reason: "格式必须为 分类:正整数分（例如 food:80000）" };
  }

  const rawCategory = parts[0]?.trim() ?? "";
  const rawAmount = parts[1]?.trim() ?? "";
  const amountCents = Number(rawAmount);

  if (rawCategory === "") {
    return { ok: false, reason: "分类名不能为空" };
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return { ok: false, reason: `预算限额必须为正整数“分”，收到：${rawAmount}` };
  }

  return { ok: true, value: { category: rawCategory, limitCents: amountCents } };
}

/**
 * 模拟不可恢复的底层存储故障：包装成自定义 ConfigStorageError 并透传原始 cause 错误链
 */
export function loadCriticalConfig(filePath: string, simulateAccessDenied: boolean): string {
  try {
    if (simulateAccessDenied) {
      throw new Error("EACCES: permission denied, open '/etc/ledger/config.json'");
    }
    return "food:80000";
  } catch (rawError) {
    throw new ConfigStorageError(filePath, "加载系统预算配置文件失败", rawError);
  }
}
```

- **看第 16、21、23 行的小工具语法**：
  - `.split(":")` 把字符串按冒号切成字符串数组（如 `"food:80000"` → `["food", "80000"]`）；
  - `parts[0]?.trim()` 用到了**可选链运算符（Optional Chaining `?.`）**——因为我们开启了 `noUncheckedIndexedAccess`，`parts[0]` 类型是 `string | undefined`；写成 `?.trim()` 的意思是“如果左侧不是 `undefined`/`null` 就调用 `.trim()`，否则直接安全返回 `undefined` 而绝不崩溃”，再配合 `?? ""` 兜底成空字符串；
  - `Number(rawAmount)` 把数字文字显式转换成 `number`（非法文字会变成 `NaN`，紧接着就会被 `Number.isInteger` 拦下）。

**文件 3**：`demos/L11-D01-esm-modules-and-custom-errors/src/index.ts`（完整 39 行）

```ts
// demos/L11-D01-esm-modules-and-custom-errors/src/index.ts
import type { BudgetRule } from "./budget-parser.js";
import { loadCriticalConfig, parseBudgetLine } from "./budget-parser.js";
import { AppError, ConfigStorageError } from "./errors.js";

function formatRule(rule: BudgetRule): string {
  return `分类=${rule.category}，月度限额=${(rule.limitCents / 100).toFixed(2)} 元`;
}

console.log("=== 实验 1：ESM 具名导入与可预期输入校验（走 Result，不中断程序） ===");
const samples = ["food:80000", "study:-500", "invalid-line"];
for (const sample of samples) {
  const result = parseBudgetLine(sample);
  if (result.ok) {
    console.log(`  [通过] "${sample}" -> ${formatRule(result.value)}`);
  } else {
    console.log(`  [业务拒绝] "${sample}" -> ${result.reason}`);
  }
}

console.log("\n=== 实验 2：不可恢复系统故障（自定义 Error 类 + instanceof + cause 错误链） ===");
try {
  loadCriticalConfig("/etc/ledger/config.json", true);
} catch (error) {
  if (error instanceof ConfigStorageError) {
    const rootCause =
      error.cause instanceof Error ? error.cause.message : String(error.cause);
    console.log(`  [精准捕获] name=${error.name} | code=${error.code}`);
    console.log(`  [故障位置] filePath=${error.filePath}`);
    console.log(`  [业务摘要] message=${error.message}`);
    console.log(`  [底层根因] cause=${rootCause}`);
    console.log(`  [继承验证] error instanceof AppError = ${error instanceof AppError}`);
  } else {
    console.log("  [未知错误]", error);
  }
}

console.log("\n=== 实验 3：保留 cause 链 vs 裸抛 new Error 的排障信息对比 ===");
const nakedError = new Error("加载系统预算配置文件失败");
console.log(`  裸抛 Error：name=${nakedError.name} | cause=${String(nakedError.cause)}（丢失底层权限报错！）`);
```

#### 第 3 步：动手改错实验（Break-It Lab · 2 组）

##### 改错实验 1：触发 ESM 严格导入红线（`TS1484` 与 `TS2835`）
1. 打开 `demos/L11-D01-esm-modules-and-custom-errors/src/index.ts` 第 `1` 行，先把 `import type { BudgetRule } from "./budget-parser.js";` 中的 `type` 删掉，改成 `import { BudgetRule } from "./budget-parser.js";`。
2. 运行类型检查：
   ```powershell
   pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck
   ```
3. **你会看到的真实报错**：
   ```text
   src/index.ts(1,10): error TS1484: 'BudgetRule' is a type and must be imported using a type-only import when 'verbatimModuleSyntax' is enabled.
   ```
4. 接着把第 `1` 行改成 `import type { BudgetRule } from "./budget-parser";`（补回 `type` 但故意去掉 `.js` 后缀），再次运行 `typecheck`，你会看到：
   ```text
   src/index.ts(1,33): error TS2835: Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './budget-parser.js'?
   ```
5. **人话翻译与底层启示**：在严格 ESM 下，纯类型必须用 `import type` 确保运行期 100% 擦除无残留；相对路径必须带 `.js` 扩展名确保编译后 Node.js 运行时寻址无偏差。
6. **实验收尾**：还原为 `import type { BudgetRule } from "./budget-parser.js";`，再跑 `typecheck` 恢复通过。

##### 改错实验 2：包装异常时忘传 `rawError`（`cause` 断链惨案）
1. 打开 `demos/L11-D01-esm-modules-and-custom-errors/src/budget-parser.ts` 第 `45` 行，将：
   `throw new ConfigStorageError(filePath, "加载系统预算配置文件失败", rawError);`
   临时改成：
   `throw new ConfigStorageError(filePath, "加载系统预算配置文件失败");`
2. 依次运行 `typecheck` 和 `start`：
   ```powershell
   pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run typecheck
   pnpm --filter @ts-expert/demo-l11-d01-esm-modules-and-custom-errors run start
   ```
3. **你会看到的真实变化**：`typecheck` 竟然一声不吭全绿通过，但实验 2 输出变成了：
   ```text
     [底层根因] cause=undefined
   ```
4. **人话翻译与底层启示**：因为 `cause` 是可选参数，漏传它编译器不会拦你，但线上排障时最致命的原始报错 `EACCES: permission denied` 会瞬间人间蒸发！因此养成肌肉记忆：**凡是在 `catch (rawError)` 里包装重抛异常，永远记得把 `rawError` 挂进 `cause`！**
5. **实验收尾**：把第 45 行补回第三个参数 `rawError`，再跑 `start` 确认 `cause=EACCES:...` 恢复。

---

### 4.2 Demo 2：Vitest AAA 单元测试驱动修复日期边界 Bug

- **所在目录**：`demos/L11-D02-vitest-aaa-and-date-bugfix/`
- **本 Demo 只讲透一件事**：用 Vitest 的 AAA 三段式边界单元测试，彻底堵住 JS 原生 `Date` 静默滚月（`2026-02-30` → `2026-03-02`）与区间临界漏等号两类经典 Bug，并亲手踩一次 `toBe` vs `toEqual` 的对象断言坑。

#### 第 1 步：先运行测试与演示
在仓库根目录执行：

```powershell
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run typecheck
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test
pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run start
```

**预期输出（你的终端应看到 8 条单测全部绿灯通过，及完全一致的控制台对比输出）：**

```text
 ✓ src/date-utils.test.ts (8 tests)

 Test Files  1 passed (1)
      Tests  8 passed (8)
```

```text
=== 实验 1：JS 原生 Date.UTC 静默滚月陷阱 vs parseIsoDate 严格拦截 ===
  原生 Date.UTC(2026, 1, 30) 静默滚月结果：2026-03-02（根本没报错！）
  parseIsoDate("2024-02-29") -> 合法（2024 年 2 月 29 日）
  parseIsoDate("2025-02-29") -> 拦截：日历中不存在该日期：2025-02-29
  parseIsoDate("2026-02-30") -> 拦截：日历中不存在该日期：2026-02-30

=== 实验 2：闭区间日期边界判断 [2026-12-01, 2026-12-31] ===
  2026-11-30 是否在区间内：false
  2026-12-01 是否在区间内：true
  2026-12-31 是否在区间内：true
  2027-01-01 是否在区间内：false
```

#### 第 2 步：逐文件拆解完整代码（零跳步）

**被测纯函数模块**：`demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.ts`（完整 69 行）

```ts
// demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.ts
export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export type DateParseResult =
  | { readonly ok: true; readonly value: CalendarDate }
  | { readonly ok: false; readonly reason: string };

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 严格解析 YYYY-MM-DD 格式的真实日历日期：
 * 先校验格式，再用 Date.UTC 回核年月日，彻底堵住 JS new Date("2026-02-30") 静默滚月陷阱。
 */
export function parseIsoDate(raw: string): DateParseResult {
  const match = ISO_DATE_PATTERN.exec(raw.trim());
  if (match === null) {
    return { ok: false, reason: `日期格式必须为 YYYY-MM-DD，收到：${raw}` };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // JS 的月份从 0 开始（0 表示 1 月，1 表示 2 月），构造后再反向核对是否发生跨月顺延
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const isRealCalendarDate =
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day;

  if (!isRealCalendarDate) {
    return { ok: false, reason: `日历中不存在该日期：${raw}` };
  }

  return { ok: true, value: { year, month, day } };
}

/**
 * 判断 target 是否落在闭区间 [start, end] 内（包含首尾当天）。
 * 先对三个输入做 trim 归一化后再校验与比较；若传入非法日期或起止反转（start > end），主动抛出 RangeError。
 */
export function isWithinDateRange(
  target: string,
  start: string,
  end: string,
): boolean {
  const normalizedTarget = target.trim();
  const normalizedStart = start.trim();
  const normalizedEnd = end.trim();

  const targetParsed = parseIsoDate(normalizedTarget);
  const startParsed = parseIsoDate(normalizedStart);
  const endParsed = parseIsoDate(normalizedEnd);

  if (!targetParsed.ok || !startParsed.ok || !endParsed.ok) {
    throw new RangeError("日期区间参数必须是合法的 YYYY-MM-DD 日历日期");
  }
  if (normalizedStart > normalizedEnd) {
    throw new RangeError(
      `起始日期（${normalizedStart}）不能晚于结束日期（${normalizedEnd}）`,
    );
  }

  // 归一化后的等宽 YYYY-MM-DD 字符串，其字典序与时间先后完全一致
  return normalizedTarget >= normalizedStart && normalizedTarget <= normalizedEnd;
}
```

- **看第 18 行 `ISO_DATE_PATTERN.exec(raw.trim())`**：正则的 `.exec()` 方法像“扫码提取器”——匹配失败返回 `null`，匹配成功返回一个数组，`match[1]`、`match[2]`、`match[3]` 分别对应正则里三对圆括号抓出来的年、月、日字符串！
- **看第 28–32 行回核技巧**：当输入 `"2026-02-30"` 时，`Date.UTC(2026, 1, 30)` 会偷偷滚成 2026 年 3 月 2 日；紧接着我们反查 `utcDate.getUTCMonth()` 发现变成了 `2`（3 月）而不是 `1`（2 月），瞬间识破假日期！
- **看第 50–52 行先 `.trim()` 归一化**：这一步非常关键！因为 `parseIsoDate` 内部允许带首尾空格，如果 `isWithinDateRange` 不先对三个参数统一 `.trim()` 就直接比大小，空格字符（编码值小于数字 `'2'`）会让 `" 2026-12-15 "` 误判为比 `"2026-12-01"` 更小！
- **看第 59、62 行 `RangeError`**：`RangeError` 是 JS 语言自带的内置错误子类，专门用来表示“传入的数值或区间范围不合法”（比如非法日期或结束日期早于开始日期）。
- **看第 68 行字典序比较**：当日期经过归一化并严格保证 4 位年 + 2 位月 + 2 位日等宽格式（`YYYY-MM-DD`）时，字符串的**字典序（Lexicographical Order，按字符逐位从左到右比大小）**与真实日历先后顺序 100% 等价！

**Vitest 单元测试文件**：`demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.test.ts`（完整 104 行）

```ts
// demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.test.ts
import { describe, expect, it } from "vitest";
import { isWithinDateRange, parseIsoDate } from "./date-utils.js";

describe("parseIsoDate — 正常日期与边界日历校验", () => {
  it("应正确解析合法闰年 2 月 29 日（对象断言必须用 toEqual）", () => {
    // Arrange（准备输入）
    const leapDay = "2024-02-29";

    // Act（执行被测函数）
    const result = parseIsoDate(leapDay);

    // Assert（核对深层对象值是否相等）
    expect(result).toEqual({
      ok: true,
      value: { year: 2024, month: 2, day: 29 },
    });
  });

  it("应拦截平年不存在的 2 月 29 日", () => {
    // Arrange
    const nonLeapDay = "2025-02-29";

    // Act
    const result = parseIsoDate(nonLeapDay);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("日历中不存在该日期");
    }
  });

  it("应拦截 2026-02-30，绝不允许像原生 Date 那样静默滚到 3 月 2 日", () => {
    // Arrange
    const rolloverTrap = "2026-02-30";

    // Act
    const result = parseIsoDate(rolloverTrap);

    // Assert
    expect(result.ok).toBe(false);
  });

  it("应拒绝斜杠分隔的非标准日期格式", () => {
    // Arrange
    const wrongFormat = "2026/12/13";

    // Act
    const result = parseIsoDate(wrongFormat);

    // Assert
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("YYYY-MM-DD");
    }
  });
});

describe("isWithinDateRange — 闭区间边界与异常拦截", () => {
  it("处于区间内部与恰好落在起始/结束边界当天时，均应返回 true", () => {
    // Arrange
    const start = "2026-12-01";
    const end = "2026-12-31";

    // Act & Assert
    expect(isWithinDateRange("2026-12-15", start, end)).toBe(true);
    expect(isWithinDateRange("2026-12-01", start, end)).toBe(true);
    expect(isWithinDateRange("2026-12-31", start, end)).toBe(true);
  });

  it("带首尾空格的合法日期应先归一化再比较，绝不因空格误判或绕过反转校验", () => {
    // Arrange & Act & Assert
    expect(isWithinDateRange(" 2026-12-15 ", " 2026-12-01 ", " 2026-12-31 ")).toBe(
      true,
    );
    expect(() =>
      isWithinDateRange("2026-12-15", " 2026-12-31 ", "2026-12-01"),
    ).toThrow(RangeError);
  });

  it("早于起始日或晚于结束日时，应返回 false", () => {
    // Arrange
    const start = "2026-12-01";
    const end = "2026-12-31";

    // Act & Assert
    expect(isWithinDateRange("2026-11-30", start, end)).toBe(false);
    expect(isWithinDateRange("2027-01-01", start, end)).toBe(false);
  });

  it("起始日期晚于结束日期或传入非法日历日期时，应抛出 RangeError", () => {
    // Arrange
    const reversedStart = "2026-12-31";
    const reversedEnd = "2026-12-01";

    // Act & Assert
    expect(() =>
      isWithinDateRange("2026-12-15", reversedStart, reversedEnd),
    ).toThrow(RangeError);
    expect(() =>
      isWithinDateRange("2026-02-30", "2026-02-01", "2026-03-01"),
    ).toThrow(RangeError);
  });
});
```

- **特别盯紧第 97–102 行 `expect(() => isWithinDateRange(...)).toThrow(RangeError)`**：为什么必须外包一层箭头函数 `() => ...`？因为如果你直接写成 `expect(isWithinDateRange(...))`，函数在进到 `expect()` 之前就已经当场炸飞中断了，`expect` 根本来不及接住它！只有包成回调函数交给 Vitest 自己去 `try...catch` 执行，`.toThrow(RangeError)` 才能正确验证它确实抛出了 `RangeError`！

**控制台演示入口**：`demos/L11-D02-vitest-aaa-and-date-bugfix/src/index.ts`（完整 23 行）

```ts
// demos/L11-D02-vitest-aaa-and-date-bugfix/src/index.ts
import { isWithinDateRange, parseIsoDate } from "./date-utils.js";

console.log("=== 实验 1：JS 原生 Date.UTC 静默滚月陷阱 vs parseIsoDate 严格拦截 ===");
const naiveRollover = new Date(Date.UTC(2026, 1, 30)).toISOString().slice(0, 10);
console.log(`  原生 Date.UTC(2026, 1, 30) 静默滚月结果：${naiveRollover}（根本没报错！）`);

const samples = ["2024-02-29", "2025-02-29", "2026-02-30"];
for (const sample of samples) {
  const checked = parseIsoDate(sample);
  if (checked.ok) {
    const { year, month, day } = checked.value;
    console.log(`  parseIsoDate("${sample}") -> 合法（${year} 年 ${month} 月 ${day} 日）`);
  } else {
    console.log(`  parseIsoDate("${sample}") -> 拦截：${checked.reason}`);
  }
}

console.log("\n=== 实验 2：闭区间日期边界判断 [2026-12-01, 2026-12-31] ===");
for (const day of ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"]) {
  console.log(
    `  ${day} 是否在区间内：${isWithinDateRange(day, "2026-12-01", "2026-12-31")}`,
  );
}
```

> 顺手说明第 4 行的 `.toISOString().slice(0, 10)`：`Date` 对象的 `.toISOString()` 会输出标准国际时间字符串（如 `"2026-03-02T00:00:00.000Z"`），再用 `.slice(0, 10)` 截取前 10 个字符，就得到 `"2026-03-02"`。

#### 第 3 步：动手改错实验（Break-It Lab · 2 组）

##### 改错实验 1：漏写临界等号，看边界测试 1 秒标红抓虫
1. 打开 `demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.ts` 第 `68` 行，把：
   `return normalizedTarget >= normalizedStart && normalizedTarget <= normalizedEnd;`
   故意改成：
   `return normalizedTarget > normalizedStart && normalizedTarget < normalizedEnd;`
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test
   ```
3. **你会看到的真实红灯报错**：
   ```text
   FAIL  src/date-utils.test.ts > isWithinDateRange — 闭区间边界与异常拦截 > 处于区间内部与恰好落在起始/结束边界当天时，均应返回 true
   AssertionError: expected false to be true // Object.is equality

   - Expected
   + Received

   - true
   + false

    ❯ src/date-utils.test.ts:67:57
   ```
4. **人话翻译与底层启示**：编译器对 `>` 和 `>=` 都放行，但只要我们提前写好了起始日与结束日当天的边界单测，任何手滑改坏临界条件的改动都会在不到 1 秒内被红灯精准钉死！
5. **实验收尾**：改回 `>=` 和 `<=`，重跑 `test` 确认恢复 8 条全绿。

##### 改错实验 2：对对象误用 `.toBe()`，亲眼见证 `Object.is equality` 失败
1. 打开 `demos/L11-D02-vitest-aaa-and-date-bugfix/src/date-utils.test.ts` 第 `13` 行，把 `expect(result).toEqual({` 临时改成 `expect(result).toBe({`。
2. 运行测试：
   ```powershell
   pnpm --filter @ts-expert/demo-l11-d02-vitest-aaa-and-date-bugfix run test
   ```
3. **你会看到的真实红灯报错**：
   ```text
   AssertionError: expected { ok: true, …(1) } to be { ok: true, …(1) } // Object.is equality

   If it should pass with deep equality, replace "toBe" with "toStrictEqual"

   Expected: { ok: true, …(1) }
   Received: serializes to the same string

   Compared values have no visual difference.
   ```
4. **人话翻译与底层启示**：看到 `Compared values have no visual difference.`（“两个值肉眼看起来一模一样”）就是最经典的 `L04` 引用相等陷阱——`result` 和你在断言里新写的 `{ ok: true, ... }` 是堆内存里的两个不同对象！从此牢记：**原始值用 `toBe`，对象和数组内容比较用 `toEqual`（或 `toStrictEqual`）**。
5. **实验收尾**：把第 13 行改回 `.toEqual({`，重跑 `test` 确认恢复全绿。

---

## 5. 底层原理剖析（知其然更知其所以然）

1. **为什么 ESM 静态结构能同时帮到编译器、编辑器和构建工具？**
   - 早期老式模块写法（CommonJS `require(...)`）允许把模块路径拼在 `if` 分支里动态计算，工具在代码真正跑起来之前很难看清谁依赖了谁；
   - 现代 ESM 的 `import`/`export` 必须写在模块顶层且路径是静态字面量，因此在**代码还没运行的静态分析阶段**，TS 编译器就能画出完整的依赖图、精准执行 `import type` 零残留擦除，构建工具也能放心做 **Tree-Shaking（死代码消除）**。
2. **自定义错误类 `extends Error` 与 `instanceof` 在运行时靠什么工作？**
   - `ConfigStorageError extends AppError extends Error` 在运行时通过 JavaScript 的**原型链（Prototype Chain）**串联起来；
   - 当你执行 `error instanceof AppError` 时，引擎会顺着 `error` 的原型链一路往上查：`ConfigStorageError.prototype → AppError.prototype → Error.prototype`，只要沿途命中就返回 `true`！正因如此，业务层可以针对具体子类（`ConfigStorageError`）做精细处理，顶层总控台也可以用基类（`AppError`）统一兜底。
   - 同时，现代 Node.js（ES2022+）的 `new Error(message, { cause })` 把底层异常存为一个不可枚举的 `cause` 属性，既不污染常规属性遍历，又能被日志系统与排障工具层层追查完整因果链。
3. **Vitest 为什么跑 TS/ESM 单测比传统工具快那么多？**
   - Vitest 底层复用 Vite 的即时按需转译管线：只编译当前测试文件实际 `import` 到的 `.ts` 文件，而且默认在内存里直接支持现代 ESM 与 `.js` 扩展名映射，完全不需要自己折腾一堆复杂的 Babel（早期前端常用的传统 JS 语法转译工具）或旧式转译配置文件。

---

## 6. 实战项目集成与 P1 结项验收（`projects/p1-cli-expense-tracker/`）

终于到了激动人心的 **P1 结项验收时刻**！本课我们在 `projects/p1-cli-expense-tracker/` 中补齐最后两块拼图：① **真实可用的 CLI 参数解析器与可测试异步运行器**；② **覆盖全部核心模块与前序交接所有边界条件的 5 套 Vitest 单元测试（29 条用例）**。

> **新术语解释**：
> - **命令行参数向量（`process.argv`）与退出码（`process.exitCode`）** —— Node.js 启动脚本时自动把终端敲入的命令拆成字符串数组放进 `process.argv`（前两项固定是 Node 路径和脚本路径，因此 `process.argv.slice(2)` 才是用户传入的真正子命令与选项）；`process.exitCode = 1` 用来优雅通知操作系统“本次命令失败”而不强行截断正在刷出的日志。
> - **标准输出流与标准错误流（`stdout` / `stderr`）** —— 终端背后的两条独立文字管道：`console.log` 走 `stdout`（正常业务输出），`console.error` 走 `stderr`（错误告警输出），便于自动化脚本和运维日志分开收集。
> - **依赖参数注入（Dependency Injection Preview）** —— 把原本写死在函数里的 `console.log` / 文件路径改成通过可选参数 `io: CliIo` 传进来：正常运行时默认接真实控制台，写单元测试时传内存数组进去就能直接断言输出内容，无需慢吞吞地启动子进程！（这套思想将在 Phase 4 `L25` NestJS 升维为完整 DI 容器。）

### 本课改动文件清单

| 操作 | 文件路径 | 职责说明 |
| :---: | :--- | :--- |
| `修改` | `projects/p1-cli-expense-tracker/package.json` | 新增 `"test": "vitest run"` 测试脚本（复用仓库根部已锁定的 `vitest`） |
| `新增` | `projects/p1-cli-expense-tracker/src/errors/cli-error.ts` | 定义顶层自定义错误类 `CliFatalError extends Error`（含 `code`、`exitCode` 与 `cause` 链） |
| `新增` | `projects/p1-cli-expense-tracker/src/cli/arg-parser.ts` | 零依赖纯函数 `parseCliArgs` 与 `formatCliParseError`（复用 Zod 枚举校验，零 `any`、零 `as`） |
| `新增` | `projects/p1-cli-expense-tracker/src/cli/runner.ts` | 可注入 `CliIo` 的异步 CLI 运行器 `runCli`（支持 `help`、`demo` 与全部 8 个真实交互记账子命令） |
| `修改` | `projects/p1-cli-expense-tracker/src/index.ts` | 瘦身为 30 行极简 ESM 入口，透传 `process.argv.slice(2)` 并统一收口 `CliFatalError` |
| `新增` | `projects/p1-cli-expense-tracker/src/utils/collection.test.ts` | 7 条单测：覆盖 `filterItems`、`paginateItems` 越界空页、`groupBy` `"__proto__"` 与 `"toString"` 原型防护 |
| `新增` | `projects/p1-cli-expense-tracker/src/services/expense-ledger.test.ts` | 6 条单测：覆盖增删不可变性、全部 `LedgerError`、组合查询、降序分类汇总与正负结余 |
| `新增` | `projects/p1-cli-expense-tracker/src/services/report-generator.test.ts` | 4 条单测：覆盖 `pickNumericMetric` 与 `buildLedgerReport`（含无支出币种 `topExpenseCategory === undefined` 边界） |
| `新增` | `projects/p1-cli-expense-tracker/src/services/ledger-storage.test.ts` | 5 条沙盒隔离单测：覆盖 `ENOENT`、原子写入零 `.tmp` 残留、损坏 JSON、脏字段与重复 ID 拦截 |
| `新增` | `projects/p1-cli-expense-tracker/src/cli/cli.test.ts` | 7 条单测：覆盖 `CliFatalError`、`parseCliArgs` 全部 8 个子命令与 5 种错误码（含空白 `--file`）及 `runCli` 端到端闭环 |
| `修改` | `projects/p1-cli-expense-tracker/README.md` | 更新为 P1 结项验收完成版，补齐分层图与真实命令行交互指南 |

### 关键实现步骤与代码解析

#### 第 1 步：顶层自定义错误类（`src/errors/cli-error.ts`，完整 20 行）

```ts
// projects/p1-cli-expense-tracker/src/errors/cli-error.ts
/**
 * CLI 顶层不可恢复系统异常类：
 * 用于在程序最外层统一收口非预期崩溃，携带结构化错误码、退出码与底层原始 cause 链。
 */
export class CliFatalError extends Error {
  readonly code: string;
  readonly exitCode: number;

  constructor(
    code: string,
    message: string,
    cause?: unknown,
    exitCode = 1,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "CliFatalError";
    this.code = code;
    this.exitCode = exitCode;
  }
}
```

#### 第 2 步：极简 ESM 顶层入口（`src/index.ts`，完整 30 行）

```ts
// projects/p1-cli-expense-tracker/src/index.ts
import { runCli } from "./cli/runner.js";
import { CliFatalError } from "./errors/cli-error.js";

/**
 * 极简 ESM 顶层入口：
 * 负责向 runCli 传入命令行参数、设置标准退出码，并统一收口不可预期的顶层异常。
 */
async function main(): Promise<void> {
  try {
    const exitCode = await runCli(process.argv.slice(2));
    process.exitCode = exitCode;
  } catch (rawError) {
    const fatalError =
      rawError instanceof CliFatalError
        ? rawError
        : new CliFatalError(
            "UNEXPECTED_CLI_CRASH",
            "CLI 运行期间发生未预期系统异常",
            rawError,
          );
    const rootCause =
      fatalError.cause instanceof Error
        ? fatalError.cause.message
        : String(fatalError.cause);
    console.error(`[系统异常:${fatalError.code}] ${fatalError.message}（根因：${rootCause}）`);
    process.exitCode = fatalError.exitCode;
  }
}

await main();
```

- **模块化瘦身的威力**：对比 `L10` 时 363 行的 `src/index.ts`，现在入口只剩 30 行清晰代码！因为所有解析与运行逻辑都被抽进了纯函数 `src/cli/arg-parser.ts` 与可注入 `CliIo` 的 `src/cli/runner.ts`，Vitest 可以毫秒级直接测试整条 CLI 链路！

#### 第 3 步：零依赖纯函数 CLI 参数解析关键片段（`src/cli/arg-parser.ts`）

> `src/cli/arg-parser.ts` 全长 515 行（完整代码已落盘于仓库，支持全部 8 个业务子命令 + `help`/`demo`，并对必填项与可选 `--file`/筛选参数统一做 `.trim()` 与空白校验）。下面重点看它的核心契约与选项提取设计（第 1–78 行）：

```ts
// projects/p1-cli-expense-tracker/src/cli/arg-parser.ts (第 1–78 行)
import {
  CurrencyCodeSchema,
  ExpenseCategorySchema,
  TransactionKindSchema,
} from "../schemas/expense-schema.js";
import type { CliCommand } from "../types/command.js";
import type {
  CurrencyCode,
  ExpenseCategory,
  ExpenseFilter,
  TransactionKind,
} from "../types/expense.js";
import { normalizeRawNote } from "../types/expense.js";
import type { Result } from "../types/result.js";
import { assertNever } from "../types/result.js";

// CLI 解析后的顶层动作可辨识联合：help / demo / 真实账本业务命令
export type ParsedCliAction =
  | { readonly action: "help" }
  | { readonly action: "demo" }
  | {
      readonly action: "command";
      readonly command: CliCommand;
      readonly filePath?: string;
    };

// CLI 参数解析失败的结构化错误联合（判别字段为 code）
export type CliParseError =
  | { readonly code: "UNKNOWN_COMMAND"; readonly command: string }
  | { readonly code: "MISSING_OPTION"; readonly flag: string }
  | { readonly code: "MISSING_OPTION_VALUE"; readonly flag: string }
  | { readonly code: "UNKNOWN_OPTION"; readonly flag: string }
  | {
      readonly code: "INVALID_OPTION_VALUE";
      readonly flag: string;
      readonly received: string;
      readonly expected: string;
    };

type FlagMap = Readonly<Record<string, string>>;

function extractFlags(
  tokens: readonly string[],
  allowedFlags: ReadonlySet<string>,
): Result<FlagMap, CliParseError> {
  const values: Record<string, string> = {};

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) {
      continue;
    }
    if (!token.startsWith("--")) {
      return {
        ok: false,
        error: { code: "UNKNOWN_OPTION", flag: token },
      };
    }
    if (!allowedFlags.has(token)) {
      return {
        ok: false,
        error: { code: "UNKNOWN_OPTION", flag: token },
      };
    }

    const nextValue = tokens[index + 1];
    if (nextValue === undefined || nextValue.startsWith("--")) {
      return {
        ok: false,
        error: { code: "MISSING_OPTION_VALUE", flag: token },
      };
    }
    values[token] = nextValue;
    index += 1;
  }

  return { ok: true, value: values };
}
```

- **看这 4 处企业级细节**：
  1. **看第 48–75 行计数循环如何“成对吃掉选项和值”**：终端传入的 `tokens` 是一维数组（如 `["--currency", "CNY", "--file", "a.json"]`）。传统计数循环 `for (let index = 0; index < tokens.length; index += 1)` 每次按位置读取 `token`（遇异常空位用 `continue` 跳过本轮），并用 `.startsWith("--")` 确认它是 `--` 开头的选项名；读完它的配对取值 `tokens[index + 1]` 后，**第 74 行再手动执行一次 `index += 1`**，把已经吃掉的取值（`"CNY"`）跨过去，防止下一轮循环把 `"CNY"` 误当成新的选项名！
  2. **只读白名单 `ReadonlySet<string>`**：每个子命令把允许接收的参数放进 `ReadonlySet`（不可增删的去重集合），用户拼错参数名（如 `--currecy`）立刻返回 `UNKNOWN_OPTION`，绝不悄悄忽略！
  3. **复用 `L10` 的 Zod Schema 校验枚举**：`parseKindValue` / `parseCategoryValue` / `parseCurrencyValue` 直接调用 `TransactionKindSchema.safeParse(raw)`，**全程零 `as` 类型强转**，且与本地文件校验共用同一套单一真相源！
  4. **遵守 `exactOptionalPropertyTypes`**：构造可选 `ExpenseFilter` 时采用 `...(kind !== undefined ? { kind } : {})` 按需展开，绝不把 `{ kind: undefined }` 塞进可选属性；同时 `getOptionalFileFlag` 专门拦截 `--file "   "` 纯空白路径，防住脏路径透传给存储层。

#### 第 4 步：可注入 `CliIo` 的异步 CLI 运行器（`src/cli/runner.ts`，全长 443 行）

为了呼应前面讲的“依赖参数注入”，看看 `src/cli/runner.ts` 是如何用短短十几行接口把控制台输出与默认文件路径“活插拔”解耦的：

**片段 A（第 26–39 行）：定义 `CliIo` 注入契约与真实控制台默认实现**

```ts
// projects/p1-cli-expense-tracker/src/cli/runner.ts (第 26–39 行)
/**
 * 可注入的 CLI 输入输出与默认路径接口，便于 Vitest 单元测试捕获输出而不依赖真实控制台
 */
export interface CliIo {
  readonly log: (line: string) => void;
  readonly error: (line: string) => void;
  readonly defaultLedgerPath?: string;
  readonly demoTmpDir?: string;
}

const DEFAULT_CLI_IO: CliIo = {
  log: (line) => console.log(line),
  error: (line) => console.error(line),
};
```

**片段 B（第 380–443 行）：`runCli` 完整调度流程（参数解析 → 加载 → 分发 → 写操作原子落盘 → 返回退出码）**

```ts
// projects/p1-cli-expense-tracker/src/cli/runner.ts (第 380–443 行)
/**
 * 可测试的 CLI 异步运行器：
 * 解析命令行参数 -> 按需加载本地 JSON -> 分发业务命令 -> 写操作原子落盘 -> 返回标准退出码（0 / 1）。
 */
export async function runCli(
  argv: readonly string[],
  io: CliIo = DEFAULT_CLI_IO,
): Promise<number> {
  const parsed = parseCliArgs(argv);
  if (!parsed.ok) {
    io.error(`[参数错误:${parsed.error.code}] ${formatCliParseError(parsed.error)}`);
    return 1;
  }

  const targetAction = parsed.value;
  switch (targetAction.action) {
    case "help":
      renderHelp(io.log);
      return 0;
    case "demo":
      return runBuiltInDemo(io);
    case "command": {
      const ledgerPath =
        targetAction.filePath ??
        io.defaultLedgerPath ??
        join(import.meta.dirname, "..", "..", "tmp", "cli-ledger.json");

      const loadResult = await loadLedgerFromFile(ledgerPath);
      if (!loadResult.ok) {
        io.error(
          `[存储拦截:${loadResult.error.code}] ${formatStorageError(loadResult.error)}`,
        );
        return 1;
      }

      const dispatchResult = executeCommand(loadResult.value, targetAction.command);
      if (!dispatchResult.ok) {
        renderDispatchedError(dispatchResult.error, io.error);
        return 1;
      }

      if (
        dispatchResult.value.type === "add" ||
        dispatchResult.value.type === "remove"
      ) {
        const saveResult = await saveLedgerToFile(
          ledgerPath,
          dispatchResult.value.records,
        );
        if (!saveResult.ok) {
          io.error(
            `[存储拦截:${saveResult.error.code}] ${formatStorageError(saveResult.error)}`,
          );
          return 1;
        }
      }

      renderSuccess(dispatchResult.value, io.log);
      return 0;
    }
    default:
      return assertNever(targetAction, "runCli");
  }
}
```

- **看第 386 行 `io: CliIo = DEFAULT_CLI_IO`**：真实终端运行 `src/index.ts` 时不传第二个参数，默认自动连上 `console.log`/`console.error`；而在 `cli.test.ts` 里，我们传入把每行推进 `logs[]`/`errors[]` 数组的内存 `CliIo` 和沙盒路径 `defaultLedgerPath`，就能毫秒级端到端验证整条命令链路的输出和退出码！

#### 第 5 步：隔离文件系统单元测试示范（`src/services/ledger-storage.test.ts`，全长 164 行）

为了避免多条文件测试互相抢同一个 `tmp/ledger.json`，我们用 `beforeEach` + `mkdtemp(join(tmpdir(), "p1-ledger-storage-"))` 给每条用例分配独立临时文件夹，并在 `afterEach` 里用 `rm(..., { recursive: true, force: true })` 彻底清场：

```ts
// projects/p1-cli-expense-tracker/src/services/ledger-storage.test.ts (第 1–61 行核心隔离与原子写入验证)
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ExpenseRecord } from "../types/expense.js";
import {
  formatStorageError,
  loadLedgerFromFile,
  saveLedgerToFile,
} from "./ledger-storage.js";

describe("ledger-storage — 本地 JSON 原子持久化与 Zod 边界隔离测试", () => {
  let sandboxDir = "";

  beforeEach(async () => {
    // 每条用例独享一个全新系统临时目录，杜绝多条文件测试互相踩踏
    sandboxDir = await mkdtemp(join(tmpdir(), "p1-ledger-storage-"));
  });

  afterEach(async () => {
    if (sandboxDir !== "") {
      await rm(sandboxDir, { recursive: true, force: true });
    }
  });

  it("首次冷启动文件不存在（ENOENT）时应安全返回空账本数组", async () => {
    // Arrange
    const missingFile = join(sandboxDir, "not-created-yet.json");

    // Act
    const result = await loadLedgerFromFile(missingFile);

    // Assert
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("原子保存后再重读应保持数据 100% 一致，且目录内不残留 .tmp 临时文件", async () => {
    // Arrange
    const ledgerPath = join(sandboxDir, "nested", "ledger.json");
    const records: readonly ExpenseRecord[] = [
      {
        id: "REC-001",
        createdAt: "2026-12-13",
        kind: "expense",
        category: "food",
        amountCents: 3850,
        currency: "CNY",
        note: "原子写入测试午餐",
      },
    ];

    // Act
    const saved = await saveLedgerToFile(ledgerPath, records);
    const reloaded = await loadLedgerFromFile(ledgerPath);
    const filesInDir = await readdir(join(sandboxDir, "nested"));

    // Assert
    expect(saved).toEqual({ ok: true, value: undefined });
    expect(reloaded).toEqual({ ok: true, value: records });
    expect(filesInDir).toEqual(["ledger.json"]);
  });
```

- **看第 55、60 行 `readdir(...)` 验证**：`readdir`（`node:fs/promises` 读取目录下所有文件名的异步函数）返回结果严格等于 `["ledger.json"]`，直接用自动化断言证明我们的原子写入**没有留下任何孤儿 `.tmp` 临时文件**！
- **其余 4 套测试文件同样已完整落盘仓库**，一次性清偿前序课程记录的全部高危边界验证点：
  - `src/utils/collection.test.ts`：`paginateItems` 越界空页（`hasPrev: false` / `hasNext: false`）、`groupBy` 遇到 `"__proto__"` 与 `"toString"` 时安全落为自有属性且 `Object.getPrototypeOf(grouped) === Object.prototype`（`Object.getPrototypeOf` 用于读取对象的原型，确认原型链丝毫未被污染；测试样本末尾的 `as const` 是常量断言，用来锁死数组元素的只读字面量类型）；
  - `src/services/expense-ledger.test.ts`：新增/删除不可变性、`EMPTY_ID` / `EMPTY_DATE` / `INVALID_AMOUNT` / `DUPLICATE_ID` / `RECORD_NOT_FOUND`、组合筛选、分类降序统计与负净结余；
  - `src/services/report-generator.test.ts`：正常多分类报表 + **无支出币种（仅有收入或空账本）`topExpenseCategory === undefined` 且 `categoryBreakdown` 为空**；
  - `src/cli/cli.test.ts`：`CliFatalError` 继承与 `cause` 链验证、`parseCliArgs` 全部 8 个子命令与 5 种错误码（含未知选项与空白 `--file`）+ `runCli` 端到端交互闭环与退出码 `0`/`1` 验证。

### P1 结项验收命令与真实输出

在仓库根目录依次执行以下验收命令：

```powershell
# 1. 类型检查 + 全部 5 套 Vitest 单元测试（29 条用例）
pnpm --filter @ts-expert/p1-cli-expense-tracker run typecheck
pnpm --filter @ts-expert/p1-cli-expense-tracker run test

# 2. 查看 CLI 交互帮助
pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- help

# 3. 体验真实命令行记账闭环（因 --filter 在 P1 目录内执行，文件实际落盘于 projects/p1-cli-expense-tracker/tmp/manual-cli.json）
pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- add --id REC-101 --date 2026-12-13 --kind expense --category food --amount 3850 --currency CNY --note 午饭牛肉面 --file tmp/manual-cli.json
pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- list --file tmp/manual-cli.json
pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- report --currency CNY --file tmp/manual-cli.json
pnpm --filter @ts-expert/p1-cli-expense-tracker run start -- remove --id REC-101 --file tmp/manual-cli.json

# 体验完毕后可随时删除临时测试账本（PowerShell）：
Remove-Item -Force -ErrorAction SilentlyContinue projects/p1-cli-expense-tracker/tmp/manual-cli.json

# 4. 本课专项校验 + 全仓库 23 包回归验收
pnpm run verify:lesson -- L11
pnpm run verify:all
```

**核心测试验收输出：**

```text
 ✓ src/utils/collection.test.ts (7 tests)
 ✓ src/services/expense-ledger.test.ts (6 tests)
 ✓ src/services/report-generator.test.ts (4 tests)
 ✓ src/services/ledger-storage.test.ts (5 tests)
 ✓ src/cli/cli.test.ts (7 tests)

 Test Files  5 passed (5)
      Tests  29 passed (29)
```

**真实交互 CLI 闭环输出：**

```text
  [成功] 已新增账单 REC-101，当前共 1 条记录
  [REC-101] 2026-12-13 | expense | food | -¥38.50 | 备注：午饭牛肉面
  小计：共 1 条记录
  [CNY 深层只读分析报表] 有效记录 1 条 | 总收入 ¥0.00 | 总支出 ¥38.50 | 净结余 -¥38.50
    最大支出分类：餐饮美食（food）¥38.50（共 1 笔）
  [成功] 已删除账单 REC-101，当前剩余 0 条记录
```

恭喜你！至此 **Phase 1 实战项目 P1（CLI 个人记账与预算分析引擎）全部交付验收完毕**！

---

## 7. 高频报错与踩坑 FAQ

### Q1：导入自己写的 `.ts` 文件时漏写 `.js` 后缀（或写成 `.ts`），报 `TS2835` 或运行时 `ERR_MODULE_NOT_FOUND`
- **根因解析**：本仓库严格启用了 `module: "NodeNext"` + `moduleResolution: "NodeNext"`，它严格遵循 Node.js 原生 ESM 规范——相对路径导入必须显式写出编译输出后的 `.js` 扩展名（即便磁盘源文件是 `.ts`）。
- **一步步修复法**：
  1. 把 `import { foo } from "./foo";` 或 `"./foo.ts"` 统一改为 `import { foo } from "./foo.js";`；
  2. 如果只导入 `interface`/`type`，记得加上 `import type { ... } from "./foo.js";`；
  3. 跑 `pnpm --filter <包名> run typecheck` 确认零报错。

### Q2：测试对象返回时写了 `expect(result).toBe({ ... })`，Vitest 报 `Compared values have no visual difference`
- **根因解析**：`toBe` 底层使用 `Object.is` 比较对象在堆内存里的引用地址（两把不同钥匙），即便两个对象里的每个字段完全一致也会失败。
- **一步步修复法**：
  1. 断言原始值（`number`、`string`、`boolean`、`undefined`）继续用 `.toBe(...)`；
  2. 断言对象或数组内容一律改用 `.toEqual(...)`（若想连 `undefined` 多余键与类实例类型一起严查，可用 `.toStrictEqual(...)`）。

### Q3：测异常抛出写了 `expect(fn()).toThrow()`，或者测异步异常忘了加 `await`，测试结果完全不对劲！
- **根因解析**：
  - 同步函数直接写 `expect(fn()).toThrow()` 时，`fn()` 会先一步炸掉整个测试用例，根本轮不到 `expect` 接手；
  - 异步函数写 `expect(asyncFn()).rejects.toThrow()` 如果漏了 `await`，Vitest 会不等 Promise 结束就直接判定测试“假绿灯通过”！
- **一步步修复法**：
  1. 同步抛错必须包进箭头函数：`expect(() => isWithinDateRange(...)).toThrow(RangeError)`；
  2. 异步抛错必须加 `async` + `await`：`await expect(asyncFn()).rejects.toThrow(ConfigStorageError)`。

### Q4：文件读写测试单独跑全绿，一多加几条就偶发失败或读到上一条留下的旧数据
- **根因解析**：多条测试用例共用了同一个固定路径（如 `tmp/test.json`），测试框架并发或连续执行时会互相覆盖写花文件，违背了“测试隔离”铁律。
- **一步步修复法**：
  1. 在 `describe` 里声明 `let sandboxDir = ""`；
  2. 在 `beforeEach` 中用 `sandboxDir = await mkdtemp(join(tmpdir(), "前缀-"))` 为每条用例新建独立空目录；
  3. 在 `afterEach` 中用 `await rm(sandboxDir, { recursive: true, force: true })` 彻底清理。

---

## 8. 阶梯式自测练习

> 请先独立思考并动手敲代码，再点开参考答案核对思路！

### 第一关：基础概念辨析（2 题）

**题 1**：在 P1 记账引擎中，下面两个场景分别应该采用 **返回 `Result<T, E>`** 还是 **抛出自定义 `Error` 类（带 `{ cause }`）**？为什么？
- 场景 A：用户在终端敲 `add --amount -100` 输入了负数金额。
- 场景 B：程序在最外层运行期间，底层操作系统因未知异常崩溃，需要打印根因并以退出码 `1` 终止。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：场景 A 应返回 **`Result<T, E>`**；场景 B 应抛出 **自定义 `Error` 类（如 `CliFatalError`）并附带 `{ cause }`**。
- **原理解析**：用户输入负数属于日常可预期的业务校验失败，写进返回类型 `Result` 能逼着调用方在编译期就处理好提示；而未知的系统级崩溃无法在业务函数里就地恢复，必须保留原始 `cause` 错误链上抛给入口层统一记录日志并设置 `process.exitCode = 1`。

</details>

**题 2**：某同事给一个计算函数写了 2 条 Vitest 测试，测试覆盖率报告显示 **100%**。能否据此断定这个函数一定没有 Bug？请结合 `toBe` 与 `toEqual` 的区别一并说明。

<details>
<summary>点击展开参考答案与原理解析</summary>

- **答案**：**绝对不能！**
- **原理解析**：代码覆盖率只统计“代码行有没有被执行经过”，并不代表断言真的核对了业务正确性（例如只写 `expect(result).toBeDefined()` 也能刷出 100% 覆盖率，却连加减号写反都抓不住，这就是典型的“永真测试”）。另外，判断原始值用 `toBe`（比较 `Object.is`），判断对象/数组内容必须用 `toEqual`（逐层深度核对），才能真正锁死每一个输出字段的值。

</details>

### 第二关：火眼金睛排错题（2 题）

**题 3**：下面这段代码和配套测试里藏着 **2 处严重工程隐患**（1 处在业务代码，1 处在测试代码），请先不运行，凭直觉把它们揪出来并说明怎么修：

```ts
// 业务函数
async function loadConfigStrict(readText: () => Promise<string>): Promise<string> {
  try {
    return await readText();
  } catch {
    return "";
  }
}

// 测试代码
it("底层读取失败时应拒绝并抛错", async () => {
  const failingReader = async (): Promise<string> => {
    throw new Error("EACCES");
  };
  expect(loadConfigStrict(failingReader)).rejects.toThrow("EACCES");
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **隐患 1（业务代码第 5–7 行：静默吞错）**：`catch { return ""; }` 把底层 `EACCES` 权限故障偷偷吞掉，伪装成正常返回空字符串 `""`，既隐藏了故障又丢失了原始错误根因。
- **隐患 2（测试代码第 15 行：异步断言漏写 `await` 制造“假绿灯”）**：`expect(...).rejects.toThrow(...)` 返回的是一个 Promise，前面没写 `await` 时，Vitest 根本不等断言完成就提前宣布测试通过！哪怕被测函数把错吞了，测试照样可能假绿灯或报未处理拒绝。
- **推荐修复写法**：
```ts
class ConfigReadError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "ConfigReadError";
  }
}

async function loadConfigStrict(readText: () => Promise<string>): Promise<string> {
  try {
    return await readText();
  } catch (rawError) {
    throw new ConfigReadError("读取系统配置失败", rawError);
  }
}

it("底层读取失败时应包装抛出 ConfigReadError 并保留 cause", async () => {
  const failingReader = async (): Promise<string> => {
    throw new Error("EACCES");
  };
  await expect(loadConfigStrict(failingReader)).rejects.toThrow(ConfigReadError);
});
```

</details>

**题 4**：下面是 AI 帮忙生成的 1 条测试代码，请扮演 Code Reviewer 指出它为什么属于“永真测试”，并给出合格的重写方案：

```ts
it("测试按分类统计总金额", () => {
  const records = [
    { id: "1", createdAt: "2026-12-13", kind: "expense", category: "food", amountCents: 1500, currency: "CNY", note: "早餐" },
    { id: "2", createdAt: "2026-12-13", kind: "expense", category: "food", amountCents: 3500, currency: "CNY", note: "午餐" },
  ] as const;

  const summary = summarizeByCategory(records, "CNY", "expense");
  const expectedTotal = summary.reduce((sum, item) => sum + item.totalCents, 0);
  expect(summary[0]?.totalCents).toBe(expectedTotal);
});
```

<details>
<summary>点击展开参考答案与原理解析</summary>

- **问题原因**：`expectedTotal` 是从**被测函数的输出结果 `summary` 本身**反算出来的！如果 `summarizeByCategory` 里把金额多乘了 10 倍算出 `50000`（甚至算错成 `0`），只要数组只有 1 项，`summary[0].totalCents` 就永远等于 `expectedTotal`——这就是典型的“自己证明自己对”的永真测试！
- **合格重写写法**（直接钉死人工心算的独立预期值 `5000` 和笔数 `2`）：
```ts
it("应把两条 food 支出准确合并为 2 笔、合计 5000 分", () => {
  const records = [
    { id: "1", createdAt: "2026-12-13", kind: "expense", category: "food", amountCents: 1500, currency: "CNY", note: "早餐" },
    { id: "2", createdAt: "2026-12-13", kind: "expense", category: "food", amountCents: 3500, currency: "CNY", note: "午餐" },
  ] as const;

  const summary = summarizeByCategory(records, "CNY", "expense");
  expect(summary).toEqual([{ category: "food", count: 2, totalCents: 5000 }]);
});
```

</details>

### 第三关：独立动手拓展题（1 题）

**题 5**：请为 **P1 记账引擎**（或新建一份独立的 Vitest 练习测试文件）构思一个新纯函数 `checkMonthlyBudgetStatus(spentCents: number, limitCents: number)`（预算警戒检查器），并按 AAA 三段式写出至少 **3 条边界单元测试**：
- 业务规则：
  1. 若 `spentCents < 0` 或 `limitCents <= 0` 或任意参数不是整数，抛出 `RangeError`；
  2. 当已支出金额 **严格大于** 预算上限（`spentCents > limitCents`）时，返回 `{ status: "over_budget", remainingCents: limitCents - spentCents }`；
  3. 当已支出金额 **恰好等于或达到预算上限的 80%**（`spentCents * 10 >= limitCents * 8` 且 `spentCents <= limitCents`，注意用整数乘法避免小数精度误差！）时，返回 `{ status: "warning", remainingCents: limitCents - spentCents }`；
  4. 其余情况返回 `{ status: "ok", remainingCents: limitCents - spentCents }`。
- 边界用例要求：必须覆盖 `spentCents === 0`、恰好 80% 临界线、恰好 100% 满额线、超出 1 分钱（`limitCents + 1`）以及非法负数参数抛 `RangeError`！

<details>
<summary>点击展开参考思路与完整可运行实现</summary>

- **拆解思路**：
  1. 先定义可辨识联合返回类型 `BudgetStatusResult`，确保 3 种状态清晰互斥；
  2. 在函数入口先拦住非整数、负支出或非正上限并抛出 `RangeError`；
  3. 用 `spentCents * 10 >= limitCents * 8` 替代 `spentCents / limitCents >= 0.8`，贯彻财务计算的整数无精度损失原则；
  4. 按 AAA 写出覆盖 0、79.9%、80%、100%、超 1 分与异常抛错的边界单测。
- **完整参考实现**：
```ts
import { describe, expect, it } from "vitest";

type BudgetStatusResult =
  | { readonly status: "ok"; readonly remainingCents: number }
  | { readonly status: "warning"; readonly remainingCents: number }
  | { readonly status: "over_budget"; readonly remainingCents: number };

function checkMonthlyBudgetStatus(
  spentCents: number,
  limitCents: number,
): BudgetStatusResult {
  if (
    !Number.isInteger(spentCents) ||
    !Number.isInteger(limitCents) ||
    spentCents < 0 ||
    limitCents <= 0
  ) {
    throw new RangeError("支出必须为非负整数分，预算上限必须为正整数分");
  }

  const remainingCents = limitCents - spentCents;
  if (spentCents > limitCents) {
    return { status: "over_budget", remainingCents };
  }
  if (spentCents * 10 >= limitCents * 8) {
    return { status: "warning", remainingCents };
  }
  return { status: "ok", remainingCents };
}

describe("checkMonthlyBudgetStatus — 预算警戒线边界测试", () => {
  it("0 元支出与低于 80% 时应返回 ok", () => {
    expect(checkMonthlyBudgetStatus(0, 10000)).toEqual({
      status: "ok",
      remainingCents: 10000,
    });
    expect(checkMonthlyBudgetStatus(7999, 10000)).toEqual({
      status: "ok",
      remainingCents: 2001,
    });
  });

  it("恰好 80% 与恰好 100% 满额时应返回 warning", () => {
    expect(checkMonthlyBudgetStatus(8000, 10000)).toEqual({
      status: "warning",
      remainingCents: 2000,
    });
    expect(checkMonthlyBudgetStatus(10000, 10000)).toEqual({
      status: "warning",
      remainingCents: 0,
    });
  });

  it("超出预算 1 分钱时应返回 over_budget，非法参数应抛 RangeError", () => {
    expect(checkMonthlyBudgetStatus(10001, 10000)).toEqual({
      status: "over_budget",
      remainingCents: -1,
    });
    expect(() => checkMonthlyBudgetStatus(-1, 10000)).toThrow(RangeError);
    expect(() => checkMonthlyBudgetStatus(100, 0)).toThrow(RangeError);
  });
});
```

</details>

---

## 9. 本课复盘、术语沉淀与 AI 协作提示

### 一句话核心心智清单
1. **ESM 模块纪律**：日常业务代码优先使用**具名导出** + `import type` + `NodeNext` `.js` 相对后缀，坚持分层单向无环，克制滥用桶文件。
2. **错误治理双轨制**：可预期业务/输入失败写进函数签名返回 **`Result<T, E>`**；不可恢复系统崩溃抛出继承 `Error` 的**自定义错误类**并用 `{ cause }` 保留原始根因，**绝不静默吞错**。
3. **AAA 三段式与匹配器铁律**：每条单测清晰分为 Arrange → Act → Assert；比原始值用 `toBe`，比对象/数组用 `toEqual`，测同步抛错包箭头函数 `expect(() => fn()).toThrow()`，测异步异常必写 `await`。
4. **测试隔离保稳定**：涉及本地文件读写（或未来数据库）的单测，必须用 `beforeEach`（`mkdtemp`）+ `afterEach`（`rm`）给每条用例独享临时沙盒。
5. **覆盖率不是免死金牌**：高覆盖率若配空壳断言等于假安全；好的测试必须卡住闰年、越界、`0`/负数、`__proto__` 等真实边界。

### 本课新增术语速查（已同步至全局词汇表）

| 术语 | 一句话人话记忆 |
| :--- | :--- |
| 模块化与 ESM（Named / Default Export）及 Tree-Shaking | 按职责拆文件通信；具名导出锁死名字利重构，默认导出每文件最多 1 个；Tree-Shaking 自动裁掉未用代码 |
| 循环依赖（Circular Dependency）与桶文件（Barrel File） | 互导形成的初始化死环叫循环依赖；专门转出整个目录的中转 `index.ts` 叫桶文件 |
| 类、构造函数与继承（`class` / `constructor` / `extends` / `super` / `this`） | 批量造对象的蓝图模具；`constructor` 初始化，`extends` 继承父类，`super` 先初始化父类再操作 `this` |
| 自定义错误类、`Error.cause` 与 `RangeError` | 继承 `Error` 附带 `code` 供 `instanceof` 精准捕错；`cause` 保留底层根因链；`RangeError` 表示范围越界 |
| 可预期业务错误 vs 不可恢复系统异常 | 常规校验失败走 `Result`；系统崩溃或契约违背走 `throw CustomError` 上抛到顶层收口 |
| 静默吞错（Swallowing Errors） | `catch {}` 或胡乱返回空默认值掩盖真实故障的高危反模式 |
| 单元测试与 Vitest（Unit Test / Vitest） | 针对单个纯函数或模块的自动化质检脚本；Vitest 是原生支持 TS/ESM 的高速测试框架 |
| 测试套件、用例与断言匹配器（`describe` / `it` / `expect` / Matcher） | `describe` 分组、`it` 定义单条检查、`expect(...).匹配器(...)` 自动核对结果 |
| AAA 测试三段式（Arrange-Act-Assert） | 准备输入（Arrange）→ 调用目标（Act）→ 断言结果（Assert）的清晰测试结构 |
| `toBe`（`Object.is`）vs `toEqual` / `toStrictEqual` 与 `toThrow` / `rejects` | `toBe` 比原始值或内存地址，`toEqual` 深层比对象数组内容，`toThrow`/`rejects` 测同步与异步异常 |
| 测试生命周期钩子与沙盒隔离（`beforeEach` / `afterEach` / `tmpdir` / `mkdtemp` / `readdir`） | 每条用例前后自动建独立临时目录并在结束后清场，确保文件测试 100% 互不干扰 |
| 边界条件测试、日期滚月陷阱（`Date.UTC`）与字典序 | 卡住 `0`/闰年/越界/临界等号施压；`Date.UTC` 回核年月日防 `2026-02-30` 静默滚月；等宽日期按字符顺序即时间顺序 |
| 测试驱动排错（Test-Driven Bugfix）与测试覆盖率（Code Coverage） | 先写复现 Bug 的红灯单测再修绿；覆盖率反映代码被踩过的比例，低覆盖区是盲区雷达 |
| 永真测试与假绿灯（Tautological / Vacuous Test） | 永远不失败或忘写 `await` 的空壳测试，连公式写反都抓不住，是 AI 写单测头号隐患 |
| 命令行参数、流、可选链与常量断言（`process.argv` / `exitCode` / `stdout` / `stderr` / `?.` / `ReadonlySet` / `as const` / `Object.getPrototypeOf`） | 接收终端参数与设置退出码、区分正常与错误输出流；`?.` 防空崩溃、`ReadonlySet` 只读白名单、`as const` 锁字面量、`getPrototypeOf` 查原型 |

### 本课 AI 辅助学习/开发守则（阶段一收官专题：用 AI 生成边界用例 + 人工审计“永真测试”）

恭喜你走完新手期（Phase 0–Phase 1）的全部 11 课！在正式迈入成长期（Phase 2）之前，今天我们在《AI 辅助开发规范》1.4 隐患清单里重点攻克 **第 10 条：敷衍的“永真测试”**——记住，AI 很擅长帮你头脑风暴极端边界清单，但它也极其擅长写出“看着很长、跑着全绿、其实什么都没测出来”的精致假测试！

- **推荐这样用 AI（绿灯行为 · 边界用例头脑风暴模板）**：
  - 当你写完一个纯函数（例如 `paginateItems` 或 `parseIsoDate`）后，直接把**函数签名和业务规则**发给 AI，让它扮演刁钻测试员列清单：
    > “我写了一个 TypeScript 纯函数 `[贴出函数签名与 3 条业务规则]`。请不要改写我的业务代码，而是帮我列举 6–8 个最容易藏 Bug 的边界测试场景（含空值、临界等号、非法格式、极端大/小值），并为每个场景写出**独立人工心算出来的具体预期输出**，绝不能用被测函数自己反算预期值。”
  - 拿到 AI 生成的业务与测试代码后，**必须逐条执行三项硬审计**：① **红灯反向验证**：故意把你业务代码里的 1 个符号（比如把 `>=` 改成 `>`，或把减号改成加号）改坏，跑一遍 `vitest run`——如果 AI 写的测试居然还是绿灯，立刻打回重写；② **异常链审计**：检查 AI 写的 `catch` 块有无静默吞错或包装重抛时遗漏 `{ cause }`；③ **测试隔离审计**：凡涉及文件读写的测试，检查是否使用了 `mkdtemp` + `afterEach` 独立沙盒，严禁放任 AI 写死共享临时路径！
- **本课严禁这样用 AI（红灯禁令）**：
  - ❌ 看到测试标红后，直接把报错丢给 AI 说“帮我让测试通过”，结果 AI 偷偷把断言削弱成 `expect(res).toBeDefined()` 甚至删掉失败用例来“凑绿灯”；
  - ❌ 放任 AI 在测试里抄写被测函数的实现公式来当预期值（永真测试），或者在异步测试里漏写 `await`！

### 下节预告
**Phase 1 圆满收官，P1 正式验收通过！** 到今天为止，你已经彻底摆脱了“只会抄零散语法”的入门阶段，亲手用严格 TypeScript、不可变纯函数、可辨识联合、泛型、Zod 运行时边界与 Vitest 自动化测试交付了第一款经得起 Code Review 的命令行工程作品！

从下一课 **`L12`：浏览器与 React 的第一性原理：`UI = f(state)`** 开始，我们将正式踏入 **Phase 2：现代前端工程开发与组件架构**，启动第二个实战项目 **`P2`：习惯追踪与数据可视化 Web 面板**！为什么大型前端项目绝不再手动拼接 HTML 和操作 DOM？React 声明式 UI 到底解决了什么根本痛点？我们下节课见！
