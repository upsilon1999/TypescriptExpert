# Step 3 双视角自检评审报告：`L14` - `副作用真相与自定义 Hook：useEffect` 何时该用与何时不该用

> **执行角色**：`03-self-check-reviewer`（双视角对抗式自检评审官）
> **评审标准**：[docs/specs/quality-rubric.md](../../../docs/specs/quality-rubric.md)

---

## 1. 评审总览与最终裁决

| 字段 | 内容 |
| :--- | :--- |
| **课程路径** | `lessons/phase-02-modern-frontend/L14-effects-and-custom-hooks/` |
| **当前评审轮次** | `Round 2` |
| **最终裁决** | `PASSED` |
| **Blocker 红线触发数** | `0`（要求：`= 0`；Round 1 的 4 条 Blocker 已全部核销清零） |
| **视角 A 得分（弱基础自学者）** | `47 / 50`（要求：`>= 43`，最低单项 `9 / 10`） |
| **视角 B 得分（资深企业架构师）** | `47 / 50`（要求：`>= 43`，最低单项 `9 / 10`） |
| **总分** | `94 / 100`（要求：`>= 88`，且全部单项 `>= 8`） |

---

## 2. 独立命令行与一致性实测记录（Round 2 复测）

> 评审官已于 Round 2 亲自重跑全部命令行校验，并以只读脚本对改动后的 `02-lesson.md`、`docs/glossary.md` 与全部源码文件完成逐行核验。

| 检查项 | 执行命令 / 核对方式 | Round 1 | Round 2 | Round 2 备注 / 实测证据 |
| :--- | :--- | :---: | :---: | :--- |
| Demo 自动校验 | `pnpm run verify:lesson -- L14` | `PASS` | `PASS` | 退出码 `0`；`L14-D01` 与 `L14-D02` 的 `typecheck` 和 `start` 全部通过，输出与文档逐字一致 |
| 项目类型检查 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck` | `PASS` | `PASS` | 退出码 `0`（`tsc --noEmit` 0 报错） |
| 项目单元测试 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run test` | `PASS` | `PASS` | 退出码 `0`；4 个测试文件共 **30 条**测试全绿（`habit-reducer` 6 + `use-keyboard-shortcut` 4 + `use-local-storage` 6 + `App` 14），已根治永真清理测试并新增动态 `key` 切换隔离单测 |
| 项目生产构建 | `pnpm --filter @ts-expert/p2-habit-dashboard-web run build` | `PASS` | `PASS` | 退出码 `0`；Vite 6.4.6 461ms 打包成功产出 `dist/` |
| 文档与源码一致性 | 只读脚本逐行比对 `02-lesson.md` 全部代码块、行号及测试数 | `FAIL` | `PASS` | `habit-storage-guard.ts`（1–107）、`use-local-storage.ts`（1–57 / 59–209）、`use-keyboard-shortcut.ts`（1–79）、`HabitFilterBar.tsx`（1–8 / 42–113）、`App.tsx`（1–93 / 141–163）全部 `EXACT MATCH`，旧“29 条”已清零为“30 条” |
| Step 1 蓝图落实度 | 对照 `01-analysis.md` 核对 Demo / 改错实验 / P2 增量 | `PASS` | `PASS` | 全部规划 100% 落地且已补齐动态 `key` 切换与边界防护 |
| 词汇表同步检查 | 核对 `docs/glossary.md` 第 228–241 行与 `02-lesson.md` | `FAIL` | `PASS` | Round 1 漏网的 `幂等`、`setInterval`/`clearInterval`、`fetch`/`res.ok`/`res.json()`、`AbortError`、`EventTarget`/`HTMLElement`/`tagName`/`ctrlKey`/`metaKey`/`altKey`、`storageArea`/`sessionStorage` 已全部首次人话解释并同步入表 |

---

## 3. 一票否决红线审查（Blocker Checklist · Round 2 复审）

| 编号 | 红线项 | Round 1 | Round 2 | Round 2 实证依据（文件 / 章节 / 行号 / 实测现象） |
| :---: | :--- | :---: | :---: | :--- |
| **B1** | 代码未通过实测（含伪代码） | `PASS` | `PASS` | `verify:lesson -- L14` 及 P2 `typecheck` / `test`（30/30）/ `build` 全部退出码 `0`；改错实验列号 `src/index.tsx(78,69)` 实测无误 |
| **B2** | 违规使用 `any` 或放宽 `tsconfig` | `PASS` | `PASS` | 复扫新增及修改后的 `use-local-storage.ts` 与 `use-local-storage.test.tsx` 等全部源码：零 `: any`、`as any`、`@ts-ignore`、危险 `as TargetType` 强转；`tsconfig.json` 严格继承 `tsconfig.base.json` |
| **B3** | 未解释的专业术语闯入 | `TRIGGERED` | `PASS` | `R1-01` 已彻底修复：`幂等` 前置至 `02-lesson.md` 第 129 行；`fetch`/`AbortError`/`res.ok`/`res.json()` 于第 169/561/1487 行解释；`storageArea`/`sessionStorage` 与 `getItem`/`setItem`/`removeItem` 于第 664 行解释；`EventTarget`/`HTMLElement`/`tagName`/`ctrlKey`/`metaKey`/`altKey` 于第 666 行解释；`setInterval`/`clearInterval` 于第 1432 行解释；均同步入 `docs/glossary.md` 第 228–241 行 |
| **B4** | 操作或代码步骤跳跃 | `TRIGGERED` | `PASS` | `R1-03` 已彻底修复：第 6 节第 4 步（第 1116–1340 行）完整补齐 `HabitFilterBar.tsx` 第 1–8 行导入、`DashboardHeader.tsx` 第 22/28 行修改、`App.tsx` 第 1–93 行完整导入与主体及第 141–163 行“恢复默认数据”标题栏代码，照做零跳步可编译跑通 |
| **B5** | 缺失最小化 Demo 或改错实验 | `PASS` | `PASS` | `L14-D01`（115 行）与 `L14-D02`（116 行）职责单一、确定性输出，各自含 2 组真实 Break-It Lab |
| **B6** | 严重技术错误或违背安全工程底线 | `TRIGGERED` | `PASS` | `R1-04`/`R1-05`/`R1-06`/`R1-07` 全部彻底修复：① `use-local-storage.ts` 引入 `prevKeyRef` 并将写盘 Effect 置于动态重读 Effect 之前，实测推演与单测确认切换 `key` 零旧值覆写；② `use-local-storage.test.tsx` 改用 `storageValidationCalls` 计数器根治永真测试；③ 题 4 参考答案（第 1519–1578 行）引入 `error` 态、切 `userId` 重置、`!res.ok` 抛错并精准区分主动中止与真实故障，零静默吞错；④ `handleStorage` 过滤 `storageArea` 且 `reset()` 保留 `removeError` |
| **B7** | 9 大必备自学模块缺失 | `PASS` | `PASS` | `02-lesson.md` 1–9 大防呆模块全部齐全 |
| **B8** | 文档内容与真实代码/输出脱节 | `TRIGGERED` | `PASS` | `R1-02` 已彻底修复：只读脚本比对 8 组 P2 代码切片与 6 组 Demo 切片全部 `EXACT MATCH`，总行数、分段起止行号及 30 条单测数量（含第 16、678、1344、1354 行）100% 一致 |

---

## 4. 双视角量化打分详情（Round 2 复审）

### 4.1 视角 A：弱基础自学者视角（Round 2：`47 / 50`；Round 1：`38 / 50`）

| 编号 | 评估维度 | Round 1 | Round 2 | Round 2 扣分项 / 亮点实证（具名定位到章节或行号） |
| :---: | :--- | :---: | :---: | :--- |
| **A1** | 认知坡度与生活类比 | `9` | `9` | **亮点**：从 `L13` 按 `F5` 清零进度切入（第 32 行），6 组生活类比精准且均附“类比边界提醒”（第 94、117、154、197、215 行），原提前出现的“幂等”已顺滑前移至第 129 行结合 `<StrictMode>` 消防演习自然引出，全文无傲慢黑名单词。<br/>**微扣（-1）**：第 6 节整体代码量较大（3 个新核心模块共 ~395 行），新手阅读仍需一定耐心，但分段讲解与要点提炼已很清晰。 |
| **A2** | 术语友好度与零隐含假设 | `6` | `9` | **回升依据（+3）**：彻底补齐 `R1-01` 与 `R1-09` 涉及的全部术语/API（`幂等` 第 129 行、`fetch` 第 169 行、`RefObject<T>` 第 205 行、`AbortError` 第 561 行、`getItem`/`setItem`/`removeItem`/`storageArea`/`sessionStorage` 第 664 行、`EventTarget`/`HTMLElement`/`tagName`/`ctrlKey`/`metaKey`/`altKey` 第 666 行、`setInterval`/`clearInterval` 第 1432 行、`res.ok`/`res.json()` 第 1487 行）并全数入 `docs/glossary.md`。<br/>**微扣（-1）**：题 4 参考答案第 1546 行出现 `res.status`（虽紧接第 1487 行 `res.ok` HTTP 状态码说明易于理解，未单独点名，保留 1 分克制）。 |
| **A3** | 步骤完整度与操作防呆 | `6` | `10` | **回升依据（+4）**：修正全部 3 个 P2 文件行数与分段起止行号（经脚本逐行核验 100% 精准一致）；第 6 节第 4 步完整补齐 `HabitFilterBar.tsx` 第 1–8 行导入、`DashboardHeader.tsx` 第 22/28 行改动、`App.tsx` 第 1–93 行与第 141–163 行完整代码；第 16、678、1344、1354 行同步更新为 30 条测试，新手从 `L13` 逐步照做 100% 零报错复现。 |
| **A4** | 改错实验与 FAQ 实用性 | `9` | `10` | **回升依据（+1）**：4 组 Break-It Lab 精准命中核心误区、行号列号实测真实；4 条 FAQ 直击痛点；第 561 行已补齐真实 `fetch` 触发 `AbortError` 的实战衔接提醒，防坑闭环完整。 |
| **A5** | 图解质量与自测复盘闭环 | `8` | `9` | **回升依据（+1）**：3 张 Mermaid 图清晰安全；题 3/题 4 补齐前置术语并将题 4 参考答案升级为生产级零吞错示范。<br/>**微扣（-1）**：题 5 参考实现第 1603–1605 行 `useRef(restoreTitle ?? document.title)` 虽功能正确，但在每次重渲染时都会对被丢弃的初始参数表达式求值，略逊于渲染期零外部 DOM 读取的极致洁癖。 |

### 4.2 视角 B：资深企业架构师视角（Round 2：`47 / 50`；Round 1：`40 / 50`）

| 编号 | 评估维度 | Round 1 | Round 2 | Round 2 扣分项 / 亮点实证（具名定位到文件或行号） |
| :---: | :--- | :---: | :---: | :--- |
| **B1** | 技术准确度与底层原理深度 | `8` | `9` | **回升依据（+1）**：第 5 节 Render → Commit → Browser Paint → 异步 `useEffect` 与 Fiber Hook 链表原理准确；第 561 行补齐 `fetch` `AbortError` 机制说明；题 4 参考答案准确区分主动取消与真实故障。<br/>**微扣（-1）**：`useLocalStorage` 动态切换 `key` 时采用 Effect 重读会多经历 1 帧渲染过渡，在教学可读性与同步派生复杂度之间作了合理权衡（第 1026 行亦坦诚拆解了该时序）。 |
| **B2** | TypeScript 类型系统规范性 | `9` | `10` | **回升依据（+1）**：全课零 `any`、零危险 `as`、零 `!`；`habit-storage-guard.ts` 以 `ReadonlySet` + `isRecord` + `Number.isInteger` + 自定义类型谓词严守 `unknown`；泛型 Hook `useDebouncedSearch<T>` 与 `useLocalStorage<T>` 类型无损透传；题 4 `isUserPayload`（第 1523 行）已补全 `!Array.isArray(value)`，前后标准高度一致。 |
| **B3** | Demo 与项目工程可维护性 | `8` | `9` | **回升依据（+1）**：`use-local-storage.test.tsx` 第 202–248 行重构为带 `storageValidationCalls` 计数器的反永真清理断言，第 169–200 行新增动态 `key` 切换隔离单测，30 条自动化测试全部具备真实回归防护力。<br/>**微扣（-1）**：`L14-D01` 实验 2 故意泄漏的 2 个监听器留存在全局 `window` 上，会在实验 3 派发 `"demo:tick"` 时于后台继续触发旧 `metrics`（因各自独立对象不影响实验 3 输出，在 115 行极简 Demo 约束下属可接受取舍）。 |
| **B4** | 企业级工程习惯与边界安全 | `6` | `9` | **回升依据（+3）**：`use-local-storage.ts` 通过 `prevKeyRef` + 写盘 Effect 先于重读 Effect 的严格顺序彻底根治切换 `key` 跨键污染（第 77、87–126 行），并在 `handleStorage`（第 135–140 行）过滤 `event.storageArea`、在 `reset()`（第 190–201 行）保留 `removeError` 彻底消除静默吞错；题 4 重构零吞错示范严谨。 |
| **B5** | AI 协作规范融合自然度 | `9` | `10` | **回升依据（+1）**：精准对齐阶段二“受约束的初级结对搭档”定位，第 1703 行“5 连问审查 Prompt”可直接落地团队 PR 审查，第 1707–1708 行 AI 红灯禁令已补充拒绝“空 `catch {}` 吞异步异常”与“`.not.toThrow()` 永真清理测试”，与本课实战闭环严丝合缝。 |

---

## 5. 问题清单与打回修改单（保留 Round 1 历史记录）

> 以下保留 Round 1 原打回修改单全貌，严禁抹除历史记录；各条整改核验结果见第 6 节追踪表。

| 问题 ID | 严重级别 | 来源视角 | 精准位置（文件 + 章节/行号） | 问题描述（为什么扣分/卡点在哪） | 明确修改要求（改成什么样才过关） | Round 2 核销状态 |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `R1-01` | `Blocker` (`B3`) | `视角 A` | `02-lesson.md` 第 169、887、1018–1061、1339–1371、1395–1440 行；`docs/glossary.md` | 4 组未在 `glossary.md`（L01–L13）覆盖的术语/API 直接闯入正文与考题却缺首次人话解释：`setInterval`/`clearInterval`、`fetch`/`res.ok`/`res.json()`、`EventTarget`/`HTMLElement`/`tagName`/`ctrlKey`/`metaKey`/`altKey`，以及第 887 行提前出现的`幂等`。 | 在首次出现位置补齐上述全部术语/API 的通俗人话解释，并同步更新 `02-lesson.md` 第 9 节术语表与 `docs/glossary.md`。 | **已修复**（核验 `02-lesson.md` 第 129/169/561/664/666/1432/1487/1686–1696 行及 `glossary.md` 第 231–240 行） |
| `R1-02` | `Blocker` (`B8`) | `视角 A` | `02-lesson.md` 第 686/689、801/803/806/866/869、1002 行 | 3 个 P2 文件的总行数与分段行号范围标注与真实磁盘文件不符。 | 按最终磁盘文件实际行数与分段起止行号逐一核对修正 `02-lesson.md` 所有代码标注与对应代码块。 | **已修复**（只读脚本逐行比对全部 8 组 P2 代码段 100% `EXACT MATCH`，总行数 107/209/79 及测试数 30 全部一致） |
| `R1-03` | `Blocker` (`B4`) | `视角 A` | `02-lesson.md` 第 6 节第 4 步（第 1084–1239 行） | 遗漏 `HabitFilterBar.tsx` 第 1–2 行与 `App.tsx` 第 1–23 行顶部关键 `import` 变更；`App.tsx` 第 142–163 行“恢复默认数据”按钮未贴增量代码；`DashboardHeader.tsx` 文案升级未写明改动点。 | 补齐上述关键 `import` 替换片段、`App.tsx`“恢复默认数据”按钮完整标题栏代码片段及 `DashboardHeader.tsx` 文案改动说明。 | **已修复**（核验 `02-lesson.md` 第 1118–1340 行，全数补齐且与真实文件逐行吻合） |
| `R1-04` | `Blocker` (`B6`) | `视角 B` | `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts` 第 65–106 行；`use-local-storage.test.tsx`；`02-lesson.md` 第 6 节第 2 步 | `useLocalStorage<T>` 未处理 `key` 动态切换，切换 `key` 后残留旧键数据且后续写入可能将旧键数据覆写污染新键。 | 引入 `prevKeyRef`，切换 `key` 时重读新键存档，写盘 Effect 顶部加 `if (prevKeyRef.current !== key) return;` 防污染；新增动态切 `key` 单测并同步文档。 | **已修复**（核验 `use-local-storage.ts` 第 77/87–126 行与 `use-local-storage.test.tsx` 第 169–200 行，写盘 Effect 先于重读 Effect，逻辑严密且单测通过） |
| `R1-05` | `Blocker` (`B6`) | `视角 B` | `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.test.tsx` 第 182–193 行 | 卸载清理测试仅用 `.not.toThrow()`，属 React 19 下的“永真测试/假绿灯”。 | 改用可观测信号断言卸载后不再触发 `handleStorage` 回调，并反向验证删掉清理函数必变红。 | **已修复**（核验 `use-local-storage.test.tsx` 第 202–248 行，改用 `storageValidationCalls` 计数器，挂载期 `+1`、卸载后不变） |
| `R1-06` | `Blocker` (`B6`) | `视角 B` | `02-lesson.md` 第 8 节题 4 参考答案（第 1418–1459 行） | 推荐重构代码里出现 `if (!res.ok) return;` 与空 `catch {}` 静默吞异常，未重置切 `userId` 旧态，`isUserPayload` 漏 `!Array.isArray(value)`。 | 增加 `error` 状态与切 `userId` 重置，`!res.ok` 显式报错，`catch` 中仅放行主动中止并展示真实错误，补齐 `!Array.isArray(value)`。 | **已修复**（核验 `02-lesson.md` 第 1519–1578 行，全部按要求重构到位） |
| `R1-07` | `Minor` | `视角 B` | `projects/p2-habit-dashboard-web/src/hooks/use-local-storage.ts` 第 115、161–172 行 | `handleStorage` 未过滤 `event.storageArea`；`reset()` 捕获 `removeItem` 异常时静默吞错。 | 增加 `storageArea` 过滤；`reset()` 中 `removeItem` 抛错时写入可读中文 `error`。 | **已修复**（核验 `use-local-storage.ts` 第 135–140 行与第 190–201 行） |
| `R1-08` | `Minor` | `视角 B` | `02-lesson.md` 第 4.2 节（第 557–561 行）及第 9 节红灯禁令 | 未提醒真实 `fetch` 触发 `abort()` 会 reject `AbortError`。 | 补充 `AbortError` 工程提示，并在 AI 红灯禁令呼应拒绝空 `catch` 与永真清理测试。 | **已修复**（核验 `02-lesson.md` 第 561 行与第 1707–1708 行） |
| `R1-09` | `Minor` | `视角 A` | `02-lesson.md` 第 205 行、第 663 行 | 未点明 `RefObject` 是 `useRef` 返回值 TS 类型名；`localStorage` 框注未列三方法。 | 补充 `RefObject<T>` 说明与 `getItem`/`setItem`/`removeItem` 说明。 | **已修复**（核验 `02-lesson.md` 第 205 行与第 664 行） |

> **Round 2 新增问题**：无 `Blocker` 或 `Major` 问题，满足全部交付门槛，准予 **`PASSED`**！

---

## 6. 历史轮次迭代与整改核验追踪表

> 保留历次评审记录，严禁覆盖抹除历史轮次的扣分与问题清单。

| 轮次 | 裁决 | Blocker 数 | 视角 A | 视角 B | 总分 | 关键整改核验摘要 |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `Round 1` | `REJECTED` | `4` | `38` | `40` | `78` | 初审发现 4 条 Blocker（`B3` 术语漏解释、`B4` 第 6 节第 4 步遗漏 `import` 与按钮增量、`B6` `useLocalStorage` `key` 切换跨键污染 + 永真清理测试 + 题 4 空 `catch` 吞错、`B8` 3 个 P2 文件总行数/行号标注错误）及 3 条 Minor 建议，打回 Step 2 整改。 |
| `Round 2` | `PASSED` | `0` | `47` | `47` | `94` | 逐条独立核销 `R1-01` ~ `R1-09` 全部 9 项均已彻底修复；亲手复跑 `verify:lesson -- L14` 与 P2 `typecheck` / `test`（30/30）/ `build` 全部退出码 `0`；只读脚本逐行比对全部代码段与行号 100% 一致；0 条 Blocker、总分 `94 >= 88`、双视角各 `47 >= 43`、最低单项 `9 >= 8`，裁决 **`PASSED`** 准予交付。 |
