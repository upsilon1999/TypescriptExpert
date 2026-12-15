import { createContext, useContext, type ReactNode } from "react";
import type { HabitRepository } from "../api/habit-repository";

const HabitRepositoryContext = createContext<HabitRepository | null>(null);

export interface HabitRepositoryProviderProps {
  readonly repository: HabitRepository;
  readonly children: ReactNode;
}

/**
 * 复用 L15 哨兵护栏模式：向整棵路由树提供当前异步 HabitRepository 实例，
 * 避免通过每一层 <Route> 手动透传 repository，且测试中可一键替换为模拟故障替身。
 */
export function HabitRepositoryProvider({
  repository,
  children,
}: HabitRepositoryProviderProps) {
  return (
    <HabitRepositoryContext value={repository}>
      {children}
    </HabitRepositoryContext>
  );
}

export function useHabitRepository(): HabitRepository {
  const repository = useContext(HabitRepositoryContext);
  if (repository === null) {
    throw new Error(
      "useHabitRepository 必须在 <HabitRepositoryProvider> 内部使用",
    );
  }
  return repository;
}
