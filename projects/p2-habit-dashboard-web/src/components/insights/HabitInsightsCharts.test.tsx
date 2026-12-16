// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { INITIAL_HABITS } from "../../data/mock-habits";
import type { HabitItem } from "../../types/habit";
import {
  computeCategoryChartData,
  computeStreakLeaderboard,
  HabitInsightsCharts,
} from "./HabitInsightsCharts";

describe("P2 习惯洞察 SVG 图表与交互测试（L18）", () => {
  it("computeCategoryChartData 与 computeStreakLeaderboard 应准确计算比例且对全 0 天防除零", () => {
    const categories = computeCategoryChartData(INITIAL_HABITS);
    expect(categories.find((c) => c.category === "health")?.ratePercent).toBe(
      100,
    );
    expect(categories.find((c) => c.category === "focus")?.ratePercent).toBe(0);

    const zeroStreakHabits: readonly HabitItem[] = [
      {
        id: "h-zero-streak",
        title: "刚起步的新习惯",
        description: "验证 0 天不除零",
        category: "learning",
        status: "active",
        completedToday: false,
        streakDays: 0,
        targetDaysPerWeek: 5,
        completedDaysThisWeek: 0,
      },
    ];
    const leaderboard = computeStreakLeaderboard(zeroStreakHabits);
    expect(leaderboard[0]?.barWidthPercent).toBe(0);
  });

  it("应渲染两张无障碍 SVG 图表，并在点击分类按钮时触发高亮筛选回调", async () => {
    const user = userEvent.setup();
    const onSelectCategory = vi.fn();

    render(
      <HabitInsightsCharts
        habits={INITIAL_HABITS}
        selectedCategory="all"
        onSelectCategory={onSelectCategory}
      />,
    );

    expect(
      screen.getByRole("img", { name: "各分类今日活跃完成率柱状图" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "习惯连续坚持天数排行榜" }),
    ).toBeInTheDocument();

    const learningBtn = screen.getByRole("button", { name: "技术精进 100%" });
    expect(learningBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(learningBtn);
    expect(onSelectCategory).toHaveBeenCalledWith("learning");
  });

  it("空习惯列表时排行榜应展示友好空状态文案而非渲染异常", () => {
    render(
      <HabitInsightsCharts
        habits={[]}
        selectedCategory="all"
        onSelectCategory={vi.fn()}
      />,
    );

    expect(screen.getByText("暂无可展示的习惯连胜记录")).toBeInTheDocument();
  });
});
