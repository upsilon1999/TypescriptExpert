// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { HabitCard } from "./components/HabitCard";
import { computeDashboardSummary, INITIAL_HABITS } from "./data/mock-habits";
import type { HabitItem } from "./types/habit";

describe("P2 习惯追踪面板 — L12 静态渲染与边界防线回归", () => {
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

  it("App 应基于默认快照渲染看板标题、统计指标与全部 5 张习惯卡片", () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain("HabitFlow 习惯追踪面板");
    expect(html).toContain("50%");
    expect(html).toContain("14 天");
    expect(html).toContain("晨跑 30 分钟");
    expect(html).toContain("TypeScript 实战精读 45 分钟");
    expect(html).toContain("英文官方文档精读 1 篇");
  });

  it("App 在传入空习惯数组时应渲染友好的空状态提示而非崩溃", () => {
    const html = renderToStaticMarkup(<App habits={[]} />);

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

    const html = renderToStaticMarkup(<App habits={untrustedHabits} />);

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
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

  it("HabitCard 在暂停状态且连胜为 0 时，即使 completedToday 为 true 也应优先按灰色暂停态展示", () => {
    const pausedConflictHabit: HabitItem = {
      id: "h-paused-conflict",
      title: "暂停优先级测试",
      description: "验证暂停状态优先于今日完成标记",
      category: "mindfulness",
      status: "paused",
      completedToday: true,
      streakDays: 0,
      targetDaysPerWeek: 5,
      completedDaysThisWeek: 2,
    };

    const html = renderToStaticMarkup(<HabitCard habit={pausedConflictHabit} />);

    expect(html).toContain("暂未开启连续记录");
    expect(html).toContain('<span class="text-slate-400">暂停追踪</span>');
    expect(html).not.toContain("今日已打卡");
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

    const html = renderToStaticMarkup(<App habits={allCompletedHabits} />);

    expect(html).toContain("今日活跃目标已全数达成（2/2）");
    expect(html).toContain("100%");
  });
});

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

function setControlledInputValue(input: HTMLInputElement, nextValue: string): void {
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

describe("P2 习惯追踪面板 — L13 实时打卡与多维筛选交互测试", () => {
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

  it("点击进行中习惯的“今日打卡”按钮应实时联动顶部进度、完成率（50% -> 75%）与按钮状态", () => {
    // Arrange
    act(() => {
      root.render(<App />);
    });
    const deepWorkCheckInBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="toggle-check-in"]',
    );
    expect(deepWorkCheckInBtn.textContent).toBe("今日打卡");
    expect(container.textContent).toContain("50%");

    // Act：点击打卡
    act(() => {
      deepWorkCheckInBtn.click();
    });

    // Assert
    expect(deepWorkCheckInBtn.textContent).toBe("撤销今日打卡");
    expect(container.textContent).toContain("75%");
    expect(container.textContent).toContain("今日进度：3 / 4 项活跃习惯已完成");
    expect(container.textContent).toContain("已连续坚持 7 天");
  });

  it("暂停活跃习惯应立刻调整活跃分母并禁用打卡按钮，恢复后重新纳入统计", () => {
    // Arrange
    act(() => {
      root.render(<App />);
    });
    const runPauseBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-morning-run"] [data-action="toggle-pause"]',
    );
    const runCheckInBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-morning-run"] [data-action="toggle-check-in"]',
    );

    // Act 1：暂停已完成习惯“晨跑 30 分钟”（活跃数 4->3，已完成 2->1 => 33%）
    act(() => {
      runPauseBtn.click();
    });

    // Assert 1
    expect(runCheckInBtn.disabled).toBe(true);
    expect(runCheckInBtn.textContent).toBe("暂停中不可打卡");
    expect(container.textContent).toContain("33%");
    expect(container.textContent).toContain("今日进度：1 / 3 项活跃习惯已完成");

    // Act 2：点击“恢复追踪”
    act(() => {
      runPauseBtn.click();
    });

    // Assert 2：完整恢复为已打卡状态与 50%
    expect(runCheckInBtn.disabled).toBe(false);
    expect(runCheckInBtn.textContent).toBe("撤销今日打卡");
    expect(container.textContent).toContain("50%");
  });

  it("按分类筛选 + 关键词搜索应精确过滤卡片，无匹配时展示空筛选提示且支持一键重置", () => {
    // Arrange
    act(() => {
      root.render(<App />);
    });
    const learningBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-filter-category="learning"]',
    );
    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );

    // Act 1：点击“技术精进”分类（匹配 2 项）
    act(() => {
      learningBtn.click();
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(2);
    expect(container.textContent).toContain("当前显示 2 / 5 项");

    // Act 2：输入不匹配的关键词，触发空筛选兜底画面
    act(() => {
      setControlledInputValue(searchInput, "不存在的习惯关键词");
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(0);
    expect(container.textContent).toContain("没有符合当前筛选条件的习惯");

    // Act 3：点击空状态区的“重置全部筛选”按钮，恢复全部 5 张卡片
    const emptyResetBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-action="empty-reset-filters"]',
    );
    act(() => {
      emptyResetBtn.click();
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);
    expect(searchInput.value).toBe("");
  });
});
