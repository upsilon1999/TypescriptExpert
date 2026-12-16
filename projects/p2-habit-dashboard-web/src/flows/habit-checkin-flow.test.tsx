// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "../api/habit-repository";
import { App } from "../App";
import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitItem } from "../types/habit";

function createDeferred<T>(): {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
} {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

function getHabitCardByHeading(title: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const article = heading.closest("article");
  if (article === null) {
    throw new Error(`未找到标题为「${title}」对应的习惯卡片 <article>`);
  }
  return article;
}

describe("P2 习惯追踪面板 — L18 面向用户行为的 Testing Library 核心流程测试", () => {
  it("用户完成今日打卡与撤销，以及暂停与恢复追踪时，卡片按钮态与统计进度应实时联动", async () => {
    const user = userEvent.setup();
    render(<App storageKey={null} initialEntries={["/"]} />);

    await screen.findByRole("heading", { name: "番茄钟深度专注 2 组" });

    // 1. 通过卡片语义边界定位“今日打卡”按钮并点击，完成率 50% -> 75%
    const deepWorkCard = getHabitCardByHeading("番茄钟深度专注 2 组");
    await user.click(within(deepWorkCard).getByRole("button", { name: "今日打卡" }));

    expect(
      await within(deepWorkCard).findByRole("button", { name: "撤销今日打卡" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("75%")).toBeInTheDocument();

    // 2. 点击撤销打卡，回到 50%
    await user.click(
      within(deepWorkCard).getByRole("button", { name: "撤销今日打卡" }),
    );
    expect(
      await within(deepWorkCard).findByRole("button", { name: "今日打卡" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("50%")).toBeInTheDocument();

    // 3. 暂停习惯后打卡按钮变为禁用，恢复后重新启用
    await user.click(within(deepWorkCard).getByRole("button", { name: "暂停" }));
    expect(
      await within(deepWorkCard).findByRole("button", { name: "暂停中不可打卡" }),
    ).toBeDisabled();

    await user.click(
      within(deepWorkCard).getByRole("button", { name: "恢复追踪" }),
    );
    expect(
      await within(deepWorkCard).findByRole("button", { name: "今日打卡" }),
    ).toBeEnabled();
  });

  it("用户打开新建表单时应先拦截空提交，填写合法内容提交后新习惯立刻出现在列表中", async () => {
    const user = userEvent.setup();
    render(<App storageKey={null} initialEntries={["/"]} />);

    await screen.findByRole("heading", { name: "我的习惯清单" });
    await user.click(screen.getByRole("button", { name: "+ 新建习惯" }));

    const dialog = screen.getByRole("dialog", { name: "新建习惯" });

    // 空标题直接点“创建习惯”，应弹出无障碍告警且弹窗不关闭
    await user.click(within(dialog).getByRole("button", { name: "创建习惯" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "习惯名称至少 2 个字",
    );

    // 按 <label> 语义填写名称与说明并提交
    await user.type(within(dialog).getByLabelText(/习惯名称/), "晚间复盘 15 分钟");
    await user.type(
      within(dialog).getByLabelText(/习惯说明/),
      "每天睡前整理 3 条收获与明日优先级",
    );
    await user.click(within(dialog).getByRole("button", { name: "创建习惯" }));

    expect(
      await screen.findByRole("heading", { name: "晚间复盘 15 分钟" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("用户点击导航进入 /insights 数据图表页，可查看 SVG 图表并按分类高亮过滤", async () => {
    const user = userEvent.setup();
    render(<App storageKey={null} initialEntries={["/"]} />);

    await screen.findByRole("heading", { name: "我的习惯清单" });
    await user.click(screen.getByRole("link", { name: "数据洞察" }));

    // 懒加载路由解析并渲染图表页
    expect(
      await screen.findByRole("heading", { name: "数据洞察与分类分布" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "各分类今日活跃完成率柱状图" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "习惯连续坚持天数排行榜" }),
    ).toBeInTheDocument();

    // 点击“技术精进 100%”高亮筛选，分类统计列表仅保留“技术精进”
    const learningFilterBtn = screen.getByRole("button", {
      name: "技术精进 100%",
    });
    await user.click(learningFilterBtn);
    expect(learningFilterBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("技术精进（2 项）")).toBeInTheDocument();
    expect(screen.queryByText("健康体能（1 项）")).not.toBeInTheDocument();

    // 点“全部分类”恢复全部展示
    await user.click(screen.getByRole("button", { name: "全部分类" }));
    expect(screen.getByText("健康体能（1 项）")).toBeInTheDocument();
  });

  it("打卡接口模拟 500 故障时应自动回滚并呈现错误横幅，点击“我知道了”可手动关闭横幅", async () => {
    const user = userEvent.setup();
    const baseRepo = createLocalHabitRepository({
      initialHabits: INITIAL_HABITS,
      storageKey: null,
    });
    const failingRepo: HabitRepository = {
      ...baseRepo,
      async toggleCheckIn() {
        throw new Error("500 模拟写库失败");
      },
    };

    render(<App repository={failingRepo} initialEntries={["/"]} />);
    await screen.findByRole("heading", { name: "番茄钟深度专注 2 组" });

    const deepWorkCard = getHabitCardByHeading("番茄钟深度专注 2 组");
    await user.click(within(deepWorkCard).getByRole("button", { name: "今日打卡" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("500 模拟写库失败");
    expect(screen.getByText("50%")).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "我知道了" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("深链直达 /habits/:habitId 与 /insights 异步加载中时，应分别呈现带明确数据属性的加载状态提示", async () => {
    const baseRepo = createLocalHabitRepository({
      initialHabits: INITIAL_HABITS,
      storageKey: null,
    });
    const detailDeferred = createDeferred<HabitItem | null>();
    const listDeferred = createDeferred<readonly HabitItem[]>();

    const pendingRepo: HabitRepository = {
      ...baseRepo,
      listHabits: () => listDeferred.promise,
      getHabitById: () => detailDeferred.promise,
    };

    const { unmount } = render(
      <App
        repository={pendingRepo}
        initialEntries={["/habits/habit-deep-work"]}
      />,
    );

    const detailStatus = await screen.findByRole("status");
    expect(detailStatus).toHaveAttribute("data-loading-state", "detail");
    expect(detailStatus).toHaveTextContent("正在加载习惯详情...");
    unmount();

    render(<App repository={pendingRepo} initialEntries={["/insights"]} />);
    const insightsStatus = await screen.findByText("正在同步习惯洞察数据...");
    expect(insightsStatus.closest('[role="status"]')).toHaveAttribute(
      "data-loading-state",
      "insights",
    );

    // 清理挂起 Promise 防止泄漏
    listDeferred.resolve(INITIAL_HABITS);
    detailDeferred.resolve(INITIAL_HABITS[0] ?? null);
  });
});
