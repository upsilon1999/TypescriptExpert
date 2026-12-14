# P2 实战项目：习惯追踪与数据可视化 Web 面板 (`p2-habit-dashboard-web`)

- **所属阶段**：Phase 2 — 现代前端工程开发与组件架构（`L12`–`L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：`L13` 已升级为**交互式状态看板**——通过强类型 `useReducer` 统一管理习惯列表与多维筛选条件，支持实时点击打卡/撤销打卡、暂停/恢复追踪，以及按分类、状态与关键词组合筛选与一键重置（零冗余衍生 `useState`）

---

## 1. 技术栈

- **构建工具**：Vite 6 + `@vitejs/plugin-react`
- **前端框架**：React 19 + 严格模式 TypeScript 5.8（完整继承仓库根 `tsconfig.base.json` 严格检查）
- **样式方案**：Tailwind CSS v4（`@tailwindcss/vite` 官方插件）
- **测试框架**：Vitest 3 + `jsdom`（`L13` 覆盖 Reducer 纯函数单测与 `createRoot`+`act` 真实交互测试，`L18` 进一步升级为 Testing Library 用户行为组件测试）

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

## 3. 目录结构（截至 `L13`）

```text
projects/p2-habit-dashboard-web/
├── index.html                    # SPA 宿主页，提供 #root 挂载点
├── package.json                  # 依赖与开发/构建/检查/测试脚本
├── tsconfig.json                 # 继承根目录 tsconfig.base.json + DOM/JSX/Bundler 配置
├── vite.config.ts                # Vite + React + Tailwind v4 插件配置
└── src/
    ├── index.css                 # Tailwind CSS v4 样式入口
    ├── main.tsx                  # 浏览器 #root 挂载入口（含显式判空与 <StrictMode>）
    ├── App.tsx                   # 根组件（useReducer 单一真相源 + 纯函数派生状态）
    ├── App.test.tsx              # 静态渲染/XSS 回归测试 + jsdom 实时打卡与筛选交互测试
    ├── types/
    │   └── habit.ts              # 领域强类型契约与中文标签字典
    ├── data/
    │   └── mock-habits.ts        # 静态初始快照与 computeDashboardSummary 纯函数
    ├── state/
    │   ├── habit-reducer.ts      # 强类型 useReducer 状态机、assertNever 与多维筛选选择器
    │   └── habit-reducer.test.ts # Reducer 不可变更新、边界保护与多维筛选单元测试
    └── components/
        ├── DashboardHeader.tsx   # 顶部标题与今日进度条组件
        ├── SummaryCard.tsx       # KPI 统计指标卡片组件
        ├── HabitFilterBar.tsx    # 分类、状态、关键词搜索与一键重置工具栏组件
        └── HabitCard.tsx         # 单条习惯卡片（含打卡/撤销打卡与暂停/恢复交互按钮）
```

---

## 4. Phase 2 阶梯演进路线图

- [x] **`L12`**：初始化 Vite + React 19 + Tailwind CSS v4 工程与静态看板骨架（`UI = f(state)` + 强类型 Props）
- [x] **`L13`**：接入 `useState` / `useReducer` 实现实时点击打卡、暂停恢复与多维筛选
- [ ] **`L14`**：封装 `localStorage` 持久化同步 Hook 与键盘快捷键 Hook
- [ ] **`L15`**：抽离通用 UI 原语（Modal、Card、Select、泛型表格）与 Context 边界
- [ ] **`L16`**：使用 React Hook Form + Zod 实现创建/编辑习惯的复杂配置表单
- [ ] **`L17`**：引入 React Router v7 多视图路由与 TanStack Query 服务端异步状态缓存
- [ ] **`L18`**：补全 Testing Library 用户行为组件测试与数据可视化统计页，完成 P2 结项验收
