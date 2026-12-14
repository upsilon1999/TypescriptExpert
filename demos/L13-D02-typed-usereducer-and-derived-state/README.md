# 最小化独立 Demo：`L13-D02` — 强类型 `useReducer`（可辨识联合）与派生状态实验室

- **关联课程**：[L13 - 状态心智模型与不可变更新：`useState` 与 `useReducer`](../../lessons/phase-02-modern-frontend/L13-state-mindset-and-immutable-updates/02-lesson.md)
- **包名**：`@ts-expert/demo-l13-d02-typed-usereducer-and-derived-state`
- **单一教学目标**：剥离业务布局噪音，演示如何将 `L07` 的**可辨识联合 + `assertNever` 穷尽检查**与 React 19 **`useReducer`** 结合管理强类型多动作状态流转，并直观对照“冗余 `useState` 缓存计数撕裂”与“渲染期纯函数派生状态（Derived State）零撕裂”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：强类型 useReducer + assertNever 状态流转（纯函数派生列表）===
  [初始] 分类=all | 仅看未完成=false | 匹配=3项 [晨跑 30 分钟 / 精读 TS 手册 / 手写 useReducer]
  [派发 SET_CATEGORY("learning")] 分类=learning | 仅看未完成=false | 匹配=2项 [精读 TS 手册 / 手写 useReducer]
  [派发 TOGGLE_ONLY_PENDING]      分类=learning | 仅看未完成=true | 匹配=1项 [手写 useReducer]
  [派发 RESET]                    分类=all | 仅看未完成=false | 匹配=3项 [晨跑 30 分钟 / 精读 TS 手册 / 手写 useReducer]

=== 实验 2：冗余 useState 缓存计数（撕裂反例）vs 渲染期派生状态（正例）===
  [新增前] 真实列表=[晨跑, 精读 TS] | 冗余 useState 计数=2 | 派生计数=2
  [新增后] 真实列表=[晨跑, 精读 TS, 正念呼吸] | 冗余 useState 计数=2 | 派生计数=3
```

---

## 3. 代码结构说明

- `src/index.tsx`（120 行）：定义强类型 `FilterState` 与可辨识联合 `FilterAction`，实现带 `assertNever` 穷尽检查的纯函数 `filterReducer`；挂载 `ReducerAndDerivedLab` 依次演示 3 次 `dispatch` 筛选流转，以及“冗余 `useState` 漏同步撕裂 vs `habits.length` 派生状态零撕裂”对照。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查，叠加 `DOM` 库与 `react-jsx`。

---

## 4. 动手改错实验（Break-It Lab）

> 通过亲手触发编译器拦截，深刻体会可辨识联合如何为 `useReducer` 装上铁甲护栏。

### 实验 1：给 `FilterAction` 新增动作却漏写 `switch` 分支，触发 `assertNever` 穷尽报警
1. **改动位置**：打开 `src/index.tsx` 第 `25–28` 行（`FilterAction` 联合定义末尾）
2. **临时修改**：新增一个联合分支 `| { readonly type: "TOGGLE_ONLY_HIGH_PRIORITY" }`，故意不修改下方的 `filterReducer`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(51,26): error TS2345: Argument of type '{ readonly type: "TOGGLE_ONLY_HIGH_PRIORITY"; }' is not assignable to parameter of type 'never'.
   ```
5. **背后原理**：当所有 `case` 穷尽处理完毕时，`default` 分支收窄后的 `action` 类型必为 `never`。一旦新增了 Action 却忘记实现状态迁移逻辑，遗漏的分支就会流进 `assertNever(action)` 立刻触发 `TS2345`，彻底消灭“按钮点了没反应”的静默漏写 Bug。
6. **还原代码**：删除新增的联合分支，重新运行 `typecheck` 确认恢复全绿。

### 实验 2：派发拼错分类字面量的非法 Action，触发编译期拦截
1. **改动位置**：打开 `src/index.tsx` 第 `77` 行（`#btn-cat` 的 `onClick`）
2. **临时修改**：将 `dispatch({ type: "SET_CATEGORY", category: "learning" })` 改为 `dispatch({ type: "SET_CATEGORY", category: "gaming" })`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l13-d02-typed-usereducer-and-derived-state run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(77,90): error TS2322: Type '"gaming"' is not assignable to type 'FilterCategory'.
   ```
5. **背后原理**：`useReducer` 会根据 `filterReducer` 的第二个参数签名自动锁定 `dispatch` 的入参类型为 `FilterAction`。任何拼错的 `type` 或非法 `category` 字面量都会在编辑阶段当场报错。
6. **还原代码**：改回 `category: "learning"`，再次运行 `typecheck` 确认恢复全绿。
