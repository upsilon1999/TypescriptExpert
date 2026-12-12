# TypeScript 全栈从零到中大型企业资深工程师（自学教程与工程体系）

一套面向**编程基础薄弱学员**的长期自学工程：通过 **认知降维讲解 + 最小化独立可运行 Demo + 6 大阶梯实战项目 + 严格“三步走”质量闭环 + 分阶段 AI 辅助开发规范**，系统培养具备中大型企业复杂业务实战能力的资深 TypeScript 全栈工程师。

---

## 1. 顶层规范与设计文档导航

| 文档 | 核心职责 |
| :--- | :--- |
| [AGENTS.md](./AGENTS.md) | 顶层 Agent 宪法、全局红线、三步走 SOP 与跨会话续接协议 |
| [docs/progress.md](./docs/progress.md) | 全景 42 课开发进度总表与会话交接看板（实时查看进度） |
| [docs/specs/project-spec.md](./docs/specs/project-spec.md) | 工程愿景、受众画像、能力矩阵、技术栈锁定清单与目录契约 |
| [docs/specs/curriculum-roadmap.md](./docs/specs/curriculum-roadmap.md) | Phase 0 ~ Phase 6（L01–L42）全景路线图与 P1–P6 六大实战项目设计 |
| [docs/specs/pedagogy-and-demo-spec.md](./docs/specs/pedagogy-and-demo-spec.md) | 通俗写作五大铁律、最小化独立 Demo 标准与单课 9 大防呆模块 |
| [docs/specs/quality-rubric.md](./docs/specs/quality-rubric.md) | 8 条一票否决 Blocker 红线、双视角百分制评分表与自动打回机制 |
| [docs/specs/ai-dev-standards-spec.md](./docs/specs/ai-dev-standards-spec.md) | 教给学员的分阶段 AI 协作规范 + 创作团队 AI 工程纪律 |
| [docs/glossary.md](./docs/glossary.md) | 全局通俗术语词汇表（随课持续追加） |

---

## 2. “三步走”单课生产角色与模板

- **专职角色规范（`agents/`）**：
  - Step 1：[agents/01-lesson-analyst.md](./agents/01-lesson-analyst.md)（课程深度分析官）
  - Step 2：[agents/02-tutorial-author.md](./agents/02-tutorial-author.md)（通俗讲师与 Demo 工程师）
  - Step 3：[agents/03-self-check-reviewer.md](./agents/03-self-check-reviewer.md)（双视角对抗式自检评审官）
- **标准化模板（`templates/`）**：
  - [templates/01-lesson-analysis.template.md](./templates/01-lesson-analysis.template.md)
  - [templates/02-lesson-content.template.md](./templates/02-lesson-content.template.md)
  - [templates/03-self-check-report.template.md](./templates/03-self-check-report.template.md)
  - [templates/minimal-demo-readme.template.md](./templates/minimal-demo-readme.template.md)

---

## 3. 仓库结构与统一校验命令

```text
TypescriptExpert/
├── docs/          # 顶层规范与全局术语词汇表
├── agents/        # 三步走专职 Agent 角色规范
├── templates/     # 四套标准化产出模板
├── scripts/       # 零依赖自动化校验脚本 (verify-workspace.mjs)
├── lessons/       # 单课三步走文档产出 (01-analysis / 02-lesson / 03-self-check-report)
├── demos/         # 最小化独立可运行 Demo 包 (LXX-DYY-slug)
└── projects/      # 6 大阶梯实战项目 (p1 ~ p6)
```

### 常用工程命令

```powershell
# 查看全套 42 课真实磁盘进度快照与下一步建议（新会话开局必跑）
pnpm run status

# 校验整个仓库的 Demo 与项目（含目录契约、any 红线扫描、typecheck、lint、test、Demo 运行）
pnpm run verify:all

# 仅校验指定课程（例如 L01）的全部 Demo
pnpm run verify:lesson -- L01

# 仅校验全部 Demo 或全部实战项目
pnpm run verify:demos
pnpm run verify:projects

# 全仓库类型检查与测试
pnpm run typecheck
pnpm run test
```
