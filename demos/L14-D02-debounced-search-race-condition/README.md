# 最小化独立 Demo：`L14-D02` — 异步搜索防抖与竞态取消自定义 Hook

- **关联课程**：[L14 - 副作用真相与自定义 Hook：`useEffect` 何时该用与何时不该用](../../lessons/phase-02-modern-frontend/L14-effects-and-custom-hooks/02-lesson.md)
- **包名**：`@ts-expert/demo-l14-d02-debounced-search-race-condition`
- **单一教学目标**：通过可控异步搜索模拟器确定性复现“先发后到”的竞态覆盖惨案，并展示强类型泛型自定义 Hook `useDebouncedSearch<T>` 如何以防抖 + `AbortController` + `cancelled` 标志位彻底拦截过期响应。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查（起飞前安检）
pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run typecheck

# 2. 运行本 Demo 查看控制台输出
pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：无清理取消的 useEffect 遭遇“先发后到”竞态覆盖惨案 ===
1. 快请求 #2("react") 先到达 -> 当前关键词=react | 展示结果=React 19 核心教程
2. 慢请求 #1("r") 迟到覆盖！ -> 当前关键词=react | 展示结果=Rust 入门（过期旧结果）

=== 实验 2：自定义 Hook useDebouncedSearch<T>（防抖消噪 + 竞态取消） ===
1. 连打 r -> re -> react，防抖后仅发请求数=1（关键词="react"）
2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=1（请求#1 aborted=true）
3. 新请求 #2("ts") 到达 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
4. 已取消旧请求 #1 强行迟到 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
```

---

## 3. 代码结构说明

- `src/index.tsx`：包含确定性可控搜索模拟器 `createControlledSearchApi`、反例无取消组件 `NaiveSearch`、强类型泛型自定义 Hook `useDebouncedSearch<T>` 与正例组件 `SafeDebouncedSearch`。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查并启用 DOM 与 `react-jsx`。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手拆掉取消机制与破坏泛型契约，同时体会运行时竞态防御与编译期类型透传的威力。

### 实验 1：删掉清理函数中的取消逻辑，亲眼看旧请求覆盖新结果
1. **改动位置**：打开 `src/index.tsx` 第 `69`–`70` 行（`useDebouncedSearch` 清理函数内）
2. **临时修改**：注释掉 `cancelled = true;` 与 `controller.abort();`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run start`
4. **预期观察到的行为异常关键词**：
   ```text
   2. 改搜 "ts" 触发清理函数 -> 已中止旧请求数=0（请求#1 aborted=false）
   3. 新请求 #2("ts") 到达 -> 当前关键词=ts | 展示结果=TypeScript 严格模式
   4. 已取消旧请求 #1 强行迟到 -> 当前关键词=ts | 展示结果=React 旧版（应被拦截）
   ```
5. **背后原理**：防抖只能减少“还没发出去的请求”，一旦请求 #1 已经发出，若清理函数不发出 `controller.abort()` 且不用 `cancelled = true` 屏蔽迟到回调，旧请求到达后照样会覆盖新搜索 `"ts"` 的结果。
6. **还原代码**：恢复这两行代码，重新运行 `start` 确认恢复拦截。

### 实验 2：验证泛型自定义 Hook 的编译期类型透传保护
1. **改动位置**：打开 `src/index.tsx` 第 `78` 行（`SafeDebouncedSearch` 渲染返回值）
2. **临时修改**：将 `docs.map((d) => d.title)` 故意拼错成 `docs.map((d) => d.name)`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l14-d02-debounced-search-race-condition run typecheck`
4. **预期观察到的报错关键词**：
   ```text
   src/index.tsx(78,69): error TS2339: Property 'name' does not exist on type 'SearchDoc'.
   ```
5. **背后原理**：`useDebouncedSearch<SearchDoc>` 通过泛型参数 `<T>` 把 `readonly SearchDoc[]` 无损透传给调用方组件；复用防抖与竞态逻辑的同时丝毫不损失编译期字段安全检查。
6. **还原代码**：改回 `d.title`，再运行一次 `typecheck` 确认恢复无报错。
