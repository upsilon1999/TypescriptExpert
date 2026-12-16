// @vitest-environment jsdom
import { waitFor } from "@testing-library/react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createLocalHabitRepository,
  type HabitRepository,
} from "./api/habit-repository";
import { App } from "./App";
import { HabitCard } from "./components/HabitCard";
import { computeDashboardSummary, INITIAL_HABITS } from "./data/mock-habits";
import { HABIT_BOARD_STORAGE_KEY } from "./state/habit-storage-guard";
import type { HabitItem } from "./types/habit";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function flushAsync(ms = 20): Promise<void> {
  await act(async () => {
    await sleep(ms);
  });
}

function getRequiredElement<T extends Element>(
  parent: ParentNode,
  selector: string,
): T {
  const element = parent.querySelector<T>(selector);
  if (element === null) {
    throw new Error(`未找到预期 DOM 元素：${selector}`);
  }
  return element;
}

function setControlledInputValue(
  input: HTMLInputElement,
  nextValue: string,
): void {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  if (valueSetter === undefined) {
    throw new Error("无法获取 HTMLInputElement.prototype.value setter");
  }
  valueSetter.call(input, nextValue);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickRouterLink(element: HTMLElement): void {
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
  );
}

describe("P2 习惯追踪面板 — L12 静态渲染与边界防线回归", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("computeDashboardSummary 应准确计算默认快照的活跃完成率与最长连胜", () => {
    const summary = computeDashboardSummary(INITIAL_HABITS);

    expect(summary).toEqual({
      totalHabits: 5,
      activeHabits: 4,
      completedTodayCount: 2,
      completionRatePercent: 50,
      longestStreakDays: 14,
    });
  });

  it("computeDashboardSummary 在空列表或全部暂停时应安全返回 0% 而非 NaN", () => {
    const pausedOnly: readonly HabitItem[] = [
      {
        id: "h-paused",
        title: "暂停中的测试习惯",
        description: "验证除数为零边界",
        category: "focus",
        status: "paused",
        completedToday: false,
        streakDays: 3,
        targetDaysPerWeek: 5,
        completedDaysThisWeek: 0,
      },
    ];

    expect(computeDashboardSummary([])).toEqual({
      totalHabits: 0,
      activeHabits: 0,
      completedTodayCount: 0,
      completionRatePercent: 0,
      longestStreakDays: 0,
    });
    expect(computeDashboardSummary(pausedOnly)).toEqual({
      totalHabits: 1,
      activeHabits: 0,
      completedTodayCount: 0,
      completionRatePercent: 0,
      longestStreakDays: 3,
    });
  });

  it("App 传入静态快照时应渲染看板标题、统计指标与全部 5 张习惯卡片", () => {
    const html = renderToStaticMarkup(
      <App habits={INITIAL_HABITS} initialEntries={["/"]} />,
    );

    expect(html).toContain("HabitFlow 习惯追踪面板");
    expect(html).toContain("50%");
    expect(html).toContain("14 天");
    expect(html).toContain("晨跑 30 分钟");
    expect(html).toContain("TypeScript 实战精读 45 分钟");
    expect(html).toContain("英文官方文档精读 1 篇");
  });

  it("App 在传入空习惯数组时应渲染友好的空状态提示而非崩溃", () => {
    const html = renderToStaticMarkup(
      <App habits={[]} initialEntries={["/"]} />,
    );

    expect(html).toContain("当前还没有追踪任何习惯");
    expect(html).toContain("0%");
  });

  it("App 渲染不可信习惯标题时应由 React 自动执行 HTML 转义防止 XSS 注入", () => {
    const untrustedHabits: readonly HabitItem[] = [
      {
        id: "h-xss",
        title: '<script>alert("xss")</script>',
        description: "测试自动转义",
        category: "learning",
        status: "active",
        completedToday: false,
        streakDays: 1,
        targetDaysPerWeek: 3,
        completedDaysThisWeek: 1,
      },
    ];

    const html = renderToStaticMarkup(
      <App habits={untrustedHabits} initialEntries={["/"]} />,
    );

    expect(html).not.toContain("<script>");
    expect(html).toContain(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
    );
  });

  it("HabitCard 应正确处理每周目标为 0、超额打卡封顶 100% 与负数兜底 0% 三种进度边界", () => {
    const zeroTarget: HabitItem = {
      id: "h-zero",
      title: "零目标测试",
      description: "验证除零保护",
      category: "focus",
      status: "active",
      completedToday: false,
      streakDays: 0,
      targetDaysPerWeek: 0,
      completedDaysThisWeek: 2,
    };
    const overTarget: HabitItem = {
      ...zeroTarget,
      id: "h-over",
      title: "超额打卡测试",
      targetDaysPerWeek: 5,
      completedDaysThisWeek: 7,
    };
    const negativeDone: HabitItem = {
      ...zeroTarget,
      id: "h-neg",
      title: "负数兜底测试",
      targetDaysPerWeek: 5,
      completedDaysThisWeek: -2,
    };

    const zeroHtml = renderToStaticMarkup(<HabitCard habit={zeroTarget} />);
    const overHtml = renderToStaticMarkup(<HabitCard habit={overTarget} />);
    const negHtml = renderToStaticMarkup(<HabitCard habit={negativeDone} />);

    expect(zeroHtml).toContain('aria-valuenow="0"');
    expect(zeroHtml).toContain("width:0%");
    expect(overHtml).toContain('aria-valuenow="100"');
    expect(overHtml).toContain("width:100%");
    expect(negHtml).toContain('aria-valuenow="0"');
    expect(negHtml).toContain("width:0%");
  });

  it("App 在全部活跃习惯均已完成时，DashboardHeader 应展示全数达成文案与 100% 完成率", () => {
    const allCompletedHabits: readonly HabitItem[] = [
      {
        id: "h-done-1",
        title: "晨跑 30 分钟",
        description: "已完成项 1",
        category: "health",
        status: "completed",
        completedToday: true,
        streakDays: 10,
        targetDaysPerWeek: 5,
        completedDaysThisWeek: 5,
      },
      {
        id: "h-done-2",
        title: "深度学习 45 分钟",
        description: "已完成项 2",
        category: "learning",
        status: "completed",
        completedToday: true,
        streakDays: 8,
        targetDaysPerWeek: 5,
        completedDaysThisWeek: 5,
      },
    ];

    const html = renderToStaticMarkup(
      <App habits={allCompletedHabits} initialEntries={["/"]} />,
    );

    expect(html).toContain("今日活跃目标已全数达成（2/2）");
    expect(html).toContain("100%");
  });
});

describe("P2 习惯追踪面板 — L13~L16 交互、持久化、双视图与复杂表单回归测试", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
  });

  it("点击打卡、暂停恢复、筛选与快捷键应正常工作并持久化至 localStorage", async () => {
    act(() => {
      root.render(<App initialEntries={["/"]} />);
    });
    await flushAsync();

    // 1. 乐观打卡 50% -> 75%，暂停/恢复联动活跃分母
    const deepWorkCheckInBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="toggle-check-in"]',
    );
    await act(async () => {
      deepWorkCheckInBtn.click();
      await sleep(15);
    });
    expect(container.textContent).toContain("75%");
    expect(window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY)).not.toBeNull();

    const runPauseBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-morning-run"] [data-action="toggle-pause"]',
    );
    await act(async () => {
      runPauseBtn.click();
      await sleep(15);
    });
    expect(container.textContent).toContain("67%");
    await act(async () => {
      runPauseBtn.click();
      await sleep(15);
    });
    expect(container.textContent).toContain("75%");

    // 2. 切换表格视图与紧凑密度
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-view-mode="table"]',
      ).click();
    });
    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelectorAll("tbody tr").length).toBe(5);

    const densitySelect = getRequiredElement<HTMLSelectElement>(
      container,
      "#dashboard-density-select",
    );
    act(() => {
      densitySelect.value = "compact";
      densitySelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(
      getRequiredElement<HTMLDivElement>(
        container,
        "[data-layout-density]",
      ).getAttribute("data-layout-density"),
    ).toBe("compact");

    // 3. 切回卡片视图并用 "/" 聚焦搜索 + Escape 重置
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-view-mode="cards"]',
      ).click();
    });
    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(document.activeElement).toBe(searchInput);

    act(() => {
      setControlledInputValue(searchInput, "晨跑");
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);

    act(() => {
      searchInput.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);

    // 4. 点击“恢复默认数据”清除本地存档并还原 50%
    await act(async () => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-action="reset-storage"]',
      ).click();
      await sleep(15);
    });
    expect(container.textContent).toContain("50%");
    expect(window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY)).toBeNull();
  });

  it("通过复杂表单新建与编辑习惯应持久化并刷新缓存列表", async () => {
    act(() => {
      root.render(<App initialEntries={["/"]} />);
    });
    await flushAsync();

    // 1. 新建习惯
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-action="open-create-habit"]',
      ).click();
    });
    const form = getRequiredElement<HTMLFormElement>(
      container,
      '[data-habit-form="true"]',
    );
    const titleInput = getRequiredElement<HTMLInputElement>(
      form,
      'input[name="title"]',
    );

    await act(async () => {
      setControlledInputValue(titleInput, "每周精读 1 篇源码");
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await sleep(20);
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(6);
    expect(container.textContent).toContain("每周精读 1 篇源码");

    // 2. 编辑已有习惯并保留 14 天连胜
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-habit-id="habit-morning-run"] [data-action="edit-habit"]',
      ).click();
    });
    const editForm = getRequiredElement<HTMLFormElement>(
      container,
      '[data-habit-form="true"]',
    );
    const editTitle = getRequiredElement<HTMLInputElement>(
      editForm,
      'input[name="title"]',
    );
    await act(async () => {
      setControlledInputValue(editTitle, "晨跑 45 分钟（备赛）");
      editForm.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      await sleep(20);
    });
    expect(container.textContent).toContain("晨跑 45 分钟（备赛）");
    expect(container.textContent).toContain("已连续坚持 14 天");
  });

  it("损坏 localStorage 时应显示温和告警横幅并降级渲染默认 5 条习惯", async () => {
    window.localStorage.setItem(
      HABIT_BOARD_STORAGE_KEY,
      '{"habits":"corrupted"}',
    );
    act(() => {
      root.render(<App initialEntries={["/"]} />);
    });
    await flushAsync();

    const banner = getRequiredElement<HTMLDivElement>(
      container,
      '[data-storage-error="true"]',
    );
    expect(banner.textContent).toContain("检测到本地存档结构不兼容或已损坏");
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);
  });
});

describe("P2 习惯追踪面板 — L17 嵌套路由架构、异步缓存与乐观回滚集成测试", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.localStorage.clear();
  });

  it("应支持 / 看板 -> /habits/:habitId 详情页打卡联动 -> /insights 共享缓存 -> 返回看板完整多页流转", async () => {
    let listRequestCount = 0;
    const baseRepo = createLocalHabitRepository({ storageKey: null });
    const countingRepo: HabitRepository = {
      ...baseRepo,
      async listHabits() {
        listRequestCount += 1;
        return baseRepo.listHabits();
      },
    };

    act(() => {
      root.render(<App repository={countingRepo} initialEntries={["/"]} />);
    });
    await flushAsync();
    expect(listRequestCount).toBe(1);

    // 1. 点击“详情”进入动态路由 /habits/habit-deep-work
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        container,
        '[data-habit-id="habit-deep-work"] [data-action="inspect-habit"]',
      ).click();
    });
    await flushAsync();

    const detailPage = getRequiredElement<HTMLElement>(
      container,
      '[data-page="habit-detail"]',
    );
    expect(detailPage.getAttribute("data-detail-habit-id")).toBe(
      "habit-deep-work",
    );
    expect(detailPage.textContent).toContain("番茄钟深度专注 2 组");

    // 2. 在详情页点击“立即打卡”，顶栏进度条实时从 2/4 变为 3/4
    await act(async () => {
      getRequiredElement<HTMLButtonElement>(
        detailPage,
        '[data-action="detail-toggle-check-in"]',
      ).click();
      await sleep(20);
    });
    expect(
      getRequiredElement<HTMLElement>(container, '[data-header-progress="true"]')
        .textContent,
    ).toContain("3 / 4");

    // 3. 点击顶部 <NavLink> 切换到 /insights 数据洞察页，应直接复用缓存
    const requestsBeforeInsights = listRequestCount;
    act(() => {
      clickRouterLink(
        getRequiredElement<HTMLAnchorElement>(
          container,
          '[data-nav-link="insights"]',
        ),
      );
    });

    const insightsPage = await waitFor(() =>
      getRequiredElement<HTMLElement>(container, '[data-page="insights"]'),
    );
    expect(insightsPage.textContent).toContain("数据洞察与分类分布");
    expect(insightsPage.textContent).toContain("活跃完成率 75%");
    expect(listRequestCount).toBe(requestsBeforeInsights);

    // 4. 点击返回今日看板
    act(() => {
      clickRouterLink(
        getRequiredElement<HTMLAnchorElement>(
          container,
          '[data-action="insights-back-home"]',
        ),
      );
    });
    await flushAsync();
    expect(container.querySelector('[data-page="dashboard"]')).not.toBeNull();
    expect(container.textContent).toContain("75%");
  });

  it("访问不存在的习惯详情路由与未知路径时，应分别呈现友好空态页与 404 兜底页且可返回首页", async () => {
    act(() => {
      root.render(<App initialEntries={["/habits/non-existent-id"]} />);
    });
    await flushAsync();

    expect(
      container.querySelector('[data-page="habit-not-found"]')?.textContent,
    ).toContain("未找到编号为「non-existent-id」的习惯");

    act(() => {
      root.unmount();
    });
    root = createRoot(container);

    act(() => {
      root.render(<App initialEntries={["/some/random/404-path"]} />);
    });
    await flushAsync();

    expect(
      container.querySelector('[data-page="not-found"]')?.textContent,
    ).toContain("404 · Not Found");

    act(() => {
      clickRouterLink(
        getRequiredElement<HTMLAnchorElement>(
          container,
          '[data-action="back-home"]',
        ),
      );
    });
    await flushAsync();
    expect(container.querySelector('[data-page="dashboard"]')).not.toBeNull();
  });

  it("首次拉取失败应呈现错误提示与“重新加载”按钮，点击重试成功后恢复正常看板", async () => {
    let shouldFailFirst = true;
    const baseRepo = createLocalHabitRepository({ storageKey: null });
    const flakyRepo: HabitRepository = {
      ...baseRepo,
      async listHabits() {
        await sleep(10);
        if (shouldFailFirst) {
          shouldFailFirst = false;
          throw new Error("503 模拟网关超时");
        }
        return baseRepo.listHabits();
      },
    };

    act(() => {
      root.render(<App repository={flakyRepo} initialEntries={["/"]} />);
    });

    // 首次挂载展示 Loading 态
    expect(
      container.querySelector('[data-loading-state="dashboard"]'),
    ).not.toBeNull();

    // 异步失败后展示错误重试面板
    await flushAsync(35);
    const errorSection = getRequiredElement<HTMLElement>(
      container,
      '[data-error-state="dashboard"]',
    );
    expect(errorSection.textContent).toContain("503 模拟网关超时");

    // 点击“重新加载”恢复正常看板
    act(() => {
      getRequiredElement<HTMLButtonElement>(
        errorSection,
        '[data-action="retry-load-habits"]',
      ).click();
    });
    await flushAsync(35);
    expect(container.querySelector('[data-page="dashboard"]')).not.toBeNull();
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);
  });

  it("打卡接口模拟 500 失败时，应先 0ms 乐观切到 75%，随后自动回滚回 50% 并弹出同步失败横幅", async () => {
    const baseRepo = createLocalHabitRepository({ storageKey: null });
    const failWriteRepo: HabitRepository = {
      ...baseRepo,
      async toggleCheckIn() {
        await sleep(25);
        throw new Error("500 模拟网络断开");
      },
    };

    act(() => {
      root.render(<App repository={failWriteRepo} initialEntries={["/"]} />);
    });
    await flushAsync();
    expect(container.textContent).toContain("50%");

    const checkInBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="toggle-check-in"]',
    );

    // 点击 5ms 后仍在请求途中：乐观更新生效，界面已立即跳至 75%
    await act(async () => {
      checkInBtn.click();
      await sleep(5);
    });
    expect(container.textContent).toContain("75%");

    // 后端抛 500 后自动回滚回 50% 并展示明确报错横幅
    await flushAsync(50);
    expect(container.textContent).toContain("50%");
    expect(
      getRequiredElement<HTMLElement>(container, '[data-mutation-error="true"]')
        .textContent,
    ).toContain("500 模拟网络断开");
  });
});
