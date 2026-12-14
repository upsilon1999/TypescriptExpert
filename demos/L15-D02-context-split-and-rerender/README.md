# 最小化独立 Demo：`L15-D02` — Context 拆包与避免全树重渲染对照实验

- **关联课程**：[L15 - 企业级组件架构：泛型组件、组合模式与 Context 边界](../../lessons/phase-02-modern-frontend/L15-enterprise-component-architecture/02-lesson.md)
- **包名**：`@ts-expert/demo-l15-d02-context-split-and-rerender`
- **单一教学目标**：用精确渲染计数器正面对比“大杂烩 Context”与“按职责/更新频率拆包 + `useMemo` + `React.memo`”，并验证 Provider 缺失哨兵自定义消费 Hook 的边界保护。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run typecheck

# 2. 运行本 Demo 查看渲染次数对照输出
pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1（反例）：大杂烩 Context — 点 +1 牵连无关子组件全部重渲染 ===
1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
2. 点击 +1 后 -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=2次（屏幕：计数:1）
3. 切主题后   -> ThemeBadge=3次 | CountDisplay=3次 | IncrementBtn=3次（屏幕：主题:dark）

=== 实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染 ===
1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
2. 点击 +1 后 -> ThemeBadge=1次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：计数:1）
3. 切主题后   -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：主题:dark）

=== 实验 3：Provider 缺失哨兵护栏 — 脱离 Provider 调用立刻抛出明确错误 ===
捕获到预期哨兵错误 -> useTheme 必须在 SplitProvider 内部使用
```

---

## 3. 代码结构说明

- `src/index.tsx`：分 3 段——① 反例 `MonolithicProvider`（把 `theme`/`count`/`increment`/`toggleTheme` 混包进 1 个大 Context）；② 正解 `SplitProvider`（拆为 `ThemeContext`、`CountStateContext`、`CountActionsContext` + `useMemo` 稳定引用 + `requireContext` 泛型哨兵 + `React.memo` 守住子组件入口）；③ 基于 `jsdom` + React 19 `createRoot`/`act` 的 3 组对照实验。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，开启 `jsx: "react-jsx"` 与浏览器 `DOM` 类型库，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 拆包优化是“整套组合拳”，漏掉任意一环（`useMemo` 引用稳定或空值哨兵）都会让优化失效或埋下类型隐患。

### 实验 1：删掉 `useMemo`，亲眼看拆包优化瞬间破功
1. **改动位置**：打开 `src/index.tsx` 第 `67` 行
2. **临时修改**：将
   `const themeValue = useMemo<ThemeContextValue>(() => ({ theme, toggleTheme }), [theme, toggleTheme]);`
   改为
   `const themeValue: ThemeContextValue = { theme, toggleTheme };`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run start`
4. **预期观察到的行为变化（实验 2 输出片段）**：
   ```text
   === 实验 2（正解）：按职责拆包 + useMemo + memo — 点 +1 仅 CountDisplay 重渲染 ===
   1. 首次挂载后 -> ThemeBadge=1次 | CountDisplay=1次 | IncrementBtn=1次
   2. 点击 +1 后 -> ThemeBadge=2次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：计数:1）
   3. 切主题后   -> ThemeBadge=3次 | CountDisplay=2次 | IncrementBtn=1次（屏幕：主题:dark）
   ```
5. **背后原理**：点 `+1` 导致 `SplitProvider` 本身重新执行；没有 `useMemo` 时，每次执行都会新建一个 `{ theme, toggleTheme }` 堆对象，React 用 `Object.is` 判定新旧对象门牌号不同，于是把只订阅 `ThemeContext` 的 `GoodThemeBadge` 也强行唤醒重渲染！
6. **还原代码**：改回 `useMemo`，再运行 `start` 确认 `ThemeBadge` 回到稳稳的 `1次 -> 1次 -> 2次`。

### 实验 2：删掉 `requireContext` 空值哨兵，观察 TypeScript 严格空值拦截
1. **改动位置**：打开 `src/index.tsx` 第 `57` 行
2. **临时修改**：将
   `const useTheme = () => requireContext(useContext(ThemeContext), "useTheme");`
   改为
   `const useTheme = () => useContext(ThemeContext);`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l15-d02-context-split-and-rerender run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(78,11): error TS2339: Property 'theme' does not exist on type 'ThemeContextValue | null'.
   src/index.tsx(78,18): error TS2339: Property 'toggleTheme' does not exist on type 'ThemeContextValue | null'.
   ```
5. **背后原理**：企业级 Context 默认值设为 `null`（绝不伪造“空壳假函数”糊弄编译器），而自定义 Hook 里的 `if (ctx === null) throw ...` 哨兵正是把 `ThemeContextValue | null` 干净收窄成非空 `ThemeContextValue` 的唯一安全闸门。
6. **还原代码**：改回 `requireContext(...)`，再运行 `typecheck` 确认恢复全绿。
