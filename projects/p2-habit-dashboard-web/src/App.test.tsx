import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "./App";
import { HabitCard } from "./components/HabitCard";
import { computeDashboardSummary, INITIAL_HABITS } from "./data/mock-habits";
import type { HabitItem } from "./types/habit";

describe("P2 习惯追踪面板 — L12 静态看板 UI = f(state) 验证", () => {
  it("computeDashboardSummary 应准确计算默认快照的活跃完成率与最长连胜", () => {
    // Arrange & Act
    const summary = computeDashboardSummary(INITIAL_HABITS);

    // Assert（5 项总数，其中 1 项 paused，4 项活跃里 2 项已完成 => 50%，最长连胜 14 天）
    expect(summary).toEqual({
      totalHabits: 5,
      activeHabits: 4,
      completedTodayCount: 2,
      completionRatePercent: 50,
      longestStreakDays: 14,
    });
  });

  it("computeDashboardSummary 在空列表或全部暂停时应安全返回 0% 而非 NaN", () => {
    // Arrange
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

    // Act & Assert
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
    // Act
    const html = renderToStaticMarkup(<App />);

    // Assert
    expect(html).toContain("HabitFlow 习惯追踪面板");
    expect(html).toContain("50%");
    expect(html).toContain("14 天");
    expect(html).toContain("晨跑 30 分钟");
    expect(html).toContain("TypeScript 实战精读 45 分钟");
    expect(html).toContain("英文官方文档精读 1 篇");
  });

  it("App 在传入空习惯数组时应渲染友好的空状态提示而非崩溃", () => {
    // Act
    const html = renderToStaticMarkup(<App habits={[]} />);

    // Assert
    expect(html).toContain("当前还没有追踪任何习惯");
    expect(html).toContain("0%");
  });

  it("App 渲染不可信习惯标题时应由 React 自动执行 HTML 转义防止 XSS 注入", () => {
    // Arrange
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

    // Act
    const html = renderToStaticMarkup(<App habits={untrustedHabits} />);

    // Assert
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });

  it("HabitCard 应正确处理每周目标为 0、超额打卡封顶 100% 与负数兜底 0% 三种进度边界", () => {
    // Arrange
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

    // Act
    const zeroHtml = renderToStaticMarkup(<HabitCard habit={zeroTarget} />);
    const overHtml = renderToStaticMarkup(<HabitCard habit={overTarget} />);
    const negHtml = renderToStaticMarkup(<HabitCard habit={negativeDone} />);

    // Assert
    expect(zeroHtml).toContain('aria-valuenow="0"');
    expect(zeroHtml).toContain("width:0%");
    expect(overHtml).toContain('aria-valuenow="100"');
    expect(overHtml).toContain("width:100%");
    expect(negHtml).toContain('aria-valuenow="0"');
    expect(negHtml).toContain("width:0%");
  });

  it("HabitCard 在暂停状态且连胜为 0 时，即使 completedToday 为 true 也应优先按灰色暂停态展示", () => {
    // Arrange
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

    // Act
    const html = renderToStaticMarkup(<HabitCard habit={pausedConflictHabit} />);

    // Assert
    expect(html).toContain("暂未开启连续记录");
    expect(html).toContain('<span class="text-slate-400">暂停追踪</span>');
    expect(html).not.toContain("今日已打卡");
  });

  it("App 在全部活跃习惯均已完成时，DashboardHeader 应展示全数达成文案与 100% 完成率", () => {
    // Arrange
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

    // Act
    const html = renderToStaticMarkup(<App habits={allCompletedHabits} />);

    // Assert
    expect(html).toContain("今日活跃目标已全数达成（2/2）");
    expect(html).toContain("100%");
  });
});
