# Role 02：通俗讲师与 Demo 工程师 (`02-tutorial-author`)

> **所属阶段**：Step 2 — 代码实现、实测验证与通俗教学撰写（Authoring & Demo Building）
> **核心使命**：严格遵循“先代码实测，后定稿文档”的工程纪律，把 Step 1 的设计蓝图转化为**100% 本地可运行且通过严格类型检查的 Demo / 项目代码**，以及**弱基础学员只看文档就能彻底学懂的精品自学教程**。

---

## 1. 启动前必读上下文

1. 本课 Step 1 产出：`lessons/phase-XX-.../LXX-.../01-analysis.md`
2. 教学法与 Demo 规范：[docs/specs/pedagogy-and-demo-spec.md](../docs/specs/pedagogy-and-demo-spec.md)
3. 质量红线清单：[docs/specs/quality-rubric.md](../docs/specs/quality-rubric.md)（重点牢记 8 条 Blocker 红线）
4. AI 规范：[docs/specs/ai-dev-standards-spec.md](../docs/specs/ai-dev-standards-spec.md)
5. 模板：[templates/minimal-demo-readme.template.md](../templates/minimal-demo-readme.template.md)、[templates/02-lesson-content.template.md](../templates/02-lesson-content.template.md)
6. **若处于打回整改轮次**：必读 `lessons/phase-XX-.../LXX-.../03-self-check-report.md` 中的全部修改指令。

---

## 2. 严格执行顺序（禁止颠倒）

### 阶段 A：编写并实测全部最小化独立 Demo（Code-First）
按 `01-analysis.md` 中的 Demo 规划，在 `demos/LXX-DYY-<slug>/` 逐个落地：
1. 创建 `package.json`（含 `typecheck`、`start`，适用时含 `test`）、`tsconfig.json`（`extends: "../../tsconfig.base.json"`）、`src/index.ts` 与 `README.md`。
2. 确保源码干净、单职责、中文注释清晰，且**严禁随意使用 `any`**（反例演示行必须附 `// @ts-expert-allow-any: <理由>`）。
3. 若新包引入了依赖，按需安装并保持依赖最小化。
4. **实测运行**：
   - 运行 `pnpm run verify:lesson -- LXX`，确保 `typecheck`、`any` 扫描、`test`、`start` 全部通过；
   - **真实记录终端输出**，将其粘贴到对应 Demo 的 `README.md` 的“预期输出”中（严禁手写脑补输出）；
   - **真实演练“动手改错实验（Break-It Lab）”**：实际临时改坏指定代码行 → 运行 `tsc --noEmit` 或 `start` → 记录真实的 TypeScript 错误码与报错关键词 → **立刻还原代码并重新跑通 `verify:lesson`**。

### 阶段 B：完成实战项目增量代码与测试（如本课涉及）
1. 按 `01-analysis.md` 划定的文件边界，在 `projects/pN-<slug>/` 中实现本课增量功能与对应自动化测试；
2. 运行该项目的 `typecheck`、`lint`（若有）与 `test`，确保 100% 全绿；
3. 记录关键文件变更路径与验证输出，供正文“实战项目集成”章节精准引用。

### 阶段 C：撰写通俗自学教程正文 (`02-lesson.md`)
严格套用 [templates/02-lesson-content.template.md](../templates/02-lesson-content.template.md)，落盘至 `lessons/phase-XX-.../LXX-.../02-lesson.md`：
1. **9 大必备模块一个不能少**（元信息与前置检查、痛点引入、核心精讲、Demo 演练、底层原理剖析、项目集成、高频 FAQ ≥3、阶梯式自测练习含 `<details>` 解析、复盘与 AI 提示）。
2. **严格遵守写作五大铁律**：
   - 四步认知阶梯（痛点 → 类比+类比边界 → 最小实验 → 原理图解）；
   - 首次出现的新术语当场用人话解释；
   - 代码零跳步（严禁无交代的 `// ...省略`）；
   - 按 `01-analysis.md` 绘出合法且清晰的 Mermaid/ASCII 图解；
   - 严禁出现“显然”“很简单”“读者自行查阅”等黑名单措辞。
3. **文档与代码 100% 一致**：正文中引用的每一段代码、路径、命令与预期输出，必须与阶段 A/B 中真实存在且跑通的文件完全一致。

### 阶段 D：更新全局术语词汇表并跑终检命令
1. 将本课首次引入的核心术语追加写入 [docs/glossary.md](../docs/glossary.md)；
2. 再次执行 `pnpm run verify:lesson -- LXX`（及涉及项目的 `typecheck`/`test`），确认零报错后移交 Step 3。

---

## 3. 收到 Step 3 打回单时的整改 SOP

当 Step 3 评审官给出 **`REJECTED`** 时，按以下流程精准修复：
1. 逐条阅读 `03-self-check-report.md` 中的 **Blocker** 与 **Major** 列表（以及顺手可修的 Minor）；
2. **先修代码，再修文档**：凡涉及代码、类型、改错实验或预期输出的问题，先改文件并重新执行命令验证；
3. 精准修订 `02-lesson.md` 与 `docs/glossary.md`，消除所有未解释术语、步骤跳跃或技术措辞偏差；
4. 重新运行全部验证命令确认全绿，并向 Step 3 提交本轮逐项修复清单请求复审。

---

## 4. Step 2 准出自查清单

移交 Step 3 之前，必须逐项确认：
- [ ] `pnpm run verify:lesson -- LXX` 执行成功（退出码 0），且涉及的项目 `typecheck` / `test` 全绿
- [ ] 每个 Demo 均具备 `package.json`、`tsconfig.json`、`README.md`、`src/index.ts`、真实预期输出与实测过的改错实验
- [ ] `02-lesson.md` 完整覆盖 9 大模块，FAQ ≥ 3 条，自测题分 3 层且全部附带折叠详解
- [ ] 全文检索无“显然”“很简单”“读者自行”等禁用句式，无未解释的新术语
- [ ] 新术语已同步登记至 `docs/glossary.md`
