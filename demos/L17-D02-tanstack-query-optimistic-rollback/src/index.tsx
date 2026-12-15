import { JSDOM } from "jsdom";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";

const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/" });
Reflect.set(globalThis, "window", dom.window);
Reflect.set(globalThis, "document", dom.window.document);
Reflect.set(globalThis, "HTMLElement", dom.window.HTMLElement);
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } =
  await import("@tanstack/react-query");

interface HabitSnapshot {
  readonly id: string;
  readonly title: string;
  readonly completedToday: boolean;
  readonly streakDays: number;
}

const habitKeys = { all: ["habits"] as const };
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const nextHabitState = (prev: HabitSnapshot): HabitSnapshot => ({
  ...prev,
  completedToday: !prev.completedToday,
  streakDays: prev.completedToday ? Math.max(0, prev.streakDays - 1) : prev.streakDays + 1,
});

// 确定性本地 Mock 后端（零外网依赖）
let serverHabit: HabitSnapshot = { id: "h-1", title: "晨跑 30 分钟", completedToday: false, streakDays: 4 };
let fetchCount = 0;
let shouldFailNext = false;

async function fetchHabitApi(): Promise<HabitSnapshot> {
  fetchCount += 1;
  await sleep(15);
  return { ...serverHabit };
}

async function toggleHabitApi(): Promise<HabitSnapshot> {
  await sleep(20);
  if (shouldFailNext) {
    shouldFailNext = false;
    throw new Error("500 模拟网络繁忙，保存失败");
  }
  serverHabit = nextHabitState(serverHabit);
  return { ...serverHabit };
}

function HeaderBadge(): ReactElement {
  const { data } = useQuery({ queryKey: habitKeys.all, queryFn: fetchHabitApi, staleTime: 30_000 });
  return <span data-badge>{data === undefined ? "加载中..." : data.completedToday ? "今日已达成" : "待打卡"}</span>;
}
function HabitPanel(): ReactElement {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: habitKeys.all, queryFn: fetchHabitApi, staleTime: 30_000 });

  const mutation = useMutation({
    mutationFn: toggleHabitApi,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: habitKeys.all });
      const previous = queryClient.getQueryData<HabitSnapshot>(habitKeys.all);
      if (previous !== undefined) queryClient.setQueryData(habitKeys.all, nextHabitState(previous));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(habitKeys.all, context.previous);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: habitKeys.all }),
  });

  if (isPending || data === undefined) return <p data-status>首次加载中...</p>;
  return (
    <div>
      <p data-status>{data.title} | 状态: {data.completedToday ? "已完成" : "未完成"} | 连胜: {data.streakDays} 天</p>
      <button type="button" data-toggle onClick={() => mutation.mutate()}>切换打卡</button>
      {mutation.isError && <p role="alert">错误提示: {mutation.error.message}</p>}
    </div>
  );
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const found = dom.window.document.getElementById("root");
if (found === null) throw new Error("未找到 #root 容器");
const rootEl: HTMLElement = found;
const root = createRoot(rootEl);

const readUi = (label: string): void =>
  console.log(
    `[${label}] 徽章=${rootEl.querySelector("[data-badge]")?.textContent ?? ""} | 主面板=${rootEl.querySelector("[data-status]")?.textContent ?? ""} | 报错=${rootEl.querySelector('[role="alert"]')?.textContent ?? "无"} | 后端真实连胜=${serverHabit.streakDays}天`,
  );
const flush = async (ms: number): Promise<void> => act(async () => void (await sleep(ms)));
act(() => root.render(<QueryClientProvider client={queryClient}><HeaderBadge /><HabitPanel /></QueryClientProvider>));

console.log("=== 实验 1：双组件订阅同一 queryKey（请求去重 + 共享缓存） ===");
readUi("挂载瞬间");
await flush(35);
readUi("加载完成");
console.log(`累计发起 fetchHabitApi 次数: ${fetchCount}（2 个组件共享 1 次请求）`);

console.log("\n=== 实验 2：乐观更新成功路径（0ms 秒变 → 后端确认校准） ===");
await act(async () => { rootEl.querySelector<HTMLButtonElement>("[data-toggle]")?.click(); await sleep(5); });
readUi("点击后 5ms（接口仍在途）");
await flush(50);
readUi("后端确认并校准后");

console.log("\n=== 实验 3：接口模拟 500 失败（0ms 先乐观变 → onError 自动回滚） ===");
shouldFailNext = true;
await act(async () => { rootEl.querySelector<HTMLButtonElement>("[data-toggle]")?.click(); await sleep(5); });
readUi("点击后 5ms（乐观预览）");
await flush(50);
readUi("后端抛 500 回滚后");

queryClient.clear();
act(() => root.unmount());
dom.window.close();
