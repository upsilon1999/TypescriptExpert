import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { BrowserRouter, MemoryRouter, Route, Routes } from "react-router";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "./api/habit-repository";
import { Card } from "./components/ui/Card";
import { DashboardPreferencesProvider } from "./context/DashboardPreferencesContext";
import { SNAPSHOT_DATE } from "./data/mock-habits";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { HabitDetailPage } from "./pages/HabitDetailPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { HabitRepositoryProvider } from "./queries/HabitRepositoryContext";
import { createAppQueryClient, habitKeys } from "./queries/habit-queries";
import { HABIT_BOARD_STORAGE_KEY } from "./state/habit-storage-guard";
import type { HabitItem } from "./types/habit";

/**
 * 路由级代码分割（Code Splitting，L18）：
 * 将非首屏的数据图表洞察页拆分为独立懒加载 Chunk，减小首页初始加载体积。
 */
const LazyInsightsPage = lazy(() =>
  import("./pages/InsightsPage").then((module) => ({
    default: module.InsightsPage,
  })),
);

export interface AppProps {
  /** 静态快照预览数据；传入后自动预热初始缓存并默认关闭持久化 */
  readonly habits?: readonly HabitItem[];
  readonly snapshotDate?: string;
  /** 本地持久化键名；传 null 时禁用 localStorage，便于测试隔离 */
  readonly storageKey?: string | null;
  /** 异步网络延迟毫秒数（浏览器入口由 clientEnv 注入，测试默认 0ms） */
  readonly delayMs?: number;
  /** 依赖注入：允许外部或单元测试替换为自定义异步 Repository（如模拟 500 故障） */
  readonly repository?: HabitRepository;
  /** 依赖注入：允许单元测试传入独立 QueryClient 隔离缓存 */
  readonly queryClient?: QueryClient;
  /** 传入后使用 MemoryRouter（适用于测试与服务端静态渲染）；未传则使用 BrowserRouter */
  readonly initialEntries?: readonly string[];
}

function RouterShell({
  initialEntries,
  children,
}: {
  readonly initialEntries?: readonly string[] | undefined;
  readonly children: ReactNode;
}) {
  if (initialEntries !== undefined || typeof window === "undefined") {
    return (
      <MemoryRouter initialEntries={[...(initialEntries ?? ["/"])]}>
        {children}
      </MemoryRouter>
    );
  }
  return <BrowserRouter>{children}</BrowserRouter>;
}

/**
 * HabitFlow 应用根装配组件（L18 P2 验收版）：
 * 组合 QueryClientProvider（服务端状态）+ HabitRepositoryProvider（异步仓库接口）
 * + DashboardPreferencesProvider（客户端 UI 偏好）+ React Router v7 嵌套路由与懒加载分包。
 */
export function App({
  habits,
  snapshotDate = SNAPSHOT_DATE,
  storageKey,
  delayMs = 0,
  repository: injectedRepository,
  queryClient: injectedQueryClient,
  initialEntries,
}: AppProps) {
  const resolvedStorageKey =
    storageKey !== undefined
      ? storageKey
      : habits === undefined
        ? HABIT_BOARD_STORAGE_KEY
        : null;

  const [fallbackRepository] = useState<HabitRepository>(() =>
    createLocalHabitRepository({
      ...(habits !== undefined ? { initialHabits: habits } : {}),
      storageKey: resolvedStorageKey,
      delayMs,
    }),
  );
  const activeRepository = injectedRepository ?? fallbackRepository;

  const [fallbackQueryClient] = useState<QueryClient>(() => {
    const client = createAppQueryClient(false);
    // 若调用方显式传入静态 habits 快照（例如 renderToStaticMarkup 预览），预填充缓存以支持同步首帧渲染
    if (habits !== undefined) {
      client.setQueryData<readonly HabitItem[]>(habitKeys.lists(), habits);
    }
    return client;
  });
  const activeQueryClient = injectedQueryClient ?? fallbackQueryClient;

  return (
    <QueryClientProvider client={activeQueryClient}>
      <HabitRepositoryProvider repository={activeRepository}>
        <DashboardPreferencesProvider>
          <RouterShell initialEntries={initialEntries}>
            <Routes>
              <Route
                path="/"
                element={<DashboardLayout snapshotDate={snapshotDate} />}
              >
                <Route
                  index
                  element={
                    <DashboardPage
                      canResetStorage={resolvedStorageKey !== null}
                    />
                  }
                />
                <Route path="habits/:habitId" element={<HabitDetailPage />} />
                <Route
                  path="insights"
                  element={
                    <Suspense
                      fallback={
                        <Card
                          role="status"
                          dataAttributes={{ "data-loading-state": "route-chunk" }}
                          className="p-8 text-center text-sm text-slate-500"
                        >
                          正在按需加载数据洞察图表模块...
                        </Card>
                      }
                    >
                      <LazyInsightsPage />
                    </Suspense>
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </RouterShell>
        </DashboardPreferencesProvider>
      </HabitRepositoryProvider>
    </QueryClientProvider>
  );
}
