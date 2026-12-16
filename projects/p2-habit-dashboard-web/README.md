# 实战项目 P2：`HabitFlow` 习惯追踪与数据可视化 Web 面板

- **对应阶段**：Phase 2（`L12` – `L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：已完成 **`L18` P2 结项验收版**（Vite 6 + React 19 + TS 5.8 严格模式 + Tailwind CSS v4 `@theme` 设计令牌 + React Router v7 嵌套路由与 `React.lazy` 代码分割 + TanStack Query v5 缓存与乐观回滚 + React Hook Form + Zod 表单与环境变量启动校验 + 无障碍交互式 SVG 数据图表 + 13 套共 64 条 Vitest / Testing Library 组件与流程自动化测试）

---

## 1. 本地开发与结项验收命令

在仓库根目录执行：

```powershell
# 1. 启动本地开发服务器（默认通过 VITE_DEFAULT_DELAY_MS 注入 80ms 模拟延迟）
pnpm --filter @ts-expert/p2-habit-dashboard-web run dev

# 2. 执行 TypeScript 严格类型检查（0 报错、0 违规 any）
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 3. 执行全部 13 套共 64 条 Vitest + Testing Library 自动化测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 4. 执行 Vite 生产构建与 Rollup 分包体积校验
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

---

## 2. 前端环境变量规范（仅公开配置）

可在 `projects/p2-habit-dashboard-web/.env.local` 按需覆写以下 `VITE_` 公开变量（经 `src/config/env.ts` Zod 启动校验，任何非 `VITE_` 后端机密均不会被注入浏览器）：

| 变量名 | 默认值 | 校验规则 | 用途 |
| :--- | :--- | :--- | :--- |
| `VITE_APP_TITLE` | `HabitFlow 习惯追踪面板` | 非空字符串 | 浏览器页面标题（`document.title`） |
| `VITE_DEFAULT_DELAY_MS` | `80` | `0 ~ 5000` 整数毫秒 | 本地异步仓库模拟网络延迟毫秒数 |

---

## 3. 路由结构（React Router v7 嵌套布局 + 懒加载）

| 路径 | 页面组件 | 核心职责 |
| :--- | :--- | :--- |
| `/` | `DashboardLayout` + `DashboardPage`（`index`） | 今日习惯看板：Loading/Error 重试防线、统计概览、客户端筛选、卡片/表格双视图与新建/编辑弹窗 |
| `/habits/:habitId` | `DashboardLayout` + `HabitDetailPage` | 独立动态习惯详情页：命中列表缓存秒开、继承 `initialDataUpdatedAt` 静默刷新、乐观打卡/暂停/编辑联动 |
| `/insights` | `DashboardLayout` + `LazyInsightsPage`（`<Suspense>`） | 路由级懒加载数据图表洞察页：共享 `habitKeys.lists()` 缓存，集成交互式无障碍 SVG 柱状图与连胜排行条形图 |
| `*` | `DashboardLayout` + `NotFoundPage` | 404 友好兜底页面，一键无刷新返回首页 |

---

## 4. 目录结构概览

```text
projects/p2-habit-dashboard-web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts                                  # Rollup manualChunks 分包（react-vendor / data-vendor）与体积预算阈值
├── vitest.config.ts                                # 注册 Testing Library setupFiles 自动扩展断言与清场
└── src/
    ├── vite-env.d.ts                               # ImportMetaEnv 强类型声明
    ├── index.css                                   # Tailwind CSS v4 @theme 设计令牌与 @layer base 焦点可见环
    ├── main.tsx                                    # 浏览器挂载入口（接入 Zod 校验后的 clientEnv）
    ├── App.tsx                                     # 根装配：QueryClient + Repository + Context + 嵌套路由 + React.lazy 懒加载
    ├── App.test.tsx                                # L12–L17 全链路回归与路由/缓存/回滚集成测试
    ├── test/
    │   └── setup.ts                                # @testing-library/jest-dom/vitest 扩展与 afterEach(cleanup)
    ├── config/
    │   ├── env.ts / env.test.ts                    # VITE_ 白名单 + Zod 环境变量启动校验与单测
    ├── flows/
    │   └── habit-checkin-flow.test.tsx             # L18 Testing Library + userEvent 面向用户行为的核心流程测试套件
    ├── api/
    │   ├── habit-repository.ts / .test.ts          # 异步 HabitRepository 契约与 localStorage 仓库实现
    ├── queries/
    │   ├── habit-queries.ts / .test.tsx            # habitKeys 工厂、请求去重、initialDataUpdatedAt 继承与乐观回滚
    │   └── HabitRepositoryContext.tsx              # 哨兵护栏 Context（注入 HabitRepository）
    ├── layouts/
    │   └── DashboardLayout.tsx                     # 共享顶栏、主导航 NavLink、偏好工具栏与 <Outlet />
    ├── pages/
    │   ├── DashboardPage.tsx                       # 今日看板主页（/）
    │   ├── HabitDetailPage.tsx                     # 习惯动态详情页（/habits/:habitId）
    │   ├── InsightsPage.tsx                        # 数据可视化洞察页（/insights）
    │   └── NotFoundPage.tsx                        # 404 兜底页（*）
    ├── components/
    │   ├── insights/HabitInsightsCharts.tsx/.test.tsx # 无障碍交互式 SVG 柱状图与连胜排行条形图
    │   ├── DashboardHeader.tsx                     # 顶栏组件（支持 navigation 与 actions 双组合插槽）
    │   ├── HabitCard.tsx                           # 习惯卡片
    │   ├── HabitFilterBar.tsx                      # 多维筛选栏（客户端 UI 状态 + 快捷键）
    │   ├── HabitFormModal.tsx / .test.tsx          # React Hook Form + Zod 新建/编辑表单弹窗
    │   ├── SummaryCard.tsx                         # 统计概览卡片
    │   └── ui/                                     # Card / Select<T> / Modal / DataTable<T> 通用原语
    ├── context/
    │   └── DashboardPreferencesContext.tsx/.test.tsx # 拆包 Context（卡片/表格与舒适/紧凑客户端偏好）
    ├── hooks/                                      # useLocalStorage & useKeyboardShortcut 自定义 Hooks
    ├── schemas/                                    # habit-form-schema.ts/.test.ts（Zod 单一真相源）
    ├── state/                                      # habit-reducer.ts/.test.ts & habit-storage-guard.ts
    ├── data/mock-habits.ts                         # 默认习惯快照与派生统计纯函数
    └── types/habit.ts                              # 强类型习惯领域模型
```
