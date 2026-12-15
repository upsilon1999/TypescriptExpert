# 实战项目 P2：`HabitFlow` 习惯追踪与数据可视化 Web 面板

- **对应阶段**：Phase 2（`L12` – `L18`）
- **包名**：`@ts-expert/p2-habit-dashboard-web`
- **当前进度**：已完成 **`L17` 路由架构与服务端状态升级**（Vite 6 + React 19 + TS 5.8 严格模式 + Tailwind CSS v4 + React Router v7 嵌套路由 + TanStack Query v5 缓存与乐观更新 + React Hook Form + Zod 强类型表单 + 泛型 `DataTable<T>` / 组合式 `Modal` 原语）

---

## 1. 本地开发与校验命令

在仓库根目录执行：

```powershell
# 启动本地开发服务器（默认注入 80ms 模拟延迟，直观体验异步加载与 0ms 乐观打卡）
pnpm --filter @ts-expert/p2-habit-dashboard-web run dev

# 执行 TypeScript 严格类型检查
pnpm --filter @ts-expert/p2-habit-dashboard-web run typecheck

# 执行全部 Vitest 单元测试与集成测试
pnpm --filter @ts-expert/p2-habit-dashboard-web run test

# 执行 Vite 生产构建验证
pnpm --filter @ts-expert/p2-habit-dashboard-web run build
```

---

## 2. 路由结构（React Router v7 嵌套布局）

| 路径 | 页面组件 | 核心职责 |
| :--- | :--- | :--- |
| `/` | `DashboardLayout` + `DashboardPage`（`index`） | 今日习惯看板：Loading/Error 重试防线、统计概览、客户端筛选、卡片/表格双视图与新建/编辑弹窗 |
| `/habits/:habitId` | `DashboardLayout` + `HabitDetailPage` | 独立动态习惯详情页：命中列表缓存秒开、乐观打卡/暂停/编辑联动、缺失 ID 安全降级引导 |
| `/insights` | `DashboardLayout` + `InsightsPage` | 数据洞察页：与看板共享同一份 `habitKeys.lists()` 缓存（零重复请求），聚合分类完成度与频率分布 |
| `*` | `DashboardLayout` + `NotFoundPage` | 404 友好兜底页面，一键无刷新返回首页 |

---

## 3. 目录结构概览

```text
projects/p2-habit-dashboard-web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx                                    # 浏览器挂载入口（默认 80ms 模拟网络延迟）
    ├── App.tsx                                     # 根装配：QueryClientProvider + HabitRepositoryProvider + Router 嵌套路由表
    ├── App.test.tsx                                # L12–L17 全链路回归与路由/缓存/回滚集成测试
    ├── api/
    │   ├── habit-repository.ts                     # 异步 HabitRepository 契约与 localStorage 仓库实现
    │   └── habit-repository.test.ts                # 异步仓库单元测试
    ├── queries/
    │   ├── habit-queries.ts                        # habitKeys 工厂、useHabitsQuery/DetailQuery 与乐观更新/回滚 Mutations
    │   ├── habit-queries.test.tsx                  # 请求去重与失败回滚单元测试
    │   └── HabitRepositoryContext.tsx              # 哨兵护栏 Context（注入 HabitRepository）
    ├── layouts/
    │   └── DashboardLayout.tsx                     # 共享顶栏、主导航 NavLink、偏好工具栏与 <Outlet />
    ├── pages/
    │   ├── DashboardPage.tsx                       # 今日看板主页（/）
    │   ├── HabitDetailPage.tsx                     # 习惯动态详情页（/habits/:habitId）
    │   ├── InsightsPage.tsx                        # 数据洞察页（/insights）
    │   └── NotFoundPage.tsx                        # 404 兜底页（*）
    ├── components/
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
