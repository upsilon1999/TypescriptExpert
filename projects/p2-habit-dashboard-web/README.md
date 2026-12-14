# P2 实战项目：习惯追踪与数据可视化 Web 面板 (`p2-habit-dashboard-web`)

- **所属阶段**：Phase 2 — 现代前端工程开发与组件架构（`L12`–`L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：`L15` 已升级为**企业级组件架构面板**——在 `src/components/ui/` 下抽离组合式通用 UI 原语（`Card`/`CardHeader`/`CardBody`/`CardFooter`、`Modal` 无障碍弹窗）与零 `any` 强类型泛型组件（`Select<T>` 白名单下拉框、`DataTable<T>` 语义化表格），并在 `src/context/` 落地读写拆包的低频界面偏好 `DashboardPreferencesContext`（卡片/表格双视图与舒适/紧凑密度切换，完整保持与 `L12`–`L14` 的持久化及快捷键契约兼容）

---

## 1. 技术栈

- **构建工具**：Vite 6 + `@vitejs/plugin-react`
- **前端框架**：React 19 + 严格模式 TypeScript 5.8（完整继承仓库根 `tsconfig.base.json` 严格检查）
- **样式方案**：Tailwind CSS v4（`@tailwindcss/vite` 官方插件）
- **测试框架**：Vitest 3 + `jsdom`（`L15` 覆盖 Reducer 纯函数、自定义 Hook、通用 UI 原语、Context 拆包性能边界与 `App` 集成测试，`L18` 进一步升级为 Testing Library 用户行为组件测试）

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

## 3. 目录结构（截至 `L15`）

```text
projects/p2-habit-dashboard-web/
├── index.html                        # SPA 宿主页，提供 #root 挂载点
├── package.json                      # 依赖与开发/构建/检查/测试脚本
├── tsconfig.json                     # 继承根目录 tsconfig.base.json + DOM/JSX/Bundler 配置
├── vite.config.ts                    # Vite + React + Tailwind v4 插件配置
└── src/
    ├── index.css                     # Tailwind CSS v4 样式入口
    ├── main.tsx                      # 浏览器 #root 挂载入口（含显式判空与 <StrictMode>）
    ├── App.tsx                       # 根组件（PreferencesProvider + 卡片/表格双视图 + 详情弹窗）
    ├── App.test.tsx                  # L12–L15 全链路回归与集成测试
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
    ├── context/
    │   ├── DashboardPreferencesContext.tsx      # 读写拆包的低频 UI 偏好 Context 与哨兵 Hook
    │   └── DashboardPreferencesContext.test.tsx # Context 拆包零多余重渲染与 Provider 缺失测试
    └── components/
        ├── ui/
        │   ├── Card.tsx              # 组合式通用卡片原语（Card / Header / Body / Footer）
        │   ├── Select.tsx            # 强类型泛型下拉选择原语（白名单收窄，零 as 强转）
        │   ├── Modal.tsx             # 组合式无障碍弹窗原语（useId + 遮罩/Esc 关闭）
        │   ├── DataTable.tsx         # 强类型泛型数据表格原语（DataTable<T>）
        │   └── ui-primitives.test.tsx# 4 套通用 UI 原语边界与无障碍单元测试
        ├── DashboardHeader.tsx       # 顶部标题、进度条与右侧 actions 组合插槽
        ├── SummaryCard.tsx           # 基于 ui/Card 的 KPI 统计卡片（支持紧凑态与 footer 插槽）
        ├── HabitFilterBar.tsx        # 多维筛选栏（弹窗打开时自动暂停 "/" 与 "Esc" 快捷键防冲突）
        └── HabitCard.tsx             # 基于 ui/Card 的习惯卡片（支持紧凑态与详情预览触发）
```

---

## 4. Phase 2 阶梯演进路线图

- [x] **`L12`**：初始化 Vite + React 19 + Tailwind CSS v4 工程与静态看板骨架（`UI = f(state)` + 强类型 Props）
- [x] **`L13`**：接入 `useState` / `useReducer` 实现实时点击打卡、暂停恢复与多维筛选
- [x] **`L14`**：封装 `localStorage` 持久化同步 Hook 与键盘快捷键 Hook
- [x] **`L15`**：抽离通用 UI 原语（`Card`、`Select<T>`、`Modal`、`DataTable<T>`）与拆包 `Context` 边界
- [ ] **`L16`**：使用 React Hook Form + Zod 实现创建/编辑习惯的复杂配置表单
- [ ] **`L17`**：引入 React Router v7 多视图路由与 TanStack Query 服务端异步状态缓存
- [ ] **`L18`**：补全 Testing Library 用户行为组件测试与数据可视化统计页，完成 P2 结项验收
