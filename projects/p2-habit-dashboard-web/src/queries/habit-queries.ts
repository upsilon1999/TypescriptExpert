import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { HabitRepository } from "../api/habit-repository";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import {
  DEFAULT_HABIT_FILTERS,
  habitBoardReducer,
  type HabitBoardAction,
} from "../state/habit-reducer";
import type { HabitItem } from "../types/habit";

/**
 * 统一 Query Key Factory（查询键工厂）：
 * 杜绝在各页面手敲字符串 ["habits"] 引发拼错漏刷新的经典隐患。
 */
export const habitKeys = {
  all: ["habits"] as const,
  lists: () => [...habitKeys.all, "list"] as const,
  detail: (habitId: string) => [...habitKeys.all, "detail", habitId] as const,
};

export function createAppQueryClient(retry: boolean | number = 1): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function applyOptimisticListAction(
  current: readonly HabitItem[],
  action: HabitBoardAction,
): readonly HabitItem[] {
  return habitBoardReducer(
    { habits: current, filters: DEFAULT_HABIT_FILTERS },
    action,
  ).habits;
}

export function useHabitsQuery(repository: HabitRepository) {
  return useQuery({
    queryKey: habitKeys.lists(),
    queryFn: () => repository.listHabits(),
  });
}

export function useHabitDetailQuery(
  repository: HabitRepository,
  habitId: string | undefined,
) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: habitKeys.detail(habitId ?? "__missing__"),
    enabled: habitId !== undefined && habitId.trim().length > 0,
    queryFn: () => {
      if (habitId === undefined) {
        return Promise.resolve(null);
      }
      return repository.getHabitById(habitId);
    },
    initialData: () => {
      if (habitId === undefined) {
        return undefined;
      }
      const list = queryClient.getQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
      );
      return list?.find((item) => item.id === habitId);
    },
    // 继承列表缓存的真实拉取时间戳，避免把旧列表数据误算成刚拉回来的全新数据
    initialDataUpdatedAt: () =>
      queryClient.getQueryState(habitKeys.lists())?.dataUpdatedAt,
  });
}

interface OptimisticRollbackContext {
  readonly previousList: readonly HabitItem[] | undefined;
  readonly previousDetail: HabitItem | null | undefined;
}

/**
 * 复用型乐观更新 Mutation 内部工厂（完整 3 步快照回滚闭环）：
 * 1. onMutate：先 cancelQueries 防旧查询覆盖，备份 list 与 detail 快照，立即写入乐观新状态；
 *    注意仅当详情缓存原本存在时才同步更新 detail，防止失败回滚后在未挂载详情键上残留脏数据；
 * 2. onError：任一失败时按快照无损回滚 list 与 detail；
 * 3. onSettled：触发 invalidateQueries(["habits"]) 与真相源最终校准。
 */
function useOptimisticHabitMutation(
  mutationFn: (habitId: string) => Promise<HabitItem>,
  buildAction: (habitId: string) => HabitBoardAction,
) {
  const queryClient = useQueryClient();

  return useMutation<HabitItem, Error, string, OptimisticRollbackContext>({
    mutationFn,
    onMutate: async (habitId) => {
      await queryClient.cancelQueries({ queryKey: habitKeys.all });

      const previousList = queryClient.getQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
      );
      const previousDetail = queryClient.getQueryData<HabitItem | null>(
        habitKeys.detail(habitId),
      );
      const action = buildAction(habitId);

      if (previousList !== undefined) {
        const nextList = applyOptimisticListAction(previousList, action);
        queryClient.setQueryData<readonly HabitItem[]>(
          habitKeys.lists(),
          nextList,
        );
        if (previousDetail !== undefined) {
          const optimisticItem = nextList.find((item) => item.id === habitId);
          if (optimisticItem !== undefined) {
            queryClient.setQueryData<HabitItem | null>(
              habitKeys.detail(habitId),
              optimisticItem,
            );
          }
        }
      } else if (previousDetail !== undefined && previousDetail !== null) {
        const [optimisticDetail] = applyOptimisticListAction(
          [previousDetail],
          action,
        );
        if (optimisticDetail !== undefined) {
          queryClient.setQueryData<HabitItem | null>(
            habitKeys.detail(habitId),
            optimisticDetail,
          );
        }
      }

      return { previousList, previousDetail };
    },
    onError: (_error, habitId, context) => {
      if (context === undefined) {
        return;
      }
      if (context.previousList !== undefined) {
        queryClient.setQueryData(habitKeys.lists(), context.previousList);
      }
      if (context.previousDetail !== undefined) {
        queryClient.setQueryData(
          habitKeys.detail(habitId),
          context.previousDetail,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}

export function useToggleCheckInMutation(repository: HabitRepository) {
  return useOptimisticHabitMutation(
    (habitId) => repository.toggleCheckIn(habitId),
    (habitId) => ({ type: "TOGGLE_CHECK_IN", habitId }),
  );
}

export function useTogglePauseMutation(repository: HabitRepository) {
  return useOptimisticHabitMutation(
    (habitId) => repository.togglePause(habitId),
    (habitId) => ({ type: "TOGGLE_PAUSE", habitId }),
  );
}

export function useCreateHabitMutation(repository: HabitRepository) {
  const queryClient = useQueryClient();

  return useMutation<HabitItem, Error, HabitConfigPayload>({
    mutationFn: (payload) => repository.createHabit(payload),
    onSuccess: (created) => {
      queryClient.setQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
        (prev) => (prev === undefined ? [created] : [created, ...prev]),
      );
      queryClient.setQueryData<HabitItem | null>(
        habitKeys.detail(created.id),
        created,
      );
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}

export interface UpdateHabitInput {
  readonly habitId: string;
  readonly payload: HabitConfigPayload;
}

export function useUpdateHabitMutation(repository: HabitRepository) {
  const queryClient = useQueryClient();

  return useMutation<HabitItem, Error, UpdateHabitInput>({
    mutationFn: ({ habitId, payload }) =>
      repository.updateHabit(habitId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<readonly HabitItem[]>(
        habitKeys.lists(),
        (prev) =>
          prev === undefined
            ? undefined
            : prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      queryClient.setQueryData<HabitItem | null>(
        habitKeys.detail(updated.id),
        updated,
      );
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}

export function useResetHabitsMutation(repository: HabitRepository) {
  const queryClient = useQueryClient();

  return useMutation<readonly HabitItem[], Error, void>({
    mutationFn: () => repository.resetHabits(),
    onSuccess: (restored) => {
      queryClient.setQueryData<readonly HabitItem[]>(habitKeys.lists(), restored);
      void queryClient.invalidateQueries({ queryKey: habitKeys.all });
    },
  });
}
