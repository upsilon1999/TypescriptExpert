# P2 实战项目：习惯追踪与数据可视化 Web 面板 (`p2-habit-dashboard-web`)

- **所属阶段**：Phase 2 — 现代前端工程开发与组件架构（`L12`–`L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：`L16` 已升级为**可完整新建与编辑习惯的复杂表单面板**——引入 `React Hook Form + @hookform/resolvers/zod + Zod`，在 `src/schemas/` 建立单一真相源 Schema（单字段规则 + `valueAsNumber` 数字整数 + `.superRefine` 频率/目标天数跨字段联动与动态提醒时段查重），并复用 `L15` 的 `Modal` 原语落地无障碍 `HabitFormModal`（含 `useFieldArray`、`useWatch` 与弹窗切换 `reset` 防残留）

---

## 1. 技术栈

- **构建工具**：Vite 6 + `@vitejs/plugin-react`
- **前端框架**：React 19 + 严格模式 TypeScript 5.8（完整继承仓库根 `tsconfig.base.json` 严格检查）
- **表单与校验**：React Hook Form + `@hookform/resolvers` + Zod 3（单一真相源 + 非受控零多余重渲染）
- **样式方案**：Tailwind CSS v4（`@tailwindcss/vite` 官方插件）
- **测试框架**：Vitest 3 + `jsdom`（`L16` 覆盖 Schema 校验、Reducer、自定义 Hook、UI 原语、Context 拆包、`HabitFormModal` 与 `App` 全链路集成测试；`L18` 进一步升级为 Testing Library 用户行为组件测试）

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

## 3. 目录结构（截至 `L16`）

```text
projects/p2-habit-dashboard-web/
├── index.html                        # SPA 宿主页，提供 #root 挂载点
├── package.json                      # 依赖与开发/构建/检查/测试脚本
├── tsconfig.json                     # 继承根目录 tsconfig.base.json + DOM/JSX/Bundler 配置
├── vite.config.ts                    # Vite + React + Tailwind v4 插件配置
└── src/
    ├── index.css                     # Tailwind CSS v4 样式入口
    ├── main.tsx                      # 浏览器 #root 挂载入口（含显式判空与 <StrictMode>）
    ├── App.tsx                       # 根组件（PreferencesProvider + 双视图 + 详情弹窗 + 新建/编辑表单弹窗）
    ├── App.test.tsx                  # L12–L16 全链路回归与集成测试
    ├── types/
    │   └── habit.ts                  # 领域强类型契约、频率枚举、向后兼容辅助器与中文标签字典
    ├── schemas/
    │   ├── habit-form-schema.ts      # 表单单一真相源 Zod Schema（含跨字段联动与双向映射）
    │   └── habit-form-schema.test.ts # Schema 全边界与跨字段联动单元测试
    ├── data/
    │   └── mock-habits.ts            # 静态初始快照与 computeDashboardSummary 纯函数
    ├── state/
    │   ├── habit-reducer.ts          # 强类型状态归约器（含 CREATE_HABIT / UPDATE_HABIT）与多维筛选
    │   ├── habit-reducer.test.ts     # Reducer 不可变增改、边界保护与多维筛选单元测试
    │   └── habit-storage-guard.ts    # localStorage 键名与向后兼容运行时类型守卫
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
        ├── HabitCard.tsx             # 基于 ui/Card 的习惯卡片（展示频率/提醒时段，支持编辑与详情触发）
        ├── HabitFormModal.tsx        # 基于 ui/Modal 的 RHF + Zod 创建/编辑习惯复杂表单
        └── HabitFormModal.test.tsx   # 表单校验、跨字段联动、动态数组查重与 reset 隔离测试
```

---

## 4. Phase 2 阶梯演进路线图

- [x] **`L12`**：初始化 Vite + React 19 + Tailwind CSS v4 工程与静态看板骨架（`UI = f(state)` + 强类型 Props）
- [x] **`L13`**：接入 `useState` / `useReducer` 实现实时点击打卡、暂停恢复与多维筛选
- [x] **`L14`**：封装 `localStorage` 持久化同步 Hook 与键盘快捷键 Hook
- [x] **`L15`**：抽离通用 UI 原语（`Card`、`Select<T>`、`Modal`、`DataTable<T>`）与拆包 `Context` 边界
- [x] **`L16`**：使用 React Hook Form + Zod 实现创建/编辑习惯的复杂配置表单
- [ ] **`L17`**：引入 React Router v7 多视图路由与 TanStack Query 服务端异步状态缓存
- [ ] **`L18`**：补全 Testing Library 用户行为组件测试与数据可视化统计页，完成 P2 结项验收
