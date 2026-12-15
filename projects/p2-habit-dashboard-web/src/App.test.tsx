// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { HabitCard } from "./components/HabitCard";
import { computeDashboardSummary, INITIAL_HABITS } from "./data/mock-habits";
import { HABIT_BOARD_STORAGE_KEY } from "./state/habit-storage-guard";
import type { HabitItem } from "./types/habit";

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

describe("P2 习惯追踪面板 — L14 本地存储持久化与键盘快捷键集成测试", () => {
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

  it("打卡进度应自动持久化至 localStorage，模拟刷新重新挂载后保持 75%，点击“恢复默认数据”后还原 50%", () => {
    // Arrange & Act 1：首次挂载并打卡“番茄钟深度专注 2 组”（50% -> 75%）
    act(() => {
      root.render(<App />);
    });
    const deepWorkBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="toggle-check-in"]',
    );
    act(() => {
      deepWorkBtn.click();
    });
    expect(container.textContent).toContain("75%");
    expect(window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY)).not.toBeNull();

    // Act 2：卸载并重新挂载（模拟浏览器按 F5 刷新页面）
    act(() => {
      root.unmount();
    });
    root = createRoot(container);
    act(() => {
      root.render(<App />);
    });

    // Assert 2：刷新后依然保持 75% 与“撤销今日打卡”状态
    expect(container.textContent).toContain("75%");
    const restoredBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="toggle-check-in"]',
    );
    expect(restoredBtn.textContent).toBe("撤销今日打卡");

    // Act 3：点击“恢复默认数据”清除存档并回到 50%
    const resetStorageBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-action="reset-storage"]',
    );
    act(() => {
      resetStorageBtn.click();
    });
    expect(container.textContent).toContain("50%");
    expect(window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY)).toBeNull();
  });

  it("当 localStorage 遭到损坏或篡改时，App 应展示温和告警横幅并降级渲染默认 5 张卡片不白屏", () => {
    window.localStorage.setItem(HABIT_BOARD_STORAGE_KEY, '{"habits":"corrupted"}');

    act(() => {
      root.render(<App />);
    });

    const alertBanner = getRequiredElement<HTMLDivElement>(
      container,
      '[data-storage-error="true"]',
    );
    expect(alertBanner.textContent).toContain("检测到本地存档结构不兼容或已损坏");
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);
  });

  it("按 '/' 快捷键应一键聚焦 #habit-search-input，按 Escape 应一键清空激活筛选并退出焦点", () => {
    act(() => {
      root.render(<App />);
    });
    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );

    // Act 1：按 "/" 聚焦搜索框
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

    // Act 2：输入关键词筛选出 1 项，再按 Escape 清空并失焦
    act(() => {
      setControlledInputValue(searchInput, "晨跑");
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);

    act(() => {
      searchInput.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(searchInput.value).toBe("");
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);
    expect(document.activeElement).not.toBe(searchInput);
  });
});

describe("P2 习惯追踪面板 — L15 企业级组件架构（视图切换 / 密度 / 详情弹窗）集成测试", () => {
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

  it("点击“表格视图”应切换至泛型 DataTable<HabitItem>，且表内打卡实时联动顶部完成率（50% -> 75%）", () => {
    act(() => {
      root.render(<App />);
    });

    const tableModeBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-view-mode="table"]',
    );
    act(() => {
      tableModeBtn.click();
    });

    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelectorAll("tbody tr").length).toBe(5);

    const deepWorkTableCheckIn = getRequiredElement<HTMLButtonElement>(
      container,
      'tr[data-row-key="habit-deep-work"] [data-action="toggle-check-in"]',
    );
    act(() => {
      deepWorkTableCheckIn.click();
    });

    expect(container.textContent).toContain("75%");
    expect(deepWorkTableCheckIn.textContent).toBe("撤销打卡");
  });

  it("通过泛型 Select 切换布局密度应同步更新根节点 data-layout-density 状态", () => {
    act(() => {
      root.render(<App />);
    });

    const wrapper = getRequiredElement<HTMLDivElement>(
      container,
      "[data-layout-density]",
    );
    expect(wrapper.getAttribute("data-layout-density")).toBe("comfortable");

    const densitySelect = getRequiredElement<HTMLSelectElement>(
      container,
      "#dashboard-density-select",
    );
    act(() => {
      densitySelect.value = "compact";
      densitySelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(wrapper.getAttribute("data-layout-density")).toBe("compact");
  });

  it("点击“详情”应打开 Modal 并支持弹窗内实时打卡；弹窗打开期间按 Escape 只关弹窗不误清激活筛选", () => {
    act(() => {
      root.render(<App />);
    });

    // 1. 先输入搜索关键词筛出 1 项活跃习惯
    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );
    act(() => {
      setControlledInputValue(searchInput, "番茄钟");
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);

    // 2. 点击卡片上的“详情”打开组合式 Modal
    const inspectBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-deep-work"] [data-action="inspect-habit"]',
    );
    act(() => {
      inspectBtn.click();
    });

    const dialog = getRequiredElement<HTMLDivElement>(
      container,
      '[role="dialog"]',
    );
    expect(dialog.textContent).toContain("番茄钟深度专注 2 组");

    // 3. 在弹窗内点击“立即打卡”，派生弹窗状态与看板完成率同步更新
    const modalCheckInBtn = getRequiredElement<HTMLButtonElement>(
      dialog,
      '[data-action="modal-toggle-check-in"]',
    );
    act(() => {
      modalCheckInBtn.click();
    });
    expect(modalCheckInBtn.textContent).toBe("撤销今日打卡");
    expect(container.textContent).toContain("75%");

    // 4. 弹窗打开期间按 "/" 不应把焦点拉回背景遮罩后的搜索框
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).not.toBe(searchInput);

    // 5. 按下 Escape：应仅关闭 Modal，不得误清空刚才的“番茄钟”筛选条件
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(searchInput.value).toBe("番茄钟");
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);
  });
});

describe("P2 习惯追踪面板 — L16 React Hook Form + Zod 复杂表单集成测试", () => {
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

  it("点击“+ 新建习惯”填写完整配置并提交后，应新增卡片、刷新统计并写入 localStorage", async () => {
    act(() => {
      root.render(<App />);
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(5);

    // 1. 打开新建表单弹窗
    const openCreateBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-action="open-create-habit"]',
    );
    act(() => {
      openCreateBtn.click();
    });
    const form = getRequiredElement<HTMLFormElement>(
      container,
      '[data-habit-form="true"]',
    );
    const titleInput = getRequiredElement<HTMLInputElement>(
      form,
      'input[name="title"]',
    );

    // 2. 弹窗打开期间按 "/" 不应抢走焦点去搜索框
    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).not.toBe(searchInput);

    // 3. 填入合法习惯并提交
    await act(async () => {
      setControlledInputValue(titleInput, "每周精读 1 篇源码");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    // 4. 弹窗关闭、列表新增至 6 项、活跃习惯统计刷新、localStorage 同步落盘
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(6);
    expect(container.textContent).toContain("每周精读 1 篇源码");
    expect(container.textContent).toContain("6 项");
    const saved = window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY);
    expect(saved).toContain("每周精读 1 篇源码");
  });

  it("点击已有卡片的“编辑”修改标题与提醒时段后，应实时更新卡片、持久化至 localStorage 且保留连胜天数", async () => {
    act(() => {
      root.render(<App />);
    });

    const editBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-habit-id="habit-morning-run"] [data-action="edit-habit"]',
    );
    act(() => {
      editBtn.click();
    });

    const form = getRequiredElement<HTMLFormElement>(
      container,
      '[data-habit-form="true"]',
    );
    const titleInput = getRequiredElement<HTMLInputElement>(
      form,
      'input[name="title"]',
    );
    const firstReminderInput = getRequiredElement<HTMLInputElement>(
      form,
      '[data-reminder-input="0"]',
    );
    expect(titleInput.value).toBe("晨跑 30 分钟");
    expect(firstReminderInput.value).toBe("07:00");

    await act(async () => {
      setControlledInputValue(titleInput, "晨跑 45 分钟（半马备赛）");
      setControlledInputValue(firstReminderInput, "06:45");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    const updatedCard = getRequiredElement<HTMLElement>(
      container,
      '[data-habit-id="habit-morning-run"]',
    );
    expect(updatedCard.textContent).toContain("晨跑 45 分钟（半马备赛）");
    expect(updatedCard.textContent).toContain("06:45");
    expect(updatedCard.textContent).toContain("已连续坚持 14 天");
    const saved = window.localStorage.getItem(HABIT_BOARD_STORAGE_KEY);
    expect(saved).toContain("晨跑 45 分钟（半马备赛）");
    expect(saved).toContain("06:45");
  });

  it("激活搜索筛选后打开新建表单弹窗，按 / 不抢焦点且按 Escape 只关弹窗不误清激活筛选", () => {
    act(() => {
      root.render(<App />);
    });

    const searchInput = getRequiredElement<HTMLInputElement>(
      container,
      "#habit-search-input",
    );
    act(() => {
      setControlledInputValue(searchInput, "番茄钟");
    });
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);

    // 打开新建表单弹窗
    const openCreateBtn = getRequiredElement<HTMLButtonElement>(
      container,
      '[data-action="open-create-habit"]',
    );
    act(() => {
      openCreateBtn.click();
    });
    expect(container.querySelector('[data-habit-form="true"]')).not.toBeNull();

    // 弹窗打开期间按 "/" 不应抢焦点去搜索框
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).not.toBe(searchInput);

    // 按 Escape：应仅关闭表单弹窗，不得误清空“番茄钟”筛选条件
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(searchInput.value).toBe("番茄钟");
    expect(container.querySelectorAll("article[data-habit-id]").length).toBe(1);
  });
});
