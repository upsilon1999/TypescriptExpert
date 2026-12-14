import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

export type DashboardViewMode = "cards" | "table";
export type LayoutDensity = "comfortable" | "compact";

export interface DashboardPreferencesState {
  readonly viewMode: DashboardViewMode;
  readonly density: LayoutDensity;
}

export interface DashboardPreferencesActions {
  readonly setViewMode: (nextMode: DashboardViewMode) => void;
  readonly setDensity: (nextDensity: LayoutDensity) => void;
}

// 严格拆包：将“会变化的界面偏好状态”与“引用永恒稳定的修改动作”隔离在两个 Context 中
const DashboardPreferencesStateContext =
  createContext<DashboardPreferencesState | null>(null);
const DashboardPreferencesActionsContext =
  createContext<DashboardPreferencesActions | null>(null);

export interface DashboardPreferencesProviderProps {
  readonly children: ReactNode;
  readonly initialViewMode?: DashboardViewMode;
  readonly initialDensity?: LayoutDensity;
}

/**
 * 看板低频界面偏好 Provider：
 * - 仅托管低频全局 UI 偏好（视图切换与布局密度）；
 * - 高频变化的关键词搜索与局部筛选保持在业务状态层，绝不混入全局 Context。
 */
export function DashboardPreferencesProvider({
  children,
  initialViewMode = "cards",
  initialDensity = "comfortable",
}: DashboardPreferencesProviderProps): ReactElement {
  const [viewMode, setViewMode] = useState<DashboardViewMode>(initialViewMode);
  const [density, setDensity] = useState<LayoutDensity>(initialDensity);

  const stateValue = useMemo<DashboardPreferencesState>(
    () => ({ viewMode, density }),
    [viewMode, density],
  );

  // React 保证 useState 返回的 setter 引用在整个生命周期内绝对稳定，因此 actionsValue 永不变更
  const actionsValue = useMemo<DashboardPreferencesActions>(
    () => ({ setViewMode, setDensity }),
    [],
  );

  return (
    <DashboardPreferencesActionsContext value={actionsValue}>
      <DashboardPreferencesStateContext value={stateValue}>
        {children}
      </DashboardPreferencesStateContext>
    </DashboardPreferencesActionsContext>
  );
}

export function useDashboardPreferencesState(): DashboardPreferencesState {
  const ctx = useContext(DashboardPreferencesStateContext);
  if (ctx === null) {
    throw new Error(
      "useDashboardPreferencesState 必须在 DashboardPreferencesProvider 内部使用",
    );
  }
  return ctx;
}

export function useDashboardPreferencesActions(): DashboardPreferencesActions {
  const ctx = useContext(DashboardPreferencesActionsContext);
  if (ctx === null) {
    throw new Error(
      "useDashboardPreferencesActions 必须在 DashboardPreferencesProvider 内部使用",
    );
  }
  return ctx;
}
