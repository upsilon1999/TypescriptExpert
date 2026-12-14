# P2 实战项目：习惯追踪与数据可视化 Web 面板 (`p2-habit-dashboard-web`)

- **所属阶段**：Phase 2 — 现代前端工程开发与组件架构（`L12`–`L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：`L14` 已升级为**支持本地自动持久化与键盘快捷键的交互看板**——封装强类型泛型 Hook `useLocalStorage<T>`（含惰性初始化读盘、自定义类型守卫拦截损坏数据、避重同步写盘、跨标签页 `storage` 同步与一键恢复默认）与 `useKeyboardShortcut`（按 `/` 一键聚焦搜索框、按 `Esc` 清空筛选并失焦，内置输入态与输入法防误触守卫）

---

## 1. 技术栈

- **构建工具**：Vite 6 + `@vitejs/plugin-react`
- **前端框架**：React 19 + 严格模式 TypeScript 5.8（完整继承仓库根 `tsconfig.base.json` 严格检查）
- **样式方案**：Tailwind CSS v4（`@tailwindcss/vite` 官方插件）
- **测试框架**：Vitest 3 + `jsdom`（`L14` 覆盖 Reducer 纯函数单测、自定义 Hook 边界单测与 `createRoot`+`act` 端到端交互测试，`L18` 进一步升级为 Testing Library 用户行为组件测试）

---

## 2. 本地运行与校验命令

在仓库根目录执行：

```powershell
# 1. 启动 Vite 本地开发服务器（支持 HMR 热更新，默认访问 http://localhost:5173）
pnpm --filter @ts-expert/p2-habit-dashboard-web run dev

# 2. TypeScript 严格类型检查
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 3. 运行 Vitest 自动化测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 4. 执行生产环境打包构建（产物输出至 dist/）
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

---

## 3. 目录结构（截至 `L14`）

```text
projects/p2-habit-dashboard-web/
├── index.html                        # SPA 宿主页，提供 #root 挂载点
├── package.json                      # 依赖与开发/构建/检查/测试脚本
├── tsconfig.json                     # 继承根目录 tsconfig.base.json + DOM/JSX/Bundler 配置
├── vite.config.ts                    # Vite + React + Tailwind v4 插件配置
└── src/
    ├── index.css                     # Tailwind CSS v4 样式入口
    ├── main.tsx                      # 浏览器 #root 挂载入口（含显式判空与 <StrictMode>）
    ├── App.tsx                       # 根组件（useLocalStorage + habitBoardReducer 单一真相源）
    ├── App.test.tsx                  # L12 静态/XSS + L13 交互 + L14 持久化与快捷键集成测试
    ├── types/
    │   └── habit.ts                  # 领域强类型契约与中文标签字典
    ├── data/
    │   └── mock-habits.ts            # 静态初始快照与 computeDashboardSummary 纯函数
    ├── state/
    │   ├── habit-reducer.ts          # 强类型状态归约器、assertNever 与多维筛选选择器
    │   ├── habit-reducer.test.ts     # Reducer 不可变更新、边界保护与多维筛选单元测试
    │   └── habit-storage-guard.ts    # localStorage 键名与强类型运行时类型守卫
    ├── hooks/
    │   ├── use-local-storage.ts      # 强类型泛型本地存储同步 Hook（含跨标签同步与容错）
    │   ├── use-local-storage.test.tsx# useLocalStorage 边界、损坏 JSON 与清理单元测试
    │   ├── use-keyboard-shortcut.ts  # 键盘快捷键同步 Hook（含防误触与清理机制）
    │   └── use-keyboard-shortcut.test.tsx # useKeyboardShortcut 输入态、isComposing 与清理单测
    └── components/
        ├── DashboardHeader.tsx       # 顶部标题与今日进度条组件
        ├── SummaryCard.tsx           # KPI 统计指标卡片组件
        ├── HabitFilterBar.tsx        # 多维筛选栏（含 useRef + "/" 与 "Esc" 快捷键）
        └── HabitCard.tsx             # 单条习惯卡片（含打卡/撤销打卡与暂停/恢复交互按钮）
```

---

## 4. Phase 2 阶梯演进路线图

- [x] **`L12`**：初始化 Vite + React 19 + Tailwind CSS v4 工程与静态看板骨架（`UI = f(state)` + 强类型 Props）
- [x] **`L13`**：接入 `useState` / `useReducer` 实现实时点击打卡、暂停恢复与多维筛选
- [x] **`L14`**：封装 `localStorage` 持久化同步 Hook 与键盘快捷键 Hook
- [ ] **`L15`**：抽离通用 UI 原语（Modal、Card、Select、泛型表格）与 Context 边界
- [ ] **`L16`**：使用 React Hook Form + Zod 实现创建/编辑习惯的复杂配置表单
- [ ] **`L17`**：引入 React Router v7 多视图路由与 TanStack Query 服务端异步状态缓存
- [ ] **`L18`**：补全 Testing Library 用户行为组件测试与数据可视化统计页，完成 P2 结项验收
