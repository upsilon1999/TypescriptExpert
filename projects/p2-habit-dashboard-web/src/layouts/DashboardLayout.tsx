import { NavLink, Outlet } from "react-router";
import { DashboardHeader } from "../components/DashboardHeader";
import { Select, type SelectOption } from "../components/ui/Select";
import {
  useDashboardPreferencesActions,
  useDashboardPreferencesState,
  type LayoutDensity,
} from "../context/DashboardPreferencesContext";
import { computeDashboardSummary } from "../data/mock-habits";
import { useHabitRepository } from "../queries/HabitRepositoryContext";
import { useHabitsQuery } from "../queries/habit-queries";

export interface DashboardLayoutProps {
  readonly snapshotDate: string;
}

const DENSITY_OPTIONS: readonly SelectOption<LayoutDensity>[] = [
  { value: "comfortable", label: "舒适" },
  { value: "compact", label: "紧凑" },
];

function PreferencesToolbar() {
  const { viewMode, density } = useDashboardPreferencesState();
  const { setViewMode, setDensity } = useDashboardPreferencesActions();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="切换列表展示视图"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
      >
        <button
          type="button"
          data-view-mode="cards"
          aria-pressed={viewMode === "cards"}
          onClick={() => setViewMode("cards")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "cards"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          卡片视图
        </button>
        <button
          type="button"
          data-view-mode="table"
          aria-pressed={viewMode === "table"}
          onClick={() => setViewMode("table")}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            viewMode === "table"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          表格视图
        </button>
      </div>

      <Select<LayoutDensity>
        id="dashboard-density-select"
        label="密度"
        value={density}
        options={DENSITY_OPTIONS}
        onChange={setDensity}
      />
    </div>
  );
}

/**
 * 嵌套路由共享布局外壳（Layout Route）：
 * 1. 切换 /、/habits/:habitId、/insights、* 时顶栏与导航保持挂载不闪烁；
 * 2. 通过 useHabitsQuery 共享同一份 habitKeys.lists() 缓存，零重复请求实时同步顶栏进度；
 * 3. <Outlet /> 作为子路由动态展示窗口。
 */
export function DashboardLayout({ snapshotDate }: DashboardLayoutProps) {
  const { density } = useDashboardPreferencesState();
  const repository = useHabitRepository();
  const habitsQuery = useHabitsQuery(repository);
  const summary = computeDashboardSummary(habitsQuery.data ?? []);

  const navLinkClass = ({ isActive }: { readonly isActive: boolean }): string =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div
      data-layout-density={density}
      className="min-h-screen bg-slate-50 text-slate-900"
    >
      <DashboardHeader
        appName="HabitFlow 习惯追踪面板"
        snapshotDate={snapshotDate}
        completedTodayCount={summary.completedTodayCount}
        activeHabitsCount={summary.activeHabits}
        isSyncing={habitsQuery.isFetching && !habitsQuery.isPending}
        actions={<PreferencesToolbar />}
        navigation={
          <>
            <NavLink to="/" end data-nav-link="dashboard" className={navLinkClass}>
              今日看板
            </NavLink>
            <NavLink
              to="/insights"
              data-nav-link="insights"
              className={navLinkClass}
            >
              数据洞察
            </NavLink>
          </>
        }
      />

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
