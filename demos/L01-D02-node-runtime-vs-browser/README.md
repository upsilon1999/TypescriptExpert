# 最小化独立 Demo：`L01-D02` — `浏览器 vs Node.js 运行环境工具箱对比`

- **关联课程**：[L01 - 代码到底是怎么跑起来的？开发环境零踩坑搭建](../../lessons/phase-00-mindset-and-setup/L01-how-code-runs-and-setup/02-lesson.md)
- **包名**：`@ts-expert/demo-l01-d02-node-runtime-vs-browser`
- **单一教学目标**：剥离一切业务噪音，用最直观的运行期探针证明“浏览器和 Node.js 运行同一门语言，但各自提供的全局工具箱完全不同”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run start
```

---

## 2. 预期输出

正常运行时（Node.js 版本 `>= 22.14.0`），你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：探测当前运行环境有没有浏览器专属工具 ===
有没有浏览器窗口对象 (window)？  没有（不在浏览器里）
有没有网页文档对象 (document)？ 没有（不在浏览器里）

=== 实验 2：探测当前运行环境有没有 Node.js 专属工具 ===
有没有 Node.js 进程对象 (process)？ 有
Node.js 主版本是否 >= 22？         达标 (>= 22)

=== 实验 3：使用 Node.js 内置 path 工具拼装路径 ===
拼装出的标准课程路径：lessons/phase-00-mindset-and-setup/L01-how-code-runs-and-setup
```

---

## 3. 代码结构说明

- `src/index.ts`：分 3 个清晰实验段——实验 1 检查全局工具箱（`globalThis`）中是否包含浏览器专属的 `window`/`document`；实验 2 检查 Node.js 专属的 `process` 与版本达标情况；实验 3 演示调用 Node.js 内置的 `node:path` 工具拼装跨平台标准路径。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解“语言本身”和“运行环境工具箱”的边界。

### 实验 1：故意在 Node.js 代码里调用浏览器专属的 `document`
1. **改动位置**：打开 `src/index.ts` 第 `18` 行下方（紧跟在实验 1 的第二条 `console.log` 之后）
2. **临时修改**：新增一行 `console.log(document.title);` 并按 `Ctrl + S`（macOS 为 `Cmd + S`）保存
3. **执行命令**：`pnpm --filter @ts-expert/demo-l01-d02-node-runtime-vs-browser run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.ts(19,13): error TS2584: Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'.
   ```
5. **背后原理**：`document` 是浏览器用来操作网页内容的专属工具（属于 DOM 网页库），并不属于 TypeScript/JavaScript 语言本身。本 Demo 运行在 Node.js 环境且未引入浏览器 `dom` 类型库，因此 `tsc` 在代码运行前就立刻拦下了这次“找错工具箱”的操作。
6. **还原代码**：删掉新增的那一行 `console.log(document.title);` 并保存，再次运行 `typecheck` 确认恢复无报错。
