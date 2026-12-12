# 最小化独立 Demo：`LXX-DYY` — `<Demo 中文标题>`

- **关联课程**：[LXX - `<课程标题>`](../../lessons/phase-XX-<slug>/LXX-<slug>/02-lesson.md)
- **包名**：`@ts-expert/demo-lXX-dYY-<concept-slug>`
- **单一教学目标**：`<一句话说明：本 Demo 剥离了一切业务噪音，只用来演示和验证哪一个核心机制>`

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-lXX-dYY-<concept-slug> run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-lXX-dYY-<concept-slug> run start
```

<!-- 若本 Demo 包含单元测试，补充：
```powershell
pnpm --filter @ts-expert/demo-lXX-dYY-<concept-slug> run test
```
-->

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
<粘贴本机真实运行结果，严禁手写编造>
```

---

## 3. 代码结构说明

- `src/index.ts`：`<简要说明核心实验分哪几段>`
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手把代码改错并观察报错，才能真正理解 TypeScript / 运行时底层究竟在保护什么。

### 实验 1：`<实验名称，如：故意漏处理一个状态分支>`
1. **改动位置**：打开 `src/index.ts` 第 `X` 行
2. **临时修改**：将 `<原代码>` 改为 `<错误代码>`
3. **执行命令**：`pnpm --filter @ts-expert/demo-lXX-dYY-<concept-slug> run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   <粘贴实测后的真实错误码与报错行>
   ```
5. **背后原理**：`<人话解释为什么触发该报错，以及它如何避免线上 Bug>`
6. **还原代码**：改回原样，再次运行 `typecheck` 确认恢复无报错。
