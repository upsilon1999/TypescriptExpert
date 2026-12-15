// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_HABITS } from "../data/mock-habits";
import type { HabitConfigPayload } from "../schemas/habit-form-schema";
import { HabitFormModal } from "./HabitFormModal";

function getRequired<T extends Element>(parent: ParentNode, selector: string): T {
  const el = parent.querySelector<T>(selector);
  if (el === null) {
    throw new Error(`未找到预期元素：${selector}`);
  }
  return el;
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  if (setter === undefined) {
    throw new Error("无法获取 HTMLInputElement.prototype.value setter");
  }
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    "value",
  )?.set;
  if (setter === undefined) {
    throw new Error("无法获取 HTMLSelectElement.prototype.value setter");
  }
  setter.call(select, value);
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("HabitFormModal — RHF + Zod 强类型表单组件测试", () => {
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

  it("提交空标题与跨字段冲突时应阻断提交并正确渲染 role=alert 与 aria-invalid", async () => {
    const onSubmitHabit = vi.fn<(payload: HabitConfigPayload) => void>();
    const onClose = vi.fn();

    act(() => {
      root.render(
        <HabitFormModal
          isOpen={true}
          mode="create"
          initialHabit={null}
          onClose={onClose}
          onSubmitHabit={onSubmitHabit}
        />,
      );
    });

    const form = getRequired<HTMLFormElement>(container, '[data-habit-form="true"]');
    const titleInput = getRequired<HTMLInputElement>(container, 'input[name="title"]');
    const targetInput = getRequired<HTMLInputElement>(
      container,
      'input[name="targetDaysPerWeek"]',
    );

    // 1. 直接提交空标题 -> 单字段拦截
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSubmitHabit).not.toHaveBeenCalled();
    expect(titleInput.getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain("习惯名称至少 2 个字符");

    // 2. 填合法标题但在仅工作日（weekdays）模式下强填 6 天 -> 跨字段联动拦截
    await act(async () => {
      setInputValue(titleInput, "每周深度复盘");
      setInputValue(targetInput, "6");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSubmitHabit).not.toHaveBeenCalled();
    expect(targetInput.getAttribute("aria-invalid")).toBe("true");
    expect(container.textContent).toContain(
      "仅工作日模式下，每周目标天数不能超过 5 天",
    );
  });

  it("应支持动态增删提醒时段、拦截重复时段，并在修正后输出强类型配置载荷", async () => {
    const onSubmitHabit = vi.fn<(payload: HabitConfigPayload) => void>();
    const onClose = vi.fn();

    act(() => {
      root.render(
        <HabitFormModal
          isOpen={true}
          mode="create"
          initialHabit={null}
          onClose={onClose}
          onSubmitHabit={onSubmitHabit}
        />,
      );
    });

    const form = getRequired<HTMLFormElement>(container, '[data-habit-form="true"]');
    const titleInput = getRequired<HTMLInputElement>(container, 'input[name="title"]');
    const freqSelect = getRequired<HTMLSelectElement>(
      container,
      'select[name="frequency"]',
    );
    const targetInput = getRequired<HTMLInputElement>(
      container,
      'input[name="targetDaysPerWeek"]',
    );
    const addReminderBtn = getRequired<HTMLButtonElement>(
      container,
      '[data-action="add-reminder"]',
    );

    // 切换频率为 daily 应自动联动把每周目标同步为 7 天
    act(() => {
      setSelectValue(freqSelect, "daily");
    });
    expect(targetInput.value).toBe("7");

    // 添加第 2 条提醒并故意填入与第 1 条相同的 08:30 -> 应拦截
    act(() => {
      addReminderBtn.click();
    });
    const secondReminder = getRequired<HTMLInputElement>(
      container,
      '[data-reminder-input="1"]',
    );
    await act(async () => {
      setInputValue(titleInput, "每天背 20 个单词");
      setInputValue(secondReminder, "08:30");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSubmitHabit).not.toHaveBeenCalled();
    expect(container.textContent).toContain("提醒时段 08:30 已存在");

    // 修正第 2 条提醒为 21:15 后提交 -> 校验通过并关闭弹窗
    await act(async () => {
      setInputValue(secondReminder, "21:15");
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSubmitHabit).toHaveBeenCalledTimes(1);
    expect(onSubmitHabit).toHaveBeenCalledWith({
      title: "每天背 20 个单词",
      description: "",
      category: "learning",
      frequency: "daily",
      targetDaysPerWeek: 7,
      reminderTimes: ["08:30", "21:15"],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("从编辑模式切换到新建模式重新打开弹窗时，应自动 reset 避免残留旧习惯内容", () => {
    const onSubmitHabit = vi.fn<(payload: HabitConfigPayload) => void>();
    const onClose = vi.fn();
    const targetHabit = INITIAL_HABITS[0];
    if (targetHabit === undefined) {
      throw new Error("INITIAL_HABITS 不应为空");
    }

    act(() => {
      root.render(
        <HabitFormModal
          isOpen={true}
          mode="edit"
          initialHabit={targetHabit}
          onClose={onClose}
          onSubmitHabit={onSubmitHabit}
        />,
      );
    });
    expect(
      getRequired<HTMLInputElement>(container, 'input[name="title"]').value,
    ).toBe("晨跑 30 分钟");

    // 关闭再切换为新建模式打开
    act(() => {
      root.render(
        <HabitFormModal
          isOpen={false}
          mode="edit"
          initialHabit={targetHabit}
          onClose={onClose}
          onSubmitHabit={onSubmitHabit}
        />,
      );
    });
    act(() => {
      root.render(
        <HabitFormModal
          isOpen={true}
          mode="create"
          initialHabit={null}
          onClose={onClose}
          onSubmitHabit={onSubmitHabit}
        />,
      );
    });

    expect(
      getRequired<HTMLInputElement>(container, 'input[name="title"]').value,
    ).toBe("");
    expect(
      getRequired<HTMLInputElement>(container, 'input[name="targetDaysPerWeek"]')
        .value,
    ).toBe("5");
  });
});
