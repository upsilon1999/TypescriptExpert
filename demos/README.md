# `demos/` — 最小化独立可运行 Demo 目录

本目录存放与单节课程中**核心/抽象知识点**配套的最小化独立可运行 Demo。每个 Demo 都是一个独立的 pnpm workspace 包，旨在剥离复杂业务噪音，专攻单一概念。

## 目录与包命名规范

- 目录名：`LXX-DYY-<concept-slug>/`（例如：`L04-D01-discriminated-unions/`）
- `package.json` 中的 `name`：`@ts-expert/demo-lXX-dYY-<concept-slug>`
- 必备文件：
  - `package.json`（必须包含 `typecheck` 与 `start` 脚本，适用时含 `test`）
  - `tsconfig.json`（继承根目录 `../../tsconfig.base.json`）
  - `README.md`（使用 [minimal-demo-readme.template.md](../templates/minimal-demo-readme.template.md) 编写，必须含预期输出与动手改错实验）
  - `src/index.ts`（入口文件，单文件优先，控制在合理阅读行数内）

> 详细规范见 [pedagogy-and-demo-spec.md](../docs/specs/pedagogy-and-demo-spec.md)。
