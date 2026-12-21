# 最小化独立 Demo：`L37-D02` — 1 万条虚拟列表、状态下沉与首屏分包预算实验室

- **关联课程**：[L37 - 中大型前端工作台架构：权限路由、状态切分与渲染性能治理](../../lessons/phase-05-fullstack-monorepo/L37-enterprise-frontend-workbench/02-lesson.md)
- **包名**：`@ts-expert/demo-l37-d02-virtual-list-and-render-budget`
- **单一教学目标**：零外部依赖量化对照“1 万条列表全量挂载 O(N) vs 虚拟滚动 Windowing O(1)”、“顶层大状态引发 50,005 次重渲染雪崩 vs 状态下沉隔离”以及“全量同步打包超标 vs 路由级懒加载守住 250 KB 首屏预算”。

---

## 1. 如何运行

在仓库根目录执行：

```powershell
# 1. 运行 TypeScript 严格类型检查
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run typecheck

# 2. 运行 Vitest 自动化单元测试
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run test

# 3. 运行本 Demo 查看三组性能量化对照
pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run start
```

---

## 2. 预期输出

正常运行时，你的终端应输出与下面完全一致的结果：

```text
=== 实验 1：10,000 条工单全量渲染 vs 虚拟列表（视口 560px / 行高 56px / overscan 3） ===
  全量渲染 DOM 行节点数: 10000（首屏直接阻塞主线程排版）
  虚拟列表 [顶部 scrollTop=0]      挂载行数: 13 (索引 0..12), offsetTop=0px, totalHeight=560000px
  虚拟列表 [中段 scrollTop=280000] 挂载行数: 16 (索引 4997..5012), offsetTop=279832px, paddingBottom=279272px

=== 实验 2：React Profiler 视角 — 连续输入 5 个搜索字符的重渲染对比 ===
  [反例] 顶层大状态存搜索草稿 -> 累计组件渲染次数: 50005
  [正例] 搜索草稿状态下沉隔离 -> 搜索框渲染: 5 次, 列表行重渲染: 0 次

=== 实验 3：路由级懒加载代码分割与首屏预算体检（预算 <= 250 KB） ===
  全量打入主包: 540 KB -> 超出预算!
  路由懒加载首屏: 180 KB (瘦身 66.7%) -> 预算达标: true
  用户点击权限设置页后按需加载模块: PermissionsSettingsModule
```

---

## 3. 代码结构说明

- `src/index.ts`：包含固定行高虚拟窗口引擎 `computeVirtualWindow`、模拟 React Profiler 重渲染计数对照 `simulateTypingProfiler` 与首屏 JS 体积预算检查 `evaluateBundleBudget`。
- `src/index.test.ts`：3 条 Vitest 单元测试，锁定 O(1) 窗口行数与总高守恒、状态下沉零连带重渲染以及 250 KB 首屏分包预算。
- `tsconfig.json`：继承根目录 `tsconfig.base.json`，保持全严格类型检查。

---

## 4. 动手改错实验（Break-It Lab）

> 亲手制造一次“滚动条高度塌陷”与“首屏体积超标”，牢牢记住虚拟列表与懒加载的核心不变量。

### 实验 1：把虚拟列表总高度错算成“仅当前可见行高度”
1. **改动位置**：打开 `src/index.ts` 第 `43` 行
2. **临时修改**：将 `return { totalHeightPx, startIndex, endIndex, visibleCount, offsetTopPx, paddingBottomPx };` 改为 `return { totalHeightPx: visibleCount * itemHeightPx, startIndex, endIndex, visibleCount, offsetTopPx, paddingBottomPx };`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected 560000 to be 896 // Object.is equality
   - 896
   + 560000
   ```
5. **背后原理**：虚拟列表之所以滚动条体验与真实 1 万条列表一致，靠的是外层容器总高严格等于 `totalCount * itemHeightPx`（`560000px`），而内部通过 `offsetTopPx + visibleCount * itemHeightPx + paddingBottomPx === totalHeightPx` 保持高度守恒。一旦错算成可见行高（`896px`），滚动条瞬间塌陷失效。
6. **还原代码**：改回原样，再次运行 `test` 确认恢复通过。

### 实验 2：忘记把重型管理路由设为懒加载导致首屏超预算
1. **改动位置**：打开 `src/index.ts` 第 `79` 行
2. **临时修改**：将 `{ routeId: "settings-permissions", sizeKb: 160, lazy: true, ... }` 中的 `lazy: true` 改为 `lazy: false`
3. **执行命令**：`pnpm --filter @ts-expert/demo-l37-d02-virtual-list-and-render-budget run test`
4. **预期观察到的报错关键词**：
   ```text
   AssertionError: expected 340 to be 180 // Object.is equality
   - 180
   + 340
   ```
5. **背后原理**：普通访客根本进不去权限配置页，把 160 KB 管理页面同步打进主包会让首屏体积飙升到 `340 KB`（远超 `250 KB` 预算），白白拖慢所有人的首屏打开速度。
6. **还原代码**：改回 `lazy: true`，再次运行 `test` 确认恢复全绿。
