// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "../api/habit-repository";
import { INITIAL_HABITS } from "../data/mock-habits";
import {
  createAppQueryClient,
  habitKeys,
  useHabitDetailQuery,
  useHabitsQuery,
  useToggleCheckInMutation,
} from "./habit-queries";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

describe("TanStack Query Hooks 缓存共享与乐观回滚测试（L17）", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("两个同时挂载的组件订阅同一 useHabitsQuery 时，应自动去重只调用 1 次 listHabits", async () => {
    const baseRepo = createLocalHabitRepository({
      initialHabits: INITIAL_HABITS,
      storageKey: null,
      delayMs: 10,
    });
    const listSpy = vi.fn(() => baseRepo.listHabits());
    const repo: HabitRepository = { ...baseRepo, listHabits: listSpy };
    const queryClient = createAppQueryClient(false);

    function ReaderA(): ReactElement {
      const { data } = useHabitsQuery(repo);
      return <span data-a>{data?.length ?? 0}</span>;
    }
    function ReaderB(): ReactElement {
      const { data } = useHabitsQuery(repo);
      return <span data-b>{data?.length ?? 0}</span>;
    }

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <ReaderA />
          <ReaderB />
        </QueryClientProvider>,
      );
    });

    await act(async () => {
      await sleep(30);
    });

    expect(container.querySelector("[data-a]")?.textContent).toBe("5");
    expect(container.querySelector("[data-b]")?.textContent).toBe("5");
    expect(listSpy).toHaveBeenCalledTimes(1);
    queryClient.clear();
  });

  it("useToggleCheckInMutation 应在接口在途时 0ms 乐观更新，接口抛 500 失败后自动回滚回旧快照", async () => {
    const baseRepo = createLocalHabitRepository({
      initialHabits: INITIAL_HABITS,
      storageKey: null,
      delayMs: 0,
    });
    const failingRepo: HabitRepository = {
      ...baseRepo,
      async toggleCheckIn() {
        await sleep(25);
        throw new Error("500 服务端保存失败");
      },
    };
    const queryClient = createAppQueryClient(false);

    function OptimisticHarness(): ReactElement {
      const habitsQuery = useHabitsQuery(failingRepo);
      const mutation = useToggleCheckInMutation(failingRepo);
      const target = habitsQuery.data?.find(
        (item) => item.id === "habit-deep-work",
      );

      if (target === undefined) {
        return <p data-state>loading</p>;
      }
      return (
        <div>
          <p data-state>
            {target.completedToday ? "done" : "todo"}:{target.streakDays}
          </p>
          <button
            type="button"
            data-btn
            onClick={() => mutation.mutate(target.id)}
          >
            打卡
          </button>
          {mutation.isError && <p role="alert">{mutation.error.message}</p>}
        </div>
      );
    }

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <OptimisticHarness />
        </QueryClientProvider>,
      );
    });

    await act(async () => {
      await sleep(15);
    });
    expect(container.querySelector("[data-state]")?.textContent).toBe("todo:6");

    // 点击后 5ms（接口仍在 25ms 延迟途中），UI 应已 0ms 乐观切为 done:7
    await act(async () => {
      container.querySelector<HTMLButtonElement>("[data-btn]")?.click();
      await sleep(5);
    });
    expect(container.querySelector("[data-state]")?.textContent).toBe("done:7");

    // 等待 45ms 后端抛错后，onError 应自动回滚为 todo:6 并展示错误提示，且未访问过的详情缓存不残留脏数据
    await act(async () => {
      await sleep(45);
    });
    expect(container.querySelector("[data-state]")?.textContent).toBe("todo:6");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "500 服务端保存失败",
    );
    expect(
      queryClient.getQueryData(habitKeys.detail("habit-deep-work")),
    ).toBeUndefined();
    queryClient.clear();
  });

  it("useHabitDetailQuery 继承已过期列表缓存的 initialDataUpdatedAt 时，应先秒显旧数据同时在后台静默拉取最新详情", async () => {
    const baseRepo = createLocalHabitRepository({
      initialHabits: INITIAL_HABITS,
      storageKey: null,
      delayMs: 0,
    });
    const firstHabit = INITIAL_HABITS[0];
    if (firstHabit === undefined) {
      throw new Error("INITIAL_HABITS 不应为空");
    }
    const refreshedItem = {
      ...firstHabit,
      title: "晨跑 30 分钟（后台已刷新）",
    };
    const getDetailSpy = vi.fn(async () => {
      await sleep(10);
      return refreshedItem;
    });
    const repo: HabitRepository = { ...baseRepo, getHabitById: getDetailSpy };
    const queryClient = createAppQueryClient(false);

    // 模拟列表缓存是在 60 秒前拉取的（已超过 30 秒 staleTime）
    queryClient.setQueryData(habitKeys.lists(), INITIAL_HABITS, {
      updatedAt: Date.now() - 60_000,
    });

    function DetailReader(): ReactElement {
      const detail = useHabitDetailQuery(repo, "habit-morning-run");
      return <p data-title>{detail.data?.title ?? "empty"}</p>;
    }

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <DetailReader />
        </QueryClientProvider>,
      );
    });

    // 首帧瞬间用列表缓存秒显，不闪 Loading
    expect(container.querySelector("[data-title]")?.textContent).toBe(
      "晨跑 30 分钟",
    );

    // 因 initialDataUpdatedAt 真实继承了 60 秒前的时间戳，后台自动触发一次最新拉取并更新界面
    await act(async () => {
      await sleep(35);
    });
    expect(getDetailSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-title]")?.textContent).toBe(
      "晨跑 30 分钟（后台已刷新）",
    );
    queryClient.clear();
  });
});
